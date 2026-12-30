# 投資資金流

## Purpose

Measure capital movements from posted bank transactions without adding trade executions twice.

## Requirements

### Requirement: 統計口徑

**SHALL**　自 2026-07-01 起只統計已入帳的投資銀行資金，以交易 ID 去重，按選取區間列投入、回收、淨投入。

#### Scenario: 銀行扣款 1000、回收 400，另有同一筆券商成交

- **WHEN** 銀行扣款 1000、回收 400，另有同一筆券商成交
- **THEN** 投入 1000，回收 400，淨投入 600，信用卡、手動現金與券商成交不重算

### Requirement: 分項與例外

**SHALL**　分股票、加密貨幣及其他，逐筆種類與計入開關獨立於日常排除，原摘要優先於別名。

#### Scenario: 申購預扣和退還、配息或費用出現

- **WHEN** 申購預扣和退還、配息或費用出現
- **THEN** 預扣與退還僅列明細，股息與費用不增加本金，投資本金預設不進日常收支

### Requirement: 損益與舊資料

**SHALL**　已實現損益按手動記錄計算，保留舊標籤與特殊備註行，不把舊期初投入加入統計。

#### Scenario: 只有回收金額，沒有成本或損益紀錄

- **WHEN** 只有回收金額，沒有成本或損益紀錄
- **THEN** 標為缺少資料，不能把回收當成獲利，也不從過去持倉猜成本

## 核對依據

實作與文件

- [shared/activity/investment-flow.ts](../../../shared/activity/investment-flow.ts)
- [apps/web/src/features/activity/model/investment-report.ts](../../../apps/web/src/features/activity/model/investment-report.ts)
- [apps/web/src/features/activity/model/investment-settings.ts](../../../apps/web/src/features/activity/model/investment-settings.ts)
- [apps/web/src/features/activity/model/investment-profit.ts](../../../apps/web/src/features/activity/model/investment-profit.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
- [apps/worker/tests/features/bank/calculation-exclusion.test.ts](../../../apps/worker/tests/features/bank/calculation-exclusion.test.ts)
