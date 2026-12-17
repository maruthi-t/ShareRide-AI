-- database/migrations/001_dedupe_driver_documents.sql
--
-- Fixes a pre-existing bug where re-uploading a document type (e.g.
-- LICENSE) created a brand new row instead of replacing the old one,
-- leaving duplicate rows in driver_documents.
--
-- Run this ONCE against an existing database that already has data.
-- Fresh databases created from database/schema.sql already include
-- the fix and do not need this script.
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/001_dedupe_driver_documents.sql

-- 1. For each (driver_id, document_type), keep only the most recently
--    uploaded row and delete the older duplicates.
DELETE d1 FROM driver_documents d1
INNER JOIN driver_documents d2
  ON d1.driver_id = d2.driver_id
 AND d1.document_type = d2.document_type
 AND (d1.uploaded_at < d2.uploaded_at
      OR (d1.uploaded_at = d2.uploaded_at AND d1.document_id < d2.document_id));

-- 2. Now that duplicates are gone, enforce one row per document type
--    per driver going forward.
ALTER TABLE driver_documents
  ADD CONSTRAINT uq_driver_document_type UNIQUE (driver_id, document_type);
