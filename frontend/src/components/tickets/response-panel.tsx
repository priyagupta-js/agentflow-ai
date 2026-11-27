"use client";

import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  History,
  TriangleAlert,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { ResponseStatusBadge, ToneBadge, VerdictBadge } from "@/components/shared/badges";
import { CopyButton } from "@/components/shared/copy-button";
import { IconButton } from "@/components/shared/icon-button";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useReviewer } from "@/hooks/use-reviewer";
import { errorMessage } from "@/lib/api/client";
import { useApproveResponse, useEditResponse, useKbArticle, useRejectResponse } from "@/lib/api/hooks";
import type { AIResponse } from "@/lib/api/types";
import { limits } from "@/lib/limits";
import { cn } from "@/lib/utils";

import { RejectDialog } from "./reject-dialog";

const QA_SCALE = 5;

export function ResponsePanel({ responses }: { responses: AIResponse[] }) {
  // responses arrive newest-first; index 0 is the current draft
  const [index, setIndex] = useState(0);
  const response = responses[Math.min(index, responses.length - 1)];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          AI draft
          <span className="text-muted-foreground font-mono text-xs font-normal">v{response.version}</span>
        </CardTitle>
        <CardAction className="flex items-center gap-1">
          {responses.length > 1 && (
            <div className="text-muted-foreground mr-1 flex items-center gap-0.5 text-xs">
              <IconButton
                icon={ChevronLeft}
                label="Newer version"
                size="icon-xs"
                disabled={index === 0}
                onClick={() => setIndex((i) => i - 1)}
              />
              <span className="tabular">
                {index + 1}/{responses.length}
              </span>
              <IconButton
                icon={ChevronRight}
                label="Older version"
                size="icon-xs"
                disabled={index === responses.length - 1}
                onClick={() => setIndex((i) => i + 1)}
              />
            </div>
          )}
          <ResponseStatusBadge status={response.status} />
        </CardAction>
      </CardHeader>
      {/* key: reset local edit state when switching versions */}
      <ResponseBody key={response.id} response={response} isCurrent={index === 0} />
    </Card>
  );
}

