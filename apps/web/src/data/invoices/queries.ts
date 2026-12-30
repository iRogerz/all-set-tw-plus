import { queryOptions } from "@tanstack/svelte-query";
import type { ApiClient } from "@/shared/api/client";
import { queryKeys } from "@/shared/api/query-keys";
import { loadMonthBatches, type MonthRange } from "@/shared/date-range";
import type {
  InvoiceRow,
  InvoiceMatchingRule,
  InvoiceSummaryRow,
  InvoiceTransactionPreference,
} from "./types";

type ApiProvider = () => ApiClient;

export const invoiceMatchingRulesQuery = (getApi: ApiProvider) =>
  queryOptions({
    queryKey: queryKeys.invoiceMatchingRules,
    queryFn: () =>
      getApi().get<InvoiceMatchingRule[]>(
        "/api/activity/invoice-matching-rules",
      ),
  });

export const invoicesRangeQuery = (getApi: ApiProvider, range: MonthRange) =>
  queryOptions({
    queryKey: queryKeys.invoicesRange(range.from, range.to),
    queryFn: async ({ signal }) =>
      (
        await loadMonthBatches(range, signal, (query) =>
          getApi().get<InvoiceSummaryRow[]>("/api/invoices?" + query, signal),
        )
      ).flat(),
  });

export const invoiceDetailQuery = (
  getApi: ApiProvider,
  invoiceId: string | null,
) =>
  queryOptions({
    queryKey: queryKeys.invoiceDetail(invoiceId ?? ""),
    queryFn: () =>
      getApi().get<InvoiceRow>(
        `/api/invoices/${encodeURIComponent(invoiceId ?? "")}`,
      ),
    enabled: Boolean(invoiceId),
  });

export const invoiceTransactionMappingsQuery = (
  getApi: ApiProvider,
  range: MonthRange,
) =>
  queryOptions({
    queryKey: queryKeys.invoiceTransactionMappingsRange(range.from, range.to),
    queryFn: async ({ signal }) =>
      (
        await loadMonthBatches(range, signal, (query) =>
          getApi().get<InvoiceTransactionPreference[]>(
            "/api/activity/invoice-mappings?" + query,
            signal,
          ),
        )
      ).flat(),
  });
