<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "@/shared/utils/cn";
  let {
    children,
    class: className = "",
  }: { children?: Snippet; class?: string } = $props();
</script>

<div class={cn("p-5 max-md:px-3.5 max-md:pb-3.5 pt-0", className)}>
  {@render children?.()}
</div>
