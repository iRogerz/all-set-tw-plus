import {
  activityDateKey,
  activityTags,
  isInvestmentTag,
  type BankTransactionResponse,
} from "@taiwan-fin-hub/shared";

type Row = BankTransactionResponse;
const suffix =
  /(?:國外|海外)交易(?:服務|手續)費|國外手續費|foreign transaction fee/i;
export function isForeignFee(
  t: Pick<
    Row,
    | "accountType"
    | "amount"
    | "currency"
    | "status"
    | "description"
    | "splitJson"
  >,
) {
  return (
    t.accountType === "credit" &&
    t.amount < 0 &&
    t.currency === "TWD" &&
    t.status === "posted" &&
    !t.splitJson &&
    suffix.test(t.description ?? "")
  );
}
export function chargeDay(t: Pick<Row, "authorizedAt" | "postedDate">) {
  return activityDateKey({
    source: "card",
    date: t.authorizedAt || t.postedDate || "",
  });
}
function merchant(text: string) {
  const name = text
    .normalize("NFKC")
    .toUpperCase()
    .split(suffix)[0]
    .replace(/[^\p{L}\p{N}]/gu, "");
  return name
    .replace("BITSUKUKAMERAGURUPU", "BICCAMERA")
    .replace("MOBILESUICAAPPLEV", "MOBILESUICAAPPLE");
}
function identity(t: Row) {
  const day = chargeDay(t);
  if (!day) return;
  // API 已將實體卡末碼收在顯示名稱。不可只依共用信用卡主帳戶配對。
  return JSON.stringify([
    t.connectorId,
    t.accountId,
    t.accountName?.match(/ · (\d{4})$/)?.[1] ?? null,
    day,
  ]);
}
function matchingData(t: Row) {
  const c = t.classification;
  if (
    !c ||
    t.splitJson ||
    t.excludedFromCalculation ||
    c.refund ||
    ["investment", "transfer", "other", "fee"].includes(c.categoryId)
  )
    return;
  return {
    categoryId: c.categoryId,
    label: c.label,
    tags: activityTags(t.note ?? "")
      .filter((v) => !isInvestmentTag(v))
      .sort(),
  };
}
// 在已分類的副本上套用，無需複製備註或建立新交易。重複候選必須同分類且同標籤。
export function inheritForeignFees<T extends Row>(
  rows: T[],
  context: Row[] = rows,
): T[] {
  if (!rows.some(isForeignFee)) return rows;
  const byDay = new Map<string, Row[]>();
  for (const t of context) {
    if (
      t.accountType !== "credit" ||
      t.status !== "posted" ||
      t.amount >= 0 ||
      t.currency !== "TWD" ||
      suffix.test(t.description ?? "")
    )
      continue;
    const key = identity(t);
    if (!key) continue;
    const list = byDay.get(key) ?? [];
    list.push(t);
    byDay.set(key, list);
  }
  return rows.map((t) => {
    if (!isForeignFee(t) || t.excludedFromCalculation) return t;
    const name = merchant(t.description ?? "");
    if (name.length < 3) return t;
    const choices = (byDay.get(identity(t) ?? "") ?? [])
      .filter((p) => {
        // 允許商家名稱被銀行截短，仍需同日且費率吻合。
        if (
          Math.abs(t.amount - p.amount * 0.015) > 1 ||
          Math.abs(p.amount) <= Math.abs(t.amount)
        )
          return false;
        return merchant(p.description ?? "").includes(name.slice(0, 16));
      })
      .map(matchingData);
    const first = choices[0];
    if (
      !first ||
      choices.some((c) => JSON.stringify(c) !== JSON.stringify(first))
    )
      return t;
    return {
      ...t,
      inheritedTags: first.tags,
      classification:
        t.classification?.source === "override"
          ? t.classification
          : {
              categoryId: first.categoryId,
              label: first.label,
              source: "auto_fee" as const,
            },
    };
  });
}
