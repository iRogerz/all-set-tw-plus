# 定期支出

## Purpose

Preserve recurring payment identity when merchants or bank records change.

## Requirements

### Requirement: 扣款辨識

**SHALL**　已知訂閱去除來源前綴與地區尾碼，保留一般商店、單次影音購買及手續費的差異。

#### Scenario: 同品牌有訂閱和單次購買，或只看見 Apple 代收

- **WHEN** 同品牌有訂閱和單次購買，或只看見 Apple 代收
- **THEN** 不把單次購買併入訂閱，不猜測代收服務，AI 商家判斷受開關限制

### Requirement: 管理與返回

**SHALL**　可從總覽或明細開啟定期支出，支援跨月選擇原交易、手填、改名、取消及恢復。

#### Scenario: 從活動頁開啟管理再返回

- **WHEN** 從活動頁開啟管理再返回
- **THEN** 保留原檢視、月份與捲動位置，月底日期依週期處理

## 核對依據

實作與文件

- [apps/worker/src/features/activity/recurring.ts](../../../apps/worker/src/features/activity/recurring.ts)
- [apps/worker/src/features/classification/recurring-merchant-service.ts](../../../apps/worker/src/features/classification/recurring-merchant-service.ts)
- [apps/web/src/features/activity/components/RecurringExpenses.svelte](../../../apps/web/src/features/activity/components/RecurringExpenses.svelte)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/features/activity/recurring.test.ts](../../../apps/worker/tests/features/activity/recurring.test.ts)
- [apps/worker/tests/features/activity/recurring-preferences.test.ts](../../../apps/worker/tests/features/activity/recurring-preferences.test.ts)
- [apps/worker/tests/features/classification/recurring-merchants.test.ts](../../../apps/worker/tests/features/classification/recurring-merchants.test.ts)
