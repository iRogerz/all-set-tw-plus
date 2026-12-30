import { expect, test } from "@playwright/test";

/** 只比對 API 路徑；開發模式的 `/@fs/.../shared/api/*.ts` 模組不得被當成 API 攔截。 */
function isApiPath(prefix: string) {
  return (url: URL) => url.pathname.startsWith(prefix);
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (!path.startsWith("/api/")) {
      await route.continue();
      return;
    }
    let body: unknown;
    if (path === "/api/runtime") body = { demoMode: true };
    else if (path === "/api/bank") body = { accounts: [], transactions: [] };
    else if (path === "/api/bank/accounts" || path === "/api/bank/bills")
      body = [];
    else if (path === "/api/activity/recurring-expenses")
      body = { active: [], paused: [], excluded: [], missing: [] };
    else if (
      path === "/api/activity/tag-plans" ||
      path === "/api/activity/tag-expenses"
    )
      body = [];
    else if (path === "/api/investments") body = [];
    else if (path === "/api/investment-transactions") body = [];
    else if (path === "/api/invoices") body = [];
    else if (
      path === "/api/activity/search" &&
      new URL(route.request().url()).searchParams.get("q") === "#"
    )
      body = { items: [], nextCursor: null };
    else if (path === "/api/activity/bounds") body = { earliestMonth: null };
    else if (path === "/api/activity/invoice-mappings") body = [];
    else if (path === "/api/activity/invoice-matching-rules") body = [];
    else if (path === "/api/manual-assets") body = [];
    else if (path === "/api/exchange-rates") body = [];
    else if (path === "/api/history/net-worth/chart") body = [];
    else if (path === "/api/sync-jobs") body = [];
    else if (path === "/api/sync-reports/latest") body = null;
    else if (path === "/api/classification/categories")
      body = [
        { id: "food", label: "餐飲", sortOrder: 1, isSystem: true },
        { id: "other", label: "未分類", sortOrder: 2, isSystem: true },
      ];
    else if (path === "/api/classification/rules") body = [];
    else if (path.includes("/connectors/") && path.endsWith("/settings"))
      body = { configured: false, publicConfig: {} };
    else throw new Error(`Unexpected API request in E2E mock: ${path}`);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
});

test("深色首頁切換歷史資產日期同步更新合計，隱藏時遮住金額", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-02-10T04:00:00Z"));
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.route(isApiPath("/api/history/net-worth/chart"), (route) =>
    route.fulfill({
      json: [
        {
          date: "2026-02-08",
          assetType: "deposit",
          source: "bank",
          netWorth: 12345,
        },
        {
          date: "2026-02-10",
          assetType: "deposit",
          source: "bank",
          netWorth: 54321,
        },
      ],
    }),
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /近一個月存款與投資走勢/ }).click();
  const chart = page.getByRole("region", { name: "資產走勢" });
  const total = chart.getByText("已選資產合計", { exact: false }).locator("..");
  await expect(total).toContainText("NT$54,321");
  await chart.getByLabel("上一筆資產紀錄").click();
  await expect(total).toContainText("2026/02/08");
  await expect(total).toContainText("NT$12,345");
  await chart.getByLabel("回到最新資產紀錄").click();
  await expect(total).toContainText("NT$54,321");
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await expect(chart).not.toContainText("NT$");
});

test("總覽本月收支可直達收支明細與現金流，跨夜更新同期且捷徑歷程保留原月份", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-02-10T23:59:50+08:00") });
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) =>
      route.fulfill({
        json: {
          accounts: [],
          transactions: [
            {
              id: "0",
              postedDate: "2026-02-05",
              amount: 100,
              description: "測試薪資",
            },
            {
              id: "1",
              postedDate: "2026-02-05",
              amount: -50,
              description: "測試消費",
              category: true,
            },
            {
              id: "2",
              postedDate: "2026-01-05",
              amount: -50,
              description: "上月前期消費",
              category: true,
            },
            {
              id: "3",
              postedDate: "2026-01-11",
              amount: -50,
              description: "上月跨日消費",
              category: true,
            },
            {
              id: "4",
              postedDate: "2026-03-01",
              amount: 100,
              description: "下月薪資",
            },
            {
              id: "5",
              postedDate: "2026-03-01",
              amount: -30,
              description: "下月消費",
              category: true,
            },
          ].map(({ category, ...item }) => ({
            ...item,
            accountId: "example",
            connectorId: "manual",
            sourceId: item.id,
            currency: "TWD",
            classification: category
              ? { categoryId: "food", label: "餐飲", source: "system_rule" }
              : undefined,
            status: "posted",
          })),
        },
      }),
  );
  await page.goto("/");
  const summary = page.getByRole("region", { name: "本月收支" });
  const list = page.getByRole("region", { name: "活動列表" });
  await expect(summary.getByRole("button", { name: /支出/ })).toContainText(
    "持平",
  );
  // 停留跨台北午夜，不依賴視窗焦點事件即納入上月 11 日消費。
  await page.clock.fastForward(15_000);
  await expect(summary.getByRole("button", { name: /支出/ })).toContainText(
    "↓ 50.0%",
  );
  await expect(summary).not.toContainText("減少 NT$50");
  await summary.getByRole("button", { name: "查看分類比較" }).click();
  await expect(summary.getByRole("button", { name: /餐飲/ })).toContainText(
    "減少 NT$50",
  );
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await expect(summary).not.toContainText("%");
  await expect(summary).not.toContainText("NT$");
  await summary.getByRole("button", { name: /支出/ }).click();
  await expect(list).toContainText("NT$50");
  await page.goBack();
  await expect(summary).toBeVisible();
  await expect(summary).not.toContainText("NT$");
  await page.getByRole("button", { name: "顯示金額" }).click();
  await summary.getByRole("button", { name: /餐飲/ }).click();
  await expect(list.getByText("測試消費", { exact: true })).toBeVisible();
  await expect(list.getByRole("button", { name: /清除分類/ })).toBeVisible();
  await page.goBack();
  for (const [label, shown, hidden] of [
    ["收入", "測試薪資", "測試消費"],
    ["支出", "測試消費", "測試薪資"],
  ]) {
    await summary.getByRole("button", { name: new RegExp(label) }).click();
    await expect(list.getByText(shown, { exact: true })).toBeVisible();
    await expect(list.getByText(hidden, { exact: true })).toHaveCount(0);
    await page.goBack();
  }
  // 跨月後按前進回到先前點擊的「支出」捷徑，仍顯示原本的 2 月支出。
  await page.clock.setSystemTime(new Date("2026-03-01T12:00:00+08:00"));
  await page.goForward();
  await expect(
    page.getByRole("button", { name: "2026 年 2 月" }),
  ).toBeVisible();
  await expect(list.getByText("測試消費", { exact: true })).toBeVisible();
  await expect(list.getByText("下月消費", { exact: true })).toHaveCount(0);
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(summary).not.toContainText("淨流入");
  await summary.getByRole("button", { name: "現金流趨勢" }).click();
  await expect(page.getByRole("region", { name: "現金流趨勢" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  await nav.getByRole("button", { name: "明細", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "收支分類" }),
  ).toBeVisible();
  const filter = page.getByRole("group", { name: "收支篩選" });
  await filter.getByRole("button", { name: /收入/ }).click();
  await page
    .getByRole("group", { name: "收支表顯示方式" })
    .getByRole("button", { name: "明細" })
    .click();
  await expect(list.getByText("下月薪資", { exact: true })).toBeVisible();
  await expect(list.getByText("下月消費", { exact: true })).toHaveCount(0);
  await filter.getByRole("button", { name: /支出/ }).click();
  await expect(list.getByText("下月消費", { exact: true })).toBeVisible();
  await expect(list.getByText("下月薪資", { exact: true })).toHaveCount(0);
  const transaction = list.getByRole("button", {
    name: "查看 下月消費 活動詳情",
  });
  await expect(transaction).toContainText("餐飲");
  const date = transaction.locator("time");
  await expect(date).toHaveAttribute("datetime", "2026-03-01");
  await expect(date.locator("span")).toHaveText(["1", "週日"]);
  await expect(transaction.locator("svg")).toHaveCount(0);
  const merchant = transaction.getByText("下月消費", { exact: true });
  const category = transaction.getByText("餐飲", { exact: true });
  expect((await category.boundingBox())!.y).toBeLessThan(
    (await merchant.boundingBox())!.y,
  );
  await expect(transaction.getByText("−NT$30", { exact: true })).toHaveCSS(
    "color",
    await merchant.evaluate((el) => getComputedStyle(el).color),
  );
  await transaction.click();
  await expect(page.getByRole("dialog")).toContainText("下月消費");
  await expect(page.getByRole("dialog")).toContainText("餐飲");
  await page.getByRole("button", { name: "返回活動列表" }).click();
  await expect(transaction).toBeVisible();
  const toggle = page.getByRole("button", { name: "切換搜尋列" });
  await toggle.click();
  await expect(page.getByLabel("搜尋所有活動")).toBeFocused();
  await page.getByRole("button", { name: "金額", exact: true }).click();
  const amount = page.getByRole("dialog", { name: "金額範圍" });
  await expect(amount).toBeVisible();
  await amount.getByRole("button", { name: "關閉金額篩選" }).click();
  await toggle.click();
  await expect(page.getByLabel("搜尋所有活動")).toBeHidden();
  await expect(list.getByText("下月薪資", { exact: true })).toHaveCount(0);
  await nav.getByRole("button", { name: "分析", exact: true }).click();
  const flow = page.getByRole("group", { name: "分類收支切換" });
  await flow.getByRole("button", { name: "收入" }).click();
  await expect(
    page.getByRole("button", { name: "查看收入明細" }),
  ).toContainText("$100");
  await flow.getByRole("button", { name: "支出" }).click();
  const expense = page.getByRole("button", { name: "查看支出明細" });
  const food = page.getByRole("button", { name: /查看餐飲，占100/ });
  await expect(
    page.getByRole("heading", { name: "支出分類", exact: true }),
  ).toHaveCount(0);
  await food.focus();
  await expect(expense).toContainText("餐飲");
  await expect(expense).toContainText("$30");
  await food.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("下月消費");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "關閉分類詳情" })
    .click();
  await expect(page.getByRole("region", { name: "現金流趨勢" })).toBeVisible();
  await page.goBack();
  await summary.getByRole("button", { name: /查看活動/ }).click();
  await expect(
    page.getByRole("button", { name: "2026 年 3 月" }),
  ).toBeVisible();
  await expect(list.getByText("下月薪資", { exact: true })).toHaveCount(0);
  await expect(list.getByText("下月消費", { exact: true })).toBeVisible();
  const income = filter.getByRole("button", { name: /收入/ });
  await income.click();
  await income.click();
  await expect(list.getByText("下月消費", { exact: true })).toHaveCount(0);
  await expect(list.getByText("下月薪資", { exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "首頁", exact: true }).click();
  await expect(summary).toBeVisible();
  await nav.getByRole("button", { name: "明細", exact: true }).click();
  await expect(income).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("group", { name: "收支表顯示方式" })
    .getByText("明細", { exact: true })
    .click();
  await expect(list.getByText("下月薪資", { exact: true })).toBeVisible();
  await expect(list.getByText("下月消費", { exact: true })).toHaveCount(0);
  await expect(list.getByText("測試消費", { exact: true })).toHaveCount(0);
});

