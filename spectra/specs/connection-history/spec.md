# 連結生命週期

## Purpose

Preserve history while excluding disconnected accounts from current totals and reminders.

## Requirements

### Requirement: 保留資料解除連結

**SHALL**　只有確認解除的銀行退出帳戶、首頁資產負債、即將付款、圖示紅點及繳款與定存提醒。

#### Scenario: 選擇保留資料後解除連結

- **WHEN** 選擇保留資料後解除連結
- **THEN** 舊交易仍可查詢，停用排程或狀態未載入不視為解除

### Requirement: 歷史快照

**SHALL**　依 UTC 快照日期記錄解除期間，從解除日起至重連日前排除該銀行。

#### Scenario: 重新連結後重新計算存款歷史

- **WHEN** 重新連結後重新計算存款歷史
- **THEN** 解除前舊值保留，解除期間不回填，重連日起恢復計入

### Requirement: 延後刪除

**SHALL**　未連結來源可查看保留範圍，刪除需再次確認並檢查連結狀態。

#### Scenario: 預覽後銀行已重連才送出舊刪除請求

- **WHEN** 預覽後銀行已重連才送出舊刪除請求
- **THEN** 拒絕過期刪除，保留新狀態和其他來源資料

## 核對依據

實作與文件

- [apps/worker/src/features/connectors/service.ts](../../../apps/worker/src/features/connectors/service.ts)
- [apps/worker/src/features/net-worth/repository.ts](../../../apps/worker/src/features/net-worth/repository.ts)
- [apps/worker/src/features/notifications/service.ts](../../../apps/worker/src/features/notifications/service.ts)
- [apps/web/src/app/app-badge.ts](../../../apps/web/src/app/app-badge.ts)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/features/connectors/service.test.ts](../../../apps/worker/tests/features/connectors/service.test.ts)
- [apps/worker/tests/features/notifications/payment-reminders.test.ts](../../../apps/worker/tests/features/notifications/payment-reminders.test.ts)
- [apps/web/src/app/app-badge.test.ts](../../../apps/web/src/app/app-badge.test.ts)
