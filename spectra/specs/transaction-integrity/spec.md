# 分割與帳單補登

## Purpose

Protect transaction identity and edits during splits, imports and bank reconciliation.

## Requirements

### Requirement: 支出分割

**SHALL**　有交易識別碼的合資格台幣整數支出可分 2 至 20 筆，排除待入帳、投資、轉帳及提款，末項補餘額。

#### Scenario: 將一筆 500 元支出拆為 200 與 300，再從分項還原

- **WHEN** 將一筆 500 元支出拆為 200 與 300，再從分項還原
- **THEN** 分類各計正確金額，帳戶仍只扣一次，還原後回到原交易

### Requirement: 一致性保護

**SHALL**　檢查原金額、前版內容與分項總額。分項有獨立顯示識別，備註及標籤沿用母交易。

#### Scenario: 分割總額不符或有人先修改

- **WHEN** 分割總額不符或有人先修改
- **THEN** 拒絕舊資料寫入，保留現有分割與發票關聯

### Requirement: 刷卡轉正

**SHALL**　待入帳轉正、舊卡合併與偏好移轉需保護已存在的個人決定。

#### Scenario: 新舊交易都有不相容的配對

- **WHEN** 新舊交易都有不相容的配對
- **THEN** 不因自動合併覆蓋衝突的決定，失敗時不留下半套異動

### Requirement: 永豐補登

**SHALL**　永豐台幣信用卡帳單經 API 每次最多 20 筆，預設只預覽，消費正值、退款負值，同日同額需同批提供，沿用交易識別與同額序號。

#### Scenario: 重送已有資料或遇到不確定的同額匹配

- **WHEN** 重送已有資料或遇到不確定的同額匹配
- **THEN** 已確認重複者跳過，疑似衝突中止，明確提交才寫入，不新增定時補抓

## 核對依據

實作與文件

- [shared/activity/splits.ts](../../../shared/activity/splits.ts)
- [apps/web/src/features/activity/components/ExpenseSplit.svelte](../../../apps/web/src/features/activity/components/ExpenseSplit.svelte)
- [apps/worker/src/features/bank/statement-import.ts](../../../apps/worker/src/features/bank/statement-import.ts)
- [apps/worker/src/features/sync/transaction-merge.ts](../../../apps/worker/src/features/sync/transaction-merge.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
- [apps/worker/tests/features/sync/persistence.test.ts](../../../apps/worker/tests/features/sync/persistence.test.ts)
