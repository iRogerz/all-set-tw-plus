-- 一個來源帳戶一條規則；停用時不回沖先前已入帳的提款。
CREATE TABLE cash_atm_rules (
  account_id TEXT NOT NULL PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL
);
CREATE TABLE cash_atm_entries (
  transaction_id TEXT NOT NULL PRIMARY KEY REFERENCES bank_transactions(id) ON DELETE CASCADE
);

-- 銀行扣款是唯一的交易。錢包只取反向金額，不建立另一筆收入。
CREATE VIEW cash_ledger AS
SELECT id, posted_date, amount FROM bank_transactions
WHERE account_id = 'manual:cash'
UNION ALL
-- 同日同額的手動轉入按筆數一對一抵銷，先記或後記都不重複加錢。
SELECT id,posted_date,incoming FROM (
  SELECT t.id,t.posted_date,-t.amount AS incoming,
    row_number() OVER (PARTITION BY t.posted_date,t.amount ORDER BY t.id) AS seq
  FROM cash_atm_entries e JOIN bank_transactions t ON t.id=e.transaction_id
) atm
WHERE seq > (
  SELECT count(*) FROM bank_transactions m WHERE m.account_id='manual:cash'
    AND m.posted_date=atm.posted_date AND m.amount=atm.incoming
    AND json_extract(m.raw_payload,'$.type')='transfer_in'
);

CREATE VIEW cash_atm_candidates AS
SELECT t.id FROM bank_transactions t
JOIN cash_atm_rules r ON r.account_id=t.account_id
JOIN bank_accounts a ON a.id=r.account_id
WHERE a.canonical_account_id IS NULL AND a.inactive_at IS NULL
  AND a.connector_id=t.connector_id AND a.account_type IN ('checking','savings','deposit')
  AND t.connector_id <> 'manual' AND t.status='posted' AND t.transfer_peer_id IS NULL
  AND t.currency='TWD' AND t.amount<0 AND t.amount%100=0
  AND t.posted_date BETWEEN r.start_date AND date('now','+8 hours')
  AND NOT EXISTS (SELECT 1 FROM bank_unlinked_periods u WHERE u.connector_id=t.connector_id AND u.end_date IS NULL)
  AND upper(replace(replace(trim(t.description),' ',''),'　','')) IN
    ('ATM提款','ATM提領','ATM提現','ATM取款','跨行提款','跨行提領','跨行ATM提款','ATM跨行提款','自行提款','自動提款','現金提款','現金提領','無卡提款','提款機提款','ATM現金提款','ATM現金提領','提款','提領');

CREATE TRIGGER cash_new_atm AFTER INSERT ON bank_transactions
WHEN NEW.connector_id <> 'manual' AND NEW.status='posted' AND NEW.amount<0
  AND EXISTS (SELECT 1 FROM cash_atm_rules WHERE account_id=NEW.account_id)
BEGIN
  INSERT INTO cash_atm_entries SELECT id FROM cash_atm_candidates WHERE id=NEW.id;
END;
CREATE TRIGGER cash_posted_atm AFTER UPDATE OF status ON bank_transactions
WHEN OLD.status='pending' AND NEW.status='posted' AND NEW.amount<0
  AND EXISTS (SELECT 1 FROM cash_atm_rules WHERE account_id=NEW.account_id)
BEGIN
  INSERT INTO cash_atm_entries SELECT id FROM cash_atm_candidates WHERE id=NEW.id;
END;

-- 手動記帳與同步都呼叫同一組現金快照更新，與交易在同一個寫入批次完成。
CREATE VIEW cash_snapshot_refresh AS SELECT 1 AS request WHERE 0;
CREATE TRIGGER cash_rebuild INSTEAD OF INSERT ON cash_snapshot_refresh
BEGIN
  DELETE FROM bank_balance_snapshots WHERE account_id='manual:cash';
  INSERT INTO bank_balance_snapshots (id,connector_id,account_id,source_id,balance,currency,as_of_at,created_at,updated_at)
  SELECT 'manual:cash:balance:'||posted_date,'manual','manual:cash','cash:'||posted_date,
         SUM(SUM(amount)) OVER (ORDER BY posted_date),'TWD',posted_date||'T00:00:00.000Z',datetime('now'),datetime('now')
  FROM cash_ledger GROUP BY posted_date;
  INSERT INTO bank_balance_snapshots (id,connector_id,account_id,source_id,balance,currency,as_of_at,created_at,updated_at)
  SELECT 'manual:cash:balance','manual','manual:cash','cash',0,'TWD',datetime('now'),datetime('now'),datetime('now')
  WHERE NOT EXISTS (SELECT 1 FROM cash_ledger);
END;

CREATE TRIGGER cash_atm_added AFTER INSERT ON cash_atm_entries
BEGIN
  INSERT INTO bank_accounts (id,connector_id,source_id,institution_name,account_name,account_type,currency,created_at,updated_at)
  VALUES ('manual:cash','manual','cash','手動記錄','現金','stored_value','TWD',datetime('now'),datetime('now'))
  ON CONFLICT DO NOTHING;
  INSERT INTO cash_snapshot_refresh(request) VALUES (1);
END;
CREATE TRIGGER cash_atm_removed AFTER DELETE ON cash_atm_entries
BEGIN
  INSERT INTO cash_snapshot_refresh(request) VALUES (1);
END;
CREATE TRIGGER cash_atm_corrected AFTER UPDATE OF amount,posted_date,currency,status ON bank_transactions
WHEN (OLD.amount IS NOT NEW.amount OR OLD.posted_date IS NOT NEW.posted_date OR OLD.currency IS NOT NEW.currency OR OLD.status IS NOT NEW.status)
AND EXISTS (SELECT 1 FROM cash_atm_entries WHERE transaction_id=NEW.id)
BEGIN
  DELETE FROM cash_atm_entries WHERE transaction_id=NEW.id AND
    (NEW.amount>=0 OR NEW.currency<>'TWD' OR NEW.status<>'posted' OR NEW.posted_date IS NULL OR NEW.amount%100<>0);
  INSERT INTO cash_snapshot_refresh(request) VALUES (1);
END;
