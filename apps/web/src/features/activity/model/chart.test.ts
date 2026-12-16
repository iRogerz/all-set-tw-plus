import { describe, expect, it } from "vitest";
import { activityCashAmountTwd } from "@taiwan-fin-hub/shared";
import {
  activityAmountTwd,
  activityCashFlow,
  activityDisplayAmount,
  activityFlowTotalTwd,
  buildActivityCategorySlices,
} from "./chart";
import type { ActivityItem } from "./types";

function item(overrides: Partial<ActivityItem>): ActivityItem {
  return {
    id: "1",
    source: "bank",
    date: "2026-07-01",
    title: "交易",
    subtitle: "",
    amount: 0,
    currency: "TWD",
    category: "未分類",
    status: "posted",
    ...overrides,
  };
}

describe("activity category chart", () => {
  it("keeps nonzero foreign amounts unavailable without an exchange rate", () => {
    for (const amount of [100, -100]) {
      expect(
        activityAmountTwd(item({ amount, currency: "HKD" }), {}),
      ).toBeUndefined();
    }
  });

  it("converts cash flow to TWD and keeps invoices as expenses", () => {
    expect(
      activityCashAmountTwd(item({ amount: 10, currency: "USD" }), { USD: 32 }),
    ).toBe(320);
    expect(
      activityCashAmountTwd(item({ source: "card", amount: -500 }), {}),
    ).toBe(-500);
    expect(
      activityCashAmountTwd(item({ source: "invoice", amount: 500 }), {}),
    ).toBe(-500);
    expect(activityCashFlow(item({ source: "invoice", amount: 500 }))).toBe(
      "expense",
    );
  });

  it("treats a positive card discount as income in display and totals", () => {
    const discount = item({
      source: "card",
      amount: 63,
      category: "購物",
      categoryId: "shopping",
      title: "信用卡消費折抵_樂購蝦皮－daniel0329",
    });

    expect(activityDisplayAmount(discount)).toBe(63);
    expect(activityCashAmountTwd(discount, {})).toBe(63);
    expect(activityCashFlow(discount)).toBe("income");
    expect(buildActivityCategorySlices([discount], "expense", {})).toEqual([]);
    expect(buildActivityCategorySlices([discount], "income", {})).toEqual([
      {
        category: "購物",
        amount: 63,
        percentage: 100,
        color: "#de6387",
      },
    ]);
  });

  it("退費從同分類支出扣除；只有退費的分類不畫扇形但仍扣減總額", () => {
    const items = [
      item({ source: "card", amount: -1_000, category: "交通" }),
      item({ source: "card", amount: 900, category: "交通", refund: true }),
      item({ source: "card", amount: -500, category: "餐飲" }),
      item({ source: "card", amount: 200, category: "購物", refund: true }),
    ];

    expect(activityCashFlow(items[1])).toBe("expense");
    expect(buildActivityCategorySlices(items, "income", {})).toEqual([]);
    expect(
      buildActivityCategorySlices(items, "expense", {}).map(
        ({ category, amount }) => [category, amount],
      ),
    ).toEqual([
      ["餐飲", 500],
      ["交通", 100],
    ]);
    expect(activityFlowTotalTwd(items, "expense", {})).toBe(400);
    expect(activityFlowTotalTwd(items, "income", {})).toBe(0);
  });
});

import { tagTotals, changeTag, tagsOf } from "./tags";
it("標籤跨月去重、換匯、退款、分攤與排除", () => {
  const row = item({
    transactionId: "a",
    amount: -100,
    currency: "USD",
    note: "原文 #旅遊 #旅遊 #購物",
  });
  const groups = tagTotals(
    [
      row,
      row,
      item({
        transactionId: "b",
        date: "2026-08-03",
        amount: 500,
        note: "#旅遊",
      }),
      item({ transactionId: "c", amount: 120, refund: true, note: "#旅遊" }),
      item({
        transactionId: "d",
        amount: -1000,
        excludedFromCalculation: true,
        note: "#旅遊",
      }),
      item({
        transactionId: "e",
        amount: -100,
        currency: "JPY",
        note: "#外幣",
      }),
    ],
    { USD: 32 },
  );
  expect(groups.find((g) => g.name === "旅遊")).toMatchObject({
    expense: 3080,
    income: 500,
    missing: false,
  });
  expect(groups.find((g) => g.name === "購物")?.expense).toBe(3200);
  expect(groups.find((g) => g.name === "外幣")?.missing).toBe(true);
  expect(changeTag(row.note!, "旅遊", "購物").trim().split(/\s+/)).toEqual([
    "原文",
    "#購物",
  ]);
  expect(tagsOf("abc#abc #旅遊住宿 #旅遊")).toEqual(["旅遊住宿", "旅遊"]);
});

