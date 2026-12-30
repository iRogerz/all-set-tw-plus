# 同步控制與報告

## Purpose

Separate manual dispatch, scheduled results and connector-level recovery.

## Requirements

### Requirement: 集中同步

**SHALL**　手機在「我的」、桌面在設定總覽提供同步所有，確認後依序送出，略過執行中來源。

#### Scenario: 一個來源無法送出，其他來源可用

- **WHEN** 一個來源無法送出，其他來源可用
- **THEN** 繼續送其他來源，分列略過和失敗，不將送出當成完成

### Requirement: 排程回報

**SHALL**　最近排程成功時收合，異常時展開來源、失敗項目或待驗證狀態，免重複警告區。

#### Scenario: 打開各來源活動並重新取得同一批次

- **WHEN** 打開各來源活動並重新取得同一批次
- **THEN** 按需載入新增、入帳及補發票明細，保留展開狀態，不把一般手動結果混成新排程

### Requirement: 報告成本

**SHALL**　單一銀行持鎖且無報告或補寫批次時省略報告擷取，仍計新增筆數。

#### Scenario: 混合來源、分段寫入或來源不明

- **WHEN** 混合來源、分段寫入或來源不明
- **THEN** 改由暫存資料判斷歸屬，不能因優化而漏記報告

## 核對依據

實作與文件

- [apps/web/src/features/settings/components/SyncCenter.svelte](../../../apps/web/src/features/settings/components/SyncCenter.svelte)
- [apps/web/src/features/settings/components/LatestSyncReportCard.svelte](../../../apps/web/src/features/settings/components/LatestSyncReportCard.svelte)
- [apps/worker/src/features/sync/reports/repository.ts](../../../apps/worker/src/features/sync/reports/repository.ts)
- [apps/worker/src/features/sync/scheduling/scheduler.ts](../../../apps/worker/src/features/sync/scheduling/scheduler.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
- [apps/web/e2e/bank-verification.spec.ts](../../../apps/web/e2e/bank-verification.spec.ts)
- [apps/worker/tests/features/sync/drizzle-runtime.test.ts](../../../apps/worker/tests/features/sync/drizzle-runtime.test.ts)