test("歷史月份按需載入，明細與分析共用月份，跨年後可回到本月", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-02-10T12:00:00+08:00"));
  await page.route("**/api/activity/bounds", (route) =>
    route.fulfill({ json: { earliestMonth: "2024-11" } }),
  );
  await page.route(isApiPath("/api/activity/search"), (route) =>
    route.fulfill({
      json: {
        items: [],
        bank: { accounts: [], transactions: [] },
        invoices: [],
        trades: [],
        nextCursor: null,
      },
    }),
  );
  const ranges: string[] = [];
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => {
      const params = new URL(route.request().url()).searchParams;
      const from = params.get("from")!;
      const to = params.get("to")!;
      ranges.push(`${from}/${to}`);
      const transactions =
        from <= "2024-12" && to >= "2024-12"
          ? [
              {
                id: "history",
                accountId: "example",
                connectorId: "manual",
                sourceId: "demo",
                postedDate: "2024-12-12",
                amount: -1234,
                currency: "TWD",
                description: "歷史消費",
                status: "posted",
              },
            ]
          : [];
      if (transactions.length)
        transactions.push({
          ...transactions[0],
          id: "foreign",
          sourceId: "foreign",
          postedDate: "2024-11-05",
          currency: "USD",
        });
      return route.fulfill({ json: { accounts: [], transactions } });
    },
  );
  await page.goto("/#/activity");
  const picker = page.getByRole("button", { name: /選擇活動月份/ });
  const panel = page.getByRole("dialog", { name: "選擇活動月份" });
  await picker.click();
  await expect(
    panel.getByRole("button", { name: "2026 年 3 月" }),
  ).toBeDisabled();
  const previousYear = panel.getByRole("button", { name: "上一年" });
  await previousYear.click();
  await previousYear.click();
  await expect(previousYear).toBeDisabled();
  expect(ranges).toEqual(["2025-08/2026-02"]);
  await panel.getByRole("button", { name: "2024 年 12 月" }).click();
  const item = page.getByRole("button", { name: "查看 歷史消費 活動詳情" });
  await expect(item).toBeVisible();
  await page.getByRole("tab", { name: "分析", exact: true }).click();
  const trend = page.getByRole("region", { name: "現金流趨勢" });
  const range = trend.getByText("2024/10 – 2025/03");
  await expect(range).toBeVisible();
  await expect(trend.getByText(/2024\/11（USD） 缺少匯率/)).toBeVisible();
  await expect(trend.getByText("−NT$1,234")).toBeVisible();
  const october = trend.getByRole("button", { name: "查看 2024 年 10 月收支" });
  await october.scrollIntoViewIfNeeded();
  const rect = (await october.boundingBox())!;
  await page.mouse.move(rect.x + rect.width * 2.5, rect.y + 20);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 20, { steps: 6 });
  await expect(trend.getByText("2024/10", { exact: true })).toBeVisible();
  await page.mouse.up();
  await expect(picker).toContainText("2024 年 12 月");
  await expect(trend.getByText("−NT$1,234")).toBeVisible();
  const slice = page.getByRole("button", { name: /查看.+，占100\.0%/ });
  await expect(slice).toBeVisible();
  await slice.scrollIntoViewIfNeeded();
  const ring = (await slice.boundingBox())!;
  await page.mouse.move(ring.x + ring.width / 2, ring.y + 2);
  await page.mouse.down();
  await page.mouse.move(ring.x + ring.width - 2, ring.y + ring.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await page.getByRole("button", { name: "回到總計" }).click();
  await expect(
    page.getByRole("button", { name: "查看支出明細" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "下個月" }).click();
  await expect(picker).toContainText("2025 年 1 月");
  await trend.getByRole("button", { name: "查看 2024 年 10 月收支" }).click();
  await expect(picker).toContainText("2024 年 10 月");
  await expect(range).toBeVisible();
  expect(ranges[1]).toBe("2024-09/2025-05");
  expect(ranges).toHaveLength(2);
  const search = page.getByLabel("搜尋所有活動");
  await page.getByRole("button", { name: "金額", exact: true }).click();
  const amount = page.getByRole("dialog", { name: "金額範圍" });
  await amount.getByRole("button", { name: "5,000 以上", exact: true }).click();
  await amount.getByLabel("最高金額").fill("4000");
  await expect(amount.getByRole("button", { name: "套用" })).toBeDisabled();
  await amount.getByLabel("最高金額").fill("6000");
  const request = page.waitForRequest(
    (req) => new URL(req.url()).searchParams.get("minAmount") === "5000",
  );
  await amount.getByRole("button", { name: "套用" }).click();
  const params = new URL((await request).url()).searchParams;
  expect(params.get("maxAmount")).toBe("6000");
  expect(params.get("cashFlowInclusion")).toBe("all");
  await page.goBack();
  await expect(range).toBeVisible();
  await page.goForward();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "金額", exact: true }).click();
  await expect(amount.getByLabel("最低金額")).toHaveValue("5000");
  await amount.getByRole("button", { name: "關閉金額篩選" }).click();
  await page.getByRole("button", { name: "篩選", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "搜尋篩選" });
  const included = page.waitForRequest(
    (req) =>
      new URL(req.url()).searchParams.get("cashFlowInclusion") === "included",
  );
  await sheet.getByLabel("搜尋收支統計").selectOption("included");
  await included;
  await sheet.getByRole("button", { name: "查看結果" }).click();
  await expect(page.getByRole("button", { name: "計入收支 ×" })).toBeVisible();
  await page.getByRole("button", { name: "$5,000 ～ $6,000 ×" }).click();
  await page.setViewportSize(viewport);
  await search.fill("測試");
  await search.press("Enter");
  const results = page.getByRole("region", { name: "活動搜尋" });
  await expect(results).toBeVisible();
  await page.goBack();
  await expect(range).toBeVisible();
  await page.getByRole("button", { name: "上個月" }).click();
  await expect(trend.getByText("2024/09 – 2025/02")).toBeVisible();
  await page.goForward();
  await expect(results).toBeVisible();
  await page.getByRole("button", { name: "清空搜尋，返回月報" }).click();
  await expect(picker).toContainText("2024 年 9 月");
  await expect(trend.getByText("2024/09 – 2025/02")).toBeVisible();
  await trend.getByRole("button", { name: "查看 2025 年 1 月收支" }).click();
  await page.getByRole("tab", { name: "明細", exact: true }).click();
  await expect(page.getByText("沒有符合條件的活動。")).toBeVisible();
  await page.getByRole("button", { name: "上個月" }).click();
  await expect(item).toBeVisible();
  await picker.click();
  await panel.getByRole("button", { name: "回到本月" }).click();
  await expect(picker).toContainText("2026 年 2 月");
  expect(ranges).toHaveLength(3);
});

test("excludes a bank transaction from activity calculations and restores it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      value: true,
    });
  });
  let excludedFromCalculation = false;
  const month = new Date().toISOString().slice(0, 7);

  await page.route(isApiPath("/api/bank"), async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accounts: [
          {
            id: "account-1",
            connectorId: "cathaybk",
            sourceId: "account-source-1",
            institutionName: "測試銀行",
            accountName: "活期帳戶",
            accountType: "checking",
            currency: "TWD",
          },
        ],
        transactions: [
          {
            id: "transaction-1",
            connectorId: "cathaybk",
            accountId: "account-1",
            sourceId: "transaction-source-1",
            postedDate: `${month}-07`,
            amount: -8318,
            currency: "TWD",
            description: "台新卡費",
            status: "posted",
            excludedFromCalculation,
            classification: {
              categoryId: "other",
              label: "未分類",
              source: "fallback",
            },
          },
        ],
      }),
    });
  });
  await page.route(
    "**/api/bank/transactions/transaction-1/calculation",
    async (route) => {
      const body = route.request().postDataJSON() as {
        excludedFromCalculation: boolean;
      };
      excludedFromCalculation = body.excludedFromCalculation;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, excludedFromCalculation }),
      });
    },
  );

  await page.goto("/#/activity");
  const expenseSlice = page.getByRole("button", {
    name: "查看未分類，占100.0%",
  });
  const analysis = page.getByRole("tab", { name: "分析", exact: true });
  const transaction = page.getByRole("button", {
    name: "查看 台新卡費 活動詳情",
  });
  await expect(transaction).toBeVisible();
  await analysis.click();
  await expect(expenseSlice).toBeVisible();
  await expenseSlice.press("Enter");
  await transaction.click();
  await page
    .getByRole("checkbox", { name: "排除 台新卡費 的統計計算" })
    .click();
  const calculationDialog = page.getByRole("dialog", {
    name: "排除日常收支",
  });
  await expect(
    calculationDialog.getByRole("checkbox", {
      name: "同時新增分類規則",
    }),
  ).not.toBeChecked();
  await calculationDialog.getByRole("button", { name: "取消" }).click();
  await expect(calculationDialog).toBeHidden();
  await expect(
    page.getByRole("checkbox", { name: "排除 台新卡費 的統計計算" }),
  ).not.toBeChecked();
  await page
    .getByRole("checkbox", { name: "排除 台新卡費 的統計計算" })
    .click();
  await calculationDialog.getByRole("button", { name: "確認排除" }).click();
  await expect(calculationDialog).toBeHidden();
  await expect(
    page.getByRole("checkbox", { name: "恢復 台新卡費 的統計計算" }),
  ).toBeChecked();

  // 摘要隱藏排除提示，交易仍能在明細中恢復。
  await page.getByRole("button", { name: "關閉活動明細" }).first().click();
  await analysis.click();
  await expect(expenseSlice).toBeHidden();
  await expect(page.getByText("另有 1 筆不計入收支")).toHaveCount(0);
  await page.getByRole("tab", { name: "明細", exact: true }).click();
  await page.getByRole("button", { name: "清除分類" }).click();
  const toggleExcluded = page.getByRole("switch", {
    name: "顯示不計入收支的活動",
  });
  await expect(transaction).toBeHidden();
  await toggleExcluded.click();
  await expect(transaction).toBeVisible();
  await toggleExcluded.click();
  await expect(transaction).toBeHidden();
  await page.getByRole("button", { name: "查看不計入收支的活動" }).click();
  await page.getByRole("button", { name: "查看 台新卡費 活動詳情" }).click();
  await page
    .getByRole("checkbox", { name: "恢復 台新卡費 的統計計算" })
    .click();
  await page.getByRole("button", { name: "關閉活動明細" }).first().click();
  await analysis.click();
  await expect(expenseSlice).toBeVisible();
  await expect(page.getByText("另有 1 筆不計入收支")).toBeHidden();
});

