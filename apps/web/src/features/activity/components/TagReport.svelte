<script lang="ts">
  import { ChevronDown, Hash, Tags } from "@lucide/svelte";
  import { BANK_TRANSACTION_NOTE_MAX_LENGTH } from "@taiwan-fin-hub/shared";
  import { tagExpensesQuery } from "@/data/activity/queries";
  import { createQuery, useQueryClient } from "@tanstack/svelte-query";
  import { queryKeys } from "@/shared/api/query-keys";
  import type { ApiClient } from "@/shared/api/client";
  import { formatCurrency } from "@/shared/format/financial";
  import { activityDateKey } from "../model/list";
  import type { ActivityItem } from "../model/types";
  import {
    tagTotals,
    validTag,
    changeTag,
    isInvestmentTag,
  } from "../model/tags";

  import ActivityAmount from "./ActivityAmount.svelte";
  import TagEditor from "./TagEditor.svelte";
  let {
    api,
    items,

    rates,
  }: {
    api: ApiClient;
    items: ActivityItem[];

    rates: Record<string, number>;
  } = $props();
  const qc = useQueryClient();

  let selected = $state("");
  let edit = $state("");
  let manage = $state(false);
  let draft = $state("");
  let busy = $state(false);
  let error = $state("");
  const extras = createQuery(() => tagExpensesQuery(api));
  const groups = $derived(tagTotals(items, rates, extras.data));
  const names = $derived(groups.map((g) => g.name));
  function toggle(name: string) {
    selected = selected === name ? "" : name;
    edit = "";
    manage = false;
    error = "";
  }
  async function save(item: ActivityItem, note: string) {
    if (!item.transactionId || note.length > BANK_TRANSACTION_NOTE_MAX_LENGTH)
      throw new Error("無法儲存");
    const id = encodeURIComponent(item.transactionId);
    const [fresh] = await api.get<{ note?: string }[]>(
      "/api/bank/transactions?ids=" + id,
    );
    if (!fresh || (fresh.note ?? "") !== (item.note ?? ""))
      throw new Error("備註已變更");
    await api.put("/api/bank/transactions/" + id + "/note", { note });
  }
  async function apply(
    group: ReturnType<typeof tagTotals>[number],
    name: string,
  ) {
    const { rows, extras: independent } = group;
    const next = name.trim();
    if (
      busy ||
      next === selected ||
      (next && (!validTag(next) || isInvestmentTag(next)))
    )
      return;
    if (
      !window.confirm(
        "確定將全部月份的 " +
          (rows.length + independent.length) +
          " 筆「#" +
          selected +
          "」" +
          (next ? "改為「#" + next + "」" : "移除") +
          "？交易和其他備註都會保留。" +
          (!next && independent.length
            ? "會一併刪除 " + independent.length + " 筆僅計入此標籤的獨立支出。"
            : ""),
      )
    )
      return;
    busy = true;
    error = "";
    try {
      for (const row of rows)
        await save(row, changeTag(row.note ?? "", selected, next));
      for (const entry of independent) {
        if (next)
          await api.put("/api/activity/tag-expenses", { ...entry, tag: next });
        else
          await api.delete(
            "/api/activity/tag-expenses/" + encodeURIComponent(entry.id),
          );
      }
      toggle(selected);
    } catch {
      error = "部分交易未更新。請檢查最新備註與長度後重試。";
    } finally {
      await qc.invalidateQueries({ queryKey: queryKeys.bank });
      busy = false;
    }
  }
  async function update(item: ActivityItem, note: string) {
    busy = true;
    try {
      await save(item, note);
    } finally {
      await qc.invalidateQueries({ queryKey: queryKeys.bank });
      busy = false;
    }
  }
</script>

