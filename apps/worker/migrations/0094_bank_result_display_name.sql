-- 保留複合規則的交易別名，包含同分類的手動覆寫。
ALTER TABLE bank_transaction_results ADD COLUMN custom_display_name TEXT;
UPDATE bank_result_state SET revision = revision + 1, dirty_from = '' WHERE id = 1;
