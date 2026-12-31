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
        note: "#外幣 #股票 #投資回收 #不計投資",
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
  expect(groups.map((g) => g.name).sort()).toEqual(
    ["外幣", "旅遊", "購物"].sort(),
  );
  expect(groups.find((g) => g.name === "外幣")?.missing).toBe(true);
  expect(changeTag(row.note!, "旅遊", "購物").trim().split(/\s+/)).toEqual([
    "原文",
    "#購物",
  ]);
  expect(tagsOf("abc#abc #旅遊住宿 #旅遊")).toEqual(["旅遊住宿", "旅遊"]);
});

import { monthlyInvestments } from "./investment-report";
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
import { trackedBank } from "./investment-report";
import { investmentAsset } from "@taiwan-fin-hub/shared";
import { withProfit, readProfit, plainNote } from "./investment-profit";
it("新起點、雙標籤、重複移轉與已實現損益分開統計", () => {
  const note = withProfit("原文 #加密貨幣", { net: 1100, cost: 1200 });
  const crypto = item({
    date: "2026-12-16",
    transactionId: "a",
    investmentFlow: "sale",
    investmentAsset: investmentAsset("匯款", note),
    amount: 800,
    note,
  });
  const stock = item({
    date: "2026-12-16",
    transactionId: "b",
    investmentFlow: "purchase",
    investmentAsset: investmentAsset("股票款"),
    amount: -350,
  });
  const rows = [
    crypto,
    crypto,
    stock,
    { ...stock, transactionId: "c", date: "2026-06-30" },
    { ...crypto, transactionId: "d", note: "#不計投資" },
  ];
  const [m] = monthlyInvestments(trackedBank(rows, "全部"), ["2026-12"], {});
  expect(m).toMatchObject({
    total: -450,
    profit: -100,
    profitCount: 1,
    sale: 800,
    purchase: 350,
    count: 2,
  });
  expect(trackedBank(rows, "股票")).toEqual([stock]);
  expect(investmentAsset("ACH代付 · 00123")).toBe("股票");
  expect(investmentAsset("ACH代付 · 00123AFUN")).toBe("股票");
  expect(investmentAsset("ACH代付 · 就保給付")).toBe("其他");
  expect(investmentAsset("股票款", "#股票 #加密貨幣")).toBe("其他");
  expect(plainNote(changeTag(note, "", "旅遊"))).toBe("原文 #加密貨幣 #旅遊");
  expect(readProfit(changeTag(note, "加密貨幣", "股票"))?.profit).toBe(-100);
  expect(readProfit(withProfit(note))).toBeUndefined();
  const sale = {
    amount: 1000,
    description: "台幣匯款 · 範例加密貨幣交易所",
    status: "posted",
    postedDate: "2026-07-01",
  };
  expect(
    investmentFlow(sale, { categoryId: "investment", source: "user_rule" }),
  ).toBe("sale");
  expect(
    investmentFlow(
      { ...sale, postedDate: "2026-06-30" },
      { categoryId: "investment", source: "user_rule" },
    ),
  ).toBeUndefined();
});

