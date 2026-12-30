# ALL SET Plus 規格與進度

從這裡看 [現有功能](#現有功能)、[待決事項](#待決事項)、[銀行驗證範圍](banks.md) 和 [更新方式](#維護與上游整合)。

這份初始盤點對照 Plus `d9f25a21` 與官方 1.17.3（`89eea1a1`）。先按功能比對兩者差異，再核對現行程式、歷史決策與回歸測試。部分功能以官方能力為基礎，這裡記載 Plus 要保留的行為。舊版曾提供、現已取消的期初投入不列為現行功能。

## 目前進度怎麼看

| 問題               | 即時資料來源                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| 目前應具備什麼行為 | [規格](specs/) 或 `spectra list --specs`                                                             |
| 哪些項目還在討論   | [決策看板](maps/plus-roadmap/map.md) 或 `spectra map status plus-roadmap`                            |
| 正在開發什麼       | [變更](changes/) 或 `spectra list --changes`，暫停的項目用 `spectra list --parked`                   |
| 做到哪一步         | `spectra status --change <名稱>` 看文件階段，對應變更的 tasks.md 看已完成工作和待驗收項              |
| 哪些已經交付       | [封存](changes/archive/) 與 main 的提交、Workers Builds 結果交叉確認。實機驗收另記，不由部署結果推定 |

導入時既有功能直接建成規格，沒有回填虛構的開發紀錄。各項驗收情境描述應維持的結果，附上的相關測試是查核入口，未宣稱逐項都有自動覆蓋。此處的文件與看板隨 Git 版本管理，沒有自動追蹤 GitHub Issue 或部署狀態。

## 現有功能

- [介面與導覽](specs/app-shell/spec.md)　主分頁、金額隱私、視覺回饋
- [首頁與付款](specs/overview/spec.md)　摘要與捷徑、資產走勢、到期清單
- [帳戶與持倉](specs/accounts/spec.md)　資產配置、獨立收合、新增資產
- [連結生命週期](specs/connection-history/spec.md)　保留資料解除連結、歷史快照、延後刪除
- [現金錢包](specs/cash-wallet/spec.md)　手動現金、提款規則、現金對帳
- [明細與篩選](specs/ledger/spec.md)　每列資訊、篩選狀態、特殊清單、搜尋與返回
- [收支分析](specs/cash-flow/spec.md)　期間與圖表、月份範圍
- [分類、別名與配對](specs/classification/spec.md)　多條件規則、統計與原文、發票配對
- [分割與帳單補登](specs/transaction-integrity/spec.md)　支出分割、一致性保護、刷卡轉正、永豐補登
- [標籤與活動分攤](specs/tag-report/spec.md)　標籤編輯、活動期間、分攤與獨立支出、多選篩選
- [投資資金流](specs/investment-ledger/spec.md)　統計口徑、分項與例外、損益與舊資料
- [定期支出](specs/recurring-payments/spec.md)　扣款辨識、管理與返回
- [同步控制與報告](specs/sync-center/spec.md)　集中同步、排程回報、報告成本
- [銀行分項與復原](specs/bank-sync/spec.md)　同步項目、部分成功、無產品證據、國泰存款、共用驗證、華南與舊卡
- [設定、匯率與助理](specs/settings-integrations/spec.md)　設定入口、自動匯率、助理契約
- [效能與離線](specs/runtime/spec.md)　清單計算、中止與快取、共用工作
- [官方整合與部署](specs/upstream/spec.md)　獨立建置、上游基準、公開邊界

## 待決事項

項目編號對應 Spectra 決策票。優先順序僅為產品建議，票的狀態以 CLI 或票檔為準。決策完成只代表方向已確認。

| 編號 | 提案                                                    | 分組       |
| ---- | ------------------------------------------------------- | ---------- |
| 1    | [分類預算](maps/plus-roadmap/tickets/1.md)              | 優先討論   |
| 2    | [月度財務回顧](maps/plus-roadmap/tickets/2.md)          | 優先討論   |
| 3    | [帳戶獨立排除淨資產](maps/plus-roadmap/tickets/3.md)    | 優先討論   |
| 4    | [分類規則影響預覽](maps/plus-roadmap/tickets/4.md)      | 後續評估   |
| 5    | [明細 CSV 匯出](maps/plus-roadmap/tickets/5.md)         | 後續評估   |
| 6    | [旅遊標籤預算](maps/plus-roadmap/tickets/6.md)          | 後續評估   |
| 7    | [LINE Pay Money 可行性](maps/plus-roadmap/tickets/7.md) | 可行性研究 |
| 8    | [上游更新頻率](maps/plus-roadmap/tickets/8.md)          | 維護決策   |
| 9    | [其他銀行的驗證回饋](maps/plus-roadmap/tickets/9.md)    | 維護決策   |

## 日常操作

在 repo 根目錄使用 Spectra 3.1.1。專案已有設定，日常操作不用重新初始化。沒有安裝工具的部署者可以直接閱讀 Markdown，應用程式不依賴 Spectra。

1. 先查相關規格與 ticket。討論開始時執行 `spectra map claim plus-roadmap <編號>`，有結論再以 `spectra map close plus-roadmap <編號> --stdin` 記錄取捨。若未定案可用 `spectra map release plus-roadmap <編號>` 釋回。
2. 確認要實作後用 `spectra new change <名稱>`。依 `spectra status --change <名稱>` 建立提案、設計、規格差異與工作清單，列出受影響的銀行、歷史資料及回歸案例。尚未決定的提案不用先建變更。
3. 按 [AGENTS.md](../AGENTS.md) 驗證程式，並用 `spectra validate --all` 驗證文件。完成後才依工具流程封存，檢查正式規格同步更新。不能測的實際帳戶狀況留在驗收紀錄。
4. 已有行為的單純修復可直接依原規格驗收。若官方變更影響行為，記下上游版本、差異與採用理由，修正對應規格。避免為純版本號調整重寫全部規格。

## 維護與上游整合

- 文件集中於 `spectra/`，根目錄僅增加 `.spectra.yaml` 指定位置。原本的 `docs/*` 忽略規則不變。工具產生的機器狀態與本機技能不放入公開規格。
- 保留 [Plus 部署方式](../deploy/community.md)、上游三方合併基準、既有遷移編號與 Worker 遷移歷史。一般文件提交不可冒用官方同步提交的 trailer。不要將公開版整樹覆蓋成官方版本。
- 先確認工作樹乾淨。更新腳本會推送，演練請只用隔離副本及本機遠端。遇到衝突先定位對應的驗收情境，特別核對銀行分項、金額、交易偏好與歷史資料，視覺取捨附上差異供決定。上游若也新增同名規格，需人工比較。
- 建議穩定後採「日常檢查、每月評估、必要時提前修補」。安全性、帳務正確性或登入相容性修正優先，其他銀行的修復也需檢查是否共用程式。只影響未使用銀行的功能可等下次整批評估。這是[未決提案](maps/plus-roadmap/tickets/8.md)，不會更改任何排程。
