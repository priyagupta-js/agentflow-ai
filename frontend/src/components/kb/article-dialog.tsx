"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Pencil, Tag, X } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { ToneBadge } from "@/components/shared/badges";
import { IconButton } from "@/components/shared/icon-button";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api/client";
import { useSaveArticle } from "@/lib/api/hooks";
import type { KBArticle, TicketCategory } from "@/lib/api/types";
import { categories, categoryLabel } from "@/lib/labels";
import { limits } from "@/lib/limits";

const schema = z.object({
  title: z.string().trim().min(1, "Title is required").max(limits.kbTitleMax),
  category: z.enum(categories as [TicketCategory, ...TicketCategory[]]),
  tags: z
    .string()
    .transform((s) =>
      s
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().max(limits.kbTagMax, `Tags can be at most ${limits.kbTagMax} characters`))
        .max(limits.kbTagsMaxCount, `At most ${limits.kbTagsMaxCount} tags`),
    ),
  content: z.string().trim().min(1, "Content is required").max(limits.kbContentMax),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

interface ArticleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Existing article = view mode (with a pencil to edit); undefined = create mode. */
  article?: KBArticle;
  startEditing?: boolean;
}

export function ArticleDialog({ open, onOpenChange, article, startEditing }: ArticleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {/* key: fresh form state per article / mode */}
        <ArticleDialogBody
          key={`${article?.id ?? "new"}-${startEditing}`}
          article={article}
          startEditing={startEditing || !article}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ArticleDialogBody({
  article,
  startEditing,
  onDone,
}: {
  article?: KBArticle;
  startEditing: boolean;
  onDone: () => void;
}) {
  const [editing, setEditing] = useState(startEditing);
  const save = useSaveArticle();
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: article?.title ?? "",
      category: article?.category ?? "other",
      tags: article?.tags.join(", ") ?? "",
      content: article?.content ?? "",
    },
  });
  const { errors } = form.formState;
  const categoryItems = categories.map((c) => ({ value: c, label: categoryLabel[c] }));

  async function onSubmit(values: FormOutput) {
    try {
      await save.mutateAsync({ id: article?.id, body: values });
      toast.success(article ? "Article updated" : "Article created", {
        description: "Search index updated automatically.",
      });
      onDone();
    } catch (error) {
      toast.error("Couldn't save article", { description: errorMessage(error) });
    }
  }

  if (article && !editing) {
    return (
      <>
        <DialogHeader className="pr-8">
          <div className="flex items-center gap-2">
            <ToneBadge tone="neutral">{categoryLabel[article.category]}</ToneBadge>
            <span className="text-muted-foreground font-mono text-xs">KB-{article.id}</span>
          </div>
          <DialogTitle className="flex items-center gap-2 text-lg">
            {article.title}
            <IconButton icon={Pencil} label="Edit article" size="icon-xs" onClick={() => setEditing(true)} />
          </DialogTitle>
          <DialogDescription className="flex items-center gap-1 text-xs">
            Updated <RelativeTime value={article.updated_at} />
          </DialogDescription>
        </DialogHeader>
        <p className="max-h-[50vh] overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap">{article.content}</p>
        {article.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="text-muted-foreground size-3.5" />
            {article.tags.map((tag) => (
              <span key={tag} className="rounded bg-white/5 px-1.5 py-0.5 text-xs text-zinc-300">
                {tag}
              </span>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
      <DialogHeader>
        <DialogTitle>{article ? "Edit article" : "New article"}</DialogTitle>
        <DialogDescription>Articles are searchable by agents as soon as you save.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="kb-title">Title</FieldLabel>
          <Input id="kb-title" aria-invalid={!!errors.title} {...form.register("title")} />
          <FieldError errors={[errors.title]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field>
            <FieldLabel htmlFor="kb-category">Category</FieldLabel>
            <Controller
              control={form.control}
              name="category"
              render={({ field }) => (
                <Select items={categoryItems} value={field.value} onValueChange={(v) => field.onChange(v)}>
                  <SelectTrigger id="kb-category" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.tags}>
            <FieldLabel htmlFor="kb-tags">Tags</FieldLabel>
            <Input id="kb-tags" placeholder="refund, billing, invoice" {...form.register("tags")} />
            <FieldDescription>Comma-separated. Tags are searchable.</FieldDescription>
            <FieldError errors={[errors.tags]} />
          </Field>
        </div>
        <Field data-invalid={!!errors.content}>
          <FieldLabel htmlFor="kb-content">Content</FieldLabel>
          <Textarea id="kb-content" rows={10} aria-invalid={!!errors.content} {...form.register("content")} />
          <FieldError errors={[errors.content]} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => (article ? setEditing(false) : onDone())}
          disabled={save.isPending}
        >
          <X data-icon="inline-start" />
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={save.isPending}>
          {save.isPending ? <Spinner data-icon="inline-start" /> : <Check data-icon="inline-start" />}
          {article ? "Save changes" : "Create article"}
        </Button>
      </DialogFooter>
    </form>
  );
}