import {
  investmentSettings,
  withInvestmentSettings,
  visibleNote,
  withVisibleNote,
} from "./investment-settings";
it("銀行只計已入帳本金，舊標籤、交易開關與損益可以各自變更", () => {
  const flow = (amount: number, description: string) =>
    investmentFlow(
      { amount, description, status: "posted", postedDate: "2026-12-17" },
      { categoryId: "investment", source: "override" },
    );
  expect(flow(400, "手機轉帳")).toBe("sale");
  expect(flow(-400, "手機轉帳")).toBe("principal");
  for (const text of ["股利", "利息", "退款", "手續費"])
    expect(flow(400, text)).toBeUndefined();
  expect(flow(-1000, "新股申購預扣")).toBe("hold");
  expect(flow(1000, "申購款退還")).toBe("release");
  const old = withProfit("原文 #股票 #投資回收 #不計投資 #旅行", {
    net: 400,
    cost: 500,
  });
  expect(investmentSettings(old).included).toBe(false);
  expect(visibleNote(old)).toBe("原文 #旅行");
  const next = withInvestmentSettings(old, {
    included: true,
    asset: "加密貨幣",
  });
  const edit = changeTag(withVisibleNote(next, "新備註 #旅行"), "", "出遊");
  expect(investmentSettings(edit)).toEqual({
    included: true,
    asset: "加密貨幣",
  });
  expect(readProfit(edit)?.profit).toBe(-100);
  expect(visibleNote(edit)).toContain("新備註 #旅行");
  expect(visibleNote(edit)).toContain("#出遊");
  const bank = item({
    date: "2026-12-18",
    transactionId: "a",
    amount: 400,
    investmentFlow: "sale",
    note: edit,
  });
  const rows = [
    bank,
    bank,
    { ...bank, transactionId: "b", source: "card" as const },
    { ...bank, transactionId: "c", manual: true },
    { ...bank, transactionId: "d", note: old },
  ];
  expect(
    monthlyInvestments(trackedBank(rows, "加密貨幣"), ["2026-12"], {})[0],
  ).toMatchObject({ count: 1, sale: 400, total: -400, profit: -100 });
});

it("依銀行入帳月份去重，保留同額不同筆的投入", () => {
  const t = item({
    date: "2026-12-31",
    investmentDate: "2027-01-02",
    amount: -500,
    investmentFlow: "principal",
    transactionId: "t",
  });
  const rows = [
    t,
    t,
    { ...t, transactionId: "u" },
    { ...t, transactionId: "m", manual: true },
    { ...t, transactionId: "p", status: "pending" as const },
  ];
  const [dec, jan] = monthlyInvestments(
    trackedBank(rows, "全部"),
    ["2026-12", "2027-01"],
    {},
  );
  expect(dec.total).toBe(0);
  expect(jan).toMatchObject({ count: 2, total: 1000 });
});

import { tagChart, withinPeriod } from "./tags";
it("旅程日期只篩選整團，分攤不會重扣或改到交易", () => {
  const rows = [
    item({
      transactionId: "ticket",
      amount: -2000,
      note: "#跨年",
      category: "交通",
      date: "2025-09-01",
    }),
    item({
      transactionId: "fare",
      amount: 1000,
      note: "#跨年",
      category: "轉帳",
    }),
    item({
      transactionId: "stay",
      amount: 800,
      note: "#跨年",
      category: "轉帳",
    }),
  ];
  const [group] = tagTotals(rows, {}, [
    { id: "hotel", tag: "跨年", amount: 1800, title: "旅館" },
  ]);
  const plan = {
    tag: "跨年",
    startDate: "2025-12-28",
    endDate: "2026-01-02",
    allocations: { hotel: "住宿", stay: "住宿", fare: "交通" },
  };
  expect(withinPeriod(group, plan, "2025-09", "2025-09")).toBe(false);
  for (const m of ["2025-12", "2026-01"])
    expect(withinPeriod(group, plan, m, m)).toBe(true);
  const chart = tagChart(group, plan, {}, []);
  expect(chart.total).toBe(2000);
  expect(chart.total).toBe(group.expense - group.income);
  expect(chart.slices.map((x) => x.percentage)).toEqual([50, 50]);
  expect(activityFlowTotalTwd(rows, "income", {})).toBe(1800);
  expect(rows[1].category).toBe("轉帳");
});

import { expandExpense } from "@taiwan-fin-hub/shared";
it("分割保留總額與標籤，分項各自歸類，原金額異動時回退至原交易", () => {
  const base = item({ transactionId: "1", amount: -500, note: "#出遊" });
  const json = JSON.stringify([
    {
      title: "早餐",
      amount: 100,
      categoryId: "food",
      category: "餐飲",
      memo: "",
    },
    {
      title: "車票",
      amount: 400,
      categoryId: "transport",
      category: "交通",
      memo: "",
    },
  ]);
  const rows = expandExpense(base, json);
  expect(rows.map((r) => r.category)).toEqual(["餐飲", "交通"]);
  expect(tagTotals([...rows, ...rows], {})[0].expense).toBe(500);
  expect(activityFlowTotalTwd(rows, "expense", {})).toBe(500);
  expect(expandExpense({ ...base, amount: -450 }, json)).toEqual([
    { ...base, amount: -450 },
  ]);
});

