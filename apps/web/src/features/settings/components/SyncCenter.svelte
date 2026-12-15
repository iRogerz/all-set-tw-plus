<script lang="ts">
  import {
    createMutation,
    createQuery,
    useIsMutating,
    useQueryClient,
  } from "@tanstack/svelte-query";
  import type { Snippet } from "svelte";
  import { RefreshCw } from "@lucide/svelte";
  import { connectorCatalog } from "@taiwan-fin-hub/shared";
  import { getConfiguredSyncJobs } from "@/data/connectors/sync-status";
  import type { ConnectorId, SyncJobRow } from "@/data/connectors/types";
  import { latestSyncReportQuery } from "@/data/sync-reports/queries";
  import { ApiRequestError, type ApiClient } from "@/shared/api/client";
  import { queryKeys } from "@/shared/api/query-keys";
  import Button from "@/shared/ui/Button.svelte";
  import LatestSyncReportCard from "./LatestSyncReportCard.svelte";

  let {
    api,
    demoMode,
    jobs,
    unavailable,
    children,
  }: {
    api: ApiClient;
    demoMode: boolean;
    jobs: SyncJobRow[];
    unavailable: boolean;
    children?: Snippet;
  } = $props();
  const qc = useQueryClient();
  const report = createQuery(() => latestSyncReportQuery(() => api));
  const mutationKey = ["settings", "sync-all"];
  const submitting = useIsMutating({ mutationKey });
  const configured = $derived(getConfiguredSyncJobs(jobs));
  const running = $derived(configured.filter((job) => job.running).length);
  const disabled = $derived(
    demoMode ||
      unavailable ||
      !configured.length ||
      running === configured.length ||
      submitting.current > 0,
  );
  // 同步完成才重新讀取餘額與交易，排入佇列時尚未取得新資料。
  function refreshData() {
    for (const queryKey of [
      queryKeys.bank,
      queryKeys.bills,
      queryKeys.investments,
      queryKeys.investmentTransactions,
      queryKeys.invoices,
      queryKeys.invoiceTransactionMappings,
      queryKeys.summary,
      queryKeys.netWorthHistory,
      queryKeys.latestSyncReport,
    ]) {
      void qc.invalidateQueries({ queryKey });
    }
  }
  let previousRunning = 0;
  $effect(() => {
    if (previousRunning > 0 && !running && !unavailable) refreshData();
    previousRunning = running;
  });
  const sync = createMutation(() => ({
    mutationKey,
    retry: false,
    networkMode: "always",
    mutationFn: async (selected: ConnectorId[]) => {
      // 重新核對排程與其他裝置已開始的工作，不送出確認後才新增的來源。
      const fresh = await api.get<SyncJobRow[]>("/api/sync-jobs");
      const available = new Set(
        getConfiguredSyncJobs(fresh).map((job) => job.connectorId),
      );
      for (const job of fresh)
        if (job.running) available.delete(job.connectorId);
      let queued = 0;
      const failed: string[] = [];
      for (const id of selected) {
        if (!available.has(id)) continue;
        try {
          await api.post("/api/connectors/" + id + "/sync");
          queued++;
        } catch (error) {
          if (
            error instanceof ApiRequestError &&
            error.code === "SYNC_ALREADY_RUNNING"
          )
            continue;
          failed.push(connectorCatalog[id]?.title ?? id);
        }
      }
      return {
        queued,
        failed,
        skipped: selected.length - queued - failed.length,
      };
    },
    onSettled: async (result) => {
      await qc.invalidateQueries({ queryKey: queryKeys.syncJobs });
      if (
        result?.queued &&
        !qc
          .getQueryData<SyncJobRow[]>(queryKeys.syncJobs)
          ?.some((job) => job.running)
      )
        refreshData();
    },
  }));

  function start() {
    if (disabled) return;
    const ids = [...new Set(configured.map((job) => job.connectorId))];
    if (
      window.confirm(
        `同步所有已設定的來源（共 ${ids.length} 個）？正在同步的來源會略過。這會使用每日瀏覽器額度，部分銀行可能要求重新驗證。`,
      )
    )
      sync.mutate(ids);
  }
</script>

<section class="finance-panel grid gap-2" aria-label="手動同步">
  <div class="flex items-center justify-between gap-3">
    <div class="min-w-0">
      {#if children}{@render children()}{:else}<h2
          class="text-sm font-semibold"
        >
          資料同步
        </h2>{/if}
      <p class="mt-1 text-caption text-subtle" role="status">
        {#if demoMode}展示模式僅供查看
        {:else if unavailable}等待取得來源狀態
        {:else if submitting.current}正在排入背景同步…
        {:else if running}{running} 個來源排隊或同步中
        {:else if !configured.length}請先設定資料來源
        {:else if !children}已設定 {configured.length} 個來源{/if}
      </p>
    </div>
    <Button variant="primary" size="touch" {disabled} onclick={start}>
      <RefreshCw
        aria-hidden="true"
        class={submitting.current || running ? "motion-safe:animate-spin" : ""}
      />同步所有
    </Button>
  </div>
  {#if sync.isError}
    <p class="text-caption text-coral" role="alert">
      無法確認最新來源狀態，請稍後再試。
    </p>
  {:else if sync.data}
    <p class="text-caption text-subtle" role="status">
      本次已送出 {sync.data.queued} 個來源{sync.data.skipped
        ? "，略過 " + sync.data.skipped + " 個"
        : ""}。請在「資料來源與連接器」查看結果。
    </p>
    {#if sync.data.failed.length}
      <p class="text-caption text-coral" role="alert">
        未能確認送出：{sync.data.failed.join("、")}
      </p>
    {/if}
  {/if}
</section>
<LatestSyncReportCard {api} report={report.data} loading={report.isPending} />
