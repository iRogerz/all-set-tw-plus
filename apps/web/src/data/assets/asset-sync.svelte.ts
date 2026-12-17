import type { BankAccountRow } from "@/data/bank/types";
import { onMount } from "svelte";
import { createQuery } from "@tanstack/svelte-query";
import type { ApiClient } from "@/shared/api/client";
import { msUntilTaipeiMidnight, todayStr } from "@/shared/format/financial";
import { syncJobsQuery } from "@/data/connectors/queries";
import { getConfiguredSyncJobs } from "@/data/connectors/sync-status";
import { latestSyncReportQuery } from "@/data/sync-reports/queries";

export function createAssetSync(getApi: () => ApiClient) {
  const jobs = createQuery(() => syncJobsQuery(getApi));
  const latestSyncReport = createQuery(() => latestSyncReportQuery(getApi));
  const configuredSyncJobs = $derived(getConfiguredSyncJobs(jobs.data ?? []));
  // 只排除已確認解除連結的來源，關閉排程或缺少狀態不代表解除連結。
  const disconnected = $derived(
    new Set<string>(
      (jobs.data ?? [])
        .filter((job) => job.scope === "all" && job.configured === false)
        .map((job) => job.connectorId),
    ),
  );
  // 「本月」一律是 Asia/Taipei 的月份（與活動頁相同）；toISOString 是 UTC，
  // 台灣每月 1 日 00:00–08:00 會被算成上個月。持續停留跨日與回到前景都要重新取值。
  let today = $state(todayStr());
  onMount(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleMidnight = () => {
      clearTimeout(midnightTimer);
      midnightTimer = setTimeout(refreshToday, msUntilTaipeiMidnight());
    };
    const refreshToday = () => {
      const next = todayStr();
      if (next.slice(0, 7) !== today.slice(0, 7))
        void latestSyncReport.refetch();
      today = next;
      scheduleMidnight();
    };
    refreshToday();
    document.addEventListener("visibilitychange", refreshToday);
    window.addEventListener("focus", refreshToday);
    return () => {
      clearTimeout(midnightTimer);
      document.removeEventListener("visibilitychange", refreshToday);
      window.removeEventListener("focus", refreshToday);
    };
  });
  const latestAssetSync = $derived(
    configuredSyncJobs.reduce<string | null>((latest, job) => {
      if (job.connectorId === "einvoice" || !job.lastSuccessAt) return latest;
      return !latest || job.lastSuccessAt > latest ? job.lastSuccessAt : latest;
    }, null),
  );
  return {
    jobs,
    currentAccounts(accounts: BankAccountRow[]) {
      return accounts.filter(
        (account) => !disconnected.has(account.connectorId),
      );
    },
    latestSyncReport,
    get today() {
      return today;
    },
    get configuredSyncJobs() {
      return configuredSyncJobs;
    },
    get latestAssetSync() {
      return latestAssetSync;
    },
  };
}
