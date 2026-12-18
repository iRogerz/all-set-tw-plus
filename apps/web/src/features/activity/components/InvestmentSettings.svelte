<script lang="ts">
  import type { InvestmentAsset } from "@taiwan-fin-hub/shared";
  import { BANK_TRANSACTION_NOTE_MAX_LENGTH } from "@taiwan-fin-hub/shared";
  import {
    investmentSettings,
    withInvestmentSettings,
    type InvestmentSettings,
  } from "../model/investment-settings";
  let {
    note = "",
    sale,
    asset,
    busy,
    onSave,
  }: {
    note?: string;
    sale: boolean;
    asset: InvestmentAsset;
    busy: boolean;
    onSave: (note: string) => Promise<unknown>;
  } = $props();
  const settings = $derived(investmentSettings(note));
  let error = $state("");
  async function save(next: InvestmentSettings) {
    if (busy) return;
    error = "";
    try {
      const value = withInvestmentSettings(note, next);
      if (value.length > BANK_TRANSACTION_NOTE_MAX_LENGTH) {
        error = "備註長度不足，請先縮短備註。";
        return;
      }
      await onSave(value);
    } catch {
      error = "無法儲存投資設定，請稍後重試。";
    }
  }
</script>

<section
  class="grid gap-3 border-b border-ink/10 py-4 text-sm"
  aria-label="投資設定"
>
  <div class="flex items-center justify-between gap-3">
    <span class="font-semibold">投資種類</span>
    <select
      class="min-h-11 rounded-lg bg-paper px-3 text-base text-steel"
      aria-label="投資種類"
      disabled={busy}
      value={settings.asset ?? ""}
      onchange={(e) => {
        const value = e.currentTarget.value;
        e.currentTarget.value = settings.asset ?? "";
        void save({
          ...settings,
          asset: value ? (value as InvestmentAsset) : undefined,
        });
      }}
    >
      <option value="">自動（{asset}）</option>
      {#each ["股票", "加密貨幣", "其他"] as a}<option value={a}>{a}</option
        >{/each}
    </select>
  </div>
  <button
    type="button"
    role="switch"
    aria-label="計入投資統計"
    aria-checked={settings.included}
    disabled={busy}
    onclick={() => save({ ...settings, included: !settings.included })}
    class="flex min-h-11 items-center justify-between gap-4 text-left disabled:opacity-60"
  >
    <span
      ><span class="block font-semibold">計入投資統計</span><span
        class="mt-1 block text-caption text-subtle"
        >{settings.included
          ? sale
            ? "入帳列為投資回收"
            : "扣款列為投資投入"
          : "不影響日常收支設定"}</span
      ></span
    >
    <span
      class="flex h-7 w-12 shrink-0 items-center rounded-full p-1 {settings.included
        ? 'bg-steel-solid'
        : 'bg-ink/30'}"
      ><span
        class="size-5 rounded-full bg-white shadow-sm motion-safe:transition-transform {settings.included
          ? 'translate-x-5'
          : ''}"
      ></span></span
    >
  </button>
  {#if error}<p role="alert" class="text-caption text-coral">{error}</p>{/if}
</section>
