-- database/migrations/007_add_document_quality_fields.sql
--
-- Adds real, deterministic document-quality signals (NOT an AI/ML
-- model - just honest, rule-based checks that don't need a paid API):
--
--   file_hash        - SHA-256 of the uploaded file's bytes, used to
--                       detect exact duplicate uploads (same file
--                       submitted twice, possibly for a different
--                       document type or by a different driver).
--   file_size_bytes   - used to flag suspiciously small files as
--                       possibly low-quality/illegible scans.
--
-- Usage:
--   mysql -u <user> -p <database_name> < database/migrations/007_add_document_quality_fields.sql

ALTER TABLE driver_documents
  ADD COLUMN IF NOT EXISTS file_hash CHAR(64) NULL AFTER file_path,
  ADD COLUMN IF NOT EXISTS file_size_bytes INT UNSIGNED NULL AFTER file_hash;
