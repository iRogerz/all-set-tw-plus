# 官方整合與部署

## Purpose

Keep the Plus deployment and upstream merge path independent of the specification tools.

## Requirements

### Requirement: 獨立建置

**SHALL**　Plus 以目前提交建置，保留社群部署標記、本庫工作流程及既有 Worker 遷移序列。

#### Scenario: 重新建置已部署的 Plus 提交

- **WHEN** 重新建置已部署的 Plus 提交
- **THEN** 不偷換成官方最新程式，不要求 CI 安裝 Spectra，不重新建立 D1

### Requirement: 上游基準

**SHALL**　按最近的 Taiwan-Fin-Hub-Upstream 記錄進行三方整合，保留本地非衝突檔案與規格，僅沿用既有安全的文件重建特例。

#### Scenario: 官方與 Plus 同時修改同段程式

- **WHEN** 官方與 Plus 同時修改同段程式
- **THEN** 自動更新停止並回報衝突，不自動覆蓋客製行為，不推送未解決結果

### Requirement: 公開邊界

**SHALL**　範例、測試及規格只用合成資料，保留 MIT 授權、來源說明與 Plus 示範畫面。

#### Scenario: 分享給其他部署者

- **WHEN** 分享給其他部署者
- **THEN** 不包含個人部署設定、私有紀錄、銀行原始回應或憑證

### Requirement: 維護者的上游檢查排程

**SHALL**　維護者的本機 Codex 每天台北時間 09:00 檢查官方更新及待辦。此排程獨立於銀行同步與部署者選用的 GitHub workflow。

#### Scenario: 發現安全漏洞、帳務錯誤或使用中銀行的問題

- **WHEN** 任一項影響 Plus，包含共用程式造成的間接影響，且能安全分離修復
- **THEN** 依專案規範測試，全部通過且遠端未變才推送 main 並確認 CI 與正式部署。單項修補不得將其他上游變更標成已整合

#### Scenario: 銀行近期同步失敗或僅手動同步

- **WHEN** 判斷受影響銀行是否仍在使用
- **THEN** 依授權可讀的連結設定判斷，讀不到時註明最近確認資訊的限制，不能僅因缺少成功紀錄而排除

#### Scenario: 修補包含介面變動

- **WHEN** 樣式、文案或操作會改變，即使修補很緊急
- **THEN** 先列差異、影響及建議，經確認才修改介面。可獨立驗證的非介面急修可先處理

#### Scenario: 例行變更等待月評

- **WHEN** 每月 1 日執行，或當日漏跑後本月首次可執行
- **THEN** 按來源提交彙整其他更新的效益、風險及建議，記錄評估月份避免重複。未核准前保留待辦，不自動合併

## 核對依據

實作與文件

- [scripts/sync-upstream.mjs](../../../scripts/sync-upstream.mjs)
- [scripts/cloudflare-build.mjs](../../../scripts/cloudflare-build.mjs)
- [deploy/community.md](../../../deploy/community.md)
- [wrangler.app.toml](../../../wrangler.app.toml)
- [docs/005-deployment.md](../../../docs/005-deployment.md)

相關回歸測試（部分情境仍需人工驗收）

- [scripts/sync-upstream.test.mjs](../../../scripts/sync-upstream.test.mjs)
- [scripts/cloudflare-build.test.mjs](../../../scripts/cloudflare-build.test.mjs)