import { displayActivity } from "@taiwan-fin-hub/shared";
import { categoryChoices } from "@/data/classification/groups";

it("整併選項保留現金、未分類及既有規則綁定，舊旅遊仍可搜尋", () => {
  const rows = [
    ["health", "醫療"],
    ["gym", "運動"],
    ["cash", "現金消費"],
    ["education", "教育"],
    ["trip", "旅遊"],
    ["fee", "手續費"],
    ["plus-misc", "其他"],
    ["other", "未分類"],
  ].map(([id, label]) => ({ id, label }));
  expect(categoryChoices(rows).map((c) => c.label)).toEqual([
    "健康",
    "現金消費",
    "學習",
    "其他",
    "未分類",
  ]);
  expect(categoryChoices(rows).find((c) => c.label === "其他")?.id).toBe(
    "plus-misc",
  );
  expect(categoryChoices(rows, "gym")[0]).toEqual({ id: "gym", label: "健康" });
  expect(categoryChoices(rows, undefined, true)).toContainEqual({
    id: "trip",
    label: "旅遊",
  });
  expect(rows[1].label).toBe("運動");
});

it("整併不改標籤收支、舊分攤或投資去重與淨投入", () => {
  const rows = [
    item({ transactionId: "a", category: "醫療", amount: -300, note: "#活動" }),
    item({ transactionId: "b", category: "運動", amount: -200, note: "#活動" }),
    item({ transactionId: "c", category: "回饋", amount: 100, note: "#活動" }),
    item({
      transactionId: "d",
      category: "投資",
      categoryId: "investment",
      investmentFlow: "purchase",
      amount: -600,
      excludedFromCalculation: true,
    }),
    item({
      transactionId: "e",
      category: "投資回收",
      categoryId: "investment",
      investmentFlow: "sale",
      amount: 150,
      excludedFromCalculation: true,
    }),
  ];
  rows.push(rows[4]);
  const extras = [{ id: "x", tag: "活動", amount: 50, title: "獨立支出" }];
  const grouped = rows.map(displayActivity);
  const [before] = tagTotals(rows, {}, extras),
    [after] = tagTotals(grouped, {}, extras);
  expect([after.expense, after.income]).toEqual([
    before.expense,
    before.income,
  ]);
  const plan = {
    tag: "活動",
    startDate: null,
    endDate: null,
    allocations: { c: "運動", x: "醫療" },
  };
  const chart = tagChart(after, plan, {}, []);
  expect(chart.slices).toMatchObject([{ category: "健康", amount: 450 }]);
  expect(chart.total).toBe(before.expense - before.income);
  expect(plan.allocations.c).toBe("運動");
  expect(rows[1].category).toBe("運動");
  for (const list of [rows, grouped])
    expect(monthlyInvestments(list, ["2026-07"], {})[0]).toMatchObject({
      purchase: 600,
      sale: 150,
      total: 450,
      count: 2,
    });
});

it("繼承原交易標籤時保留費用本身，重複的標籤及資料頁不重算", () => {
  const rows = [
    item({ transactionId: "card", amount: -300, note: "#出遊" }),
    item({
      transactionId: "fee",
      amount: -5,
      note: "#出遊",
      inheritedTags: ["出遊", "工作"],
    }),
  ];
  expect(
    tagTotals([...rows, ...rows], {}).map((g) => [g.name, g.expense]),
  ).toEqual([
    ["出遊", 305],
    ["工作", 5],
  ]);
  expect(activityFlowTotalTwd(rows, "expense", {})).toBe(305);
});
