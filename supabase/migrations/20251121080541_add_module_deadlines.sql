/*
  # Add Module Deadlines and Enhanced Progress Tracking

  ## Overview
  Add deadline functionality to modules so admins can set completion timeframes.
  Track student progress against these deadlines.

  ## Changes
  1. Add deadline_days column to modules table
  2. Add module_start_date to user_progress to track when user started
  3. Add function to calculate if user is overdue
  
  ## Notes
  - deadline_days represents number of days to complete module after starting
  - NULL deadline_days means no deadline
  - Students appear overdue if they haven't completed within deadline_days
*/

-- Add deadline_days column to modules table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'modules' AND column_name = 'deadline_days'
  ) THEN
    ALTER TABLE modules ADD COLUMN deadline_days integer DEFAULT NULL;
  END IF;
END $$;

-- Add module_started_at to track when user started a module
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_progress' AND column_name = 'module_started_at'
  ) THEN
    ALTER TABLE user_progress ADD COLUMN module_started_at timestamptz DEFAULT NULL;
  END IF;
END $$;

-- Create a view to help admins see overdue students
CREATE OR REPLACE VIEW user_module_status AS
SELECT 
  u.id as user_id,
  u.email,
  u.full_name,
  u.status as user_status,
  m.id as module_id,
  m.title as module_title,
  m.deadline_days,
  MIN(up.created_at) as started_at,
  MAX(CASE WHEN up.completed THEN up.completed_at END) as last_completed_at,
  COUNT(DISTINCT sm.id) as total_sub_modules,
  COUNT(DISTINCT CASE WHEN up.completed THEN up.sub_module_id END) as completed_sub_modules,
  CASE 
    WHEN m.deadline_days IS NULL THEN false
    WHEN COUNT(DISTINCT CASE WHEN up.completed THEN up.sub_module_id END) = COUNT(DISTINCT sm.id) THEN false
    WHEN MIN(up.created_at) IS NULL THEN false
    WHEN MIN(up.created_at) + (m.deadline_days || ' days')::interval < NOW() THEN true
    ELSE false
  END as is_overdue
FROM users u
CROSS JOIN modules m
LEFT JOIN sub_modules sm ON sm.module_id = m.id
LEFT JOIN user_progress up ON up.user_id = u.id AND up.sub_module_id = sm.id
WHERE u.role = 'user' AND u.status = 'approved'
GROUP BY u.id, u.email, u.full_name, u.status, m.id, m.title, m.deadline_days;