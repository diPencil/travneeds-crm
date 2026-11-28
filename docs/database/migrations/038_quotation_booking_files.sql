CREATE TABLE IF NOT EXISTS quotation_booking_files (
  quotation_id BIGINT UNSIGNED PRIMARY KEY,
  quotation_version INT UNSIGNED NOT NULL,
  converted_by CHAR(36) NOT NULL,
  converted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (quotation_id,quotation_version) REFERENCES quotation_revisions(quotation_id,version) ON DELETE CASCADE,
  FOREIGN KEY (converted_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE travel_bookings ADD COLUMN IF NOT EXISTS quotation_booking_details
  LONGTEXT NULL CHECK (quotation_booking_details IS NULL OR JSON_VALID(quotation_booking_details));