test("manually maps, manages, and separates a same-day invoice transaction on mobile", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  const month = new Date().toISOString().slice(0, 7);
  let mappings: Array<{
    invoiceId: string;
    transactionId: string | null;
    decision: "linked" | "separate";
    updatedAt: string;
  }> = [];
  let summaryPrefix: string | undefined;
  await page.route(isApiPath("/api/activity/invoice-matching-rules"), (route) =>
    route.fulfill({
      json: summaryPrefix
        ? [{ id: "rule", sellerName: "合成發票商店", summaryPrefix }]
        : [],
    }),
  );

  await page.route(
    isApiPath("/api/activity/invoice-mappings"),
    async (route) => {
      const request = route.request();
      const invoiceId = new URL(request.url()).pathname.split("/").at(-1)!;
      if (request.method() === "PUT") {
        const body = request.postDataJSON() as {
          transactionId: string;
          summaryPrefix?: string;
        };
        summaryPrefix = body.summaryPrefix;
        const preference = {
          invoiceId,
          transactionId: body.transactionId,
          decision: "linked" as const,
          updatedAt: new Date().toISOString(),
        };
        mappings = [preference];
        await route.fulfill({ json: preference });
        return;
      }
      if (request.method() === "DELETE") {
        const preference = {
          invoiceId,
          transactionId: null,
          decision: "separate" as const,
          updatedAt: new Date().toISOString(),
        };
        mappings = [preference];
        await route.fulfill({ json: preference });
        return;
      }
      await route.fulfill({ json: mappings });
    },
  );
  await page.route(isApiPath("/api/bank"), async (route) => {
    await route.fulfill({
      json: {
        accounts: [
          {
            id: "card-1",
            connectorId: "sinopac",
            sourceId: "card-source-1",
            institutionName: "測試銀行",
            accountName: "信用卡",
            accountType: "credit",
            currency: "TWD",
          },
        ],
        transactions: [
          {
            id: "synthetic-drink",
            connectorId: "sinopac",
            accountId: "card-1",
            sourceId: "transaction-source-1",
            postedDate: `${month}-06`,
            amount: -180,
            currency: "TWD",
            description: "測試飲料店",
            counterparty: "測試飲料店",
            status: "posted",
            excludedFromCalculation: false,
            classification: {
              categoryId: "food",
              label: "餐飲",
              source: "fallback",
            },
          },
          {
            id: "synthetic-meal",
            connectorId: "sinopac",
            accountId: "card-1",
            sourceId: "transaction-source-2",
            postedDate: `${month}-07`,
            amount: -250,
            currency: "TWD",
            description: "測試飲料分店",
            counterparty: "測試飲料分店",
            status: "posted",
            excludedFromCalculation: false,
            classification: {
              categoryId: "food",
              label: "餐飲",
              source: "fallback",
            },
          },
        ],
      },
    });
  });
  await page.route(isApiPath("/api/invoices"), async (route) => {
    const path = new URL(route.request().url()).pathname;
    const invoice = {
      id: "invoice-1",
      connectorId: "einvoice",
      sourceId: "invoice-source-1",
      invoiceDate: `${month}-06T12:00:00.000Z`,
      invoiceNumber: "TEST-0001",
      sellerName: "合成發票商店",
      amount: 120,
    };
    const secondInvoice = {
      ...invoice,
      id: "invoice-2",
      sourceId: "invoice-source-2",
      invoiceNumber: "TEST-0002",
      invoiceDate: `${month}-07`,
      amount: 40,
    };
    if (path === "/api/invoices/invoice-2") {
      await route.fulfill({ json: { ...secondInvoice, items: [] } });
      return;
    }
    await route.fulfill({
      json:
        path === "/api/invoices/invoice-1"
          ? {
              ...invoice,
              items: [
                {
                  id: "invoice-line-1",
                  sourceId: "invoice-line-source-1",
                  lineNumber: 1,
                  description: "測試品項",
                  quantity: 1,
                  unitPrice: 120,
                  amount: 120,
                },
              ],
            }
          : summaryPrefix
            ? [invoice, secondInvoice]
            : [invoice],
    });
  });

  await page.goto("/#/activity");
  const postedRow = page.getByRole("button", {
    name: "查看 測試飲料店 活動詳情",
  });
  await expect(postedRow).toBeVisible();
  await expect(postedRow).not.toContainText("已入帳");
  await page
    .getByRole("button", { name: "查看 合成發票商店 活動詳情" })
    .click();
  await expect(page.getByText("測試品項", { exact: true })).toBeVisible();
  await expect(page.getByText("尚未找到銀行／信用卡交易")).toBeVisible();
  await page.getByRole("button", { name: "配對交易" }).click();
  await page
    .getByRole("button", {
      name: /^測試飲料店 測試銀行/,
    })
    .click();
  await page.getByRole("button", { name: "下一步" }).click();
  await expect(page.getByText("差額 NT$60", { exact: true })).toBeVisible();
  await page
    .getByRole("checkbox", { name: "以後自動配對相同賣方與刷卡摘要" })
    .check();
  const prefixInput = page.getByRole("textbox", { name: "刷卡摘要開頭" });
  await prefixInput.fill("無關");
  await expect(page.getByRole("button", { name: "確認配對" })).toBeDisabled();
  await prefixInput.fill("測試飲料");
  await page.getByRole("button", { name: "確認配對" }).click();

  await expect(page.getByText("已完成配對並儲存配對規則")).toBeVisible();
  expect(summaryPrefix).toBe("測試飲料");
  await page.reload();
  await page
    .getByRole("button", { name: "查看 測試飲料分店 活動詳情" })
    .click();
  await expect(page.getByRole("dialog", { name: "活動明細" })).toContainText(
    "已配對發票",
  );
  await page.getByRole("button", { name: "返回活動列表" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const mappedActivityRow = page.getByRole("button", {
    name: "查看 測試飲料店 活動詳情",
  });
  await expect(mappedActivityRow).toContainText("測試銀行");
  await expect(mappedActivityRow).toContainText("餐飲");
  await expect(
    mappedActivityRow.getByText("信用卡", { exact: true }),
  ).toBeVisible();
  await expect(mappedActivityRow).not.toContainText("已配對發票");
  await mappedActivityRow.click();
  const detail = page.getByRole("dialog", { name: "活動明細" });
  await expect(detail).toContainText("測試銀行 · 信用卡");
  await expect(detail).toContainText("餐飲");
  await expect(detail).toContainText("已配對發票");
  await expect(
    detail
      .getByText("銀行／信用卡原始名稱")
      .locator("..")
      .getByText("測試飲料店", { exact: true }),
  ).toBeVisible();
  await expect(
    detail
      .getByText("發票商家名稱")
      .locator("..")
      .getByText("合成發票商店", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "管理配對" }).click();
  await page.getByRole("button", { name: "解除並保持分開" }).click();
  await expect(page.getByText("合成發票商店").first()).toBeVisible();
  await expect(page.getByText("測試飲料店").first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("keeps showing the cached overview when reopening while API requests fail", async ({
  page,
}) => {
  // 可暫停 IndexedDB 開啟完成，模擬行動裝置離線冷啟動時 API 立即失敗、快取較晚才還原。
  await page.addInitScript(() => {
    if (sessionStorage.getItem("hold-cache-restore") !== "1") return;
    let holding = true;
    const held: IDBOpenDBRequest[] = [];
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (
      this: IDBFactory,
      ...args: Parameters<IDBFactory["open"]>
    ) {
      const request = open.apply(this, args);
      request.addEventListener("success", (event) => {
        if (!holding) return;
        event.stopImmediatePropagation();
        held.push(request);
      });
      return request;
    };
    Object.assign(window, {
      releaseCacheRestore: () => {
        holding = false;
        for (const request of held.splice(0))
          request.dispatchEvent(new Event("success"));
      },
    });
  });
  const netWorth = page.getByRole("region", { name: "淨資產" });
  const persistedQueryKeys = () =>
    page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const request = indexedDB.open("taiwan-fin-hub-query-cache");
          request.onerror = () => resolve([]);
          request.onsuccess = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains("snapshots")) {
              resolve([]);
              return;
            }
            const read = db
              .transaction("snapshots")
              .objectStore("snapshots")
              .get("default");
            read.onerror = () => resolve([]);
            read.onsuccess = () =>
              resolve(
                (read.result?.entries ?? []).map(
                  (entry: { queryKey: unknown[] }) => String(entry.queryKey[0]),
                ),
              );
          };
        }),
    );
  await page.route(isApiPath("/api/bank/bills"), (route) =>
    route.fulfill({ json: [] }),
  );

  await page.goto("/");
  await expect(netWorth).toBeVisible();
  await expect.poll(persistedQueryKeys).toContain("bank");

  // 模擬離線重開：本機快取已還原，但所有 API 請求都失敗。
  await page.route("**/api/**", async (route) => {
    if (new URL(route.request().url()).pathname.startsWith("/api/"))
      await route.abort("internetdisconnected");
    else await route.fallback();
  });
  const bankRequestFailed = page.waitForEvent("requestfailed", (request) =>
    new URL(request.url()).pathname.startsWith("/api/bank"),
  );
  await page.reload();
  await bankRequestFailed;

  await expect(page.getByText("無法載入總覽")).toHaveCount(0);
  await expect(netWorth).toBeVisible();

  // 快取還原完成前暫停查詢：API 已失敗也只顯示載入中，不閃現錯誤頁。
  await page.evaluate(() => sessionStorage.setItem("hold-cache-restore", "1"));
  const runtimeRequestFailed = page.waitForEvent(
    "requestfailed",
    (request) => new URL(request.url()).pathname === "/api/runtime",
  );
  const heldBankRequestFailed = page.waitForEvent("requestfailed", (request) =>
    new URL(request.url()).pathname.startsWith("/api/bank"),
  );
  await page.reload();
  await runtimeRequestFailed;
  await expect(page.getByText("載入總覽中")).toBeVisible();
  await expect(page.getByText("無法載入總覽")).toHaveCount(0);

  // 還原逾時後照常查詢；快取之後才還原時，總覽仍要更新，不必切換頁面重新掛載。
  await heldBankRequestFailed;
  await page.evaluate(() =>
    (
      window as unknown as { releaseCacheRestore: () => void }
    ).releaseCacheRestore(),
  );
  await expect(netWorth).toBeVisible();
  await expect(page.getByText("無法載入總覽")).toHaveCount(0);
});

