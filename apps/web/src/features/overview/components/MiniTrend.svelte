<script lang="ts">
  import { ChevronRight } from "@lucide/svelte";
  import { formatCurrency } from "@/shared/format/financial";
  import type { NetWorthChartPoint } from "../model/net-worth-chart";

  let { points }: { points: NetWorthChartPoint[] } = $props();
  const gradientId = $props.id();
  const plot = $derived.by(() => {
    const totals = points.map((point) => point.selectedTotal);
    const low = Math.min(...totals);
    const range = Math.max(...totals) - low;
    const first = Date.parse(points[0]!.date);
    const span = Date.parse(points.at(-1)!.date) - first;
    return points.map(({ date, selectedTotal }) => ({
      date,
      selectedTotal,
      x: 5 + ((Date.parse(date) - first) / (span || 1)) * 290,
      y: range ? 53 - ((selectedTotal - low) / range) * 46 : 30,
    }));
  });
  const line = $derived(plot.map((p) => p.x + "," + p.y).join(" "));
  let previewDate = $state<string>();
  const preview = $derived(plot.find((p) => p.date === previewDate));
  const marker = $derived(preview ?? plot.at(-1)!);
  let startX: number | undefined;
  let dragged = false;
  let bounds: DOMRect | undefined;

  function inspect(e: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (startX !== undefined && Math.abs(e.clientX - startX) > 6)
      dragged = true;
    const rect = bounds ?? e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 300;
    previewDate = plot.reduce((best, p) =>
      Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best,
    ).date;
  }

  function step(e: KeyboardEvent) {
    if (e.key === "Escape") previewDate = undefined;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = plot.indexOf(marker) + (e.key === "ArrowLeft" ? -1 : 1);
    previewDate = plot[Math.max(0, Math.min(next, plot.length - 1))]?.date;
  }
</script>

<button
  class="mt-3 block w-full touch-pan-y touch-pinch-zoom rounded-lg text-left select-none"
  aria-label="近一個月存款與投資走勢，左右鍵查看金額，按下前往完整走勢"
  onpointerdown={(e) => {
    if (!e.isPrimary || e.button !== 0) return;
    bounds = e.currentTarget.getBoundingClientRect();
    startX = e.clientX;
    dragged = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    inspect(e);
  }}
  onpointermove={(e) => {
    if (e.isPrimary && (startX !== undefined || e.pointerType === "mouse"))
      inspect(e);
  }}
  onpointerup={() => {
    startX = undefined;
    bounds = undefined;
  }}
  onpointercancel={() => {
    bounds = undefined;
    startX = undefined;
    previewDate = undefined;
  }}
  onpointerleave={(e) => {
    if (e.pointerType === "mouse") previewDate = undefined;
  }}
  onblur={() => (previewDate = undefined)}
  onkeydown={step}
  onclick={(e) => {
    if (e.detail && dragged) return;
    previewDate = undefined;
    document
      .getElementById("asset-history")
      ?.scrollIntoView({ block: "start" });
  }}
>
  <span class="flex items-center justify-between gap-1 text-xs text-subtle">
    <span aria-live="polite" class="tabular-nums">
      {#if preview}
        {preview.date.replaceAll("-", "/")}
        <strong class="ml-1 text-ink"
          >{formatCurrency(preview.selectedTotal)}</strong
        >
      {:else}
        近一個月存款與投資走勢
      {/if}
    </span>
    <span class="flex shrink-0 items-center text-steel"
      >{preview ? "" : "完整走勢"}<ChevronRight class="size-4" /></span
    >
  </span>
  <svg
    class="mt-1 h-16 w-full text-(--trend-gold)"
    viewBox="0 0 300 64"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".28" />
        <stop offset="1" stop-color="currentColor" stop-opacity=".015" />
      </linearGradient>
    </defs>
    <polygon points={`5,64 ${line} 295,64`} fill={`url(#${gradientId})`} />
    <polyline
      points={line}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      vector-effect="non-scaling-stroke"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    {#if preview}
      <line
        x1={marker.x}
        x2={marker.x}
        y1="0"
        y2="64"
        stroke="var(--color-subtle)"
        stroke-opacity=".72"
        stroke-dasharray="3 3"
      />
    {/if}
    <circle
      cx={marker.x}
      cy={marker.y}
      r={preview ? 7 : 5}
      fill="currentColor"
      fill-opacity=".24"
    />
    <circle
      cx={marker.x}
      cy={marker.y}
      r="3.4"
      fill="currentColor"
      stroke="var(--color-card)"
      stroke-width="1.5"
    />
  </svg>
</button>
