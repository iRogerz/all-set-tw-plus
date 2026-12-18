<script lang="ts">
  import { readProfit, withProfit } from "../model/investment-profit";
  import { formatCurrency } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  let {
    note = "",
    busy,
    onSave,
  }: {
    note?: string;
    busy: boolean;
    onSave: (note: string) => Promise<unknown>;
  } = $props();
  const saved = $derived(readProfit(note));
  let net = $state<number>(),
    cost = $state<number>(),
    editing = $state(false),
    error = $state(false);
  async function save(clear = false) {
    if (busy || (!clear && (cost == null || net == null))) return;
    try {
      await onSave(
        withProfit(note, clear ? undefined : { net: net!, cost: cost! }),
      );
      editing = false;
    } catch {
      error = true;
    }
  }
</script>

<section class="border-b border-ink/10 py-4">
  <div class="flex items-center justify-between gap-2">
    <strong>已實現損益</strong><span
      >{saved ? formatCurrency(saved.profit) : "待補成本"}</span
    >
    {#if !moneyState.hidden}<button
        class="min-h-11 text-sm text-steel"
        disabled={busy}
        onclick={() => {
          editing = !editing;
          error = false;
          net = saved?.net;
          cost = saved?.cost;
        }}>{editing ? "取消" : saved ? "編輯" : "記錄損益"}</button
      >{/if}
  </div>
  {#if editing && !moneyState.hidden}
    <form
      class="grid gap-3 text-sm"
      onsubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p class="text-caption text-subtle">
        填寫本次實際賣出的部分。若只是提領，或已在其他筆記錄過這次賣出，請留空。資料會存入交易備註。
      </p>
      <label class="grid gap-1"
        >賣出淨額（台幣，已扣費稅）<input
          type="number"
          inputmode="decimal"
          required
          min="0"
          step="0.01"
          bind:value={net}
          class="rounded-xl bg-paper p-3 text-base"
        /></label
      >
      <label class="grid gap-1"
        >對應買入成本（台幣，含買入費用）<input
          type="number"
          inputmode="decimal"
          required
          min="0"
          step="0.01"
          bind:value={cost}
          class="rounded-xl bg-paper p-3 text-base"
        /></label
      >
      {#if net != null && cost != null}<p>
          本次損益 {formatCurrency(net - cost)}
        </p>{/if}
      {#if error}<p role="alert" class="text-coral">
          儲存失敗，請檢查金額、備註長度或稍後重試。
        </p>{/if}
      <div class="flex justify-end gap-3">
        {#if saved}<button
            type="button"
            class="text-coral"
            disabled={busy}
            onclick={() => save(true)}>移除損益</button
          >{/if}
        <button
          class="rounded-xl bg-steel-solid px-4 py-3 text-white"
          disabled={busy}>儲存損益</button
        >
      </div>
    </form>
  {/if}
</section>
