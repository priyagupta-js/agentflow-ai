"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatNumber } from "@/lib/format";

import { IconButton } from "./icon-button";

interface PaginationBarProps {
  total: number;
  limit: number;
  offset: number;
  onOffsetChange: (offset: number) => void;
  noun: string;
}

export function PaginationBar({ total, limit, offset, onOffsetChange, noun }: PaginationBarProps) {
  if (total === 0) return null;
  const from = offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
      <span className="tabular">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)} {noun}
      </span>
      <div className="flex items-center gap-1">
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