test("設定入口共用我的清單，首頁缺匯率時直接開匯率頁", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(isApiPath("/api/notifications/config"), (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route(isApiPath("/api/classification/ai"), (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  await page.route(isApiPath("/api/exchange-rates/currencies"), (route) =>
    route.fulfill({ json: ["USD", "EUR", "JPY"] }),
  );
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) =>
      route.fulfill({
        json: {
          accounts: [
            {
              id: "usd",
              sourceId: "usd",
              accountType: "savings",
              accountName: "USD",
              institutionName: "sinopac",
              connectorId: "sinopac",
              balance: 20,
              currency: "USD",
            },
          ],
          transactions: [],
        },
      }),
  );
  await page.route(isApiPath("/api/sync-jobs"), (route) =>
    route.fulfill({
      json: [
        {
          connectorId: "sinopac",
          scope: "all",
          configured: true,
          enabled: true,
        },
      ],
    }),
  );
  await page.goto("/#/settings");
  const group = page.getByRole("heading", { name: "設定與資料" });
  await expect(group).toBeVisible();
  await page.goto("/#/overview");
  await page.getByRole("button", { name: "前往設定" }).click();
  await expect(page).toHaveURL(/#\/exchange-rates$/);
  await expect(page.getByText(/1 USD =/)).toBeVisible();
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByRole("button", { name: "我的", exact: true })
    .click();
  await expect(group).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#/settings");
  await expect(group).toBeVisible();
});

test("我的集中排程報告與同步所有，略過忙碌來源並保留其他來源的送出結果", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requested: string[] = [];
  await page.route(isApiPath("/api/bank/bills"), (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route(isApiPath("/api/runtime"), (route) =>
    route.fulfill({ json: { demoMode: false } }),
  );
  await page.route(isApiPath("/api/notifications/config"), (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route(isApiPath("/api/classification/ai"), (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  await page.route(isApiPath("/api/sync-reports/latest"), (route) =>
    route.fulfill({
      json: {
        id: "batch",
        completedAt: "2026-12-15T02:00:00Z",
        status: "success",
        sources: [],
        sourceSummary: { total: 1, success: 1, failed: 0, needsUserAction: 0 },
        newRecords: {
          bankTransactions: 2,
          invoices: 0,
          investmentTransactions: 0,
        },
      },
    }),
  );
  await page.route(isApiPath("/api/sync-jobs"), (route) =>
    route.fulfill({
      json: [
        { connectorId: "tdcc", scope: "all", configured: true, running: true },
        { connectorId: "max", scope: "all", configured: false },
        { connectorId: "esun", scope: "all", configured: true },
        { connectorId: "einvoice", scope: "all", configured: true },
        { connectorId: "einvoice", scope: "all", configured: true },
        { connectorId: "cathaybk", scope: "all", configured: true },
      ],
    }),
  );
  await page.route("**/api/connectors/*/sync", (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    requested.push(req.method() + " " + path);
    return path.includes("esun")
      ? route.fulfill({
          status: 503,
          json: { error: { code: "BROWSER_BUSY", message: "稍後再試" } },
        })
      : route.fulfill({ status: 202, json: { queued: true } });
  });
  await page.goto("/#/overview");
  await expect(page.getByText("本月收支", { exact: true })).toBeVisible();
  const button = page.getByRole("button", { name: "同步所有" });
  const report = page.getByRole("region", { name: "最近一次排程同步" });
  await expect(report).toHaveCount(0);
  await expect(button).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByRole("button", { name: "我的", exact: true })
    .click();
  await expect(report).toBeVisible();
  await expect(button).toBeEnabled();
  page.once("dialog", (dialog) => dialog.dismiss());
  await button.click();
  expect(requested).toEqual([]);
  page.once("dialog", (dialog) => dialog.accept());
  await button.click();
  await expect(page.getByText(/本次已送出 2 個來源，略過 1 個/)).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "玉山銀行" }),
  ).toBeVisible();
  expect(requested).toEqual([
    "POST /api/connectors/esun/sync",
    "POST /api/connectors/einvoice/sync",
    "POST /api/connectors/cathaybk/sync",
  ]);
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  await nav.getByRole("button", { name: "首頁", exact: true }).click();
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await nav.getByRole("button", { name: "我的", exact: true }).click();
  await expect(page.getByText("設定期初投入")).toHaveCount(0);
  await nav.getByRole("button", { name: "首頁", exact: true }).click();
  await expect(page.getByRole("button", { name: "顯示金額" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "顯示金額" })).toBeVisible();
});

test("同名轉帳按原幣金額預覽並儲存分類及別名", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const month = new Date().toISOString().slice(0, 7);
  const transactions = [-1200, -2300, -1200].map((amount, index) => ({
    id: "record" + index,
    sourceId: "source" + index,
    accountId: "deposit",
    connectorId: "firstbank",
    accountName: "合成活存",
    institutionName: "測試銀行",
    amount,
    currency: "TWD",
    description: "定期付款",
    postedDate: month + "-0" + (index + 1),
    status: "posted",
    classification: {
      categoryId: "other",
      label: "未分類",
      source: "fallback",
    },
  }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => route.fulfill({ json: { accounts: [], transactions } }),
  );
  await page.goto("/#/activity");
  const detail = page
    .getByRole("button", { name: "查看 定期付款 活動詳情" })
    .first();
  await detail.click();
  await page.getByRole("button", { name: "更新 定期付款 分類" }).click();
  await page.getByRole("searchbox", { name: "搜尋分類" }).fill("餐");
  await page.getByRole("button", { name: "餐飲", exact: true }).click();
  await page.getByRole("button", { name: "建立自動規則" }).click();
  await page.getByLabel("自訂顯示名稱").fill("訂餐");
  await expect(page.getByText("已載入的交易中有 2 筆符合")).toBeVisible();
  await page
    .getByRole("dialog", { name: "自動分類規則" })
    .getByLabel("最高金額")
    .fill("100");
  await expect(page.getByRole("button", { name: /儲存規則/ })).toBeDisabled();
  await page
    .getByRole("dialog", { name: "自動分類規則" })
    .getByLabel("最高金額")
    .fill("1200");
  const saved = page.waitForRequest(
    (r) =>
      r.method() === "POST" && r.url().endsWith("/api/classification/rules"),
  );
  await page.getByRole("button", { name: /儲存規則/ }).click();
  const body = (await saved).postDataJSON();
  await expect(page.getByText("已儲存自動分類規則")).toBeVisible();
  expect(body).toMatchObject({ categoryId: "food", operator: "compound" });
  expect(JSON.parse(body.pattern)).toMatchObject({
    alias: "訂餐",
    min: 1200,
    max: 1200,
    accountId: "deposit",
    currency: "TWD",
    direction: "expense",
  });
  await expect(page.getByRole("dialog", { name: "自動分類規則" })).toHaveCount(
    0,
  );
});

test("即將付款依期限列出卡費、貸款與非刷卡定期支出，隱藏金額包含明細", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route(isApiPath("/api/sync-jobs"), (route) =>
    route.fulfill({
      json: [{ connectorId: "taishin", scope: "all", configured: false }],
    }),
  );
  const asOfAt = "2026-12-25T12:00:00+08:00";
  await page.clock.install({ time: new Date(asOfAt) });
  const base = {
    connectorId: "test",
    currency: "TWD",
    asOfAt,
    institutionName: "測試銀行",
  };
  const accounts = [
    {
      ...base,
      id: "card",
      accountType: "credit",
      balance: -5000,
      paymentAccountId: "cash",
    },
    { ...base, id: "cash", accountType: "deposit", balance: 3000 },
    {
      ...base,
      id: "loan",
      accountType: "loan",
      loanPaymentAmount: 1500,
      paymentDueDate: "2027-01-05",
      paymentAccountId: "cash",
    },
    {
      ...base,
      id: "unknown",
      accountType: "credit",
      balance: -2100,
      paymentAccountId: "reserve",
      institutionName: "範例銀行",
    },
    {
      ...base,
      connectorId: "taishin",
      id: "unlinked",
      accountType: "loan",
      loanPaymentAmount: 12345,
      paymentDueDate: "2026-12-27",
    },
    { ...base, id: "reserve", accountType: "deposit", balance: 2100 },
  ].map((account) => ({ ...account, sourceId: account.id }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => route.fulfill({ json: { accounts, transactions: [] } }),
  );
  await page.route(isApiPath("/api/bank/accounts"), (route) =>
    route.fulfill({ json: accounts }),
  );
  await page.route(isApiPath("/api/bank/bills"), (route) =>
    route.fulfill({
      json: [
        {
          ...base,
          id: "bill-card",
          accountId: "card",
          billingPeriod: "2026-12",
          paymentDueDate: "2027-01-04",
          isPaid: 0,
          statementAmount: 5000,
          paidAmount: 1000,
        },
        {
          ...base,
          id: "bill-unknown",
          accountId: "unknown",
          billingPeriod: "2026-12",
          paymentDueDate: "2026-12-31",
          isPaid: 0,
          statementAmount: 2100,
          paidAmount: null,
        },
      ],
    }),
  );
  await page.route("**/api/activity/recurring-expenses", (route) =>
    route.fulfill({
      json: {
        preferences: {},
        today: "2026-12-25",
        monthly: 400,
        remaining: 400,
        missing: [],
        active: ["card", "cash", "unlinked"].map((id, i) => ({
          key: id,
          accountId: id,
          name: i ? "管理費" : "刷卡訂閱",
          next: "2026-12-25",
          kind: "生活帳單",
          currency: "TWD",
          amount: 200,
          variable: false,
          interval: 1,
        })),
      },
    }),
  );
  await page.goto("/#/overview");
  const panel = page.getByRole("region", { name: "即將付款" });
  const rows = panel.locator("summary");
  await expect(rows).toHaveText([
    /今天.*管理費/,
    /範例銀行信用卡/,
    /01\/04.*測試銀行信用卡/,
  ]);
  await expect(rows.filter({ hasText: "扣款帳戶預估差 NT$1,200" })).toHaveCount(
    2,
  );
  await expect(rows.nth(0)).toContainText("NT$200");
  await expect(rows.nth(1)).toContainText("扣款帳戶餘額足夠");
  await expect(rows.nth(1)).toContainText("NT$2,100");
  await expect(rows.nth(2)).toContainText("NT$4,000");
  await panel.getByText("範例銀行信用卡").click();
  await expect(panel.getByText(/帳單金額 NT\$2,100/)).toBeVisible();
  await expect(panel.getByText("已繳金額未知，按全額估算")).toBeVisible();
  await panel.getByText("測試銀行信用卡").click();
  await expect(panel.getByText(/剩餘應繳 NT\$4,000/)).toBeVisible();
  await expect(
    panel.getByText(/本期帳單 NT\$5,000 · 已繳 NT\$1,000/),
  ).toBeVisible();
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await expect(panel).not.toContainText("NT$");
  await expect(panel.getByRole("button", { name: "管理定期支出" })).toHaveCount(
    0,
  );
  await panel
    .locator("details")
    .filter({ hasText: "測試銀行信用卡" })
    .getByRole("button", { name: "查看信用卡帳單" })
    .click();
  await expect(page.locator(":focus")).toContainText("2026-12");
  await page.goBack();
  await page.getByRole("button", { name: "顯示金額" }).click();
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(panel.getByText("扣款帳戶差 NT$2,500")).toHaveCount(2);
  await panel.getByText("測試銀行貸款").click();
  await panel.getByRole("button", { name: "查看貸款明細" }).click();
  await expect(page.locator(":focus")).toContainText("貸款帳戶");
});

test("定期支出可查看扣款、保留名稱及復原取消決定", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.install({ time: new Date("2026-06-10T12:00:00+08:00") });
  const key = JSON.stringify(["test", "TWD", "測試影音"]);
  const preferences: Record<string, Record<string, unknown>> = {};
  const items = ["測試影音", "測試月刊"].map((name, index) => ({
    key: JSON.stringify(["test", "TWD", name]),
    name,
    kind: "訂閱服務",
    currency: "TWD",
    interval: 1,
    amount: 220,
    stopped: index === 1,
    priceChanged: false,
    variable: false,
    duplicate: index === 0,
    additionalCharges: index
      ? []
      : [{ date: "2026-05-06", amount: 220, pending: false }],
    next: index ? "2026-04-04" : "2026-07-04",
    history: [6, 5, 4].map((m) => ({
      date: "2026-0" + (m - index * 3) + "-04",
      amount: 220,
      pending: false,
    })),
  }));
  let manual: (typeof items)[number] | undefined;
  await page.route("**/api/activity/recurring-expenses/manual", (route) => {
    const input = route.request().postDataJSON();
    expect(input).toMatchObject({
      amount: 12000,
      interval: 12,
      next: "2027-03-15",
      accountId: null,
    });
    manual = {
      ...input,
      currency: "TWD",
      key: "test-manual",
      manual: true,
      history: [],
    };
    return route.fulfill({ json: { id: "test-manual" } });
  });
  await page.route(
    "**/api/activity/recurring-expenses/manual/test-manual",
    (route) => {
      if (route.request().method() === "PUT") {
        const input = route.request().postDataJSON();
        expect(input).toMatchObject({
          amount: 9600,
          interval: 12,
          next: "2027-03-15",
        });
        manual = { ...manual, ...input };
        return route.fulfill({ json: { id: "test-manual" } });
      }
      expect(route.request().method()).toBe("DELETE");
      manual = undefined;
      return route.fulfill({ json: { ok: true } });
    },
  );
  let analyzedAt = "2026-06-09T04:00:00Z";
  await page.route(
    /\/api\/activity\/recurring-expenses(\/analyze)?$/,
    (route) => {
      if (
        route.request().method() === "POST" &&
        route.request().url().endsWith("/analyze")
      )
        analyzedAt = "2026-06-10T04:00:00Z";
      const active = preferences[key]?.excluded ? [] : [items[0]];
      const paused = preferences[items[1].key]?.cancelledAt ? [] : [items[1]];
      const suggestions = [];
      if (manual) {
        if (preferences[key]?.manualId === manual.key) {
          active[0] = Object.assign(
            { ...items[0] },
            {
              mergedKey: manual.key,
              originalName: items[0].name,
              name: manual.name,
              kind: manual.kind,
            },
          );
        } else {
          active.push(manual);
          if (preferences[key]?.distinctId !== manual.key)
            suggestions.push({ manualKey: manual.key, autoKey: key });
        }
      }
      const monthly = active.reduce(
        (sum, row) => sum + row.amount / row.interval,
        0,
      );
      return route.fulfill({
        json: {
          analyzedAt,
          today: "2026-06-10",
          preferences,
          suggestions,
          active,
          paused,
          excluded: items.filter(
            (item) =>
              !active.some((row) => row.key === item.key) &&
              !paused.includes(item),
          ),
          monthly,
          totals: { 訂閱服務: monthly, 固定轉帳: 0, 生活帳單: 0 },
          count: 0,
          remaining: 0,
          missing: [],
        },
      });
    },
  );
  await page.route("**/api/activity/recurring-preferences", (route) => {
    const update = route.request().postDataJSON();
    if (!update.onlyIfMissing || !preferences[update.key])
      preferences[update.key] = {
        ...preferences[update.key],
        ...update.changes,
      };
    return route.fulfill({ json: { ok: true } });
  });
  await page.addInitScript(
    ({ key }) =>
      localStorage.setItem(
        "activity.recurring.v1",
        JSON.stringify({ [key]: { name: "舊版名稱" } }),
      ),
    { key },
  );
  await page.goto("/#/activity");
  const openRecurring = page.getByRole("button", {
    name: "定期支出",
    exact: true,
  });
  await page.getByRole("button", { name: "上個月" }).click();
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByRole("button", { name: "分析", exact: true })
    .click();
  await openRecurring.click();
  await page.getByRole("button", { name: "返回活動" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "主要導覽" })
      .getByRole("button", { name: "分析", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("button", { name: /選擇活動月份/ }),
  ).toContainText("2026/5/1 – 2026/5/31");
  await openRecurring.click();
  const panel = page.getByRole("region", { name: "定期支出" });
  await expect(
    page.locator('time[datetime="2026-06-09T04:00:00Z"]'),
  ).toBeVisible();
  await page.getByRole("button", { name: "重新分析" }).click();
  await expect(
    page.locator('time[datetime="2026-06-10T04:00:00Z"]'),
  ).toBeVisible();
  const dialog = page.getByRole("dialog");
  await panel.getByRole("button", { name: /測試月刊/ }).click();
  await expect(dialog.getByLabel("定期支出名稱")).toHaveValue("測試月刊");
  await dialog.getByLabel("定期支出名稱").fill("暫時修改");
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toBeHidden();
  await panel.getByRole("button", { name: /測試月刊/ }).click();
  await expect(dialog.getByLabel("定期支出名稱")).toHaveValue("測試月刊");
  await dialog.getByText("確認已取消").click();
  await expect(dialog).toBeHidden();
  await panel.getByRole("button", { name: /舊版名稱/ }).click();
  await expect(dialog.getByText("扣款紀錄 · 3 期，共 4 筆")).toBeVisible();
  await expect(dialog.locator("time")).toHaveText([
    "2026-06-04",
    "2026-05-06",
    "2026-05-04",
    "2026-04-04",
  ]);
  await expect(dialog.getByText("自動偵測", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(panel.getByRole("button", { name: /舊版名稱/ })).toBeFocused();
  await panel.getByRole("button", { name: /舊版名稱/ }).click();
  await expect(
    page.getByLabel(/每期金額|週期|下次扣款日|扣款帳戶/),
  ).toHaveCount(0);
  await page.getByLabel("定期支出名稱").fill("測試串流");
  await page.getByText("儲存變更", { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(panel.getByRole("button", { name: /測試串流/ })).toBeVisible();
  await page.reload();
  await expect(panel.getByRole("button", { name: /測試串流/ })).toBeVisible();
  await panel.getByText(/已取消或排除/).click();
  await panel.getByText("復原").click();
  await expect(panel.getByText(/扣款待確認/)).toBeVisible();
  await panel.getByRole("button", { name: /測試串流/ }).click();
  await dialog.getByText("排除這項支出").click();
  await expect(panel.getByText("全年預估 $0")).toBeVisible();
  await panel.getByText(/已取消或排除/).click();
  await panel.getByText("復原").click();
  await expect(panel.getByText("全年預估 $2,640")).toBeVisible();
  await page.route(isApiPath("/api/activity/search"), (route) =>
    route.fulfill({
      json: { items: [], bank: { transactions: [] }, nextCursor: null },
    }),
  );
  await page.getByRole("button", { name: "＋ 新增" }).click();
  await page.getByRole("button", { name: "自行輸入" }).click();
  await page.getByLabel("定期支出名稱").fill("虛構年費");
  await expect(page.getByLabel("幣別")).toHaveCount(0);
  await page.getByLabel("每期金額（$）").fill("12000");
  await page.getByLabel("週期").selectOption({ label: "每年" });
  await page.getByLabel("下次扣款日").fill("2027-03-15");
  await page.getByRole("button", { name: "新增支出", exact: true }).click();
  await expect(panel.getByText("全年預估 $14,640")).toBeVisible();
  await panel.getByText("合併為一筆").click();
  await expect(panel.getByText("全年預估 $2,640")).toBeVisible();
  await panel.getByRole("button", { name: /虛構年費.*已合併/ }).click();
  await expect(dialog.getByText(/每月.*220.*2026-07-04/)).toBeVisible();
  await expect(dialog.getByText(/扣款紀錄 · 3 期/)).toBeVisible();
  await dialog.getByText("解除合併").click();
  await expect(panel.getByText("全年預估 $14,640")).toBeVisible();
  await panel.getByText("是不同支出").click();
  const notice = page
    .getByRole("status")
    .filter({ hasText: "已標記為不同支出" });
  await notice.getByRole("button", { name: "復原" }).click();
  await expect(panel.getByText("合併為一筆")).toBeVisible();
  await expect(notice).toBeHidden();
  await panel.getByText("是不同支出").click();
  await expect(panel.getByText("可能重複的定期支出")).toHaveCount(0);
  await panel.getByRole("button", { name: /虛構年費/ }).click();
  await expect(dialog.getByText(/每年.*12,000.*2027-03-15/)).toBeVisible();
  const amount = dialog.getByLabel("每期金額（$）");
  const save = dialog.getByRole("button", { name: "儲存變更" });
  await expect(amount).toHaveValue("12000");
  await expect(save).toBeDisabled();
  const name = dialog.getByLabel("定期支出名稱");
  await expect(name).toHaveValue("虛構年費");
  await name.fill("閱讀訂閱");
  await dialog.getByLabel("週期").selectOption({ label: "每月" });
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await panel.getByRole("button", { name: /虛構年費/ }).click();
  await expect(dialog.getByLabel("週期")).toHaveValue("12");
  await amount.fill("9600");
  await save.click();
  await expect(panel.getByText("全年預估 $12,240")).toBeVisible();
  await panel.getByRole("button", { name: /虛構年費/ }).click();
  await expect(amount).toHaveValue("9600");
  await dialog.getByRole("button", { name: "刪除支出" }).click();
  await dialog.getByRole("button", { name: "確認刪除" }).click();
  await expect(panel.getByText("全年預估 $2,640")).toBeVisible();
  await page.goto("/#/overview");
  const summary = page.getByRole("button", { name: "管理定期支出" });
  const payments = page.getByRole("region", { name: "即將付款" });
  await expect(page.getByText("尚無淨資產歷史資料。")).toBeVisible();
  await expect(payments).toHaveCount(0);
  await expect(page.getByText("值得留意")).toHaveCount(0);
  await page.clock.fastForward(14 * 24 * 60 * 60 * 1000);
  await expect(summary).toBeHidden();
  await payments.getByText("測試影音").click();
  await summary.click();
  await expect(page.getByRole("button", { name: "返回總覽" })).toBeVisible();
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(summary).toBeVisible();
});

test("標籤跨頁加總、分攤與改名保留備註", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const plans = new Map<string, { tag: string; startDate: string }>();
  await page.route(isApiPath("/api/activity/tag-plans"), (route) => {
    const req = route.request();
    if (req.method() === "PUT") {
      const plan = req.postDataJSON();
      plans.set(plan.tag, plan);
    }
    if (req.method() === "DELETE")
      plans.delete(
        decodeURIComponent(new URL(req.url()).pathname.split("/").at(-1)!),
      );
    return route.fulfill({ json: [...plans.values()] });
  });
  let entry = { id: "example", title: "外部住宿", tag: "出遊", amount: 300 };
  await page.route(isApiPath("/api/activity/tag-expenses"), (route) => {
    if (route.request().method() === "PUT")
      entry = route.request().postDataJSON();
    return route.fulfill({ json: [entry] });
  });
  const rows = [-1500, 600].map((amount, i) => ({
    transactionId: String(i),
    id: String(i),
    date: i ? "2025-03-01" : "2025-02-01",
    source: "bank",
    title: i ? "分攤款" : "訂房",
    amount,
    currency: "TWD",
    note: "原文 #出遊",
    category: "旅遊",
    status: "posted",
  }));
  await page.route(isApiPath("/api/activity/search"), (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("q")).toBe("#");
    const second = params.has("cursor");
    return route.fulfill({
      json: {
        items: [rows[second ? 1 : 0]],
        nextCursor: second ? null : "next",
      },
    });
  });
  await page.route(isApiPath("/api/bank/transactions"), (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "GET")
      return route.fulfill({
        json: [rows[Number(url.searchParams.get("ids"))]],
      });
    const row = rows[Number(url.pathname.split("/").at(-2))];
    row.note = route.request().postDataJSON().note;
    return route.fulfill({ json: { note: row.note } });
  });
  await page.goto("/#/activity");
  await page.getByRole("button", { name: "分析", exact: true }).click();
  await page.getByRole("button", { name: "標籤", exact: true }).click();
  const report = page.getByRole("region", { name: "標籤統計" });
  await expect(page.getByRole("button", { name: /選擇活動月份/ })).toHaveCount(
    1,
  );
  await expect(report.getByText("分攤款")).toHaveCount(0);
  await expect(report.getByText("投資標籤")).toHaveCount(0);
  await report.getByRole("button", { name: /出遊.*1,200/ }).click();
  await expect(report).toContainText("NT$1,200");
  await expect(report).toContainText("外部住宿");
  await expect(report).toContainText("訂房");
  await expect(report).toContainText("分攤款");
  await report.getByText("管理標籤").click();
  await report.getByLabel("活動開始").fill("2025-03-10");
  await report.getByLabel("活動結束").fill("2025-03-16");
  await report.getByText("儲存日期與分攤").click();
  await expect(report.getByText("2025/03/10–16 · 7 天")).toBeVisible();
  await report.getByText("管理標籤").click();
  await report.getByLabel("新標籤名稱").fill("春季旅行");
  page.once("dialog", (dialog) => dialog.accept());
  await report.getByText("改名", { exact: true }).click();
  await expect(report.getByRole("button", { name: /春季旅行/ })).toBeVisible();
  expect(entry.tag).toBe("春季旅行");
  expect(plans.get("春季旅行")?.startDate).toBe("2025-03-10");
  expect(rows.map((r) => r.note)).toEqual(["原文 #春季旅行", "原文 #春季旅行"]);
});

test("投資分析切換月份與查看原始扣款，排除預扣且不受首頁遮罩影響", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2027-02-25T12:00:00+08:00"));
  let opening = { stock: 100000, crypto: 0, other: 0 };
  await page.route(isApiPath("/api/investment-opening"), (route) => {
    if (route.request().method() === "PUT")
      opening = route.request().postDataJSON();
    return route.fulfill({ json: opening });
  });
  const transactions = [
    ["2027-01-20", -5000, "股票款"],
    ["2027-01-22", 6500, "範例加密貨幣交易所"],
    ["2027-01-11", -17720, "申購預扣"],
    ["2026-12-15", -3000, "股票款"],
    ["2026-12-20", -9200, "定期買股"],
    ["2026-07-01", -1000, "股票款"],
    ["2026-06-30", -9000, "股票款"],
  ].map(([postedDate, amount, description], i) => ({
    note: i === 1 ? "匯回 #加密貨幣" : "",
    id: "pay" + i,
    accountId: "deposit",
    connectorId: "firstbank",
    sourceId: "record" + i,
    currency: "TWD",
    postedDate,
    amount,
    description,
    status: "posted",
    excludedFromCalculation: true,
    classification: {
      categoryId: "investment",
      label: "投資",
      source: "override",
    },
  }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => {
      const params = new URL(route.request().url()).searchParams;
      const from = params.get("from") ?? "";
      const to = params.get("to") ?? "9999-12";
      return route.fulfill({
        json: {
          transactions: transactions.filter((t) => {
            const m = String(t.postedDate).slice(0, 7);
            return m >= from && m <= to;
          }),
          accounts: [],
        },
      });
    },
  );
  await page.route(isApiPath("/api/investment-transactions"), (route) =>
    route.fulfill({
      json: [
        {
          id: "trade1",
          connectorId: "tdcc",
          name: "範例股票",
          tradeDate: "2027-01-17",
          currency: "TWD",
          transactionName: "買　　進",
          price: 1,
          quantity: 100,
          amount: null,
        },
      ],
    }),
  );
  await page.route("**/api/bank/transactions/pay1/note", (route) => {
    transactions[1].note = route.request().postDataJSON().note;
    return route.fulfill({ json: { note: transactions[1].note } });
  });
  await page.goto("/#/activity");
  await page.getByRole("button", { name: "分析", exact: true }).click();
  await page
    .getByRole("group", { name: "分析方式" })
    .getByText("投資", { exact: true })
    .click();
  const report = page.getByRole("region", { name: "每月投資" });
  await report.getByRole("button", { name: /2027-01 淨投入/ }).click();
  await expect(report.getByRole("region", { name: "累計投資" })).toHaveCount(0);
  await page.getByRole("button", { name: /選擇活動月份/ }).click();
  const startWheel = page.getByRole("spinbutton", { name: "起始月份" });
  await startWheel.hover();
  await page.mouse.wheel(0, -40);
  await expect(startWheel).toHaveAttribute("aria-valuetext", "2026 年 12 月");
  await page.getByRole("button", { name: "套用期間" }).click();
  await expect(report).toContainText("2026/12 – 2027/01");
  await page.getByRole("button", { name: /選擇活動月份/ }).click();
  await expect(startWheel).toHaveAttribute("aria-valuetext", "2026 年 12 月");
  await page.getByRole("button", { name: "全部期間", exact: true }).click();
  await expect(report).toContainText("NT$18,200");
  await expect(report).toContainText("NT$11,700");
  await report.getByRole("button", { name: /2027-01 淨投入/ }).click();
  await expect(report.getByText("NT$5,000", { exact: true })).toBeVisible();
  await expect(report).toContainText("申購預扣（另列）");
  await expect(report).toContainText("−NT$1,500");
  await expect(report).toContainText("淨回收");
  await report.getByRole("button", { name: "股票", exact: true }).click();
  await expect(report).not.toContainText("現代財富");
  await report.getByRole("button", { name: "加密貨幣", exact: true }).click();
  await expect(report).toContainText("−NT$6,500");
  await report.getByText("範例加密貨幣交易所", { exact: true }).click();
  await page.getByRole("button", { name: "記錄損益" }).click();
  await page.getByLabel(/賣出淨額/).fill("6600");
  await page.getByLabel(/對應買入成本/).fill("5900");
  await page.getByRole("button", { name: "儲存損益" }).click();
  await expect(
    page.getByRole("dialog").getByText("NT$700", { exact: true }),
  ).toBeVisible();
  expect(transactions[1].note).toContain("匯回 #加密貨幣");
  await page.getByRole("button", { name: "返回活動列表" }).click();
  await expect(report).toContainText("NT$700");
  await report.getByRole("button", { name: "全部", exact: true }).click();
  await expect(report.getByText("券商成交")).toHaveCount(0);
  await report.getByText("範例加密貨幣交易所", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/#加密貨幣/)).toHaveCount(0);
  const include = dialog.getByRole("switch", { name: "計入投資統計" });
  await expect(include).toBeChecked();
  await include.click();
  await expect(include).not.toBeChecked();
  await expect(
    report.getByText("範例加密貨幣交易所", { exact: true }),
  ).toHaveCount(0);
  expect(transactions[1].note).toContain("匯回 #加密貨幣");
  expect(transactions[1].note).toContain("成本=5900");
  await include.click();
  await expect(include).toBeChecked();
  await page.getByRole("button", { name: "返回活動列表" }).click();
  await expect(report).toContainText("NT$700");
  await expect(report).toContainText("−NT$1,500");
  await report.getByRole("button", { name: /2026-12 淨投入/ }).click();
  await expect(report).not.toContainText("NT$13,200");
  await expect(
    report.getByRole("button", { name: /定期買股.*−NT\$9,200/ }),
  ).toBeVisible();
  await expect(
    report.getByText("NT$12,200", { exact: true }).first(),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  await expect(page.getByRole("button", { name: "篩選標籤" })).toHaveCount(0);
  await nav.getByRole("button", { name: "首頁", exact: true }).click();
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await nav.getByRole("button", { name: "分析", exact: true }).click();
  await page
    .getByRole("group", { name: "分析方式" })
    .getByText("投資", { exact: true })
    .click();
  await report.getByRole("button", { name: /2026-12 淨投入/ }).click();
  await expect(report).toContainText("NT$12,200");
  await report.getByText("定期買股", { exact: true }).click();
  await expect(page.getByText("活動明細", { exact: true })).toBeVisible();
});

test("從活動明細建立定期支出，月底依週期調整且可回看原扣款", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const today = "2026-01-31";
  await page.clock.setFixedTime(new Date(today + "T12:00:00+08:00"));
  const transaction = {
    id: "first",
    accountId: "example",
    connectorId: "fixture",
    sourceId: "first",
    postedDate: today,
    amount: -300,
    currency: "TWD",
    description: "虛構月刊",
    status: "posted",
  };
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) =>
      route.fulfill({ json: { accounts: [], transactions: [transaction] } }),
  );
  let saved: Record<string, unknown> | undefined;
  const path = "/api/activity/recurring-expenses";
  await page.route("**" + path, (route) =>
    route.fulfill({
      json: {
        today,
        paused: [],
        excluded: [],
        active: saved
          ? [
              {
                ...saved,
                key: "plan",
                manual: true,
                currency: "TWD",
                anchor: today,
                next: "2026-04-30",
                history: [
                  {
                    transactionId: "first",
                    date: today,
                    amount: 300,
                    pending: false,
                  },
                ],
              },
            ]
          : [],
      },
    }),
  );
  await page.route("**" + path + "/manual", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { id: "plan" } });
  });
  await page.goto("/#/activity");
  await page.getByRole("button", { name: "查看 虛構月刊 活動詳情" }).click();
  await page.getByRole("button", { name: "設為定期支出" }).click();
  const dialog = page.getByRole("dialog", { name: "新增定期支出" });
  await expect(dialog.getByLabel(/扣款帳戶/)).toHaveCount(0);
  await expect(dialog.getByLabel("下次扣款日")).toHaveCount(0);
  await expect(dialog.getByText("預計扣款 2026-02-28")).toBeVisible();
  const name = dialog.getByLabel("定期支出名稱");
  await expect(name).toHaveValue("虛構月刊");
  await name.fill("閱讀訂閱");
  await dialog.getByLabel("週期").selectOption({ label: "每季" });
  await expect(dialog.getByText("預計扣款 2026-04-30")).toBeVisible();
  await dialog.getByRole("button", { name: "新增支出" }).click();
  await expect(page.getByText("閱讀訂閱", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "查看定期支出" }).click();
  expect(saved).toMatchObject({
    transactionId: "first",
    name: "閱讀訂閱",
    accountId: "example",
    amount: 300,
    interval: 3,
    kind: "訂閱服務",
    next: today,
  });
  await expect(page.getByText("扣款紀錄 · 1 期")).toBeVisible();
  const editor = page.getByRole("dialog");
  await expect(editor.getByLabel("下次扣款日")).toHaveCount(0);
  await editor.getByLabel("週期").selectOption({ label: "每月" });
  await expect(editor.getByText("預計扣款 2026-02-28")).toBeVisible();
  await expect(page.getByLabel(/扣款帳戶/)).toHaveCount(0);
});

test("定期支出新增可跨月選擇交易、返回重選或自行輸入", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const today = "2026-03-01";
  const path = "/api/activity/recurring-expenses";
  let saved: Record<string, unknown> | undefined;
  await page.route("**" + path, (route) =>
    route.fulfill({
      json: {
        today,
        analyzedAt: today + "T00:00:00Z",
        paused: [],
        excluded: [],
        missing: [],
        preferences: {},
        active: [
          {
            key: "existing",
            name: "已追蹤",
            kind: "訂閱服務",
            next: today,
            interval: 1,
            amount: 100,
            currency: "TWD",
            history: [
              { transactionId: "linked", amount: 100, date: "2026-02-01" },
            ],
          },
        ],
        monthly: 100,
        remaining: 100,
        count: 1,
        totals: { 訂閱服務: 100, 固定轉帳: 0, 生活帳單: 0 },
      },
    }),
  );
  await page.route("**" + path + "/manual", (route) => {
    saved = route.request().postDataJSON();
    return route.fulfill({ json: { id: "new" } });
  });
  await page.route(isApiPath("/api/activity/search"), (route) => {
    const p = new URL(route.request().url()).searchParams;
    const recent = !p.get("q") && !p.has("minAmount") && !p.has("cursor");
    const id = recent ? "linked" : "older";
    const match =
      p.get("recurringOnly") === "1" &&
      (recent ||
        p.has("cursor") ||
        p.get("q") === "月刊" ||
        (p.get("minAmount") === "1200" && p.get("maxAmount") === "1200"));
    const title = recent ? "已追蹤" : "測試月刊";
    const date = recent ? "2026-02-01" : "2026-01-31";
    return route.fulfill({
      json: {
        items: match
          ? [{ transactionId: id, source: "card", date, title }]
          : [],
        bank: {
          transactions: [
            {
              id,
              accountId: "sample",
              amount: recent ? -100 : -1200,
              currency: "TWD",
            },
          ],
        },
        nextCursor: recent ? "older" : null,
      },
    });
  });
  await page.goto("/#/activity/recurring");
  await page.getByRole("button", { name: "＋ 新增" }).click();
  const dialog = page.getByRole("dialog", { name: "新增定期支出" });
  await expect(
    dialog.getByRole("button", { name: /已設為定期支出/ }),
  ).toBeDisabled();
  const row = dialog.getByRole("button", { name: /測試月刊/ });
  const search = dialog.getByRole("searchbox");
  await search.fill("月刊");
  await row.click();
  await expect(dialog.getByLabel("定期支出名稱")).toHaveValue("測試月刊");
  await dialog.getByRole("button", { name: "返回選擇支出" }).click();
  await expect(search).toHaveValue("月刊");
  await dialog.getByRole("button", { name: "自行輸入" }).click();
  await expect(dialog.getByLabel("定期支出名稱")).toHaveValue("");
  await expect(dialog.getByLabel(/扣款帳戶/)).toHaveCount(0);
  await dialog.getByRole("button", { name: "返回選擇支出" }).click();
  await search.fill("1,200");
  await row.click();
  await dialog.getByRole("button", { name: "新增支出" }).click();
  await expect(dialog).toBeHidden();
  expect(saved).toMatchObject({
    transactionId: "older",
    accountId: "sample",
    amount: 1200,
    name: "測試月刊",
  });
});

