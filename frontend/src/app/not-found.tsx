"use client";

import { Compass } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you're looking for doesn't exist or was moved."
      className="mt-16"
      action={
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Go to dashboard
        </Link>
      }
    />
  );
}
