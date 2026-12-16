<script lang="ts">
  import { ChevronRight, ArrowDownLeft, ArrowUpRight } from "@lucide/svelte";
  import { formatCurrency, formatNumber } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import type { InvestmentTransactionRow } from "@/data/investments/types";
  import type { ActivityItem } from "../model/types";
  import { activityDateKey } from "../model/list";
  import {
    bankAsset,
    trackedBank,
    trackedTrades,
    type AssetFilter,
    monthlyInvestments,
    monthlyTrades,
  } from "../model/investment-report";
  import { INVESTMENT_START } from "@taiwan-fin-hub/shared";
  import ActivityAmount from "./ActivityAmount.svelte";
  import ReportSwitch from "./ReportSwitch.svelte";
  let {
    selectedAsset = $bindable(),
    items,
    trades,
    months,
    selectedMonth,
    rates,
    incomplete,
    onSelect,
    openDetail,
  }: {
    selectedAsset: AssetFilter;
    items: ActivityItem[];
    trades: InvestmentTransactionRow[];
    months: string[];
    selectedMonth: string;
    rates: Record<string, number>;
    incomplete: boolean;
    onSelect: (month: string) => void;
    openDetail: (item: ActivityItem) => void;
  } = $props();
  let byTrade = $state(false);
  const assets = ["全部", "股票", "加密貨幣", "其他"] as const;
  const activeMonths = $derived(
    months.filter((m) => m >= INVESTMENT_START.slice(0, 7)),
  );
  const bank = $derived(
    monthlyInvestments(trackedBank(items, selectedAsset), activeMonths, rates),
  );
  const broker = $derived(
    monthlyTrades(trackedTrades(trades, selectedAsset), activeMonths, rates),
  );
  const points = $derived(byTrade ? broker : bank);
  const current = $derived(points.find((p) => p.month === selectedMonth));
  const cash = $derived(bank.find((p) => p.month === selectedMonth));
  const fills = $derived(broker.find((p) => p.month === selectedMonth));
  const peak = $derived(
    Math.max(1, ...points.map((p) => (p.missing ? 0 : Math.abs(p.total)))),
  );
  const labels = {
    principal: "投資投入",
    purchase: "投資投入",
    sale: "投資回收",
    hold: "申購預扣",
    release: "申購退還",
  };
  const unavailable = $derived(incomplete || !current || current.missing);
</script>

