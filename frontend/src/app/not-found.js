import { Compass } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="bg-muted flex size-10 items-center justify-center rounded-lg">
        <Compass className="size-5" />
      </span>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Page not found</h1>
        <p className="text-muted-foreground text-sm">The page you&apos;re looking for doesn&apos;t exist.</p>
      </div>
      <Button variant="outline" size="sm" render={<Link href="/" />} nativeButton={false}>
        Go home
      </Button>
    </div>
  );
}
