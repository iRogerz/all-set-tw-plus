<script lang="ts">
  import { Tag, X, Plus } from "@lucide/svelte";
  import { BANK_TRANSACTION_NOTE_MAX_LENGTH } from "@taiwan-fin-hub/shared";
  import { tagsOf, changeTag, validTag, isInvestmentTag } from "../model/tags";
  let {
    note = "",
    inheritedTags = [],
    suggestions,

    busy,
    onSave,
  }: {
    note?: string;
    inheritedTags?: string[];
    suggestions: string[];

    busy: boolean;
    onSave: (note: string) => Promise<unknown>;
  } = $props();
  let draft = $state("");
  let editing = $state(false);
  let error = $state("");
  const tags = $derived(tagsOf(note).filter((t) => !isInvestmentTag(t)));
  const name = $derived(draft.trim().replace(/^#/, ""));
  const reserved = $derived(isInvestmentTag(name));
  async function update(old: string, next: string) {
    if (busy) return;
    error = "";
    let value: string;
    try {
      value = changeTag(note, old, next);
    } catch {
      error = "備註長度不足，請先縮短備註";
      return;
    }
    if (value.length > BANK_TRANSACTION_NOTE_MAX_LENGTH) {
      error = "備註長度不足，請先縮短備註";
      return;
    }
    try {
      await onSave(value);
      draft = "";
      editing = false;
    } catch {
      error = "儲存失敗，請重試";
    }
  }
</script>

<section class="grid gap-2 border-b border-ink/10 py-4">
  <div class="flex items-center justify-between">
    <h3 class="flex items-center gap-2 font-semibold">
      <Tag size={17} class="text-steel" />標籤
    </h3>
    <button
      class="flex min-h-10 items-center gap-1 text-sm font-medium text-steel"
      disabled={busy}
      onclick={() => (editing = !editing)}
      >{#if editing}完成{:else}<Plus size={16} />新增標籤{/if}</button
    >
  </div>
  {#each inheritedTags.filter((v) => !tags.includes(v)) as tag}<span
      class="text-caption text-steel">#{tag} · 隨原消費</span
    >{/each}
  {#if tags.length}<div class="flex flex-wrap gap-2">
      {#each tags as tag (tag)}<button
          class="flex min-h-10 items-center gap-2 rounded-full bg-steel/10 px-3 text-sm text-steel break-all"
          disabled={busy}
          aria-label={"移除標籤 " + tag}
          onclick={() => update(tag, "")}>#{tag}<X size={14} /></button
        >{/each}
    </div>{/if}
  {#if editing}
    <form
      class="flex gap-2"
      onsubmit={(e) => {
        e.preventDefault();
        if (!reserved && validTag(name) && !tags.includes(name))
          void update("", name);
      }}
    >
      <input
        class="min-w-0 flex-1 rounded-xl bg-paper px-3 py-2"
        aria-label="標籤名稱"
        placeholder="例如 春季旅行"
        bind:value={draft}
      />
      <button
        class="rounded-xl bg-steel-solid px-4 py-2 text-white disabled:opacity-40"
        disabled={busy || reserved || !validTag(name) || tags.includes(name)}
        >加入</button
      >
    </form>
    {#if reserved}<p class="text-caption text-subtle">
        此名稱供投資分析使用，請改用其他標籤。
      </p>{/if}
    {#if name && !validTag(name)}<p class="text-caption text-subtle">
        限 24 字內的文字、數字、底線或連字號
      </p>{/if}
    <div class="flex flex-wrap gap-2">
      {#each suggestions
        .filter((t) => !tags.includes(t) && t.includes(name))
        .slice(0, 12) as tag (tag)}<button
          class="rounded-full bg-ink/5 px-3 py-2 text-sm break-all"
          disabled={busy}
          onclick={() => update("", tag)}>#{tag}</button
        >{/each}
    </div>
  {/if}
  {#if error}<p role="alert" class="text-coral">{error}</p>{/if}
</section>
