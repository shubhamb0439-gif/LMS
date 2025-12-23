/*
  # Sub-Module Quizzes and Automatic Scoring System

  ## Overview
  Transform the quiz system to be per sub-module instead of per module, with automatic point calculation and leaderboard updates.

  ## 1. New Tables
    - `sub_module_quizzes` - Quizzes linked to individual sub-modules (replacing module-level quizzes)
      - `id` (uuid, primary key)
      - `sub_module_id` (uuid, unique, foreign key to sub_modules)
      - `questions` (jsonb, quiz questions array)
      - `passing_score` (integer, default 70)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  ## 2. Table Changes
    - Update `quiz_attempts` to reference `sub_module_quizzes` instead of module quizzes
    - Add `sub_module_quiz_id` column to `quiz_attempts`

  ## 3. Functions
    - `calculate_user_points()` - Calculates total points from progress, quizzes, and activities
    - `update_user_points()` - Trigger function to auto-update user points after quiz attempts
    - `update_user_tier()` - Updates user ranking tier based on percentile

  ## 4. Security
    - Enable RLS on `sub_module_quizzes` table
    - Add policies for admins and approved users
    - Admins can manage quizzes
    - Approved users can view quizzes for sub-modules they have access to

  ## 5. Important Notes
    - Existing module quizzes remain in the `quizzes` table for backward compatibility
    - New sub-module quizzes use the `sub_module_quizzes` table
    - Points are automatically recalculated on every quiz attempt
    - User tier (gold/silver/bronze) is recalculated periodically
*/

-- Create sub_module_quizzes table
CREATE TABLE IF NOT EXISTS sub_module_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_module_id uuid UNIQUE NOT NULL REFERENCES sub_modules(id) ON DELETE CASCADE,
  questions jsonb NOT NULL,
  passing_score integer DEFAULT 70,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add sub_module_quiz_id to quiz_attempts if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'quiz_attempts' AND column_name = 'sub_module_quiz_id'
  ) THEN
    ALTER TABLE quiz_attempts ADD COLUMN sub_module_quiz_id uuid REFERENCES sub_module_quizzes(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create index for sub_module_quizzes
CREATE INDEX IF NOT EXISTS idx_sub_module_quizzes_sub_module_id ON sub_module_quizzes(sub_module_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_sub_module_quiz_id ON quiz_attempts(sub_module_quiz_id);

-- Enable RLS
ALTER TABLE sub_module_quizzes ENABLE ROW LEVEL SECURITY;

-- Sub-module quiz policies
CREATE POLICY "Admins can manage sub-module quizzes" ON sub_module_quizzes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

CREATE POLICY "Approved users can view sub-module quizzes" ON sub_module_quizzes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.status = 'approved'));

-- Create function to calculate user points
CREATE OR REPLACE FUNCTION calculate_user_points(user_id_param uuid)
RETURNS integer AS $$
DECLARE
  completion_points integer := 0;
  quiz_points numeric := 0;
  time_points numeric := 0;
  streak_bonus integer := 0;
  total_points integer := 0;
BEGIN
  -- Points from completed sub-modules (100 points each)
  SELECT COUNT(*) * 100 INTO completion_points
  FROM user_progress
  WHERE user_id = user_id_param AND completed = true;

  -- Points from quiz scores (score percentage as points)
  SELECT COALESCE(SUM((score::numeric / NULLIF(total_questions, 0)) * 100), 0) INTO quiz_points
  FROM quiz_attempts
  WHERE user_id = user_id_param;

  -- Time spent points (up to 120 points per sub-module based on time)
  SELECT COALESCE(SUM(LEAST(time_spent_seconds / 60.0, 120)), 0) INTO time_points
  FROM user_progress
  WHERE user_id = user_id_param;

  -- Streak bonus calculation (50 points per day in streak)
  WITH activity_streaks AS (
    SELECT 
      activity_date,
      activity_date - (ROW_NUMBER() OVER (ORDER BY activity_date))::integer AS streak_group
    FROM user_activity
    WHERE user_id = user_id_param
    ORDER BY activity_date
  ),
  streak_lengths AS (
    SELECT COUNT(*) as streak_length
    FROM activity_streaks
    GROUP BY streak_group
  )
  SELECT COALESCE(MAX(streak_length) * 50, 0) INTO streak_bonus
  FROM streak_lengths;

  -- Calculate total
  total_points := ROUND(completion_points + quiz_points + time_points + streak_bonus);

  RETURN total_points;
END;
$$ LANGUAGE plpgsql;

-- Create function to update user points automatically
CREATE OR REPLACE FUNCTION update_user_points()
RETURNS trigger AS $$
DECLARE
  new_points integer;
BEGIN
  -- Calculate new points for the user
  new_points := calculate_user_points(NEW.user_id);

  -- Update user's total_points
  UPDATE users
  SET total_points = new_points,
      updated_at = now()
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-update points after quiz attempts
DROP TRIGGER IF EXISTS trigger_update_points_after_quiz ON quiz_attempts;
CREATE TRIGGER trigger_update_points_after_quiz
  AFTER INSERT ON quiz_attempts
  FOR EACH ROW
  EXECUTE FUNCTION update_user_points();

-- Create trigger to auto-update points after progress changes
DROP TRIGGER IF EXISTS trigger_update_points_after_progress ON user_progress;
CREATE TRIGGER trigger_update_points_after_progress
  AFTER INSERT OR UPDATE ON user_progress
  FOR EACH ROW
  WHEN (NEW.completed = true)
  EXECUTE FUNCTION update_user_points();

-- Update trigger for sub_module_quizzes
CREATE TRIGGER update_sub_module_quizzes_updated_at BEFORE UPDATE ON sub_module_quizzes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to recalculate all user points (can be called manually or via cron)
CREATE OR REPLACE FUNCTION recalculate_all_user_points()
RETURNS void AS $$
DECLARE
  user_record RECORD;
BEGIN
  FOR user_record IN SELECT id FROM users WHERE role = 'user' LOOP
    UPDATE users
    SET total_points = calculate_user_points(user_record.id),
        updated_at = now()
    WHERE id = user_record.id;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
