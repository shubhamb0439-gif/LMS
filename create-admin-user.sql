-- STEP 1: First, create the user in Supabase Dashboard
-- Go to Authentication > Users > Add User
-- Email: shubham@admin.com
-- Password: Admin123!
-- Check "Auto Confirm User"

-- STEP 2: After creating the user, run this SQL to make them an admin
-- Replace 'USER_ID_HERE' with the actual user ID from the auth.users table

-- Find the user ID (run this first to get the ID)
SELECT id, email FROM auth.users WHERE email = 'shubham@admin.com';

-- Then update the user profile to admin (replace the ID)
UPDATE users
SET role = 'admin',
    status = 'approved'
WHERE email = 'shubham@admin.com';

-- Verify the admin was created
SELECT id, email, role, status FROM users WHERE role = 'admin';
