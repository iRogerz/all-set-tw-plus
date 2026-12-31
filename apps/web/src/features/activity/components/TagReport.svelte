<script lang="ts">
  import { ChevronDown, Hash, Tags } from "@lucide/svelte";
  import {
    BANK_TRANSACTION_NOTE_MAX_LENGTH,
    categoryGroup,
    displayActivity,
  } from "@taiwan-fin-hub/shared";
  import ReportCategoryChart from "./ReportCategoryChart.svelte";
  import type { TagPlan } from "@taiwan-fin-hub/shared";
  import {
    tagsOf,
    groupedAllocations,
    tagChart,
    withinPeriod,
  } from "../model/tags";
  import { tagExpensesQuery, tagPlansQuery } from "@/data/activity/queries";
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
  function dateRange(start: string, end: string) {
    const first = start.replaceAll("-", "/");
    if (start === end) return first;
    const offset =
      start.slice(0, 7) === end.slice(0, 7)
        ? 8
        : start.slice(0, 4) === end.slice(0, 4)
          ? 5
          : 0;
    return first + "–" + end.slice(offset).replaceAll("-", "/");
  }

  let {
    api,
    items,
    from,
    to,
    categories,

    rates,
  }: {
    api: ApiClient;
    items: ActivityItem[];
    from: string;
    to: string;
    categories: { id: string; label: string }[];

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
  const plans = createQuery(() => tagPlansQuery(api));
  let start = $state(""),
    end = $state(""),
    filter = $state("");
  let allocations = $state<Record<string, string>>({});
  async function savePlan() {
    if (busy) return;
    if (Boolean(start) !== Boolean(end) || end < start) {
      error = "請填完整活動期間，結束日不能早於開始日。";
      return;
    }
    busy = true;
    error = "";
    try {
      const body: TagPlan = {
        tag: selected,
        startDate: start || null,
        endDate: end || null,
        allocations: Object.fromEntries(
          Object.entries(allocations).filter(([, v]) => v),
        ),
      };
      await api.put("/api/activity/tag-plans", body);
      await plans.refetch();
      manage = false;
      filter = "";
    } catch {
      error = "儲存活動設定失敗，請重試。";
    } finally {
      busy = false;
    }
  }
  const groups = $derived(
    tagTotals(items.map(displayActivity), rates, extras.data),
  );
  const names = $derived(groups.map((g) => g.name));
  function toggle(name: string) {
    filter = "";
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
    if (next && next !== selected && names.includes(next)) {
      error = "已有相同名稱的標籤，請換個名稱。";
      return;
    }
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
      for (const row of new Map(rows.map((r) => [r.transactionId, r])).values())
        if (tagsOf(row.note).includes(selected))
          await save(row, changeTag(row.note ?? "", selected, next));
      for (const entry of independent) {
        if (next)
          await api.put("/api/activity/tag-expenses", { ...entry, tag: next });
        else
          await api.delete(
            "/api/activity/tag-expenses/" + encodeURIComponent(entry.id),
          );
      }
      const plan = plans.data?.find((p) => p.tag === selected);
      if (plan) {
        if (next)
          await api.put("/api/activity/tag-plans", { ...plan, tag: next });
        await api.delete(
          "/api/activity/tag-plans/" + encodeURIComponent(selected),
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
    <span class="text-caption text-subtle"
      >{from ? "依活動期間顯示" : "全部月份"}</span
    >
  </div>
  <p class="text-caption text-subtle">
    總花費已扣除收入與退款。每個標籤均含跨月明細。
  </p>
  {#if error}<p role="alert" class="text-coral">{error}</p>{/if}
  {#if extras.isPending || plans.isPending}<p class="text-caption text-subtle">
      載入標籤支出中…
    </p>
  {:else if extras.isError || plans.isError}<button
      class="text-coral"
      onclick={() => {
        void extras.refetch();
        void plans.refetch();
      }}>標籤支出載入失敗，點此重試</button
    >
  {:else}
    {#each groups.filter( (g) => withinPeriod( g, plans.data?.find((p) => p.tag === g.name), from, to ) ) as group (group.name)}
      {@const plan = plans.data?.find((p) => p.tag === group.name)}
      {@const assigned = groupedAllocations(plan)}
      {@const open = selected === group.name}
      <div class="finance-panel min-w-0 !py-1">
        <button
          class="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 py-3 text-left"
          aria-expanded={open}
          disabled={busy}
          onclick={() => toggle(group.name)}
        >
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full bg-steel/10 text-steel"
            ><Hash size={20} /></span
          >
          <span class="min-w-0">
            <span class="flex items-baseline gap-1.5">
              <strong class="truncate">{group.name}</strong>
              {#if plan?.startDate}<span
                  class="shrink-0 text-caption text-subtle"
                  >{group.rows.length + group.extras.length} 筆</span
                >{/if}
            </span>
            <span class="block truncate text-caption tabular-nums text-subtle">
              {#if plan?.startDate && plan.endDate}{dateRange(
                  plan.startDate,
                  plan.endDate,
                )}{:else}{group.rows.length + group.extras.length} 筆{/if}
            </span>
          </span>
          <span class="text-right"
            ><span class="block text-caption text-subtle">總花費</span><strong
              class="tabular-nums"
              >{group.missing
                ? "—"
                : formatCurrency(group.expense - group.income)}</strong
            ></span
          >
          <ChevronDown
            size={18}
            class={open ? "rotate-180 text-steel" : "text-subtle"}
          />
        </button>
        {#if open}
          {@const chart = tagChart(group, plan, rates, categories)}
          {#if plan?.startDate && plan.endDate}
            <p class="mb-2 break-all text-caption text-subtle">
              {group.name} · {dateRange(plan.startDate, plan.endDate)} · {Math.round(
                (Date.parse(plan.endDate) - Date.parse(plan.startDate)) /
                  86400000,
              ) + 1} 天
            </p>
          {/if}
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
                支出<span class="block font-semibold"
                  >{formatCurrency(group.expense)}</span
                >
              </div>
            </div>
            {#if !manage && chart.slices.length}
              <ReportCategoryChart
                flow="expense"
                slices={chart.slices}
                items={chart.items}
                total={chart.total}
                {rates}
                ring
                dataIncomplete={false}
                onSelect={(name) => {
                  filter = filter === name ? "" : name;
                  edit = "";
                }}
                onSelectFlow={() => (filter = "")}
              />
              <p class="text-caption text-subtle">
                各類已扣指定分攤。未指定的收入只從總花費扣除。
              </p>
              {#if filter}<button
                  class="min-h-11 text-sm text-steel"
                  onclick={() => (filter = "")}>{filter} · 顯示全部</button
                >{/if}
            {/if}
          {/if}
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
                start = plan?.startDate ?? "";
                end = plan?.endDate ?? "";
                allocations = { ...plan?.allocations };
                filter = "";
                error = "";
                edit = "";
              }}>{manage ? "取消" : "管理標籤"}</button
            >
          </div>
          {#if manage}
            <div class="mb-3 grid gap-3 rounded-xl bg-steel/5 p-3 text-sm">
              <div class="grid grid-cols-2 gap-2">
                <label class="min-w-0"
                  >活動開始<input
                    class="block min-h-11 w-full min-w-0 rounded-lg bg-card px-1"
                    type="date"
                    bind:value={start}
                  /></label
                >
                <label class="min-w-0"
                  >活動結束<input
                    class="block min-h-11 w-full min-w-0 rounded-lg bg-card px-1"
                    type="date"
                    bind:value={end}
                  /></label
                >
              </div>
              <button
                class="justify-self-start text-steel"
                onclick={() => {
                  start = "";
                  end = "";
                }}>清除日期</button
              >
              {#each [...group.extras, ...group.rows.filter((t) => t.amount && t.amount > 0 && !t.refund && !t.excludedFromCalculation)] as entry}
                {@const key = "tag" in entry ? entry.id : entry.transactionId!}
                <label class="flex items-center gap-2"
                  ><span class="min-w-0 flex-1 break-all"
                    >{entry.title}<br />{formatCurrency(
                      entry.amount ?? 0,
                    )}</span
                  >
                  <select
                    class="min-h-11 max-w-[48%] rounded-lg bg-card px-1"
                    value={categoryGroup(allocations[key] ?? "")}
                    onchange={(e) => (allocations[key] = e.currentTarget.value)}
                  >
                    <option value=""
                      >{"tag" in entry ? "選擇分類" : "未指定抵扣"}</option
                    >
                    {#if allocations[key] && !categories.some((c) => c.label === categoryGroup(allocations[key]!))}<option
                        value={categoryGroup(allocations[key])}
                        >{categoryGroup(allocations[key])}</option
                      >{/if}
                    {#each categories as cat}<option value={cat.label}
                        >{"tag" in entry ? "" : "抵扣"}{cat.label}</option
                      >{/each}
                  </select></label
                >
              {/each}
              <button
                class="min-h-11 rounded-lg bg-steel-solid text-white"
                disabled={busy}
                onclick={savePlan}>儲存日期與分攤</button
              >
            </div>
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
          {#each group.extras.filter((e) => !filter || (assigned[e.id] || "未分類") === filter) as extra (extra.id)}
            <div
              class="flex items-center justify-between gap-2 border-t border-ink/10 py-3 text-sm"
            >
              <div class="min-w-0">
                <span class="block break-all font-medium">{extra.title}</span>
                <span class="text-caption text-subtle"
                  >{assigned[extra.id] ?? "未分類"} · 僅計入此標籤 · 不計入每月收支</span
                >
              </div>
              <span class="shrink-0 font-medium tabular-nums"
                >{formatCurrency(-extra.amount)}</span
              >
            </div>
          {/each}
          {#each group.rows.filter((t) => !filter || (!t.excludedFromCalculation && (assigned[t.transactionId!] ?? t.category) === filter)) as row (row.id)}
            <button
              class="flex w-full items-center justify-between gap-2 border-t border-ink/10 py-3 text-left text-sm"
              aria-expanded={edit === row.id}
              disabled={busy}
              onclick={() => {
                edit = edit === row.id ? "" : row.id;
                manage = false;
              }}
            >
              <span class="min-w-0"
                ><span class="block break-all font-medium">{row.title}</span
                ><span class="text-caption text-subtle"
                  >{activityDateKey(row)} · {assigned[row.transactionId!]
                    ? "抵扣" + assigned[row.transactionId!]
                    : row.category}{row.excludedFromCalculation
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
            {#if edit === row.id}<TagEditor
                inheritedTags={row.inheritedTags}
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
        <p class="font-semibold">
          {from ? "這段期間沒有活動，試試全部月份" : "還沒有標籤"}
        </p>
        <p class="mt-2 text-sm text-subtle">
          在明細打開銀行或信用卡交易，點「新增標籤」，就能跨月追蹤旅費與其他支出。
        </p>
      </div>
    {/each}{/if}
</section>
