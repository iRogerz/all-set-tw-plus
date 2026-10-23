-- 部署 repo 專用：0067 撤回時刪除了 binance:all、max:all，重新加入連接器後補回，
-- 預設停用並跟隨預設排程，首次成功同步後依共用規則自動開啟。
INSERT OR IGNORE INTO sync_jobs (
  id, connector_id, scope, enabled, interval_minutes, next_run_at, created_at, updated_at
) VALUES (
  'binance:all', 'binance', 'all', 0, 1440,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+1 day'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
), (
  'max:all', 'max', 'all', 0, 1440,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+1 day'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);
