/*
  # Add PDF Support to Sub-Modules

  1. Changes
    - Add `pdf_url` column to store uploaded PDF file URLs
    - Add `pdf_file_name` column to store original file name
    - Add `pdf_uploaded_at` timestamp to track upload time
    
  2. Purpose
    - Enable admins to upload PDF files for manual lessons
    - Store PDF metadata for display and download
    - Allow students to view/download PDFs alongside lesson content
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'pdf_url'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN pdf_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'pdf_file_name'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN pdf_file_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'pdf_uploaded_at'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN pdf_uploaded_at timestamptz;
  END IF;
END $$;