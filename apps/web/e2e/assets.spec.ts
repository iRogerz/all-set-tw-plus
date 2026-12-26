import { expect, test } from "@playwright/test";

const bankData = {
  accounts: [
    {
      id: "taishin-deposit",
      connectorId: "taishin",
      sourceId: "deposit-812",
      institutionName: "台新銀行",
      bankCode: "812",
      accountName: "薪轉戶",
      accountType: "savings",
      balance: 742_880,
      currency: "TWD",
      asOfAt: "2026-08-08T14:30:00+08:00",
    },
    {
      id: "taishin-card",
      connectorId: "taishin",
      sourceId: "card-812",
      institutionName: "台新銀行",
      bankCode: "812",
      accountName: "台新信用卡",
      accountType: "credit",
      balance: -10_060,
      currency: "TWD",
      paymentDueDate: "2026-08-20",
    },
    {
      id: "obank-usd",
      connectorId: "obank",
      sourceId: "deposit-048",
      institutionName: "王道銀行",
      bankCode: "048",
      accountName: "美元活存",
      accountType: "savings",
      balance: 1_000,
      currency: "USD",
      asOfAt: "2026-08-08T12:00:00+08:00",
    },
    {
      id: "sinopac-jpy",
      connectorId: "sinopac",
      sourceId: "card-jpy",
      institutionName: "永豐銀行",
      bankCode: "807",
      accountName: "永豐信用卡（JPY）",
      accountType: "credit",
      balance: -10_000,
      currency: "JPY",
      paymentDueDate: "2026-10-08",
    },
    {
      id: "unknown-card",
      connectorId: "sinopac",
      sourceId: "card-unknown",
      institutionName: "永豐銀行",
      bankCode: "807",
      accountName: "餘額未知的信用卡",
      accountType: "credit",
      balance: null,
      currency: "TWD",
    },
  ],
  transactions: [],
};

