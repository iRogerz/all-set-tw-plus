# 帳戶與持倉

## Purpose

Separate holdings, liquid assets and institutions from the home summary.

## Requirements

### Requirement: 資產配置

**SHALL**　帳戶頁首顯示總資產與對比色比例條，各類等寬顯示名稱及比例，不重複首頁淨資產摘要。

#### Scenario: 無可用分母或持倉為空

- **WHEN** 無可用分母或持倉為空
- **THEN** 無法計算的比例顯示破折號，空庫存不產生多餘分類

### Requirement: 獨立收合

**SHALL**　金融機構、證券及加密貨幣按來源各自展開，持倉與銀行現金流分開。

#### Scenario: 展開集保或其中一間交易所

- **WHEN** 展開集保或其中一間交易所
- **THEN** 其餘來源不被連動展開，持倉保留原幣、碎股精度及未知值

### Requirement: 新增資產

**SHALL**　帳戶頁加號提供連結來源和手動資產入口，空帳戶仍可設定現金。

#### Scenario: 從新增選單進入連結後返回

- **WHEN** 從新增選單進入連結後返回
- **THEN** 回到正確入口，不重建已連結帳戶

## 核對依據

實作與文件

- [apps/web/src/features/assets/AssetsPage.svelte](../../../apps/web/src/features/assets/AssetsPage.svelte)
- [apps/web/src/features/assets/components/AccountDisclosure.svelte](../../../apps/web/src/features/assets/components/AccountDisclosure.svelte)
- [apps/web/src/features/assets/components/InvestmentSources.svelte](../../../apps/web/src/features/assets/components/InvestmentSources.svelte)
- [apps/web/src/shared/ui/NetWorthSummary.svelte](../../../apps/web/src/shared/ui/NetWorthSummary.svelte)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/assets.spec.ts](../../../apps/web/e2e/assets.spec.ts)
- [apps/web/src/features/assets/model/summary.test.ts](../../../apps/web/src/features/assets/model/summary.test.ts)
