import type { ActivityItem } from "./types";

// 使用交易原始摘要，避免顯示別名改變本金的計算方式。
export function investmentFlow(
  transaction: {
    postedDate?: string | null;
    authorizedAt?: string | null;
    amount: number;
    status: string;
    description?: string | null;
    note?: string | null;
    counterparty?: string | null;
  },
  classification?: {
    categoryId: string;
    source: ActivityItem["classificationSource"];
    ruleId?: string;
    refund?: boolean;
  },
): ActivityItem["investmentFlow"] {
  if (
    classification?.categoryId !== "investment" ||
    classification.refund ||
    transaction.status !== "posted"
  )
    return;
  const text = transaction.description || transaction.counterparty || "";
  if (
    /手續費|處理費|交易費|服務費|管理費|保管費|交易稅|匯費|股利|配息|利息|收益分配|(?<!高)股息/.test(
      text,
    )
  )
    return;
  if (transaction.amount > 0 && /申購退還/.test(text)) return "release";
  if (transaction.amount > 0) {
    if (/退款|退費|退回|退還|折讓|回饋|申購|預扣|借款|融資撥款/.test(text))
      return;
    const start = (
      transaction.postedDate ??
      transaction.authorizedAt ??
      ""
    ).slice(0, 10);
    if (start >= INVESTMENT_START) {
      const explicit = transaction.note?.split(/\s+/) ?? [];
      if (
        explicit.includes("#加密貨幣") ||
        explicit.includes("#股票") ||
        (classification.source === "user_rule" &&
          investmentAsset(text) === "加密貨幣")
      )
        return "sale";
    }
    if (transaction.note?.split(/\s+/).includes("#投資回收")) return "sale";
    if (/股票款|證券款|交割款|證券交割|賣出|賣股|贖回|投資回收/.test(text))
      return "sale";
    return;
  }
  if (transaction.amount === 0) return;
  if (/申購預扣/.test(text)) return "hold";
  if (
    classification.ruleId === "system:bank:securities-settlement" ||
    /股票款|證券款|交割款|定期買股|定期定額扣款|申購扣款|基金申購|買入|買進/.test(
      text,
    )
  )
    return "purchase";
  if (
    classification.source === "override" ||
    classification.source === "user_rule"
  )
    return "principal";
}

export const INVESTMENT_START = "2026-12-16";
export type InvestmentAsset = "股票" | "加密貨幣" | "其他";
export function investmentAsset(
  text: string,
  note?: string | null,
): InvestmentAsset {
  const tags = note?.split(/\s+/) ?? [];
  const crypto = tags.includes("#加密貨幣");
  const stock = tags.includes("#股票");
  if (crypto && stock) return "其他";
  if (crypto) return "加密貨幣";
  if (stock) return "股票";
  if (
    /現代財富科技股份有限公司|加密貨幣|虛擬通貨|(?:\bMAX\b|\bBINANCE\b)\s*(?:交易所|入金|出金|提領)/i.test(
      text,
    )
  )
    return "加密貨幣";
  if (
    /股票款|證券款|證券交割|定期買股|股票申購|新股申購|ETF|買股|賣股/i.test(
      text,
    )
  )
    return "股票";
  return "其他";
}
