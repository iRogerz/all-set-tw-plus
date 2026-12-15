<script lang="ts">
  import AccountDisclosure from "./AccountDisclosure.svelte";
  import BrandIcon from "@/shared/ui/BrandIcon.svelte";
  import { ChevronRight } from "@lucide/svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { formatCurrency } from "@/shared/format/financial";
  import type {
    InvestmentRow,
    InvestmentTransactionRow,
  } from "@/data/investments/types";
  import type { SourceGroup } from "../model/investment-sources";
  import InvestmentHoldings from "./InvestmentHoldings.svelte";
  import InvestmentWorkspace from "./InvestmentWorkspace.svelte";
  let {
    groups,
    kind,
    positions,
    rateLookup,
    trades = [],
    tradesPending = false,
    tradesError = false,
  }: {
    groups: SourceGroup[];
    kind: "security" | "crypto";
    positions: InvestmentRow[];
    rateLookup: Readonly<Record<string, number>>;
    trades?: InvestmentTransactionRow[];
    tradesPending?: boolean;
    tradesError?: boolean;
  } = $props();
  const openSources = new SvelteSet<string>();
</script>

<div class="divide-y divide-ink/8">
  {#each groups as group (group.key)}
    {@const key = kind + ":" + group.key}
    {@const expanded = openSources.has(key)}
    <div>
      <button
        type="button"
        class="grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto_16px] items-center gap-2 py-2 text-left"
        aria-expanded={expanded}
        onclick={() =>
          expanded ? openSources.delete(key) : openSources.add(key)}
      >
        <BrandIcon source={group.key} />
        <span class="min-w-0">
          <strong class="block truncate text-sm">{group.label}</strong>
          <small class="mt-1 block text-caption text-subtle">
            {group.visibleCount} 筆持倉{group.hiddenCount
              ? " · 另有 " + group.hiddenCount + " 筆小額"
              : ""}{kind === "security" ? " · 交易紀錄" : ""}
          </small>
        </span>
        <strong
          class="text-right text-sm tabular-nums {group.totalTwd < 0
            ? 'text-coral'
            : 'text-steel'}">{formatCurrency(group.totalTwd)}</strong
        >
        <ChevronRight
          class="size-4 text-subtle transition-transform duration-200 motion-reduce:transition-none {expanded
            ? 'rotate-90'
            : ''}"
        />
      </button>
      <AccountDisclosure {expanded}>
        <div class="border-t border-ink/8 pb-2 pl-3">
          {#if kind === "security"}
            <InvestmentWorkspace
              positions={positions.filter(
                (row) => row.connectorId === group.key,
              )}
              rates={rateLookup}
              trades={trades.filter((row) => row.connectorId === group.key)}
              total={group.totalTwd}
              {tradesPending}
              {tradesError}
              compact
            />
          {:else}
            <InvestmentHoldings
              positions={positions.filter(
                (row) => row.connectorId === group.key,
              )}
              rates={rateLookup}
            />
          {/if}
        </div>
      </AccountDisclosure>
    </div>
  {/each}
</div>
