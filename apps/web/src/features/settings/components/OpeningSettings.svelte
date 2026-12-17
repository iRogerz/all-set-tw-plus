<script lang="ts">
  import { Dialog } from "bits-ui";
  import { ChartNoAxesCombined, ChevronRight } from "@lucide/svelte";
  import {
    createQuery,
    createMutation,
    useQueryClient,
  } from "@tanstack/svelte-query";
  import type { InvestmentOpening } from "@taiwan-fin-hub/shared";
  import { INVESTMENT_START } from "@taiwan-fin-hub/shared";
  import { openingQuery } from "@/data/investments/queries";
  import type { ApiClient } from "@/shared/api/client";

  let { api }: { api: ApiClient } = $props();
  const keys = { 股票: "stock", 加密貨幣: "crypto", 其他: "other" } as const;
  let open = $state(false);
  const opening = createQuery(() => ({ ...openingQuery(api), enabled: open }));
  $effect(() => {
    if (open && !draft && opening.data && !opening.isFetching)
      draft = { ...opening.data };
  });
  const qc = useQueryClient();
  let draft = $state<InvestmentOpening>();
  const save = createMutation(() => ({
    mutationFn: (body: InvestmentOpening) =>
      api.put<InvestmentOpening>("/api/investment-opening", body),
    onSuccess: (data) => {
      qc.setQueryData(openingQuery(api).queryKey, data);
      open = false;
      draft = undefined;
    },
  }));
</script>

<Dialog.Root
  bind:open
  onOpenChange={(next) => {
    if (!next) draft = undefined;
    else save.reset();
  }}
>
  <Dialog.Trigger
    class="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left md:rounded-xl md:bg-card"
    disabled={save.isPending}
  >
    <span
      class="flex size-9 items-center justify-center rounded-full bg-steel/10 text-steel"
      ><ChartNoAxesCombined class="size-5" /></span
    >
    <span class="flex-1"
      ><span class="block font-semibold">投資設定</span><span
        class="block text-caption text-subtle">設定期初投入</span
      ></span
    >
    <ChevronRight size={16} class="text-steel" />
  </Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-[70] bg-inverse/45" />
    <Dialog.Content
      class="fixed inset-x-0 bottom-0 z-[71] mx-auto max-h-[88dvh] max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl bg-card p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-ink shadow-2xl outline-none md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-2xl"
    >
      <div class="mb-3 flex items-center justify-between">
        <Dialog.Title class="text-lg font-semibold">設定期初投入</Dialog.Title>
        <Dialog.Close class="min-h-11 px-2 text-steel" disabled={save.isPending}
          >取消</Dialog.Close
        >
      </div>
      <Dialog.Description class="mb-3 text-caption leading-relaxed text-subtle"
        >填入 {INVESTMENT_START} 前已投入減已回收的金額（台幣），可填負數。只調整「全部期間」的淨投入，不影響持倉、損益或當月收支。</Dialog.Description
      >
      {#if draft}
        <form
          class="mb-3 grid gap-2 border-b border-ink/10 pb-3"
          onsubmit={(e) => {
            e.preventDefault();
            if (draft && !save.isPending) save.mutate({ ...draft });
          }}
        >
          {#each Object.entries(keys) as [name, key]}
            <label class="flex items-center justify-between gap-3 text-sm"
              >{name}<input
                aria-label={name + "期初淨投入"}
                class="min-h-11 w-3/5 rounded-lg bg-paper px-3 text-right text-base tabular-nums"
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
      {:else if opening.isError}
        <button
          class="min-h-11 text-sm text-coral"
          onclick={() => void opening.refetch()}
          >載入期初設定失敗，點此重試</button
        >
      {:else}
        <p role="status" class="text-caption text-subtle">載入期初投入中…</p>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
