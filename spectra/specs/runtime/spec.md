# 效能與離線

## Purpose

Reduce unnecessary work without changing amounts or exposing cached secrets.

## Requirements

### Requirement: 清單計算

**SHALL**　日期與時間可在同一物件重用，日期、可信時間標記或來源變更要失效。趨勢一次依月份分組。

#### Scenario: 跨台北午夜的發票與僅有入帳日的銀行交易並列

- **WHEN** 跨台北午夜的發票與僅有入帳日的銀行交易並列
- **THEN** 日界及同日排序不變，缺失日期不冒充今天

### Requirement: 中止與快取

**SHALL**　取消搜尋或區間查詢時中止對應讀取。保留有效離線資料，排除憑證設定與授權進度。

#### Scenario: 快速改變月份後網路中斷

- **WHEN** 快速改變月份後網路中斷
- **THEN** 舊查詢取消不觸發登出，讀取失敗有重試入口，避免把錯誤顯示成空帳

### Requirement: 共用工作

**SHALL**　日期及持倉格式器共用，圖表沿用首頁的台北日期，無關搜尋更新不重算紅點。

#### Scenario: 跨月後回到首頁

- **WHEN** 跨月後回到首頁
- **THEN** 帳單區間與首頁月份一致，不另靠圖表每分鐘輪詢

## 核對依據

實作與文件

- [shared/activity/list.ts](../../../shared/activity/list.ts)
- [shared/activity/filter.ts](../../../shared/activity/filter.ts)
- [apps/web/src/app/query-persistence.ts](../../../apps/web/src/app/query-persistence.ts)
- [apps/web/src/shared/api/client.ts](../../../apps/web/src/shared/api/client.ts)
- [apps/web/src/data/activity/queries.ts](../../../apps/web/src/data/activity/queries.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/src/shared/api/client.test.ts](../../../apps/web/src/shared/api/client.test.ts)
- [apps/web/src/app/query-persistence.test.ts](../../../apps/web/src/app/query-persistence.test.ts)
- [apps/web/e2e/data-health.spec.ts](../../../apps/web/e2e/data-health.spec.ts)
