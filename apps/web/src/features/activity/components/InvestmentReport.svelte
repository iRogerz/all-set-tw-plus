<script lang="ts">
  import { ChevronRight, ChartNoAxesCombined } from "@lucide/svelte";
  import { formatCurrency } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import type { ActivityItem } from "../model/types";
  import { activityDateKey } from "../model/list";
  import { monthlyInvestments } from "../model/investment-report";
  import ActivityAmount from "./ActivityAmount.svelte";
  let {
    items,
    months,
    selectedMonth,
    rates,
    incomplete,
    onSelect,
    openDetail,
  }: {
    items: ActivityItem[];
    months: string[];
    selectedMonth: string;
    rates: Record<string, number>;
    incomplete: boolean;
    onSelect: (month: string) => void;
    openDetail: (item: ActivityItem) => void;
  } = $props();
  const points = $derived(monthlyInvestments(items, months, rates));
  const current = $derived(points.find((p) => p.month === selectedMonth));
  const peak = $derived(
    Math.max(1, ...points.map((p) => (p.missing ? 0 : p.total))),
  );
  const labels = { principal: "投入", hold: "申購預扣", release: "申購退還" };
</script>

{#if current}
  <section
    aria-label="每月投資"
    class="grid min-w-0 items-start gap-3 lg:grid-cols-2"
  >
    <div class="finance-panel">
      <h2 class="flex items-center gap-2 font-semibold">
        <ChartNoAxesCombined
          size={19}
          class="text-steel"
        />{selectedMonth.replace("-", " / ")} 投入本金
      </h2>
      <div class="mt-2 flex flex-wrap items-baseline gap-2">
        <strong class="break-all text-2xl tabular-nums"
          >{incomplete || current.missing
            ? "—"
            : formatCurrency(current.total)}</strong
        ><span class="text-caption text-subtle">{current.count} 筆</span>
      </div>
      {#if current.missing}<p class="text-caption text-coral">
          外幣匯率不足，暫不顯示當月合計。
        </p>{/if}
      <div
        class="mt-4 grid grid-cols-6 gap-1"
        role="group"
        aria-label="六個月投入趨勢"
      >
        {#each points as p (p.month)}
          <button
            class="grid min-h-11 gap-2 rounded-lg px-1 py-2 text-xs text-subtle aria-pressed:bg-steel/10 aria-pressed:text-steel"
            aria-label={p.month +
              " 投入 " +
              (incomplete || p.missing ? "資料不足" : formatCurrency(p.total))}
            aria-pressed={p.month === selectedMonth}
            onclick={() => onSelect(p.month)}
          >
            {#if !moneyState.hidden && !incomplete}
              <span
                class="flex h-28 items-end justify-center border-b border-ink/10"
                >{#if p.missing}—{:else}<span
                    class="w-5 rounded-t-md motion-safe:transition-[height] {selectedMonth ===
                    p.month
                      ? 'bg-steel'
                      : 'bg-steel/35'}"
                    style:height={p.total
                      ? "max(3px," + (100 * p.total) / peak + "%)"
                      : "0"}
                  ></span>{/if}</span
              >
            {/if}
            <span>{Number(p.month.slice(-2))} 月</span>
          </button>
        {/each}
      </div>
      <p class="mt-3 text-caption leading-relaxed text-subtle">
        按已入帳的投資轉出、定期買股與交割扣款加總，不重複加計券商成交。申購預扣與退還另列，賣出款不抵減投入。
      </p>
    </div>
    <div class="finance-panel min-w-0">
      <h3 class="mb-2 font-semibold">投資明細</h3>
      {#each current.rows as row (row.transactionId)}
        <button
          class="flex min-h-16 w-full items-center gap-2 border-t border-ink/10 py-3 text-left text-sm"
          onclick={() => openDetail(row)}
        >
          <span class="min-w-0 flex-1"
            ><span class="block break-all font-medium"
              >{row.trade?.name || row.title}</span
            >
            <span class="block text-caption text-subtle"
              >{activityDateKey(row).slice(5).replace("-", "/")} · {row.institutionName ??
                "帳戶"} · {labels[row.investmentFlow!]}{row.investmentFlow !==
              "principal"
                ? "（另列）"
                : !row.excludedFromCalculation
                  ? "（已計入日常）"
                  : ""}</span
            ></span
          >
          <span class="text-right tabular-nums"
            ><ActivityAmount item={row} {rates} /></span
          ><ChevronRight size={16} class="shrink-0 text-subtle" />
        </button>
      {:else}<p class="py-6 text-center text-sm text-subtle">
          {incomplete
            ? "資料尚未完整載入"
            : "這個月沒有已入帳的投資扣款或申購紀錄"}
        </p>{/each}
    </div>
  </section>
{/if}
