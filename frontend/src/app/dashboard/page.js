"use client";

import { ArrowRight, CircleCheck, CircleX, Hourglass, Inbox, RotateCw } from "lucide-react";
import Link from "next/link";

import { TicketTable } from "@/components/dashboard/ticket-table";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { useReviewer } from "@/hooks/use-reviewer";
import { listTickets } from "@/lib/api";
import { config } from "@/lib/config";

const KPIS = [
  { status: "new", label: "New", icon: Inbox, tone: "info", hint: "Waiting for the pipeline" },
  { status: "pending_review", label: "Needs review", icon: Hourglass, tone: "warning", hint: "Draft ready to approve" },
  { status: "sent", label: "Sent", icon: CircleCheck, tone: "success", hint: "Replied to customer" },
  { status: "rejected", label: "Rejected", icon: CircleX, tone: "danger", hint: "Draft turned down" },
];

/** Counts per status: ask for 1 row and read `total` (cheap, no stats endpoint needed). */
async function loadOverview() {
  const [recent, ...counts] = await Promise.all([
    listTickets({ limit: config.recentTickets }),
    ...KPIS.map((k) => listTickets({ status: k.status, limit: 1 })),
  ]);
  return { recent, counts: Object.fromEntries(KPIS.map((k, i) => [k.status, counts[i].total])) };
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function OverviewPage() {
  const { name } = useReviewer();
  const { data, error, loading, refetch } = useApi(loadOverview, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title={name === config.defaultReviewerName ? greeting() : `${greeting()}, ${name.split(" ")[0]}`}
        description="Here's what's happening in the support queue."
        actions={<IconButton icon={RotateCw} label="Refresh" variant="outline" onClick={refetch} />}
      />

      {error && !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          <section aria-label="Ticket counts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {KPIS.map((k) => (
              <StatCard
                key={k.status}
                {...k}
                value={data?.counts[k.status]}
                loading={loading}
                href={`/dashboard/tickets?status=${k.status}`}
              />
            ))}
          </section>

          <Card className="gap-0 pb-0">
            <CardHeader className="border-b pb-4">
              <CardTitle>Recent tickets</CardTitle>
              <CardAction>
                <Button variant="ghost" size="sm" render={<Link href="/dashboard/tickets" />} nativeButton={false}>
                  View all
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              {!loading && data.recent.items.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No tickets yet"
                  description="Tickets appear here when customers submit the support form."
                  className="m-4 border-0"
                />
              ) : (
                <TicketTable
                  tickets={data?.recent.items ?? []}
                  loading={loading}
                  skeletonRows={config.recentTickets}
                  compact
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
