/*
  # Fix Modules RLS Policies

  ## Problem
  Modules policies may still be using the old pattern that queries the users table.

  ## Solution
  Update modules policies to use JWT metadata instead.

  ## Changes
  1. Drop existing policies
  2. Create new policies using JWT metadata
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can manage modules" ON modules;
DROP POLICY IF EXISTS "Approved users can view modules" ON modules;

-- Allow approved users to view modules
CREATE POLICY "Approved users can view modules"
  ON modules FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'status' = 'approved')
  );

-- Admin policies
CREATE POLICY "Admins can insert modules"
  ON modules FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can update modules"
  ON modules FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  )
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can delete modules"
  ON modules FOR DELETE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );