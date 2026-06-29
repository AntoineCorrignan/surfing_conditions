import type { ConditionLabel } from "@/types/domain";
import { cn } from "@/lib/utils";

const labelMap: Record<ConditionLabel, string> = {
  good: "Bon",
  average: "Moyen",
  bad: "Mauvais",
  unknown: "Indispo"
};

const colorMap: Record<ConditionLabel, string> = {
  good: "bg-emerald-500",
  average: "bg-amber-500",
  bad: "bg-rose-500",
  unknown: "bg-slate-400"
};

export function markerColor(label: ConditionLabel) {
  return colorMap[label];
}

export function ConditionBadge({ label }: { label: ConditionLabel }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold text-white", colorMap[label])}>
      {labelMap[label]}
    </span>
  );
}
