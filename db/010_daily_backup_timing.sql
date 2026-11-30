ALTER TABLE external_backups ADD COLUMN captured_at timestamptz;
UPDATE external_backups SET captured_at=now() WHERE status='capturing';
CREATE INDEX external_backup_daily ON external_backups(tenant_id,status,copied_at);
