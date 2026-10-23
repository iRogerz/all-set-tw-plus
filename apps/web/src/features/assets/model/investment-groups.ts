import { connectorCatalog, type ConnectorId } from "@taiwan-fin-hub/shared";
import type { InvestmentRow } from "@/data/investments/types";

/** 台幣估值絕對值低於此金額的持倉不列出，但仍計入小計。 */
export const INVESTMENT_DISPLAY_MIN_TWD = 10;

/** 加密貨幣交易所沒有任何持倉時寫入的零值列，只用來標示「今天沒有持倉」。 */
const EMPTY_POSITION_SOURCE_ID = "empty";

export type InvestmentHolding = {
  row: InvestmentRow;
  /** 換算台幣後的市值；沒有市值或缺少匯率時為 null。 */
  valueTwd: number | null;
};

export type InvestmentCategory = {
  key: string;
  label: string;
  holdings: InvestmentHolding[];
  totalTwd: number;
  hiddenCount: number;
};

export type InvestmentInstitution = {
  key: string;
  label: string;
  categories: InvestmentCategory[];
  totalTwd: number;
  visibleCount: number;
  hiddenCount: number;
};

const CATEGORY_ORDER = [
  "spot-earn",
  "wallet",
  "futures",
  "stock",
  "etf",
  "fund",
] as const;

function categoryOf(row: InvestmentRow): { key: string; label: string } {
  if (row.assetType === "crypto") {
    if (row.sourceId.startsWith("futures-"))
      return { key: "futures", label: "合約" };
    return row.connectorId === "binance"
      ? { key: "spot-earn", label: "現貨與理財" }
      : { key: "wallet", label: "現貨與 M 錢包" };
  }
  if (row.assetType === "etf") return { key: "etf", label: "ETF" };
  if (row.assetType === "fund") return { key: "fund", label: "基金" };
  return { key: "stock", label: "股票" };
}

function categoryRank(key: string) {
  const index = CATEGORY_ORDER.indexOf(key as (typeof CATEGORY_ORDER)[number]);
  return index === -1 ? CATEGORY_ORDER.length : index;
}

function institutionLabel(connectorId: string) {
  return connectorCatalog[connectorId as ConnectorId]?.title ?? connectorId;
}

function holdingValueTwd(
  row: InvestmentRow,
  rates: Readonly<Record<string, number>>,
): number | null {
  if (row.marketValue == null && row.cashBalance == null) return null;
  const value = (row.marketValue ?? 0) + (row.cashBalance ?? 0);
  if (row.currency === "TWD") return value;
  const rate = rates[row.currency];
  return rate ? value * rate : null;
}

function compareHoldings(left: InvestmentHolding, right: InvestmentHolding) {
  if (left.valueTwd === null || right.valueTwd === null) {
    if (left.valueTwd !== right.valueTwd)
      return left.valueTwd === null ? 1 : -1;
  } else if (left.valueTwd !== right.valueTwd) {
    return right.valueTwd - left.valueTwd;
  }
  return `${left.row.symbol ?? ""}${left.row.name}`.localeCompare(
    `${right.row.symbol ?? ""}${right.row.name}`,
  );
}

function isHidden(holding: InvestmentHolding) {
  return (
    holding.valueTwd !== null &&
    Math.abs(holding.valueTwd) < INVESTMENT_DISPLAY_MIN_TWD
  );
}

/**
 * 依資料來源分機構、機構內依類型分組，持倉依台幣市值由大到小排序。
 * 小額持倉不列出但計入小計；無法估值的持倉照樣列出、排在最後。
 */
export function groupInvestmentPositions(
  rows: readonly InvestmentRow[],
  rates: Readonly<Record<string, number>>,
): InvestmentInstitution[] {
  const institutions = new Map<
    string,
    Map<string, { label: string; holdings: InvestmentHolding[] }>
  >();
  for (const row of rows) {
    const key = row.connectorId ?? "unknown";
    const categories = institutions.get(key) ?? new Map();
    institutions.set(key, categories);
    if (row.sourceId === EMPTY_POSITION_SOURCE_ID) continue;
    const category = categoryOf(row);
    const entry = categories.get(category.key) ?? {
      label: category.label,
      holdings: [],
    };
    entry.holdings.push({ row, valueTwd: holdingValueTwd(row, rates) });
    categories.set(category.key, entry);
  }

  return [...institutions]
    .map(([key, categories]): InvestmentInstitution => {
      const grouped = [...categories]
        .sort(([left], [right]) => categoryRank(left) - categoryRank(right))
        .map(([categoryKey, { label, holdings }]): InvestmentCategory => {
          const sorted = holdings.slice().sort(compareHoldings);
          const visible = sorted.filter((holding) => !isHidden(holding));
          return {
            key: categoryKey,
            label,
            holdings: visible,
            totalTwd: sorted.reduce(
              (sum, holding) => sum + (holding.valueTwd ?? 0),
              0,
            ),
            hiddenCount: sorted.length - visible.length,
          };
        });
      return {
        key,
        label: institutionLabel(key),
        categories: grouped.filter((category) => category.holdings.length > 0),
        totalTwd: grouped.reduce((sum, category) => sum + category.totalTwd, 0),
        visibleCount: grouped.reduce(
          (sum, category) => sum + category.holdings.length,
          0,
        ),
        hiddenCount: grouped.reduce(
          (sum, category) => sum + category.hiddenCount,
          0,
        ),
      };
    })
    .sort(
      (left, right) =>
        right.totalTwd - left.totalTwd || left.label.localeCompare(right.label),
    );
}

/** 實際列出的持倉筆數（不含小額與無持倉列），與分組畫面一致。 */
export function listedHoldingCount(
  rows: readonly InvestmentRow[],
  rates: Readonly<Record<string, number>>,
) {
  return groupInvestmentPositions(rows, rates).reduce(
    (sum, institution) => sum + institution.visibleCount,
    0,
  );
}

const FUTURES_TITLES: Record<string, string> = {
  "futures-usdm": "U 本位",
  "futures-coinm": "幣本位",
};

/** 持倉名稱：加密貨幣已在交易所分組下，只顯示幣種代碼或合約類型。 */
export function holdingTitle(row: InvestmentRow) {
  const futures = FUTURES_TITLES[row.sourceId];
  if (row.assetType === "crypto" && futures) return futures;
  if (row.assetType === "crypto" && row.symbol) {
    return (row.quantity ?? 0) < 0 ? `${row.symbol} 借款` : row.symbol;
  }
  return row.symbol ? `${row.symbol} ${row.name}` : row.name;
}
