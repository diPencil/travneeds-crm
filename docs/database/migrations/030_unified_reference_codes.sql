-- Migration 030: Unified Reference Codes (TN-TYPE-XXXXXX)
-- Introduces standardized, independent reference codes for all business entities
-- Leads: TN-LD-XXXXXX
-- Customers: TN-CU-XXXXXX
-- Suppliers: TN-SUP-XXXXXX
-- Quotations: TN-QT-XXXXXX
-- Bookings: TN-BK-XXXXXX
-- Invoices: TN-INV-XXXXXX
-- Payments: TN-PAY-XXXXXX

ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS reference_code VARCHAR(32) NULL UNIQUE;

ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS reference_code VARCHAR(32) NULL UNIQUE;

ALTER TABLE suppliers
  ADD COLUMN IF NOT EXISTS reference_code VARCHAR(32) NULL UNIQUE;

ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS legacy_reference VARCHAR(64) NULL;

ALTER TABLE finance_booking_accounts
  ADD COLUMN IF NOT EXISTS legacy_reference VARCHAR(80) NULL;

ALTER TABLE finance_invoices
  ADD COLUMN IF NOT EXISTS reference_code VARCHAR(32) NULL UNIQUE,
  ADD COLUMN IF NOT EXISTS legacy_reference VARCHAR(64) NULL;

ALTER TABLE finance_payments
  ADD COLUMN IF NOT EXISTS payment_code VARCHAR(32) NULL UNIQUE;

UPDATE leads
  SET reference_code = CONCAT('TN-LD-', UPPER(SUBSTRING(MD5(CONCAT('lead-', id, '-seed-2026')), 1, 6)))
  WHERE reference_code IS NULL;

UPDATE customers
  SET reference_code = CONCAT('TN-CU-', UPPER(SUBSTRING(MD5(CONCAT('customer-', id, '-seed-2026')), 1, 6)))
  WHERE reference_code IS NULL;

UPDATE suppliers
  SET reference_code = CONCAT('TN-SUP-', UPPER(SUBSTRING(MD5(CONCAT('supplier-', id, '-seed-2026')), 1, 6)))
  WHERE reference_code IS NULL;

UPDATE quotations
  SET legacy_reference = reference,
      reference = CONCAT('TN-QT-', UPPER(SUBSTRING(MD5(CONCAT('quotation-', id, '-seed-2026')), 1, 6)))
  WHERE reference LIKE 'QT-%';

UPDATE finance_booking_accounts
  SET legacy_reference = booking_reference,
      booking_reference = CONCAT('TN-BK-', UPPER(SUBSTRING(MD5(CONCAT('booking-', id, '-seed-2026')), 1, 6)))
  WHERE booking_reference LIKE 'BK-%';

UPDATE finance_invoices
  SET reference_code = CONCAT('TN-INV-', UPPER(SUBSTRING(MD5(CONCAT('invoice-', id, '-seed-2026')), 1, 6)))
  WHERE reference_code IS NULL;

UPDATE finance_payments
  SET payment_code = CONCAT('TN-PAY-', UPPER(SUBSTRING(MD5(CONCAT('payment-', id, '-seed-2026')), 1, 6)))
  WHERE payment_code IS NULL;
