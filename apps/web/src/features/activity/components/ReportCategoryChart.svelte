<script lang="ts">
  import { groupIcon } from "../model/chart";
  import CategoryIcon from "./CategoryIcon.svelte";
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
    showList = true,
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
    showList?: boolean;
    dataIncomplete: boolean;
    onSelect: (category: string) => void;
    onSelectFlow: () => void;
  } = $props();

  const label = $derived(flow === "income" ? "收入" : "支出");
  const groups = $derived.by(() => {
    const result = new Map<string, { count: number; categoryId?: string }>();
    for (const item of items) {
      if (!activityFlowAmountTwd(item, flow, rates)) continue;

      const row = result.get(item.category) ?? {
        count: 0,
        categoryId: groupIcon(item.category, item.categoryId),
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

  let highlighted = $state.raw<ActivityCategorySlice>();
  let pinned = $state.raw<ActivityCategorySlice>();
  const preview = $derived(
    slices.find((slice) => slice === (highlighted ?? pinned)),
  );
  let origin: { x: number; y: number; rect: DOMRect } | undefined;
  let dragged = false;
  function inspect(
    event: PointerEvent & { currentTarget: SVGCircleElement },
    slice: ActivityCategorySlice,
  ) {
    if (!origin) {
      if (event.pointerType === "mouse") highlighted = slice;
      return;
    }
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 6)
      dragged = true;
    if (!dragged) return;
    // 以十二點為起點，沿順時針對應圓環的累計百分比。
    const rect = origin.rect;
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    if (Math.hypot(x, y) < rect.width * 0.1) return;
    const percent = ((Math.atan2(x, -y) * 50) / Math.PI + 100) % 100;
    const index = segments.findIndex(
      (part) => percent < part.start + part.percentage,
    );
    highlighted = slices[index];
  }
  function clearPreview() {
    origin = undefined;
    highlighted = undefined;
  }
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
      {#key flow}
        <svg
          viewBox="0 0 352 240"
          class="ring-chart block w-full touch-pan-y"
          aria-label={label + "分類占比"}
          role="group"
        >
          {#each segments as s, index (s.category)}
            <circle
              cx="176"
              cy="120"
              r="85"
              pathLength="100"
              fill="none"
              stroke={s.color}
              stroke-width={preview?.category === s.category ? 48 : 42}
              opacity={preview && preview.category !== s.category ? 0.48 : 1}
              transform="rotate(-90 176 120)"
              stroke-dasharray={`${s.percentage} 100`}
              stroke-dashoffset={-s.start}
              role="button"
              tabindex="0"
              aria-label={`查看${s.category}，占${s.percentage.toFixed(1)}%`}
              class="cursor-pointer outline-none transition-[opacity,stroke-width] duration-150 motion-reduce:transition-none"
              onpointerdown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                pinned = undefined;
                origin = {
                  x: e.clientX,
                  y: e.clientY,
                  rect: e.currentTarget.ownerSVGElement!.getBoundingClientRect(),
                };
                dragged = false;
                highlighted = slices[index];
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onpointermove={(e) => inspect(e, slices[index]!)}
              onpointerleave={() => {
                if (!origin) highlighted = undefined;
              }}
              onpointerup={() => {
                if (dragged) pinned = highlighted;
                clearPreview();
              }}
              onpointercancel={clearPreview}
              onfocus={() => (highlighted = slices[index])}
              onblur={clearPreview}
              onclick={(e) => {
                if (!e.detail || !dragged) onSelect(s.category);
              }}
              onkeydown={(e) => {
                if (e.key === "Escape") {
                  pinned = undefined;
                  clearPreview();
                }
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
                  x1={176 + 61 * Math.sin(angle)}
                  y1={120 - 61 * Math.cos(angle)}
                  x2={176 + 109 * Math.sin(angle)}
                  y2={120 - 109 * Math.cos(angle)}
                  stroke="var(--color-card)"
                  stroke-width="1.8"
                />
              {/if}
              {#if s.percentage >= 7 && !preview}
                <text
                  x={176 + s.x * 85}
                  y={124 + s.y * 85}
                  text-anchor="middle"
                  font-size="12"
                  font-weight="600"
                  fill="white"
                  stroke="#0004"
                  stroke-width="1.6"
                  paint-order="stroke">{s.percentage.toFixed(1)}%</text
                >
              {/if}
              {#if s.show}
                <polyline
                  points={`${176 + s.x * 104},${120 + s.y * 104} ${176 + s.x * 112},${120 + s.y * 112} ${176 + s.side * 116},${s.labelY}`}
                  fill="none"
                  stroke="currentColor"
                  opacity=".38"
                  stroke-linejoin="round"
                />
                <text
                  x={176 + s.side * 120}
                  y={s.labelY + 5}
                  font-size="13"
                  font-weight={preview?.category === s.category ? 700 : 500}
                  text-anchor={s.side > 0 ? "start" : "end"}
                  >{Array.from(s.category).length > 4
                    ? Array.from(s.category).slice(0, 3).join("") + "…"
                    : s.category}</text
                >
              {/if}
            {/each}
          </g>
        </svg>
      {/key}
      <button
        class="absolute top-1/2 left-1/2 flex aspect-square w-[35%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full hover:bg-ink/5"
        aria-label={pinned && preview
          ? `查看${preview.category}明細`
          : `查看${label}明細`}
        onclick={() => {
          if (pinned && preview) {
            const category = preview.category;
            pinned = undefined;
            onSelect(category);
          } else onSelectFlow();
        }}
      >
        <span class="max-w-[82%] truncate text-xs text-subtle"
          >{preview?.category ?? "總計"}</span
        >
        <span
          class="mt-1 max-w-full break-all text-center font-bold tabular-nums {Math.abs(
            preview?.amount ?? total,
          ) >= 1000000
            ? 'text-xs'
            : 'text-base'}"
          >{formatCurrency(preview?.amount ?? total).replace("NT$", "$")}</span
        >
        {#if preview}<span class="text-xs font-semibold text-steel tabular-nums"
            >{preview.percentage.toFixed(1)}%</span
          >{/if}
      </button>
      {#if pinned && preview}
        <button
          class="absolute bottom-0 right-0 min-h-10 rounded-full bg-card px-2 text-caption font-semibold text-steel"
          onclick={() => {
            pinned = undefined;
            clearPreview();
          }}>回到總計</button
        >
      {/if}
    </div>
  {/if}
  {#if showList}
    <h3 class="mb-1 text-base font-semibold">{label}分類</h3>
    <div class="grid min-w-0">
      {#each slices as slice (slice.category)}
        {@const group = groups.get(slice.category)}
        <button
          type="button"
          class="flex min-h-[62px] items-center gap-3 border-b border-ink/8 last:border-0 py-2 text-left hover:bg-ink/5"
          class:linked={preview === slice && !moneyState.hidden}
          onpointerenter={(e) => {
            if (e.pointerType === "mouse") highlighted = slice;
          }}
          onpointerleave={clearPreview}
          onfocus={() => (highlighted = slice)}
          onblur={clearPreview}
          onclick={() => onSelect(slice.category)}
          aria-label={moneyState.hidden
            ? slice.category
            : `${slice.category} ${slice.percentage.toFixed(1)}% ${formatCurrency(slice.amount)}`}
        >
          <CategoryIcon categoryId={group?.categoryId} color={slice.color} />
          <span class="grid min-w-0 flex-1 gap-1">
            <span class="flex flex-wrap items-baseline gap-x-2">
              <span class="truncate text-base font-semibold"
                >{slice.category}</span
              >
              <span class="text-[0.8125rem] text-subtle"
                >{group?.count ?? 0} 筆明細</span
              >
              <span class="ml-auto text-base font-semibold tabular-nums"
                >{formatCurrency(
                  flow === "expense" ? -slice.amount : slice.amount,
                )}</span
              >
            </span>
            {#if !moneyState.hidden}
              <span class="flex items-center gap-2">
                <span class="text-[0.8125rem] font-medium tabular-nums"
                  >{slice.percentage.toFixed(1)}%</span
                >
                <span class="h-1 flex-1 overflow-hidden rounded-full bg-ink/8"
                  ><span
                    class="block h-full origin-left rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none"
                    style:background-color={ring
                      ? slice.color
                      : flow === "income"
                        ? "#10b981"
                        : "#f8a62e"}
                    style:transform={"scaleX(" + slice.percentage / 100 + ")"}
                  ></span></span
                >
              </span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {:else if moneyState.hidden}
    <p class="py-8 text-center text-caption text-subtle">
      金額已隱藏，顯示金額後可查看分類占比
    </p>
  {/if}
{/if}

<style>
  .linked {
    background: color-mix(in srgb, var(--color-steel) 7%, transparent);
  }
  @media (prefers-reduced-motion: no-preference) {
    .ring-chart {
      animation: reveal 200ms ease-out;
    }
    @keyframes reveal {
      from {
        opacity: 0.45;
        transform: scale(0.97);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }
  }
</style>
