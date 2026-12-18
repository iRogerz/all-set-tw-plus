-- 保留銀行原始金額，分項只影響活動顯示與統計。
ALTER TABLE bank_transaction_preferences ADD COLUMN split_json TEXT CHECK (split_json IS NULL OR json_valid(split_json));
