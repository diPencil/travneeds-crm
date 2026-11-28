ALTER TABLE project_settings
  ADD COLUMN IF NOT EXISTS invoice_footer_right VARCHAR(500) NOT NULL DEFAULT 'All amounts are in {currency}';

ALTER TABLE finance_invoices
  ADD COLUMN IF NOT EXISTS issuer_footer_right VARCHAR(500) NULL;
