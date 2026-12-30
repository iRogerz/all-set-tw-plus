<script lang="ts">
  import { visibleNote } from "../model/investment-settings";
  import { StickyNote, Sparkles } from "@lucide/svelte";
  import type { Snippet } from "svelte";
  import type { ExchangeRateRow } from "@/data/assets/types";
  import { activityDisplayAmount } from "../model/chart";
  import { formatActivityTime, activityStatusLabel } from "../model/list";
  import type { ActivityItem } from "../model/types";
  import CategoryIcon from "./CategoryIcon.svelte";
  import ActivityAmount from "./ActivityAmount.svelte";
  import SearchHighlight from "./SearchHighlight.svelte";
  const dateId = $props.id();
  let {
    items,
    dateKey,
    submittedSearch,
    searching,
    sourceLabel,
    openDetail,
    invoiceLineMatches,
    rateValues,
    exchangeRates,
  }: {
    items: ActivityItem[];
    dateKey?: string;
    submittedSearch: string;
    searching: boolean;
    sourceLabel: (item: ActivityItem, includeInvoice?: boolean) => string;
    openDetail: (item: ActivityItem) => void;
    invoiceLineMatches: Snippet<[ActivityItem]>;
    rateValues: Record<string, number>;
    exchangeRates?: ExchangeRateRow[];
  } = $props();
  const compact = $derived(dateKey !== undefined);
  const weekday = $derived(
    dateKey ? "週" + "日一二三四五六"[new Date(dateKey).getUTCDay()] : "",
  );
</script>

<div class="ledger-rows" class:dated={compact}>
  {#if dateKey}<span class="sr-only" id={dateId}>{dateKey}</span>{/if}
  {#each items as item (item.source + "-" + item.id)}{@const amount =
      activityDisplayAmount(item)}{@const time = compact
      ? null
      : formatActivityTime(item)}{@const status = compact
      ? item.status === "pending"
        ? item.stalePending
          ? "逾期未入帳"
          : "待入帳"
        : null
      : item.status === "posted" &&
          !(item.invoiceId && item.source !== "invoice")
        ? null
        : activityStatusLabel(item)}
    <button
      aria-describedby={dateKey && !item.matchedInvoiceLines?.length
        ? dateId
        : undefined}
      aria-label={item.matchedInvoiceLines?.length
        ? undefined
        : `查看 ${item.title} 活動詳情`}
      class={`relative grid min-h-[66px] max-md:min-h-14 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 py-2.5 text-left transition-colors hover:bg-ink/3 active:bg-steel/10 motion-reduce:transition-none ${item.excludedFromCalculation ? "bg-ink/[0.025]" : ""}`}
      onclick={() => openDetail(item)}
    >
      {#if item.matchedInvoiceLines?.length}
        {@render invoiceLineMatches(item)}
      {/if}
      <div class="flex min-w-0 items-center gap-2.5">
        {#if dateKey !== undefined}
          <span
            class="w-10 shrink-0 text-center text-xs font-medium tabular-nums text-subtle"
          >
            {#if dateKey}
              <time datetime={dateKey} class="block">
                <span class="block text-sm leading-6 text-ink"
                  >{dateKey.slice(5).replace("-", "/")}</span
                >
                <span class="mt-0.5 block leading-5">{weekday}</span>
              </time>
            {:else}—{/if}
          </span>
        {/if}
        <CategoryIcon categoryId={item.categoryId} {compact} />
        <div class="min-w-0">
          <p
            class={item.matchedInvoiceLines?.length
              ? "truncate text-[0.8125rem] text-subtle"
              : "truncate text-base font-semibold max-md:font-medium"}
          >
            <SearchHighlight text={item.title} query={submittedSearch} />
          </p>
          {#if searching && item.searchText
              ?.toLowerCase()
              .includes(submittedSearch.toLowerCase()) && !item.title
              .toLowerCase()
              .includes(submittedSearch.toLowerCase())}
            <p class="mt-1 truncate text-[0.8125rem] text-subtle">
              <SearchHighlight text={item.searchText} query={submittedSearch} />
            </p>
          {/if}
          {#if compact}
            <p
              class="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] leading-5 text-subtle"
            >
              <span class="max-w-[60%] shrink-0 truncate"
                >{item.category || "未分類"}</span
              >
              <span aria-hidden="true">·</span>
              <span class="truncate"
                >{item.manual ? "現金" : sourceLabel(item, false)}</span
              >
            </p>
          {:else}
            {#if visibleNote(item.note)}<p
                class="mt-0.5 flex min-w-0 items-center gap-1 text-[0.8125rem] text-subtle"
              >
                <StickyNote aria-label="備註" class="size-3.5 shrink-0" /><span
                  class="truncate"
                  ><SearchHighlight
                    text={visibleNote(item.note)}
                    query={submittedSearch}
                  /></span
                >
              </p>{/if}
            <div
              class="mt-0.5 flex min-w-0 items-center gap-1 text-[0.8125rem] text-subtle"
            >
              {#if item.category}
                <span class="max-w-[45%] shrink-0 truncate font-medium"
                  >{item.category}</span
                >
                {#if item.classificationSource === "ai"}<Sparkles
                    aria-label="AI 自動分類"
                    class="size-3 shrink-0 text-steel"
                  />{/if}
                <span aria-hidden="true">·</span>
              {/if}
              <span class="truncate"
                >{#if item.split}分割 {item.split.index + 1}/{item.split.parts
                    .length} ·
                {/if}{item.cashWithdrawal
                  ? "已轉入現金錢包 · "
                  : ""}{item.institutionName ??
                  sourceLabel(item)}{item.accountName
                  ? ` · ${item.accountName}`
                  : ""}</span
              >
            </div>
          {/if}
        </div>
      </div>
      <div class="min-w-0 max-w-[40vw] text-right [overflow-wrap:anywhere]">
        <p
          class={item.matchedInvoiceLines?.length
            ? "flex flex-wrap justify-end gap-x-1 text-[0.8125rem] text-subtle tabular-nums"
            : `break-words text-base leading-5 font-semibold tabular-nums ${item.excludedFromCalculation ? "text-subtle line-through" : (amount ?? 0) < 0 ? "text-coral" : item.source !== "invoice" ? "text-moss" : ""}`}
        >
          {#if item.matchedInvoiceLines?.length}<span>活動總額</span>{/if}
          <ActivityAmount {item} rates={rateValues} {exchangeRates} {compact} />
        </p>
        {#if time || status}<p
            class="mt-0.5 flex flex-wrap items-center justify-end gap-x-1.5 text-[0.8125rem] tabular-nums text-subtle"
          >
            {#if time}<span>{time}</span>{/if}
            {#if status}<span
                class={item.status === "pending"
                  ? "font-medium text-amber-700 dark:text-amber-300"
                  : item.invoiceId && item.source !== "invoice"
                    ? "text-steel"
                    : ""}>{status}</span
              >{/if}
          </p>{/if}
      </div>
    </button>{/each}
</div>

<style>
  .dated {
    --divider-start: 5.5rem;
  }
  :global(.ledger-rows.dated) + .dated > button:first-of-type::before,
  .ledger-rows > button + button::before {
    content: "";
    position: absolute;
    inset: 0 0 auto var(--divider-start, 2.875rem);
    height: 1px;
    background: color-mix(in srgb, var(--color-ink) 8%, transparent);
  }
</style>
