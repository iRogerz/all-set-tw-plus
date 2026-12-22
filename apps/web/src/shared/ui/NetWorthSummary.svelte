<script module lang="ts">
  export type AssetSection =
    "bank" | "investments" | "crypto" | "manual-assets";
</script>

<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { ChevronRight } from "@lucide/svelte";
  import {
    formatCompactTwd,
    formatCurrency,
    formatDateTime,
  } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import { shiftMonth } from "@/shared/date-range";
  import type { ScheduledSyncReport } from "@taiwan-fin-hub/shared";
  import type { Snippet } from "svelte";
  let {
    mobileView,
    trend,
    summary,
    today,
    latestAssetSync,
    baseline,
    openAsset,
  }: {
    mobileView: "summary" | "allocation";
    trend?: Snippet;
    openAsset: (section: AssetSection) => void;
    summary: {
      grossAssets: number;
      securityPositions: { length: number };
      netWorth: number;
      cardDebt: number;
      loanDebt: number;
      hasUnknownCardBalance: boolean;
      hasUnknownLoanBalance: boolean;
      bankTotal: number;
      depositAccountCount: number;
      investmentTotal: number;
      cryptoTotal: number;
      manualTotal: number;
      manualCount: number;
      holdingCount: number;
      cryptoHoldingCount: number | null;
      missingCurrencies: string[];
    };
    today: string;
    latestAssetSync: string | null;
    baseline: ScheduledSyncReport["previousMonthNetWorth"] | undefined;
  } = $props();
  const worthChange = $derived.by(() => {
    if (
      !baseline ||
      !baseline.date.startsWith(shiftMonth(today.slice(0, 7), -1)) ||
      summary.missingCurrencies.length ||
      summary.hasUnknownCardBalance ||
      summary.hasUnknownLoanBalance ||
      moneyState.hidden
    )
      return null;
    const delta = Math.round(summary.netWorth) - baseline.amount;
    const lastDay = new Date(today.slice(0, 7) + "-01T00:00:00Z");
    lastDay.setUTCDate(0);
    return {
      label:
        baseline.date === lastDay.toISOString().slice(0, 10)
          ? "較上月底"
          : "較 " + baseline.date.slice(5).replace("-", "/"),
      delta,
      percent:
        baseline.amount > 0 && delta !== 0
          ? ((Math.abs(delta) * 100) / baseline.amount).toFixed(1)
          : null,
    };
  });
  const desktop = new MediaQuery("(min-width: 744px)");
  const allocationOnly = $derived(
    !desktop.current && mobileView === "allocation",
  );
  const title = $derived(allocationOnly ? "資產配置" : "淨資產");
  const allocation = $derived(
    [
      {
        key: "bank" as const,
        label: "銀行與現金",
        color: "var(--allocation-bank)",
        available: summary.depositAccountCount > 0,
        value: summary.bankTotal,
        detail: `${summary.depositAccountCount} 個帳戶`,
      },
      {
        key: "investments" as const,
        label: "投資",
        color: "var(--allocation-stock)",
        available: summary.securityPositions.length > 0,
        value: summary.investmentTotal,
        detail: `${summary.holdingCount} 個持倉`,
      },
      ...(summary.cryptoHoldingCount != null
        ? [
            {
              key: "crypto" as const,
              label: "加密貨幣",
              color: "var(--allocation-crypto)",
              available: true,
              value: summary.cryptoTotal,
              detail: `${summary.cryptoHoldingCount} 個持倉`,
            },
          ]
        : []),
      {
        key: "manual-assets" as const,
        label: "其他資產",
        color: "var(--allocation-other)",
        available: summary.manualCount > 0,
        value: summary.manualTotal,
        detail: `${summary.manualCount} 筆`,
      },
    ].filter((item) => mobileView !== "allocation" || item.available),
  );
  const showShares = $derived(
    !moneyState.hidden &&
      summary.grossAssets > 0 &&
      !summary.missingCurrencies.length &&
      allocation.every((item) => item.value >= 0),
  );
</script>

