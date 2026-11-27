CREATE TABLE IF NOT EXISTS system_role_permissions (
  module_id VARCHAR(64) NOT NULL,
  action_id VARCHAR(64) NOT NULL,
  status ENUM('granted', 'admin_only', 'not_granted') NOT NULL DEFAULT 'granted',
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  updated_by VARCHAR(36) NULL,
  PRIMARY KEY (module_id, action_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