test.beforeEach(async ({ page }) => {
  const manualAssets = [
    {
      id: "home",
      name: "自住房屋",
      category: "real_estate",
      note: null,
      currency: "TWD",
      createdAt: "2026-01-01",
      value: 1_600_000,
      date: "2026-08-03",
    },
  ];
  const manualAssetHistory = new Map([
    ["home", [{ date: "2026-08-03", value: 1_600_000 }]],
  ]);
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (!path.startsWith("/api/")) {
      await route.continue();
      return;
    }
    let body: unknown;
    if (path === "/api/runtime") body = { demoMode: true };
    else if (path === "/api/sync-jobs") body = [];
    else if (path === "/api/sync-reports/latest") body = null;
    else if (path === "/api/bank") body = bankData;
    else if (
      [
        "/api/invoices",
        "/api/activity/invoice-mappings",
        "/api/activity/invoice-matching-rules",
        "/api/history/net-worth/chart",
      ].includes(path)
    )
      body = [];
    else if (path === "/api/bank/accounts") body = bankData.accounts;
    else if (path === "/api/bank/bills")
      body = [
        {
          id: "sinopac-bill-jpy",
          connectorId: "sinopac",
          accountId: "sinopac-jpy",
          sourceId: "sinopac-bill-jpy",
          billingPeriod: "2026-09",
          statementAmount: 10_000,
          paidAmount: 0,
          isPaid: 0,
          paymentDueDate: "2026-10-08",
          currency: "JPY",
        },
        {
          id: "bill-1",
          connectorId: "taishin",
          accountId: "taishin-card",
          sourceId: "bill-1",
          billingPeriod: "2026-08",
          statementAmount: 10_060,
          paidAmount: 3_060,
          isPaid: 0,
          paymentDueDate: "2026-08-20",
          currency: "TWD",
        },
        {
          id: "bill-2",
          connectorId: "taishin",
          accountId: "taishin-card",
          sourceId: "bill-2",
          billingPeriod: "2026-07",
          statementAmount: 8_000,
          isPaid: null,
          paymentDueDate: "2026-07-20",
          currency: "TWD",
        },
      ];
    else if (path === "/api/investments")
      body = [
        {
          id: "0050",
          connectorId: "tdcc",
          sourceId: "0050",
          assetType: "etf",
          symbol: "0050",
          name: "元大台灣50",
          quantity: 1_000,
          marketValue: 925_000,
          currency: "TWD",
          asOfDate: "2026-08-08",
        },
        {
          id: "00878",
          connectorId: "tdcc",
          sourceId: "00878",
          assetType: "etf",
          symbol: "00878",
          name: "國泰永續高股息",
          quantity: 10_000,
          marketValue: 268_800,
          currency: "TWD",
          asOfDate: "2026-08-08",
        },
        {
          id: "binance-btc",
          connectorId: "binance",
          sourceId: "BTC",
          assetType: "crypto",
          symbol: "BTC",
          name: "Bitcoin",
          quantity: 0.05,
          marketValue: 3_000,
          currency: "USD",
          asOfDate: "2026-08-08",
        },
        {
          id: "max-twd",
          connectorId: "max",
          sourceId: "TWD",
          assetType: "crypto",
          symbol: "TWD",
          name: "新台幣",
          quantity: 20_000,
          marketValue: 20_000,
          currency: "TWD",
          asOfDate: "2026-08-08",
        },
      ];
    else if (path === "/api/investment-transactions")
      body = [
        {
          id: "trade-1",
          connectorId: "tdcc",
          accountId: "tdcc",
          sourceId: "trade-1",
          name: "元大台灣50",
          assetType: "etf",
          transactionName: "買進",
          tradeDate: "2026-08-01",
          quantity: 100,
          currency: "TWD",
        },
        {
          id: "trade-2",
          connectorId: "sinotrade",
          accountId: "sinotrade:TW:9999:0000001",
          sourceId: "trade-2",
          name: "虛構 ETF",
          assetType: "etf",
          transactionCode: "S",
          transactionName: "賣出",
          tradeDate: "2026-07-15",
          quantity: 5,
          price: 120,
          amount: 597,
          realizedPnl: 97,
          currency: "TWD",
        },
        {
          id: "trade-3",
          connectorId: "sinotrade",
          accountId: "sinotrade:TW:9999:0000001",
          sourceId: "trade-3",
          name: "虛構成長 ETF",
          assetType: "etf",
          transactionCode: "S",
          transactionName: "賣出",
          tradeDate: "2026-07-01",
          quantity: 2000,
          price: 15.11,
          amount: 30_000,
          realizedPnl: null,
          currency: "TWD",
        },
      ];
    else if (path === "/api/manual-assets" && method === "GET")
      body = manualAssets;
    else if (path === "/api/manual-assets" && method === "POST") {
      const input = route.request().postDataJSON();
      const id = `manual-${manualAssets.length + 1}`;
      manualAssets.push({
        id,
        name: input.name,
        category: input.category,
        note: input.note || null,
        currency: input.currency,
        createdAt: "2026-08-09",
        value: input.value,
        date: input.date,
      });
      manualAssetHistory.set(id, [{ date: input.date, value: input.value }]);
      body = { id };
    } else if (
      path.match(/^\/api\/manual-assets\/[^/]+\/history$/) &&
      method === "GET"
    ) {
      const assetId = path.split("/")[3]!;
      body = manualAssetHistory.get(assetId) ?? [];
    } else if (
      path.match(/^\/api\/manual-assets\/[^/]+\/history$/) &&
      method === "POST"
    ) {
      const assetId = path.split("/")[3]!;
      const input = route.request().postDataJSON();
      // 後端以日期 upsert，同一天只留一筆。
      manualAssetHistory.set(assetId, [
        ...manualAssetHistory
          .get(assetId)!
          .filter((entry) => entry.date !== input.date),
        input,
      ]);
      Object.assign(
        manualAssets.find((asset) => asset.id === assetId)!,
        input,
      );
      body = { success: true };
    } else if (path === "/api/exchange-rates")
      body = [
        { currency: "USD", rateTwd: 32, updatedAt: "2026-08-08" },
        { currency: "JPY", rateTwd: 0.2, updatedAt: "2026-08-08" },
      ];
    else if (path === "/api/activity/recurring-expenses")
      body = { active: [], paused: [], excluded: [], missing: [] };
    else throw new Error(`Unexpected assets E2E request: ${path}`);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
});

