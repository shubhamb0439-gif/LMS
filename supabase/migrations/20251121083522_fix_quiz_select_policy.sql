/*
  # Fix Quiz SELECT Policy

  1. Changes
    - Drop existing restrictive SELECT policy on quizzes
    - Add new policy allowing both admins and approved users to view quizzes
*/

DROP POLICY IF EXISTS "Approved users can view quizzes" ON quizzes;

CREATE POLICY "Admins and approved users can view quizzes"
  ON quizzes
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() -> 'user_metadata'::text) ->> 'role'::text) = 'admin'
    OR
    ((auth.jwt() -> 'user_metadata'::text) ->> 'status'::text) = 'approved'
  );
