/*
  # Fix Infinite Recursion in RLS Policies

  ## Problem
  The admin policies were causing infinite recursion by querying the users table
  to check if a user is an admin, which creates a circular dependency.

  ## Solution
  Replace all admin policies to use user metadata from JWT instead of querying
  the users table. This breaks the circular dependency.

  ## Changes
  1. Drop existing problematic admin policies
  2. Create new admin policies using (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  3. Keep user policies unchanged as they don't cause recursion
*/

-- Drop existing admin policies
DROP POLICY IF EXISTS "Admins can view all users" ON users;
DROP POLICY IF EXISTS "Admins can insert users" ON users;
DROP POLICY IF EXISTS "Admins can update any user" ON users;
DROP POLICY IF EXISTS "Admins can delete users" ON users;

-- Create new admin policies using JWT metadata (no recursion)
CREATE POLICY "Admins can view all users"
  ON users FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
    OR (id = auth.uid())
  );

CREATE POLICY "Admins can insert users"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

CREATE POLICY "Admins can update any user"
  ON users FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
    OR (id = auth.uid())
  )
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
    OR (id = auth.uid())
  );

CREATE POLICY "Admins can delete users"
  ON users FOR DELETE
  TO authenticated
  USING (
    (auth.jwt() -> 'user_metadata' ->> 'role' = 'admin')
  );

-- Drop and recreate the "Users can view own profile" policy to combine with admin check
DROP POLICY IF EXISTS "Users can view own profile" ON users;

-- Users can view their own profile (already covered in the SELECT policy above)
-- No need for separate policy since we combined it