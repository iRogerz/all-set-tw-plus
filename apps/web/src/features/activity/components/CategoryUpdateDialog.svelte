<script lang="ts">
  import { onMount, untrack } from "svelte";
  import {
    categoryGroup,
    matchesCompoundRule,
    readCompoundRule,
    type CompoundRule,
  } from "@taiwan-fin-hub/shared";
  import type { BankTransactionRow } from "@/data/bank/types";
  import Button from "@/shared/ui/Button.svelte";
  import RuleConditions from "@/shared/ui/RuleConditions.svelte";
  import Input from "@/shared/ui/Input.svelte";
  import { formatCurrency } from "@/shared/format/financial";
  import CategoryIcon from "./CategoryIcon.svelte";
  import type {
    CategoryUpdateInput,
    PendingCategoryUpdate,
  } from "../model/types";
  let {
    update,
    categories,
    transactions,
    submitting,
    failed,
    onCancel,
    onSubmit,
  }: {
    update: PendingCategoryUpdate;
    categories: Record<string, string>;
    transactions: BankTransactionRow[];
    submitting: boolean;
    failed: boolean;
    onCancel: () => void;
    onSubmit: (input: CategoryUpdateInput) => void;
  } = $props();
  const original = untrack(() =>
    transactions.find((t) => t.id === update.item.transactionId)!,
  );
  let category = $state(untrack(() => update.categoryId));
  let query = $state("");
  let editing = $state(false);
  let panel: HTMLDialogElement;
  let content: HTMLDivElement;
  onMount(() => panel.showModal());
  let rule = $state<CompoundRule>({
    text: original.description || original.counterparty || "",
    mode: "equals",
    currency: original.currency,
    connectorId: original.connectorId,
    accountId: original.accountId,
    direction: original.amount < 0 ? "expense" : "income",
    min: Math.abs(original.amount),
    max: Math.abs(original.amount),
  });
  const pattern = $derived(JSON.stringify(rule));
  const valid = $derived(readCompoundRule(pattern));
  const matches = $derived(
    valid ? transactions.filter((t) => matchesCompoundRule(valid, t)) : [],
  );
  const includesOriginal = $derived(matches.some((t) => t.id === original.id));
  const options = $derived(
    Object.entries(categories).filter(([, label]) =>
      label.includes(query.trim()),
    ),
  );
  const recent = $derived(
    [
      ...new Set(
        transactions
          .filter((t) => t.classification?.source === "override")
          .map((t) => t.classification?.categoryId),
      ),
    ]
      .filter((id): id is string => !!id && !!categories[id])
      .slice(0, 4),
  );
  function submit() {
    onSubmit({
      transactionId: original.id,
      categoryId: category,
      addRule: editing,
      pattern,
      operator: "compound",
    });
  }
</script>

{#snippet tile(id: string)}
  <button
    type="button"
    aria-pressed={id === category}
    class="grid min-w-0 justify-items-center gap-1 rounded-xl border py-2 text-caption {id ===
    category
      ? 'border-steel/30 bg-steel/10 font-semibold text-steel'
      : 'border-transparent hover:bg-paper'}"
    onclick={() => (category = id)}
  >
    <CategoryIcon categoryId={id} /><span class="max-w-full truncate"
      >{categories[id]}</span
    >
  </button>
{/snippet}
<dialog
  bind:this={panel}
  aria-labelledby="category-title"
  oncancel={(e) => {
    e.preventDefault();
    if (!submitting) onCancel();
  }}
  class="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-md rounded-t-3xl bg-card text-ink shadow-xl backdrop:bg-inverse/45 md:inset-y-0 md:my-auto md:rounded-3xl"
