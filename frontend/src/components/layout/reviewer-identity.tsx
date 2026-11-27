"use client";

import { Check, Pencil, X } from "lucide-react";
import { useState } from "react";

import { IconButton } from "@/components/shared/icon-button";
import { Input } from "@/components/ui/input";
import { useReviewer } from "@/hooks/use-reviewer";
import { initials } from "@/lib/format";
import { limits } from "@/lib/limits";

/** Who approves/rejects drafts. Editable inline; stored in this browser. */
export function ReviewerIdentity() {
  const { name, setName } = useReviewer();
  const [draft, setDraft] = useState<string | null>(null);
  const editing = draft !== null;

  function save() {
    if (draft?.trim()) setName(draft);
    setDraft(null);
  }

  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[11px] font-semibold text-indigo-300 ring-1 ring-indigo-400/25">
        {initials(name)}
      </span>
      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input
            autoFocus
            value={draft}
            maxLength={limits.nameMax}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
            aria-label="Reviewer name"
            className="h-7 text-xs"
          />
          <IconButton icon={Check} label="Save name" size="icon-xs" type="submit" />
          <IconButton icon={X} label="Cancel" size="icon-xs" onClick={() => setDraft(null)} />
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-xs font-medium">{name}</div>
            <div className="text-muted-foreground text-[11px]">Reviewer</div>
          </div>
          <IconButton icon={Pencil} label="Edit reviewer name" size="icon-xs" onClick={() => setDraft(name)} />
        </>
      )}
    </div>
  );
}
