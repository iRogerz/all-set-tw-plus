# 明細與篩選

## Purpose

Keep report context and transaction details consistent across navigation.

## Requirements

### Requirement: 每列資訊

**SHALL**　手機按台北年月分組，置頂年月，同日每筆左側顯示不補零日號與星期，中間依序為分類、交易名稱、簡短來源，不放分類圖示。

#### Scenario: 同一天有多筆支出及一筆收入

- **WHEN** 同一天有多筆支出及一筆收入
- **THEN** 支出沿用主文字色、收入綠色、金額靠右，排除與待入帳仍可辨識，備註及配對在詳情查看

### Requirement: 篩選狀態

**SHALL**　初次選支出，收入支出必選一項，分類和明細共用右上角來源、標籤與可移除的單排條件。

#### Scenario: 選信用卡並排除某標籤，從分類進入明細、重載或返回

- **WHEN** 選信用卡並排除某標籤，從分類進入明細、重載或返回
- **THEN** 已套用條件保留，分類總覽暫停明細專屬條件，清掉的條件不復活，取消不套用草稿

### Requirement: 特殊清單

**SHALL**　預設不計排除交易，僅看排除或未配對發票時進入明細。

#### Scenario: 選擇只看未配對後取消該條件

- **WHEN** 選擇只看未配對後取消該條件
- **THEN** 恢復一般列表，短內容不強制捲動，長列表可捲離日期並保留切換列

### Requirement: 搜尋與返回

**SHALL**　搜尋可跨月，支援日期、金額、分類及來源，保留命中文字與發票品項。

#### Scenario: 開啟詳情或定期支出後返回

- **WHEN** 開啟詳情或定期支出後返回
- **THEN** 原報表月份、搜尋及捲動位置可恢復，分頁重疊的交易不重複，讀取失敗可重試

## 核對依據

實作與文件

- [apps/web/src/features/activity/ActivityPage.svelte](../../../apps/web/src/features/activity/ActivityPage.svelte)
- [apps/web/src/features/activity/components/ActivityRows.svelte](../../../apps/web/src/features/activity/components/ActivityRows.svelte)
- [apps/web/src/features/activity/components/TagFilterSheet.svelte](../../../apps/web/src/features/activity/components/TagFilterSheet.svelte)
- [apps/web/src/features/activity/components/TransactionSummary.svelte](../../../apps/web/src/features/activity/components/TransactionSummary.svelte)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
- [apps/web/e2e/data-health.spec.ts](../../../apps/web/e2e/data-health.spec.ts)
