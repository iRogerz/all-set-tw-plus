-- 其他支出不可使用「未分類」或「手續費」的 ID，後者會被定期支出偵測略過。
INSERT OR IGNORE INTO classification_categories
  (id, label, sort_order, is_system, created_at, updated_at)
SELECT 'plus-misc', '其他', 18, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM classification_categories WHERE label IN ('其他', '其他支出'));

INSERT OR IGNORE INTO classification_categories
  (id, label, sort_order, is_system, created_at, updated_at)
SELECT 'plus-cash', '現金消費', 18, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM classification_categories WHERE label = '現金消費');
