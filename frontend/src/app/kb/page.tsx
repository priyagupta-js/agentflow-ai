import type { Metadata } from "next";
import { Suspense } from "react";

import { KnowledgeBaseView } from "@/components/kb/kb-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Knowledge base" };

export default function KnowledgeBasePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <KnowledgeBaseView />
    </Suspense>
  );
}
