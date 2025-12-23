/*
  # Add PPT Support to Sub-Modules

  1. Changes
    - Add `ppt_url` column to store the generated PPT URL/embed link
    - Add `ppt_description` column to store the description used for generation
    - Add `ppt_generated_at` timestamp to track when PPT was created
    
  2. Purpose
    - Enable admins to generate PPTs from AI content using Gamma AI
    - Store PPT metadata for regeneration and editing
    - Allow students to view embedded presentations
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'ppt_url'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN ppt_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'ppt_description'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN ppt_description text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sub_modules' AND column_name = 'ppt_generated_at'
  ) THEN
    ALTER TABLE sub_modules ADD COLUMN ppt_generated_at timestamptz;
  END IF;
END $$;