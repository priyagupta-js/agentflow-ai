"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { IconButton } from "./icon-button";

/** "1–10 of 42 tickets" with previous / next buttons. */
export function Pagination({ total, limit, offset, onOffsetChange, noun }) {
  if (!total) return null;
  const from = offset + 1;
  const to = Math.min(offset + limit, total);

  return (
    <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
      <span className="tabular">
        {from}–{to} of {total} {noun}
      </span>
      <div className="flex gap-1">
        <IconButton
          icon={ChevronLeft}
          label="Previous page"
          variant="outline"
          disabled={offset === 0}
          onClick={() => onOffsetChange(Math.max(0, offset - limit))}
        />
        <IconButton
          icon={ChevronRight}
          label="Next page"
          variant="outline"
          disabled={to >= total}
          onClick={() => onOffsetChange(offset + limit)}
        />
      </div>
    </div>
  );
}