{#if !allocationOnly || allocation.length}<section
    class="finance-panel"
    class:worth-summary={mobileView === "summary"}
    aria-label={title}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-semibold">
        {allocationOnly ? "總資產" : title}
      </h2>
      {#if latestAssetSync}
        <p class="text-caption text-subtle">
          最近同步 <time datetime={latestAssetSync}
            >{formatDateTime(latestAssetSync)}</time
          >
        </p>
      {:else}
        <p class="text-caption text-subtle">{today.replaceAll("-", "/")}</p>
      {/if}
    </div>
    {#if allocationOnly}
      <strong
        class="mt-1 block text-2xl font-semibold tracking-tight tabular-nums"
        >{formatCurrency(summary.grossAssets)}</strong
      >
    {:else}
      <div class="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p
          class="max-w-full break-all text-[clamp(2rem,7vw,3.25rem)] leading-tight font-bold tracking-tight tabular-nums"
        >
          {formatCurrency(summary.netWorth)}
        </p>
        {#if worthChange}
          <p class="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span class="text-subtle">{worthChange.label}</span>
            <span
              class="font-semibold tabular-nums {worthChange.delta > 0
                ? 'text-moss'
                : worthChange.delta < 0
                  ? 'text-coral'
                  : 'text-subtle'}"
            >
              {#if worthChange.delta === 0}持平{:else}
                {worthChange.delta > 0 ? "+" : ""}{formatCurrency(
                  worthChange.delta,
                )}{#if worthChange.percent}（{worthChange.percent}%）{/if}
              {/if}
            </span>
          </p>
        {/if}
      </div>
      {@render trend?.()}
      <div
        class="mt-3 md:mt-4 grid grid-cols-2 gap-3 border-t border-ink/8 pt-3 text-caption text-subtle"
      >
        <div>
          總資產<strong class="block break-all text-lg text-moss tabular-nums"
            >{formatCurrency(summary.grossAssets)}</strong
          >
        </div>
        <div>
          總負債<strong class="block break-all text-lg text-ink tabular-nums"
            >{summary.hasUnknownCardBalance || summary.hasUnknownLoanBalance
              ? "資料不完整"
              : formatCurrency(summary.cardDebt + summary.loanDebt)}</strong
          >
        </div>
      </div>
      <div
        class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-caption text-subtle tabular-nums"
      >
        <p>
          {#if summary.hasUnknownCardBalance}信用卡負債資料不完整{:else}
            {summary.cardDebt < 0 ? "信用卡溢繳餘額" : "信用卡負債"}
            {formatCurrency(Math.abs(summary.cardDebt))}{/if}
        </p>
        {#if mobileView !== "allocation" || summary.hasUnknownLoanBalance || summary.loanDebt}<p
          >
            {#if summary.hasUnknownLoanBalance}貸款負債資料不完整{:else}貸款負債 {formatCurrency(
                summary.loanDebt,
              )}{/if}
          </p>{/if}
      </div>
    {/if}
    {#if (desktop.current || allocationOnly) && allocation.length}
      {#if showShares}
        <div
          class="mt-3 flex h-2 md:h-2.5 overflow-hidden rounded-full md:mt-5"
          aria-hidden="true"
        >
          {#each allocation as item (item.key)}
            <span
              style:background-color={item.color}
              style:width={(100 * item.value) / summary.grossAssets + "%"}
              style:box-shadow={item.value > 0
                ? "inset -1px 0 var(--color-card)"
                : undefined}
            ></span>
          {/each}
        </div>
      {/if}
      {#if allocationOnly}
        <div
          class="mt-3 grid gap-y-2 {allocation.length === 4
            ? 'grid-cols-2 min-[360px]:grid-cols-4'
            : 'grid-flow-col auto-cols-fr'}"
        >
          {#each allocation as item (item.key)}
            <button
              type="button"
              disabled={!item.available}
              onclick={() => openAsset(item.key)}
              class="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg enabled:hover:bg-ink/5"
            >
              <span class="flex items-center gap-1 text-caption text-subtle">
                <span
                  class="size-2 shrink-0 rounded-full"
                  style:background-color={item.color}
                ></span>
                {item.label}
              </span>
              <span class="text-base font-semibold tabular-nums">
                {#if showShares}
                  <span class="sr-only">占總資產</span>{(
                    (100 * item.value) /
                    summary.grossAssets
                  ).toFixed(1)}%
                {:else}
                  <span aria-hidden="true">—</span><span class="sr-only"
                    >暫無比例</span
                  >
                {/if}
              </span>
            </button>
          {/each}
        </div>
      {:else}
        <div
          class={`grid items-start gap-3 md:gap-6 ${showShares ? "mt-3" : "mt-5"} ${allocation.length > 3 ? "grid-cols-2 md:grid-cols-4" : allocation.length === 1 ? "grid-cols-1" : allocation.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
        >
          {#each allocation as item (item.key)}
            <button
              type="button"
              disabled={!item.available}
              onclick={() => openAsset(item.key)}
              class="@container group -mx-1 min-w-0 rounded-lg px-1 py-1 text-left enabled:cursor-pointer enabled:hover:bg-ink/5 enabled:active:bg-ink/10"
            >
              <span class="flex items-center gap-1 text-caption text-subtle">
                {#if showShares}
                  <span
                    class="size-2 shrink-0 rounded-full"
                    style:background-color={item.color}
                  ></span>
                {/if}
                {item.label}
                {#if item.available}
                  <ChevronRight
                    class="hidden size-3.5 shrink-0 group-hover:text-steel @min-[6.25rem]:block"
                    aria-hidden="true"
                  />
                {/if}
              </span>
              <span
                class="mt-1 block break-all text-lg font-semibold tracking-tight tabular-nums md:hidden"
              >
                {formatCompactTwd(item.value)}
              </span>
              <span
                class="mt-1 hidden break-all text-xl font-semibold tracking-tight tabular-nums md:block"
              >
                {formatCurrency(item.value)}
              </span>
              <span
                class="mt-1 flex flex-col flex-wrap items-baseline gap-x-2 text-caption @min-[6.25rem]:flex-row text-subtle tabular-nums"
              >
                {#if showShares}
                  <span class="font-medium text-ink"
                    ><span class="sr-only">占總資產</span>{(
                      (100 * item.value) /
                      summary.grossAssets
                    ).toFixed(1)}%</span
                  >
                {/if}
                {#if mobileView !== "allocation"}<span class="whitespace-nowrap"
                    >{item.detail}</span
                  >{/if}
              </span>
            </button>
          {/each}
        </div>
      {/if}
    {/if}
  </section>{/if}
