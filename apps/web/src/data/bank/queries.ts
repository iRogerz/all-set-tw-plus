import { queryOptions } from "@tanstack/svelte-query";
import type { CreateQueryOptions } from "@tanstack/svelte-query";
import type { ApiClient } from "@/shared/api/client";
import { queryKeys } from "@/shared/api/query-keys";
import { shiftMonth, type MonthRange } from "@/shared/date-range";
import type {
  BankAccountRow,
  BankData,
  BankTransactionRow,
  CreditCardBillRow,
} from "./types";

type ApiProvider = () => ApiClient;

export const bankAccountsQuery = (getApi: ApiProvider) =>
  queryOptions({
    queryKey: queryKeys.bankAccounts,
    queryFn: () => getApi().get<BankAccountRow[]>("/api/bank/accounts"),
  });

export const bankRangeQuery = (getApi: ApiProvider, range: MonthRange) =>
  queryOptions({
    queryKey: queryKeys.bankRange(range.from, range.to),
    queryFn: () =>
      getApi().get<BankData>(
        `/api/bank?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`,
      ),
  });

// 只補一般活動查詢之前的月份，單次銀行查詢最多 12 個月。
export const investmentHistoryQuery = (
  getApi: ApiProvider,
  from: string,
  before: string,
  enabled: boolean,
) =>
  queryOptions({
    queryKey: [...queryKeys.bank, "investment-history", from, before],
    enabled: enabled && from < before,
    queryFn: async ({ signal }) => {
      const rows: BankTransactionRow[] = [];
      for (let start = from; start < before; start = shiftMonth(start, 12)) {
        signal.throwIfAborted();
        const last = shiftMonth(start, 11);
        const end = last < before ? last : shiftMonth(before, -1);
        const data = await getApi().get<BankData>(
          `/api/bank?from=${start}&to=${end}`,
        );
        const types = new Map(data.accounts.map((a) => [a.id, a.accountType]));
        for (const t of data.transactions)
          if (t.classification?.categoryId === "investment")
            rows.push({
              ...t,
              accountType: t.accountType ?? types.get(t.accountId),
            });
      }
      return rows;
    },
  });

const TRANSACTION_IDS_PER_REQUEST = 100;

/** 依 ID 讀取交易；沒有 ID 時不送出請求。 */
export const bankTransactionsByIdsQuery = (
  getApi: ApiProvider,
  ids: readonly string[],
) =>
  queryOptions({
    queryKey: queryKeys.bankTransactions(ids),
    enabled: ids.length > 0,
    queryFn: async () => {
      const requests: Promise<BankTransactionRow[]>[] = [];
      for (
        let offset = 0;
        offset < ids.length;
        offset += TRANSACTION_IDS_PER_REQUEST
      ) {
        const params = new URLSearchParams();
        for (const id of ids.slice(
          offset,
          offset + TRANSACTION_IDS_PER_REQUEST,
        ))
          params.append("ids", id);
        requests.push(
          getApi().get<BankTransactionRow[]>(
            `/api/bank/transactions?${params}`,
          ),
        );
      }
      return (await Promise.all(requests)).flat();
    },
  });

export const creditCardBillsQuery = (
  getApi: ApiProvider,
  range?: MonthRange,
): CreateQueryOptions<CreditCardBillRow[]> => ({
  queryKey: range
    ? queryKeys.billsRange(range.from, range.to)
    : queryKeys.bills,
  queryFn: () =>
    getApi().get<CreditCardBillRow[]>(
      range
        ? `/api/bank/bills?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
        : "/api/bank/bills",
    ),
});
