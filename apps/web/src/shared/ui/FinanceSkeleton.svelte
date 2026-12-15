<script lang="ts">
  let {
    layout,
    label,
  }: {
    layout: "overview" | "assets" | "activity" | "invoice" | "chart";
    label: string;
  } = $props();
</script>

<div role="status">
  <span class="sr-only">{label}</span>
  <div aria-hidden="true" class="grid gap-3 motion-safe:animate-pulse">
    {#if layout === "chart"}
      <div class="h-64 rounded-xl bg-ink/5"></div>
    {:else}
      {#if layout === "overview" || layout === "assets"}
        <div class="finance-panel grid gap-5">
          <div class="h-4 w-20 rounded bg-ink/10"></div>
          {#if layout === "overview"}
            <div class="h-8 w-2/5 rounded-lg bg-ink/10"></div>
          {:else}
            <div class="h-3 rounded-full bg-ink/10"></div>
          {/if}
          <div class="grid grid-cols-2 gap-5 border-t border-ink/5 pt-4">
            {#each [1, 2, 3, 4] as _}
              <div class="grid gap-2">
                <div class="h-3 w-14 rounded bg-ink/5"></div>
                <div class="h-4 w-3/5 rounded bg-ink/10"></div>
              </div>
            {/each}
          </div>
        </div>
      {/if}
      <div class={layout === "invoice" ? "mt-3" : "finance-panel"}>
        {#if layout !== "invoice"}<div
            class="mb-2 h-4 w-24 rounded bg-ink/10"
          ></div>{/if}
        {#each Array(layout === "overview" || layout === "invoice" ? 2 : 5) as _, i}
          <div
            class="flex items-center gap-3 border-b border-ink/5 py-3 last:border-0"
          >
            {#if layout !== "invoice"}<div
                class="size-9 rounded-full bg-ink/10"
              ></div>{/if}
            <div class="grid flex-1 gap-2">
              <div
                class="h-3 rounded bg-ink/10 {i % 2 ? 'w-2/5' : 'w-3/5'}"
              ></div>
              <div class="h-2.5 w-1/3 rounded bg-ink/5"></div>
            </div>
            <div class="h-4 w-16 rounded bg-ink/10"></div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