function ResponseBody({ response, isCurrent }: { response: AIResponse; isCurrent: boolean }) {
  const { name: reviewer } = useReviewer();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(response.final_body ?? response.draft_body);
  const [showOriginal, setShowOriginal] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const edit = useEditResponse();
  const approve = useApproveResponse();
  const reject = useRejectResponse();

  const pending = response.status === "pending_approval";
  const edited = !!response.final_body && response.final_body !== response.draft_body;
  const shownBody = showOriginal ? response.draft_body : (response.final_body ?? response.draft_body);
  const scores = (response.qa_scores_json ?? {}) as Record<string, unknown>;
  const issues = (scores.issues as string[] | undefined) ?? [];
  const busy = edit.isPending || approve.isPending || reject.isPending;

  async function saveEdit() {
    try {
      await edit.mutateAsync({ id: response.id, finalBody: draft.trim() });
      setEditing(false);
      toast.success("Draft updated");
    } catch (error) {
      toast.error("Couldn't save edits", { description: errorMessage(error) });
    }
  }

  async function onApprove() {
    try {
      await approve.mutateAsync({ id: response.id, body: { reviewed_by: reviewer } });
      toast.success("Reply approved", { description: "Ticket marked as resolved." });
    } catch (error) {
      toast.error("Couldn't approve", { description: errorMessage(error) });
    }
  }

  async function onReject(note: string) {
    try {
      await reject.mutateAsync({ id: response.id, body: { reviewed_by: reviewer, review_note: note } });
      setRejectOpen(false);
      toast.success("Draft rejected");
    } catch (error) {
      toast.error("Couldn't reject", { description: errorMessage(error) });
    }
  }

  return (
    <>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <ConfidenceMeter value={response.confidence} />
          {(["grounding", "completeness", "tone"] as const).map((key) =>
            typeof scores[key] === "number" ? <ScorePips key={key} label={key} value={scores[key] as number} /> : null,
          )}
          <VerdictBadge verdict={response.qa_verdict} />
        </div>

        {issues.length > 0 && (
          <div className="flex gap-2 rounded-lg bg-amber-500/[0.07] px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-400/20">
            <TriangleAlert className="mt-px size-3.5 shrink-0 text-amber-400" />
            <div>
              <span className="font-medium">Quality review flagged:</span> {issues.join("; ")}
            </div>
          </div>
        )}

        <div className="rounded-lg bg-white/[0.02] ring-1 ring-white/[0.06]">
          <div className="flex items-center justify-between border-b border-white/5 px-3 py-1.5">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
                {editing ? "Editing reply" : showOriginal ? "Original AI draft" : "Reply"}
              </span>
              {edited && !editing && <ToneBadge tone="brand">Edited</ToneBadge>}
            </div>
            <div className="flex items-center gap-0.5">
              {edited && !editing && (
                <IconButton
                  icon={History}
                  label={showOriginal ? "Show edited reply" : "Show original AI draft"}
                  size="icon-xs"
                  onClick={() => setShowOriginal((v) => !v)}
                  className={showOriginal ? "text-indigo-300" : "text-muted-foreground"}
                />
              )}
              {!editing && <CopyButton value={shownBody} label="Copy reply" />}
              {pending && isCurrent && !editing && (
                <IconButton
                  icon={Pencil}
                  label="Edit reply"
                  size="icon-xs"
                  className="text-muted-foreground"
                  onClick={() => {
                    setDraft(response.final_body ?? response.draft_body);
                    setShowOriginal(false);
                    setEditing(true);
                  }}
                />
              )}
            </div>
          </div>
          {editing ? (
            <div className="space-y-2 p-2">
              <Textarea
                autoFocus
                value={draft}
                rows={12}
                maxLength={limits.bodyMax}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditing(false);
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && draft.trim()) void saveEdit();
                }}
                className="min-h-56 border-0 bg-transparent text-sm leading-relaxed focus-visible:ring-0 dark:bg-transparent"
                aria-label="Edit reply"
              />
              <div className="flex items-center justify-between px-1">
                <span className="text-muted-foreground text-[11px]">
                  <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to save · <Kbd>Esc</Kbd> to cancel
                </span>
                <div className="flex gap-1.5">
                  <Button variant="ghost" size="xs" onClick={() => setEditing(false)} disabled={edit.isPending}>
                    Cancel
                  </Button>
                  <Button size="xs" onClick={saveEdit} disabled={!draft.trim() || edit.isPending}>
                    {edit.isPending ? <Spinner data-icon="inline-start" /> : <Check data-icon="inline-start" />}
                    Save
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="p-3 text-sm leading-relaxed whitespace-pre-wrap">{shownBody}</p>
          )}
        </div>

        {response.cited_article_ids.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Sources</span>
            <div className="flex flex-wrap gap-1.5">
              {response.cited_article_ids.map((id) => (
                <CitedArticle key={id} id={id} />
              ))}
            </div>
          </div>
        )}
      </CardContent>

      {pending && isCurrent ? (
        <CardFooter className="justify-between gap-2 border-t border-white/5 py-3">
          <span className="text-muted-foreground text-xs">
            Reviewing as <span className="text-foreground">{reviewer}</span>
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRejectOpen(true)}
              disabled={busy || editing}
              className="hover:text-red-300"
            >
              <X data-icon="inline-start" />
              Reject
            </Button>
            <Button size="sm" onClick={onApprove} disabled={busy || editing}>
              {approve.isPending ? <Spinner data-icon="inline-start" /> : <Check data-icon="inline-start" />}
              Approve &amp; resolve
            </Button>
          </div>
        </CardFooter>
      ) : response.reviewed_by && response.reviewed_at ? (
        <CardFooter className="text-muted-foreground flex-col items-start gap-1 border-t border-white/5 py-3 text-xs">
          <span className="flex items-center gap-1.5">
            <UserCheck className="size-3.5" />
            {response.status === "approved" ? "Approved" : "Rejected"} by{" "}
            <span className="text-foreground">{response.reviewed_by}</span>
            <RelativeTime value={response.reviewed_at} />
          </span>
          {response.review_note && <span className="pl-5">“{response.review_note}”</span>}
        </CardFooter>
      ) : null}

      <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} pending={reject.isPending} onReject={onReject} />
    </>
  );
}

function ConfidenceMeter({ value }: { value: number | null }) {
  if (value === null) return null;
  const pct = Math.round(value * 100);
  const color = pct >= 80 ? "bg-emerald-400" : pct >= 60 ? "bg-amber-400" : "bg-red-400";
  return (
    <div className="flex items-center gap-2" title="Model confidence in this draft">
      <span className="text-muted-foreground text-xs">Confidence</span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular text-xs font-medium">{pct}%</span>
    </div>
  );
}

function ScorePips({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5" title={`${label}: ${value}/${QA_SCALE}`}>
      <span className="text-muted-foreground text-xs capitalize">{label}</span>
      <div className="flex gap-0.5" aria-label={`${label} ${value} out of ${QA_SCALE}`}>
        {Array.from({ length: QA_SCALE }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-2.5 w-1.5 rounded-[2px]",
              i < value ? (value >= 4 ? "bg-emerald-400" : value >= 3 ? "bg-amber-400" : "bg-red-400") : "bg-white/10",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function CitedArticle({ id }: { id: number }) {
  const { data, isPending } = useKbArticle(id);
  if (isPending) return <Skeleton className="h-6 w-32" />;
  return (
    <Link
      href={`/kb?article=${id}`}
      className="inline-flex h-6 max-w-64 items-center gap-1.5 rounded-md bg-white/[0.04] px-2 text-xs ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]"
    >
      <BookOpen className="size-3 shrink-0 text-indigo-300" />
      <span className="truncate">{data?.title ?? `Article #${id}`}</span>
    </Link>
  );
}
