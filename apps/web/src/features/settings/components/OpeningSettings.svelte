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

  import { moneyState } from "@/shared/state/money-visibility.svelte";
  let { api }: { api: ApiClient } = $props();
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
</script>

<section aria-label="投資設定" class="finance-panel">
  <div class="flex items-center justify-between gap-2 text-caption">
    <h2 class="text-base font-semibold">投資設定</h2>
    <button
      type="button"
      class="min-h-11 font-semibold text-steel"
      disabled={save.isPending ||
        !opening.data ||
        moneyState.hidden ||
        opening.isError}
      onclick={() => {
        if (!opening.data || moneyState.hidden) return;
        save.reset();
        draft = draft ? undefined : { ...opening.data };
      }}>{draft ? "取消" : "設定期初投入"}</button
    >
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
        填入 {INVESTMENT_START} 前已投入減已回收的金額（台幣），可填負數。只調整「全部期間」的淨投入，不影響持倉、損益或當月收支。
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
  {#if opening.isError}
    <button
      class="min-h-11 text-sm text-coral"
      onclick={() => void opening.refetch()}>載入期初設定失敗，點此重試</button
    >
  {:else if opening.isPending}
    <p role="status" class="text-caption text-subtle">載入期初投入中…</p>
  {:else if moneyState.hidden}
    <p class="text-caption text-subtle">
      金額已隱藏，請先在首頁顯示金額再編輯。
    </p>
  {:else if !draft}
    <p class="text-caption text-subtle">
      設定股票、加密貨幣及其他投資的期初淨投入。
    </p>
  {/if}
</section>
