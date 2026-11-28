ALTER TABLE project_settings
  ADD COLUMN IF NOT EXISTS invoice_company_name VARCHAR(150) NOT NULL DEFAULT 'Travneeds CRM',
  ADD COLUMN IF NOT EXISTS invoice_address VARCHAR(500) NOT NULL DEFAULT 'TravNeeds Headquarters, Cairo',
  ADD COLUMN IF NOT EXISTS invoice_phone VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS invoice_email VARCHAR(255) NOT NULL DEFAULT 'finance@travneeds.com',
  ADD COLUMN IF NOT EXISTS invoice_footer VARCHAR(500) NOT NULL DEFAULT 'Travneeds CRM';

ALTER TABLE finance_invoices
  ADD COLUMN IF NOT EXISTS issuer_footer VARCHAR(500) NULL;
