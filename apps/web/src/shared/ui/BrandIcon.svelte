<script module lang="ts">
  import { connectorList } from "@taiwan-fin-hub/shared";
  import { Landmark, ReceiptText } from "@lucide/svelte";

  const icons = import.meta.glob<string>("../brands/*.jpg", {
    eager: true,
    import: "default",
    query: "?url&no-inline",
  });
  // 集保可代帶其他銀行的帳戶，以清冊的銀行代碼優先辨識。
  function resolveId(source: string) {
    if (source.startsWith("bank:")) {
      const code = source.slice(5);
      return connectorList.find((item) => item.bankCode === code)?.id;
    }
    return source.replace(/^connector:/, "");
  }
</script>

<script lang="ts">
  let { source }: { source: string } = $props();
  const id = $derived(resolveId(source));
  const url = $derived(icons[`../brands/${id}.jpg`]);
  let failed = $state<string>();
</script>

<span
  aria-hidden="true"
  class="grid size-9 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-steel/10 text-steel ring-1 ring-inset ring-ink/5"
>
  {#if url && failed !== url}
    <img
      src={url}
      alt=""
      width="36"
      height="36"
      class="size-full object-contain dark:bg-white"
      onerror={() => (failed = url)}
    />
  {:else if id === "einvoice"}
    <ReceiptText class="size-5" />
  {:else}
    <Landmark class="size-5" />
  {/if}
</span>
