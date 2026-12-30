import {
  confirmedNoCard,
  confirmedNoForeign,
  failedItem,
  enabledItem,
} from "../bank-items";
import { noHncbCard, type HncbApiPayloads } from "./mobile-api";
import { hncbCardCoverage, parseHncbApiData } from "./protocol";

export function parseHncbItems(payloads: HncbApiPayloads) {
  const {
    depositOverview: depositHome,
    foreignDepositOverview: foreignDepositHome,
    creditCardOverview: cardHome,
    creditCardUnbilled: unbilled,
    creditCardBills: bills,
    loans: loanHome,
  } = payloads;
  const input = {
    depositHome,
    foreignDepositHome,
    cardHome,
    unbilled,
    bills,
    loanHome,
  };
  const data = parseHncbApiData(input);
  const deposits = data.bankAccounts.filter(
    (a) => a.accountType !== "credit" && a.accountType !== "loan",
  );
  // 只把完整的空清單視為無帳戶，不能把格式變動或查詢失敗當成零餘額。
  for (const [item, rows, parsed] of [
    [
      "deposit",
      depositHome?.accountDataList ?? depositHome?.accountDatas,
      deposits.filter((a) => a.currency === "TWD").length,
    ],
    [
      "foreign",
      foreignDepositHome?.accountDatas ?? foreignDepositHome?.accountDataList,
      deposits.filter((a) => a.currency !== "TWD").length,
    ],
    [
      "loan",
      loanHome?.detailList ?? loanHome?.loanList ?? loanHome?.details,
      data.bankAccounts.filter((a) => a.accountType === "loan").length,
    ],
  ] as const) {
    if (!enabledItem(item)) continue;
    const expected = Array.isArray(rows)
      ? rows.reduce((count, row) => {
          const children =
            item === "loan"
              ? undefined
              : (row?.accounts ?? row?.accountList ?? row?.accountDatas);
          return (
            count + (Array.isArray(children) ? Math.max(1, children.length) : 1)
          );
        }, 0)
      : undefined;
    if (expected === undefined || parsed < expected)
      failedItem(item, "未取得完整帳戶資料");
    else if (item === "foreign" && expected === 0) confirmedNoForeign();
  }
  const coverage = hncbCardCoverage(input);
  if (noHncbCard(cardHome) || coverage === "none") confirmedNoCard();
  else if (
    enabledItem("credit") &&
    (!data.cardUnbilledComplete || coverage === "unknown")
  )
    failedItem("credit", "未取得完整帳單或未出帳明細");
  return data;
}
