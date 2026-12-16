"use client";

import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { TextField } from "@/components/shared/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { createArticle, updateArticle } from "@/lib/api";
import { category, toOptions } from "@/lib/labels";
import { limits } from "@/lib/limits";

const CATEGORY_OPTIONS = toOptions(category);

function toForm(article) {
  return {
    title: article?.title ?? "",
    content: article?.content ?? "",
    category: article?.category ?? null,
    tags: article?.tags.join(", ") ?? "",
  };
}

/** Comma-separated text → clean, unique, lowercase tags */
const parseTags = (text) => [...new Set(text.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))];

/** Create (article = null) or edit an article. Remount with a new `key` to reset the form. */
export function ArticleDialog({ open, onOpenChange, article, onSaved }) {
  const [form, setForm] = useState(() => toForm(article));
  const [saving, setSaving] = useState(false);
  const editing = Boolean(article);
  const valid = form.title.trim() && form.content.trim() && form.category;

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  async function save(event) {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    const body = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      tags: parseTags(form.tags),
    };
    try {
      await (editing ? updateArticle(article.id, body) : createArticle(body));
      toast.success(editing ? "Article updated" : "Article created");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error("Couldn't save the article", { description: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={save} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit article" : "New article"}</DialogTitle>
            <DialogDescription>
              Help articles are what the Retriever agent will search to ground its answers.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <TextField id="kb-title" label="Title" value={form.title} onChange={set("title")} max={limits.titleMax} autoFocus />
            <Field>
              <FieldLabel htmlFor="kb-category">Category</FieldLabel>
              <Select items={CATEGORY_OPTIONS} value={form.category} onValueChange={set("category")}>
                <SelectTrigger id="kb-category" className="w-full">
                  <SelectValue placeholder="Choose…" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <TextField
            id="kb-content"
            label="Content"
            multiline
            value={form.content}
            onChange={set("content")}
            max={limits.textMax}
            className="[&_textarea]:min-h-48"
          />
          <TextField
            id="kb-tags"
            label="Tags"
            value={form.tags}
            onChange={set("tags")}
            hint="Comma-separated, e.g. refund, invoice"
            placeholder="refund, invoice"
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid || saving}>
              {saving ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
              {editing ? "Save changes" : "Create article"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
