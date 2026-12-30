<script lang="ts">
  import { ChevronDown } from "@lucide/svelte";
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
    onCategory,
    children,
  }: {
    item: ActivityItem;
    rates: Record<string, number>;
    exchangeRates?: ExchangeRateRow[];
    onCategory?: () => void;
    children: Snippet;
  } = $props();
  const amount = $derived(activityDisplayAmount(item));
</script>

<section
  class="rounded-2xl border border-ink/5 bg-gradient-to-b from-steel/8 to-paper/60 p-4 text-center [overflow-wrap:anywhere]"
>
  {#snippet badge()}
    <CategoryIcon categoryId={item.categoryId} />
    <CategoryBadge
      label={item.category}
      categoryId={item.categoryId}
      ai={item.classificationSource === "ai"}
    />
  {/snippet}
  {#if onCategory}
    <button
      type="button"
      class="finance-row mx-auto flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-card py-1 pl-1 pr-3 shadow-xs ring-1 ring-ink/5 hover:bg-ink/5"
      aria-label="選擇交易分類"
      onclick={onCategory}
      >{@render badge()}<ChevronDown
        class="size-4 shrink-0 text-steel"
        aria-hidden="true"
      /></button
    >
  {:else}
    <div class="flex items-center justify-center gap-2">{@render badge()}</div>
  {/if}
  <h3 class="mt-3 text-base font-semibold leading-snug">{item.title}</h3>
  {#if item.institutionName || item.accountName || item.split || item.cashWithdrawal}
    <p class="mt-1 text-caption text-subtle md:hidden">
      {[
        item.institutionName,
        item.accountName !== item.institutionName ? item.accountName : null,
        item.split
          ? `分割 ${item.split.index + 1}/${item.split.parts.length}`
          : null,
        item.cashWithdrawal ? "已轉入現金錢包" : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  {/if}
  <p
    class="mt-1.5 text-[clamp(1.45rem,7vw,1.875rem)] leading-tight font-semibold tracking-tight tabular-nums {item.excludedFromCalculation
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
