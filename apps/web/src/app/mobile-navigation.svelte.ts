import {
  House,
  Landmark,
  ChartNoAxesCombined,
  ReceiptText,
  UserRound,
} from "@lucide/svelte";
import { MediaQuery } from "svelte/reactivity";
export const mobileDestinations = [
  { view: "overview", label: "首頁", icon: House },
  { view: "assets", label: "帳戶", icon: Landmark },
  { view: "analysis", label: "分析", icon: ChartNoAxesCombined },
  { view: "activity", label: "明細", icon: ReceiptText },
  { view: "more", label: "我的", icon: UserRound },
] as const;

export function createPageMotion() {
  const reduceMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
  let previousPage: string | undefined;
  let previousTab = 0;
  let previousDepth = 0;
  // 只動畫已掛載的內容，保留同一活動頁的月份、篩選與歷程。
  return {
    reset() {
      previousPage = undefined;
    },
    enter(
      node: HTMLElement,
      {
        destination,
        view,
        target,
        settings,
        mobile,
        swiping,
      }: {
        destination: (typeof mobileDestinations)[number]["view"];
        view: string;
        target: string | null;
        settings: boolean;
        mobile: boolean;
        swiping: boolean;
      },
    ) {
      const tab = mobileDestinations.findIndex(
        (item) => item.view === destination,
      );
      const depth = target ? 2 : settings ? 1 : 0;
      const page = [view, target, tab].join("/");
      const changed = previousPage !== undefined && page !== previousPage;
      const direction = Math.sign(tab - previousTab || depth - previousDepth);
      previousPage = page;
      previousTab = tab;
      previousDepth = depth;
      if (
        (!mobile && !direction) ||
        reduceMotion.current ||
        swiping ||
        !changed
      )
        return;
      const animation = node.animate(
        [
          {
            opacity: 0.82,
            transform: `translateX(${direction * (mobile ? 8 : 4)}px)`,
          },
          { opacity: 1, transform: "none" },
        ],
        { duration: 205, easing: "cubic-bezier(.2,.72,.22,1)" },
      );
      return () => animation.cancel();
    },
  };
}
