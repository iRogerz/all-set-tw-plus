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
