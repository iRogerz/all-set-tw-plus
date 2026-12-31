<script lang="ts">
  import { categoryChoices } from "@/data/classification/groups";
  import { displayActivity } from "@taiwan-fin-hub/shared";
  import FinanceSkeleton from "@/shared/ui/FinanceSkeleton.svelte";
  import ActivityRows from "./components/ActivityRows.svelte";
  import TagFilterSheet from "./components/TagFilterSheet.svelte";
  import Switch from "@/shared/ui/Switch.svelte";
  import ReportSwitch from "./components/ReportSwitch.svelte";
  import ReportSummary from "./components/ReportSummary.svelte";
  import {
    canUseRecurringSource,
    type CashFlowInclusion,
    buildActivityItems,
    formatPreciseNumber,
    invoiceRuleSummary,
    STALE_CARD_AUTHORIZATION_MAX_DAYS,
  } from "@taiwan-fin-hub/shared";
  import { onMount, tick } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import {
    createMutation,
    createInfiniteQuery,
    createQuery,
    useQueryClient,
    type InfiniteData,
  } from "@tanstack/svelte-query";
  import {
    Search,
    ArrowDown,
    Check,
    Link2,
    Unlink2,
    ArrowLeft,
    ChevronRight,
    StickyNote,
    X,
  } from "@lucide/svelte";
  import Button from "@/shared/ui/Button.svelte";
  import Checkbox from "@/shared/ui/Checkbox.svelte";

  import Badge from "@/shared/ui/Badge.svelte";
  import Input from "@/shared/ui/Input.svelte";

  import TabsList from "@/shared/ui/TabsList.svelte";
  import TabsTrigger from "@/shared/ui/TabsTrigger.svelte";
  import {
    taggedTransactionsQuery,
    activityBoundsQuery,
    activitySearchQuery,
    type ActivitySearchPage,
  } from "@/data/activity/queries";
  import ActivityMonthPicker from "./components/ActivityMonthPicker.svelte";
  import ActivityAmountFilter from "./components/ActivityAmountFilter.svelte";
  import ActivitySearchFilters from "./components/ActivitySearchFilters.svelte";
  import SearchHighlight from "./components/SearchHighlight.svelte";
  import { canSplit } from "@taiwan-fin-hub/shared";
  import ExpenseSplit from "./components/ExpenseSplit.svelte";
  import TransactionSummary from "./components/TransactionSummary.svelte";
  import CategoryBadge from "./components/CategoryBadge.svelte";
  import ActivityAmount from "./components/ActivityAmount.svelte";
  import ReportCategoryChart from "./components/ReportCategoryChart.svelte";
  import { investmentDate } from "./model/investment-report";
  import InvestmentReport from "./components/InvestmentReport.svelte";
  import TagReport from "./components/TagReport.svelte";
  import ProfitEditor from "./components/ProfitEditor.svelte";
  import InvestmentSettings from "./components/InvestmentSettings.svelte";
  import {
    visibleNote,
    withVisibleNote,
    investmentSettings,
  } from "./model/investment-settings";
  import {
    INVESTMENT_START,
    type InvestmentAsset,
  } from "@taiwan-fin-hub/shared";
  import TagEditor from "./components/TagEditor.svelte";
  import { tagsOf, isInvestmentTag } from "./model/tags";
  import ActivityNoteEditor from "./components/ActivityNoteEditor.svelte";
  import ManualEntry from "./components/ManualEntry.svelte";
  import CalculationUpdateDialog from "./components/CalculationUpdateDialog.svelte";
  import CategoryUpdateDialog from "./components/CategoryUpdateDialog.svelte";
  import CashFlowTrend from "./components/CashFlowTrend.svelte";
  import CategoryDetailSheet from "./components/CategoryDetailSheet.svelte";
  import type { ApiClient } from "@/shared/api/client";
  import { queryKeys } from "@/shared/api/query-keys";
  import { isFailedWithoutData } from "@/shared/api/query-state";
  import { exchangeRatesQuery } from "@/data/assets/queries";
  import {
    bankRangeQuery,
    bankTransactionsByIdsQuery,
  } from "@/data/bank/queries";
  import type { BankData, BankTransactionRow } from "@/data/bank/types";
  import { classificationCategoriesQuery } from "@/data/classification/queries";
  import { investmentTransactionsRangeQuery } from "@/data/investments/queries";
  import {
    invoiceDetailQuery,
    invoiceMatchingRulesQuery,
    invoiceTransactionMappingsQuery,
    invoicesRangeQuery,
  } from "@/data/invoices/queries";
  import type {
    InvoiceSummaryRow,
    InvoiceTransactionPreference,
  } from "@/data/invoices/types";
  import type {
    ActivityItem,
    CalculationUpdateInput,
    PendingCalculationUpdate,
    CategoryUpdateInput,
    PendingCategoryUpdate,
  } from "./model/types";
  import {
    activityDateKey,
    activityStatusLabel,
    currentActivityMonthKey,
    formatActivityDateGroup,
    formatActivityTime,
    groupActivitiesByDate,
  } from "./model/list";
  import {
    filterActivities,
    isCountedUnmatchedInvoice,
    type ActivityCategoryFilter,
    type ActivityFlowFilter,
    type ActivitySourceFilter,
  } from "./model/filter";
  import {
    buildActivityCategorySlices,
    activityFlowTotalTwd,
    activityDisplayAmount,
    activityAmountTwd,
    activityCashFlow,
  } from "./model/chart";
  import {
    deduplicateBankTransactions,
    invoiceTransactionCandidates,
    invoiceTransactionDayGap,
    matchInvoicesToTransactions,
    MANUAL_INVOICE_MATCH_MAX_DAYS,
    MANUAL_INVOICE_MATCH_MAX_EARLY_DAYS,
    missingLinkedTransactionIds,
  } from "@/data/activity/matching";
  import { getActivityDataStatus } from "./model/load-status";
  import { createCategorySheet } from "./model/category-sheet.svelte";
  import {
    formatCurrency,
    formatDate,
    rateMap,
  } from "@/shared/format/financial";
  import {
    monthRangeEndingAt,
    recentMonthKeys,
    shiftMonth,
  } from "@/shared/date-range";
  let { api, subpageOpen }: { api: ApiClient; subpageOpen: boolean } = $props();
  const isDesktop = new MediaQuery("(min-width: 744px)");
  const initialSelectedMonth = currentActivityMonthKey();
  // Keep API ranges and month options anchored to the same Taipei month key.
  const activityMonthAnchor = new Date(
    `${initialSelectedMonth}-15T12:00:00+08:00`,
  );
  // 只在進入活動頁時套用總覽捷徑，後續由使用者自由切換篩選與檢視。
  const entry: unknown = window.history.state?.activityEntry;
  const hasShortcutEntry =
    entry === "income" || entry === "expense" || entry === "analysis";
  const rawShortcutMonth: unknown = window.history.state?.activityMonth;
  const shortcutMonth =
    hasShortcutEntry &&
    typeof rawShortcutMonth === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(rawShortcutMonth) &&
    rawShortcutMonth >= "2000-01" &&
    rawShortcutMonth <= initialSelectedMonth
      ? rawShortcutMonth
      : initialSelectedMonth;
  let selectedMonth = $state(shortcutMonth);
  let activityView = $state<"list" | "analysis">(
    entry === "analysis" ? "analysis" : "list",
  );
  const bounds = createQuery(() => activityBoundsQuery(() => api));
  const recentRange = monthRangeEndingAt(initialSelectedMonth, 6);
  const firstYear = $derived(
    Math.min(
      Number((bounds.data?.earliestMonth ?? recentRange.from).slice(0, 4)),
      Number(shortcutMonth.slice(0, 4)),
      Number(initialSelectedMonth.slice(0, 4)),
    ),
  );
  let trendEnd = $state(
    shortcutMonth < recentRange.from ? shortcutMonth : initialSelectedMonth,
  );
  let rangeStart = $state(""),
    allPeriod = $state(false),
    tagAll = $state(true);
  let filterMode = $state<"include" | "exclude">("include"),
    filterTags = $state<string[]>([]);
  const periodFrom = $derived(
    allPeriod
      ? (bounds.data?.earliestMonth ?? firstYear + "-01")
      : rangeStart || selectedMonth,
  );
  const rangeLabel = $derived(
    allPeriod
      ? "全部期間"
      : periodFrom !== selectedMonth
        ? periodFrom.replace("-", "/") + " – " + selectedMonth.replace("-", "/")
        : "",
  );
  const activityRange = $derived(monthRangeEndingAt(trendEnd, 6));
  // 手動配對允許發票日前 14 天至後 45 天的交易，跨月時保留兩端候選，不納入所選月份的統計。
  const matchingEnd = $derived(shiftMonth(activityRange.to, 2));
  const matchingRange = $derived({
    from: shiftMonth(
      periodFrom < activityRange.from ? periodFrom : activityRange.from,
      -1,
    ),
    to: matchingEnd < initialSelectedMonth ? matchingEnd : initialSelectedMonth,
  });
  const bank = createQuery(() => bankRangeQuery(() => api, matchingRange));
  const invoices = createQuery(() =>
    invoicesRangeQuery(() => api, matchingRange),
  );
  const invoiceMappings = createQuery(() =>
    invoiceTransactionMappingsQuery(() => api, matchingRange),
  );
  const invoiceRules = createQuery(() => invoiceMatchingRulesQuery(() => api));
  const trades = createQuery(() =>
    investmentTransactionsRangeQuery(() => api, activityRange),
  );
  const rates = createQuery(() => exchangeRatesQuery(() => api));
  const categoryRows = createQuery(() =>
    classificationCategoriesQuery(() => api),
  );
  const qc = useQueryClient();
  // 搜尋可同時查詢收支，不影響月份報表的選取狀態。
  let searchFlow = $state<ActivityFlowFilter>("all");
  /** 從月收支摘要開啟的檢查清單，與收支、分類篩選互斥。 */
  let reviewList = $state<ReviewList | null>(null);
  const showExcludedKey = "taiwan-fin-hub-activity-show-excluded";
  /** 月份明細是否一併列出不計入收支的活動，記在此裝置。 */
  let showExcluded = $state(readShowExcluded());
  function readShowExcluded() {
    try {
      return localStorage.getItem(showExcludedKey) === "true";
    } catch {
      return false;
    }
  }
  function setShowExcluded(value: boolean) {
    showExcluded = value;
    reviewList = null;
    try {
      localStorage.setItem(showExcludedKey, String(showExcluded));
    } catch {
      // 無法儲存時只套用於本次開啟。
    }
  }
  type ReviewList = "excluded" | "unmatchedInvoices";
  let source = $state<ActivitySourceFilter>("all");
  let search = $state("");
  type ReportFlow = "income" | "expense";
  const reportFlowKey = "all-set-plus-report-flow";
  function initialReportFlow(): ReportFlow {
    if (entry === "income" || entry === "expense") return entry;
    try {
      return sessionStorage.getItem(reportFlowKey) === "income"
        ? "income"
        : "expense";
    } catch {
      return "expense";
    }
  }
  let reportFlow = $state<ReportFlow>(initialReportFlow());
  let byCategory = $state(entry === "list");
  let searchOpen = $state(false);
  let searchPanel = $state<HTMLDivElement>();
  let controlsHeight = $state(0);
  function scrollPosition() {
    return {
      scroll: window.scrollY,
      rootScroll: document.getElementById("root")?.scrollTop ?? 0,
    };
  }
  let beforeSearch: ReturnType<typeof scrollPosition> | undefined;
  function returnToPosition(saved: ReturnType<typeof scrollPosition>) {
    void tick().then(() => {
      window.scrollTo({ top: saved.scroll, behavior: "instant" });
      document
        .getElementById("root")
        ?.scrollTo({ top: saved.rootScroll, behavior: "instant" });
    });
  }
  export function searchVisible() {
    return searchOpen || searching;
  }
  export function toggleSearch() {
    if (searchVisible()) {
      searchOpen = false;
      if (searching) clearSearch();
      else if (beforeSearch) returnToPosition(beforeSearch);
      beforeSearch = undefined;
      return;
    }
    beforeSearch = scrollPosition();
    searchOpen = true;
    void tick().then(() => {
      if (!searchOpen) return;
      searchPanel?.querySelector("input")?.focus({ preventScroll: true });
      searchPanel?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  let monthlySummary = $state<HTMLElement>();
  let submittedSearch = $state("");
  let searchTime = $state("all");
  let searchFrom = $state("");
  let searchTo = $state("");
  let searchCategory = $state("");
  let minAmount = $state<number>();
  let maxAmount = $state<number>();
  let cashFlowInclusion = $state<CashFlowInclusion>("all");
  const amountLabel = $derived.by(() => {
    const min = minAmount?.toLocaleString("zh-TW");
    const max = maxAmount?.toLocaleString("zh-TW");
    if (min && max) return min === max ? `$${min}` : `$${min} ～ $${max}`;
    return min ? `$${min} 以上` : max ? `$${max} 以下` : "";
  });
  const searching = $derived(Boolean(submittedSearch || amountLabel));
  const searchDates = $derived.by(() => {
    if (searchTime === "month") {
      const [year, month] = selectedMonth.split("-").map(Number);
      return {
        from: `${selectedMonth}-01`,
        to: `${selectedMonth}-${new Date(year, month, 0).getDate()}`,
      };
    }
    if (searchTime === "custom") return { from: searchFrom, to: searchTo };
    if (searchTime === "year")
      return {
        from: `${initialSelectedMonth.slice(0, 4)}-01-01`,
        to: `${initialSelectedMonth.slice(0, 4)}-12-31`,
      };
    if (searchTime === "12months") {
      const date = new Date(activityMonthAnchor);
      date.setMonth(date.getMonth() - 11);
      return {
        from: `${currentActivityMonthKey(date)}-01`,
        to: activityDateKey({
          date: new Date().toISOString(),
          dateHasTime: true,
          source: "bank",
        }),
      };
    }
    return { from: "", to: "" };
  });
  const invalidSearchDates = $derived(
    Boolean(
      searchDates.from && searchDates.to && searchDates.from > searchDates.to,
    ),
  );
  const fallbackCategories = [
    { id: "salary", label: "薪資" },
    { id: "transfer", label: "轉帳" },
    { id: "food", label: "餐飲" },
    { id: "transport", label: "交通" },
    { id: "shopping", label: "購物" },
    { id: "housing", label: "居住" },
    { id: "health", label: "醫療" },
    { id: "education", label: "教育" },
    { id: "entertainment", label: "娛樂" },
    { id: "investment", label: "投資" },
    { id: "insurance", label: "保險" },
    { id: "plus-misc", label: "其他" },
    { id: "plus-cash", label: "現金消費" },
    { id: "fee", label: "手續費" },
    { id: "tax", label: "稅務" },
    { id: "software", label: "軟體服務" },
    { id: "utilities", label: "生活繳費" },
    { id: "donation", label: "捐款" },
    { id: "other-income", label: "其他收入" },
    { id: "reward", label: "回饋" },
    { id: "other", label: "未分類" },
  ];
  const allCategories = $derived(
    categoryRows.data?.length ? categoryRows.data : fallbackCategories,
  );
  const categoryOptions = $derived(categoryChoices(allCategories));
  const searchOptions = $derived(
    categoryChoices(allCategories, searchCategory, true),
  );
  const searchGroup = $derived(
    searchOptions.find((c) => c.id === searchCategory)?.label,
  );
  const searchResults = createInfiniteQuery(() =>
    activitySearchQuery(() => api, submittedSearch, {
      from: searchDates.from,
      to: searchDates.to,
      source,
      flow: searchFlow,
      category: searchGroup ? "" : searchCategory,
      categoryGroup: searchGroup,
      minAmount,
      maxAmount,
      cashFlowInclusion,
    }),
  );
  // Adjacent result pages can share a day and therefore repeat matching context.
  function uniqueRows<T extends { id: string }>(rows: T[]): T[] {
    return [...new Map(rows.map((row) => [row.id, row])).values()];
  }
  const bankData = $derived(
    searching
      ? {
          accounts: searchResults.data?.pages[0]?.bank.accounts ?? [],
          transactions: uniqueRows(
            searchResults.data?.pages.flatMap(
              (page) => page.bank.transactions,
            ) ?? [],
          ),
        }
      : bank.data,
  );
  const invoiceData = $derived(
    searching
      ? uniqueRows(
          searchResults.data?.pages.flatMap((page) => page.invoices) ?? [],
        )
      : invoices.data,
  );
  // 區間內發票連結到區間前的刷卡時，補讀那筆交易才能配對；它本身不在區間內呈現。
  const linkedTransactions = createQuery(() =>
    bankTransactionsByIdsQuery(
      () => api,
      !searching && bank.data && invoices.data && invoiceMappings.data
        ? missingLinkedTransactionIds(
            bank.data.transactions,
            invoices.data,
            invoiceMappings.data,
          )
        : [],
    ),
  );
  const tradeData = $derived(
    searching
      ? uniqueRows(
          searchResults.data?.pages.flatMap((page) => page.trades) ?? [],
        )
      : trades.data,
  );
  let savedMonthly: {
    selectedMonth: string;
    trendEnd: string;
    source: ActivitySourceFilter;
    category: ActivityCategoryFilter | null;
    reviewList: ReviewList | null;
    scroll: number;
    rootScroll: number;
  } | null = null;
  function saveMonthly() {
    savedMonthly = {
      selectedMonth,
      trendEnd,
      source,
      category: selectedCategory,
      reviewList,
      ...(beforeSearch ?? scrollPosition()),
    };
    beforeSearch = undefined;
    reviewList = null;
    searchFlow = "all";
    source = "all";
    selectedCategory = null;
    categorySheet.key = null;
    searchTime = "all";
    searchFrom = "";
    searchTo = "";
    searchCategory = "";
  }
  function restoreMonthly() {
    search = "";
    submittedSearch = "";
    minAmount = maxAmount = undefined;
    cashFlowInclusion = "all";
    detailKey = null;
    if (savedMonthly) {
      const saved = savedMonthly;
      savedMonthly = null;
      selectedMonth = saved.selectedMonth;
      trendEnd = saved.trendEnd;
      searchFlow = "all";
      source = saved.source;
      selectedCategory = saved.category;
      reviewList = saved.reviewList;
      if (searchOpen && searchPanel?.contains(document.activeElement)) {
        beforeSearch = saved;
      } else {
        searchOpen = false;
        returnToPosition(saved);
      }
    }
  }
  function submitSearch(min?: number, max?: number) {
    const query = search.trim();
    if (!query && min == null && max == null) {
      clearSearch();
      return;
    }
    if (!searching) {
      saveMonthly();
      window.history.pushState(
        { ...window.history.state, activitySearch: { query } },
        "",
      );
    }
    minAmount = min;
    maxAmount = max;
    submittedSearch = query;
  }
  function clearSearch() {
    if (!searching) {
      search = "";
      return;
    }
    if (searching && window.history.state?.activitySearch)
      window.history.go(detailKey ? -2 : -1);
    restoreMonthly();
  }
  function changeSearch(event: Event) {
    search = (event.currentTarget as HTMLInputElement).value;
    if (!search.trim()) submitSearch(minAmount, maxAmount);
  }
  function animateDetailEnter(node: HTMLElement) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const panel = node.querySelector<HTMLElement>("[data-detail-panel]");
    const backdrop = node.querySelector<HTMLElement>("[data-detail-backdrop]");
    if (!panel) return;

    panel.style.willChange = "transform";
    panel.style.transform = "translateX(100%)";
    if (backdrop) {
      backdrop.style.willChange = "opacity";
      backdrop.style.opacity = "0";
    }

    let raf1 = 0;
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      panel.style.transition = "";
      panel.style.transform = "";
      panel.style.willChange = "";
      if (backdrop) {
        backdrop.style.transition = "";
        backdrop.style.opacity = "";
        backdrop.style.willChange = "";
      }
    };

    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target !== panel || event.propertyName !== "transform") return;
      clearTimeout(timer);
      panel.removeEventListener("transitionend", onTransitionEnd);
      cleanup();
    };

    // 等明細 DOM 完成首幀排版與圖層建立後再同步啟動滑入，避免 mount 耗時吃掉前段幀數。
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const timing = "280ms cubic-bezier(0.32, 0.72, 0, 1)";
        panel.style.transition = `transform ${timing}`;
        panel.style.transform = "translateX(0)";
        if (backdrop) {
          backdrop.style.transition = `opacity ${timing}`;
          backdrop.style.opacity = "1";
        }
        panel.addEventListener("transitionend", onTransitionEnd);
        timer = setTimeout(() => {
          panel.removeEventListener("transitionend", onTransitionEnd);
          cleanup();
        }, 340);
      });
    });

    return {
      destroy() {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        clearTimeout(timer);
        panel.removeEventListener("transitionend", onTransitionEnd);
      },
    };
  }
  // 原生右滑沿用 history，只在按下返回按鈕時補上退場。
  async function backFromDetail(
    event: MouseEvent & { currentTarget: HTMLButtonElement },
  ) {
    const panel = event.currentTarget.closest<HTMLElement>(
      "[data-detail-panel]",
    );
    if (
      !panel ||
      isDesktop.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      closeDetail();
      return;
    }
    const key = detailKey;
    panel.inert = true;
    const exit = panel.animate(
      [
        { transform: getComputedStyle(panel).transform },
        { transform: "translateX(100%)" },
      ],
      { duration: 180, easing: "cubic-bezier(.32,0,.68,1)", fill: "forwards" },
    );
    await exit.finished.catch(() => {});
    if (panel.isConnected && key === detailKey) closeDetail();
  }
  function closeDetail() {
    if (window.history.state?.activityDetail) window.history.back();
    else detailKey = null;
  }
  $effect(() => {
    if (searching && window.history.state?.activitySearch) {
      window.history.replaceState(
        {
          ...window.history.state,
          activitySearch: {
            query: submittedSearch,
            minAmount,
            maxAmount,
            cashFlowInclusion,
            flow: searchFlow,
            source,
            category: searchCategory,
            time: searchTime,
            month: selectedMonth,
            trendEnd,
            from: searchFrom,
            to: searchTo,
          },
        },
        "",
      );
    }
  });
  // 分類卡、交易詳情和搜尋會複製目前的 history entry。只保存已套用的報表
  // 條件，重建頁面時才讀取，避免關閉分類卡時用上一筆歷程蓋掉剛選的分類。
  function reportSnapshot() {
    return {
      source,
      filterMode,
      filterTags: [...filterTags],
      reportFlow,
      byCategory,
      selectedCategory: selectedCategory && { ...selectedCategory },
      reviewList,
      selectedMonth,
      trendEnd,
      rangeStart,
      allPeriod,
      activityView,
      analysisMode,
    };
  }
  onMount(() => {
    const saved = window.history.state?.activityReport as
      ReturnType<typeof reportSnapshot> | undefined;
    if (saved) {
      ({
        source,
        filterMode,
        filterTags,
        reportFlow,
        byCategory,
        selectedCategory,
        reviewList,
        selectedMonth,
        trendEnd,
        rangeStart,
        allPeriod,
        activityView,
        analysisMode,
      } = saved);
    }
    const restoreHistory = () => {
      if (subpageOpen || window.location.hash !== "#/activity") return;
      const state = window.history.state;
      if (state?.activitySearch) {
        if (!searching && !savedMonthly) saveMonthly();
        searchFlow = state.activitySearch.flow ?? "all";
        source = state.activitySearch.source ?? "all";
        searchCategory = state.activitySearch.category ?? "";
        selectedMonth = state.activitySearch.month ?? selectedMonth;
        trendEnd =
          state.activitySearch.trendEnd ??
          state.activitySearch.month ??
          trendEnd;
        searchTime = state.activitySearch.time ?? "all";
        searchFrom = state.activitySearch.from ?? "";
        searchTo = state.activitySearch.to ?? "";
        minAmount = state.activitySearch.minAmount;
        maxAmount = state.activitySearch.maxAmount;
        cashFlowInclusion = state.activitySearch.cashFlowInclusion ?? "all";
        search = state.activitySearch.query;
        submittedSearch = search;
        detailKey = state.activityDetail ?? null;
        categorySheet.key = state.categorySheet ?? null;
      } else {
        restoreMonthly();
        detailKey = state?.activityDetail ?? null;
        categorySheet.key = state?.categorySheet ?? null;
      }
    };
    restoreHistory();
    window.addEventListener("popstate", restoreHistory);
    return () => {
      window.removeEventListener("popstate", restoreHistory);
    };
  });
  const categorySheet = createCategorySheet({
    getSlices: (flow) => (flow === "income" ? incomeSlices : expenseSlices),
    chooseCategory,
    isCategorySelected: (flow, category) =>
      !byCategory &&
      selectedCategory?.flow === flow &&
      selectedCategory.category === category,
    getListElement: () => activityListEl,
  });
  let activityListEl = $state<HTMLElement>();
  const expenseCategory: unknown = window.history.state?.expenseCategory;
  let selectedCategory = $state<ActivityCategoryFilter | null>(
    entry === "expense" && typeof expenseCategory === "string"
      ? { flow: "expense", category: expenseCategory }
      : null,
  );
  let pending = $state<PendingCategoryUpdate | null>(null);
  let pendingCalculation = $state<PendingCalculationUpdate | null>(null);
  let mappingDialog = $state<{
    invoice: InvoiceSummaryRow;
    step: "candidates" | "confirm" | "actions";
    transactionId?: string;
    summaryPrefix?: string;
  } | null>(null);
  let activityNotice = $state("");
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  onMount(() => () => clearTimeout(noticeTimer));
  let detailKey = $state<string | null>(null);
  let analysisMode = $state<"收支" | "投資" | "標籤">("收支");
  let selectedAsset = $state<InvestmentAsset | "全部">("全部");
  $effect(() => {
    if (
      subpageOpen ||
      searching ||
      categorySheet.key ||
      detailKey ||
      window.location.hash !== "#/activity" ||
      window.history.state?.activitySearch
    )
      return;
    const activityReport = reportSnapshot();
    window.history.replaceState(
      { ...window.history.state, activityReport },
      "",
    );
  });

  const investmentView = $derived(
    activityView === "analysis" && analysisMode === "投資" && !searching,
  );
  const activityDataStatus = $derived(
    getActivityDataStatus(
      searching
        ? [
            { label: "搜尋結果", isError: isFailedWithoutData(searchResults) },
            {
              label: "發票配對",
              isError: [invoiceMappings, invoiceRules].some(
                isFailedWithoutData,
              ),
            },
          ]
        : [
            {
              label: "銀行與信用卡",
              isError: isFailedWithoutData(bank),
            },
            {
              label: "發票",
              isError: isFailedWithoutData(invoices),
            },
            {
              label: "發票配對",
              isError: [invoiceMappings, invoiceRules, linkedTransactions].some(
                isFailedWithoutData,
              ),
            },
            {
              label: "投資活動",
              isError: !investmentView && isFailedWithoutData(trades),
            },
          ],
    ),
  );
  const monthlyLoading = $derived(
    !searching &&
      (bank.isPending ||
        invoices.isPending ||
        invoiceMappings.isPending ||
        invoiceRules.isPending ||
        linkedTransactions.isLoading ||
        (trades.isPending && !investmentView)),
  );
  const activitySummaryIncomplete = $derived(
    monthlyLoading || activityDataStatus.hasFailure,
  );
  const activityRetryPending = $derived(
    searchResults.isFetching ||
      bank.isFetching ||
      invoices.isFetching ||
      invoiceMappings.isFetching ||
      invoiceRules.isFetching ||
      linkedTransactions.isFetching ||
      trades.isFetching,
  );
  const categories = $derived(
    Object.fromEntries(
      categoryChoices(allCategories, pending?.categoryId).map((category) => [
        category.id,
        category.label,
      ]),
    ),
  );
  const rateValues = $derived(rateMap(rates.data));
  const bankAccounts = $derived(
    new Map((bankData?.accounts ?? []).map((account) => [account.id, account])),
  );
  function withAccountType(transaction: BankTransactionRow) {
    return {
      ...transaction,
      accountType:
        transaction.accountType ??
        bankAccounts.get(transaction.accountId)?.accountType,
    };
  }
  const activityBankTransactions = $derived(
    deduplicateBankTransactions(
      (bankData?.transactions ?? []).map(withAccountType),
    ),
  );
  // 補讀的區間外交易只供配對，不在此呈現也不計入。
  const linkedOnlyTransactions = $derived(
    searching ? [] : (linkedTransactions.data ?? []).map(withAccountType),
  );
  const linkedOnlyTransactionIds = $derived(
    new Set(linkedOnlyTransactions.map(({ id }) => id)),
  );
  const matchingBankTransactions = $derived([
    ...activityBankTransactions,
    ...linkedOnlyTransactions,
  ]);
  const invoiceMatches = $derived(
    matchInvoicesToTransactions(
      matchingBankTransactions,
      invoiceData ?? [],
      invoiceMappings.data ?? [],
      invoiceRules.data ?? [],
    ),
  );
  const sourceItems = $derived(
    searching
      ? (searchResults.data?.pages.flatMap((page) => page.items) ?? [])
      : buildActivityItems(
          matchingBankTransactions,
          invoiceData ?? [],
          tradeData ?? [],
          bankAccounts,
          invoiceMatches,
        ).filter(
          (item) =>
            !item.transactionId ||
            !linkedOnlyTransactionIds.has(item.transactionId),
        ),
  );
  const rawItems = $derived(sourceItems.map(displayActivity));
  // 沒有手動記錄的使用者不會看到「手動」來源。
  const hasManualItems = $derived(
    source === "manual" || rawItems.some((item) => item.manual),
  );
  const sourceOptions = $derived(
    (
      [
        { key: "all", label: "全部" },
        { key: "bank", label: "銀行" },
        { key: "card", label: "信用卡" },
        { key: "invoice", label: "發票" },
        { key: "manual", label: "手動" },
      ] as const
    ).filter((option) => option.key !== "manual" || hasManualItems),
  );
  const detailItem = $derived(
    rawItems.find((item) => activityKey(item) === detailKey),
  );
  const tagView = $derived(
    activityView === "analysis" && analysisMode === "標籤" && !searching,
  );
  let filterPanel = $state(false);
  const mobileReport = $derived(
    !isDesktop.current && activityView === "list" && !searching,
  );
  let draftSource = $state<ActivitySourceFilter>("all");
  let draftReview = $state<ReviewList | null>(null);
  let draftShowExcluded = $state(false);
  export function filterLabel() {
    return mobileReport ? "篩選明細" : "篩選標籤";
  }
  export function tagFilterCount() {
    return searching || tagView || investmentView
      ? null
      : filterTags.length +
          (mobileReport
            ? Number(source !== "all") +
              Number(!byCategory && (!!reviewList || showExcluded))
            : 0);
  }
  export function openTagFilter() {
    if (tagFilterCount() === null) return;
    draftSource = source;
    draftReview = byCategory ? null : reviewList;
    draftShowExcluded = showExcluded;
    filterPanel = true;
  }
  const tagged = createQuery(() =>
    taggedTransactionsQuery(
      api,
      tagView || filterPanel || !!detailItem?.transactionId,
    ),
  );
  const tagNames = $derived([
    ...new Set(
      (tagged.data ?? rawItems)
        .flatMap((t) => tagsOf(t.note, t.inheritedTags))
        .filter((t) => !isInvestmentTag(t)),
    ),
  ]);
  const detailInvoiceId = $derived(detailItem?.invoiceId ?? null);
  const detailInvoice = createQuery(() =>
    invoiceDetailQuery(() => api, detailInvoiceId),
  );
  const cashFlowMonths = $derived(
    recentMonthKeys(6, new Date(`${trendEnd}-15T12:00:00+08:00`)),
  );
  function applyReportFilters(
    items: ActivityItem[],
    selectedSource: ActivitySourceFilter,
    tags: string[],
    exclude: boolean,
  ) {
    const byTag = tags.length
      ? items.filter(
          (t) =>
            tagsOf(t.note, t.inheritedTags).some((v) => tags.includes(v)) !==
            exclude,
        )
      : items;
    return selectedSource === "all"
      ? byTag
      : filterActivities(byTag, {
          source: selectedSource,
          flow: "all",
          category: null,
          search: "",
          month: "",
        });
  }
  const reportItems = $derived(
    searching || investmentView || tagView
      ? rawItems
      : applyReportFilters(
          rawItems,
          activityView === "list" ? source : "all",
          filterTags,
          filterMode === "exclude",
        ),
  );
  function inPeriod(t: ActivityItem) {
    const m = activityDateKey(t).slice(0, 7);
    return m >= periodFrom && m <= selectedMonth;
  }
  const monthlyCalculatedItems = $derived(
    reportItems.filter(
      (item) =>
        inPeriod(item) &&
        (item.source === "bank" ||
          item.source === "card" ||
          item.source === "invoice"),
    ),
  );
  function missingRates(items: ActivityItem[]) {
    return [
      ...new Set(
        items
          .filter(
            (item) =>
              !item.excludedFromCalculation &&
              item.amount != null &&
              activityAmountTwd(item, rateValues) == null,
          )
          .map((item) => item.currency),
      ),
    ];
  }
  const missingMonthlyRates = $derived(missingRates(monthlyCalculatedItems));
  const excludedMonthlyCount = $derived(
    monthlyCalculatedItems.filter(
      (item) =>
        item.excludedFromCalculation && activityCashFlow(item) === reportFlow,
    ).length,
  );
  const unmatchedInvoices = $derived(
    reportFlow === "expense"
      ? monthlyCalculatedItems.filter(isCountedUnmatchedInvoice)
      : [],
  );
  const incomeSlices = $derived(
    buildActivityCategorySlices(monthlyCalculatedItems, "income", rateValues),
  );
  const expenseSlices = $derived(
    buildActivityCategorySlices(monthlyCalculatedItems, "expense", rateValues),
  );
  const incomeTotal = $derived(
    activityFlowTotalTwd(monthlyCalculatedItems, "income", rateValues),
  );
  const expenseTotal = $derived(
    activityFlowTotalTwd(monthlyCalculatedItems, "expense", rateValues),
  );
  const selectedMonthLabel = $derived(
    selectedMonth.startsWith(initialSelectedMonth.slice(0, 4))
      ? `${Number(selectedMonth.slice(5))} 月`
      : `${selectedMonth.slice(0, 4)} 年 ${Number(selectedMonth.slice(5))} 月`,
  );
  const cashFlow = $derived.by(() => {
    const months = new Map(
      cashFlowMonths.map((month) => [month, [] as ActivityItem[]]),
    );
    for (const item of reportItems) {
      if (item.source === "investment") continue;
      months.get(activityDateKey(item).slice(0, 7))?.push(item);
    }
    return Array.from(months, ([month, items]) => ({
      month,
      missingRates: missingRates(items),
      income: activityFlowTotalTwd(items, "income", rateValues),
      expense: activityFlowTotalTwd(items, "expense", rateValues),
    }));
  });
  const filtered = $derived(
    filterActivities(searching ? rawItems : reportItems.filter(inPeriod), {
      month: "",
      from: searching ? searchDates.from : undefined,
      to: searching ? searchDates.to : undefined,
      categoryId: searching && !searchGroup ? searchCategory : undefined,
      flow: searching ? searchFlow : reportFlow,
      source: searching ? source : "all",
      search: submittedSearch,
      category: selectedCategory,
      // 月份明細預設隱藏不計入收支的活動，可在明細篩選切換或單獨查看；搜尋已由 API 篩選。
      cashFlowInclusion:
        reviewList === "excluded"
          ? "excluded"
          : searching || showExcluded
            ? "all"
            : "included",
      unmatchedInvoicesOnly: reviewList === "unmatchedInvoices",
    }),
  );
  const fillingSearchBatch = $derived(
    searching && !invalidSearchDates && searchResults.isFetching,
  );
  let searchSentinel = $state<HTMLDivElement>();
  $effect(() => {
    if (
      !searchSentinel ||
      !searching ||
      invalidSearchDates ||
      !searchResults.hasNextPage ||
      searchResults.isFetching ||
      searchResults.isError
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void searchResults.fetchNextPage();
      },
      { rootMargin: "0px 0px 240px 0px" },
    );
    observer.observe(searchSentinel);
    return () => observer.disconnect();
  });
  const hasProductMatches = $derived(
    filtered.some((item) => item.matchedInvoiceLines?.length),
  );
  const filteredGroups = $derived(groupActivitiesByDate(filtered));
  const ledgerGroups = $derived.by(() => {
    const groups = new Map<string, typeof filteredGroups>();
    for (const day of filteredGroups) {
      const key = isDesktop.current ? day.dateKey : day.dateKey.slice(0, 7);
      const existing = groups.get(key);
      if (existing) existing.push(day);
      else groups.set(key, [day]);
    }
    return Array.from(groups, ([key, days]) => ({ key, days }));
  });
  const mappingCandidates = $derived.by(() => {
    if (!mappingDialog) return [];
    const unavailableTransactionIds = new Set(
      Array.from(invoiceMatches.transactionToInvoice.entries())
        .filter(([, invoice]) => invoice.id !== mappingDialog!.invoice.id)
        .map(([transactionId]) => transactionId),
    );
    return invoiceTransactionCandidates(
      activityBankTransactions,
      mappingDialog.invoice,
      unavailableTransactionIds,
    );
  });
  const categoryMutation = createMutation(() => ({
    mutationFn: async (payload: CategoryUpdateInput) => {
      const original = activityBankTransactions.find(
        (t) => t.id === payload.transactionId,
      );
      if (!payload.addRule) {
        await api.put(
          `/api/classification/overrides/bank_transaction/${payload.transactionId}`,
          { categoryId: payload.categoryId },
        );
      }
      if (payload.addRule)
        await api.post("/api/classification/rules", {
          categoryId: payload.categoryId,
          targetType: "bank_transaction",
          field: "any_text",
          operator: payload.operator,
          pattern: payload.pattern,
          priority: 10000,
          overrideTransactionId:
            original?.classification?.source === "override" &&
            original.classification.categoryId !== payload.categoryId
              ? payload.transactionId
              : undefined,
          description: "由交易明細建立的多條件規則",
        });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bank });
    },
    onSuccess: (_, payload) => {
      qc.invalidateQueries({ queryKey: queryKeys.bank });
      qc.invalidateQueries({ queryKey: queryKeys.classificationRules });
      showActivityNotice(
        payload.addRule ? "已儲存自動分類規則" : "已更新交易分類",
      );
      pending = null;
    },
  }));
  const calculationMutation = createMutation(() => ({
    mutationFn: (payload: {
      transactionId: string;
      excludedFromCalculation: boolean;
    }) =>
      api.patch(
        `/api/bank/transactions/${encodeURIComponent(payload.transactionId)}/calculation`,
        { excludedFromCalculation: payload.excludedFromCalculation },
      ),
    onSuccess: (_result, payload) => {
      updateCalculationCache(
        payload.transactionId,
        payload.excludedFromCalculation,
      );
      qc.invalidateQueries({ queryKey: queryKeys.bank });
    },
  }));
  const calculationUpdateMutation = createMutation(() => ({
    mutationFn: async (payload: CalculationUpdateInput) => {
      await api.patch(
        `/api/bank/transactions/${encodeURIComponent(payload.transactionId)}/calculation`,
        { excludedFromCalculation: true },
      );

      if (payload.applyRule && payload.ruleId) {
        await api.put(
          `/api/classification/rules/${encodeURIComponent(payload.ruleId)}`,
          {
            categoryId: payload.categoryId,
            excludedFromCalculation: true,
          },
        );
        return;
      }

      if (payload.categoryId !== payload.originalCategoryId) {
        await api.put(
          `/api/classification/overrides/bank_transaction/${payload.transactionId}`,
          { categoryId: payload.categoryId },
        );
      }

      if (payload.applyRule) {
        await api.post("/api/classification/rules", {
          categoryId: payload.categoryId,
          targetType: "bank_transaction",
          field: "any_text",
          operator: payload.operator,
          pattern: payload.pattern.trim(),
          priority: 200,
          description: "由活動頁排除計算時建立",
          excludedFromCalculation: true,
        });
      }
    },
    onSuccess: (_result, payload) => {
      updateCalculationCache(payload.transactionId, true);
      qc.invalidateQueries({ queryKey: queryKeys.bank });
      if (payload.applyRule)
        qc.invalidateQueries({ queryKey: queryKeys.classificationRules });
      pendingCalculation = null;
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bank });
      qc.invalidateQueries({ queryKey: queryKeys.classificationRules });
    },
  }));
  const noteMutation = createMutation(() => ({
    mutationFn: (payload: { transactionId: string; note: string }) =>
      api.put(
        `/api/bank/transactions/${encodeURIComponent(payload.transactionId)}/note`,
        { note: payload.note },
      ),
    // 月份與搜尋快取都以 bank 開頭；等重新載入後才結束儲存，避免顯示舊備註。
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: queryKeys.bank });
      showActivityNotice("已儲存變更");
    },
  }));

  let manualDeleteConfirmKey = $state<string | null>(null);
  const manualDeleteMutation = createMutation(() => ({
    mutationFn: (transactionId: string) =>
      api.delete(
        `/api/manual-transactions/${encodeURIComponent(transactionId)}`,
      ),
    onSuccess: () => {
      manualDeleteConfirmKey = null;
      closeDetail();
      // 現金餘額隨記錄變動，資產與淨值也要重新載入。
      qc.invalidateQueries({ queryKey: queryKeys.summary });
      qc.invalidateQueries({ queryKey: queryKeys.netWorthHistory });
      qc.invalidateQueries({ queryKey: queryKeys.invoiceTransactionMappings });
      return qc.invalidateQueries({ queryKey: queryKeys.bank });
    },
  }));
  const invoiceCalculationMutation = createMutation(() => ({
    mutationFn: (payload: {
      invoiceId: string;
      excludedFromCalculation: boolean;
    }) =>
      api.patch(
        `/api/invoices/${encodeURIComponent(payload.invoiceId)}/calculation`,
        { excludedFromCalculation: payload.excludedFromCalculation },
      ),
    onSuccess: (_result, payload) => {
      const excludedFromCalculation = payload.excludedFromCalculation;
      const markInvoice = <T extends { id: string }>(invoice: T) =>
        invoice.id === payload.invoiceId
          ? { ...invoice, excludedFromCalculation }
          : invoice;
      qc.setQueriesData<InvoiceSummaryRow[]>(
        { queryKey: queryKeys.invoices },
        (current) =>
          Array.isArray(current) ? current.map(markInvoice) : current,
      );
      // 搜尋時明細讀的是搜尋快取；先同步，避免重新載入前或失敗時再送出相同設定。
      // 只改純發票活動，已配對的交易沿用交易自己的計算設定。
      qc.setQueriesData<InfiniteData<ActivitySearchPage>>(
        { queryKey: ["bank", "activity-search"] },
        (current) =>
          current && {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                item.source === "invoice" &&
                item.invoiceId === payload.invoiceId
                  ? { ...item, excludedFromCalculation }
                  : item,
              ),
              invoices: page.invoices.map(markInvoice),
            })),
          },
      );
      qc.invalidateQueries({ queryKey: queryKeys.invoices });
      qc.invalidateQueries({ queryKey: ["bank", "activity-search"] });
    },
  }));
  const mappingMutation = createMutation(() => ({
    mutationFn: (payload: {
      invoiceId: string;
      transactionId: string;
      summaryPrefix?: string;
    }) =>
      api.put<InvoiceTransactionPreference>(
        `/api/activity/invoice-mappings/${encodeURIComponent(payload.invoiceId)}`,
        {
          transactionId: payload.transactionId,
          summaryPrefix: payload.summaryPrefix,
        },
      ),
    onSuccess: (preference, payload) => {
      updateMappingPreference(preference);
      if (payload.summaryPrefix)
        qc.invalidateQueries({ queryKey: queryKeys.invoiceMatchingRules });
      mappingDialog = null;
      closeDetail();
      showActivityNotice(
        payload.summaryPrefix
          ? "已完成配對並儲存配對規則"
          : "已完成配對，活動只顯示一筆",
      );
    },
  }));
  const separationMutation = createMutation(() => ({
    mutationFn: (invoiceId: string) =>
      api.delete<InvoiceTransactionPreference>(
        `/api/activity/invoice-mappings/${encodeURIComponent(invoiceId)}`,
      ),
    onSuccess: (preference) => {
      updateMappingPreference(preference);
      mappingDialog = null;
      closeDetail();
      showActivityNotice("已解除配對，兩筆活動將保持分開");
    },
  }));
  function openCategory(item: ActivityItem) {
    categoryMutation.reset();
    pending = { item, categoryId: item.categoryId ?? "other" };
  }
  function chooseCategory(flow: "income" | "expense", category: string) {
    const fromCategories = byCategory;
    byCategory = false;
    if (activityView === "analysis") source = "all";
    switchActivityView("list");
    if (
      !fromCategories &&
      selectedCategory?.flow === flow &&
      selectedCategory.category === category
    ) {
      clearCategoryFilter();
      return;
    }
    selectedCategory = { flow, category };
    chooseFlow(flow, false);
  }
  function clearCategoryFilter() {
    selectedCategory = null;
    reviewList = null;
  }
  function chooseFlow(nextFlow: ReportFlow, clearCategory = true) {
    reportFlow = nextFlow;
    try {
      sessionStorage.setItem(reportFlowKey, nextFlow);
    } catch {
      // 停用瀏覽器儲存時，仍保留這次頁面內的選擇。
    }
    reviewList = null;
    if (clearCategory) selectedCategory = null;
  }
  export function currentPanel() {
    return searching ? ("list" as const) : activityView;
  }
  export function selectPanel(panel: "list" | "analysis") {
    searchOpen = false;
    beforeSearch = undefined;
    if (searching) clearSearch();
    if (panel === "list" && activityView === "analysis") changeGrouping(true);
    switchActivityView(panel);
  }
  function switchActivityView(view: "list" | "analysis") {
    activityView = view;
    // 由長列表中段切換時，讓新頁籤從摘要下方開始閱讀。
    monthlySummary?.scrollIntoView({ block: "nearest" });
  }
  function showReviewList(list: ReviewList) {
    byCategory = false;
    activityView = "list";
    selectedCategory = null;
    reviewList = list;
    void tick().then(() => activityListEl?.scrollIntoView({ block: "start" }));
  }
  function showTransactions(kind: ReportFlow) {
    byCategory = false;
    source = "all";
    chooseFlow(kind);
    switchActivityView("list");
  }
  function changeGrouping(categories: boolean) {
    if (activityView === "list" && byCategory === categories) return;
    byCategory = categories;
  }
  function chooseRange(from: string, to: string, all: boolean) {
    if (tagView && all) {
      tagAll = true;
      return;
    }
    chooseMonth(to);
    rangeStart = from;
    allPeriod = all;
    trendEnd = to;
  }
  function chooseMonth(month: string) {
    rangeStart = "";
    allPeriod = false;
    if (tagView) tagAll = false;
    if (month === initialSelectedMonth) {
      trendEnd = month;
    } else if (month < activityRange.from || month > trendEnd) {
      if (month === shiftMonth(activityRange.from, -1)) {
        trendEnd = shiftMonth(trendEnd, -1);
      } else if (month === shiftMonth(trendEnd, 1)) {
        trendEnd = month;
      } else {
        // 跳到較遠的月份時盡量放在第三格，兩端以可選月份為界。
        const centered = shiftMonth(month, 3);
        const earliestEnd = `${firstYear}-06`;
        const end = centered < earliestEnd ? earliestEnd : centered;
        trendEnd = end > initialSelectedMonth ? initialSelectedMonth : end;
      }
    }
    selectedMonth = month;
    clearCategoryFilter();
  }
  function retryActivityData() {
    if (searching && searchResults.isError) void searchResults.refetch();
    if (bank.isError) void bank.refetch();
    if (invoices.isError) void invoices.refetch();
    if (invoiceMappings.isError) void invoiceMappings.refetch();
    if (invoiceRules.isError) void invoiceRules.refetch();
    if (linkedTransactions.isError) void linkedTransactions.refetch();
    if (trades.isError) void trades.refetch();
  }
  function sourceLabel(item: ActivityItem, includeInvoice = true) {
    const label = {
      bank: "銀行",
      card: "信用卡",
      investment: "投資",
      invoice: "發票",
    }[item.source];
    return includeInvoice && item.source !== "invoice" && item.invoiceId
      ? `${label}＋發票`
      : label;
  }
  function activityKey(item: ActivityItem) {
    return `${item.source}-${item.id}`;
  }
  function openDetail(item: ActivityItem) {
    manualDeleteConfirmKey = null;
    manualDeleteMutation.reset();
    pending = null;
    detailKey = activityKey(item);
    // 明細有自己的 history entry，返回鍵與 iOS 主畫面 App 的系統右滑都會經 popstate 關閉；
    // 不要再加自訂右滑，否則兩種手勢會同時拖動畫面。
    window.history.pushState(
      { ...window.history.state, activityDetail: detailKey },
      "",
    );
  }
  function transactionForItem(item: ActivityItem) {
    return activityBankTransactions.find(
      (transaction) => transaction.id === item.transactionId,
    );
  }
  function openExclusionRule(item: ActivityItem) {
    if (!item.transactionId) return;
    pendingCalculation = {
      item,
      categoryId: item.categoryId ?? "other",
      applyRule: true,
      pattern: item.classificationPattern ?? item.title,
      operator: "contains",
    };
  }
  function toggleCalculation(item: ActivityItem) {
    if (item.source === "invoice" && item.invoiceId) {
      // 純發票沒有分類與規則可調整，直接切換是否計入。
      invoiceCalculationMutation.mutate({
        invoiceId: item.invoiceId,
        excludedFromCalculation: !item.excludedFromCalculation,
      });
      return;
    }
    if (!item.transactionId) return;
    if (!item.split && !item.excludedFromCalculation && !item.stalePending) {
      pendingCalculation = {
        item,
        categoryId: item.categoryId ?? "other",
        applyRule: false,
        pattern: item.classificationPattern ?? item.title,
        operator: "contains",
      };
      return;
    }
    calculationMutation.mutate({
      transactionId: item.transactionId,
      excludedFromCalculation: !item.excludedFromCalculation,
    });
  }
  function handleCalculationChange(item: ActivityItem, event: Event) {
    (event.currentTarget as HTMLInputElement).checked = Boolean(
      item.excludedFromCalculation,
    );
    toggleCalculation(item);
  }
  function updateCalculationCache(
    transactionId: string,
    excludedFromCalculation: boolean,
  ) {
    const markTransaction = <T extends { id: string }>(transaction: T) =>
      transaction.id === transactionId
        ? { ...transaction, excludedFromCalculation }
        : transaction;
    qc.setQueriesData<BankData>({ queryKey: ["bank", "range"] }, (current) =>
      current && Array.isArray(current.transactions)
        ? {
            ...current,
            transactions: current.transactions.map(markTransaction),
          }
        : current,
    );
    qc.setQueriesData<InfiniteData<ActivitySearchPage>>(
      { queryKey: ["bank", "activity-search"] },
      (current) =>
        current && {
          ...current,
          pages: current.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.transactionId === transactionId
                ? { ...item, excludedFromCalculation }
                : item,
            ),
            bank: {
              ...page.bank,
              transactions: page.bank.transactions.map(markTransaction),
            },
          })),
        },
    );
  }
  function updateMappingPreference(preference: InvoiceTransactionPreference) {
    qc.setQueriesData<InvoiceTransactionPreference[]>(
      { queryKey: queryKeys.invoiceTransactionMappings },
      (current = []) => [
        preference,
        ...current.filter((row) => row.invoiceId !== preference.invoiceId),
      ],
    );
    qc.invalidateQueries({ queryKey: queryKeys.invoiceTransactionMappings });
    qc.invalidateQueries({ queryKey: queryKeys.bank });
  }
  function showActivityNotice(message: string) {
    activityNotice = message;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      activityNotice = "";
    }, 2200);
  }
  function invoiceForItem(item: ActivityItem) {
    return (invoiceData ?? []).find((invoice) => invoice.id === item.invoiceId);
  }
  function openMapping(item: ActivityItem) {
    const invoice = invoiceForItem(item);
    if (!invoice) return;
    mappingDialog = {
      invoice,
      step: item.transactionId ? "actions" : "candidates",
      transactionId: item.transactionId,
    };
  }
  function chooseMappingTransaction(transactionId: string) {
    if (!mappingDialog) return;
    mappingDialog.transactionId = transactionId;
    mappingDialog.summaryPrefix = undefined;
  }
  function selectedMappingTransaction(): BankTransactionRow | undefined {
    if (!mappingDialog?.transactionId) return undefined;
    return activityBankTransactions.find(
      (transaction) => transaction.id === mappingDialog?.transactionId,
    );
  }
  function mappingMerchant(transaction: BankTransactionRow) {
    return transaction.counterparty ?? transaction.description ?? "銀行交易";
  }
  function mappingAccount(transaction: BankTransactionRow) {
    return (
      transaction.institutionName ??
      transaction.accountName ??
      bankAccounts.get(transaction.accountId)?.institutionName ??
      "銀行／信用卡"
    );
  }
  function mappingDifference(
    invoice: InvoiceSummaryRow,
    transaction: BankTransactionRow,
  ) {
    return Math.abs(invoice.amount - Math.abs(transaction.amount));
  }
  function itemMappingDifference(item: ActivityItem) {
    if (item.invoiceAmount == null || item.amount == null) return 0;
    return Math.abs(
      item.invoiceAmount - Math.abs(item.split?.originalAmount ?? item.amount),
    );
  }
  function countMatches(update: {
    pattern: string;
    operator: "contains" | "equals";
  }) {
    const pattern = update.pattern.trim().toLowerCase();
    if (!pattern) return 0;
    return activityBankTransactions.filter((t) =>
      update.operator === "equals"
        ? `${t.description ?? ""} ${t.counterparty ?? ""} ${t.sourceId}`
            .trim()
            .toLowerCase() === pattern
        : `${t.description ?? ""} ${t.counterparty ?? ""} ${t.sourceId}`
            .toLowerCase()
            .includes(pattern),
    ).length;
  }
