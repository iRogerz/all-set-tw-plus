<script lang="ts">
  import type { Snippet } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { prefersReducedMotion } from "svelte/motion";
  import { slide } from "svelte/transition";

  let { expanded, children }: { expanded: boolean; children: Snippet } =
    $props();
</script>

<div inert={!expanded}>
  {#if expanded}
    <div
      transition:slide={{
        duration: prefersReducedMotion.current ? 0 : 200,
        easing: cubicOut,
      }}
    >
      {@render children()}
    </div>
  {/if}
</div>
