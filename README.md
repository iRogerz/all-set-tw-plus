<p align="center">
  <img src="apps/web/public/icon-512x512.png" alt="不用記帳 Logo" width="160">
</p>

# 不用記帳

**ALL SET — 自動同步銀行、信用卡、投資與電子發票的自架個人財務整合工具。**

[![請我喝杯咖啡](images/sponsor.svg)](https://tedlin1993.github.io/all-set-tw/sponsor/)

使用 [Cloudflare 免費方案](https://developers.cloudflare.com/workers/platform/pricing/) 即可使用全部功能，無需自行準備伺服器。每日用量受免費額度限制。

[支援資料來源](#支援資料來源) · [免費部署](#免費部署) · [安全機制](#安全機制) · [AI 助理](docs/006-mcp.md)

## 目前介面

桌機和手機都能查看淨資產與資產走勢。打開總覽，就能看到這個月存下多少錢、哪幾類支出最多。

| 桌面版總覽                                                                                                                         | 手機版總覽                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| <a href="images/screenshots/01-dashboard.png"><img src="images/screenshots/01-dashboard.png" alt="桌面版總覽畫面" width="720"></a> | <a href="images/screenshots/02-overview-mobile.png"><img src="images/screenshots/02-overview-mobile.png" alt="手機版總覽畫面" width="260"></a> |

### 每月的錢都花在哪裡？

在「活動 → 分析」比較近半年的收入、支出與淨流入。選一個月份，就能查看各類收支占比。已配對的刷卡交易與電子發票只算一次。

<table>
  <tr>
    <th width="60%">活動分析</th>
    <th width="40%">資產清冊</th>
  </tr>
  <tr>
    <td rowspan="3"><a href="images/screenshots/04-activity.png"><img src="images/screenshots/04-activity.png" alt="近半年現金流趨勢與當月收支分類占比"></a></td>
    <td><a href="images/screenshots/03-assets.png"><img src="images/screenshots/03-assets.png" alt="按金融機構查看帳戶餘額與投資持倉"></a></td>
  </tr>
  <tr>
    <th>排程同步與 AI 自動分類</th>
  </tr>
  <tr>
    <td><a href="images/screenshots/05-settings.png"><img src="images/screenshots/05-settings.png" alt="設定總覽顯示資料來源同步狀態、每日排程與 AI 分類結果"></a></td>
  </tr>
</table>

以上畫面使用匿名 Demo 資料，點選圖片可放大查看。

## 本站操作

「分析 → 投資」從 2026-07-01 起只按銀行入帳日統計已入帳的投資分類交易。扣款算投入，入帳算回收，淨投入為兩者之差。可依股票、加密貨幣及其他設定期初淨投入（追蹤前投入減回收），只加到累計淨投入。累計數字統計至所選月份，已實現損益只加總有填成本與賣出淨額的紀錄。券商成交不再加總，帳戶頁保留持倉。申購預扣與退還只列明細。可在「明細」點選投資交易，調整投資種類或切換「計入投資統計」，不影響日常收支設定。舊投資標籤保留判讀，無須再加標籤。回收款可填賣出淨額與對應成本計算損益，純提領請留空。

僅計入標籤的獨立支出會列在該標籤明細中，不影響每月收支或帳戶餘額。刪除標籤時會同步移除其中的獨立支出。

在交易明細點「新增標籤」建立或套用標籤。從「分析 → 標籤」查看全部月份合計，展開可查看明細與收入。選「管理標籤」可改名或移除，交易仍會保留。標籤會以 #名稱 儲存在備註，編輯備註時請保留要使用的標籤。

手機首頁顯示淨資產，從「帳戶」查看資產配置，點選分類可定位到對應清冊。從「分析」切換收入與支出圓環，從「明細」切換分類橫條與逐筆交易。

在手機「我的」或桌面「設定總覽」查看最近一次排程同步的新增紀錄與資產變化。點「同步所有」並確認後，依序送出已設定的來源（含已關閉自動排程的來源），略過同步中的來源。結果可到「資料來源與連接器」查看。

在「明細」打開銀行或信用卡交易，點選分類圖示後可選「只改這筆」或「建立自動規則」。多條件規則預設比對原名、銀行、帳戶、方向、幣別與原幣金額，可加上每月日期、第二關鍵字、可用的交易對象或自訂顯示名稱。預覽只列出已載入的交易，儲存後也會比對其他符合生效日期的交易。到「我的 → 分類」可編輯、排序、停用或刪除規則。

## 主要功能

- **財務總覽**：一頁查看淨資產、歷史趨勢與本月收支。
- **資產整合**：集中查看存款、信用卡、貸款、投資與加密貨幣，也能手動記錄不動產、保險等資產。
- **收支分析**：統整交易與發票紀錄，可查看分類統計與搜尋發票品項。
- **發票配對**：自動配對電子發票與刷卡、轉帳交易，避免重複計算支出。
- **自動分類**：透過 AI 或自訂規則將消費分類，也能手動調整。
- **排程同步**：定時更新資料，查看每次新增的紀錄與資產變化。
- **手機與推播**：可加入手機主畫面，接收同步結果、繳款與定存到期提醒。
- **AI 助理**：透過 [MCP](docs/006-mcp.md) 讓 ChatGPT、Codex 等助理查詢財務資料、記錄現金收支、管理分類與觸發同步。

## 支援資料來源

| 資料來源          | 支援內容                                                                             | 登入與驗證                              |
| ----------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| 電子發票載具      | 發票・品項明細                                                                       | App 登入                                |
| 集保 e 存摺       | 持倉・投資交易・存款（[交割帳戶支援銀行](https://epassbook.tdcc.com.tw/zh/g1.aspx)） | App 登入；首次可能需要 OTP              |
| 玉山銀行          | 存款・信用卡                                                                         | 網銀登入                                |
| 國泰世華銀行      | 存款・信用卡・貸款                                                                   | 網銀登入；額外驗證需人工處理            |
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

點擊下方按鈕。Cloudflare 會在你的 GitHub 帳號建立新的 repository、自動建立 D1 Database，並部署至 Cloudflare Workers：

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/TedLin1993/all-set-tw)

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
- **資料移除**：「解除連結」會刪除帳密與登入狀態並停止同步。也可一併刪除該來源已同步的資料，刪除後無法復原。
- **AI 助理**：連線後具有與網頁版相同的存取權限，查詢結果會傳送至該 AI 服務。
- **金鑰管理**：目前不支援金鑰輪替，刪除或更換加密金鑰後需重新設定所有連接器。

## 支持這個專案

「不用記帳」完全免費開源。

如果這個專案幫你省下了記帳的時間，歡迎給個 Star、回報問題或提交 PR，也可以請我喝杯咖啡，支持我持續開發與維護。

[![請我喝杯咖啡](images/sponsor.svg)](https://tedlin1993.github.io/all-set-tw/sponsor/)

聯絡信箱：`contact@tedlinweb.uk`

## 免責聲明

本程式僅供個人研究與自用，未與臺灣集中保管結算所、財政部、金融監督管理委員會、各銀行或任何金融機構合作，亦未獲前述機構授權或背書。本程式所呈現之資料以您自行提供之憑證取得，作者不保證資料之即時性、正確性與完整性，亦不對因使用本程式所產生之任何直接或間接損失負責。請勿將本程式用於任何商業用途。

## License

本專案採用 [MIT License](LICENSE)，並保留原專案的著作權與授權聲明。

> 本專案以 [kevchentw/taiwan-fin-hub](https://github.com/kevchentw/taiwan-fin-hub) 為基礎發展而來。感謝原作者與貢獻者奠定專案基礎。
