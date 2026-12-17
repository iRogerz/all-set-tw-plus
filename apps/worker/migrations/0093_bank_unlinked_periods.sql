-- 與存款快照的 ISO 日期相同，按日記錄，重連日恢復計入。
CREATE TABLE bank_unlinked_periods (
  connector_id TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  PRIMARY KEY (connector_id, start_date)
);

-- 舊版未保存解除日期，僅自升級日起排除，避免回溯修改過去的淨值。
INSERT INTO bank_unlinked_periods (connector_id, start_date)
SELECT DISTINCT a.connector_id, date('now') FROM bank_accounts a
JOIN sync_jobs j ON j.connector_id = a.connector_id AND j.scope = 'all'
WHERE a.connector_id <> 'manual'
  AND NOT EXISTS (SELECT 1 FROM connector_settings c WHERE c.connector_id = a.connector_id);

CREATE TRIGGER bank_unlinked_after_delete AFTER DELETE ON connector_settings
WHEN EXISTS (SELECT 1 FROM bank_accounts WHERE connector_id = OLD.connector_id)
BEGIN
  INSERT INTO bank_unlinked_periods (connector_id, start_date)
  VALUES (OLD.connector_id, date('now'))
  ON CONFLICT(connector_id, start_date) DO UPDATE SET end_date = NULL;
END;

CREATE TRIGGER bank_relinked_after_insert AFTER INSERT ON connector_settings
BEGIN
  UPDATE bank_unlinked_periods SET end_date = date('now')
  WHERE connector_id = NEW.connector_id AND end_date IS NULL;
END;
