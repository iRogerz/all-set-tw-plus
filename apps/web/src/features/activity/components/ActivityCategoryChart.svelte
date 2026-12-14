<script lang="ts">
  import {
    House,
    Utensils,
    Bus,
    ShieldCheck,
    ShoppingBag,
    GraduationCap,
    Wallet,
    Tag,
    HeartPulse,
    Ticket,
    Coins,
    Lightbulb,
    Gift,
  } from "@lucide/svelte";
  import { formatCurrency } from "@/shared/format/financial";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  import type { ActivityCategorySlice, ActivityFlow } from "../model/chart";
  import { activityFlowAmountTwd } from "../model/chart";
  import type { ActivityItem } from "../model/types";
  let {
    flow,
    slices,
    total,
    items,
    rates,
    ring = false,
    dataIncomplete,
    onSelect,
    onSelectFlow,
  }: {
    flow: ActivityFlow;
    slices: ActivityCategorySlice[];
    total: number;
    items: ActivityItem[];
    rates: Record<string, number>;
    ring?: boolean;
    dataIncomplete: boolean;
    onSelect: (category: string) => void;
    onSelectFlow: () => void;
  } = $props();

  const icons = {
    housing: House,
    food: Utensils,
    transport: Bus,
    insurance: ShieldCheck,
    shopping: ShoppingBag,
    education: GraduationCap,
    salary: Wallet,
    health: HeartPulse,
    entertainment: Ticket,
    investment: Coins,
    utilities: Lightbulb,
    reward: Gift,
  };
  const label = $derived(flow === "income" ? "收入" : "支出");
  const groups = $derived.by(() => {
    const result = new Map<string, { count: number; icon: typeof Tag }>();
    for (const item of items) {
      if (!activityFlowAmountTwd(item, flow, rates)) continue;
      const categoryId = item.categoryId ?? "";
      const row = result.get(item.category) ?? {
        count: 0,
        icon: Object.hasOwn(icons, categoryId)
          ? icons[categoryId as keyof typeof icons]
          : Tag,
      };
      row.count++;
      result.set(item.category, row);
    }
    return result;
  });
  // 用同一份分類淨額畫圓環與長條。只有退款的分類不成扇形，中心仍顯示實際淨額。
  const segments = $derived.by(() => {
    let start = 0;
    const sides = [-1, 1];
    const parts = slices.map((slice, index) => {
      const mid = ((start + slice.percentage / 2) * Math.PI) / 50;
      const x = Math.sin(mid),
        y = -Math.cos(mid);
      const part = {
        ...slice,
        start,
        x,
        y,
        side: x >= 0 ? 1 : -1,
        labelY: 120 + y * 102,
        show: index < 8,
      };
      start += slice.percentage;
      return part;
    });
    for (const side of sides) {
      const labels = parts
        .filter((p) => p.show && p.side === side)
        .sort((a, b) => a.labelY - b.labelY);
      let min = 14;
      labels.forEach((p, i) => {
        p.labelY = Math.max(
          min,
          Math.min(p.labelY, 226 - (labels.length - 1 - i) * 23),
        );
        min = p.labelY + 23;
      });
    }
    return parts;
  });
</script>

