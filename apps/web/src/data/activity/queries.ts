import type {
  TagExpense,
  TagPlan,
  ManualRecurringInput,
  RecurringExpensesResponse,
  RecurringPreferenceUpdate,
  ActivityBoundsResponse,
  ActivityItem,
  CashFlowInclusion,
} from "@taiwan-fin-hub/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/svelte-query";
import type { ApiClient } from "@/shared/api/client";
import type { BankData } from "@/data/bank/types";
import type { InvoiceSummaryRow } from "@/data/invoices/types";
import type { InvestmentTransactionRow } from "@/data/investments/types";

export const activityBoundsQuery = (getApi: () => ApiClient) =>
  queryOptions({
    queryKey: ["bank", "activity-bounds"],
    queryFn: () => getApi().get<ActivityBoundsResponse>("/api/activity/bounds"),
  });

export interface ActivitySearchPage {
  items: ActivityItem[];
  bank: BankData;
  invoices: InvoiceSummaryRow[];
  trades: InvestmentTransactionRow[];
  nextCursor: string | null;
}

export function activitySearchQuery(
  getApi: () => ApiClient,
  q: string,
  {
    from = "",
    to = "",
    source = "all",
    flow = "all",
    category = "",
    categoryGroup = "",
    minAmount,
    maxAmount,
    cashFlowInclusion = "all",
    recurringOnly = false,
  }: {
    from?: string;
    to?: string;
    source?: string;
    flow?: string;
    category?: string;
    categoryGroup?: string;
    minAmount?: number;
    maxAmount?: number;
    cashFlowInclusion?: CashFlowInclusion;
    recurringOnly?: boolean;
  },
) {
  return infiniteQueryOptions({
    queryKey: [
      "bank",
      "activity-search",
      q,
      from,
      to,
      source,
      flow,
      category,
      categoryGroup,
      minAmount,
      maxAmount,
      cashFlowInclusion,
      recurringOnly,
    ],
    enabled:
      (recurringOnly ||
        Boolean(q.trim()) ||
        minAmount != null ||
        maxAmount != null) &&
      (!from || !to || from <= to),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ q, source, flow });
      if (recurringOnly) params.set("recurringOnly", "1");
      if (minAmount != null) params.set("minAmount", String(minAmount));
      if (maxAmount != null) params.set("maxAmount", String(maxAmount));
      params.set("cashFlowInclusion", cashFlowInclusion);
      if (!recurringOnly) params.set("grouped", "1");
      if (categoryGroup) params.set("categoryGroup", categoryGroup);
      if (category) params.set("category", category);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (pageParam) params.set("cursor", pageParam);
      return getApi().get<ActivitySearchPage>(
        `/api/activity/search?${params}`,
        signal,
      );
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

const recurringPath = "/api/activity/recurring-preferences";
export const recurringExpensesQuery = (getApi: () => ApiClient) =>
  queryOptions({
    queryKey: ["bank", "recurring-expenses"] as const,
    queryFn: () =>
      getApi().get<RecurringExpensesResponse>(
        "/api/activity/recurring-expenses",
      ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
export function updateRecurringPreference(
  api: ApiClient,
  update: RecurringPreferenceUpdate,
) {
  return api.patch<{ ok: true }>(recurringPath, update);
}

export function analyzeRecurringExpenses(api: ApiClient) {
  return api.post<RecurringExpensesResponse>(
    "/api/activity/recurring-expenses/analyze",
  );
}

const manualPath = "/api/activity/recurring-expenses/manual";
export function writeManualRecurring(
  api: ApiClient,
  change:
    { id?: string; input: ManualRecurringInput } | { id: string; input: null },
) {
  if (!change.input)
    return api.delete<{ ok: true }>(manualPath + "/" + change.id);
  return change.id
    ? api.put<{ id: string }>(manualPath + "/" + change.id, change.input)
    : api.post<{ id: string }>(manualPath, change.input);
}

// 標籤跨月份，收到最後一頁才提供合計。
export const tagPlansQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: ["bank", "tag-plans"],
    queryFn: () => api.get<TagPlan[]>("/api/activity/tag-plans"),
  });
export const tagExpensesQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: ["bank", "tag-expenses"] as const,
    queryFn: () => api.get<TagExpense[]>("/api/activity/tag-expenses"),
  });

export function taggedTransactionsQuery(api: ApiClient, enabled: boolean) {
  return queryOptions({
    queryKey: ["bank", "tagged-transactions"],
    enabled,
    queryFn: async ({ signal }) => {
      const items: ActivityItem[] = [];
      const seen = new Set<string>();
      const params = new URLSearchParams({
        q: "#",
        source: "all",
        flow: "all",
      });
      while (!signal.aborted) {
        const page = await api.get<ActivitySearchPage>(
          "/api/activity/search?" + params,
          signal,
        );
        items.push(
          ...page.items.filter(
            (t) =>
              t.transactionId &&
              (t.note?.includes("#") || t.inheritedTags?.length),
          ),
        );
        if (!page.nextCursor) return items;
        if (seen.has(page.nextCursor)) throw new Error("重複的交易游標");
        seen.add(page.nextCursor);
        params.set("cursor", page.nextCursor);
      }
      throw new Error("已取消載入");
    },
  });
}
