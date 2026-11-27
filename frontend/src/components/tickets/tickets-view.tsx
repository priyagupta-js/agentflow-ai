"use client";

import { FilterX, Inbox, Plus, Search, SearchX, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PriorityBadge, TicketStatusBadge } from "@/components/shared/badges";
import { FilterSelect } from "@/components/shared/filter-select";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { type TicketFilters, useTickets } from "@/lib/api/hooks";
import type { Priority, TicketCategory, TicketStatus } from "@/lib/api/types";
import { config } from "@/lib/config";
import {
  categories,
  categoryLabel,
  channelLabel,
  priorities,
  priorityMeta,
  ticketStatuses,
  ticketStatusMeta,
} from "@/lib/labels";
import { limits } from "@/lib/limits";

function useUrlFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const filters: TicketFilters = {
    status: (params.get("status") as TicketStatus) || undefined,
    priority: (params.get("priority") as Priority) || undefined,
    category: (params.get("category") as TicketCategory) || undefined,
    q: params.get("q") || undefined,
    limit: config.defaultPageSize,
    offset: Number(params.get("offset") ?? 0) || 0,
  };

  function update(patch: Partial<Record<keyof TicketFilters, string | number | undefined>>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === "" || value === 0) next.delete(key);
      else next.set(key, String(value));
    }
    // Any filter change returns to the first page.
    if (!("offset" in patch)) next.delete("offset");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return { filters, update };
}

export function TicketsView() {
  const router = useRouter();
  const { filters, update } = useUrlFilters();
  const [search, setSearch] = useState(filters.q ?? "");
  const debounced = useDebouncedValue(search, config.searchDebounceMs);

  useEffect(() => {
    if ((filters.q ?? "") !== debounced.trim()) update({ q: debounced.trim() || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync debounced input → URL only
  }, [debounced]);

  const tickets = useTickets(filters);
  const hasFilters = !!(filters.status || filters.priority || filters.category || filters.q);

  function clearFilters() {
    setSearch("");
    update({ status: undefined, priority: undefined, category: undefined, q: undefined });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tickets"
        description="Every customer request and where it is in the AI + human review workflow."
        actions={
          <Link href="/tickets/new" className={buttonVariants({ size: "sm" })}>
            <Plus data-icon="inline-start" />
            New ticket
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-7 w-full sm:w-72">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            maxLength={limits.searchQueryMax}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subject, message, customer…"
            aria-label="Search tickets"
          />
          {search && (
            <InputGroupAddon align="inline-end">
              <IconButton icon={X} label="Clear search" size="icon-xs" onClick={() => setSearch("")} />
            </InputGroupAddon>
          )}
        </InputGroup>
        <FilterSelect
          ariaLabel="Filter by status"
          allLabel="All statuses"
          value={filters.status}
          options={ticketStatuses.map((s) => ({ value: s, label: ticketStatusMeta[s].label }))}
          onChange={(status) => update({ status })}
          className="w-40"
        />
        <FilterSelect
          ariaLabel="Filter by priority"
          allLabel="All priorities"
          value={filters.priority}
          options={priorities.map((p) => ({ value: p, label: priorityMeta[p].label }))}
          onChange={(priority) => update({ priority })}
          className="w-36"
        />
        <FilterSelect
          ariaLabel="Filter by category"
          allLabel="All categories"
          value={filters.category}
          options={categories.map((c) => ({ value: c, label: categoryLabel[c] }))}
          onChange={(category) => update({ category })}
          className="w-36"
        />
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <FilterX data-icon="inline-start" />
            Clear
          </Button>
        )}
      </div>

      {tickets.isError ? (
        <ErrorState error={tickets.error} onRetry={() => tickets.refetch()} />
      ) : tickets.data && tickets.data.items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No tickets match these filters"
            description="Try a different search or clear the filters."
            action={
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Inbox}
            title="No tickets yet"
            description="Create one, or load demo data with the backend seed script."
            action={
              <Link href="/tickets/new" className={buttonVariants({ size: "sm" })}>
                <Plus data-icon="inline-start" />
                New ticket
              </Link>
            }
          />
        )
      ) : (
        <div className="bg-card overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[45%] min-w-44 pl-4">Ticket</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Priority</TableHead>
                <TableHead className="hidden lg:table-cell">Category</TableHead>
                <TableHead className="hidden md:table-cell">Channel</TableHead>
                <TableHead className="hidden pr-4 text-right sm:table-cell">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={tickets.isPlaceholderData ? "opacity-60 transition-opacity" : undefined}>
              {tickets.isPending
                ? Array.from({ length: 6 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6} className="px-4">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : tickets.data?.items.map((t) => (
                    <TableRow
                      key={t.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/tickets/${t.id}`)}
                    >
                      <TableCell className="max-w-0 py-2.5 pl-4">
                        <Link
                          href={`/tickets/${t.id}`}
                          className="block truncate font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {t.subject}
                        </Link>
                        <span className="text-muted-foreground block truncate text-xs">
                          {t.customer_name} · {t.customer_email}
                        </span>
                      </TableCell>
                      <TableCell>
                        <TicketStatusBadge status={t.status} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <PriorityBadge priority={t.priority} />
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden lg:table-cell">
                        {t.category ? categoryLabel[t.category] : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground hidden md:table-cell">
                        {channelLabel[t.channel]}
                      </TableCell>
                      <TableCell className="hidden pr-4 text-right text-xs sm:table-cell">
                        <RelativeTime value={t.created_at} />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}

      {tickets.data && (
        <PaginationBar
          noun="tickets"
          total={tickets.data.total}
          limit={tickets.data.limit}
          offset={tickets.data.offset}
          onOffsetChange={(offset) => update({ offset })}
        />
      )}
    </div>
  );
}
