import type { ActivityItem } from "./types";

// 使用交易原始摘要，避免顯示別名改變本金的計算方式。
export function investmentFlow(
  transaction: {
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
