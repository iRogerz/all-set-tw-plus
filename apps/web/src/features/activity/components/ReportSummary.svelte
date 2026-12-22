<script lang="ts">
  import { formatCurrency } from "@/shared/format/financial";
  import type { ActivityFlow } from "../model/chart";
  import type { ActivityFlowFilter } from "../model/filter";
  let {
    analysis,
    month,
    active,
    incomeTotal,
    expenseTotal,
    activitySummaryIncomplete,
    onSelect,
  }: {
    analysis: boolean;
    month: string;
    active: ActivityFlowFilter;
    incomeTotal: number;
    expenseTotal: number;
    activitySummaryIncomplete: boolean;
    onSelect: (flow: ActivityFlow) => void;
  } = $props();
  const flows = ["income", "expense"] as const;
</script>

{#if analysis}
  <h2 class="mt-2 font-semibold">
    {month}總收支
  </h2>
  <p class="mb-2 text-xs text-subtle">點選收入或支出查看明細</p>
  <div class="finance-panel divide-y divide-ink/10 !py-0">
    <div class="flex min-h-14 items-center justify-between gap-2 font-semibold">
      <span>結餘</span><span class="break-all text-xl tabular-nums"
        >{activitySummaryIncomplete
          ? "—"
          : formatCurrency(incomeTotal - expenseTotal)}</span
      >
    </div>
    {#each flows as kind (kind)}
      {@const amount = kind === "income" ? incomeTotal : expenseTotal}
      <button
        class="finance-row flex min-h-12 w-full items-center justify-between gap-2 text-sm hover:bg-ink/5"
        onclick={() => onSelect(kind)}
      >
        {kind === "income" ? "收入" : "支出"}
        <span
          class="break-all text-base font-semibold tabular-nums {kind ===
          'income'
            ? 'text-moss'
            : 'text-ink'}"
          >{activitySummaryIncomplete
            ? "—"
            : formatCurrency(kind === "income" ? amount : -amount)}</span
        >
      </button>
    {/each}
  </div>
{:else}
  <div class="mt-1 grid grid-cols-2 gap-1" role="group" aria-label="收支篩選">
    {#each flows as kind (kind)}
      {@const amount = kind === "income" ? incomeTotal : expenseTotal}
      <button
        class="min-w-0 rounded-lg p-2 text-center text-subtle aria-pressed:bg-card aria-pressed:text-ink aria-pressed:shadow-xs"
        aria-pressed={active === kind}
        onclick={() => onSelect(kind)}
      >
        <span class="block text-xs">{kind === "income" ? "收入" : "支出"}</span>
        <span class="block break-all text-lg font-semibold tabular-nums"
          >{activitySummaryIncomplete ? "—" : formatCurrency(amount)}</span
        >
      </button>
    {/each}
  </div>
{/if}
