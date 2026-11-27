"use client";

import { X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { limits } from "@/lib/limits";

interface RejectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onReject: (note: string) => void;
}

/** Rejection always requires a reason: it's the feedback that improves the next run. */
export function RejectDialog({ open, onOpenChange, pending, onReject }: RejectDialogProps) {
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
          <DialogTitle>Reject AI draft</DialogTitle>
          <DialogDescription>
            The ticket moves to <span className="text-foreground">Rejected</span>. You can re-run the pipeline afterwards.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim()) onReject(note.trim());
          }}
          className="space-y-4"
        >
          <Field>
            <FieldLabel htmlFor="review_note">Reason</FieldLabel>
            <Textarea
              id="review_note"
              autoFocus
              rows={4}
              value={note}
              maxLength={limits.reviewNoteMax}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Wrong policy cited; refunds for annual plans are pro-rated."
            />
            <FieldDescription>Required. Saved with the review for audit.</FieldDescription>
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" size="sm" disabled={!note.trim() || pending}>
              {pending ? <Spinner data-icon="inline-start" /> : <X data-icon="inline-start" />}
              Reject draft
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
