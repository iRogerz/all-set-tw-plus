<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog } from "bits-ui";
  import { Check, X } from "@lucide/svelte";
  import ReportSwitch from "./ReportSwitch.svelte";

  let {
    open = $bindable(),
    names,
    loading,
    failed,
    retry,
    mode,
    selected,
    apply,
    details,
    resetDetails,
  }: {
    details?: Snippet<[string[], boolean]>;
    resetDetails?: () => void;
    open: boolean;
    names: string[];
    loading: boolean;
    failed: boolean;
    retry: () => void;
    mode: "include" | "exclude";
    selected: string[];
    apply: (mode: "include" | "exclude", tags: string[]) => void;
  } = $props();
  let query = $state("");
  const searchTerm = $derived(query.trim().replace(/^#/, "").toLowerCase());
  const matches = $derived(
    names.filter((name) => name.toLowerCase().includes(searchTerm)),
  );
  let exclude = $state(false);
  let draft = $state<string[]>([]);
  $effect(() => {
    if (open) {
      query = "";
      exclude = mode === "exclude";
      draft = [...selected];
    }
  });
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="sheet-shade fixed inset-0 z-[70] bg-inverse/45" />
    <Dialog.Content
      class="finance-sheet fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[85dvh] max-w-lg flex-col gap-3 rounded-t-2xl bg-card px-5 pt-2 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-ink shadow-2xl outline-none"
    >
      <div class="mx-auto h-1 w-10 shrink-0 rounded-full bg-ink/15"></div>
      <div class="flex items-center justify-between">
        <Dialog.Title class="text-lg font-semibold"
          >{details ? "篩選明細" : "篩選標籤"}</Dialog.Title
        >
        <Dialog.Close
          aria-label={details ? "關閉明細篩選" : "關閉標籤篩選"}
          class="grid size-11 place-items-center text-subtle"
          ><X size={20} /></Dialog.Close
        >
      </div>
      <div class="min-h-0 overflow-y-auto overscroll-contain grid gap-3">
        {#if details}
          {@render details(draft, exclude)}
        {/if}
        <div
          class={details
            ? "grid grid-cols-[auto_minmax(0,1fr)] gap-4 items-center"
            : ""}
        >
          {#if details}<h3 class="text-sm font-semibold">標籤</h3>{/if}
          <ReportSwitch
            label="標籤篩選方式"
            first="只看所選"
            second="排除所選"
            selectedSecond={exclude}
            onChange={(v) => (exclude = v)}
          />
        </div>
        <Dialog.Description class="text-caption text-subtle"
          >符合任一所選標籤即套用。依交易日期統計，不含標籤獨立支出。</Dialog.Description
        >
        {#if names.length > 8}
          <input
            type="search"
            aria-label="搜尋標籤"
            placeholder="搜尋標籤"
            class="min-h-11 w-full rounded-xl bg-paper px-3"
            bind:value={query}
          />
        {/if}
        <div>
          {#if failed}
            <button class="min-h-11 text-coral" onclick={retry}
              >載入標籤失敗，點此重試</button
            >
          {:else if loading}
            <p role="status" class="py-3 text-sm text-subtle">讀取中…</p>
          {:else}
            {#each matches as name (name)}
              {@const active = draft.includes(name)}
              <button
                class="flex min-h-12 w-full items-center justify-between gap-2 border-b border-ink/5 py-2 text-left text-sm aria-pressed:font-semibold aria-pressed:text-steel"
                aria-pressed={active}
                onclick={() =>
                  (draft = active
                    ? draft.filter((v) => v !== name)
                    : [...draft, name])}
              >
                <span class="break-all">#{name}</span>
                <span
                  class="grid size-5 shrink-0 place-items-center rounded-md {active
                    ? 'bg-steel-solid text-white'
                    : 'border border-ink/25'}"
                  >{#if active}<Check size={15} />{/if}</span
                >
              </button>
            {:else}<p class="py-3 text-sm text-subtle">
                {names.length
                  ? "找不到符合的標籤"
                  : "尚無標籤，可從交易明細新增。"}
              </p>{/each}
          {/if}
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-4 pt-1">
        <button
          class="min-h-11 px-2 text-sm text-subtle"
          onclick={() => {
            query = "";
            exclude = false;
            draft = [];
            resetDetails?.();
          }}>清空</button
        >
        <button
          class="min-h-11 flex-1 rounded-xl bg-steel-solid font-semibold text-white"
          onclick={() => {
            apply(exclude ? "exclude" : "include", draft);
            open = false;
          }}
          >套用{!details && draft.length
            ? "（" + draft.length + "）"
            : ""}</button
        >
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
