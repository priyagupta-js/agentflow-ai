"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { CategoryBadge, PriorityBadge, TicketStatusBadge } from "@/components/shared/badges";
import { RelativeTime } from "@/components/shared/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { initials } from "@/lib/format";

/**
 * Ticket list. Each row opens the ticket; the subject is a real link so
 * keyboard users and "open in new tab" still work.
 */
export function TicketTable({ tickets, loading, skeletonRows, compact }) {
  const router = useRouter();

  return (
    <div className="overflow-x-auto">
      <Table className="table-fixed sm:table-auto">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[70%] pl-4 sm:w-[44%]">Ticket</TableHead>
            <TableHead>Status</TableHead>
            {!compact && <TableHead className="hidden lg:table-cell">Category</TableHead>}
            <TableHead className="hidden sm:table-cell">Priority</TableHead>
            <TableHead className="hidden pr-4 text-right sm:table-cell">Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  <TableCell className="pl-4">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="mt-1.5 h-3 w-1/3" />
                  </TableCell>
                  <TableCell colSpan={compact ? 3 : 4}>
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : tickets.map((t) => (
                <TableRow
                  key={t.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/dashboard/tickets/${t.id}`)}
                >
                  <TableCell className="max-w-0 py-2.5 pl-4">
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-[10px] font-semibold ring-1 ring-white/10">
                        {initials(t.customer_name)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/tickets/${t.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate font-medium hover:underline"
                        >
                          {t.subject}
                        </Link>
                        <div className="text-muted-foreground truncate text-xs">
                          {t.customer_name}
                          <span className="hidden sm:inline"> · {t.customer_email}</span>
                          <span className="sm:hidden">
                            {" · "}
                            <RelativeTime value={t.created_at} />
                          </span>
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="pr-4 sm:pr-2">
                    <TicketStatusBadge status={t.status} />
                  </TableCell>
                  {!compact && (
                    <TableCell className="hidden lg:table-cell">
                      <CategoryBadge value={t.category} />
                    </TableCell>
                  )}
                  <TableCell className="hidden sm:table-cell">
                    <PriorityBadge value={t.priority} />
                  </TableCell>
                  <TableCell className="hidden pr-4 text-right text-xs sm:table-cell">
                    <RelativeTime value={t.created_at} />
                  </TableCell>
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  );
}
