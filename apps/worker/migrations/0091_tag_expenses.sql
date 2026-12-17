-- 無刷卡日期或帳戶的標籤支出獨立保存，不加入銀行交易或資產餘額。
CREATE TABLE tag_expenses (
  id TEXT PRIMARY KEY NOT NULL,
  tag TEXT NOT NULL,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0)
);
