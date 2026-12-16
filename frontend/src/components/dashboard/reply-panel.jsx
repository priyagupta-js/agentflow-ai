"use client";

import { Ban, CircleCheck, Pencil, Save, Send, SquarePen, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ReplyStatusBadge } from "@/components/shared/badges";
import { IconButton } from "@/components/shared/icon-button";
import { RelativeTime } from "@/components/shared/relative-time";
import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useReviewer } from "@/hooks/use-reviewer";
import { editReply, rejectReply, sendReply, writeReply } from "@/lib/api";
import { limits } from "@/lib/limits";

/** Run an API action with a pending flag + success / error toast. */
function useAction(onDone) {
  const [pending, setPending] = useState(null); // which action is running
  async function run(name, fn, successMessage) {
    setPending(name);
    try {
      await fn();
      toast.success(successMessage);
      onDone();
      return true;
    } catch (error) {
      toast.error("Action failed", { description: error.message });
      return false;
    } finally {
      setPending(null);
    }
  }
  return { pending, run };
}

/** No draft yet: write one. (In Phase 5 the Resolver agent will write it instead.) */
function Composer({ ticketId, onChanged, rejected }) {
  const [body, setBody] = useState("");
  const { pending, run } = useAction(onChanged);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Write a reply</CardTitle>
        <CardDescription>
          {rejected
            ? "The last draft was rejected. Write a new one."
            : "Saved as a draft first, so it can be reviewed before it's sent."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <TextField
          id="new-reply"
          label="Reply"
          multiline
          value={body}
          onChange={setBody}
          max={limits.textMax}
          placeholder="Hi, thanks for reaching out…"
          className="[&_textarea]:min-h-36"
        />
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          disabled={!body.trim() || pending}
          onClick={() => run("save", () => writeReply(ticketId, body.trim()), "Draft saved")}
        >
          {pending ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
          Save draft
        </Button>
      </CardFooter>
    </Card>
  );
}

function RejectDialog({ open, onOpenChange, onReject, pending }) {
  const [note, setNote] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setNote("");
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject this draft?</DialogTitle>
          <DialogDescription>
            The customer won&apos;t see it. Say why, so the next draft can be better.
          </DialogDescription>
        </DialogHeader>
        <TextField
          id="reject-note"
          label="Reason"
          multiline
          value={note}
          onChange={setNote}
          max={limits.textMax}
          showCount={false}
          placeholder="e.g. Refund policy is 30 days, not 14."
          autoFocus
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={!note.trim() || pending} onClick={() => onReject(note.trim())}>
            {pending ? <Spinner data-icon="inline-start" /> : <Ban data-icon="inline-start" />}
            Reject draft
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A draft exists: read it, edit it (pencil), then send or reject. */
function DraftReview({ draft, onChanged }) {
  const { name: reviewer } = useReviewer();
  const [editing, setEditing] = useState(null); // null = reading; string = text being edited
  const [rejectOpen, setRejectOpen] = useState(false);
  const { pending, run } = useAction(onChanged);

  async function save() {
    const ok = await run("edit", () => editReply(draft.id, editing.trim()), "Draft updated");
    if (ok) setEditing(null);
  }
  async function reject(note) {
    const ok = await run("reject", () => rejectReply(draft.id, reviewer, note), "Draft rejected");
    if (ok) setRejectOpen(false);
  }

  return (
    <Card className="ring-amber-400/25">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Draft reply <ReplyStatusBadge status="draft" />
        </CardTitle>
        <CardDescription>
          Written by {draft.source === "ai" ? "AI" : "a support agent"} · <RelativeTime value={draft.updated_at} />
        </CardDescription>
        {editing === null && (
          <CardAction>
            <IconButton icon={Pencil} label="Edit draft" onClick={() => setEditing(draft.body)} />
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        {editing === null ? (
          <p className="bg-muted/40 rounded-lg p-3 text-sm leading-relaxed break-words whitespace-pre-wrap ring-1 ring-white/5">
            {draft.body}
          </p>
        ) : (
          <TextField
            id="edit-reply"
            label="Edit reply"
            multiline
            value={editing}
            onChange={setEditing}
            max={limits.textMax}
            className="[&_textarea]:min-h-36"
            autoFocus
          />
        )}
      </CardContent>

      <CardFooter className="flex-wrap justify-between gap-2">
        {editing === null ? (
          <>
            <p className="text-muted-foreground text-xs">
              Reviewing as <span className="text-foreground font-medium">{reviewer}</span>
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRejectOpen(true)} disabled={Boolean(pending)}>
                <Ban data-icon="inline-start" />
                Reject
              </Button>
              <Button
                onClick={() => run("send", () => sendReply(draft.id, reviewer), "Reply sent to customer")}
                disabled={Boolean(pending)}
              >
                {pending === "send" ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                Approve &amp; send
              </Button>
            </div>
          </>
        ) : (
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={Boolean(pending)}>
              <X data-icon="inline-start" />
              Cancel
            </Button>
            <Button onClick={save} disabled={!editing.trim() || editing.trim() === draft.body || Boolean(pending)}>
              {pending === "edit" ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
              Save changes
            </Button>
          </div>
        )}
      </CardFooter>

      <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} onReject={reject} pending={pending === "reject"} />
    </Card>
  );
}

/** Decides what the reviewer can do right now, based on ticket + replies. */
export function ReplyPanel({ ticket, onChanged }) {
  const draft = ticket.replies.find((r) => r.status === "draft");
  if (draft) return <DraftReview key={draft.id} draft={draft} onChanged={onChanged} />;

  if (ticket.status === "sent") {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-emerald-500/10 p-4 text-sm ring-1 ring-emerald-400/20 ring-inset">
        <CircleCheck className="size-4 shrink-0 text-emerald-400" />
        <span className="text-emerald-200">Reply sent. The customer can see it on their status page.</span>
      </div>
    );
  }

  if (ticket.status === "processing") {
    return (
      <div className="text-muted-foreground flex items-center gap-3 rounded-xl border border-dashed border-white/10 p-4 text-sm">
        <SquarePen className="size-4" />
        The AI pipeline is drafting a reply…
      </div>
    );
  }

  return <Composer ticketId={ticket.id} onChanged={onChanged} rejected={ticket.status === "rejected"} />;
}
