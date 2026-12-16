"use client";

import { FilterX, Inbox, RotateCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";

import { TicketTable } from "@/components/dashboard/ticket-table";
import { FilterSelect } from "@/components/shared/filter-select";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { listTickets } from "@/lib/api";
import { config } from "@/lib/config";
import { category, priority, ticketStatus, toOptions } from "@/lib/labels";

const FILTERS = [
  { key: "status", allLabel: "All statuses", options: toOptions(ticketStatus) },
  { key: "category", allLabel: "All categories", options: toOptions(category) },
  { key: "priority", allLabel: "All priorities", options: toOptions(priority) },
];

/**
 * Filters and page live in the URL (?status=sent&offset=10), so a filtered view
 * survives refresh, works with Back, and can be shared as a link.
 */
function Tickets() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const query = {
    status: params.get("status") ?? undefined,
    category: params.get("category") ?? undefined,
    priority: params.get("priority") ?? undefined,
    offset: Number(params.get("offset") ?? 0),
    limit: config.pageSize,
  };
  const key = params.toString();
  const { data, error, loading, refetch } = useApi(() => listTickets(query), [key]);

  const update = useCallback(
    (changes) => {
      const next = new URLSearchParams(params);
      for (const [k, v] of Object.entries(changes)) {
        if (v === undefined || v === 0) next.delete(k);
        else next.set(k, v);
      }
      if (!("offset" in changes)) next.delete("offset"); // a new filter starts at page 1
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const filtered = FILTERS.some((f) => query[f.key]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets"
        description="Every customer request, newest first."
        actions={<IconButton icon={RotateCw} label="Refresh" variant="outline" onClick={refetch} />}
      />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
        {FILTERS.map((f) => (
          <FilterSelect
            key={f.key}
            ariaLabel={`Filter by ${f.key}`}
            allLabel={f.allLabel}
            options={f.options}
            value={query[f.key]}
            onChange={(value) => update({ [f.key]: value })}
            className="min-w-36"
          />
        ))}
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => update({ status: undefined, category: undefined, priority: undefined })}>
            <FilterX data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>

      {error && !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !loading && data.items.length === 0 ? (
        <EmptyState
          icon={filtered ? FilterX : Inbox}
          title={filtered ? "No tickets match these filters" : "No tickets yet"}
          description={filtered ? "Try a different status, category or priority." : "Submit one from the customer portal to see it here."}
        />
      ) : (
        <Card className="gap-0 py-0">
          <TicketTable tickets={data?.items ?? []} loading={loading} skeletonRows={config.pageSize} />
          {data && (
            <div className="border-t px-4 py-3">
              <Pagination
                total={data.total}
                limit={data.limit}
                offset={data.offset}
                noun="tickets"
                onOffsetChange={(offset) => update({ offset })}
              />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default function TicketsPage() {
  return (
    <Suspense>
      <Tickets />
    </Suspense>
  );
}
