# 分類、別名與配對

## Purpose

Keep explicit user decisions when automated rules, statements and invoices overlap.

## Requirements

### Requirement: 多條件規則

**SHALL**　從交易建立摘要相等、包含或開頭匹配，可組合關鍵字、對象、來源、帳戶、方向、原幣金額、日期與別名。

#### Scenario: 兩筆同摘要異幣別交易只有一筆符合原幣絕對值及日期範圍

- **WHEN** 兩筆同摘要異幣別交易只有一筆符合原幣絕對值及日期範圍
- **THEN** 當筆預覽與實際匹配一致，只有符合者套用別名，優先保留手動分類

### Requirement: 國外交易服務費

**SHALL**　同卡同日、商家與費率吻合的已入帳臺幣服務費沿用原消費分類與一般標籤，保留手動分類與原始備註，每筆金額只計一次。

#### Scenario: 多筆可能的原消費

- **WHEN** 候選消費的分類或一般標籤不同
- **THEN** 維持原分類與標籤，不自動指定消費

### Requirement: 統計與原文

**SHALL**　分類、顯示別名、日常排除互相區分，快取與即時計算保留一致名稱。

#### Scenario: 修改已覆寫的分類或從交易建立排除條件

- **WHEN** 修改已覆寫的分類或從交易建立排除條件
- **THEN** 不更改銀行原文，別名只隨符合的分類顯示，排除後仍可查原始交易

### Requirement: 發票配對

**SHALL**　手動配對與分開決定優先，可從明細管理配對與儲存商家摘要規則。

#### Scenario: 同日發票與刷卡配對後重新載入

- **WHEN** 同日發票與刷卡配對後重新載入
- **THEN** 消費只計一次，可查看原名、商家、品項並解除配對

### Requirement: 轉帳判別

**SHALL**　第一銀行可用的交易對象資訊供辨識同名轉帳。本人互轉保留兩端紀錄並排除日常收支，不能只按相同摘要一概排除。

#### Scenario: 相同摘要不同對象

- **WHEN** 相同摘要的兩筆入帳只有一筆符合對象條件
- **THEN** 只對符合者套用該規則，不能把另一筆當成本人互轉

### Requirement: 整併顯示分類

**SHALL**　明細、分析、標籤與選單統一顯示居家生活、訂閱服務、健康、保險稅務、其他收入、其他、投資及學習，保留現金消費與獨立的未分類。

#### Scenario: 修改既有規則或分割金額

- **WHEN** 舊分類與另一分類共用新名稱，使用者未變更分類
- **THEN** 保留舊 ID 與交易，搜尋新名稱能找到兩組資料，原始 API 仍可依 ID 查詢

#### Scenario: 標籤分攤與投資

- **WHEN** 交易及歷史抵扣名稱合併
- **THEN** 依群組顯示淨額，保留分攤紀錄及標籤總收支，投資投入與回收仍依原始交易判斷

## 核對依據

實作與文件

- [第一銀行交易](../../../apps/worker/src/sources/firstbank/protocol.ts)
- [shared/activity/compound-rule.ts](../../../shared/activity/compound-rule.ts)
- [apps/web/src/shared/ui/RuleConditions.svelte](../../../apps/web/src/shared/ui/RuleConditions.svelte)
- [apps/worker/src/features/classification/service.ts](../../../apps/worker/src/features/classification/service.ts)
- [apps/worker/src/features/bank/result-repository.ts](../../../apps/worker/src/features/bank/result-repository.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/features/classification/system-categories.test.ts](../../../apps/worker/tests/features/classification/system-categories.test.ts)
- [apps/worker/tests/features/bank/calculation-exclusion.test.ts](../../../apps/worker/tests/features/bank/calculation-exclusion.test.ts)
- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
