/** Stored in classification_rules.pattern only for the compound operator. */
export type CompoundRule = {
  text: string;
  mode: "equals" | "contains" | "starts_with";
  keyword?: string;
  counterparty?: string;
  connectorId?: string;
  accountId?: string;
  direction?: "income" | "expense";
  currency?: string;
  min?: number;
  max?: number;
  firstDay?: number;
  lastDay?: number;
  alias?: string;
  fromDate?: string;
};

type RuleTransaction = {
  description?: string | null;
  counterparty?: string | null;
  connectorId?: string;
  accountId?: string;
  currency?: string;
  amount?: number;
  postedDate?: string | null;
  authorizedAt?: string | null;
};

export function readCompoundRule(pattern: string): CompoundRule | undefined {
  try {
    const rule = JSON.parse(pattern) as CompoundRule;
    if (
      !rule ||
      typeof rule !== "object" ||
      !["equals", "contains", "starts_with"].includes(rule.mode) ||
      typeof rule.text !== "string"
    )
      return;
    for (const [key, value] of Object.entries(rule)) {
      if (key === "mode") continue;
      if (key === "fromDate") {
        if (
          typeof value !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          new Date(value).toISOString().slice(0, 10) !== value
        )
          return;
      } else if (key === "direction") {
        if (value !== "income" && value !== "expense") return;
      } else if (key === "firstDay" || key === "lastDay") {
        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value < 1 ||
          value > 31
        )
          return;
      } else if (key === "min" || key === "max") {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
          return;
      } else if (
        ![
          "text",
          "keyword",
          "counterparty",
          "accountId",
          "connectorId",
          "currency",
          "alias",
        ].includes(key) ||
        typeof value !== "string" ||
        !value.trim() ||
        value.length > (key === "alias" ? 48 : 300)
      )
        return;
    }
    if (
      (rule.min ?? 0) > (rule.max ?? Infinity) ||
      (rule.firstDay ?? 1) > (rule.lastDay ?? 31)
    )
      return;
    if ((rule.min != null || rule.max != null) && !rule.currency) return;
    return rule;
  } catch {
    return;
  }
}

export function matchesCompoundRule(rule: CompoundRule, t: RuleTransaction) {
  if (rule.connectorId && t.connectorId !== rule.connectorId) return false;
  if (rule.accountId && t.accountId !== rule.accountId) return false;
  if (rule.currency && t.currency !== rule.currency) return false;
  const text = (t.description || t.counterparty || "").toLowerCase();
  const term = rule.text.trim().toLowerCase();
  if (
    !(rule.mode === "equals"
      ? text === term
      : rule.mode === "starts_with"
        ? text.startsWith(term)
        : text.includes(term))
  )
    return false;
  const party = (t.counterparty ?? "").toLowerCase();
  if (
    rule.keyword &&
    ![text, party].some((value) =>
      value.includes(rule.keyword!.trim().toLowerCase()),
    )
  )
    return false;
  if (
    rule.counterparty &&
    !party.includes(rule.counterparty.trim().toLowerCase())
  )
    return false;
  if (rule.direction || rule.min != null || rule.max != null) {
    if (t.amount == null || !Number.isFinite(t.amount)) return false;
    if (rule.direction === "income" && t.amount <= 0) return false;
    if (rule.direction === "expense" && t.amount >= 0) return false;
    if (
      Math.abs(t.amount) < (rule.min ?? 0) ||
      Math.abs(t.amount) > (rule.max ?? Infinity)
    )
      return false;
  }
  if (rule.fromDate || rule.firstDay || rule.lastDay) {
    const date = t.postedDate || t.authorizedAt;
    if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) return false;
    if (rule.fromDate && date.slice(0, 10) < rule.fromDate) return false;
    const day = Number(date.slice(8, 10));
    if (day < (rule.firstDay ?? 1) || day > (rule.lastDay ?? 31)) return false;
  }
  return true;
}
