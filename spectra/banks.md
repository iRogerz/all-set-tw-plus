# 銀行同步驗證範圍

本表按 Plus `d9f25a21` 的 [銀行項目](../shared/bank-sync-items.ts) 與 [來源目錄](../shared/connector-catalog.ts) 計算。✓ 代表程式提供此同步項目，— 代表沒有獨立項目。**這不是銀行即時連線成功率。** 本次文件導入未登入任何銀行，也不推定使用者擁有哪些帳戶。

| 來源                                                         | 存款 | 外幣 | 信用卡 | 貸款 |
| ------------------------------------------------------------ | ---- | ---- | ------ | ---- |
| [玉山銀行](../apps/worker/src/sources/esun/sync.ts)          | ✓    | ✓    | ✓      | —    |
| [國泰世華銀行](../apps/worker/src/sources/cathaybk/sync.ts)  | ✓    | ✓    | ✓      | ✓    |
| [永豐行動銀行](../apps/worker/src/sources/sinopac/sync.ts)   | ✓    | ✓    | ✓      | ✓    |
| [台新銀行](../apps/worker/src/sources/taishin/sync.ts)       | ✓    | ✓    | ✓      | —    |
| [中國信託銀行](../apps/worker/src/sources/ctbc/sync.ts)      | ✓    | ✓    | ✓      | ✓    |
| [王道銀行](../apps/worker/src/sources/obank/sync.ts)         | ✓    | —    | —      | —    |
| [華南銀行](../apps/worker/src/sources/hncb/sync.ts)          | ✓    | ✓    | ✓      | ✓    |
| [新光銀行](../apps/worker/src/sources/skbank/sync.ts)        | ✓    | ✓    | ✓      | —    |
| [第一銀行](../apps/worker/src/sources/firstbank/sync.ts)     | ✓    | —    | ✓      | —    |
| [凱基銀行](../apps/worker/src/sources/kgibank/sync.ts)       | ✓    | —    | —      | —    |
| [兆豐銀行](../apps/worker/src/sources/megabank/sync.ts)      | ✓    | —    | ✓      | ✓    |
| [將來銀行](../apps/worker/src/sources/nextbank/sync.ts)      | ✓    | —    | —      | —    |
| [樂天國際銀行](../apps/worker/src/sources/rakuten/sync.ts)   | ✓    | —    | —      | ✓    |
| [台北富邦銀行](../apps/worker/src/sources/fubon/sync.ts)     | ✓    | ✓    | ✓      | —    |
| [遠東商銀](../apps/worker/src/sources/feib/sync.ts)          | ✓    | ✓    | ✓      | —    |
| [聯邦 New New Bank](../apps/worker/src/sources/ubot/sync.ts) | ✓    | ✓    | ✓      | ✓    |
| [彰化銀行](../apps/worker/src/sources/chb/sync.ts)           | ✓    | ✓    | ✓      | ✓    |

## 每次修改連接器時

依 [共同規格](specs/bank-sync/spec.md) 與 [各行約定](../docs/004-connector-development.md) 檢查該行支援項目。依來源提供的證據設計合成案例，不能把零餘額與未開戶混用。

| 情況                         | 要確認的結果                                         |
| ---------------------------- | ---------------------------------------------------- |
| 有帳戶、餘額為零             | 有效零值可保留，不等同未開戶                         |
| 明確無卡、無貸款或確認無外幣 | 其他已啟用項目成功時可完成                           |
| 逾時、缺欄位或回覆矛盾       | 不清除舊資料，可隔離時保存成功部分，清楚指出失敗項目 |
| 登入失效或 OTP               | 遵守重新驗證流程，不將驗證問題歸為無產品             |
| 手動停用一項                 | 不再寫入或清除此項，排程同步行為一致                 |
| 重試、轉正與合併             | 無重複交易，保留備註、分類、分割、配對與排除設定     |

## 回報與驗收

每筆驗收分開標記「合成資料通過」「實際帳戶已確認」「待回報」。附版本或提交、銀行、產品、手動或排程、預期與實際狀態、去識別的錯誤代碼和重現步驟。只記錄回報者明確確認的範圍，某一家銀行的存款成功不代表其他產品都成功。

使用現有 [問題回報範本](../.github/ISSUE_TEMPLATE/bug_report.yml) 前先檢查內容。不要公開帳號、姓名、金額、真實交易、憑證、驗證碼、Cookie、原始回應或包含個資的截圖。不自動蒐集資料，也不要求他人提供登入權限。