>
  <div class="flex max-h-[90dvh] flex-col">
    <header class="border-b border-ink/10 px-5 py-4">
      <div class="flex items-center justify-between gap-2">
        <h2 id="category-title" class="text-lg font-semibold">
          {editing ? "自動分類規則" : "選擇分類"}
        </h2>
        <button
          class="text-sm font-medium text-steel"
          disabled={submitting}
          onclick={onCancel}>取消</button
        >
      </div>
      <p class="mt-1 truncate text-sm text-subtle">
        {original.description} · {formatCurrency(
          original.amount,
          original.currency,
        )} → {categories[category]}
      </p>
    </header>
    <div
      bind:this={content}
      class="min-h-0 overflow-y-auto overscroll-contain px-5 py-4"
      inert={submitting}
    >
      {#if !editing}
        <Input
          type="search"
          aria-label="搜尋分類"
          placeholder="搜尋分類"
          bind:value={query}
        />
        {#if recent.length && !query}
          <h3 class="mt-4 text-caption font-semibold text-subtle">最近使用</h3>
          <div class="mt-1 grid grid-cols-4 gap-1">
            {#each recent as id}{@render tile(id)}{/each}
          </div>
        {/if}
        <h3 class="mt-4 text-caption font-semibold text-subtle">所有分類</h3>
        <div class="mt-1 grid grid-cols-4 gap-1">
          {#each options as [id]}{@render tile(id)}{:else}<p
              class="col-span-4 py-6 text-center text-sm text-subtle"
            >
              找不到符合的分類
            </p>{/each}
        </div>
      {:else}
        <RuleConditions bind:rule transaction={original} />
        <section class="mt-4 rounded-2xl bg-paper p-3 text-sm">
          <h3 class="font-semibold">
            已載入的交易中有 {matches.length} 筆符合
          </h3>
          <p class="mt-1 text-caption text-subtle">
            {rule.fromDate
              ? `自 ${rule.fromDate} 起比對。`
              : "比對全部歷史與未來交易。"}其他手動分類優先保留。
          </p>
          <div class="mt-2 max-h-52 overflow-auto">
            {#each matches as t}
              <div
                class="flex flex-wrap items-center justify-between gap-1 border-t border-ink/10 py-2"
              >
                <span>{t.postedDate ?? t.authorizedAt?.slice(0, 10)}</span>
                <strong class="tabular-nums"
                  >{formatCurrency(t.amount, t.currency)}</strong
                >
                <p class="w-full truncate text-caption text-subtle">
                  {t.description} · {categoryGroup(
                    t.classification?.label ?? "未分類",
                  )}{t.id !== original.id &&
                  t.classification?.source === "override"
                    ? "（保留手動分類）"
                    : ""}
                </p>
              </div>
            {/each}
          </div>
        </section>
      {/if}
    </div>
    <footer
      class="border-t border-ink/10 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {#if failed}<p role="alert" class="mb-2 text-sm text-coral">
          儲存未完成，請重新確認分類及規則。
        </p>{/if}
      {#if editing}
        {#if !valid || !includesOriginal}<p class="mb-2 text-sm text-coral">
            {valid ? "條件未涵蓋本筆交易" : "請確認名稱、金額及日期範圍"}
          </p>{/if}
        <div class="flex gap-2">
          <Button
            disabled={submitting}
            variant="secondary"
            onclick={() => (editing = false)}>上一步</Button
          >
          <Button
            class="flex-1"
            variant="primary"
            disabled={submitting || !includesOriginal}
            onclick={submit}>儲存規則（{matches.length} 筆符合）</Button
          >
        </div>
      {:else}
        <div class="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={submitting} onclick={submit}
            >只改這筆</Button
          >
          <Button
            variant="primary"
            disabled={submitting}
            onclick={() => {
              content.scrollTop = 0;
              editing = true;
            }}>建立自動規則</Button
          >
        </div>
      {/if}
    </footer>
  </div>
</dialog>

<style>
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] {
      animation: enter 0.2s ease-out;
    }
    @keyframes enter {
      from {
        transform: translateY(20px);
        opacity: 0;
      }
    }
  }
</style>
