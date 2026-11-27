import type { LucideIcon } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { type Tone, toneClasses } from "@/lib/labels";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  hint?: React.ReactNode;
  tone?: Tone;
  loading?: boolean;
}

export function StatCard({ label, value, icon: Icon, hint, tone = "neutral", loading }: StatCardProps) {
  return (
    <div className="bg-card rounded-xl p-4 ring-1 ring-white/[0.06]">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs font-medium">{label}</span>
        <span className={cn("flex size-7 items-center justify-center rounded-md ring-1 ring-inset", toneClasses[tone].badge)}>
          <Icon className="size-3.5" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-20" />
      ) : (
        <div className="tabular mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      )}
      {hint && <div className="text-muted-foreground mt-1 text-xs">{hint}</div>}
    </div>
  );
}
