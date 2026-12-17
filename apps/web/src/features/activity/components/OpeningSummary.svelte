<script lang="ts">
  import {
    createQuery,
    createMutation,
    useQueryClient,
  } from "@tanstack/svelte-query";
  import type { InvestmentOpening } from "@taiwan-fin-hub/shared";
  import { INVESTMENT_START } from "@taiwan-fin-hub/shared";
  import { openingQuery } from "@/data/investments/queries";
  import type { ApiClient } from "@/shared/api/client";
  import { formatCurrency } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import type {
    AssetFilter,
    cumulativeInvestments,
  } from "../model/investment-report";
  let {
    api,
    selectedAsset,
    selectedMonth,
    cumulative,
    historyPending,
    failed,
  }: {
    api: ApiClient;
    selectedAsset: AssetFilter;
    selectedMonth: string;
    cumulative: ReturnType<typeof cumulativeInvestments>;
    historyPending: boolean;
    failed: boolean;
  } = $props();
  const keys = { 股票: "stock", 加密貨幣: "crypto", 其他: "other" } as const;
  const opening = createQuery(() => openingQuery(api));
  const qc = useQueryClient();
  let draft = $state<InvestmentOpening>();
  const save = createMutation(() => ({
    mutationFn: (body: InvestmentOpening) =>
      api.put<InvestmentOpening>("/api/investment-opening", body),
    onSuccess: (data) => {
      qc.setQueryData(openingQuery(api).queryKey, data);
      draft = undefined;
    },
  }));
  const base = $derived(
    opening.data
      ? selectedAsset === "全部"
        ? opening.data.stock + opening.data.crypto + opening.data.other
        : opening.data[keys[selectedAsset]]
      : 0,
  );
</script>

<section aria-label="累計投資" class="mt-3 rounded-xl bg-steel/5 px-3 pb-3">
  <div class="flex items-center justify-between gap-2 text-caption">
    <span class="text-subtle">累計至 {selectedMonth.replace("-", " / ")}</span>
    {#if opening.data && !moneyState.hidden}<button
        type="button"
        class="min-h-11 font-semibold text-steel"
        disabled={save.isPending}
        onclick={() => {
          save.reset();
          draft = draft ? undefined : { ...opening.data! };
        }}>{draft ? "取消" : "設定期初投入"}</button
      >{:else}<span class="h-11"></span>{/if}
  </div>
  {#if draft && !moneyState.hidden}
    <form
      class="mb-3 grid gap-2 border-b border-ink/10 pb-3"
      onsubmit={(e) => {
        e.preventDefault();
        if (draft && !save.isPending) save.mutate({ ...draft });
      }}
    >
      <p class="text-caption leading-relaxed text-subtle">
        填入 {INVESTMENT_START} 前已投入減已回收的金額（台幣），可填負數。只調整累計淨投入，不影響持倉、損益或當月收支。
      </p>
      {#each Object.entries(keys) as [name, key]}
        <label class="flex items-center justify-between gap-3 text-sm"
          >{name}<input
            aria-label={name + "期初淨投入"}
            class="min-h-11 w-3/5 rounded-lg bg-card px-3 text-right text-base tabular-nums"
            required
            type="number"
            step="1"
            min="-1000000000000"
            max="1000000000000"
            disabled={save.isPending}
            bind:value={draft[key]}
          /></label
        >
      {/each}
      {#if save.isError}<p role="alert" class="text-caption text-coral">
          儲存失敗，請重試。
        </p>{/if}
      <button
        class="min-h-11 rounded-lg bg-steel text-sm font-semibold text-white"
        disabled={save.isPending}>儲存期初投入</button
      >
    </form>
  {/if}
  {#if failed || opening.isError}<p class="text-caption text-coral">
      資料不完整，暫不顯示累計。
    </p>
  {:else if historyPending || opening.isPending}<p
      class="text-caption text-subtle"
    >
      載入歷史紀錄中…
    </p>
  {:else}
    <dl class="grid grid-cols-2 gap-3">
      {#each [["累計淨投入", cumulative.missing ? null : base + cumulative.net], ["累計已實現損益", cumulative.recorded ? cumulative.profit : null], ["期間投入", cumulative.missing ? null : cumulative.invested], ["期間回收", cumulative.missing ? null : cumulative.returned]] as const as [label, value], i}
        <div>
          <dt class="text-caption text-subtle">{label}</dt>
          <dd
            class="break-all tabular-nums {i < 2
              ? 'font-bold text-lg'
              : 'font-medium text-sm'}"
          >
            {value === null ? "—" : formatCurrency(value)}
          </dd>
        </div>
      {/each}
    </dl>
    <p class="mt-2 text-caption leading-relaxed text-subtle">
      自 {INVESTMENT_START} 起 · 期初淨投入 {formatCurrency(base)}<br
      />損益只含已填成本的 {cumulative.recorded} 筆。{cumulative.unpriced
        ? "另有 " + cumulative.unpriced + " 筆未填。"
        : ""}
    </p>
    {#if cumulative.missing}<p class="text-caption text-coral">
        缺少匯率，暫不顯示資金合計。
      </p>{/if}
  {/if}
</section>
