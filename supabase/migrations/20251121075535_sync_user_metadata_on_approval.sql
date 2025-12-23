/*
  # Sync User Metadata on Approval

  ## Problem
  When a user's role or status changes in the users table, the auth.users
  metadata doesn't get updated, causing JWT to have stale role information.

  ## Solution
  Create a trigger that updates auth.users metadata whenever the role changes
  in the users table. This ensures the JWT always has the correct role.

  ## Changes
  1. Create function to sync user metadata to auth.users
  2. Add trigger on users table to call this function on UPDATE
*/

-- Function to sync user metadata to auth
CREATE OR REPLACE FUNCTION public.sync_user_metadata()
RETURNS trigger AS $$
BEGIN
  -- Only update if role or status changed
  IF (OLD.role IS DISTINCT FROM NEW.role) OR (OLD.status IS DISTINCT FROM NEW.status) THEN
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data || 
      jsonb_build_object(
        'role', NEW.role,
        'status', NEW.status
      )
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to sync metadata
DROP TRIGGER IF EXISTS sync_user_metadata_trigger ON users;
CREATE TRIGGER sync_user_metadata_trigger
  AFTER UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_metadata();

-- Update existing users to ensure their metadata is correct
UPDATE auth.users au
SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
  jsonb_build_object(
    'role', u.role,
    'status', u.status,
    'full_name', u.full_name
  )
FROM users u
WHERE au.id = u.id;