<script lang="ts">
  import CashWallet from "./components/CashWallet.svelte";
  import AccountDisclosure from "./components/AccountDisclosure.svelte";
  import FinanceSkeleton from "@/shared/ui/FinanceSkeleton.svelte";
  import BrandIcon from "@/shared/ui/BrandIcon.svelte";
  import { createQuery } from "@tanstack/svelte-query";
  import { ChevronRight } from "@lucide/svelte";
  import { exchangeRatesQuery, manualAssetsQuery } from "@/data/assets/queries";
  import { bankAccountsQuery, creditCardBillsQuery } from "@/data/bank/queries";
  import { investmentsQuery } from "@/data/investments/queries";
  import type { ApiClient } from "@/shared/api/client";
  import { isFailedWithoutData } from "@/shared/api/query-state";
  import {
    formatCurrency,
    rateMap,
    normalizeFinancialDate,
  } from "@/shared/format/financial";
  import { groupInvestmentPositions } from "@/data/investments/holding-groups";
  import { tick } from "svelte";
  import NetWorthSummary, {
    type AssetSection,
  } from "@/shared/ui/NetWorthSummary.svelte";
  import { createAssetSync } from "@/data/assets/asset-sync.svelte";
  import EmptyState from "@/shared/ui/EmptyState.svelte";
  import InvestmentSources from "./components/InvestmentSources.svelte";
  import InstitutionDetails from "./components/InstitutionDetails.svelte";
  import InvestmentWorkspace from "./components/InvestmentWorkspace.svelte";
  import ManualAssets from "./ManualAssets.svelte";
  import { calculateAssetSummary } from "./model/summary";
  import type { InstitutionAssetGroup } from "./model/summary";

  type LedgerItem =
    | {
        key: string;
        kind: "institution";
        label: string;
        group: InstitutionAssetGroup;
      }
    | { key: "investments"; kind: "investments"; label: "投資" }
    | { key: "crypto"; kind: "crypto"; label: "加密貨幣" }
    | { key: "manual-assets"; kind: "manual-assets"; label: "其他資產" };

  import {
    connectorList,
    type ConnectorId,
    EMPTY_INVESTMENT_SOURCE_ID,
  } from "@taiwan-fin-hub/shared";
  import AddSourceDialog from "../settings/components/AddSourceDialog.svelte";
  import { groupSourcesByStatus } from "../settings/model/sources";
  let {
    api,
    assetPicker = $bindable(false),
    onPick,
  }: {
    api: ApiClient;
    assetPicker?: boolean;
    onPick: (id: ConnectorId) => void;
  } = $props();

  const bank = createQuery(() => bankAccountsQuery(() => api));
  const bills = createQuery(() => creditCardBillsQuery(() => api));
  const investments = createQuery(() => investmentsQuery(() => api));

  const manual = createQuery(() => manualAssetsQuery(() => api));
  const sync = createAssetSync(() => api);
  const rates = createQuery(() => exchangeRatesQuery(() => api));

  const available = $derived(
    groupSourcesByStatus(connectorList, sync.jobs.data ?? []).available,
  );
  const visibleAccounts = $derived(sync.currentAccounts(bank.data ?? []));
  const summary = $derived(
    calculateAssetSummary({
      bank: { accounts: visibleAccounts, transactions: [] },
      investments: (investments.data ?? []).filter(
        (row) =>
          row.sourceId !== EMPTY_INVESTMENT_SOURCE_ID &&
          !row.sourceId.startsWith(EMPTY_INVESTMENT_SOURCE_ID + ":"),
      ),
      manualAssets: manual.data ?? [],
      rates: rates.data,
    }),
  );
  const rateLookup = $derived(rateMap(rates.data));
  const {
    securityPositions,
    cryptoPositions,
    holdingCount,
    cryptoHoldingCount,
  } = $derived(summary);
  const securities = $derived(
    groupInvestmentPositions(securityPositions, rateLookup),
  );
  const exchanges = $derived(
    groupInvestmentPositions(cryptoPositions, rateLookup),
  );
  const exchangeCount = $derived(exchanges.length);

  const showInvestments = $derived(securities.length > 0);
  const loading = $derived(
    sync.jobs.isPending ||
      bank.isPending ||
      investments.isPending ||
      manual.isPending ||
      rates.isPending,
  );
  const failed = $derived(
    [bank, investments, manual, rates].some(isFailedWithoutData),
  );
  const ledgerItems = $derived<LedgerItem[]>([
    ...summary.institutionGroups.map((group): LedgerItem => ({
      key: group.key,
      kind: "institution",
      label: group.institution,
      group,
    })),
    ...(showInvestments
      ? ([{ key: "investments", kind: "investments", label: "投資" }] as const)
      : []),
    ...(cryptoPositions.length > 0
      ? ([{ key: "crypto", kind: "crypto", label: "加密貨幣" }] as const)
      : []),
    ...((manual.data?.length ?? 0) > 0
      ? ([
          {
            key: "manual-assets",
            kind: "manual-assets",
            label: "其他資產",
          },
        ] as const)
      : []),
  ]);

  let selectedKey = $state<string>();
  let expandedKey = $state<string | null>(null);
  let otherAssets = $state<{ openAdd: () => void }>();
  const activeKey = $derived(
    selectedKey && ledgerItems.some((item) => item.key === selectedKey)
      ? selectedKey
      : ledgerItems[0]?.key,
  );
  const activeItem = $derived(
    ledgerItems.find((item) => item.key === activeKey),
  );
  const mobileExpandedKey = $derived(expandedKey);

  let desktopLedger = $state<HTMLElement>();
  async function openAsset(section: AssetSection) {
    selectedKey =
      section === "bank"
        ? summary.institutionGroups.find((group) => group.accounts.length)?.key
        : section;
    if (section === "bank") expandedKey = null;
    await tick();
    if (desktopLedger?.offsetWidth) {
      const row = desktopLedger.querySelector<HTMLButtonElement>(
        'button[aria-pressed="true"]',
      );
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
      desktopLedger.scrollIntoView({ block: "nearest" });
    } else {
      const heading = document.getElementById("asset-" + section);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start" });
    }
  }

  const paymentTarget = window.history.state?.paymentTarget as
    { accountId: string; dueDate: string } | undefined;

  async function openPayment(accountId: string, dueDate: string) {
    const group = summary.institutionGroups.find(
      (group) =>
        group.cards.some((card) => card.id === accountId) ||
        group.loans.some((loan) => loan.id === accountId),
    );
    if (!group) return openAsset("bank");
    selectedKey = expandedKey = group.key;
    await tick();
    const prefix = desktopLedger?.offsetWidth ? "desktop" : "mobile";
    let target = document.getElementById(prefix + "-loan-" + accountId);
    if (!target) {
      const list = document.getElementById(prefix + "-card-bills");
      if (!(list instanceof HTMLDetailsElement)) return;
      list.open = true;
      const bill = bills.data?.find(
        (row) =>
          row.accountId === accountId &&
          normalizeFinancialDate(row.paymentDueDate ?? undefined).slice(
            0,
            10,
          ) === dueDate,
      );
      target =
        (bill && document.getElementById(prefix + "-bill-" + bill.id)) ??
        list.querySelector("summary");
    }
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }

  let pendingSection = window.history.state?.assetSection as
    AssetSection | undefined;
  $effect(() => {
    if (!loading && !failed && pendingSection && ledgerItems.length) {
      if (paymentTarget && bills.isPending) return;
      const section = pendingSection;
      pendingSection = undefined;
      if (paymentTarget)
        void openPayment(paymentTarget.accountId, paymentTarget.dueDate);
      else void openAsset(section);
    }
  });

  function toggleMobile(key: string) {
    expandedKey = mobileExpandedKey === key ? null : key;
  }
