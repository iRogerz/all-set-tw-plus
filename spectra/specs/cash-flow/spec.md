# 收支分析

## Purpose

Use the same transaction population for charts and report drill-down.

## Requirements

### Requirement: 期間與圖表

**SHALL**　收支分析顯示結餘、分類圓環與六個月收入支出長條及淨流入趨勢，分類清單留在明細。

#### Scenario: 滑動圓環或用鍵盤選分類再點選交易

- **WHEN** 滑動圓環或用鍵盤選分類再點選交易
- **THEN** 切片、合計與清單對應，同一月份沿用同一收支方向

### Requirement: 月份範圍

**SHALL**　起訖月可直接滾動、點選或按鍵操作，初取近六個月，早期區間按需分批讀取。

#### Scenario: 選跨年區間且外幣缺匯率

- **WHEN** 選跨年區間且外幣缺匯率
- **THEN** 月份順序正確，不把未知金額當零，提供缺匯率提示與原幣資訊

## 核對依據

實作與文件

- [apps/web/src/features/activity/components/ReportCategoryChart.svelte](../../../apps/web/src/features/activity/components/ReportCategoryChart.svelte)
- [apps/web/src/features/activity/components/CashFlowTrend.svelte](../../../apps/web/src/features/activity/components/CashFlowTrend.svelte)
- [apps/web/src/features/activity/components/MonthWheel.svelte](../../../apps/web/src/features/activity/components/MonthWheel.svelte)
- [apps/web/src/features/activity/model/chart.ts](../../../apps/web/src/features/activity/model/chart.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/src/features/activity/model/chart.test.ts](../../../apps/web/src/features/activity/model/chart.test.ts)
- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
