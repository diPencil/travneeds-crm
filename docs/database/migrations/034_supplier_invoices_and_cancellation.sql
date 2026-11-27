ALTER TABLE finance_invoices
  ADD COLUMN IF NOT EXISTS attachment_url VARCHAR(500) NULL;

CREATE TABLE IF NOT EXISTS finance_booking_cancellations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL UNIQUE,
  travel_booking_id BIGINT UNSIGNED NOT NULL UNIQUE,
  currency CHAR(3) NOT NULL,
  original_amount DECIMAL(18,2) NOT NULL,
  paid_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  cancellation_fee DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  refund_amount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  supplier_penalty DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  refund_payment_id BIGINT UNSIGNED NULL,
  reason TEXT NULL,
  settled_by CHAR(36) NOT NULL,
  settled_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (booking_id) REFERENCES finance_booking_accounts(id),
  FOREIGN KEY (travel_booking_id) REFERENCES travel_bookings(id),
  FOREIGN KEY (refund_payment_id) REFERENCES finance_payments(id),
  FOREIGN KEY (settled_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO system_role_permissions (module_id, action_id, status) VALUES
  ('finance', 'cancellation.settle', 'admin_only'),
  ('finance', 'supplier_invoice.record', 'granted'),
  ('finance', 'supplier_invoice.approve', 'admin_only')
ON DUPLICATE KEY UPDATE status = VALUES(status);
