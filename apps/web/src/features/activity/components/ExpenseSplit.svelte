<script lang="ts">
  import { Split, Plus, X, ChevronRight } from "@lucide/svelte";
  import {
    validParts,
    type ActivityItem,
    type ExpensePart,
  } from "@taiwan-fin-hub/shared";
  import CategoryIcon from "./CategoryIcon.svelte";
  let {
    item,
    categories,
    save,
  }: {
    item: ActivityItem;
    categories: { id: string; label: string }[];
    save: (amount: number, parts: ExpensePart[] | null) => Promise<void>;
  } = $props();
  const original = $derived(item.split?.originalAmount ?? item.amount!);
  const total = $derived(-original);
  let rows = $state<ExpensePart[]>([]);
  let open = $state(false),
    busy = $state(false),
    failed = $state(false),
    confirming = $state(false);
  const remaining = $derived(
    total - rows.slice(0, -1).reduce((s, r) => s + (r.amount || 0), 0),
  );
  const parts = $derived(
    rows.map((r, i) => ({
      ...r,
      category:
        categories.find((c) => c.id === r.categoryId)?.label ?? r.category,
      amount: i === rows.length - 1 ? remaining : r.amount,
    })),
  );
  function fresh(): ExpensePart {
    return {
      title: (item.split?.originalTitle ?? item.title).slice(0, 200),
      amount: 0,
      categoryId: item.categoryId ?? "other",
      category: item.category,
      memo: "",
    };
  }
  function start() {
    rows = item.split
      ? item.split.parts.map((p) => ({ ...p }))
      : [fresh(), fresh()];
    open = true;
    failed = confirming = false;
  }
  async function submit(restore = false) {
    if (busy || (!restore && !validParts(parts, original))) return;
    busy = true;
    failed = false;
    try {
      await save(original, restore ? null : parts);
      open = false;
    } catch {
      failed = true;
    } finally {
      busy = false;
    }
  }
</script>

<section class="border-b border-ink/10 py-3">
  <button
    type="button"
    class="flex min-h-11 w-full items-center gap-3 text-left font-semibold"
    onclick={() => (open && !busy ? (open = false) : !busy && start())}
    aria-expanded={open}
  >
    <Split size={19} class="text-steel" />帳務分割
    <span class="ml-auto text-sm text-steel"
      >{item.split
        ? item.split.parts.length + " 筆 · $" + total.toLocaleString()
        : "拆成多筆"}</span
    ><ChevronRight size={16} class={open ? "rotate-90" : ""} />
  </button>
  {#if item.split && !open}
    <p class="break-words text-caption text-subtle">
      {item.split.originalTitle} · 第 {item.split.index + 1} 筆　{item.split
        .parts[item.split.index].memo}
    </p>
  {/if}
  {#if open}
    <fieldset disabled={busy} class="grid min-w-0 gap-3">
      <p class="text-sm text-subtle">
        原支出 NT$ {total.toLocaleString()}，剩餘金額自動保留在最後一筆。標籤、交易備註及排除設定由整筆共用。
      </p>
      {#each rows as row, i}
        {@const last = i === rows.length - 1}
        <div class="grid min-w-0 gap-2 rounded-xl bg-steel/5 p-3">
          <div class="flex items-center gap-2 text-sm font-semibold">
            <CategoryIcon categoryId={row.categoryId} />{last
              ? "原始明細 · 餘額"
              : "分項 " + (i + 1)}
            {#if !last && rows.length > 2}<button
                class="ml-auto grid size-11 place-items-center"
                aria-label={"移除分項 " + (i + 1)}
                onclick={() => rows.splice(i, 1)}><X size={18} /></button
              >{/if}
          </div>
          <input
            aria-label={"名稱 " + (i + 1)}
            maxlength="200"
            bind:value={row.title}
          />
          <div class="grid grid-cols-2 items-center gap-2">
            <select aria-label={"分類 " + (i + 1)} bind:value={row.categoryId}>
              {#each categories.filter((c) => !["investment", "transfer"].includes(c.id)) as c}<option
                  value={c.id}>{c.label}</option
                >{/each}
            </select>
            {#if last}<strong
                class="text-right tabular-nums"
                class:text-coral={remaining <= 0}
                aria-live="polite">${remaining.toLocaleString()}</strong
              >
            {:else}<input
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
                aria-label={"分割金額 " + (i + 1)}
                placeholder="金額"
                value={row.amount || ""}
                oninput={(e) => (row.amount = Number(e.currentTarget.value))}
              />{/if}
          </div>
          <input
            aria-label={"分項備註 " + (i + 1)}
            placeholder="分項備註（選填）"
            maxlength="200"
            bind:value={row.memo}
          />
        </div>
      {/each}
      {#if remaining <= 0}<p role="alert" class="text-sm text-coral">
          原始明細至少須保留 1 元，請調整分項金額。
        </p>{/if}
      <button
        disabled={rows.length >= 20 || remaining < 2}
        class="flex min-h-11 items-center justify-center gap-1 text-steel"
        onclick={() => rows.splice(rows.length - 1, 0, fresh())}
        ><Plus size={17} />新增分項</button
      >
      {#if failed}<p role="alert" class="text-coral">
          無法儲存，請確認金額與分類，或重新載入明細。
        </p>{/if}
      <div class="grid grid-cols-2 gap-2">
        <button class="min-h-11" onclick={() => (open = false)}>取消</button
        ><button
          disabled={!validParts(parts, original)}
          class="min-h-11 rounded-xl bg-steel-solid font-semibold text-white disabled:opacity-40"
          onclick={() => submit()}>{busy ? "儲存中…" : "儲存分割"}</button
        >
      </div>
      {#if item.split}
        {#if confirming}<p class="text-sm">
            將移除所有分項與分項備註，保留原交易的分類、備註與標籤。
          </p>
          <button class="min-h-11" onclick={() => (confirming = false)}
            >保留分割</button
          >{/if}
        <button
          class="min-h-11 text-coral"
          onclick={() => (confirming ? submit(true) : (confirming = true))}
          >{confirming ? "確認還原" : "還原整筆"}</button
        >
      {/if}
    </fieldset>
  {/if}
</section>

<style>
  input,
  select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    background: var(--color-card);
    border-radius: 8px;
    padding: 0 10px;
    font-size: 16px;
  }
  input[type="number"] {
    text-align: right;
  }
</style>
