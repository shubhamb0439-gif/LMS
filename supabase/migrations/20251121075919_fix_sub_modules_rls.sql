/*
  # Fix Sub-Modules RLS Policies

  ## Problem
  Sub-modules policies are still using the old pattern that queries the users table,
  which can cause infinite recursion. Also, the admin policy uses 'ALL' which is
  not recommended.

  ## Solution
  Update sub-modules policies to use JWT metadata instead of querying users table.

  ## Changes
  1. Drop existing problematic policies
  2. Create new policies using JWT metadata
  3. Separate INSERT, UPDATE, DELETE policies for admins
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can manage sub-modules" ON sub_modules;
DROP POLICY IF EXISTS "Approved users can view sub-modules" ON sub_modules;

-- Allow approved users to view sub-modules
CREATE POLICY "Approved users can view sub-modules"
  ON sub_modules FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'status' = 'approved')
  );

-- Admin policies
CREATE POLICY "Admins can insert sub-modules"
  ON sub_modules FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can update sub-modules"
  ON sub_modules FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  )
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can delete sub-modules"
  ON sub_modules FOR DELETE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );