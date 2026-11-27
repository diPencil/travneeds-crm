ALTER TABLE finance_payments
  MODIFY COLUMN booking_id BIGINT UNSIGNED NULL;

ALTER TABLE supplier_ledger_entries
  MODIFY COLUMN type ENUM('funding','adjustment','invoice_usage','reversal','direct_settlement') NOT NULL;

INSERT INTO system_role_permissions (module_id, action_id, status) VALUES
  ('finance', 'payment.record',  'granted'),
  ('finance', 'payment.verify',  'admin_only'),
  ('finance', 'payment.void',    'admin_only'),
  ('finance', 'payment.refund',  'admin_only'),
  ('finance', 'supplier.settle', 'admin_only')
ON DUPLICATE KEY UPDATE status = VALUES(status);
