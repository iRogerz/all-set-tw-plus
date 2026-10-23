-- 部署 repo 專用：撤回 Binance、MAX 連接器。0065、0066 已套用到正式 D1，
-- 保留原檔讓 migration 紀錄與實際 schema 一致；此處清除兩個來源留下的資料，
-- 包含 connector_settings 中加密保存的 API 金鑰。
-- investment_positions 的 CHECK 保留 'crypto'（只放寬，不影響既有資料）。
DELETE FROM sync_activity_runs WHERE connector_id IN ('binance', 'max');
DELETE FROM scheduled_sync_batch_results WHERE connector_id IN ('binance', 'max');
DELETE FROM manual_sync_runs WHERE connector_id IN ('binance', 'max');
DELETE FROM investment_positions WHERE connector_id IN ('binance', 'max');
DELETE FROM net_worth_history WHERE source IN ('binance', 'max');
DELETE FROM sync_jobs WHERE connector_id IN ('binance', 'max');
DELETE FROM connector_settings WHERE connector_id IN ('binance', 'max');
