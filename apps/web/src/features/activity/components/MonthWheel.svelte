<script lang="ts">
  import { onMount } from "svelte";
  let {
    label,
    months,
    value = $bindable(),
  }: {
    label: string;
    months: string[];
    value: string;
  } = $props();

  let wheel: HTMLDivElement;
  const rowHeight = 40;
  const index = $derived(months.indexOf(value));

  function select(i: number) {
    const next = months[i];
    if (!next) return;
    wheel.scrollTop = i * rowHeight;
    value = next;
  }

  onMount(() => select(index));

  function handleKey(event: KeyboardEvent) {
    const target = new Map([
      ["ArrowUp", index - 1],
      ["ArrowDown", index + 1],
      ["PageUp", index - 12],
      ["PageDown", index + 12],
      ["Home", 0],
      ["End", months.length - 1],
    ]).get(event.key);
    if (target === undefined) return;
    event.preventDefault();
    select(Math.min(months.length - 1, Math.max(0, target)));
  }
</script>

<div class="min-w-0 text-center">
  <div class="mb-1 text-caption text-subtle">{label}</div>
  <div class="relative rounded-xl bg-paper">
    <div
      class="pointer-events-none absolute inset-x-1 top-1/3 h-1/3 rounded-lg bg-steel/10"
    ></div>
    <div
      bind:this={wheel}
      role="spinbutton"
      tabindex="0"
      aria-label={label}
      aria-valuenow={index + 1}
      aria-valuemin={1}
      aria-valuemax={months.length}
      aria-valuetext={value.replace("-", " 年 ") + " 月"}
      class="relative snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl text-sm tabular-nums outline-steel [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style:height={rowHeight * 3 + "px"}
      style:padding-block={rowHeight + "px"}
      onkeydown={handleKey}
      onscroll={() => {
        const next = months[Math.round(wheel.scrollTop / rowHeight)];
        if (next) value = next;
      }}
      onclick={(event) => {
        const offset = event.clientY - wheel.getBoundingClientRect().top;
        select(Math.floor((wheel.scrollTop + offset) / rowHeight) - 1);
      }}
    >
      {#each months as month (month)}
        <div
          aria-hidden="true"
          style:height={rowHeight + "px"}
          class="grid cursor-pointer snap-center select-none place-items-center whitespace-nowrap {value ===
          month
            ? 'font-semibold text-steel'
            : 'text-subtle opacity-60'}"
        >
          {month.replace("-", " 年 ")} 月
        </div>
      {/each}
    </div>
  </div>
</div>