</script>

{#snippet invoiceLineMatches(item: ActivityItem)}
  <div class="col-span-2 grid gap-2 pr-5">
    {#each item.matchedInvoiceLines ?? [] as line}
      <div
        class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5"
      >
        <span class="break-words text-sm font-semibold">
          <SearchHighlight text={line.description} query={submittedSearch} />
        </span>
        <span class="whitespace-nowrap text-base font-semibold tabular-nums">
          {formatCurrency(line.amount)}
        </span>
        {#if line.quantity != null}
          <span class="text-xs text-subtle"
            >{formatPreciseNumber(line.quantity)} 件{#if line.quantity > 1 && line.unitPrice != null && line.quantity * line.unitPrice === line.amount}
              × {formatCurrency(line.unitPrice)}{/if}</span
          >
        {/if}
      </div>
    {/each}
  </div>
{/snippet}

{#snippet appliedFilters(details: boolean)}
  {@const chip =
    "inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-steel/10 px-3 text-caption font-medium text-steel active:bg-steel/20"}
  {#if filterTags.length || (details && ((!byCategory && (selectedCategory || reviewList)) || (mobileReport && (source !== "all" || (!byCategory && showExcluded)))))}
    <div
      role="group"
      aria-label="已套用條件"
      class="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto overscroll-x-contain whitespace-nowrap py-1"
    >
      {#if details}
        {#if mobileReport && source !== "all"}
          <button
            class={chip}
            aria-label="清除交易來源"
            onclick={() => (source = "all")}
          >
            {sourceOptions.find((o) => o.key === source)?.label}<X size={14} />
          </button>
        {/if}
        {#if !byCategory && reviewList}
          <button
            class={chip}
            aria-label="清除篩選"
            onclick={() => (reviewList = null)}
          >
            {reviewList === "excluded" ? "只看不計入" : "未配對發票"}<X
              size={14}
            />
          </button>
        {:else}
          {#if mobileReport && !byCategory && showExcluded}
            <button
              class={chip}
              aria-label="隱藏不計入收支的活動"
              onclick={() => setShowExcluded(false)}
              >含不計入<X size={14} /></button
            >
          {/if}
          {#if !byCategory && selectedCategory}
            <button
              class={chip}
              aria-label={"清除分類 " + selectedCategory.category}
              onclick={clearCategoryFilter}
            >
              {selectedCategory.category}<X size={14} />
            </button>
          {/if}
        {/if}
      {/if}
      {#if filterTags.length}
        <span class="shrink-0 text-caption text-subtle"
          >{filterMode === "include" ? "只看" : "排除"}</span
        >
        {#each filterTags as name (name)}
          <button
            aria-label={"移除篩選 #" + name}
            class={chip}
            onclick={() => (filterTags = filterTags.filter((t) => t !== name))}
          >
            #{name}<X size={14} />
          </button>
        {/each}
        {#if filterTags.length > 1}
          <button
            class="min-h-9 shrink-0 px-2 text-caption text-subtle"
            onclick={() => (filterTags = [])}>清空標籤</button
          >
        {/if}
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet sources(
  current: ActivitySourceFilter,
  select: (next: ActivitySourceFilter) => void,
)}
  <TabsList
    aria-label="活動來源"
    class={`grid h-auto w-full gap-1 rounded-xl bg-ink/[0.07] p-1 md:w-[22rem] ${hasManualItems ? "grid-cols-5" : "grid-cols-4"}`}
  >
    {#each sourceOptions as option (option.key)}
      <TabsTrigger
        class="min-h-10 min-w-0 rounded-lg px-0.5 text-caption text-subtle transition-colors aria-selected:bg-steel-solid aria-selected:font-semibold aria-selected:text-white aria-selected:shadow-sm md:text-sm"
        active={current === option.key}
        onclick={() => select(option.key)}>{option.label}</TabsTrigger
      >
    {/each}
  </TabsList>
{/snippet}

{#if !searching && activityView === "list" && !subpageOpen && !detailKey && !categorySheet.key}
  <ManualEntry
    {api}
    categories={categoryOptions}
    onSaved={(date, kind) => {
      filterTags = [];
      source = "all";
      byCategory = false;
      chooseFlow(kind);
      chooseMonth(date.slice(0, 7));
    }}
  />
{/if}
<div class="grid min-w-0 max-w-full grid-cols-1 gap-3 pt-0 md:gap-5 md:pt-2">
  <div
    bind:this={searchPanel}
    class="min-w-0 scroll-mt-[calc(var(--mobile-header-height)+env(safe-area-inset-top)+8px)] gap-2 max-md:pt-2 md:flex {searchOpen ||
    searching
      ? 'flex'
      : 'hidden'}"
  >
    <form
      id="activity-search"
      data-block-auto-reload={search.trim() || searching ? "" : undefined}
      class="min-w-0 flex-1"
      role="search"
      onsubmit={(event) => {
        event.preventDefault();
        submitSearch(minAmount, maxAmount);
        if (!isDesktop.current) searchPanel?.querySelector("input")?.blur();
      }}
    >
      <div class="relative min-w-0 flex-1">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-subtle"
        />
        <Input
          type="search"
          enterkeyhint="search"
          onkeydown={(event: KeyboardEvent) => {
            if (
              event.key === "Escape" &&
              !event.isComposing &&
              !isDesktop.current
            ) {
              event.preventDefault();
              toggleSearch();
            }
          }}
          aria-label="搜尋所有活動"
          placeholder="搜尋交易、商家或發票品項"
          class="h-12 pl-10 pr-12 [&::-webkit-search-cancel-button]:appearance-none"
          value={search}
          oninput={changeSearch}
          oncompositionend={changeSearch}
          maxlength={200}
        />
        {#if search || searching}<button
            type="button"
            aria-label="清空搜尋，返回月報"
            class="absolute right-0 top-0 flex size-12 items-center justify-center text-subtle"
            onclick={() => {
              if (!isDesktop.current) toggleSearch();
              else clearSearch();
              search = "";
            }}><X class="size-5" /></button
          >{/if}
      </div>
    </form>
    <ActivityAmountFilter {minAmount} {maxAmount} apply={submitSearch} />
    <Button form="activity-search" type="submit" class="h-12">搜尋</Button>
  </div>
  {#if searching}
    <section class="grid min-w-0 gap-3" aria-label="活動搜尋">
      <h2 class="break-words text-xl font-semibold">
        {submittedSearch ? `搜尋「${submittedSearch}」` : "搜尋結果"}
      </h2>
      <ActivitySearchFilters
        month={selectedMonth}
        bind:time={searchTime}
        bind:from={searchFrom}
        bind:to={searchTo}
        bind:source
        bind:flow={searchFlow}
        bind:category={searchCategory}
        bind:cashFlowInclusion
        {amountLabel}
        clearAmount={() => submitSearch()}
        categories={searchOptions}
      />
      {#if invalidSearchDates}<p role="alert" class="text-sm text-coral">
          開始日期不得晚於結束日期。
        </p>{/if}
      {#if fillingSearchBatch}<p role="status" class="text-sm text-subtle">
          搜尋活動中…
        </p>{/if}
    </section>
  {/if}
  {#if !searching && !monthlyLoading && missingMonthlyRates.length > 0}
    <p role="status" class="text-sm text-coral">
      缺少 {missingMonthlyRates.join("、")} 匯率，月份總額與分類圖表尚未包含這些外幣交易。
      <button type="button" class="underline" onclick={() => rates.refetch()}
        >重試匯率</button
      >
    </p>
  {/if}
  {#if !searching && bounds.isError}
    <p role="status" class="text-sm text-coral">
      無法取得最早活動月份。<button
        class="underline"
        onclick={() => bounds.refetch()}>重試</button
      >
    </p>
  {/if}
  {#if activityDataStatus.hasFailure}
    <div
      class="flex flex-col gap-3 rounded-xl border border-coral/25 bg-coral/5 px-4 py-3 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div class="min-w-0">
        <p class="font-semibold text-coral">部分資料載入失敗</p>
        <p class="mt-1 text-caption text-subtle">
          {activityDataStatus.failedLabels.join(
            "、",
          )}目前無法取得；以下仍顯示已成功載入的資料。
        </p>
      </div>
      <Button
        class="h-11 shrink-0"
        variant="outline"
        disabled={activityRetryPending}
        onclick={retryActivityData}
        >{activityRetryPending ? "重試中…" : "重試活動資料"}</Button
      >
    </div>
  {/if}
  {#if !searching}
    <section
      bind:this={monthlySummary}
      class="min-w-0 scroll-mt-[calc(var(--mobile-header-height)+1px+env(safe-area-inset-top))] md:scroll-mt-28 xl:scroll-mt-4"
      aria-label={tagView ? "標籤分析" : `${selectedMonthLabel}收支`}
    >
      <div class="flex items-center justify-center gap-1 md:justify-between">
        <div class="hidden md:block">
          <h2 class="font-semibold">每月收支</h2>
          <p class="mt-1 text-caption text-subtle">
            銀行與信用卡活動，含未配對發票，不計入已排除活動
          </p>
        </div>
        <ActivityMonthPicker
          {firstYear}
          rangeFrom={tagView && tagAll ? firstYear + "-01" : periodFrom}
          period={tagView && tagAll ? "全部期間" : rangeLabel}
          onRange={chooseRange}
          currentMonth={initialSelectedMonth}
          {selectedMonth}
          desktop={isDesktop.current}
          onSelect={chooseMonth}
        />
      </div>
      {#if !tagView && activityDataStatus.hasFailure}<p
          class="text-caption text-coral"
        >
          資料尚未完整載入
        </p>{/if}
      {#if activityView === "analysis"}
        <div class="mt-3">
          <div
            role="group"
            aria-label="分析方式"
            class="analysis-tabs relative isolate grid grid-cols-3 rounded-[11px] bg-ink/[0.065] p-[3px]"
            style:--tab={analysisMode === "收支"
              ? 0
              : analysisMode === "投資"
                ? 1
                : 2}
          >
            {#each ["收支", "投資", "標籤"] as const as mode}
              <button
                class="min-h-10 rounded-lg text-sm font-medium text-subtle transition-colors aria-pressed:font-semibold aria-pressed:text-steel"
                aria-pressed={analysisMode === mode}
                onclick={() => (analysisMode = mode)}>{mode}</button
              >
            {/each}
          </div>
        </div>
      {/if}
      {#if !tagView && !investmentView}
        {#snippet details(tags: string[], exclude: boolean)}
          {@const preview = applyReportFilters(
            rawItems.filter(
              (t) => inPeriod(t) && activityCashFlow(t) === reportFlow,
            ),
            draftSource,
            tags,
            exclude,
          )}
          {@const excludedCount = preview.filter(
            (t) => t.excludedFromCalculation,
          ).length}
          {@const unmatchedCount = preview.filter(
            isCountedUnmatchedInvoice,
          ).length}
          <section class="grid gap-2 border-b border-ink/10 pb-3">
            <h3 class="text-sm font-semibold">交易來源</h3>
            {@render sources(draftSource, (next) => {
              draftSource = next;
              draftReview = null;
            })}
            <div
              class="flex min-h-11 items-center justify-between gap-2 text-sm"
            >
              <span>明細顯示不計入收支的活動</span>
              <Switch
                aria-label="顯示不計入收支的活動"
                bind:checked={
                  () => draftShowExcluded,
                  (value) => {
                    draftShowExcluded = value;
                    draftReview = null;
                  }
                }
              />
            </div>
            {#if byCategory}<p class="text-caption text-subtle">
                查看不計入或未配對交易時，會切換到明細。
              </p>{/if}
            {#if excludedCount || unmatchedCount || draftReview}
              <div class="flex flex-wrap gap-2">
                {#each ["excluded", "unmatchedInvoices"] as const as option}
                  {@const count =
                    option === "excluded" ? excludedCount : unmatchedCount}
                  {#if count || draftReview === option}
                    <button
                      class="min-h-10 rounded-xl bg-paper px-3 text-caption text-subtle aria-pressed:bg-steel/10 aria-pressed:font-semibold aria-pressed:text-steel"
                      aria-pressed={draftReview === option}
                      onclick={() => {
                        draftReview = draftReview === option ? null : option;
                      }}
                    >
                      只看{option === "excluded" ? "不計入" : "未配對發票"}
                      {count} 筆
                    </button>
                  {/if}
                {/each}
              </div>
            {/if}
          </section>
        {/snippet}
        <TagFilterSheet
          details={mobileReport ? details : undefined}
          resetDetails={() => {
            draftSource = "all";
            draftShowExcluded = false;
            draftReview = null;
          }}
          bind:open={filterPanel}
          names={tagNames}
          loading={tagged.isPending}
          failed={tagged.isError}
          retry={() => void tagged.refetch()}
          mode={filterMode}
          selected={filterTags}
          apply={(mode, tags) => {
            filterMode = mode;
            filterTags = tags;
            if (mobileReport) {
              const openExcludedDetails = !showExcluded && draftShowExcluded;
              if (showExcluded !== draftShowExcluded)
                setShowExcluded(draftShowExcluded);
              source = draftSource;
              if (draftReview) showReviewList(draftReview);
              else {
                reviewList = null;
                if (byCategory && openExcludedDetails) byCategory = false;
              }
            }
          }}
        />
        {#if activityView === "analysis" || (isDesktop.current && byCategory)}
          {@render appliedFilters(activityView === "list")}
        {/if}
        <ReportSummary
          analysis={activityView === "analysis"}
          month={rangeLabel
            ? rangeLabel
            : selectedMonth === initialSelectedMonth
              ? "本月"
              : selectedMonthLabel}
          active={reportFlow}
          {incomeTotal}
          {expenseTotal}
          {activitySummaryIncomplete}
          onSelect={activityView === "analysis" ? showTransactions : chooseFlow}
        />
      {/if}
    </section>

    <div
      bind:clientHeight={controlsHeight}
      class="sticky top-[calc(var(--mobile-header-height)+1px+env(safe-area-inset-top))] z-15 gap-3 bg-paper {activityView ===
      'list'
        ? 'grid min-w-0 max-md:gap-1 max-md:py-1'
        : 'hidden'} md:top-[calc(5.75rem+1px+env(safe-area-inset-top))] md:flex md:items-center md:justify-between md:border-b md:border-ink/10 md:py-2 xl:top-0"
    >
      <TabsList
        aria-label="活動檢視"
        class="hidden md:grid h-11 w-full grid-cols-2 rounded-none border-b border-ink/10 bg-paper p-0 md:w-52 md:border-0"
      >
        <TabsTrigger
          active={activityView === "list"}
          class="h-11 rounded-none bg-transparent shadow-none aria-selected:border-b-2 aria-selected:border-steel aria-selected:font-semibold aria-selected:text-steel"
          onclick={() => switchActivityView("list")}>明細</TabsTrigger
        >
        <TabsTrigger
          active={activityView === "analysis"}
          class="h-11 rounded-none bg-transparent shadow-none aria-selected:border-b-2 aria-selected:border-steel aria-selected:font-semibold aria-selected:text-steel"
          onclick={() => switchActivityView("analysis")}>分析</TabsTrigger
        >
      </TabsList>
      {#if activityView === "list"}
        <ReportSwitch
          compact
          label="收支表顯示方式"
          first="分類"
          second="明細"
          selectedSecond={!byCategory}
          onChange={(detail) => changeGrouping(!detail)}
        />
        {#if isDesktop.current}
          {@render sources(source, (next) => {
            reviewList = null;
            source = next;
            switchActivityView("list");
          })}
        {:else}
          {@render appliedFilters(true)}
        {/if}
      {/if}
    </div>
  {/if}
  {#if monthlyLoading}
    <FinanceSkeleton layout="activity" label="載入活動中" />
  {:else}
    <section
      class:with-entry={!searching && filteredGroups.length > 0}
      style:--controls-height={(searching ? 0 : controlsHeight) + "px"}
      class="ledger-panel finance-panel max-w-full scroll-mt-[calc(6.5rem+env(safe-area-inset-top))] md:scroll-mt-[calc(8rem+env(safe-area-inset-top))] overflow-clip md:overflow-hidden xl:scroll-mt-16"
      hidden={!searching && (byCategory || activityView === "analysis")}
      aria-label="活動列表"
      bind:this={activityListEl}
    >
      <header class="grid min-w-0 gap-3 pb-2 md:pb-4 empty:pb-0 md:empty:pb-0">
        {#if searching}
          <h2 class="text-base font-semibold">已載入 {filtered.length} 筆</h2>
        {:else if isDesktop.current && !byCategory && activityView === "list"}
          {@render appliedFilters(true)}
        {/if}
        {#if isDesktop.current && !searching && !reviewList && (excludedMonthlyCount || showExcluded || unmatchedInvoices.length)}
          <div
            class="flex flex-wrap items-center justify-between gap-x-3 text-caption text-subtle"
          >
            {#if unmatchedInvoices.length}
              <button
                class="min-h-10 text-steel"
                aria-label="查看未配對發票"
                onclick={() => showReviewList("unmatchedInvoices")}
                >未配對發票 {unmatchedInvoices.length} 筆</button
              >
            {/if}
            {#if excludedMonthlyCount || showExcluded}
              <div class="flex items-center gap-2">
                {#if excludedMonthlyCount}
                  <button
                    class="min-h-10 text-steel"
                    aria-label="查看不計入收支的活動"
                    onclick={() => showReviewList("excluded")}
                    >不計入 {excludedMonthlyCount} 筆</button
                  >
                {:else}顯示不計入{/if}
                <Switch
                  aria-label="顯示不計入收支的活動"
                  bind:checked={() => showExcluded, setShowExcluded}
                />
              </div>
            {/if}
          </div>
        {/if}
        {#if calculationMutation.isError}<p
            class="text-sm font-medium text-coral"
          >
            無法更新計算設定，請稍後再試。
          </p>{/if}
      </header>
      <div class="min-w-0">
        {#if !isDesktop.current || hasProductMatches}
          <div class="min-w-0">
            {#if filteredGroups.length === 0}<p
                class="p-8 text-center text-sm text-subtle"
              >
                {searching && invalidSearchDates
                  ? "請調整搜尋日期。"
                  : fillingSearchBatch
                    ? "搜尋活動中…"
                    : activityDataStatus.hasFailure
                      ? "部分資料目前無法顯示，請重試後再查看。"
                      : "沒有符合條件的活動。"}
              </p>{:else}
              {#each ledgerGroups as group (group.key)}<div>
                  <div
                    class="ledger-heading flex items-center justify-between border-t border-ink/8 py-2.5 text-caption text-subtle max-md:-mx-3.5 max-md:border-0 max-md:px-3.5 max-md:py-1"
                  >
                    {#if isDesktop.current}
                      <span class="font-semibold"
                        >{searching && group.key
                          ? `${group.key.slice(0, 4)} 年 `
                          : ""}{formatActivityDateGroup(group.key)}</span
                      >
                      <span>{group.days[0].items.length} 筆</span>
                    {:else if group.key}
                      <time datetime={group.key} class="font-semibold"
                        >{group.key.slice(0, 4)} 年 {Number(group.key.slice(5))} 月</time
                      >
                    {:else}
                      <span>日期未提供</span>
                    {/if}
                  </div>
                  {#each group.days as day (day.dateKey)}
                    <ActivityRows
                      items={day.items}
                      dateKey={isDesktop.current ? undefined : day.dateKey}
                      {submittedSearch}
                      {searching}
                      {sourceLabel}
                      {openDetail}
                      {invoiceLineMatches}
                      {rateValues}
                      exchangeRates={rates.data}
                    />
                  {/each}
                </div>{/each}{/if}
          </div>
        {:else}
          <div class="@container overflow-x-auto">
            {#if filteredGroups.length === 0}<p
                class="p-8 text-center text-sm text-subtle"
              >
                {searching && invalidSearchDates
                  ? "請調整搜尋日期。"
                  : fillingSearchBatch
                    ? "搜尋活動中…"
                    : activityDataStatus.hasFailure
                      ? "部分資料目前無法顯示，請重試後再查看。"
                      : "沒有符合條件的活動。"}
              </p>{:else}<table class="w-full table-fixed text-left text-sm">
                <colgroup
                  ><col /><col class="w-[min(27cqw,14rem)]" /><col
                    class="w-[min(18cqw,9rem)]"
                  /><col class="w-44" /></colgroup
                >
                <thead
                  class="border-b border-ink/8 text-caption font-semibold text-subtle"
                  ><tr
                    ><th class="py-2.5 pr-4">商家／說明</th><th
                      class="px-4 py-2.5">銀行／帳戶</th
                    ><th class="px-4 py-2.5">分類</th><th
                      class="py-2.5 pl-4 text-right">金額</th
                    ></tr
                  ></thead
                >
              </table>
              {#each filteredGroups as group (group.dateKey)}<div
                  class="flex items-center justify-between border-t border-ink/8 py-2.5 text-caption"
                >
                  <span class="font-medium text-subtle"
                    >{searching
                      ? `${group.dateKey.slice(0, 4)} 年 `
                      : ""}{formatActivityDateGroup(group.dateKey)}</span
                  ><span class="text-subtle">{group.items.length} 筆</span>
                </div>
                <table class="w-full table-fixed text-left text-sm">
                  <colgroup
                    ><col /><col class="w-[min(27cqw,14rem)]" /><col
                      class="w-[min(18cqw,9rem)]"
                    /><col class="w-44" /></colgroup
                  >
                  <tbody class="divide-y divide-ink/8"
                    >{#each group.items as item (item.source + "-" + item.id)}{@const amount =
                        activityDisplayAmount(item)}{@const time =
                        formatActivityTime(item)}<tr
                        aria-label={`查看 ${item.title} 活動詳情`}
                        class={`cursor-pointer transition hover:bg-ink/3 focus-visible:outline-2 focus-visible:outline-steel ${item.excludedFromCalculation ? "bg-ink/[0.025]" : ""}`}
                        onclick={() => openDetail(item)}
                        onkeydown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openDetail(item);
                          }
                        }}
                        role="button"
                        tabindex="0"
                        ><td class="min-w-0 py-3.5 pr-4"
                          ><p class="truncate font-semibold">
                            <SearchHighlight
                              text={item.title}
                              query={submittedSearch}
                            />
                          </p>
                          {#if searching && item.searchText
                              ?.toLowerCase()
                              .includes(submittedSearch.toLowerCase()) && !item.title
                              .toLowerCase()
                              .includes(submittedSearch.toLowerCase())}
                            <p class="mt-1 truncate text-caption text-subtle">
                              <SearchHighlight
                                text={item.searchText}
                                query={submittedSearch}
                              />
                            </p>
                          {/if}
                          {#if visibleNote(item.note)}<p
                              class="mt-1 flex min-w-0 items-center gap-1 text-caption text-subtle"
                            >
                              <StickyNote
                                aria-label="備註"
                                class="size-3.5 shrink-0"
                              /><span class="truncate"
                                ><SearchHighlight
                                  text={visibleNote(item.note)}
                                  query={submittedSearch}
                                /></span
                              >
                            </p>{/if}
                          {#if time}<p
                              class="mt-1 text-caption font-medium tabular-nums text-subtle"
                            >
                              {time}
                            </p>{/if}
                          {#if item.transactionId && item.invoiceId && itemMappingDifference(item) > 0}<Badge
                              variant="secondary"
                              class="mt-1 bg-amber-50 text-amber-800"
                              >差額 {formatCurrency(
                                itemMappingDifference(item),
                              )}</Badge
                            >{/if}</td
                        ><td class="px-4 py-3.5"
                          ><p class="truncate font-medium text-subtle">
                            {item.institutionName ?? sourceLabel(item)}
                          </p>
                          {#if item.accountName}<p
                              class="mt-1 truncate text-caption text-subtle"
                            >
                              {item.accountName}
                            </p>{/if}</td
                        ><td class="px-4 py-3.5"
                          ><CategoryBadge
                            label={item.category}
                            categoryId={item.categoryId}
                            ai={item.classificationSource === "ai"}
                          /></td
                        ><td class="py-3.5 pl-4"
                          ><div class="flex items-center justify-end gap-2">
                            <div class="min-w-0 text-right">
                              <p
                                class={`truncate whitespace-nowrap font-semibold tabular-nums ${item.excludedFromCalculation ? "text-subtle line-through" : (amount ?? 0) < 0 ? "text-coral" : item.source !== "invoice" ? "text-moss" : ""}`}
                              >
                                <ActivityAmount
                                  {item}
                                  rates={rateValues}
                                  exchangeRates={rates.data}
                                />
                              </p>
                              <p class="mt-1 text-caption text-subtle">
                                {activityStatusLabel(item)}
                              </p>
                            </div>
                            <ChevronRight class="size-4 shrink-0 text-subtle" />
                          </div></td
                        ></tr
                      >{/each}</tbody
                  >
                </table>{/each}{/if}
          </div>
        {/if}
      </div>
    </section>
    {#if investmentView}
      <InvestmentReport
        bind:selectedAsset
        items={sourceItems}
        from={periodFrom}
        all={allPeriod}
        {rangeLabel}
        months={cashFlowMonths}
        {selectedMonth}
        rates={rateValues}
        incomplete={isFailedWithoutData(bank)}
        onSelect={chooseMonth}
        {openDetail}
      />
    {:else if tagView}
      {#if tagged.isError}<button
          class="p-4 text-coral"
          onclick={() => tagged.refetch()}>標籤載入失敗，點此重試</button
        >
      {:else if !tagged.data}<FinanceSkeleton
          layout="activity"
          label="載入標籤中"
        />
      {:else}<TagReport
          {api}
          items={tagged.data}
          rates={rateValues}
          categories={categoryOptions}
          from={tagAll || allPeriod ? "" : periodFrom}
          to={selectedMonth}
        />{/if}
    {:else if !searching && (activityView === "analysis" || byCategory)}
      <aside
        aria-label={byCategory && activityView === "list"
          ? "收支分類"
          : "收支分析"}
        class="category-panel grid min-w-0 items-start gap-3 {activityView ===
        'analysis'
          ? 'lg:grid-cols-2'
          : byCategory
            ? 'max-md:-mt-1.5'
            : ''}"
      >
        <div class="min-w-0">
          {#if activityView === "analysis"}<h2 class="font-semibold">
              {rangeLabel
                ? rangeLabel
                : selectedMonth === initialSelectedMonth
                  ? "本月"
                  : selectedMonthLabel}分類
            </h2>
            <p class="mb-2 text-xs text-subtle">點選分類查看交易與趨勢</p>{/if}
          <div class="finance-panel">
            {#if activityView === "analysis"}
              <ReportSwitch
                label="分類收支切換"
                first="收入"
                second="支出"
                selectedSecond={reportFlow === "expense"}
                onChange={(expense) =>
                  chooseFlow(expense ? "expense" : "income")}
              />
            {/if}
            <ReportCategoryChart
              flow={reportFlow}
              slices={reportFlow === "expense" ? expenseSlices : incomeSlices}
              total={reportFlow === "expense" ? expenseTotal : incomeTotal}
              items={monthlyCalculatedItems}
              rates={rateValues}
              showList={activityView !== "analysis"}
              ring={activityView === "analysis"}
              dataIncomplete={activitySummaryIncomplete}
              onSelect={(category) =>
                rangeLabel
                  ? chooseCategory(reportFlow, category)
                  : categorySheet.handleCategorySelect(reportFlow, category)}
              onSelectFlow={() => showTransactions(reportFlow)}
            />
          </div>
          <p class="mt-2 text-xs text-subtle">
            未配對發票列為支出，已配對發票不重複計算
          </p>
        </div>
        {#if activityView === "analysis"}
          <div class="finance-panel lg:mt-8">
            <CashFlowTrend
              points={cashFlow}
              {selectedMonth}
              {firstYear}
              currentMonth={initialSelectedMonth}
              onSelect={chooseMonth}
              dataIncomplete={activitySummaryIncomplete}
            />
          </div>
        {/if}
      </aside>
    {/if}
    {#if searching && searchResults.hasNextPage && !invalidSearchDates}
      <div
        bind:this={searchSentinel}
        data-testid="search-load-more"
        class="flex min-h-11 justify-center items-center"
      >
        {#if searchResults.isError}
          <Button
            variant="outline"
            class="h-11"
            disabled={searchResults.isFetching}
            onclick={() => searchResults.fetchNextPage()}>重試載入更多</Button
          >
        {:else}
          <p role="status" class="text-sm text-subtle">
            {searchResults.isFetching ? "載入中…" : "往下捲動載入更多"}
          </p>
        {/if}
      </div>
    {/if}
    {#if !searching && categorySheet.key && categorySheet.isMobileViewport}
      <CategoryDetailSheet
        flow={categorySheet.key.flow}
        category={categorySheet.key.category}
        slice={categorySheet.slice}
        {selectedMonth}
        monthLabel={selectedMonthLabel}
        monthKeys={cashFlowMonths}
        items={reportItems}
        rates={rateValues}
        {sourceLabel}
        onClose={categorySheet.close}
        onFilter={() => {
          if (activityView === "analysis") source = "all";
          activityView = "list";
          categorySheet.applyFilter();
        }}
        onOpenDetail={openDetail}
      />
    {/if}
    {#if detailItem}
      {@const transaction = transactionForItem(detailItem)}
      {@const invoice = invoiceForItem(detailItem)}
      <div
        class="fixed inset-0 z-[60] overflow-hidden md:flex md:justify-end"
        use:animateDetailEnter
      >
        <div
          aria-hidden="true"
          data-detail-backdrop
          class="pointer-events-none absolute inset-0 bg-inverse/15 md:bg-inverse/40"
        ></div>
        <button
          aria-label="關閉活動明細"
          class="absolute inset-0 hidden md:block"
          onclick={closeDetail}
        ></button>
        <div
          aria-labelledby="activity-detail-title"
          aria-modal="true"
          data-detail-panel
          class="relative flex h-full w-full flex-col overflow-hidden bg-card shadow-[-12px_0_32px_rgba(31,41,51,0.16)] md:max-w-[32rem] md:shadow-2xl"
          role="dialog"
        >
          <header
            class="flex shrink-0 items-center justify-between border-b border-ink/10 px-3 pb-1 pt-[calc(env(safe-area-inset-top)+0.25rem)] md:px-6 md:py-3"
          >
            <div class="flex min-w-0 items-center gap-2">
              <button
                aria-label="返回活動列表"
                class="flex size-11 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-paper"
                onclick={backFromDetail}
                ><ArrowLeft class="size-5 md:hidden" /><X
                  class="hidden size-5 md:block"
                /></button
              >
              <h2
                class="truncate text-lg font-semibold"
                id="activity-detail-title"
              >
                活動明細
              </h2>
            </div>
            <span
              class="max-w-[45%] truncate text-caption font-medium text-subtle"
              >{sourceLabel(detailItem)}</span
            >
          </header>

          <div
            class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:px-7 md:py-6"
          >
            <TransactionSummary
              onCategory={transaction && !detailItem.split
                ? () => detailItem && openCategory(detailItem)
                : undefined}
              item={detailItem}
              rates={rateValues}
              exchangeRates={rates.data}
            >
              {#if detailItem.excludedFromCalculation}<Badge variant="secondary"
                  >不計入日常收支</Badge
                >{/if}
              {#if transaction && invoice && itemMappingDifference(detailItem) > 0}<Badge
                  variant="secondary"
                  class="bg-amber-50 text-amber-800"
                  >差額 {formatCurrency(
                    itemMappingDifference(detailItem),
                  )}</Badge
                >{/if}
            </TransactionSummary>
            {#if detailItem.transactionId}
              {@const transactionId = detailItem.transactionId}
              {#if canSplit(detailItem)}
                {#key detailItem.id}
                  <ExpenseSplit
                    item={detailItem}
                    categories={allCategories}
                    save={async (amount, parts) => {
                      await api.put(
                        `/api/bank/transactions/${encodeURIComponent(transactionId)}/split`,
                        {
                          amount,
                          previous:
                            transaction?.splitJson ??
                            (detailItem?.split
                              ? JSON.stringify(detailItem.split.parts)
                              : null),
                          parts,
                        },
                      );
                      closeDetail();
                      await qc.invalidateQueries({ queryKey: queryKeys.bank });
                    }}
                  />
                {/key}
              {/if}
              {#key JSON.stringify([activityKey(detailItem), detailItem.note])}
                {#if detailItem.investmentFlow && investmentDate(detailItem) >= INVESTMENT_START}
                  {#if detailItem.investmentFlow === "hold" || detailItem.investmentFlow === "release"}
                    <p class="py-3 text-caption text-subtle">
                      申購預扣與退還只列明細，不計入淨投入。
                    </p>
                  {:else}
                    <InvestmentSettings
                      note={detailItem.note}
                      asset={detailItem.investmentAsset ?? "其他"}
                      sale={detailItem.investmentFlow === "sale"}
                      busy={noteMutation.isPending}
                      onSave={(note) =>
                        noteMutation.mutateAsync({ transactionId, note })}
                    />
                  {/if}
                {/if}
                {#if detailItem.investmentFlow === "sale" && investmentDate(detailItem) >= INVESTMENT_START && investmentSettings(detailItem.note).included}
                  <ProfitEditor
                    note={detailItem.note}
                    busy={noteMutation.isPending}
                    onSave={(note) =>
                      noteMutation.mutateAsync({ transactionId, note })}
                  />
                {/if}
                <TagEditor
                  inheritedTags={detailItem.inheritedTags}
                  note={detailItem.note}
                  suggestions={tagNames}
                  busy={noteMutation.isPending}
                  onSave={(note) =>
                    noteMutation.mutateAsync({ transactionId, note })}
                />
                {@const originalNote = detailItem.note ?? ""}
                <ActivityNoteEditor
                  note={visibleNote(originalNote)}
                  title={detailItem.title}
                  submitting={noteMutation.isPending &&
                    noteMutation.variables?.transactionId === transactionId}
                  failed={noteMutation.isError &&
                    noteMutation.variables?.transactionId === transactionId}
                  onSave={(note) =>
                    noteMutation.mutateAsync({
                      transactionId,
                      note: withVisibleNote(originalNote, note),
                    })}
                />{/key}
            {/if}

            <section class="border-b border-ink/10 py-5">
              <h3 class="text-base font-semibold">來源名稱</h3>
              <div class="mt-3 grid gap-3">
                {#if transaction}<div class="rounded-xl bg-steel/10 p-4">
                    <p class="text-caption font-semibold text-steel">
                      銀行／信用卡原始名稱
                    </p>
                    <p class="mt-1 break-words font-semibold">
                      {mappingMerchant(transaction)}
                    </p>
                    {#if transaction.description && transaction.description !== mappingMerchant(transaction)}<p
                        class="mt-1 break-words text-caption text-subtle"
                      >
                        {transaction.description}
                      </p>{/if}
                    <p class="mt-1 text-caption text-subtle">
                      {mappingAccount(transaction)} · 實付 {formatCurrency(
                        Math.abs(transaction.amount),
                        transaction.currency,
                      )}
                    </p>
                  </div>{/if}
                {#if detailItem.trade}{@const trade = detailItem.trade}
                  <div class="rounded-xl bg-moss/10 p-4">
                    <p class="text-caption font-semibold text-moss">證券成交</p>
                    <p class="mt-1 break-words font-semibold">
                      {trade.name}{trade.symbol && trade.symbol !== trade.name
                        ? `（${trade.symbol}）`
                        : ""}
                    </p>
                    <p class="mt-1 text-caption text-subtle">
                      {[
                        trade.side,
                        trade.quantity != null
                          ? `${formatPreciseNumber(trade.quantity)} 股`
                          : undefined,
                        trade.price != null
                          ? `成交價 ${formatPreciseNumber(trade.price)}`
                          : undefined,
                        `成交日 ${trade.date}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p class="mt-1 text-caption text-subtle">
                      這筆扣款是此成交的交割款，已合併為一筆活動。
                    </p>
                  </div>{/if}
                {#if invoice}<div class="rounded-xl bg-coral/10 p-4">
                    <p class="text-caption font-semibold text-coral">
                      發票商家名稱
                    </p>
                    <p class="mt-1 break-words font-semibold">
                      {invoice.sellerName ?? "電子發票"}
                    </p>
                    <p class="mt-1 text-caption text-subtle">
                      發票 {invoice.invoiceNumber ?? "無發票號碼"} · 總額
                      {formatCurrency(invoice.amount)}
                    </p>
                  </div>{/if}
                {#if !transaction && invoice}<div
                    class="rounded-xl bg-amber-50 p-4 text-amber-900"
                  >
                    <p class="font-semibold">尚未找到銀行／信用卡交易</p>
                    <p class="mt-1 text-caption text-subtle">
                      仍會列入當月支出；你可以在下方手動配對。
                    </p>
                  </div>{/if}
                {#if !transaction && !invoice}<div
                    class="rounded-xl bg-paper p-4"
                  >
                    <p class="text-caption font-semibold text-subtle">
                      來源說明
                    </p>
                    <p class="mt-1 break-words font-semibold">
                      {detailItem.subtitle || detailItem.title}
                    </p>
                  </div>{/if}
              </div>
            </section>

            {#if invoice}<section class="border-b border-ink/10 py-5">
                <h3 class="text-base font-semibold">發票細項</h3>
                {#if detailInvoice.isPending}<FinanceSkeleton
                    layout="invoice"
                    label="載入發票細項中"
                  />{:else if detailInvoice.isError}<p
                    class="mt-3 rounded-xl bg-coral/10 p-4 text-sm text-coral"
                  >
                    無法載入發票細項，請稍後再試。
                  </p>{:else if !detailInvoice.data || detailInvoice.data.items.length === 0}<p
                    class="mt-3 rounded-xl bg-paper p-4 text-sm text-subtle"
                  >
                    此發票沒有品項明細。
                  </p>{:else}<div class="mt-2 divide-y divide-ink/10">
                    {#each detailInvoice.data.items as line (line.id)}<div
                        class="flex items-start justify-between gap-4 py-3"
                      >
                        <div class="min-w-0">
                          <p class="break-words font-medium">
                            {line.description}
                          </p>
                          <p class="mt-1 text-caption text-subtle">
                            {line.quantity != null
                              ? `${formatPreciseNumber(line.quantity)} 件`
                              : "數量未提供"}{line.unitPrice != null
                              ? ` × ${formatCurrency(line.unitPrice)}`
                              : ""}
                          </p>
                        </div>
                        <p class="shrink-0 font-semibold tabular-nums">
                          {formatCurrency(line.amount)}
                        </p>
                      </div>{/each}
                  </div>{/if}
              </section>{/if}

            <section class="py-5">
              <h3 class="text-base font-semibold">活動設定</h3>
              <div class="mt-2 divide-y divide-ink/10">
                <div class="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p class="font-semibold">分類</p>
                    {#if detailItem.classificationSource === "ai"}<p
                        class="mt-1 text-caption text-subtle"
                      >
                        由 AI 自動分類，可直接修改
                      </p>{/if}
                    {#if !detailItem.transactionId}<p
                        class="mt-1 text-caption text-subtle"
                      >
                        {invoice
                          ? "配對銀行／信用卡交易後即可調整"
                          : "此來源目前不支援調整"}
                      </p>{/if}
                  </div>
                  {#if transaction && !detailItem.split}<button
                      type="button"
                      aria-label={`更新 ${detailItem.title} 分類`}
                      class="flex min-h-11 max-w-[60%] items-center gap-2 rounded-xl bg-steel/5 px-3 font-medium text-steel"
                      onclick={() => openCategory(detailItem)}
                    >
                      <span class="truncate">{detailItem.category}</span><span
                        aria-hidden="true">›</span
                      >
                    </button>{:else}<CategoryBadge
                      label={detailItem.category}
                      categoryId={detailItem.categoryId}
                      ai={detailItem.classificationSource === "ai"}
                    />{/if}
                </div>

                {#if detailItem.transactionId || detailItem.source === "invoice"}<label
                    class="flex cursor-pointer items-center justify-between gap-4 py-4"
                  >
                    <span>
                      <span class="block font-semibold"
                        >{detailItem.split
                          ? "整筆排除日常收支"
                          : "排除日常收支"}</span
                      >
                      <span class="mt-1 block text-caption text-subtle"
                        >{detailItem.source === "invoice"
                          ? "現金消費已在提款時計入，可排除以免重複"
                          : detailItem.stalePending
                            ? `授權超過 ${STALE_CARD_AUTHORIZATION_MAX_DAYS} 天仍未入帳，可能已以不同金額入帳（如加油預授權、分期）或取消，已自動不計入收支`
                            : "保留活動，但不計入收支"}</span
                      >
                    </span>
                    <Checkbox
                      aria-label={`${detailItem.excludedFromCalculation ? "恢復" : "排除"} ${detailItem.title} 的統計計算`}
                      checked={detailItem.excludedFromCalculation}
                      disabled={(calculationMutation.isPending &&
                        calculationMutation.variables?.transactionId ===
                          detailItem.transactionId) ||
                        calculationUpdateMutation.isPending ||
                        (invoiceCalculationMutation.isPending &&
                          invoiceCalculationMutation.variables?.invoiceId ===
                            detailItem.invoiceId)}
                      onchange={(event: Event) =>
                        handleCalculationChange(detailItem, event)}
                    />
                  </label>{/if}

                {#if !detailItem.split && detailItem.transactionId && detailItem.excludedFromCalculation && !detailItem.stalePending && detailItem.classificationSource !== "user_rule" && detailItem.classificationSource !== "system_rule" && detailItem.classificationSource !== "auto_transfer" && detailItem.classificationSource !== "auto_offset"}<div
                    class="flex items-center justify-between gap-4 py-4"
                  >
                    <div class="min-w-0">
                      <p class="font-semibold">自動排除相同摘要</p>
                      <p class="mt-1 text-caption text-subtle">
                        為「{detailItem.classificationPattern ??
                          detailItem.title}」建立規則，之後符合的活動自動不計入
                      </p>
                    </div>
                    <Button
                      class="h-11 shrink-0 whitespace-nowrap"
                      variant="outline"
                      onclick={() => openExclusionRule(detailItem)}
                      >建立規則</Button
                    >
                  </div>{/if}

                {#if invoice}<div
                    class="flex items-center justify-between gap-4 py-4"
                  >
                    <div class="min-w-0">
                      <p class="font-semibold">發票配對</p>
                      <p
                        class={`mt-1 text-caption ${transaction ? "text-moss" : "text-coral"}`}
                      >
                        {transaction ? "已配對，可變更或解除" : "尚未配對"}
                      </p>
                    </div>
                    <Button
                      class="h-11 shrink-0 whitespace-nowrap"
                      variant={transaction ? "outline" : "default"}
                      onclick={() => openMapping(detailItem)}
                      >{transaction ? "管理配對" : "配對交易"}</Button
                    >
                  </div>{/if}

                {#if !detailItem.split && transaction && canUseRecurringSource(transaction) && activityDateKey(detailItem)}
                  {#key transaction.id}
                    {#await import("./components/RecurringExpenses.svelte") then module}
                      <module.default
                        {api}
                        source={{
                          transaction,
                          name: detailItem.title,
                          date: activityDateKey(detailItem),
                        }}
                      />
                    {/await}
                  {/key}
                {/if}

                {#if !detailItem.split && detailItem.manual && detailItem.transactionId}{@const manualId =
                    detailItem.transactionId}{@const confirming =
                    manualDeleteConfirmKey === activityKey(detailItem)}
                  <div class="flex items-center justify-between gap-4 py-4">
                    <div class="min-w-0">
                      <p class="font-semibold">手動記錄</p>
                      <p
                        aria-live="polite"
                        class={`mt-1 text-caption ${manualDeleteMutation.isError ? "text-coral" : "text-subtle"}`}
                      >
                        {manualDeleteMutation.isError
                          ? "刪除失敗，請稍後再試"
                          : confirming
                            ? "刪除後無法復原，現金餘額會一併調整"
                            : "由 AI 助理記錄，可在此刪除"}
                      </p>
                    </div>
                    <Button
                      class="h-11 shrink-0 whitespace-nowrap"
                      variant={confirming ? "destructive" : "outline"}
                      disabled={manualDeleteMutation.isPending}
                      onclick={() => {
                        if (confirming) manualDeleteMutation.mutate(manualId);
                        else manualDeleteConfirmKey = activityKey(detailItem);
                      }}>{confirming ? "確認刪除" : "刪除"}</Button
                    >
                  </div>{/if}
              </div>
            </section>
          </div>
        </div>
      </div>
    {/if}
    {#if pending && detailItem && transactionForItem(pending.item)}
      <CategoryUpdateDialog
        update={pending}
        {categories}
        transactions={activityBankTransactions}
        submitting={categoryMutation.isPending}
        failed={categoryMutation.isError}
        onCancel={() => (pending = null)}
        onSubmit={(input) => categoryMutation.mutate(input)}
      />
    {/if}
    {#if pendingCalculation}
      <CalculationUpdateDialog
        bind:update={pendingCalculation}
        categoryOptions={categoryChoices(
          allCategories,
          pendingCalculation.item.categoryId,
        )}
        matchCount={countMatches(pendingCalculation)}
        submitting={calculationUpdateMutation.isPending}
        failed={calculationUpdateMutation.isError}
        onCancel={() => (pendingCalculation = null)}
        onSubmit={(input) => calculationUpdateMutation.mutate(input)}
      />
    {/if}
    {#if mappingDialog}<div
        aria-modal="true"
        class="fixed inset-0 z-[75] flex items-end bg-inverse/45 md:items-center md:justify-center md:p-6"
        role="dialog"
      >
        <div
          class="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-card p-5 shadow-2xl md:max-w-xl md:rounded-2xl md:p-6"
        >
          <div
            class="mx-auto mb-4 h-1.5 w-14 rounded-full bg-ink/20 md:hidden"
          ></div>
          <div class="flex items-start justify-between gap-4">
            <div class="min-w-0">
              <h2 class="text-xl font-semibold">
                {mappingDialog.step === "actions"
                  ? "管理配對"
                  : mappingDialog.step === "confirm"
                    ? "確認合併這兩筆？"
                    : "選擇候選交易"}
              </h2>
              {#if mappingDialog.step === "candidates"}<p
                  class="mt-1 truncate text-sm text-subtle"
                >
                  發票：{mappingDialog.invoice.sellerName ?? "電子發票"} ·
                  {formatCurrency(mappingDialog.invoice.amount)}
                </p>{:else if mappingDialog.step === "confirm"}<p
                  class="mt-1 text-sm text-subtle"
                >
                  合併後活動只顯示一筆，支出採銀行／信用卡實付金額。
                </p>{/if}
            </div>
            <button
              aria-label="關閉配對視窗"
              class="flex size-11 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-paper"
              onclick={() => (mappingDialog = null)}
              ><X class="size-5" /></button
            >
          </div>

          {#if mappingDialog.step === "actions"}
            {@const transaction = selectedMappingTransaction()}
            {#if transaction}<div
                class="mt-5 rounded-xl border border-steel/30 bg-steel/5 p-4"
              >
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0">
                    <p class="truncate font-semibold">
                      {mappingDialog.invoice.sellerName ?? "電子發票"}
                    </p>
                    <p class="mt-1 truncate text-caption text-subtle">
                      信用卡＋發票 · {mappingDialog.invoice.invoiceNumber ??
                        "無發票號碼"}
                    </p>
                  </div>
                  <p class="shrink-0 font-semibold text-coral">
                    {formatCurrency(-Math.abs(transaction.amount))}
                  </p>
                </div>
                {#if mappingDifference(mappingDialog.invoice, transaction) > 0}<Badge
                    variant="secondary"
                    class="mt-3 bg-amber-50 text-amber-800"
                    >差額 {formatCurrency(
                      mappingDifference(mappingDialog.invoice, transaction),
                    )}</Badge
                  >{/if}
              </div>{/if}
            <div class="mt-5 grid gap-3">
              <Button
                class="h-12 justify-start gap-3"
                variant="outline"
                onclick={() => (mappingDialog!.step = "candidates")}
                ><Link2 class="size-4 text-steel" />變更配對</Button
              >
              <Button
                class="h-12 justify-start gap-3 text-coral"
                disabled={separationMutation.isPending}
                variant="outline"
                onclick={() =>
                  separationMutation.mutate(mappingDialog!.invoice.id)}
                ><Unlink2 class="size-4" />{separationMutation.isPending
                  ? "解除中…"
                  : "解除並保持分開"}</Button
              >
            </div>
          {:else if mappingDialog.step === "candidates"}
            <div class="mt-5 grid max-h-[52vh] gap-3 overflow-y-auto pr-1">
              {#if mappingCandidates.length === 0}<div
                  class="rounded-xl border border-dashed border-ink/15 bg-paper p-6 text-center"
                >
                  <p class="font-semibold">沒有可配對的支出</p>
                  <p class="mt-1 text-caption text-subtle">
                    只列出發票日當天，或發票日前 {MANUAL_INVOICE_MATCH_MAX_EARLY_DAYS}
                    天到後 {MANUAL_INVOICE_MATCH_MAX_DAYS} 天內金額相同、尚未配對的
                    TWD 銀行或信用卡支出。
                  </p>
                </div>{:else}{#each mappingCandidates as transaction (transaction.id)}{@const difference =
                    mappingDifference(
                      mappingDialog.invoice,
                      transaction,
                    )}{@const dayGap = invoiceTransactionDayGap(
                    transaction,
                    mappingDialog.invoice,
                  )}<button
                    aria-pressed={mappingDialog.transactionId ===
                      transaction.id}
                    class={`min-h-24 rounded-xl border p-4 text-left transition ${mappingDialog.transactionId === transaction.id ? "border-steel bg-steel/10 ring-2 ring-steel/15" : "border-ink/10 hover:border-steel/40 hover:bg-paper"}`}
                    onclick={() => chooseMappingTransaction(transaction.id)}
                  >
                    <span class="flex items-start justify-between gap-3">
                      <span class="min-w-0">
                        <span class="block truncate font-semibold"
                          >{mappingMerchant(transaction)}</span
                        >
                        <span
                          class="mt-1 block truncate text-caption text-subtle"
                          >{mappingAccount(transaction)} · {formatDate(
                            transaction.authorizedAt ??
                              transaction.postedDate ??
                              "",
                          )}</span
                        >
                      </span>
                      <span class="shrink-0 font-semibold text-coral"
                        >{formatCurrency(-Math.abs(transaction.amount))}</span
                      >
                    </span>
                    <span class="mt-3 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" class="bg-moss/10 text-moss"
                        >{dayGap
                          ? `${dayGap > 0 ? "晚" : "早"} ${Math.abs(dayGap)} 天`
                          : "同一天"}</Badge
                      >
                      {#if difference > 0}<Badge
                          variant="secondary"
                          class="bg-amber-50 text-amber-800"
                          >差額 {formatCurrency(difference)}</Badge
                        >{/if}
                    </span>
                  </button>{/each}{/if}
            </div>
            <p class="mt-4 text-caption text-subtle">
              依日期與金額接近排序；商家名稱可能因支付工具而不同，最後由你決定。
            </p>
            <div class="mt-5 grid grid-cols-[7rem_1fr] gap-3">
              <Button
                class="h-12"
                variant="secondary"
                onclick={() => (mappingDialog = null)}>取消</Button
              ><Button
                class="h-12"
                disabled={!mappingDialog.transactionId}
                onclick={() => (mappingDialog!.step = "confirm")}>下一步</Button
              >
            </div>
          {:else}
            {@const transaction = selectedMappingTransaction()}
            {#if transaction}{@const difference = mappingDifference(
                mappingDialog.invoice,
                transaction,
              )}
              {@const summary = invoiceRuleSummary(
                mappingDialog.invoice,
                transaction,
              )}
              {@const prefix = mappingDialog.summaryPrefix?.trim()}
              <div class="mt-5 grid gap-3">
                <div class="rounded-xl bg-coral/10 p-4">
                  <p class="text-caption font-semibold text-coral">發票</p>
                  <div class="mt-2 flex items-center justify-between gap-4">
                    <p class="truncate font-semibold">
                      {mappingDialog.invoice.sellerName ?? "電子發票"}
                    </p>
                    <p class="shrink-0 font-semibold">
                      {formatCurrency(mappingDialog.invoice.amount)}
                    </p>
                  </div>
                </div>
                <ArrowDown class="mx-auto size-5 text-steel" />
                <div class="rounded-xl bg-steel/10 p-4">
                  <p class="text-caption font-semibold text-steel">
                    銀行／信用卡
                  </p>
                  <div class="mt-2 flex items-center justify-between gap-4">
                    <p class="truncate font-semibold">
                      {mappingMerchant(transaction)}
                    </p>
                    <p class="shrink-0 font-semibold">
                      {formatCurrency(Math.abs(transaction.amount))}
                    </p>
                  </div>
                </div>
                {#if difference > 0}<div
                    class="rounded-xl bg-amber-50 p-4 text-amber-900"
                  >
                    <p class="font-semibold">
                      差額 {formatCurrency(difference)}
                    </p>
                    <p class="mt-1 text-caption text-subtle">
                      {mappingDialog.invoice.amount >
                      Math.abs(transaction.amount)
                        ? "可能來自 LINE Pay 點數或其他折抵"
                        : "發票可能只含部分金額，其餘另有發票或未開立"}
                    </p>
                  </div>{/if}
                <p class="text-caption text-subtle">
                  當月支出將計入 {formatCurrency(
                    Math.abs(transaction.amount),
                  )}，發票資料保留在合併紀錄中。
                </p>
                {#if summary}
                  <div class="grid gap-2 rounded-xl border border-ink/10 p-4">
                    <label
                      class="flex items-center gap-2 text-sm font-semibold"
                    >
                      <Checkbox
                        checked={prefix !== undefined}
                        onchange={(event: Event) => {
                          mappingDialog!.summaryPrefix = (
                            event.currentTarget as HTMLInputElement
                          ).checked
                            ? (
                                (summary.match(/^.+?－/u) ??
                                  summary.match(/^.+?-/u))?.[0] ?? summary
                              ).slice(0, 200)
                            : undefined;
                        }}
                      />
                      以後自動配對相同賣方與刷卡摘要
                    </label>
                    {#if prefix !== undefined}
                      <p class="text-caption text-subtle">
                        發票賣方須為「{mappingDialog.invoice
                          .sellerName}」。同日刷卡實付較多且雙方都只有一個候選時才會配對，也適用於既有紀錄。
                      </p>
                      <label class="grid gap-1 text-sm"
                        >刷卡摘要開頭
                        <Input
                          bind:value={mappingDialog.summaryPrefix}
                          maxlength={200}
                        />
                      </label>
                      <p class="break-words text-caption text-subtle">
                        本次摘要為「{summary}」，可移除每筆會變動的店名或訂單編號。
                      </p>
                      {#if !prefix || !summary.startsWith(prefix)}
                        <p class="text-caption text-coral">
                          請輸入本次刷卡摘要的開頭文字。
                        </p>
                      {/if}
                    {/if}
                  </div>
                {/if}
              </div>
              <div class="mt-5 grid grid-cols-[7rem_1fr] gap-3">
                <Button
                  class="h-12"
                  variant="secondary"
                  onclick={() => (mappingDialog!.step = "candidates")}
                  >返回</Button
                ><Button
                  class="h-12"
                  disabled={mappingMutation.isPending ||
                    (prefix !== undefined &&
                      (!prefix || !summary.startsWith(prefix)))}
                  onclick={() =>
                    mappingMutation.mutate({
                      invoiceId: mappingDialog!.invoice.id,
                      transactionId: transaction.id,
                      summaryPrefix: prefix,
                    })}
                  >{mappingMutation.isPending ? "配對中…" : "確認配對"}</Button
                >
              </div>
            {:else}<p class="mt-5 text-sm text-coral">
                找不到選取的交易，請返回重新選擇。
              </p>{/if}
          {/if}

          {#if mappingMutation.isError || separationMutation.isError}<p
              class="mt-4 text-sm font-medium text-coral"
            >
              無法更新配對，資料可能已變更，請重新整理後再試。
            </p>{/if}
        </div>
      </div>{/if}
    {#if activityNotice}<div
        aria-live="polite"
        class="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+4rem)] z-[85] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-inverse px-4 py-3 text-sm font-semibold text-white shadow-xl"
      >
        <Check class="size-5 shrink-0 text-lime-300" />{activityNotice}
      </div>{/if}
  {/if}
</div>

<style>
  @media (width < 744px) {
    .ledger-heading {
      position: sticky;
      top: calc(
        env(safe-area-inset-top) + var(--mobile-header-height) + 1px +
          var(--controls-height)
      );
      z-index: 2;
      background: color-mix(in srgb, var(--color-ink) 5%, var(--color-card));
      font-variant-numeric: tabular-nums;
    }
    /* 最後一列要能捲過手動記帳按鈕。 */
    .ledger-panel.with-entry:not([hidden]) {
      margin-bottom: 3rem;
    }
  }

  @media (width < 744px) and (prefers-reduced-motion: no-preference) {
    .ledger-panel:not([hidden]),
    .category-panel {
      animation: panel-enter 160ms ease-out;
    }
    @keyframes panel-enter {
      from {
        opacity: 0.65;
        transform: translateY(4px);
      }
    }
  }

  .analysis-tabs::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 3px auto 3px 3px;
    width: calc((100% - 6px) / 3);
    border-radius: 8px;
    background: var(--color-card);
    box-shadow: 0 1px 3px #0002;
    transform: translateX(calc(var(--tab) * 100%));
  }
  @media (prefers-reduced-motion: no-preference) {
    .analysis-tabs::before {
      transition: transform 220ms cubic-bezier(0.22, 0.8, 0.22, 1);
    }
  }
</style>