<section class="grid min-w-0 gap-3" aria-label="標籤統計">
  <div class="grid gap-3 md:flex md:items-center md:justify-between">
    <h2 class="flex items-center gap-2 font-semibold">
      <Tags class="text-steel" size={19} />標籤花費
    </h2>
    <span class="text-caption text-subtle">全部月份</span>
  </div>
  <p class="text-caption text-subtle">
    支出已扣除退款。多個標籤分別統計，不會增加帳本支出。
  </p>
  {#if error}<p role="alert" class="text-coral">{error}</p>{/if}
  {#if extras.isPending}<p class="text-caption text-subtle">載入標籤支出中…</p>
  {:else if extras.isError}<button
      class="text-coral"
      onclick={() => extras.refetch()}>標籤支出載入失敗，點此重試</button
    >
  {:else}
    {#each groups as group (group.name)}
      {@const open = selected === group.name}
      <div class="finance-panel min-w-0 !py-1">
        <button
          class="flex w-full items-center gap-3 py-3 text-left"
          aria-expanded={open}
          disabled={busy}
          onclick={() => toggle(group.name)}
        >
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full bg-steel/10 text-steel"
            ><Hash size={20} /></span
          >
          <span class="min-w-0 flex-1"
            ><strong class="block break-all">{group.name}</strong><span
              class="text-caption text-subtle"
              >{group.rows.length + group.extras.length} 筆</span
            ></span
          >
          <span class="text-right"
            ><span class="block text-caption text-subtle">總花費</span><strong
              class="tabular-nums"
              >{group.missing ? "—" : formatCurrency(group.expense)}</strong
            ></span
          >
          <ChevronDown
            size={18}
            class={open ? "rotate-180 text-steel" : "text-subtle"}
          />
        </button>
        {#if open}
          {#if group.missing}<p class="text-caption text-coral">
              外幣匯率不足，暫不顯示合計。
            </p>
          {:else}<div
              class="grid grid-cols-2 gap-3 rounded-xl bg-steel/5 p-3 text-sm"
            >
              <div>
                收入<span class="block font-semibold text-moss"
                  >{formatCurrency(group.income)}</span
                >
              </div>
              <div>
                支出扣除收入<span class="block font-semibold"
                  >{formatCurrency(group.expense - group.income)}</span
                >
              </div>
            </div>{/if}
          <div
            class="flex min-h-11 items-center justify-between text-sm font-semibold"
          >
            交易明細
            <button
              class="min-h-11 text-steel"
              disabled={busy}
              onclick={() => {
                manage = !manage;
                draft = group.name;
                edit = "";
              }}>{manage ? "取消" : "管理標籤"}</button
            >
          </div>
          {#if manage}
            <div class="flex gap-2 pb-3 text-sm">
              <input
                class="min-w-0 flex-1 rounded-lg bg-paper px-2 py-2 text-base"
                bind:value={draft}
                aria-label="新標籤名稱"
                disabled={busy}
              />
              <button
                class="text-steel disabled:opacity-40"
                disabled={busy ||
                  !validTag(draft.trim()) ||
                  isInvestmentTag(draft.trim()) ||
                  draft.trim() === selected}
                onclick={() => apply(group, draft)}>改名</button
              >
              <button
                class="text-coral"
                disabled={busy}
                onclick={() => apply(group, "")}>刪除標籤</button
              >
            </div>
            {#if isInvestmentTag(draft.trim())}<p
                class="pb-2 text-caption text-subtle"
              >
                此名稱供投資分析使用，請改用其他標籤。
              </p>{/if}
          {/if}
          {#each group.extras as extra (extra.id)}
            <div
              class="flex items-center justify-between gap-2 border-t border-ink/10 py-3 text-sm"
            >
              <div class="min-w-0">
                <span class="block break-all font-medium">{extra.title}</span>
                <span class="text-caption text-subtle"
                  >僅計入此標籤 · 不計入每月收支</span
                >
              </div>
              <span class="shrink-0 font-medium tabular-nums"
                >{formatCurrency(-extra.amount)}</span
              >
            </div>
          {/each}
          {#each group.rows as row (row.transactionId)}
            <button
              class="flex w-full items-center justify-between gap-2 border-t border-ink/10 py-3 text-left text-sm"
              aria-expanded={edit === row.transactionId}
              disabled={busy}
              onclick={() => {
                edit =
                  edit === row.transactionId ? "" : (row.transactionId ?? "");
                manage = false;
              }}
            >
              <span class="min-w-0"
                ><span class="block break-all font-medium">{row.title}</span
                ><span class="text-caption text-subtle"
                  >{activityDateKey(row)} · {row.category}{row.excludedFromCalculation
                    ? " · 不計入日常收支"
                    : row.refund
                      ? " · 退款"
                      : ""}</span
                ></span
              >
              <span class="text-right tabular-nums"
                ><ActivityAmount item={row} {rates} /></span
              >
            </button>
            {#if edit === row.transactionId}<TagEditor
                note={row.note}
                suggestions={names}
                {busy}
                onSave={(note) => update(row, note)}
              />{/if}
          {/each}
        {/if}
      </div>
    {:else}
      <div class="finance-panel py-6 text-center">
        <p class="font-semibold">還沒有標籤</p>
        <p class="mt-2 text-sm text-subtle">
          在明細打開銀行或信用卡交易，點「新增標籤」，就能跨月追蹤旅費與其他支出。
        </p>
      </div>
    {/each}{/if}
</section>
