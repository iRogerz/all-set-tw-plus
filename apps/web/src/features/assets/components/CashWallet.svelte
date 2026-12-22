<script lang="ts">
  import AccountDisclosure from "./AccountDisclosure.svelte";
  import { ChevronRight, Wallet } from "@lucide/svelte";
  import { createQuery, useQueryClient } from "@tanstack/svelte-query";
  import {
    MANUAL_ACCOUNT_ID,
    type CashRulesResponse,
    type CashRuleRequest,
    type ManualTransactionsResponse,
  } from "@taiwan-fin-hub/shared";
  import type { ApiClient } from "@/shared/api/client";
  import { queryKeys } from "@/shared/api/query-keys";
  import type { BankAccountRow } from "@/data/bank/types";
  import { formatCurrency } from "@/shared/format/financial";
  let { api, accounts }: { api: ApiClient; accounts: BankAccountRow[] } =
    $props();
  const qc = useQueryClient();
  const cash = $derived(accounts.find((a) => a.id === MANUAL_ACCOUNT_ID));
  const eligible = $derived(
    accounts.filter(
      (a) =>
        a.currency === "TWD" &&
        ["savings", "checking", "deposit"].includes(a.accountType ?? "") &&
        a.connectorId !== "manual",
    ),
  );
  let open = $state(false),
    saving = $state(false),
    error = $state(""),
    notice = $state(""),
    target = $state<number>();
  const rules = createQuery(() => ({
    queryKey: queryKeys.cashRules,
    enabled: open && eligible.length > 0,
    queryFn: () => api.get<CashRulesResponse>("/api/cash-rules"),
  }));
  async function toggle(accountId: string, enabled: boolean) {
    if (saving) return;
    saving = true;
    error = notice = "";
    try {
      const data = await api.put<CashRulesResponse>("/api/cash-rules", {
        accountId,
        enabled,
      } satisfies CashRuleRequest);
      qc.setQueryData(queryKeys.cashRules, data);
      notice = enabled
        ? "已開啟，從今天的新提款開始。"
        : "已關閉，已轉入的現金保留。";
    } catch {
      error = "無法更新提款規則，請重試。";
    } finally {
      saving = false;
    }
  }
  async function adjust(e: SubmitEvent) {
    e.preventDefault();
    if (saving || target === undefined) return;
    saving = true;
    error = notice = "";
    try {
      const result = await api.post<ManualTransactionsResponse>(
        "/api/manual-transactions",
        { balance: target },
      );
      target = undefined;
      await Promise.all(
        [queryKeys.bank, queryKeys.summary, queryKeys.netWorthHistory].map(
          (queryKey) => qc.invalidateQueries({ queryKey }),
        ),
      );
      notice = "現金餘額已校正為 " + formatCurrency(result.balance);
    } catch {
      error = "無法確認餘額，請重新整理後確認。";
    } finally {
      saving = false;
    }
  }
</script>

<section
  aria-label="現金錢包"
  class="min-w-0 rounded-xl bg-card shadow-[0_1px_5px_rgba(24,60,72,0.05)]"
>
  <button
    type="button"
    class="finance-row flex w-full items-center gap-2 px-3.5 py-3 text-left"
    aria-expanded={open}
    onclick={() => {
      open = !open;
      error = notice = "";
      target = undefined;
    }}
  >
    <span
      class="grid size-9 place-items-center rounded-full bg-steel/10 text-steel"
      ><Wallet size={20} /></span
    >
    <span class="grow text-base font-medium">現金錢包</span>
    <strong class="text-base tabular-nums text-ink"
      >{formatCurrency(cash?.balance ?? 0)}</strong
    >
    <ChevronRight
      size={16}
      class={open
        ? "rotate-90 text-steel transition-transform"
        : "text-subtle transition-transform"}
    />
  </button>
  <AccountDisclosure expanded={open}>
    <div class="grid gap-4 border-t border-ink/10 p-4 text-sm">
      <form class="grid min-w-0 gap-2" onsubmit={adjust}>
        <label for="wallet-balance" class="font-semibold">實際現金餘額</label>
        <div class="flex gap-2">
          <input
            id="wallet-balance"
            class="min-h-11 min-w-0 flex-1 rounded-lg bg-paper px-3 text-base"
            type="number"
            min="0"
            max="1000000000"
            inputmode="numeric"
            required
            step="1"
            placeholder="輸入手上的現金"
            bind:value={target}
            disabled={saving}
          />
          <button
            type="submit"
            class="rounded-lg bg-steel-solid px-4 font-medium text-white disabled:opacity-50"
            disabled={saving ||
              target === undefined ||
              target === cash?.balance}>{cash ? "校正餘額" : "設定餘額"}</button
          >
        </div>
        <p class="text-caption text-subtle">
          只調整差額，不列入收支。日常現金消費可到「明細」點鉛筆記帳。
        </p>
      </form>
      <div class="border-t border-ink/10 pt-3">
        <h3 class="font-semibold">ATM 提款自動轉入</h3>
        <p class="mt-1 text-caption text-subtle">
          開啟後，從今天起新入帳的台幣提款會轉入錢包，不計收支。只辨識明確的提款摘要，含手續費的合併扣款請手動確認。請勿再手動轉入同筆提款。
        </p>
        {#if !eligible.length}<p class="mt-3 text-subtle">
            連結台幣存款帳戶後可設定。
          </p>
        {:else if rules.isError}<button
            class="min-h-11 text-coral"
            onclick={() => rules.refetch()}>規則讀取失敗，點此重試</button
          >
        {:else if rules.isPending}<p class="mt-3 text-subtle">正在讀取…</p>
        {:else}
          {#each eligible as a (a.id)}
            {@const enabled = rules.data?.accountIds.includes(a.id) ?? false}
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              class="flex min-h-14 w-full items-center justify-between gap-3 border-b border-ink/5 py-2 text-left last:border-0"
              disabled={saving || rules.isFetching}
              onclick={() => toggle(a.id, !enabled)}
            >
              <span class="min-w-0 break-words"
                >{a.institutionName ?? a.connectorId}
                <span class="text-caption text-subtle"
                  >{a.accountName ?? "存款"}{a.accountLast4
                    ? " · " + a.accountLast4
                    : ""}</span
                ></span
              >
              <span
                class="flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors {enabled
                  ? 'bg-steel-solid'
                  : 'bg-ink/25'}"
                ><span
                  class="size-5 rounded-full bg-white shadow-sm transition-transform {enabled
                    ? 'translate-x-5'
                    : ''}"
                ></span></span
              >
            </button>
          {/each}
        {/if}
      </div>
      {#if error}<p role="alert" class="text-coral">
          {error}
        </p>{:else if notice}<p role="status" class="text-steel">
          {notice}
        </p>{/if}
    </div>
  </AccountDisclosure>
</section>
