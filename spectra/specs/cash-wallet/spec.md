# 現金錢包

## Purpose

Track manual cash movements without double counting synchronized withdrawals.

## Requirements

### Requirement: 手動現金

**SHALL**　手動交易記入現金，支援日期、收支方向、名稱、分類與備註，銀行餘額仍由同步管理。

#### Scenario: 儲存失敗後用同一識別碼重送

- **WHEN** 儲存失敗後用同一識別碼重送
- **THEN** 僅產生一筆，餘額只變動一次，刪除需確認

### Requirement: 提款規則

**SHALL**　逐一設定台幣活存帳戶，預設關閉，只處理啟用日起符合清單、整百且尚無轉帳關聯的已入帳提款。

#### Scenario: 啟用後提款再停用

- **WHEN** 啟用後提款再停用
- **THEN** 提款轉入現金，不重複認列日常支出，停用保留已轉入的紀錄

### Requirement: 現金對帳

**SHALL**　校正現金餘額與消費分開，已手動轉入的同日同額提款逐筆配對。

#### Scenario: 兩次相同提款只有一次手動轉入

- **WHEN** 兩次相同提款只有一次手動轉入
- **THEN** 只抵銷一個重複項目，未匹配的另一筆仍計入現金

## 核對依據

實作與文件

- [apps/web/src/features/assets/components/CashWallet.svelte](../../../apps/web/src/features/assets/components/CashWallet.svelte)
- [apps/web/src/features/activity/components/ManualEntry.svelte](../../../apps/web/src/features/activity/components/ManualEntry.svelte)
- [apps/worker/src/features/manual-transactions/repository.ts](../../../apps/worker/src/features/manual-transactions/repository.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/features/manual-transactions/manual-transactions.test.ts](../../../apps/worker/tests/features/manual-transactions/manual-transactions.test.ts)
- [apps/web/e2e/assets.spec.ts](../../../apps/web/e2e/assets.spec.ts)
- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
