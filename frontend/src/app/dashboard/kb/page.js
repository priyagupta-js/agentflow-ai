"use client";

import { BookOpen, FilterX, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

import { ArticleDialog } from "@/components/dashboard/article-dialog";
import { CategoryBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FilterSelect } from "@/components/shared/filter-select";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { deleteArticle, listArticles } from "@/lib/api";
import { config } from "@/lib/config";
import { category, toOptions } from "@/lib/labels";

function ArticleCard({ article, onEdit, onDelete }) {
  return (
    <article className="bg-card group flex min-w-0 flex-col rounded-xl p-4 ring-1 ring-white/[0.06] transition-colors hover:ring-white/12">
      <div className="flex items-start justify-between gap-2">
        <CategoryBadge value={article.category} />
        {/* Actions are always visible on touch screens, fade in on hover elsewhere */}
        <div className="-mt-1 -mr-1 flex gap-0.5 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <IconButton icon={Pencil} label="Edit article" size="icon-xs" onClick={onEdit} />
          <IconButton
            icon={Trash2}
            label="Delete article"
            size="icon-xs"
            onClick={onDelete}
            className="hover:bg-destructive/10 hover:text-destructive"
          />
        </div>
      </div>
      <h2 className="mt-3 line-clamp-2 text-sm font-medium break-words">{article.title}</h2>
      <p className="text-muted-foreground mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed break-words">
        {article.content}
      </p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1 overflow-hidden">
          {article.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="text-muted-foreground inline-flex max-w-24 items-center gap-1 truncate rounded bg-white/5 px-1.5 py-0.5 text-[11px]"
            >
              <Tag className="size-2.5 shrink-0" />
              <span className="truncate">{tag}</span>
            </span>
          ))}
          {article.tags.length > 3 && (
            <span className="text-muted-foreground text-[11px]">+{article.tags.length - 3}</span>
          )}
        </div>
        <RelativeTime value={article.updated_at} className="text-[11px]" />
      </div>
    </article>
  );
}

function KnowledgeBase() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const categoryFilter = params.get("category") ?? undefined;
  const offset = Number(params.get("offset") ?? 0);

  const { data, error, loading, refetch } = useApi(
    () => listArticles({ category: categoryFilter, offset, limit: config.pageSize }),
    [categoryFilter, offset],
  );

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState({ open: false, article: null, key: 0 });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const setQuery = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };

  const openDialog = (article) => setDialog((d) => ({ open: true, article, key: d.key + 1 }));

  async function confirmDelete() {
    setDeleting(true);
    try {
      await deleteArticle(toDelete.id);
      toast.success("Article deleted");
      setToDelete(null);
      refetch();
    } catch (err) {
      toast.error("Couldn't delete the article", { description: err.message });
    } finally {
      setDeleting(false);
    }
  }

  // Quick search within the loaded page (the backend has no text search yet — RAG comes in Phase 5)
  const term = search.trim().toLowerCase();
  const articles = (data?.items ?? []).filter(
    (a) => !term || a.title.toLowerCase().includes(term) || a.tags.some((t) => t.includes(term)),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge base"
        description="Help articles the AI uses to answer customers."
        actions={
          <Button onClick={() => openDialog(null)}>
            <Plus data-icon="inline-start" />
            New article
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-7 w-full sm:w-64">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title or tag"
            aria-label="Filter articles by title or tag"
          />
        </InputGroup>
        <FilterSelect
          ariaLabel="Filter by category"
          allLabel="All categories"
          options={toOptions(category)}
          value={categoryFilter}
          onChange={(value) => setQuery({ category: value, offset: undefined })}
          className="min-w-36"
        />
      </div>

      {error && !data ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        term || categoryFilter ? (
          <EmptyState icon={FilterX} title="No matching articles" description="Try another word or category." />
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No articles yet"
            description="Add help articles so the AI has something to ground its replies in."
            action={
              <Button size="sm" onClick={() => openDialog(null)}>
                <Plus data-icon="inline-start" />
                New article
              </Button>
            }
          />
        )
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {articles.map((a) => (
              <ArticleCard key={a.id} article={a} onEdit={() => openDialog(a)} onDelete={() => setToDelete(a)} />
            ))}
          </div>
          <Pagination
            total={data.total}
            limit={data.limit}
            offset={data.offset}
            noun="articles"
            onOffsetChange={(next) => setQuery({ offset: next || undefined })}
          />
        </>
      )}

      <ArticleDialog
        key={dialog.key}
        open={dialog.open}
        article={dialog.article}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        onSaved={refetch}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        icon={Trash2}
        title="Delete article?"
        description={toDelete && `"${toDelete.title}" will be removed permanently.`}
        confirmLabel="Delete"
        pending={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export default function KnowledgeBasePage() {
  return (
    <Suspense>
      <KnowledgeBase />
    </Suspense>
  );
}
