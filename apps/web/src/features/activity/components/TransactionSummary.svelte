<script lang="ts">
  import type { Snippet } from "svelte";
  import type { ExchangeRateRow } from "@/data/assets/types";
  import type { ActivityItem } from "../model/types";
  import { activityDisplayAmount } from "../model/chart";
  import { activityStatusLabel, formatActivityDate } from "../model/list";
  import CategoryIcon from "./CategoryIcon.svelte";
  import CategoryBadge from "./CategoryBadge.svelte";
  import ActivityAmount from "./ActivityAmount.svelte";

  let {
    item,
    rates,
    exchangeRates,
    children,
  }: {
    item: ActivityItem;
    rates: Record<string, number>;
    exchangeRates?: ExchangeRateRow[];
    children: Snippet;
  } = $props();
  const amount = $derived(activityDisplayAmount(item));
</script>

<section
  class="rounded-2xl border border-ink/5 bg-gradient-to-b from-steel/8 to-paper/60 p-4 text-center [overflow-wrap:anywhere]"
>
  <div class="flex items-center justify-center gap-2">
    <CategoryIcon categoryId={item.categoryId} />
    <CategoryBadge
      label={item.category}
      categoryId={item.categoryId}
      ai={item.classificationSource === "ai"}
    />
  </div>
  <h3 class="mt-3 text-base font-semibold leading-snug">{item.title}</h3>
  <p
    class="mt-1 text-3xl font-semibold tracking-tight tabular-nums {item.excludedFromCalculation
      ? 'text-subtle line-through'
      : amount == null
        ? 'text-ink'
        : amount < 0
          ? 'text-coral'
          : item.source !== 'invoice'
            ? 'text-moss'
            : 'text-ink'}"
  >
    <ActivityAmount {item} {rates} {exchangeRates} detail />
  </p>
  <div
    class="mt-3 flex flex-wrap items-center justify-center gap-2 text-caption text-subtle"
  >
    <span>{formatActivityDate(item)}</span>
    {#if item.stalePending || item.status === "posted" || item.status === "pending" || (item.invoiceId && item.source !== "invoice")}
      <span
        class="rounded-full px-2 py-0.5 {item.status === 'pending'
          ? 'bg-coral/10 text-coral'
          : 'bg-steel/10 text-steel'}">{activityStatusLabel(item)}</span
      >
    {/if}
    {@render children()}
  </div>
</section>
