# 首頁與付款

## Purpose

Show current finances and actionable payments without duplicating settings.

## Requirements

### Requirement: 摘要與捷徑

**SHALL**　首頁顯示淨資產、資產與負債、本月收支及趨勢，不重複顯示值得留意、排程管理或淨流入卡片。

#### Scenario: 從本月支出或現金流趨勢前往報表後跨月返回

- **WHEN** 從本月支出或現金流趨勢前往報表後跨月返回
- **THEN** 原歷程保留來源月份，新開捷徑採當前月份

### Requirement: 資產走勢

**SHALL**　近月縮圖在資料足夠且金額可見時顯示，完整圖接近可視區才載入，支援日期選取和資產類型切換。

#### Scenario: 使用觸控或鍵盤切換歷史日期後選最新

- **WHEN** 使用觸控或鍵盤切換歷史日期後選最新
- **THEN** 合計與選取日一致，最新資料日若已過台北午夜不再標成目前

### Requirement: 到期清單

**SHALL**　依台北日期列出今天至十天後的卡費、貸款及定期支出，不加總重疊扣款。

#### Scenario: 帳單扣款戶餘額充足，另有信用卡上的定期交易

- **WHEN** 帳單扣款戶餘額充足，另有信用卡上的定期交易
- **THEN** 仍可見即將扣款的卡費，不重複列計卡內訂閱，沒有項目時隱藏區塊

## 核對依據

實作與文件

- [apps/web/src/features/overview/OverviewPage.svelte](../../../apps/web/src/features/overview/OverviewPage.svelte)
- [apps/web/src/features/overview/components/UpcomingPayments.svelte](../../../apps/web/src/features/overview/components/UpcomingPayments.svelte)
- [apps/web/src/features/overview/components/NetWorthHistoryChart.svelte](../../../apps/web/src/features/overview/components/NetWorthHistoryChart.svelte)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
