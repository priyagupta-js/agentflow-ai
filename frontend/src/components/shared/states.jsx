"use client";

import { RotateCw, ServerCrash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

/** Shown when a list has no items: what happened + what to do next. */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <Empty className={cn("border border-dashed", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

/** Shown when a request failed, with a retry button. */
export function ErrorState({ error, onRetry, className }) {
  return (
    <EmptyState
      icon={ServerCrash}
      title="Couldn't load this"
      description={error?.message ?? "Something went wrong."}
      className={cn("border-destructive/30", className)}
      action={
        onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw data-icon="inline-start" />
            Try again
          </Button>
        )
      }
    />
  );
}
