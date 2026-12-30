# 設定、匯率與助理

## Purpose

Keep settings, rate refresh and assistant operations consistent with the ledger.

## Requirements

### Requirement: 設定入口

**SHALL**　手機統一由我的頁面進入設定，首頁缺匯率捷徑直達匯率面板。

#### Scenario: 透過捷徑返回設定

- **WHEN** 透過捷徑返回設定
- **THEN** 使用同一套導覽和樣式，更新紀錄指向 Plus 專案，不展示贊助入口

### Requirement: 自動匯率

**SHALL**　非示範環境每十分鐘檢查首次、每日台北 05:30 到期與缺少匯率的非零外幣，保留手動更新。

#### Scenario: 供應商暫時失敗或不支援某幣別

- **WHEN** 供應商暫時失敗或不支援某幣別
- **THEN** 保留原值，失敗下輪重試，未支援幣別等下一輪每日更新，避免重複請求

### Requirement: 助理契約

**SHALL**　MCP 透過既有授權入口描述複合分類、現金規則、標籤計畫及獨立支出、帳單補登和分割。

#### Scenario: 用助理預覽帳單或更新分項

- **WHEN** 用助理預覽帳單或更新分項
- **THEN** 遵循同一 API 的授權、輸入檢查、預覽與版本衝突條件

## 核對依據

實作與文件

- [apps/web/src/features/settings/SettingsPage.svelte](../../../apps/web/src/features/settings/SettingsPage.svelte)
- [apps/web/src/features/settings/components/MobileMore.svelte](../../../apps/web/src/features/settings/components/MobileMore.svelte)
- [apps/worker/src/features/exchange-rates/service.ts](../../../apps/worker/src/features/exchange-rates/service.ts)
- [apps/worker/src/features/mcp/api.ts](../../../apps/worker/src/features/mcp/api.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/features/exchange-rates/service.test.ts](../../../apps/worker/tests/features/exchange-rates/service.test.ts)
- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