</script>

<AddSourceDialog
  bind:open={assetPicker}
  sources={available}
  connectedCount={connectorList.length - available.length}
  onSelect={onPick}
  onSelectedClose={() => {}}
/>
{#if loading}
  <FinanceSkeleton layout="assets" label="載入資產清冊中" />
{:else if failed}
  <EmptyState
    alert
    title="無法載入資產清冊"
    body="部分必要資料目前無法取得，請稍後再試。"
  />
{:else}
  <div class="grid min-w-0 max-w-full gap-3 pt-3 md:pt-0">
    {#if summary.missingCurrencies.length > 0}
      <div
        class="rounded-xl border border-coral/25 bg-coral/5 px-4 py-3 text-sm text-ink"
        role="status"
      >
        <p class="font-semibold">部分外幣資產尚未納入新台幣總額</p>
        <p class="mt-1 text-caption text-subtle">
          缺少 {summary.missingCurrencies.join("、")} 匯率；原始幣別金額仍會顯示在清冊中。
        </p>
      </div>
    {/if}

    <NetWorthSummary
      mobileView="allocation"
      {openAsset}
      {summary}
      today={sync.today}
      latestAssetSync={sync.latestAssetSync}
      baseline={rates.data
        ? sync.latestSyncReport.data?.previousMonthNetWorth
        : undefined}
    />

    <CashWallet {api} accounts={visibleAccounts} />
    {#if !manual.data?.length}
      <button
        class="min-h-11 justify-self-center rounded-full px-4 text-sm font-semibold text-steel hover:bg-steel/5"
        onclick={() => otherAssets?.openAdd()}>＋ 新增資產</button
      >
      <ManualAssets
        bind:this={otherAssets}
        {api}
        variant="embedded"
        hideSummary
      />
    {/if}
    {#if ledgerItems.length}
      <section
        bind:this={desktopLedger}
        class="hidden overflow-hidden rounded-xl bg-card h-[620px] min-w-0 grid-cols-[minmax(320px,0.9fr)_minmax(360px,1.1fr)] border-t border-ink/10 xl:grid"
        aria-label="資產清冊"
      >
        <div
          class="flex min-h-0 flex-col overflow-hidden border-r border-ink/10"
        >
          <header
            class="flex items-center justify-between gap-3 border-b border-ink/10 px-3 py-4"
          >
            <div>
              <h2 class="font-semibold">帳戶與資產</h2>
              <p class="mt-1 text-caption text-subtle">
                同一金融機構的帳戶與信用卡合併顯示
              </p>
            </div>
            <span class="text-caption text-subtle">
              {ledgerItems.length} 項
            </span>
          </header>
          <div class="min-h-0 flex-1 overflow-y-auto">
            {#if summary.institutionGroups.length > 0}
              <p class="px-3 py-2 text-caption font-medium text-subtle">
                金融機構
              </p>
              {#each summary.institutionGroups as group (group.key)}
                <button
                  class={`grid min-h-[68px] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-ink/8 px-3 py-2 text-left transition hover:bg-ink/3 ${activeKey === group.key ? "bg-ink/4 shadow-[inset_3px_0_0_var(--color-steel)]" : ""}`}
                  type="button"
                  aria-pressed={activeKey === group.key}
                  onclick={() => (selectedKey = group.key)}
                >
                  <BrandIcon source={group.key} />
                  <span class="min-w-0">
                    <strong class="block truncate text-base">
                      {group.institution}
                    </strong>
                    <small class="mt-1 block truncate text-caption text-subtle">
                      {group.depositAccountCount} 帳戶 · {group.loans.length} 貸款
                      · {group.cardAccountCount}
                      信用卡帳戶{group.foreignCurrencies.length
                        ? ` · 含 ${group.foreignCurrencies.join("、")}`
                        : ""}
                    </small>
                  </span>
                  <span class="text-right">
                    <strong class="block text-base tabular-nums text-steel">
                      {group.accounts.length
                        ? formatCurrency(group.assetTotalTwd)
                        : "—"}
                    </strong>
                    <small
                      class={`mt-1 block text-caption tabular-nums ${group.cards.length || group.loans.length ? "text-coral" : "text-subtle"}`}
                    >
                      {#if group.cards.length && group.loans.length}
                        {group.hasUnknownCardBalance
                          ? "信用卡資料不完整"
                          : `${group.debtTotalTwd < 0 ? "溢繳" : "卡債"} ${formatCurrency(-group.debtTotalTwd)}`}
                        · {group.hasUnknownLoanBalance
                          ? "貸款資料不完整"
                          : `貸款 ${formatCurrency(group.loanDebtTotalTwd)}`}
                      {:else if group.loans.length}
                        {group.hasUnknownLoanBalance
                          ? "貸款資料不完整"
                          : `貸款 ${formatCurrency(group.loanDebtTotalTwd)}`}
                      {:else if group.cards.length}
                        {group.hasUnknownCardBalance
                          ? "信用卡資料不完整"
                          : `${group.debtTotalTwd < 0 ? "溢繳" : "卡債"} ${formatCurrency(-group.debtTotalTwd)}`}
                      {:else}
                        無負債帳戶
                      {/if}
                    </small>
                  </span>
                </button>
              {/each}
            {/if}

            {#if showInvestments}
              <button
                class={`grid min-h-[68px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-ink/8 px-3 py-2 text-left transition hover:bg-ink/3 ${activeKey === "investments" ? "bg-ink/4 shadow-[inset_3px_0_0_var(--color-steel)]" : ""}`}
                type="button"
                aria-pressed={activeKey === "investments"}
                onclick={() => (selectedKey = "investments")}
              >
                <span class="min-w-0">
                  <strong class="block text-sm">投資</strong>
                  <small class="mt-1 block text-caption text-subtle">
                    {holdingCount} 個持倉 · {securities.length} 個來源
                  </small>
                </span>
                <strong class="text-sm tabular-nums text-steel">
                  {formatCurrency(summary.investmentTotal)}
                </strong>
              </button>
            {/if}

            {#if cryptoPositions.length > 0}
              <button
                class={`grid min-h-[68px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-ink/8 px-3 py-2 text-left transition hover:bg-ink/3 ${activeKey === "crypto" ? "bg-ink/4 shadow-[inset_3px_0_0_var(--color-steel)]" : ""}`}
                type="button"
                aria-pressed={activeKey === "crypto"}
                onclick={() => (selectedKey = "crypto")}
              >
                <span class="min-w-0">
                  <strong class="block text-sm">加密貨幣</strong>
                  <small class="mt-1 block text-caption text-subtle">
                    {cryptoHoldingCount} 個持倉 · {exchangeCount} 個交易所
                  </small>
                </span>
                <strong
                  class={`text-sm tabular-nums ${summary.cryptoTotal < 0 ? "text-coral" : "text-steel"}`}
                >
                  {formatCurrency(summary.cryptoTotal)}
                </strong>
              </button>
            {/if}

            {#if (manual.data?.length ?? 0) > 0}
              <button
                class={`grid min-h-[68px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-ink/8 px-3 py-2 text-left transition hover:bg-ink/3 ${activeKey === "manual-assets" ? "bg-ink/4 shadow-[inset_3px_0_0_var(--color-steel)]" : ""}`}
                type="button"
                aria-pressed={activeKey === "manual-assets"}
                onclick={() => (selectedKey = "manual-assets")}
              >
                <span class="min-w-0">
                  <strong class="block text-sm">其他資產</strong>
                  <small class="mt-1 block text-caption text-subtle">
                    {summary.manualCount} 筆 · 手動維護估值
                  </small>
                </span>
                <strong class="text-sm tabular-nums text-moss">
                  {formatCurrency(summary.manualTotal)}
                </strong>
              </button>
            {/if}
          </div>
        </div>

        <div class="min-h-0 overflow-y-auto">
          {#if activeItem?.kind === "institution"}
            <InstitutionDetails
              group={activeItem.group}
              bills={bills.data ?? []}
              billsPending={bills.isPending}
              billsError={isFailedWithoutData(bills)}
              {api}
              accounts={visibleAccounts}
            />
          {:else if activeItem?.kind === "investments"}
            <InvestmentWorkspace
              positions={securityPositions}
              rates={rateLookup}
              total={summary.investmentTotal}
            />
          {:else if activeItem?.kind === "crypto"}
            <InvestmentWorkspace
              crypto
              positions={cryptoPositions}
              rates={rateLookup}
              total={summary.cryptoTotal}
            />
          {:else if activeItem?.kind === "manual-assets"}
            <ManualAssets {api} variant="embedded" />
          {/if}
        </div>
      </section>

      <section class="grid min-w-0 gap-3 xl:hidden" aria-label="資產清冊">
        {#if summary.institutionGroups.length > 0}
          <section class="finance-panel" aria-labelledby="asset-bank">
            <div class="flex items-start justify-between gap-3 pb-1">
              <div class="min-w-0">
                <h2
                  id="asset-bank"
                  tabindex="-1"
                  class="scroll-mt-24 text-base font-semibold"
                >
                  金融機構
                </h2>
                <p class="mt-1 text-caption text-subtle">
                  {summary.institutionGroups.length} 個機構
                </p>
              </div>
              <strong
                class="text-lg font-medium tracking-tight tabular-nums text-steel"
              >
                {formatCurrency(
                  summary.institutionGroups.reduce(
                    (sum, g) => sum + g.assetTotalTwd,
                    0,
                  ),
                )}
              </strong>
            </div>
            {#each summary.institutionGroups as group (group.key)}
              <div
                class={mobileExpandedKey === group.key
                  ? "border-b border-ink/15 last:border-b-0"
                  : "border-b border-ink/8 last:border-b-0"}
              >
                <button
                  class="grid min-h-[76px] w-full grid-cols-[auto_minmax(0,1fr)_auto_16px] items-center gap-2 py-2 text-left"
                  type="button"
                  aria-expanded={mobileExpandedKey === group.key}
                  onclick={() => toggleMobile(group.key)}
                >
                  <BrandIcon source={group.key} />
                  <span class="min-w-0">
                    <strong class="block truncate text-base"
                      >{group.institution}</strong
                    >
                    <small class="mt-1 block text-sm text-subtle"
                      >{[
                        group.depositAccountCount &&
                          group.depositAccountCount + " 帳戶",
                        group.cardAccountCount &&
                          group.cardAccountCount + " 信用卡帳戶",
                        group.loans.length && group.loans.length + " 貸款",
                      ]
                        .filter(Boolean)
                        .join(" · ")}</small
                    >
                  </span>
                  <span class="text-right tabular-nums">
                    {#if group.accounts.length}<strong
                        class="block text-base text-steel"
                        >{formatCurrency(group.assetTotalTwd)}</strong
                      >{/if}
                    {#if group.cards.length}<span
                        class="block text-sm text-coral"
                        >{group.hasUnknownCardBalance
                          ? "信用卡資料不完整"
                          : (group.debtTotalTwd < 0 ? "溢繳 " : "卡債 ") +
                            formatCurrency(-group.debtTotalTwd)}</span
                      >{/if}
                    {#if group.loans.length}<span
                        class="block text-sm text-coral"
                        >{group.hasUnknownLoanBalance
                          ? "貸款資料不完整"
                          : "貸款 " +
                            formatCurrency(group.loanDebtTotalTwd)}</span
                      >{/if}
                  </span>
                  <ChevronRight
                    class={`size-4 text-subtle transition-transform duration-200 motion-reduce:transition-none ${mobileExpandedKey === group.key ? "rotate-90" : ""}`}
                  />
                </button>
                <AccountDisclosure expanded={mobileExpandedKey === group.key}>
                  <div class="border-t border-ink/8 pb-3 px-1 pt-4">
                    <InstitutionDetails
                      {group}
                      bills={bills.data ?? []}
                      billsPending={bills.isPending}
                      billsError={isFailedWithoutData(bills)}
                      {api}
                      accounts={visibleAccounts}
                      compact
                    />
                  </div>
                </AccountDisclosure>
              </div>
            {/each}
          </section>
        {/if}

        {#if showInvestments}
          <section class="finance-panel" aria-labelledby="asset-investments">
            <div class="flex items-start justify-between gap-3 pb-1">
              <div class="min-w-0">
                <h2
                  id="asset-investments"
                  tabindex="-1"
                  class="scroll-mt-24 text-base font-semibold"
                >
                  投資
                </h2>
                <p class="mt-1 text-caption text-subtle">
                  {holdingCount} 個持倉 · {securities.length} 個來源
                </p>
              </div>
              <strong
                class="text-lg font-medium tracking-tight tabular-nums text-steel"
              >
                {formatCurrency(summary.investmentTotal)}
              </strong>
            </div>
            <InvestmentSources
              kind="security"
              groups={securities}
              positions={securityPositions}
              {rateLookup}
            />
          </section>
        {/if}

        {#if cryptoPositions.length > 0}
          <section class="finance-panel" aria-labelledby="asset-crypto">
            <div class="flex items-start justify-between gap-3 pb-1">
              <div class="min-w-0">
                <h2
                  id="asset-crypto"
                  tabindex="-1"
                  class="scroll-mt-24 text-base font-semibold"
                >
                  加密貨幣
                </h2>
                <p class="mt-1 text-caption text-subtle">
                  {cryptoHoldingCount} 個持倉 · {exchangeCount} 個交易所
                </p>
              </div>
              <strong
                class={`text-lg font-medium tracking-tight tabular-nums ${summary.cryptoTotal < 0 ? "text-coral" : "text-steel"}`}
              >
                {formatCurrency(summary.cryptoTotal)}
              </strong>
            </div>
            <InvestmentSources
              kind="crypto"
              groups={exchanges}
              positions={cryptoPositions}
              {rateLookup}
            />
          </section>
        {/if}

        {#if manual.data?.length}<section
            class="finance-panel"
            aria-labelledby="asset-manual-assets"
          >
            <div class="flex items-start justify-between gap-3 pb-1">
              <div class="min-w-0">
                <h2
                  id="asset-manual-assets"
                  tabindex="-1"
                  class="scroll-mt-24 text-base font-semibold"
                >
                  其他資產
                </h2>
                <p class="mt-1 text-caption text-subtle">
                  {summary.manualCount} 筆 · 估值歷史
                </p>
              </div>
              <div class="shrink-0 text-right">
                <strong
                  class="text-lg font-medium tracking-tight tabular-nums text-moss"
                >
                  {formatCurrency(summary.manualTotal)}
                </strong>
                <button
                  type="button"
                  class="mt-1 block w-full text-sm font-medium text-steel hover:text-steel/80"
                  onclick={() => otherAssets?.openAdd()}
                >
                  新增資產
                </button>
              </div>
            </div>
            <ManualAssets
              bind:this={otherAssets}
              {api}
              variant="embedded"
              hideSummary={true}
            />
          </section>{/if}
      </section>
    {/if}
  </div>
{/if}