import { monthlyInvestments, monthlyTrades } from "./investment-report";
import { investmentFlow } from "@taiwan-fin-hub/shared";
it("以已入帳本金計算跨月投入，預扣、退還、重複成交與未入帳不加總", () => {
  const investment = (
    id: string,
    amount: number,
    description: string,
    patch: Partial<ActivityItem> = {},
  ) =>
    item({
      id,
      transactionId: id,
      amount,
      excludedFromCalculation: true,
      investmentFlow: investmentFlow(
        { description, amount, status: "posted" },
        { categoryId: "investment", source: "override" },
      ),
      ...patch,
    });
  const first = investment("first", -100, "手機轉帳", { currency: "USD" });
  const [july, aug] = monthlyInvestments(
    [
      first,
      first,
      investment("hold", -40000, "申購預扣"),
      investment("refund", 39980, "申購退還"),
      investment("income", 200, "股利"),
      investment("trade", -3200, "股票款", { source: "investment" }),
      investment("pending", -700, "定期買股", { status: "pending" }),
      investment("later", -1000, "定期買股", {
        date: "2026-08-31",
        currency: "JPY",
      }),
    ],
    ["2026-07", "2026-08"],
    { USD: 32 },
  );
  expect(july).toMatchObject({ total: 3200, count: 1, missing: false });
  expect(july.rows.map((r) => r.id)).toEqual(["first", "hold", "refund"]);
  expect(aug).toMatchObject({ count: 1, missing: true });
});

it("銀行交割與手動註記回收按月相減，保留負淨投入", () => {
  const row = (id: string, amount: number, description: string, note = "") =>
    item({
      transactionId: id,
      amount,
      excludedFromCalculation: true,
      investmentFlow: investmentFlow(
        { amount, description, note, status: "posted" },
        { categoryId: "investment", source: "override" },
      ),
    });
  const [m] = monthlyInvestments(
    [
      row("a", -400, "股票款"),
      row("b", -200, "定期買股"),
      row("c", -100, "手機轉帳"),
      row("d", 900, "台幣匯款", "賣出 #投資回收"),
      row("e", 80, "申購退還"),
      row("f", 100, "配息"),
      row("g", 200, "台幣匯款", "#投資回收測試"),
    ],
    ["2026-07"],
    {},
  );
  expect(m).toMatchObject({
    purchase: 600,
    other: 100,
    sale: 900,
    total: -200,
    count: 4,
  });
});
it("成交金額按方向及匯率去重，集保占位價不當作買進金額", () => {
  const base = {
    connectorId: "tdcc" as const,
    accountId: "account",
    sourceId: "source",
    currency: "USD",
    tradeDate: "2026-07-31",
    postedDate: "2026-08-03",
    transactionName: "買　進",
    amount: 100,
    id: "a",
  };
  const [july, aug] = monthlyTrades(
    [
      base,
      base,
      { ...base, id: "b", transactionName: "賣　出", amount: 120 },
      { ...base, id: "c", tradeDate: "2026-08-01", price: 1 },
      { ...base, id: "d", transactionName: "配息" },
    ],
    ["2026-07", "2026-08"],
    { USD: 32 },
  );
  expect(july).toMatchObject({
    purchase: 3200,
    sale: 3840,
    total: -640,
    count: 2,
    missing: false,
  });
  expect(aug).toMatchObject({ buyMissing: true, missing: true, count: 1 });
});