test("資產清冊區分待繳與未知金額，並可新增手動資產", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/bank/accounts*", async (route) => {
    await ready;
    await route.fallback();
  });
  await page.goto("/#/assets");
  const loading = page
    .getByRole("status")
    .filter({ hasText: "載入資產清冊中" });
  try {
    await expect(loading).toHaveCount(1);
  } finally {
    release();
  }
  await expect(loading).toHaveCount(0);

  await expect(
    page.getByRole("heading", { name: "資產清冊", exact: true }),
  ).toBeVisible();

  await expect(page.getByRole("region", { name: "淨資產" })).toContainText(
    "信用卡負債資料不完整",
  );
  const ledger = page
    .locator('section[aria-label="資產清冊"]')
    .filter({ visible: true });
  // 扣款帳戶選單的選項也會列出帳戶名稱，只檢查帳戶列表本身。
  await expect(
    ledger.getByRole("paragraph").filter({ hasText: /^薪轉戶$/ }),
  ).toBeVisible();
  await ledger.getByRole("button", { name: /^永豐銀行/ }).click();
  const jpyCard = ledger
    .getByText("永豐信用卡（JPY）", { exact: true })
    .filter({ visible: true })
    .locator("../..");
  await expect(jpyCard).toContainText("−JP¥10,000");
  await expect(jpyCard).toContainText("本期待繳 JP¥10,000");
  await expect(jpyCard).toContainText("未繳款");
  await expect(
    ledger.getByText("餘額未知的信用卡", { exact: true }).locator("../.."),
  ).toContainText("剩餘應繳金額未取得");
  await ledger.getByRole("button", { name: /^台新銀行/ }).click();
  await expect(
    ledger.getByText("本期待繳 NT$7,000", { exact: false }),
  ).toContainText("部分繳款 · 已繳 NT$3,060 · 期限 2026/8/20");
  await ledger
    .locator("summary")
    .filter({ hasText: "查看信用卡帳單" })
    .first()
    .click();
  await expect(
    ledger.getByText("2026-08 · 期限 2026/8/20 · 部分繳款 · 已繳 NT$3,060"),
  ).toBeVisible();
  await expect(
    ledger.getByText("2026-07 · 期限 2026/7/20 · 狀態未知"),
  ).toBeVisible();
  await ledger.getByRole("button", { name: /^投資/ }).click();
  await expect(
    page.getByRole("heading", { name: "投資組合", exact: true }),
  ).toBeVisible();
  await expect(ledger.getByText(/0050 元大台灣50/)).toBeVisible();
  await expect(ledger.getByRole("tab", { name: "交易紀錄" })).toHaveCount(0);
  // 加密貨幣是獨立大類，依交易所分區且不需展開；投資面板不含加密貨幣。
  await ledger.getByRole("button", { name: /^加密貨幣/ }).click();
  await expect(
    page.getByRole("heading", { name: "交易所持倉", exact: true }),
  ).toBeVisible();
  await expect(ledger.getByRole("region", { name: "Binance" })).toContainText(
    "BTC",
  );
  await expect(
    ledger.getByRole("region", { name: "MAX 交易所" }),
  ).toContainText("NT$20,000");

  await ledger.getByRole("button", { name: /^其他資產/ }).click();
  await expect(ledger.getByRole("button", { name: /^自住房屋/ })).toBeVisible();
  await ledger.getByRole("button", { name: /^自住房屋/ }).click();
  await expect(
    ledger.getByRole("heading", { name: "估值歷史", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/assets$/);

  await page.getByRole("button", { name: /新增帳戶資料來源/ }).click();
  await page.getByRole("button", { name: "新增資產", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "新增資產" });
  await expect(editor).toBeVisible();
  await editor.getByLabel("名稱").fill("緊急預備金");
  await editor.getByLabel("目前估值").fill("300000");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(ledger.getByText("緊急預備金", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#\/assets$/);

  // 到期回收：估值記為 0 後收進「已結清」，資產與歷史都保留，不必刪除。
  const reserve = ledger.getByRole("button", { name: /^緊急預備金/ });
  await reserve.click();
  const valuation = ledger.getByLabel("估值（TWD）");
  const update = ledger.getByRole("button", { name: "更新估值", exact: true });
  const draft = ledger
    .locator("[data-block-auto-reload]")
    .filter({ has: page.getByLabel("估值（TWD）") });
  await valuation.fill("100");
  await expect(draft).toBeVisible();
  await valuation.clear();
  await expect(draft).toHaveCount(0);
  await expect(update).toBeDisabled();
  await valuation.fill("0");
  await expect(draft).toBeVisible();
  await update.click();
  const settled = ledger.getByRole("button", { name: "已結清（1）" });
  await expect(settled).toBeVisible();
  await expect(reserve).toBeHidden();
  await settled.click();
  await expect(reserve).toBeVisible();
});

test("配置以總資產為分母，桌面選取清冊、手機從帳戶直接定位分類", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/overview");
  const summary = page.getByRole("region", { name: "淨資產", exact: true });
  const crypto = summary.getByRole("button", { name: /加密貨幣/ });
  await expect(crypto).toContainText("3.1%");
  await crypto.click();
  const ledger = page.getByRole("region", { name: "資產清冊", exact: true });
  await expect(
    ledger.getByRole("button", { name: /^加密貨幣/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await summary.getByRole("button", { name: /其他資產/ }).click();
  await expect(
    ledger.getByRole("button", { name: /^其他資產/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(summary).toBeVisible();
  await expect(page.getByRole("button", { name: "資產配置" })).toHaveCount(0);
  await expect(crypto).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "主要導覽" })
    .getByRole("button", { name: "帳戶", exact: true })
    .click();
  const allocation = page.getByRole("region", {
    name: "資產配置",
    exact: true,
  });
  await expect(allocation).toBeInViewport();
  await expect(summary).toHaveCount(0);
  await expect(allocation).not.toContainText("總負債");
  await expect(
    allocation.getByRole("button", { name: /加密貨幣/ }),
  ).toContainText("3.1%");
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  await expect(page.getByRole("button", { name: "隱藏金額" })).toHaveCount(0);
  await nav.getByRole("button", { name: "首頁", exact: true }).click();
  await page.getByRole("button", { name: "隱藏金額" }).click();
  await nav.getByRole("button", { name: "帳戶", exact: true }).click();
  await expect(allocation).toBeVisible();
  await expect(page.getByRole("button", { name: "顯示金額" })).toHaveCount(0);
  await expect(
    allocation.getByRole("button", { name: /加密貨幣/ }),
  ).toContainText("3.1%");
  const bank = ledger.getByRole("button", { name: /^台新銀行/ });
  await bank.click();
  await expect(
    ledger.getByText("薪轉戶", { exact: true }).first(),
  ).toBeVisible();
  await bank.click();
  await expect(bank).toHaveAttribute("aria-expanded", "false");
  await expect(ledger.getByText("薪轉戶", { exact: true })).toHaveCount(0);
  await allocation.getByRole("button", { name: /投資/ }).click();
  const title = ledger.getByRole("heading", { name: "投資", exact: true });
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  const tdcc = ledger.getByRole("button", { name: /集保 e 存摺/ });
  const max = ledger.getByRole("button", { name: /MAX 交易所/ });
  const binance = ledger.getByRole("button", { name: /Binance/ });
  for (const source of [tdcc, max, binance]) {
    await expect(source).toHaveAttribute("aria-expanded", "false");
  }
  await expect(
    ledger.getByRole("region", { name: "投資", exact: true }),
  ).toContainText("NT$1,193,800");
  await expect(tdcc).not.toContainText("NT$");
  await expect(max).toContainText("NT$");
  await expect(binance).toContainText("NT$");
  await tdcc.click();
  await expect(ledger.getByText(/0050 元大台灣50/)).toBeVisible();
  await expect(ledger.getByRole("tab", { name: "交易紀錄" })).toHaveCount(0);
  await expect(ledger.getByRole("button", { name: /永豐金證券/ })).toHaveCount(
    0,
  );
  await tdcc.click();
  await expect(ledger.getByText(/0050 元大台灣50/)).toHaveCount(0);
  await max.click();
  await expect(ledger.getByText("TWD", { exact: true })).toBeVisible();
  await expect(ledger.getByText("BTC", { exact: true })).toHaveCount(0);
  await binance.click();
  await max.click();
  await expect(ledger.getByText("TWD", { exact: true })).toHaveCount(0);
  await expect(ledger.getByText("BTC", { exact: true })).toBeVisible();
});

test("帳戶隱藏已解除連結的銀行，保留停用排程者及重新連結的舊帳戶", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let linked = false;
  await page.route("**/api/sync-jobs", (route) =>
    route.fulfill({
      json: [
        {
          connectorId: "taishin",
          configured: linked,
          enabled: false,
          scope: "all",
        },
        {
          connectorId: "sinopac",
          configured: true,
          enabled: false,
          scope: "all",
        },
      ],
    }),
  );
  await page.goto("/#/assets");
  const bank = page.getByRole("button", { name: /^台新銀行/ });
  await expect(page.getByRole("button", { name: /^永豐銀行/ })).toBeVisible();
  await expect(bank).toHaveCount(0);
  linked = true;
  await page.reload();
  await expect(bank).toBeVisible();
  await bank.click();
  await expect(
    page.getByText("薪轉戶", { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
});

test("現金錢包獨立顯示並可校正餘額、個別啟用提款規則", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let balance = 620;
  let selected: string[] = [];
  await page.route("**/api/bank/accounts*", (route) =>
    route.fulfill({
      json: [
        ...bankData.accounts,
        {
          id: "manual:cash",
          connectorId: "manual",
          accountType: "stored_value",
          accountName: "現金",
          institutionName: "手動記錄",
          balance,
          currency: "TWD",
        },
      ],
    }),
  );
  await page.route("**/api/cash-rules", (route) => {
    if (route.request().method() === "PUT") {
      const req = route.request().postDataJSON();
      selected = req.enabled ? [req.accountId] : [];
    }
    return route.fulfill({ json: { accountIds: selected } });
  });
  await page.route("**/api/manual-transactions", (route) => {
    balance = route.request().postDataJSON().balance;
    return route.fulfill({ json: { transactions: [], balance } });
  });
  await page.goto("/#/assets");
  await page.getByRole("button", { name: "新增帳戶資料來源" }).click();
  await page.getByRole("button", { name: "返回", exact: true }).click();
  await expect(page).toHaveURL(/#\/assets$/);
  const wallet = page.getByRole("region", { name: "現金錢包" });
  await expect(page.getByRole("button", { name: /手動記錄/ })).toHaveCount(0);
  await wallet.getByRole("button", { name: /現金錢包.*620/ }).click();
  const toggle = wallet.getByRole("switch", { name: /台新銀行/ });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  expect(selected).toEqual(["taishin-deposit"]);
  await wallet.getByLabel("實際現金餘額").fill("1250");
  await wallet.getByRole("button", { name: "校正餘額" }).click();
  await expect(
    wallet.getByRole("button", { name: /現金錢包.*1,250/ }),
  ).toBeVisible();
  await page.reload();
  await wallet.getByRole("button", { name: /現金錢包/ }).click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});

test("空帳戶仍可設定現金和新增資產，零庫存不顯示分類", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["bank/accounts", "manual-assets", "investments"]) {
    await page.route("**/api/" + path + "*", (route) =>
      route.fulfill({
        json:
          path === "investments"
            ? [
                {
                  sourceId: "empty:spot",
                  connectorId: "binance",
                  assetType: "crypto",
                  marketValue: 0,
                  currency: "TWD",
                },
              ]
            : [],
      }),
    );
  }
  await page.goto("/#/assets");
  await expect(page.getByRole("region", { name: "現金錢包" })).toBeVisible();
  await expect(page.getByRole("region", { name: "資產配置" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "資產清冊" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "新增資產", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /新增帳戶資料來源/ }).click();
  const search = page.getByRole("searchbox");
  await search.fill("台新");
  const add = page.getByRole("button", { name: "新增資產", exact: true });
  const editor = page.getByRole("dialog", { name: "新增資產", exact: true });
  await add.click();
  await editor.getByRole("button", { name: "取消" }).click();
  await expect(search).toHaveValue("台新");
  await add.click();
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("台新");
  await add.click();
  const date = page.getByLabel("估值日期");
  await date.fill("2026-01-01");
  await expect(page.getByText("2026/01/01", { exact: true })).toBeVisible();
  expect(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.route("**/api/manual-assets", (route) =>
    route.fulfill({ status: 500, json: { error: "failed" } }),
  );
  await editor.getByLabel("名稱").fill("測試");
  await editor.getByLabel("目前估值").fill("100");
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect(editor.getByRole("alert")).toBeVisible();
  await expect(editor.getByLabel("名稱")).toHaveValue("測試");
  await editor.getByRole("button", { name: "取消" }).click();
  await expect(search).toHaveValue("台新");
});
