ALTER TABLE project_settings
  ADD COLUMN IF NOT EXISTS default_display_currency VARCHAR(3) NOT NULL DEFAULT 'USD';
