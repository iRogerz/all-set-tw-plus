<p align="center">
  <img src="apps/web/public/icon-512x512.png" alt="不用記帳 Logo" width="160">
</p>

# 不用記帳 Plus

**ALL SET — 自動同步銀行、信用卡、投資與電子發票的自架個人財務整合工具。**

使用 [Cloudflare 免費方案](https://developers.cloudflare.com/workers/platform/pricing/) 即可使用全部功能，無需自行準備伺服器。每日用量受免費額度限制。

[支援資料來源](#支援資料來源) · [免費部署](#免費部署) · [安全機制](#安全機制) · [AI 助理](docs/006-mcp.md)

## 目前介面

在首頁看淨資產走勢，到分析比較各類花費。收支表可切換分類與逐筆明細，也能將同一筆付款分到不同類別。

| 資產總覽                                            | 收支分析                                            | 支出分類                                        | 帳務分割                                               |
| --------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------ |
| ![首頁與資產走勢](images/screenshots/plus-home.png) | ![收支分類圓環](images/screenshots/plus-report.png) | ![分類與占比](images/screenshots/plus-list.png) | ![市集消費拆出午餐](images/screenshots/plus-split.png) |

畫面取自 Plus 版，使用虛構帳務資料。

## 主要功能

- **財務總覽**：一頁查看淨資產、歷史趨勢與本月收支。
- **資產整合**：集中查看存款、信用卡、貸款、投資與加密貨幣，也能手動記錄不動產、保險等資產。
- **收支分析**：統整交易與發票紀錄，可查看分類統計與搜尋發票品項。
- **發票配對**：自動配對電子發票與刷卡、轉帳交易，避免重複計算支出。
- **自動分類**：透過 AI 或自訂規則將消費分類，也能手動調整。
- **匯率**：每天自動更新參考匯率，新增外幣缺少匯率時由背景排程補抓。也可以在「我的」→「匯率」手動更新。
- **排程同步**：定時更新資料，查看每次新增的紀錄與資產變化。
- **手機與推播**：可加入手機主畫面，接收同步結果、繳款與定存到期提醒。
- **AI 助理**：透過 [MCP](docs/006-mcp.md) 讓 ChatGPT、Codex 等助理查詢財務資料、記錄現金收支、管理分類與觸發同步。

## 支援資料來源

| 資料來源          | 支援內容                                                                             | 登入與驗證                              |
| ----------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| 電子發票載具      | 發票・品項明細                                                                       | App 登入                                |
| 集保 e 存摺       | 持倉・投資交易・存款（[交割帳戶支援銀行](https://epassbook.tdcc.com.tw/zh/g1.aspx)） | App 登入；首次可能需要 OTP              |
| 玉山銀行          | 存款・信用卡                                                                         | 網銀登入                                |
| 國泰世華銀行      | 存款・信用卡・貸款                                                                   | 網銀登入；AI 自動辨識驗證碼；OTP 需人工 |
| 永豐行動銀行      | 存款・信用卡・貸款                                                                   | 網銀登入；AI 自動辨識驗證碼             |
| 台新銀行          | 存款・信用卡                                                                         | 網銀登入；AI 自動辨識驗證碼             |
| 中國信託銀行      | 存款・信用卡・貸款                                                                   | App API；App／Email 兩階段驗證          |
| 王道銀行          | 存款                                                                                 | App 登入；AI 自動辨識驗證碼             |
| 華南銀行          | 存款・信用卡                                                                         | 網銀登入；AI 自動辨識驗證碼             |
| 新光銀行          | 存款・信用卡                                                                         | App 登入                                |
| 第一銀行          | 存款・信用卡                                                                         | 網銀登入；AI 自動辨識驗證碼             |
| 凱基銀行          | 存款                                                                                 | 網銀登入；AI 自動辨識驗證碼             |
| 兆豐銀行          | 存款・信用卡・貸款                                                                   | App 登入；AI 自動辨識驗證碼             |
| 將來銀行          | 存款                                                                                 | 網銀登入；AI 自動辨識驗證碼             |
| 樂天國際銀行      | 存款・貸款                                                                           | 網銀登入；AI 自動辨識驗證碼             |
| 台北富邦銀行      | 存款・信用卡                                                                         | 網銀或信用卡會員登入；AI 自動辨識驗證碼 |
| 遠東商銀          | 存款・信用卡                                                                         | 網銀登入；AI 自動辨識驗證碼             |
| 聯邦 New New Bank | 存款・信用卡・貸款                                                                   | App API 登入                            |
| Binance           | 加密貨幣持倉                                                                         | 唯讀 API Key                            |
| MAX 交易所        | 加密貨幣持倉                                                                         | 唯讀 API Key                            |
| 彰化銀行          | 存款・信用卡・貸款                                                                   | 網銀登入；AI 自動辨識驗證碼             |
| 永豐金證券        | 台股・美股持倉・損益・投資交易（含豐存股）                                           | 帳密登入；首次憑證可能需生日與 OTP      |

「存款」含帳戶餘額與交易明細，「信用卡」含帳單與消費明細，「貸款」含餘額與還款條件；各銀行可取得的幣別與交易期間依其網銀或 App 提供的範圍而定。

## 使用限制

- 連接器依賴外部網頁、App API 與回應格式；資料來源改版後可能需要更新才能恢復同步。
- 系統不會繞過圖形驗證碼、OTP、裝置驗證等互動式安全機制；需要人工處理時會停止同步並顯示提示。
- 同步最多執行 10 分鐘；電子發票與集保包含 Queue 等待時間。停滯工作由排程恢復，也可在資料來源面板重試；逾時後需重新啟動同步。
- 部分銀行自動登入可能中斷你正在使用的官方 App 或網銀工作階段。
- 資料更新時間與完整性取決於外部服務，不應視為銀行、券商或財政部的即時正式對帳資料。
- Binance、MAX 請建立**只開啟讀取權限**的 API Key；兩者透過 Cloudflare Browser Run 同步，與瀏覽器型銀行共用每日免費額度。

## 免費部署

本專案使用的 Workers、D1、Queues、Workers AI 與 Browser Run 均提供免費額度。各項免費額度並非無限；超過服務限制時，相關功能可能暫停至額度重置。

### 部署前準備：註冊帳號

請先註冊並登入以下兩個帳號；已有帳號可直接登入：

- [Cloudflare 帳號](https://dash.cloudflare.com/sign-up)：用來部署網站、儲存金融資料與設定登入保護。
- [GitHub 帳號](https://github.com/signup)：用來存放部署用的程式碼。

### 步驟一：一鍵部署

這是基於 [不用記帳](https://github.com/TedLin1993/all-set-tw) 的 Plus 版，包含客製介面、投資分析、活動標籤與現金錢包。若要自行開發，請先看 [Fork 與更新方式](deploy/community.md)。

點擊下方按鈕。Cloudflare 會在你的 GitHub 帳號建立新的 repository、自動建立 D1 Database，並部署至 Cloudflare Workers：

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/iRogerz/all-set-tw-plus)

首次使用時，依畫面透過 **Git account → New Github Connection → Install & Authorize** 授權 Cloudflare 存取 GitHub。

開啟 **Protect with Cloudflare Access**，設定：

- **Scope：All traffic**，保護正式與預覽部署
- **Authentication policy：Cloudflare account**，限定你的 Cloudflare 帳戶成員登入
- **Session duration**：可保留預設 **24 hours**；想延長可選 **7 days**

<img src="images/deploy-access-on-create.png" alt="Access 套用至 All traffic 並選擇 Cloudflare account" width="700">

確認後點擊 **Deploy**，頁面會自動跳轉至 **Builds**。登入驗證設定會自動取得，後續更新也會沿用。

### 步驟二：確認部署

1. 等該次 build 顯示成功後，點擊右上角的 **Visit** 開啟 Worker 的 `workers.dev` 網址；若未出現 **Visit** 按鈕，請先重新整理 Worker 頁面
2. 進入網站後，前往「設定 → 資料來源」，按「新增資料來源」選擇機構並設定連接器
3. 點擊同步以取得最新資料

<a href="images/deploy-success.png"><img src="images/deploy-success.png" alt="Cloudflare build 成功畫面與右上角的 Visit 按鈕" width="700"></a>

部署後可[延長登入期限](docs/005-deployment.md#延長登入期限)。登入遇到問題或需要更新版本時，請參考[進階部署與更新](docs/005-deployment.md)。

## 開發指南

- **前端**：Svelte 5、TypeScript、Tailwind CSS 4、shadcn-svelte
- **後端**：Cloudflare Workers、Hono、D1、Access、Browser Run、Workers AI、Cron Triggers、Queues

[本機開發](docs/005-deployment.md#本機開發) · [前端架構](docs/003-frontend-architecture.md) · [後端架構](docs/002-backend-architecture.md) · [連接器開發](docs/004-connector-development.md) · [提交前檢查](AGENTS.md#提交與-pr-前必跑檢查)

## 安全機制

- **登入保護**：網站透過 Cloudflare Access 限制存取，只有獲授權的使用者能登入。
- **帳密加密**：連接器帳密以 AES-GCM 加密後儲存，資料庫不保存明文帳密。
- **資料移除**：「解除連結」會刪除帳密與登入狀態並停止同步。只解除連結時，首頁目前淨資產與帳戶頁配置會一併排除該銀行的存款、信用卡和貸款。重新連結後恢復計算，交易明細、收支與歷史淨資產保留。即將付款及後續每日淨資產也排除解除期間的銀行，舊版已解除的來源自升級日起排除。可在解除時一併刪除，或日後從「我的 → 資料來源 → 管理解除連結後的資料」預覽並永久刪除，刪除後將重算存款歷史且無法復原。
- **手動記帳**：在「明細」右下角點鉛筆新增現金收支或轉入、轉出。轉入與轉出只影響現金餘額，不計入收支。在「帳戶 → 現金錢包」可校正餘額，或逐一開啟 ATM 提款自動轉入。預設關閉，啟用後只處理當天起新入帳、摘要明確且金額為整百的新台幣提款。已同步的交易不回填，合併手續費等未辨識的交易請自行核對。
- **AI 助理**：連線後具有與網頁版相同的存取權限，查詢結果會傳送至該 AI 服務。
- **金鑰管理**：目前不支援金鑰輪替，刪除或更換加密金鑰後需重新設定所有連接器。

## 免責聲明

本程式僅供個人研究與自用，未與臺灣集中保管結算所、財政部、金融監督管理委員會、各銀行或任何金融機構合作，亦未獲前述機構授權或背書。本程式所呈現之資料以您自行提供之憑證取得，作者不保證資料之即時性、正確性與完整性，亦不對因使用本程式所產生之任何直接或間接損失負責。請勿將本程式用於任何商業用途。

## License

本專案採用 [MIT License](LICENSE)，並保留原專案的著作權與授權聲明。

> 本專案以 [TedLin1993/all-set-tw（不用記帳）](https://github.com/TedLin1993/all-set-tw) 為基礎，延續 [Taiwan Fin Hub](https://github.com/kevchentw/taiwan-fin-hub) 的工作。感謝原作者與所有貢獻者。