{#if current && cash && fills}
  <section
    aria-label="每月投資"
    class="grid min-w-0 items-start gap-3 lg:grid-cols-2"
  >
    <div class="finance-panel min-w-0">
      <ReportSwitch
        label="投資統計依據"
        first="銀行入帳"
        second="券商成交"
        selectedSecond={byTrade}
        onChange={(v) => (byTrade = v)}
      />
      <div role="group" aria-label="資產類型" class="mt-3 flex flex-wrap gap-1">
        {#each assets as a}<button
            aria-pressed={selectedAsset === a}
            class="min-h-10 rounded-full px-2.5 text-sm font-medium text-subtle aria-pressed:bg-steel aria-pressed:text-white"
            onclick={() => (selectedAsset = a)}>{a}</button
          >{/each}
      </div>
      <p class="mt-2 text-caption text-subtle">
        自 {INVESTMENT_START} 起追蹤 · {byTrade ? "成交日" : "銀行入帳"}
      </p>
      <div
        class="mt-4 flex items-center justify-between gap-2 text-sm text-subtle"
      >
        <h2 class="font-semibold text-ink">
          {selectedMonth.replace("-", " / ")} 淨投入
        </h2>
        {#if !incomplete}<span
            >{byTrade ? "成交" : "入帳"} {current.count} 筆</span
          >{/if}
      </div>
      <div class="mt-1 flex flex-wrap items-center gap-2">
        <strong class="break-all text-2xl tabular-nums"
          >{unavailable ? "—" : formatCurrency(current.total)}</strong
        >
        {#if !moneyState.hidden && !unavailable && current.total < 0}<span
            class="rounded-full bg-moss/10 px-2 py-1 text-xs font-medium text-moss"
            >淨回收</span
          >{/if}
      </div>
      <div class="mt-3 grid grid-cols-2 gap-2">
        <div class="min-w-0 rounded-xl bg-steel/5 p-3">
          <span class="flex items-center gap-1 text-xs text-steel"
            ><ArrowUpRight size={15} />投資投入</span
          >
          <strong class="mt-1 block break-all tabular-nums"
            >{incomplete || (byTrade ? fills.buyMissing : cash.missing)
              ? "—"
              : formatCurrency(current.purchase + current.other)}</strong
          >
        </div>
        <div class="min-w-0 rounded-xl bg-moss/5 p-3">
          <span class="flex items-center gap-1 text-xs text-moss"
            ><ArrowDownLeft size={15} />投資回收</span
          >
          <strong class="mt-1 block break-all tabular-nums"
            >{incomplete || (byTrade ? fills.saleMissing : cash.missing)
              ? "—"
              : formatCurrency(current.sale)}</strong
          >
        </div>
      </div>
      <div class="mt-3 rounded-xl border border-ink/10 p-3 text-sm">
        <div class="flex flex-wrap justify-between gap-2">
          <span
            >已實現損益{current.unpriced && current.profitCount
              ? "（部分）"
              : ""}</span
          ><strong class="tabular-nums"
            >{incomplete || !current.profitCount
              ? "—"
              : formatCurrency(current.profit)}</strong
          >
        </div>
        <p class="mt-1 text-caption text-subtle">
          {byTrade
            ? "僅統計券商提供的已實現損益。"
            : "點選投資回收可記錄賣出淨額與對應成本。"}{current.unpriced &&
          !incomplete
            ? "尚有 " + current.unpriced + " 筆未提供損益。"
            : ""}
        </p>
      </div>
      {#if current.missing}<p class="mt-2 text-caption text-coral">
          {byTrade
            ? "部分成交缺少金額或匯率，無法計算完整淨額。請切回銀行入帳核對。"
            : "缺少匯率，暫不顯示合計。"}
        </p>{/if}
      <div class="mt-4 flex justify-between text-caption text-subtle">
        <span>每月淨投入</span><span
          ><span class="text-steel">● 投入</span>　<span class="text-moss"
            >● 回收</span
          ></span
        >
      </div>
      <div
        role="group"
        aria-label="每月淨投入趨勢"
        class="mt-2 grid gap-1"
        style:grid-template-columns={"repeat(" +
          points.length +
          ", minmax(0,1fr))"}
      >
        {#each points as p (p.month)}
          <button
            class="grid min-h-11 gap-1 rounded-lg py-2 text-xs text-subtle aria-pressed:bg-steel/10 aria-pressed:text-steel"
            aria-label={p.month +
              " 淨投入 " +
              (incomplete || p.missing ? "資料不足" : formatCurrency(p.total))}
            aria-pressed={p.month === selectedMonth}
            onclick={() => onSelect(p.month)}
          >
            {#if !moneyState.hidden && !incomplete}
              <span
                class="relative h-32 before:absolute before:inset-x-0 before:top-1/2 before:border-t before:border-ink/15"
              >
                {#if p.missing}<span class="relative top-7">—</span>
                {:else if p.total !== 0}<span
                    class="absolute left-1/2 w-5 -translate-x-1/2 motion-safe:transition-[height] {p.total <
                    0
                      ? 'top-1/2 rounded-b-md bg-moss'
                      : 'bottom-1/2 rounded-t-md bg-steel'}"
                    style:height={"max(3px," +
                      (50 * Math.abs(p.total)) / peak +
                      "%)"}
                  ></span>{/if}
              </span>
            {/if}
            <span>{Number(p.month.slice(-2))} 月</span>
          </button>
        {/each}
      </div>
      <p class="mt-3 text-caption leading-relaxed text-subtle">
        {byTrade
          ? "依成交日計算買入減賣出。只計已同步的成交，不加計銀行交割。"
          : "投資投入減去投資回收即為淨投入。只計銀行端資金，不加計成交。申購預扣與退還另列。重複的資金移轉可標記 #不計投資。"}
      </p>
    </div>
    <div class="finance-panel min-w-0">
      <h3 class="mb-2 font-semibold">{byTrade ? "成交明細" : "投資明細"}</h3>
      {#if byTrade}
        <p class="mb-2 text-caption text-subtle">
          買入 {fills.buys} 筆 · 賣出 {fills.sells} 筆
        </p>
        {#each fills.rows as t (t.id)}
          <div
            class="flex min-h-16 items-center justify-between gap-2 border-t border-ink/10 py-3 text-sm"
          >
            <span class="min-w-0 break-all"
              ><span class="block font-medium">{t.name}</span>
              <span class="text-caption text-subtle"
                >{t.date.slice(5).replace("-", "/")} · {t.buy
                  ? "買入"
                  : "賣出"}{t.quantity != null && !moneyState.hidden
                  ? " · " + formatNumber(Math.abs(t.quantity)) + " 股"
                  : ""} · {t.asset}</span
              >{#if t.profit != null}<span class="block text-caption text-steel"
                  >已實現損益 {formatCurrency(t.profit)}</span
                >{/if}</span
            >
            <span class="tabular-nums"
              >{t.amount == null ? "—" : formatCurrency(t.amount)}</span
            >
          </div>
        {:else}<p class="py-6 text-center text-sm text-subtle">
            {incomplete ? "資料尚未完整載入" : "當月沒有可辨識的買賣紀錄"}
          </p>{/each}
      {:else}
        {#each cash.rows as row (row.transactionId)}
          {@const separate =
            row.investmentFlow === "hold" || row.investmentFlow === "release"}
          <button
            class="flex min-h-16 w-full items-center gap-2 border-t border-ink/10 py-3 text-left text-sm"
            onclick={() => openDetail(row)}
          >
            <span class="min-w-0 flex-1"
              ><span class="block break-all font-medium"
                >{row.trade?.name || row.title}</span
              >
              <span class="block text-caption text-subtle"
                >{activityDateKey(row).slice(5).replace("-", "/")} · {bankAsset(
                  row,
                )} · {labels[row.investmentFlow!]}{separate
                  ? "（另列）"
                  : !row.excludedFromCalculation
                    ? "（已計入日常）"
                    : ""}</span
              ></span
            >
            <span
              class="text-right tabular-nums"
              class:text-moss={row.investmentFlow === "sale"}
              ><ActivityAmount item={row} {rates} /></span
            ><ChevronRight size={16} class="shrink-0 text-subtle" />
          </button>
        {:else}<p class="py-6 text-center text-sm text-subtle">
            {incomplete ? "資料尚未完整載入" : "這個月沒有已入帳的投資紀錄"}
          </p>{/each}
      {/if}
    </div>
  </section>
{:else}
  <section
    class="finance-panel text-center text-sm text-subtle"
    aria-label="每月投資"
  >
    從 {INVESTMENT_START} 開始追蹤。這個月的歷史交易仍可在明細查看。
  </section>
{/if}
