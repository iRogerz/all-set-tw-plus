# 介面與導覽

## Purpose

Keep the mobile navigation, privacy boundaries and visual language consistent across screens.

## Requirements

### Requirement: 主分頁

**SHALL**　手機底列依序顯示首頁、帳戶、分析、明細、我的，內容避開安全區，保留側滑返回與各頁捲動位置。

#### Scenario: 切回先前捲動過的頁面，再點同一分頁

- **WHEN** 切回先前捲動過的頁面，再點同一分頁
- **THEN** 先回到原位置，再回頁首

### Requirement: 金額隱私

**SHALL**　只在首頁套用眼睛開關，首頁金額和走勢一起遮蔽。

#### Scenario: 開啟遮罩後前往帳戶、交易詳情或定期支出再返回

- **WHEN** 開啟遮罩後前往帳戶、交易詳情或定期支出再返回
- **THEN** 其他頁面顯示完整金額，首頁恢復遮罩偏好

### Requirement: 視覺回饋

**SHALL**　金融機構使用本機品牌圖示，缺圖有替代標識。載入時按區塊顯示骨架，深色模式保留對比。

#### Scenario: 使用者在系統啟用減少動態效果並切頁或關閉面板

- **WHEN** 使用者在系統啟用減少動態效果並切頁或關閉面板
- **THEN** 不依賴動畫完成操作，焦點及返回仍可使用

## 核對依據

實作與文件

- [apps/web/src/app/App.svelte](../../../apps/web/src/app/App.svelte)
- [apps/web/src/theme.css](../../../apps/web/src/theme.css)
- [apps/web/src/shared/ui/BrandIcon.svelte](../../../apps/web/src/shared/ui/BrandIcon.svelte)
- [apps/web/src/shared/ui/FinanceSkeleton.svelte](../../../apps/web/src/shared/ui/FinanceSkeleton.svelte)

相關回歸測試（部分情境仍需人工驗收）

- [apps/web/e2e/shell.spec.ts](../../../apps/web/e2e/shell.spec.ts)
