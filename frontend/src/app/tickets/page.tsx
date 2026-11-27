import type { Metadata } from "next";
import { Suspense } from "react";

import { TicketsView } from "@/components/tickets/tickets-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Tickets" };

export default function TicketsPage() {
  // Filters live in the URL (shareable, survive refresh); useSearchParams needs Suspense.
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <TicketsView />
    </Suspense>
  );
}
