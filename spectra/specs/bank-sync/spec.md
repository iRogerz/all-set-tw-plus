# 銀行分項與復原

## Purpose

Keep successful products usable when another product cannot be confirmed.

## Requirements

### Requirement: 同步項目

**SHALL**　各銀行只顯示支援的存款、外幣、卡片、貸款，預設自動偵測，至少啟用一項，手動與排程共用。

#### Scenario: 關閉卡片後共用總覽仍傳回卡片

- **WHEN** 關閉卡片後共用總覽仍傳回卡片
- **THEN** 忽略停用項目的寫入與清理，保留舊卡片及最後餘額

### Requirement: 部分成功

**SHALL**　可隔離的查詢失敗僅寫入成功項目，再以 failed 及 SYNC_PARTIAL 回報受影響項目。

#### Scenario: 存款更新而卡片格式錯誤

- **WHEN** 存款更新而卡片格式錯誤
- **THEN** 存款與其有效交易保存，舊卡費不被清空，來源顯示部分成功。無有效成功項目時回報失敗

### Requirement: 無產品證據

**SHALL**　只接受該來源明確的無產品回覆、完整且有效的空結果或使用者關閉。空頁、逾時及相互矛盾的證據不可當成功。

#### Scenario: 台新查無帳單、聯邦或樂天貸款失敗，或持卡證據與回覆相互矛盾

- **WHEN** 台新查無帳單、聯邦或樂天貸款失敗，或持卡證據與回覆相互矛盾
- **THEN** 依來源驗證產品資格，無充分證據就保留舊值並指出失敗項目

### Requirement: 國泰存款

**SHALL**　台幣帳號與金額需載入完整且穩定，外幣採成功回覆的原幣活存資料。

#### Scenario: 外幣清單成功但為空，或缺少必要明細

- **WHEN** 外幣清單成功但為空，或缺少必要明細
- **THEN** 前者不虛構零餘額，後者回報分項失敗，診斷不記帳號或金額

### Requirement: 共用驗證

**SHALL**　登入失效、驗證碼、需要互動或全域連線失敗沿用整體失敗及重驗流程。

#### Scenario: 執行期間出現 OTP 或失效工作階段

- **WHEN** 執行期間出現 OTP 或失效工作階段
- **THEN** 停止或提示重新驗證，不包裝成無卡或局部成功

### Requirement: 華南與舊卡

**SHALL**　整合官方華南歸戶時保留個別同步狀態、舊交易與個人偏好。

#### Scenario: 新舊卡交易合併或其中一項未完成

- **WHEN** 新舊卡交易合併或其中一項未完成
- **THEN** 避免重複計算與清除未更新項目，對照舊交易分割及配對資料

### Requirement: 分項通知

**SHALL**　手動或排程同步的個別通知如有分項錯誤說明，顯示「同步部分成功」及該來源的失敗項目。

#### Scenario: 部分成功的來源通知

- **WHEN** 同步有成功資料且只缺外幣項目，通知已開啟
- **THEN** 提醒使用者檢查外幣同步，不把全行顯示為完成

請搭配[逐行驗證範圍](../../banks.md)核對支援項目。

## 核對依據

實作與文件

- [推播內容](../../../apps/worker/src/features/notifications/payload.ts)
- [shared/bank-sync-items.ts](../../../shared/bank-sync-items.ts)
- [apps/worker/src/sources/bank-items.ts](../../../apps/worker/src/sources/bank-items.ts)
- [apps/worker/src/features/sync/bank-items.ts](../../../apps/worker/src/features/sync/bank-items.ts)
- [apps/worker/src/features/sync/manual-sync.ts](../../../apps/worker/src/features/sync/manual-sync.ts)
- [docs/004-connector-development.md](../../../docs/004-connector-development.md)

相關回歸測試（部分情境仍需人工驗收）

- [apps/worker/tests/sources/taishin/connector.test.ts](../../../apps/worker/tests/sources/taishin/connector.test.ts)
- [apps/worker/tests/sources/cathaybk/deposits.test.ts](../../../apps/worker/tests/sources/cathaybk/deposits.test.ts)
- [apps/worker/tests/sources/hncb/repository.test.ts](../../../apps/worker/tests/sources/hncb/repository.test.ts)
- [apps/worker/tests/sources/rakuten/connector.test.ts](../../../apps/worker/tests/sources/rakuten/connector.test.ts)
- [apps/worker/tests/sources/ubot/ubot.test.ts](../../../apps/worker/tests/sources/ubot/ubot.test.ts)
