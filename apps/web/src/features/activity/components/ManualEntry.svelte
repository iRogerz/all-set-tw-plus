<script lang="ts">
  import { Dialog } from "bits-ui";
  import { Pencil } from "@lucide/svelte";
  import { useQueryClient } from "@tanstack/svelte-query";
  import {
    BANK_TRANSACTION_NOTE_MAX_LENGTH,
    MANUAL_TRANSACTION_DESCRIPTION_MAX_LENGTH,
    type ManualTransactionType,
    type ManualTransactionsRequest,
    type ManualTransactionsResponse,
  } from "@taiwan-fin-hub/shared";
  import type { ApiClient } from "@/shared/api/client";
  import { queryKeys } from "@/shared/api/query-keys";
  import { todayStr } from "@/shared/format/financial";

  let {
    api,
    categories,
    onSaved,
  }: {
    api: ApiClient;
    categories: { id: string; label: string }[];
    onSaved: (date: string, flow: "income" | "expense") => void;
  } = $props();
  const qc = useQueryClient();
  let open = $state(false),
    saving = $state(false),
    failed = $state(false);
  let externalId = "",
    date = $state(""),
    amount = $state<number>(),
    description = $state(""),
    categoryId = $state(""),
    note = $state("");
  let type = $state<ManualTransactionType>("expense");
  const transfer = $derived(type === "transfer_in" || type === "transfer_out");
  function changeOpen(next: boolean) {
    if (saving) return;
    if (next) {
      externalId = crypto.randomUUID();
      amount = undefined;
      date = todayStr();
      type = "expense";
      description = categoryId = note = "";
      failed = false;
    }
    open = next;
  }
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (saving || !amount || !description.trim()) return;
    saving = true;
    failed = false;
    try {
      await api.post<ManualTransactionsResponse>("/api/manual-transactions", {
        transactions: [
          {
            externalId,
            type,
            date,
            amount,
            description: description.trim(),
            categoryId: transfer || !categoryId ? undefined : categoryId,
            note: note.trim(),
          },
        ],
      } satisfies ManualTransactionsRequest);
      await Promise.all(
        [
          queryKeys.bank,
          queryKeys.summary,
          queryKeys.netWorthHistory,
          queryKeys.invoiceTransactionMappings,
        ].map((queryKey) => qc.invalidateQueries({ queryKey })),
      );
      open = false;
      onSaved(
        date,
        type === "income" || type === "transfer_in" ? "income" : "expense",
      );
    } catch {
      failed = true;
    } finally {
      saving = false;
    }
  }
</script>

<Dialog.Root bind:open={() => open, changeOpen}>
  <Dialog.Trigger
    aria-label="手動新增明細"
    class="fixed right-4 bottom-[calc(var(--mobile-tab-height)+var(--mobile-tab-inset)+1rem)] z-30 grid size-12 place-items-center rounded-full bg-steel-solid text-white shadow-lg md:bottom-24 xl:bottom-6"
    ><Pencil size={21} /></Dialog.Trigger
  >
  <Dialog.Portal>
    <Dialog.Overlay class="sheet-shade fixed inset-0 z-[70] bg-inverse/45" />
    <Dialog.Content
      class="finance-sheet fixed inset-x-0 bottom-0 z-[71] mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-2xl bg-card p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-ink shadow-2xl outline-none md:bottom-12 md:rounded-2xl"
    >
      <div class="flex items-center justify-between">
        <Dialog.Title class="text-lg font-semibold">手動記帳</Dialog.Title
        ><Dialog.Close class="min-h-11 text-subtle" disabled={saving}
          >取消</Dialog.Close
        >
      </div>
      <Dialog.Description class="mb-4 text-caption text-subtle"
        >帳戶 · 現金錢包。{transfer
          ? "現金轉入、轉出不計入收支。"
          : "僅記現金收支，銀行消費由同步帶入。"}</Dialog.Description
      >
      <form onsubmit={save}>
        <fieldset disabled={saving} class="grid min-w-0 grid-cols-2 gap-3">
          <label
            >類型<select bind:value={type}
              ><option value="expense">支出</option><option value="income"
                >收入</option
              ><option value="transfer_in">現金轉入</option><option
                value="transfer_out">現金轉出</option
              ></select
            ></label
          >
          <label
            >日期<span class="date-field"
              ><span aria-hidden="true">{date.replaceAll("-", "/")}</span><input
                aria-label="日期"
                type="date"
                required
                max={todayStr()}
                bind:value={date}
              /></span
            ></label
          >
          <label class="col-span-2"
            >金額（新台幣）<input
              type="number"
              inputmode="numeric"
              min="1"
              max="1000000000"
              step="1"
              required
              placeholder="0"
              bind:value={amount}
            /></label
          >
          <label class="col-span-2"
            >項目<input
              required
              maxlength={MANUAL_TRANSACTION_DESCRIPTION_MAX_LENGTH}
              placeholder="例如 午餐"
              bind:value={description}
            /></label
          >
          {#if !transfer}<label class="col-span-2"
              >分類<select bind:value={categoryId}
                ><option value="">自動分類</option
                >{#each categories as c (c.id)}<option value={c.id}
                    >{c.label}</option
                  >{/each}</select
              ></label
            >{/if}
          <label class="col-span-2"
            >備註<input
              placeholder="選填，可輸入 #標籤"
              maxlength={BANK_TRANSACTION_NOTE_MAX_LENGTH}
              bind:value={note}
            /></label
          >
          {#if failed}<p role="alert" class="col-span-2 text-coral">
              無法確認儲存結果，請在此重試。
            </p>{/if}
          <button
            disabled={!amount || !description.trim() || saving}
            class="col-span-2 mt-1 min-h-12 rounded-xl bg-steel-solid font-semibold text-white disabled:opacity-50"
            type="submit">{saving ? "儲存中…" : "儲存明細"}</button
          >
        </fieldset>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  label {
    min-width: 0;
    font-size: 0.875rem;
  }
  .date-field,
  input,
  select {
    display: block;
    width: 100%;
    min-width: 0;
    height: 2.75rem;
    margin-top: 0.25rem;
    border-radius: 0.625rem;
    background: var(--color-paper);
    padding: 0 0.625rem;
    font-size: 1rem;
    color: var(--color-ink);
  }
  /* iOS 的日期欄位有固有寬度，改由外層負責排版，整格仍可開啟原生選擇器。 */
  .date-field {
    position: relative;
    display: flex;
    align-items: center;
    overflow: hidden;
    font-variant-numeric: tabular-nums;
    font-size: clamp(0.875rem, 4vw, 1rem);
    white-space: nowrap;
  }
  .date-field:focus-within {
    outline: 2px solid var(--color-steel);
  }
  .date-field input {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 0;
    opacity: 0;
    cursor: pointer;
  }
  .date-field input::-webkit-calendar-picker-indicator {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    cursor: pointer;
  }
  @media (max-width: 340px) {
    fieldset > label {
      grid-column: 1/-1;
    }
  }
</style>
