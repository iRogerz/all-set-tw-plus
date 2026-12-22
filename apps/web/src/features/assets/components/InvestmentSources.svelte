<script lang="ts">
  import AccountDisclosure from "./AccountDisclosure.svelte";
  import BrandIcon from "@/shared/ui/BrandIcon.svelte";
  import { ChevronRight } from "@lucide/svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { formatCurrency } from "@/shared/format/financial";
  import type { InvestmentRow } from "@/data/investments/types";
  import type { groupInvestmentPositions } from "@/data/investments/holding-groups";
  type SourceGroup = ReturnType<typeof groupInvestmentPositions>[number];
  import InvestmentHoldings from "./InvestmentHoldings.svelte";

  let {
    groups,
    kind,
    positions,
    rateLookup,
  }: {
    groups: SourceGroup[];
    kind: "security" | "crypto";
    positions: InvestmentRow[];
    rateLookup: Readonly<Record<string, number>>;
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
        class="finance-row grid min-h-[60px] w-full {groups.length > 1
          ? 'grid-cols-[auto_minmax(0,1fr)_auto_16px]'
          : 'grid-cols-[auto_minmax(0,1fr)_16px]'} items-center gap-2 py-2 text-left"
        aria-expanded={expanded}
        onclick={() =>
          expanded ? openSources.delete(key) : openSources.add(key)}
      >
        <BrandIcon source={group.key} />
        <span class="min-w-0">
          <strong class="block truncate text-base font-medium"
            >{group.label}</strong
          >
          {#if group.hiddenCount}<small class="block text-sm text-subtle"
              >另有 {group.hiddenCount} 筆小額</small
            >{/if}
        </span>
        {#if groups.length > 1}<strong
            class="text-right text-base tabular-nums {group.totalTwd < 0
              ? 'text-coral'
              : 'text-ink'}">{formatCurrency(group.totalTwd)}</strong
          >
        {/if}<ChevronRight
          class="size-4 text-subtle transition-transform duration-200 ease-out motion-reduce:transition-none {expanded
            ? 'rotate-90'
            : ''}"
        />
      </button>
      <AccountDisclosure {expanded}>
        <div class="border-t border-ink/8 pb-2 pl-3">
          <InvestmentHoldings
            positions={positions.filter((row) => row.connectorId === group.key)}
            rates={rateLookup}
          />
        </div>
      </AccountDisclosure>
    </div>
  {/each}
</div>
