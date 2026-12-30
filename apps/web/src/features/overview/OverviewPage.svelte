<script lang="ts">
  import FinanceSkeleton from "@/shared/ui/FinanceSkeleton.svelte";
  import { ChevronDown, ChevronRight, Repeat2 } from "@lucide/svelte";
  import { createQuery } from "@tanstack/svelte-query";
  import {
    buildNetWorthChartData,
    filterNetWorthTimeframe,
    NET_WORTH_DEFAULT_ASSETS,
  } from "./model/net-worth-chart";
  import MiniTrend from "./components/MiniTrend.svelte";
  import NetWorthSummary, {
    type AssetSection,
  } from "@/shared/ui/NetWorthSummary.svelte";
  import { createAssetSync } from "@/data/assets/asset-sync.svelte";
  import { calculateNetWorth } from "@/data/assets/net-worth";
  import Button from "@/shared/ui/Button.svelte";
  import EmptyState from "@/shared/ui/EmptyState.svelte";
  import type { ApiClient } from "@/shared/api/client";
  import { isFailedWithoutData } from "@/shared/api/query-state";
  import {
    exchangeRatesQuery,
    manualAssetsQuery,
    netWorthHistoryQuery,
  } from "@/data/assets/queries";
  import {
    bankRangeQuery,
    bankTransactionsByIdsQuery,
    creditCardBillsQuery,
  } from "@/data/bank/queries";
  import type { ConnectorId } from "@/data/connectors/types";
  import { investmentsQuery } from "@/data/investments/queries";
  import {
    invoiceTransactionMappingsQuery,
    invoiceMatchingRulesQuery,
    invoicesRangeQuery,
  } from "@/data/invoices/queries";
  import { recurringExpensesQuery } from "@/data/activity/queries";
  import { calculateMonthlyActivityTotals } from "@/data/activity/monthly-totals";
  import { missingLinkedTransactionIds } from "@/data/activity/matching";
  import type { View } from "@/app/types";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import { monthRangeEndingAt } from "@/shared/date-range";
  import { formatCurrency, rateMap } from "@/shared/format/financial";
  import UpcomingPayments from "./components/UpcomingPayments.svelte";
  let nearChart = $state(false);
  function watchChart(node: HTMLElement) {
    if (nearChart || typeof IntersectionObserver === "undefined") {
      nearChart = true;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          nearChart = true;
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }
  const chartPromise = $derived(
    nearChart ? import("./components/NetWorthHistoryChart.svelte") : null,
  );
  function retryChart() {
    window.location.reload();
  }

  let {
    api,
    navigate,
    openRecurring,
    openActivity,
    openAsset,
  }: {
    api: ApiClient;
    navigate: (view: View, connectorId?: ConnectorId) => void;
    openAsset: (
      section: AssetSection,
      payment?: { accountId: string; dueDate: string },
    ) => void;
    openRecurring: () => void;
    openActivity: (
      entry: "income" | "expense" | "analysis",
      month: string,
      category?: string,
    ) => void;
  } = $props();
  const recurring = createQuery(() => recurringExpensesQuery(() => api));
  const recurringSummary = $derived(recurring.data);
  const upcoming = $derived(
    recurringSummary?.active.find(
      (item) => item.next >= recurringSummary.today,
    ),
  );

  const sync = createAssetSync(() => api);
  const today = $derived(sync.today);
  // 比較本月與上月，多讀前一個月讓上月初的發票能配到更早的刷卡。
  const comparisonRange = $derived(monthRangeEndingAt(today.slice(0, 7), 3));
  const monthlyBank = createQuery(() =>
    bankRangeQuery(() => api, comparisonRange),
  );
  const investments = createQuery(() => investmentsQuery(() => api));
  const monthlyInvoices = createQuery(() =>
    invoicesRangeQuery(() => api, comparisonRange),
  );
  const invoiceMappings = createQuery(() =>
    invoiceTransactionMappingsQuery(() => api, comparisonRange),
  );
  const invoiceRules = createQuery(() => invoiceMatchingRulesQuery(() => api));
  // 區間內發票連結到區間外的刷卡時，補讀那筆交易配對，避免發票重複計入支出。
  const linkedTransactions = createQuery(() =>
    bankTransactionsByIdsQuery(
      () => api,
      monthlyBank.data && monthlyInvoices.data && invoiceMappings.data
        ? missingLinkedTransactionIds(
            monthlyBank.data.transactions,
            monthlyInvoices.data,
            invoiceMappings.data,
          )
        : [],
    ),
  );
  const manualAssets = createQuery(() => manualAssetsQuery(() => api));
  const rates = createQuery(() => ({
    ...exchangeRatesQuery(() => api),
    refetchInterval: 10 * 60_000,
  }));
  const history = createQuery(() => netWorthHistoryQuery(() => api));
  const trend = $derived(
    filterNetWorthTimeframe(
      buildNetWorthChartData(history.data ?? [], NET_WORTH_DEFAULT_ASSETS),
      "1M",
    ),
  );

  // 本月到期的帳單通常屬於上一或上上期別。
  const reminderBills = createQuery(() =>
    creditCardBillsQuery(() => api, comparisonRange),
  );

  const bankData = $derived(
    monthlyBank.data ?? { accounts: [], transactions: [] },
  );
  const rateValues = $derived(rateMap(rates.data));
  const currentAccounts = $derived(sync.currentAccounts(bankData.accounts));
  const linkedIds = $derived(new Set(currentAccounts.map((a) => a.id)));
  const excludedIds = $derived(
    new Set(
      bankData.accounts.filter((a) => !linkedIds.has(a.id)).map((a) => a.id),
    ),
  );
  const summary = $derived(
    calculateNetWorth({
      // 僅過濾現值，收支與歷史圖表保留完整資料。
      bank: {
        accounts: currentAccounts,
        transactions: [],
      },
      investments: investments.data ?? [],
      manualAssets: manualAssets.data ?? [],
      rates: rates.data,
    }),
  );
  const monthlyTotals = $derived(
    calculateMonthlyActivityTotals(
      today,
      bankData,
      monthlyInvoices.data ?? [],
      invoiceMappings.data ?? [],
      rateValues,
      linkedTransactions.data,
      invoiceRules.data,
    ),
  );
  const monthlyIncome = $derived(monthlyTotals.income);
  const monthlyExpense = $derived(monthlyTotals.expense);
  const monthlyNet = $derived(monthlyTotals.net);
  let expensesExpanded = $state(false);
  const expenses = $derived(monthlyTotals.expenses);
  const visibleExpenses = $derived(
    expensesExpanded ? expenses : expenses.slice(0, 3),
  );
  const largestIncrease = $derived.by(() => {
    let largest: (typeof expenses)[number] | undefined;
    for (const row of expenses) {
      if (
        row.delta !== null &&
        Math.round(row.delta) > 0 &&
        row.delta > (largest?.delta ?? 0)
      )
        largest = row;
    }
    return largest;
  });
  const comparisonNote = $derived(
    monthlyTotals.missingCurrentRate
      ? "本月缺少匯率，僅列可換算金額，暫不比較。"
      : monthlyTotals.missingPreviousRate
        ? "上月同期缺少匯率，暫不比較。"
        : !monthlyTotals.previous
          ? "上月同期無紀錄"
          : "",
  );
  const canCompare = $derived(!moneyState.hidden && !comparisonNote);
  const showCategoryChanges = $derived(expensesExpanded && canCompare);
  function changeText(delta: number, base?: number) {
    if (Math.round(Math.abs(delta)) === 0) return "持平";
    if (base !== undefined) {
      if (base <= 0) return "—";
      return `${delta > 0 ? "↑" : "↓"} ${((Math.abs(delta) / base) * 100).toFixed(1)}%`;
    }
    return `${delta > 0 ? "增加" : "減少"} ${formatCurrency(Math.abs(delta))}`;
  }
  function changeColor(delta: number, expense: boolean) {
    if (Math.round(Math.abs(delta)) === 0) return "text-subtle";
    return delta > 0 === expense ? "text-coral" : "text-moss";
  }
  const missingRates = $derived(rates.data ? summary.missingCurrencies : []);
  const loading = $derived(
    sync.jobs.isPending ||
      monthlyBank.isPending ||
      monthlyInvoices.isPending ||
      invoiceMappings.isPending ||
      invoiceRules.isPending ||
      linkedTransactions.isLoading ||
      investments.isPending ||
      manualAssets.isPending,
  );
  const failed = $derived(
    [
      monthlyBank,
      monthlyInvoices,
      invoiceMappings,
      invoiceRules,
      linkedTransactions,
      investments,
      manualAssets,
    ].some(isFailedWithoutData),
  );
</script>

{#if loading}
  <FinanceSkeleton layout="overview" label="載入總覽中" />
{:else if failed}
  <EmptyState
    alert
    title="無法載入總覽"
    body="請稍後再試，或確認 Worker API 是否可用。"
  />
{:else}
  <div class="grid min-w-0 gap-3 pt-3 md:pt-0 md:gap-5">
    {#if missingRates.length}
      <div
        class="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
      >
        <span
          >資產含外幣（{missingRates.join("、")}）尚未設定匯率，TWD
          總額可能不準確。</span
        >
        <button
          class="shrink-0 font-semibold underline underline-offset-2"
          onclick={() => navigate("exchange-rates")}>前往設定</button
        >
      </div>
    {/if}

    {#snippet miniTrend()}
      {#if !moneyState.hidden && trend.length > 1}
        <MiniTrend points={trend} />
      {/if}
    {/snippet}
    <NetWorthSummary
      mobileView="summary"
      trend={miniTrend}
      {openAsset}
      {summary}
      today={sync.today}
      latestAssetSync={sync.latestAssetSync}
      baseline={rates.data
        ? sync.latestSyncReport.data?.previousMonthNetWorth
        : undefined}
    />

    <div
      class="grid min-w-0 items-start gap-3 md:gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(24rem,2fr)]"
    >
      <div
        class="finance-panel order-last scroll-mt-24 lg:order-first"
        id="asset-history"
        use:watchChart
      >
        {#if isFailedWithoutData(history)}
          <section aria-label="資產走勢">
            <h2 class="font-semibold">資產走勢</h2>
            <div
              role="alert"
              class="flex min-h-24 items-center justify-center gap-3 text-sm text-subtle"
            >
              無法取得資產歷史資料。
              <Button
                variant="outline"
                size="sm"
                disabled={history.isFetching}
                onclick={() => void history.refetch()}>重試</Button
              >
            </div>
          </section>
        {:else if history.data?.length === 0}
          <section aria-label="資產走勢">
            <h2 class="font-semibold">資產走勢</h2>
            <p class="py-6 text-center text-sm text-subtle">
              尚無淨資產歷史資料。
            </p>
          </section>
        {:else if !history.data || !chartPromise}
          <FinanceSkeleton layout="chart" label="資產走勢圖" />
        {:else}
          {#await chartPromise}
            <FinanceSkeleton layout="chart" label="載入資產走勢圖中" />
          {:then chartModule}
            {@const NetWorthHistoryChart = chartModule.default}
            <NetWorthHistoryChart
              {today}
              data={history.data ?? []}
              loading={history.isPending}
            />
          {:catch}
            <div
              class="flex h-[300px] flex-col items-center justify-center gap-3 rounded-xl border border-ink/8 bg-paper text-center"
              role="alert"
            >
              <p class="text-sm text-subtle">無法載入資產走勢圖。</p>
              <Button size="sm" variant="outline" onclick={retryChart}
                >重新載入</Button
              >
            </div>
          {/await}
        {/if}
      </div>

      <section class="finance-panel" aria-label="本月收支">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-semibold">本月收支</h2>
          <Button variant="ghost" size="sm" onclick={() => navigate("activity")}
            >查看活動<ChevronRight class="size-4" aria-hidden="true" /></Button
          >
        </div>
        {#if !moneyState.hidden && comparisonNote}
          <p
            class="mt-1 text-caption {monthlyTotals.missingCurrentRate ||
            monthlyTotals.missingPreviousRate
              ? 'text-coral'
              : 'text-subtle'}"
          >
            {comparisonNote}
          </p>
        {/if}
        {#snippet metric(
          entry: "income" | "expense",
          label: string,
          amount: string,
          color: string,
        )}
          <button
            type="button"
            class="group min-w-0 self-stretch rounded-xl bg-paper/80 p-3 text-left transition-colors hover:bg-ink/5 active:bg-ink/10"
            onclick={() => openActivity(entry, today.slice(0, 7))}
          >
            <span class="flex items-center gap-1 text-sm font-medium text-ink">
              {label}<span class="sr-only">，查看本月明細</span>
              <ChevronRight
                class="size-4 text-subtle group-hover:text-steel"
                aria-hidden="true"
              />
            </span>
            <span
              class="mt-2 block break-all text-lg font-semibold tracking-tight tabular-nums md:text-2xl lg:text-xl {color}"
              >{amount}</span
            >
            {#if monthlyTotals.previous && canCompare}
              {@const base = monthlyTotals.previous[entry]}
              {@const delta = monthlyTotals.elapsed[entry] - base}
              <span
                class="mt-1 block text-caption font-medium tabular-nums {changeColor(
                  delta,
                  entry === 'expense',
                )}"
                >{changeText(delta, base)}
                <span class="font-normal text-subtle">較上月同期</span></span
              >
            {/if}
          </button>
        {/snippet}
        <div
          class="mt-2 grid grid-cols-2 items-start gap-2 md:grid-cols-4 md:gap-2 lg:grid-cols-2"
        >
          {@render metric(
            "income",
            "收入",
            formatCurrency(monthlyIncome),
            "text-moss",
          )}
          {@render metric(
            "expense",
            "支出",
            formatCurrency(monthlyExpense),
            "text-coral",
          )}
          <button
            type="button"
            class="flex min-h-12 items-center justify-between self-stretch gap-1 rounded-xl bg-steel/7 px-3 py-2 text-left text-sm font-medium text-steel hover:bg-ink/5 active:bg-ink/10"
            onclick={() => openActivity("analysis", today.slice(0, 7))}
            >現金流趨勢<ChevronRight
              class="size-4 shrink-0"
              aria-hidden="true"
            /></button
          >
          <div
            class="flex min-h-12 min-w-0 flex-wrap items-center justify-between gap-x-1 rounded-xl bg-paper/80 px-3 py-2"
          >
            <p class="text-caption text-subtle">儲蓄率</p>
            <p
              class="text-base font-semibold tracking-tight tabular-nums {moneyState.hidden ||
              monthlyTotals.savingsRate === null
                ? 'text-subtle'
                : monthlyNet < 0
                  ? 'text-coral'
                  : 'text-moss'}"
            >
              {moneyState.hidden
                ? "••••"
                : monthlyTotals.savingsRate === null
                  ? "—"
                  : monthlyTotals.savingsRate.toFixed(1) + "%"}
            </p>
          </div>
        </div>
        {#if expenses.length}
          <div class="mt-4 border-t border-ink/8 pt-4">
            <div class="mb-1 flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold">主要支出分類</h3>
              {#if showCategoryChanges}
                <span class="text-caption text-subtle">較上月同期</span>
              {/if}
            </div>
            <div
              class="-mx-2 grid grid-cols-[fit-content(32%)_minmax(0,1fr)_auto_auto] gap-x-2"
            >
              {#each visibleExpenses as row (row.category)}
                <button
                  type="button"
                  class="group col-span-full grid min-h-11 grid-cols-subgrid items-center rounded-lg px-2 py-2 text-sm hover:bg-ink/5 active:bg-ink/10"
                  onclick={() =>
                    openActivity("expense", today.slice(0, 7), row.category)}
                >
                  <span class="truncate text-left font-medium"
                    >{row.category}</span
                  >
                  <span aria-hidden="true" class="min-w-0">
                    {#if !moneyState.hidden}
                      <span
                        class="block h-1.5 overflow-hidden rounded-full bg-ink/8"
                      >
                        <span
                          class="block h-full rounded-full bg-coral"
                          style:width={row.percentage + "%"}
                        ></span>
                      </span>
                    {/if}
                  </span>
                  <span class="text-right tabular-nums">
                    <span class="block font-semibold"
                      >{formatCurrency(row.amount)}</span
                    >
                    {#if showCategoryChanges && row.delta !== null}
                      <span
                        class="mt-1 block text-caption {changeColor(
                          row.delta,
                          true,
                        )}"
                      >
                        {changeText(row.delta)}
                      </span>
                    {/if}
                  </span>
                  <ChevronRight
                    class="size-4 shrink-0 text-subtle group-hover:text-steel"
                    aria-hidden="true"
                  />
                </button>
              {/each}
            </div>
            {#if showCategoryChanges && largestIncrease && largestIncrease.delta !== null}
              <p class="mt-1 text-caption text-subtle">
                同期增加最多 · {largestIncrease.category}
                <span class="font-medium text-coral"
                  >+{formatCurrency(largestIncrease.delta)}</span
                >
              </p>
            {/if}
            {#if expenses.length > 3 || canCompare}
              <button
                type="button"
                class="flex min-h-11 w-full items-center justify-center gap-1 text-sm font-medium text-steel"
                aria-expanded={expensesExpanded}
                onclick={() => (expensesExpanded = !expensesExpanded)}
              >
                {expensesExpanded
                  ? "收合分類"
                  : expenses.length > 3
                    ? `查看全部 ${expenses.length} 個分類`
                    : "查看分類比較"}
                <ChevronDown
                  class="size-4 {expensesExpanded ? 'rotate-180' : ''}"
                  aria-hidden="true"
                />
              </button>
            {/if}
          </div>
        {/if}
      </section>
    </div>
    <UpcomingPayments
      {today}
      accounts={currentAccounts}
      bills={reminderBills.data?.filter((b) => !excludedIds.has(b.accountId))}
      recurring={recurring.data && {
        ...recurring.data,
        active: recurring.data.active.filter(
          (item) => !item.accountId || !excludedIds.has(item.accountId),
        ),
      }}
      rates={rateValues}
      loading={monthlyBank.isPending ||
        reminderBills.isPending ||
        recurring.isPending}
      failed={!monthlyBank.data || !reminderBills.data || !recurring.data}
      {openRecurring}
      openPayment={(accountId, dueDate) =>
        openAsset("bank", { accountId, dueDate })}
    />

    <button
      type="button"
      onclick={openRecurring}
      class="group grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-ink/10 bg-card p-4 text-left transition hover:border-steel/50 md:grid-cols-[auto_auto_auto_minmax(0,1fr)_auto] md:items-center md:gap-x-8 md:px-6"
    >
      <span
        class="col-span-2 flex items-center gap-2 font-semibold md:col-span-1"
        ><Repeat2 class="size-5 text-steel" />定期支出<ChevronRight
          class="ml-auto size-4 text-subtle md:hidden"
        /></span
      >
      {#if recurringSummary?.active.length}
        <span class="grid gap-1 text-caption text-subtle"
          >每月平均<strong
            class="break-all text-base font-semibold tabular-nums text-ink"
            >{formatCurrency(recurringSummary.monthly)}</strong
          ></span
        >
        <span class="grid gap-1 text-caption text-subtle"
          >本月待扣<strong
            class="break-all text-base font-semibold tabular-nums text-ink"
            >{formatCurrency(recurringSummary.remaining)}</strong
          ></span
        >
        <span
          class="col-span-2 flex min-w-0 items-center gap-2 border-t border-ink/10 pt-3 text-sm md:col-span-1 md:grid md:gap-1 md:border-l md:border-t-0 md:pl-6 md:pt-0"
        >
          <span class="shrink-0 text-caption text-subtle">下次扣款</span>
          {#if upcoming}
            <span class="truncate"
              ><time
                class="mr-2 font-medium tabular-nums text-steel"
                datetime={upcoming.next}
                >{(upcoming.next.slice(0, 4) ===
                recurringSummary.today.slice(0, 4)
                  ? upcoming.next.slice(5)
                  : upcoming.next
                ).replaceAll("-", "/")}</time
              >{recurringSummary.preferences[upcoming.key]?.name ||
                upcoming.name}</span
            >
          {:else}尚無預計扣款{/if}
        </span>
      {:else}
        <span class="col-span-2 text-sm text-subtle md:col-span-3"
          >{recurring.isPending
            ? "載入中…"
            : recurring.isError
              ? "暫時無法取得摘要，點此查看"
              : "尚無追蹤項目，點此新增或查看"}</span
        >
      {/if}
      <ChevronRight
        class="hidden size-5 text-subtle transition group-hover:translate-x-0.5 md:block"
      />
      {#if recurringSummary?.missing?.length}<span
          class="col-span-full text-caption text-subtle"
          >合計未包含缺少匯率的項目</span
        >{/if}
    </button>
  </div>
{/if}