test("收支與明細共用標籤篩選，多選不重算，取消不修改，標籤頁獨立", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-10-15T12:00:00+08:00"));
  await page.route(isApiPath("/api/notifications/config"), (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route(isApiPath("/api/classification/ai"), (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  const rows = [
    "#旅程 #專案 #交通 #住宿 #票券 #餐費 #購物 #保險 #通訊",
    "#專案",
    "",
  ].map((note, i) => ({
    id: "row" + i,
    accountId: "example",
    accountType: i === 1 ? "credit" : "savings",
    connectorId: "manual",
    sourceId: "row" + i,
    postedDate: "2026-10-12",
    description: "消費" + i,
    amount: -[100, 200, 50][i]!,
    currency: "TWD",
    note,
    status: "posted",
    classification: {
      categoryId: "food",
      label: "餐飲",
      source: "system_rule",
    },
  }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => route.fulfill({ json: { accounts: [], transactions: rows } }),
  );
  await page.route(isApiPath("/api/activity/search"), (route) =>
    route.fulfill({
      json: {
        items: rows.slice(0, 2).map((r) => ({
          ...r,
          transactionId: r.id,
          title: r.description,
          date: r.postedDate,
          category: "餐飲",
          source: "bank",
        })),
        nextCursor: null,
      },
    }),
  );
  await page.goto("/#/activity");
  await page.getByRole("button", { name: "分析", exact: true }).click();
  const open = page.getByRole("button", { name: "篩選標籤", exact: true });
  const sheet = page.getByRole("dialog", { name: "篩選標籤" });
  const total = page.getByRole("button", { name: "查看支出明細" });
  await expect(total).toContainText("$350");
  await open.click();
  const findTag = sheet.getByRole("searchbox", { name: "搜尋標籤" });
  for (const name of ["#旅程", "#專案"]) {
    await findTag.fill(name);
    await expect(sheet.getByRole("button", { name: "#交通" })).toHaveCount(0);
    await sheet.getByRole("button", { name, exact: true }).click();
  }
  await expect(sheet.getByRole("button", { name: /套用（2）/ })).toBeVisible();
  await sheet.getByRole("button", { name: /套用/ }).click();
  await expect(total).toContainText("$300");
  await open.click();
  await sheet.getByText("排除所選").click();
  await sheet.getByText("清空").click();
  await sheet.getByLabel("關閉標籤篩選").click();
  await expect(total).toContainText("$300");
  await open.click();
  await sheet.getByText("排除所選").click();
  await sheet.getByRole("button", { name: /套用/ }).click();
  await expect(total).toContainText("$50");
  await page
    .getByRole("group", { name: "分析方式" })
    .getByText("標籤", { exact: true })
    .click();
  await expect(open).toHaveCount(0);
  await expect(page.getByRole("region", { name: "標籤統計" })).toContainText(
    "$300",
  );
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByText("明細", { exact: true })
    .click();
  const reportFilter = page.getByRole("button", { name: "篩選明細" });
  await expect(reportFilter).toBeVisible();
  await expect(
    page.getByRole("button", { name: /餐飲 100.0% NT\$50/ }),
  ).toBeVisible();
  await page.getByLabel("移除篩選 #專案").click();
  await expect(
    page.getByRole("button", { name: /餐飲 100.0% NT\$250/ }),
  ).toBeVisible();
  await reportFilter.click();
  const reportSheet = page.getByRole("dialog", { name: "篩選明細" });
  await reportSheet.getByRole("tab", { name: "信用卡" }).click();
  await reportSheet.getByRole("button", { name: "套用" }).click();
  const applied = page.getByRole("group", { name: "已套用條件" });
  const grouping = page.getByRole("group", { name: "收支表顯示方式" });
  await expect(applied).toContainText("信用卡");
  await expect(applied).toBeInViewport();
  const tabsBox = await grouping.boundingBox();
  expect((await applied.boundingBox())!.y).toBeGreaterThanOrEqual(
    tabsBox!.y + tabsBox!.height - 1,
  );
  const cardCategory = page.getByRole("button", {
    name: /餐飲 100.0% NT\$200/,
  });
  const list = page.getByRole("region", { name: "活動列表" });
  const checkCardFilter = async () => {
    await expect(applied).toContainText("信用卡");
    await expect(applied).toContainText("排除");
    await expect(applied).toContainText("#旅程");
    await expect(list.getByText("消費1", { exact: true })).toBeVisible();
    await expect(list.getByText("消費2", { exact: true })).toHaveCount(0);
  };
  await grouping.getByText("明細", { exact: true }).click();
  await checkCardFilter();
  const transaction = list.getByRole("button", { name: "查看 消費1 活動詳情" });
  await transaction.click();
  await page.getByRole("button", { name: "返回活動列表" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await checkCardFilter();
  await grouping.getByText("分類", { exact: true }).click();
  await cardCategory.click();
  const categoryDialog = page.getByRole("dialog", { name: "餐飲" });
  await expect(
    categoryDialog.getByText("消費1", { exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(categoryDialog).toHaveCount(0);
  await cardCategory.click();
  await expect(categoryDialog).toBeVisible();
  await page.reload();
  await categoryDialog.getByRole("button", { name: "在列表中篩選" }).click();
  await expect(categoryDialog).toHaveCount(0);
  await checkCardFilter();
  await expect(applied).toContainText("餐飲");
  await transaction.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("dialog")).toContainText("消費1");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await checkCardFilter();
  await expect(applied).toContainText("餐飲");
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByRole("button", { name: "我的", exact: true })
    .click();
  await expect(grouping).toHaveCount(0);
  await page.goBack();
  await checkCardFilter();
  await expect(applied).toContainText("餐飲");
  await grouping.getByText("分類", { exact: true }).click();
  await expect(cardCategory).toBeVisible();
  await expect(applied).not.toContainText("餐飲");
  await grouping.getByText("明細", { exact: true }).click();
  await checkCardFilter();
  await expect(applied).toContainText("餐飲");
  await grouping.getByText("分類", { exact: true }).click();
  await expect(applied).toContainText("信用卡");
  await applied.getByLabel("清除交易來源").click();
  await expect(applied).toContainText("排除");
  await expect(applied).not.toContainText("信用卡");
  await expect(
    page.getByRole("button", { name: /餐飲 100.0% NT\$250/ }),
  ).toBeVisible();
  await applied.getByLabel("移除篩選 #旅程").click();
  await expect(applied).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /餐飲 100.0% NT\$350/ }),
  ).toBeVisible();
  await expect(applied).toHaveCount(0);
});

test("分類內容短時不捲動，長明細可捲離日期並保留切換列", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-10-15T12:00:00+08:00"));
  const transactions = Array.from({ length: 24 }, (_, i) => ({
    id: String(i),
    accountId: "example",
    connectorId: "manual",
    sourceId: String(i),
    postedDate: i % 2 ? "2026-10-12" : "2026-10-11",
    description: "消費" + i,
    amount: -100,
    currency: "TWD",
    status: "posted",
    classification: {
      categoryId: "food",
      label: "餐飲",
      source: "system_rule",
    },
  }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) => route.fulfill({ json: { accounts: [], transactions } }),
  );
  await page.goto("/#/activity");
  const tabs = page.getByRole("group", { name: "收支表顯示方式" });
  const date = page.getByRole("button", { name: /選擇活動月份/ });
  await tabs.getByText("分類", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: /餐飲 100.0% NT\$2,400/ }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      ),
    )
    .toBeLessThanOrEqual(1);
  await tabs.getByText("明細", { exact: true }).click();
  await expect(page.getByText("清除篩選")).toHaveCount(0);
  await expect(page.getByRole("tablist", { name: "活動來源" })).toHaveCount(0);
  const openFilters = page.getByRole("button", { name: "篩選明細" });
  const filters = page.getByRole("dialog", { name: "篩選明細" });
  await openFilters.click();
  await filters.getByRole("tab", { name: "信用卡" }).click();
  await filters.getByLabel("關閉明細篩選").click();
  await expect(filters).toHaveCount(0);
  await openFilters.click();
  await expect(filters.getByRole("tab", { name: "全部" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await filters.getByRole("tab", { name: "信用卡" }).click();
  await filters.getByRole("button", { name: "套用" }).click();
  await expect(
    page.getByRole("button", { name: /查看 消費\d+ 活動詳情/ }),
  ).toHaveCount(0);
  await openFilters.click();
  await filters.getByText("清空").click();
  await filters.getByRole("button", { name: "套用" }).click();
  await page
    .getByRole("region", { name: "活動列表" })
    .getByRole("button", { name: /查看 消費\d+ 活動詳情/ })
    .last()
    .scrollIntoViewIfNeeded();
  await expect(date).not.toBeInViewport();
  await expect(tabs).toBeInViewport();
  const ledger = page.getByRole("region", { name: "活動列表" });
  await expect(
    ledger.getByText("2026 年 10 月", { exact: true }),
  ).toBeInViewport();
  await expect(
    ledger
      .locator('time[datetime="2026-10-12"]')
      .getByText("12", { exact: true }),
  ).toHaveCount(12);
  await expect(
    ledger
      .locator('time[datetime="2026-10-11"]')
      .getByText("11", { exact: true }),
  ).toHaveCount(12);
  await expect(ledger.getByText("12 筆", { exact: true })).toHaveCount(0);
  await expect(
    ledger.getByRole("button", { name: /查看 消費\d+ 活動詳情/ }).first(),
  ).toContainText(/12\s*週一/);
  expect(
    await ledger.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  const top = await page.evaluate(() => window.scrollY);
  const toggle = page.getByRole("button", { name: "切換搜尋列" });
  await toggle.click();
  await expect(page.getByLabel("搜尋所有活動")).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
  await tabs.getByText("分類", { exact: true }).click();
  await expect(date).toBeInViewport();
});

test("首頁淨資產排除解除連結銀行的存款與負債，重新連結計回，保留交易及上月基準", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-12-17T12:00:00+08:00"));
  let linked = false;
  await page.route(isApiPath("/api/sync-jobs"), (route) =>
    route.fulfill({
      json: [
        {
          scope: "all",
          connectorId: "taishin",
          configured: linked,
          enabled: false,
        },
        {
          scope: "all",
          connectorId: "sinopac",
          configured: true,
          enabled: false,
        },
      ],
    }),
  );
  await page.route(isApiPath("/api/sync-reports/latest"), (route) =>
    route.fulfill({
      json: { previousMonthNetWorth: { date: "2026-11-30", amount: 50000 } },
    }),
  );
  const accounts = [
    {
      id: "kept",
      connectorId: "sinopac",
      accountType: "savings",
      balance: 23000,
    },
    {
      id: "card",
      connectorId: "sinopac",
      accountType: "credit",
      balance: -3000,
    },
    {
      id: "old",
      connectorId: "taishin",
      accountType: "savings",
      balance: 65000,
    },
    {
      id: "credit",
      connectorId: "taishin",
      accountType: "credit",
      balance: -4000,
    },
    {
      id: "loan",
      connectorId: "taishin",
      accountType: "loan",
      balance: -10000,
    },
  ].map((a) => ({
    ...a,
    currency: "TWD",
    sourceId: a.id,
    accountName: a.id,
    institutionName: a.connectorId,
  }));
  await page.route(
    (url) => url.pathname === "/api/bank",
    (route) =>
      route.fulfill({
        json: {
          accounts,
          transactions: [
            {
              id: "t",
              connectorId: "taishin",
              accountId: "old",
              sourceId: "t",
              postedDate: "2026-12-02",
              amount: -456,
              currency: "TWD",
              description: "原有消費",
              status: "posted",
            },
          ],
        },
      }),
  );
  await page.goto("/#/overview");
  const summary = page.getByRole("region", { name: "淨資產", exact: true });
  const spending = page
    .getByRole("region", { name: "本月收支" })
    .getByRole("button", { name: /支出/ });
  await expect(summary).toContainText("NT$20,000");
  await expect(summary).toContainText("NT$30,000");
  await expect(spending).toContainText("NT$456");
  await spending.click();
  await expect(page.getByText("原有消費", { exact: true })).toBeVisible();
  linked = true;
  await page.goBack();
  await page.reload();
  await expect(summary).toContainText("NT$71,000");
  await expect(summary).toContainText("NT$21,000");
  await expect(spending).toContainText("NT$456");
});

test("明細新增現金交易，保留備註與重試識別碼", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const writes: Record<string, unknown>[] = [];
  await page.route(isApiPath("/api/manual-transactions"), (route) => {
    writes.push(route.request().postDataJSON().transactions[0]);
    return writes.length === 1
      ? route.fulfill({ status: 400, json: { error: "INVALID_REQUEST" } })
      : route.fulfill({ json: { transactions: [], balance: -123 } });
  });
  await page.goto("/#/activity");
  await page.getByRole("button", { name: "手動新增明細" }).click();
  const dialog = page.getByRole("dialog", { name: "手動記帳" });
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const date = dialog.getByLabel("日期", { exact: true });
    await date.fill("2026-01-09");
    await expect(dialog.getByText("2026/01/09")).toBeVisible();
    const bounds = await date.boundingBox();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width - 16);
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
  await dialog.getByLabel("金額").fill("123");
  await dialog.getByLabel("項目").fill("現金午餐");
  await dialog.getByLabel("備註").fill("#旅遊");
  const save = dialog.getByRole("button", { name: "儲存明細" });
  await save.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await save.click();
  await expect(dialog).toBeHidden();
  expect(writes).toHaveLength(2);
  expect(writes[0]).toMatchObject({
    type: "expense",
    amount: 123,
    description: "現金午餐",
    note: "#旅遊",
    externalId: expect.any(String),
  });
  expect(writes[1]).toEqual(writes[0]);
});
test("未連結來源可預覽保留資料並須另行確認才刪除", async ({ page }) => {
  await page.route(isApiPath("/api/notifications/config"), (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route(isApiPath("/api/classification/ai"), (route) =>
    route.fulfill({ json: { enabled: false } }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(isApiPath("/api/runtime"), (route) =>
    route.fulfill({ json: { demoMode: false } }),
  );
  await page.route(isApiPath("/api/sync-jobs"), (route) =>
    route.fulfill({
      json: [{ connectorId: "taishin", scope: "all", configured: false }],
    }),
  );
  await page.route(isApiPath("/api/connectors/taishin/data-summary"), (route) =>
    route.fulfill({
      json: {
        connectorId: "taishin",
        data: {
          accounts: 1,
          transactions: 2,
          balanceSnapshots: 1,
          creditCardBills: 0,
          invoices: 0,
          investmentPositions: 0,
          investmentTransactions: 0,
        },
        userEdits: {
          categoryOverrides: 0,
          transactionPreferences: 0,
          invoiceLinks: 0,
          paymentAccounts: 0,
        },
      },
    }),
  );
  let deleted = "";
  await page.route(isApiPath("/api/connectors/taishin/settings"), (route) => {
    if (route.request().method() === "DELETE")
      deleted = new URL(route.request().url()).search;
    return route.fulfill({ json: { dataDeleted: true } });
  });
  await page.goto("/#/data-sources");
  await page.getByText("管理解除連結後的資料").click();
  await page.getByLabel("選擇未連結的資料來源").selectOption("taishin");
  await page.getByText("檢視及刪除保留資料").click();
  const confirm = page.getByRole("button", { name: "永久刪除保留資料" });
  await expect(confirm).toBeDisabled();
  expect(deleted).toBe("");
  await page.getByText("我了解這些資料刪除後無法復原").click();
  await confirm.click();
  await expect.poll(() => deleted).toBe("?deleteData=true&onlyIfUnlinked=true");
});

test("分割支出防止超額，重開分項後可還原整筆", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let splitJson: string | null = null;
  const transaction = {
    id: "shop",
    sourceId: "shop",
    accountId: "example",
    connectorId: "firstbank",
    institutionName: "範例銀行",
    amount: -580,
    currency: "TWD",
    description: "午後市集",
    postedDate: new Date().toISOString().slice(0, 7) + "-01",
    status: "posted",
    classification: {
      categoryId: "other",
      label: "未分類",
      source: "fallback",
    },
  };
  await page.route(
    (url) => url.pathname === "/api/bank",
    (r) =>
      r.fulfill({
        json: { accounts: [], transactions: [{ ...transaction, splitJson }] },
      }),
  );
  await page.route(isApiPath("/api/bank/transactions/shop/split"), (r) => {
    const data = r.request().postDataJSON();
    expect(data.previous).toBe(splitJson);
    splitJson = data.parts ? JSON.stringify(data.parts) : null;
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto("/#/activity");
  const open = (title: string) =>
    page.getByRole("button", { name: "查看 " + title + " 活動詳情" });
  await open("午後市集").click();
  await page.getByRole("button", { name: /帳務分割/ }).click();
  await page.getByLabel("分割金額 1").fill("580");
  await expect(page.getByRole("button", { name: "儲存分割" })).toBeDisabled();
  await page.getByLabel("分割金額 1").fill("180");
  await page.getByLabel("名稱 1", { exact: true }).fill("午餐");
  await page.getByLabel("分類 1", { exact: true }).selectOption("food");
  await expect(page.getByText("$400", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "儲存分割" }).click();
  await open("午餐").click();
  await page.getByRole("button", { name: /帳務分割/ }).click();
  await page.getByRole("button", { name: "還原整筆" }).click();
  await page.getByRole("button", { name: "確認還原" }).click();
  await expect(open("午餐")).toHaveCount(0);
  await expect(open("午後市集")).toBeVisible();
});
