-- Migration 031: Support catalogue-sourced bookings
-- Allows bookings to be created directly from the service catalogue,
-- without requiring a quotation. The quotation_id column is made nullable
-- and a booking_source ENUM distinguishes the two paths.
-- MySQL/MariaDB UNIQUE columns allow multiple NULL values, so the existing
-- UNIQUE constraint on quotation_id stays effective for quotation bookings.

-- Step 1: drop the composite FK referencing quotation_revisions
ALTER TABLE travel_bookings
  DROP FOREIGN KEY IF EXISTS travel_bookings_ibfk_1;

-- Step 2: make quotation columns nullable (catalogue bookings have no quotation)
ALTER TABLE travel_bookings
  MODIFY COLUMN quotation_id      BIGINT UNSIGNED NULL,
  MODIFY COLUMN quotation_version INT UNSIGNED    NULL;

-- Step 3: add booking_source and catalogue snapshot columns
ALTER TABLE travel_bookings
  ADD COLUMN IF NOT EXISTS booking_source          ENUM('quotation','catalogue') NOT NULL DEFAULT 'quotation'  AFTER quotation_version,
  ADD COLUMN IF NOT EXISTS catalogue_entry_id      CHAR(36)      NULL AFTER booking_source,
  ADD COLUMN IF NOT EXISTS catalogue_entry_name_en VARCHAR(200)  NULL AFTER catalogue_entry_id,
  ADD COLUMN IF NOT EXISTS catalogue_entry_name_ar VARCHAR(200)  NULL AFTER catalogue_entry_name_en,
  ADD COLUMN IF NOT EXISTS catalogue_snapshot      JSON          NULL AFTER catalogue_entry_name_ar;

-- Step 4: re-add the nullable FK (NULL values are ignored by FK checks)
ALTER TABLE travel_bookings
  ADD CONSTRAINT fk_travel_bookings_quotation_revision
  FOREIGN KEY (quotation_id, quotation_version)
  REFERENCES quotation_revisions(quotation_id, version);
