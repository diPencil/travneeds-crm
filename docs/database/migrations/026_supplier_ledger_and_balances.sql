CREATE TABLE IF NOT EXISTS supplier_balance_accounts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  supplier_id BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL,
  current_balance DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_supplier_balance (supplier_id, currency),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS supplier_ledger_entries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(64) NOT NULL UNIQUE,
  supplier_id BIGINT UNSIGNED NOT NULL,
  supplier_balance_account_id BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL,
  type ENUM('funding', 'adjustment', 'invoice_usage', 'reversal') NOT NULL,
  direction ENUM('credit', 'debit') NOT NULL,
  amount DECIMAL(18,2) NOT NULL,
  balance_before DECIMAL(18,2) NOT NULL,
  balance_after DECIMAL(18,2) NOT NULL,
  invoice_id BIGINT UNSIGNED NULL,
  transaction_date DATE NOT NULL,
  payment_method VARCHAR(40) NULL,
  external_reference VARCHAR(128) NULL,
  notes TEXT NULL,
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  INDEX idx_supplier_ledger_supplier_date (supplier_id, transaction_date),
  INDEX idx_supplier_ledger_currency (currency, transaction_date),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  FOREIGN KEY (supplier_balance_account_id) REFERENCES supplier_balance_accounts(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
