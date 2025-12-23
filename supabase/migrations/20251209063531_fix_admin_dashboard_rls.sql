/*
  # Fix Admin Dashboard RLS Policies

  1. Changes
    - Add policy for admins to view modules (currently missing)
    - Ensure all dashboard queries work for admins
    
  2. Security
    - Admins identified by role='admin' in user_metadata
    - Maintains existing user access patterns
*/

CREATE POLICY "Admins can view all modules"
  ON modules
  FOR SELECT
  TO authenticated
  USING (
    ((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin'
  );