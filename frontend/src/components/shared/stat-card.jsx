import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import { toneClasses } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** KPI card. With `href`, the whole card links to the filtered list. */
export function StatCard({ label, value, icon: Icon, tone = "neutral", hint, loading, href }) {
  const content = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs font-medium">{label}</span>
        <span className={cn("flex size-7 items-center justify-center rounded-md ring-1 ring-inset", toneClasses[tone].badge)}>
          <Icon className="size-3.5" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-12" />
      ) : (
        <div className="tabular mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      )}
      {hint && <div className="text-muted-foreground mt-1 truncate text-xs">{hint}</div>}
    </>
  );

  const className = "bg-card block rounded-xl p-4 ring-1 ring-white/[0.06] transition-colors";
  return href ? (
    <Link href={href} className={cn(className, "hover:ring-white/15")}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
