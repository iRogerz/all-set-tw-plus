<script lang="ts">
  import type { Snippet } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { prefersReducedMotion } from "svelte/motion";
  // 動畫只改單一軌道，不量測內容高度；Svelte 在反向點擊時沿用進度。
  function reveal(_node: HTMLElement) {
    return {
      duration: prefersReducedMotion.current ? 0 : 225,
      easing: cubicOut,
      css: (t: number) => `grid-template-rows: ${t}fr;`,
    };
  }

  let { expanded, children }: { expanded: boolean; children: Snippet } =
    $props();
</script>

<div inert={!expanded}>
  {#if expanded}
    <div class="grid min-w-0" transition:reveal>
      <div class="min-h-0 overflow-clip">{@render children()}</div>
    </div>
  {/if}
</div>
