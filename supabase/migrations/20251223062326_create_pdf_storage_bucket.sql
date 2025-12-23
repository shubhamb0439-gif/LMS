/*
  # Create PDF Storage Bucket

  1. New Storage
    - Create `lesson-pdfs` bucket for storing lesson PDF files
    
  2. Security
    - Allow public read access for PDFs
    - Allow admins to upload, update, and delete PDFs
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('lesson-pdfs', 'lesson-pdfs', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Public read access for PDFs'
  ) THEN
    CREATE POLICY "Public read access for PDFs"
      ON storage.objects FOR SELECT
      TO public
      USING (bucket_id = 'lesson-pdfs');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Admins can upload PDFs'
  ) THEN
    CREATE POLICY "Admins can upload PDFs"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'lesson-pdfs' AND
        EXISTS (
          SELECT 1 FROM users
          WHERE users.id = auth.uid() AND users.role = 'admin'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Admins can update PDFs'
  ) THEN
    CREATE POLICY "Admins can update PDFs"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'lesson-pdfs' AND
        EXISTS (
          SELECT 1 FROM users
          WHERE users.id = auth.uid() AND users.role = 'admin'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Admins can delete PDFs'
  ) THEN
    CREATE POLICY "Admins can delete PDFs"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'lesson-pdfs' AND
        EXISTS (
          SELECT 1 FROM users
          WHERE users.id = auth.uid() AND users.role = 'admin'
        )
      );
  END IF;
END $$;