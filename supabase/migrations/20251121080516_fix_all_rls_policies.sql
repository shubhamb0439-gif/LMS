/*
  # Fix All RLS Policies to Use JWT Metadata

  ## Problem
  Several tables still have RLS policies that query the users table, causing
  row-level security violations and potential infinite recursion.

  ## Solution
  Update all remaining policies to use JWT metadata instead of querying users table.

  ## Changes
  1. Fix quizzes table RLS policies
  2. Fix user_progress table RLS policies
  3. Fix quiz_attempts table RLS policies
  4. Fix user_notes table RLS policies (if exists)
  5. Fix user_activity table RLS policies (if exists)
*/

-- QUIZZES TABLE
DROP POLICY IF EXISTS "Admins can manage quizzes" ON quizzes;
DROP POLICY IF EXISTS "Approved users can view quizzes" ON quizzes;

CREATE POLICY "Approved users can view quizzes"
  ON quizzes FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'status' = 'approved')
  );

CREATE POLICY "Admins can insert quizzes"
  ON quizzes FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can update quizzes"
  ON quizzes FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  )
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can delete quizzes"
  ON quizzes FOR DELETE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

-- USER_PROGRESS TABLE
DROP POLICY IF EXISTS "Users can view own progress" ON user_progress;
DROP POLICY IF EXISTS "Users can update own progress" ON user_progress;
DROP POLICY IF EXISTS "Users can insert own progress" ON user_progress;
DROP POLICY IF EXISTS "Admins can view all progress" ON user_progress;

CREATE POLICY "Users can view own progress"
  ON user_progress FOR SELECT
  TO authenticated
  USING (
    (user_id = auth.uid()) OR
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Users can insert own progress"
  ON user_progress FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id = auth.uid())
  );

CREATE POLICY "Users can update own progress"
  ON user_progress FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- QUIZ_ATTEMPTS TABLE
DROP POLICY IF EXISTS "Users can view own attempts" ON quiz_attempts;
DROP POLICY IF EXISTS "Users can insert own attempts" ON quiz_attempts;
DROP POLICY IF EXISTS "Admins can view all attempts" ON quiz_attempts;

CREATE POLICY "Users can view own attempts"
  ON quiz_attempts FOR SELECT
  TO authenticated
  USING (
    (user_id = auth.uid()) OR
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Users can insert own attempts"
  ON quiz_attempts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- USER_NOTES TABLE (if exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_notes') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can manage own notes" ON user_notes';
    EXECUTE 'DROP POLICY IF EXISTS "Users can view own notes" ON user_notes';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert own notes" ON user_notes';
    EXECUTE 'DROP POLICY IF EXISTS "Users can update own notes" ON user_notes';
    EXECUTE 'DROP POLICY IF EXISTS "Users can delete own notes" ON user_notes';
    
    EXECUTE 'CREATE POLICY "Users can view own notes"
      ON user_notes FOR SELECT
      TO authenticated
      USING (user_id = auth.uid())';
    
    EXECUTE 'CREATE POLICY "Users can insert own notes"
      ON user_notes FOR INSERT
      TO authenticated
      WITH CHECK (user_id = auth.uid())';
    
    EXECUTE 'CREATE POLICY "Users can update own notes"
      ON user_notes FOR UPDATE
      TO authenticated
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid())';
    
    EXECUTE 'CREATE POLICY "Users can delete own notes"
      ON user_notes FOR DELETE
      TO authenticated
      USING (user_id = auth.uid())';
  END IF;
END $$;

-- USER_ACTIVITY TABLE (if exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_activity') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can manage own activity" ON user_activity';
    EXECUTE 'DROP POLICY IF EXISTS "Users can view own activity" ON user_activity';
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert own activity" ON user_activity';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view all activity" ON user_activity';
    
    EXECUTE 'CREATE POLICY "Users can view own activity"
      ON user_activity FOR SELECT
      TO authenticated
      USING (
        (user_id = auth.uid()) OR
        (auth.jwt() -> ''user_metadata'' ->> ''role'' = ''admin'')
      )';
    
    EXECUTE 'CREATE POLICY "Users can insert own activity"
      ON user_activity FOR INSERT
      TO authenticated
      WITH CHECK (user_id = auth.uid())';
  END IF;
END $$;