{#if dataIncomplete}
  <p class="py-8 text-center text-sm text-subtle">
    活動資料尚未完整載入，分類比例暫不計算。
  </p>
{:else if !slices.length}
  <p class="py-10 text-center text-sm text-subtle">
    {flow === "expense" && total !== 0
      ? "此月份沒有淨支出分類，退費已自支出總額扣除"
      : `此月份沒有${label}活動`}
  </p>
{:else}
  {#if ring && !moneyState.hidden}
    <div class="relative mx-auto mt-3 w-full max-w-[380px]">
      <svg
        viewBox="0 0 352 240"
        class="block w-full"
        aria-label={label + "分類占比"}
        role="group"
      >
        {#each segments as s (s.category)}
          <circle
            cx="176"
            cy="120"
            r="85"
            pathLength="100"
            fill="none"
            stroke={s.color}
            stroke-width="44"
            transform="rotate(-90 176 120)"
            stroke-dasharray={`${s.percentage} 100`}
            stroke-dashoffset={-s.start}
            role="button"
            tabindex="0"
            aria-label={`查看${s.category}，占${s.percentage.toFixed(1)}%`}
            class="cursor-pointer transition-opacity hover:opacity-80 focus-visible:opacity-70"
            onclick={() => onSelect(s.category)}
            onkeydown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(s.category);
              }
            }}
          />
        {/each}
        <g pointer-events="none" class="text-ink" fill="currentColor">
          {#each segments as s (s.category)}
            {#if segments.length > 1}
              {@const angle = (s.start * Math.PI) / 50}
              <line
                x1={176 + 63 * Math.sin(angle)}
                y1={120 - 63 * Math.cos(angle)}
                x2={176 + 107 * Math.sin(angle)}
                y2={120 - 107 * Math.cos(angle)}
                stroke="var(--color-card)"
                stroke-width="1.4"
              />
            {/if}
            {#if s.percentage >= 6}
              <text
                x={176 + s.x * 85}
                y={124 + s.y * 85}
                text-anchor="middle"
                font-size="12"
                font-weight="600"
                fill="white"
                stroke="#0003"
                stroke-width="1.6"
                paint-order="stroke">{s.percentage.toFixed(1)}%</text
              >
            {/if}
            {#if s.show}
              <polyline
                points={`${176 + s.x * 104},${120 + s.y * 104} ${176 + s.x * 112},${120 + s.y * 112} ${176 + s.side * 116},${s.labelY}`}
                fill="none"
                stroke="currentColor"
                opacity=".4"
              />
              <text
                x={176 + s.side * 120}
                y={s.labelY + 5}
                font-size="13"
                text-anchor={s.side > 0 ? "start" : "end"}
                >{Array.from(s.category).length > 4
                  ? Array.from(s.category).slice(0, 3).join("") + "…"
                  : s.category}</text
              >
            {/if}
          {/each}
        </g>
      </svg>
      <button
        class="absolute top-1/2 left-1/2 flex aspect-square w-[35%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full hover:bg-ink/5"
        aria-label={`查看${label}明細`}
        onclick={onSelectFlow}
      >
        <span class="text-xs text-subtle">總計</span>
        <span
          class="mt-1 max-w-full break-all text-center font-bold tabular-nums {Math.abs(
            total,
          ) >= 1000000
            ? 'text-xs'
            : 'text-base'}">{formatCurrency(total).replace("NT$", "$")}</span
        >
      </button>
    </div>
  {/if}
  <h3 class="mt-3 md:mt-4 mb-1 text-sm font-semibold">{label}分類</h3>
  <div class="grid min-w-0">
    {#each slices as slice (slice.category)}
      {@const group = groups.get(slice.category)}
      {@const Icon = group?.icon ?? Tag}
      <button
        type="button"
        class="flex min-h-14 md:min-h-16 items-center gap-2.5 md:gap-3 rounded-lg py-2 text-left hover:bg-ink/5"
        onclick={() => onSelect(slice.category)}
        aria-label={moneyState.hidden
          ? slice.category
          : `${slice.category} ${slice.percentage.toFixed(1)}% ${formatCurrency(slice.amount)}`}
      >
        <span
          class="grid size-9 shrink-0 place-items-center rounded-full text-white"
          style:background-color={slice.color}
          ><Icon class="size-5" strokeWidth={2.4} /></span
        >
        <span class="grid min-w-0 flex-1 gap-1">
          <span class="flex flex-wrap items-baseline gap-x-2">
            <span class="truncate text-sm font-semibold">{slice.category}</span>
            <span class="text-xs text-subtle">{group?.count ?? 0} 筆明細</span>
            <span class="ml-auto text-sm font-semibold tabular-nums"
              >{formatCurrency(
                flow === "expense" ? -slice.amount : slice.amount,
              )}</span
            >
          </span>
          {#if !moneyState.hidden}
            <span class="flex items-center gap-2">
              <span class="text-xs font-medium tabular-nums"
                >{slice.percentage.toFixed(1)}%</span
              >
              <span class="h-1.5 flex-1 overflow-hidden rounded-xs bg-ink/10"
                ><span
                  class="block h-full {flow === 'income'
                    ? 'bg-emerald-500'
                    : 'bg-[#f8a62e]'}"
                  style:width={slice.percentage + "%"}
                ></span></span
              >
            </span>
          {/if}
        </span>
      </button>
    {/each}
  </div>
{/if}
