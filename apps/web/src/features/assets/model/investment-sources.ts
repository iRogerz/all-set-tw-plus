import { connectorCatalog, type ConnectorId } from "@taiwan-fin-hub/shared";
import { groupInvestmentPositions } from "@/data/investments/holding-groups";
export type SourceGroup = ReturnType<typeof groupInvestmentPositions>[number];

// 已清倉的券商仍須提供交易紀錄入口，不在官方持倉計算中加入佔位資料。
export function withTradeSources(
  groups: SourceGroup[],
  sources: Iterable<ConnectorId> = [],
) {
  const missing = new Set(sources);
  for (const group of groups) missing.delete(group.key as ConnectorId);
  if (!missing.size) return groups;
  return [
    ...groups,
    ...Array.from(missing, (key): SourceGroup => ({
      key,
      label: connectorCatalog[key]?.title ?? key,
      holdings: [],
      totalTwd: 0,
      visibleCount: 0,
      hiddenCount: 0,
    })),
  ].sort((a, b) => b.totalTwd - a.totalTwd || a.label.localeCompare(b.label));
}
