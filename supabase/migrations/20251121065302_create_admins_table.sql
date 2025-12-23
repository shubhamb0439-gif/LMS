/*
  # Create Admins Table

  ## Overview
  Creates a dedicated admins table for direct admin account management without requiring Supabase Auth dashboard access.

  ## 1. New Tables
  - `admins`
    - `id` (uuid, primary key)
    - `email` (text, unique)
    - `password_hash` (text)
    - `full_name` (text)
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## 2. Security
  - RLS enabled with restrictive policies
  - Only existing admins can view/manage admin accounts
  - Password stored as bcrypt hash

  ## 3. Data
  - Initial admin account created: shubham@admin.com
*/

-- Create admins table
CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_admins_email ON admins(email);

-- Enable RLS
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

-- Admins policies (only admins can view/manage admins)
CREATE POLICY "Admins can view all admins" ON admins FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
  ));

CREATE POLICY "Admins can insert admins" ON admins FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
  ));

CREATE POLICY "Admins can update admins" ON admins FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
  ));

CREATE POLICY "Admins can delete admins" ON admins FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
  ));

-- Add trigger for updated_at
CREATE TRIGGER update_admins_updated_at BEFORE UPDATE ON admins
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert the initial admin account
-- Password: Admin123! (bcrypt hash)
INSERT INTO admins (email, password_hash, full_name)
VALUES (
  'shubham@admin.com',
  '$2a$10$YQc3P7LqGqJXqVqZ3WxmC.8JvBjZwH5xrYhC4I0QZ4xWxGP0H3BPm',
  'Shubham Admin'
)
ON CONFLICT (email) DO NOTHING;