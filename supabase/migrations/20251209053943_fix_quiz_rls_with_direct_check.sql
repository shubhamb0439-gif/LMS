/*
  # Fix Quiz RLS Policy - Direct Database Check

  ## Problem
  Current quiz RLS policy checks JWT metadata for user status, which doesn't
  update until user logs out and back in after approval. This prevents newly
  approved students from accessing quizzes immediately.

  ## Solution
  Update the policy to check the users table directly instead of relying on
  JWT metadata. This allows immediate access after approval.

  ## Changes
  1. Drop existing quiz SELECT policy
  2. Create new policy that checks users table directly for role and status
*/

-- Drop the existing policy
DROP POLICY IF EXISTS "Admins and approved users can view quizzes" ON quizzes;

-- Create new policy that checks users table directly
CREATE POLICY "Users can view quizzes based on role"
  ON quizzes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND (
        users.role = 'admin'
        OR 
        (users.role = 'user' AND users.status = 'approved')
      )
    )
  );
