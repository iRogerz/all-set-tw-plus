<script lang="ts">
  import type {
    CompoundRule,
    BankTransactionResponse,
  } from "@taiwan-fin-hub/shared";
  import Input from "./Input.svelte";
  import Select from "./Select.svelte";
  import { moneyState } from "@/shared/state/money-visibility.svelte";
  let {
    rule = $bindable(),
    transaction,
  }: { rule: CompoundRule; transaction?: BankTransactionResponse } = $props();
  const date = $derived(
    (transaction?.postedDate || transaction?.authorizedAt)?.slice(0, 10),
  );
  const account = $derived(transaction?.accountName || "原帳戶");
  const bank = $derived(
    transaction?.institutionName ||
      transaction?.connectorId ||
      rule.connectorId,
  );
</script>

<div class="grid min-w-0 gap-3 text-sm">
  <label class="grid gap-1.5 font-medium"
    >自訂顯示名稱
    <Input
      maxlength={48}
      placeholder="選填，保留銀行原名"
      value={rule.alias ?? ""}
      oninput={(e: Event) =>
        (rule.alias = (e.currentTarget as HTMLInputElement).value || undefined)}
    />
  </label>
  <p class="border-t border-ink/10 pt-3 font-semibold">符合以下所有條件</p>
  <div class="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
    <Select aria-label="交易名稱比對方式" bind:value={rule.mode}>
      <option value="equals">名稱等於</option><option value="contains"
        >名稱包含</option
      ><option value="starts_with">名稱開頭</option>
    </Select>
    <Input aria-label="原始交易名稱" maxlength={300} bind:value={rule.text} />
  </div>
  <Input
    aria-label="第二關鍵字"
    placeholder="另含關鍵字（選填）"
    maxlength={300}
    value={rule.keyword ?? ""}
    oninput={(e: Event) =>
      (rule.keyword = (e.currentTarget as HTMLInputElement).value || undefined)}
  />
  {#if transaction?.counterparty || rule.counterparty !== undefined}
    <label class="grid gap-1"
      >交易對象包含
      <Input
        maxlength={300}
        placeholder={transaction?.counterparty ?? ""}
        value={rule.counterparty ?? ""}
        oninput={(e: Event) =>
          (rule.counterparty =
            (e.currentTarget as HTMLInputElement).value || undefined)}
      />
    </label>
  {/if}
  {#if transaction}
    <div class="flex flex-wrap gap-2">
      {#each ["銀行", "帳戶"] as label}
        {@const active =
          label === "銀行" ? !!rule.connectorId : !!rule.accountId}
        <button
          type="button"
          class="min-h-10 max-w-full truncate rounded-xl border px-3 text-sm {active
            ? 'border-steel/30 bg-steel/10 text-steel'
            : 'border-ink/10 text-subtle'}"
          aria-pressed={active}
          onclick={() => {
            if (label === "銀行")
              rule.connectorId = active ? undefined : transaction?.connectorId;
            else rule.accountId = active ? undefined : transaction?.accountId;
          }}
        >
          {active ? "✓" : "＋"}
          {label === "銀行" ? bank : account}
        </button>
      {/each}
    </div>
  {:else if bank || rule.accountId}
    <p class="text-caption text-subtle">
      {bank ?? ""}
      {rule.accountId ? "限定原帳戶" : ""}
    </p>
  {/if}
  <label class="flex items-center justify-between gap-3"
    >交易方向
    <select
      class="h-10 rounded-lg border border-ink/10 bg-card px-3"
      bind:value={rule.direction}
    >
      <option value={undefined}>不限</option><option value="expense"
        >支出</option
      ><option value="income">收入</option>
    </select>
  </label>
  {#if rule.currency}
    <fieldset class="grid gap-2">
      <legend class="mb-1">金額範圍（{rule.currency}，填正數）</legend>
      {#if moneyState.hidden}
        <p class="text-caption text-subtle">
          金額已隱藏，請先開啟金額顯示再調整範圍。
        </p>
      {:else}
        <div
          class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2"
        >
          <Input
            aria-label="最低金額"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            placeholder="不限"
            bind:value={rule.min}
          />至
          <Input
            aria-label="最高金額"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            placeholder="不限"
            bind:value={rule.max}
          />
        </div>
        <div class="flex gap-3 text-caption text-steel">
          {#if transaction}<button
              class="py-1"
              type="button"
              onclick={() => {
                if (transaction)
                  rule.min = rule.max = Math.abs(transaction.amount);
              }}>同筆金額</button
            >{/if}
          <button
            type="button"
            class="py-1"
            onclick={() => {
              rule.min = rule.max = undefined;
            }}>不限金額</button
          >
        </div>
      {/if}
    </fieldset>
  {/if}
  <fieldset>
    <legend class="mb-1">每月入帳日（選填）</legend>
    <div
      class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2"
    >
      <Input
        aria-label="每月起日"
        type="number"
        min="1"
        max="31"
        inputmode="numeric"
        placeholder="1 日"
        bind:value={rule.firstDay}
      />至
      <Input
        aria-label="每月迄日"
        type="number"
        min="1"
        max="31"
        inputmode="numeric"
        placeholder="31 日"
        bind:value={rule.lastDay}
      />
    </div>
  </fieldset>
  {#if date}
    <label class="flex items-center gap-2 py-1"
      ><input
        class="size-4 accent-primary"
        type="checkbox"
        checked={!rule.fromDate}
        onchange={(e) =>
          (rule.fromDate = e.currentTarget.checked ? undefined : date)}
      />也套用到 {date} 之前的交易</label
    >
  {:else if !transaction}
    <label class="grid gap-1"
      >生效日（留空包含過去所有交易）<Input
        type="date"
        value={rule.fromDate ?? ""}
        onchange={(e: Event) =>
          (rule.fromDate =
            (e.currentTarget as HTMLInputElement).value || undefined)}
      /></label
    >
  {/if}
</div>
