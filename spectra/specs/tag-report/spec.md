# 標籤與活動分攤

## Purpose

Report the net cost of a complete event across months while preserving monthly cash flow.

## Requirements

### Requirement: 標籤編輯

**SHALL**　以空白分隔的井字標籤標記原交易，跨頁載入後去重，隱藏投資控制標籤。

#### Scenario: 跨月批次改名或移除途中有一筆失敗

- **WHEN** 跨月批次改名或移除途中有一筆失敗
- **THEN** 核對最新備註，不覆寫其他文字與投資設定，保留成功項並重查

### Requirement: 活動期間

**SHALL**　有起訖日時以區間交集決定活動是否可見，無日期時按交易月份。顯示整個活動的淨花費。

#### Scenario: 上月預訂、本月出發、下月收到分攤

- **WHEN** 上月預訂、本月出發、下月收到分攤
- **THEN** 在活動月看得到完整支出扣除收入，不將交易移到其他月份

### Requirement: 分攤與獨立支出

**SHALL**　分攤可抵扣指定分類，分類圓餅圖使用活動副本。獨立支出只影響標籤。

#### Scenario: 交通支出 800、同類分攤 300、獨立住宿 400

- **WHEN** 交通支出 800、同類分攤 300、獨立住宿 400
- **THEN** 活動淨額 900，交通 500，住宿 400，月收支和帳戶不多出 400

### Requirement: 多選篩選

**SHALL**　分析收支與明細支援符合任一或排除任一，獨立活動統計另列。

#### Scenario: 同一交易同時命中兩個所選標籤

- **WHEN** 同一交易同時命中兩個所選標籤
- **THEN** 只看時計一次，排除時計零次，清空同時重設搜尋與排除模式

## 核對依據

實作與文件

- [apps/web/src/features/activity/model/tags.ts](../../../apps/web/src/features/activity/model/tags.ts)
- [apps/web/src/features/activity/components/TagReport.svelte](../../../apps/web/src/features/activity/components/TagReport.svelte)
- [apps/web/src/features/activity/components/TagEditor.svelte](../../../apps/web/src/features/activity/components/TagEditor.svelte)
- [apps/worker/src/features/activity/route.ts](../../../apps/worker/src/features/activity/route.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
