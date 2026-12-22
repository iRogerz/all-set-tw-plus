<script lang="ts">
  import { Dialog, Popover } from "bits-ui";
  import { ChevronLeft, ChevronRight, X } from "@lucide/svelte";
  import { shiftMonth } from "@/shared/date-range";
  import MonthWheel from "./MonthWheel.svelte";
  import Button from "@/shared/ui/Button.svelte";

  let {
    firstYear,
    currentMonth,
    selectedMonth,
    desktop,
    onSelect,
    rangeFrom,
    period = "",
    onRange,
  }: {
    firstYear: number;
    currentMonth: string;
    selectedMonth: string;
    desktop: boolean;
    rangeFrom?: string;
    period?: string;
    onRange?: (from: string, to: string, all: boolean) => void;
    onSelect: (month: string) => void;
  } = $props();

  let start = $state(""),
    end = $state("");
  function applyRange(from: string, to: string, all = false) {
    if (
      !from ||
      !to ||
      from > to ||
      to > currentMonth ||
      from < firstYear + "-01"
    )
      return;
    open = false;
    onRange?.(from, to, all);
  }
  let open = $state(false);
  const currentYear = $derived(Number(currentMonth.slice(0, 4)));
  let year = $state(0);
  function onOpenChange(next: boolean) {
    if (next) {
      year = Number(selectedMonth.slice(0, 4));
      start = rangeFrom ?? selectedMonth;
      end = selectedMonth;
    }
  }
  const rangeMonths = $derived(
    Array.from(
      {
        length: (currentYear - firstYear) * 12 + Number(currentMonth.slice(5)),
      },
      (_, i) => shiftMonth(firstYear + "-01", i),
    ),
  );
  const months = $derived(
    Array.from(
      { length: 12 },
      (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`,
    ),
  );
  const label = $derived(
    `${selectedMonth.slice(0, 4)} 年 ${Number(selectedMonth.slice(5))} 月`,
  );
  const monthRange = $derived.by(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const lastDay = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
    return `${year}/${month}/1 – ${year}/${month}/${lastDay}`;
  });
  const triggerClass =
    "inline-flex h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-lg font-semibold tabular-nums hover:bg-ink/5 focus-visible:outline-steel";

  function select(month: string) {
    open = false;
    if (period || month !== selectedMonth) onSelect(month);
  }
</script>

{#snippet trigger()}
  <span
    aria-live="polite"
    class={desktop ? "" : "text-sm font-semibold text-steel"}
    >{period || (desktop ? label : monthRange)}</span
  >
{/snippet}

{#snippet options()}
  <div class="flex items-center justify-between">
    <Button
      variant="ghost"
      size="icon"
      class="size-11 rounded-full"
      aria-label="上一年"
      disabled={year <= firstYear}
      onclick={() => year--}><ChevronLeft /></Button
    >
    <h3 aria-live="polite" class="font-semibold tabular-nums">{year} 年</h3>
    <Button
      variant="ghost"
      size="icon"
      class="size-11 rounded-full"
      aria-label="下一年"
      disabled={year >= currentYear}
      onclick={() => year++}><ChevronRight /></Button
    >
  </div>
  <div class="grid grid-cols-3 gap-2">
    {#each months as month (month)}
      <button
        type="button"
        disabled={month > currentMonth}
        aria-label={`${year} 年 ${Number(month.slice(5))} 月`}
        aria-pressed={month === selectedMonth}
        class={`h-11 rounded-lg text-sm font-semibold tabular-nums disabled:cursor-not-allowed disabled:opacity-35 ${month === selectedMonth ? "bg-steel-solid text-white" : "enabled:hover:bg-ink/5"}`}
        onclick={() => select(month)}>{Number(month.slice(5))} 月</button
      >
    {/each}
  </div>
  {#if selectedMonth !== currentMonth || year !== currentYear}
    <button
      type="button"
      class="min-h-11 border-t border-ink/10 pt-2 text-sm font-semibold text-steel"
      onclick={() => select(currentMonth)}>回到本月</button
    >
  {/if}
  {#if onRange}
    <div class="grid grid-cols-3 gap-1 border-t border-ink/10 pt-2">
      {#each [["本月", 1], ["近三個月", 3], ["近半年", 6], ["今年", 0], ["近一年", 12], ["全部期間", -1]] as const as [title, n]}
        {@const first = firstYear + "-01"}
        {@const from =
          n === -1
            ? first
            : n === 0
              ? currentMonth.slice(0, 4) + "-01"
              : shiftMonth(currentMonth, 1 - n)}
        <button
          class="min-h-10 rounded-lg bg-steel/5 text-sm text-steel"
          onclick={() =>
            applyRange(from < first ? first : from, currentMonth, n === -1)}
          >{title}</button
        >
      {/each}
    </div>
    {#key firstYear}
      <div class="grid grid-cols-2 gap-2">
        <MonthWheel label="起始月份" months={rangeMonths} bind:value={start} />
        <MonthWheel label="結束月份" months={rangeMonths} bind:value={end} />
      </div>
    {/key}
    {#if start > end}<p
        role="status"
        class="text-center text-caption text-coral"
      >
        結束月份不能早於起始月份
      </p>{/if}
    <button
      class="min-h-11 rounded-xl bg-steel-solid text-white disabled:opacity-40"
      disabled={!start ||
        !end ||
        start > end ||
        end > currentMonth ||
        start < firstYear + "-01"}
      onclick={() => applyRange(start, end)}>套用期間</button
    >
  {/if}
{/snippet}

<div class="flex shrink-0 items-center gap-1">
  <Button
    variant="ghost"
    size="icon"
    class="size-11 rounded-full"
    aria-label="上個月"
    disabled={selectedMonth <= `${firstYear}-01`}
    onclick={() => select(shiftMonth(selectedMonth, -1))}
    ><ChevronLeft /></Button
  >
  {#if desktop}
    <Popover.Root bind:open {onOpenChange}>
      <Popover.Trigger
        class={triggerClass}
        aria-label={`選擇活動月份，目前 ${period || label}`}
        >{@render trigger()}</Popover.Trigger
      >
      <Popover.Portal>
        <Popover.Content
          role="dialog"
          aria-label="選擇活動月份"
          sideOffset={6}
          collisionPadding={12}
          class="z-[70] grid max-h-[var(--bits-popover-content-available-height)] w-72 gap-3 overflow-y-auto rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg outline-none"
        >
          {@render options()}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  {:else}
    <Dialog.Root bind:open {onOpenChange}>
      <Dialog.Trigger
        class={triggerClass}
        aria-label={`選擇活動月份，目前 ${period || label}`}
        >{@render trigger()}</Dialog.Trigger
      >
      <Dialog.Portal>
        <Dialog.Overlay
          class="sheet-shade fixed inset-0 z-[70] bg-inverse/45"
        />
        <Dialog.Content
          class="finance-sheet fixed inset-x-0 bottom-0 overflow-y-auto z-[70] grid max-h-[90dvh] gap-2 rounded-t-2xl bg-card px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-card-foreground shadow-2xl outline-none"
        >
          <div class="flex items-center justify-between">
            <Dialog.Title level={2} class="font-semibold"
              >選擇活動月份</Dialog.Title
            >
            <Dialog.Close
              aria-label="關閉月份選擇器"
              class="grid size-11 place-items-center rounded-full text-subtle hover:bg-ink/5"
              ><X class="size-5" /></Dialog.Close
            >
          </div>
          {@render options()}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  {/if}
  <Button
    variant="ghost"
    size="icon"
    class="size-11 rounded-full"
    aria-label="下個月"
    disabled={selectedMonth >= currentMonth}
    onclick={() => select(shiftMonth(selectedMonth, 1))}
    ><ChevronRight /></Button
  >
</div>
