import { cn } from "@/lib/utils";

/** Title row used at the top of every dashboard page. `eyebrow` = breadcrumb / back link. */
export function PageHeader({ title, description, actions, eyebrow, className }) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0 space-y-1">
        {eyebrow}
        <h1 className="text-xl font-semibold tracking-tight text-balance break-words">{title}</h1>
        {description && <div className="text-muted-foreground text-sm">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
