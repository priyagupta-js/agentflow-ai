"use client";

import { BookOpen, Pencil, Plus, Search, SearchX, Trash2, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ToneBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FilterSelect } from "@/components/shared/filter-select";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api/client";
import { useDeleteArticle, useKbArticle, useKbArticles, useKbSearch } from "@/lib/api/hooks";
import type { KBArticle, TicketCategory } from "@/lib/api/types";
import { config } from "@/lib/config";
import { categories, categoryLabel } from "@/lib/labels";
import { limits } from "@/lib/limits";

import { ArticleDialog } from "./article-dialog";

type DialogState = { article?: KBArticle; editing: boolean } | null;

export function KnowledgeBaseView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TicketCategory>();
  const [offset, setOffset] = useState(0);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toDelete, setToDelete] = useState<KBArticle>();

  const debounced = useDebouncedValue(query.trim(), config.searchDebounceMs);
  const searching = debounced.length > 0;
  const list = useKbArticles(category, config.defaultPageSize, offset);
  const search = useKbSearch(debounced, category);
  const remove = useDeleteArticle();

  // Deep link from cited sources: /kb?article=12 opens that article.
  const linkedId = Number(params.get("article")) || undefined;
  const linked = useKbArticle(linkedId);
  const dialogState: DialogState = dialog ?? (linked.data ? { article: linked.data, editing: false } : null);

  function closeDialog() {
    setDialog(null);
    if (linkedId) router.replace(pathname, { scroll: false });
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success("Article deleted");
      setToDelete(undefined);
    } catch (error) {
      toast.error("Couldn't delete article", { description: errorMessage(error) });
    }
  }

  const rowActions = (article: KBArticle) => (
    <div className="flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      <IconButton icon={Pencil} label="Edit article" size="icon-xs" onClick={() => setDialog({ article, editing: true })} />
      <IconButton
        icon={Trash2}
        label="Delete article"
        size="icon-xs"
        className="hover:text-red-300"
        onClick={() => setToDelete(article)}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Knowledge base"
        description="Articles the retrieval agent searches (full-text, BM25 ranking) to ground every reply."
        actions={
          <Button size="sm" onClick={() => setDialog({ editing: true })}>
            <Plus data-icon="inline-start" />
            New article
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-7 w-full sm:w-80">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            maxLength={limits.searchQueryMax}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search like the agent does, e.g. “refund charged twice”"
            aria-label="Search knowledge base"
          />
          {query && (
            <InputGroupAddon align="inline-end">
              <IconButton icon={X} label="Clear search" size="icon-xs" onClick={() => setQuery("")} />
            </InputGroupAddon>
          )}
        </InputGroup>
        <FilterSelect
          ariaLabel="Filter by category"
          allLabel="All categories"
          value={category}
          options={categories.map((c) => ({ value: c, label: categoryLabel[c] }))}
          onChange={(c) => {
            setCategory(c);
            setOffset(0);
          }}
          className="w-40"
        />
      </div>

      {searching ? (
        search.isError ? (
          <ErrorState error={search.error} onRetry={() => search.refetch()} />
        ) : search.isPending ? (
          <ListSkeleton />
        ) : search.data.length === 0 ? (
          <EmptyState icon={SearchX} title="No matching articles" description="The agent would find nothing for this query either." />
        ) : (
          <ul className="space-y-2">
            {search.data.map((hit, i) => (
              <li
                key={hit.article.id}
                className="bg-card group flex items-start gap-3 rounded-xl p-4 ring-1 ring-white/[0.06] hover:ring-white/10"
              >
                <span className="text-muted-foreground tabular w-5 pt-0.5 text-xs">{i + 1}</span>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDialog({ article: hit.article, editing: false })}>
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium group-hover:underline">{hit.article.title}</span>
                    <ToneBadge tone="neutral">{categoryLabel[hit.article.category]}</ToneBadge>
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">
                    <Highlighted text={hit.snippet} />
                  </p>
                </button>
                <span className="text-muted-foreground tabular shrink-0 pt-0.5 font-mono text-[11px]" title="Relevance score (BM25)">
                  {hit.score.toFixed(2)}
                </span>
                {rowActions(hit.article)}
              </li>
            ))}
          </ul>
        )
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : list.data.items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={category ? `No ${categoryLabel[category].toLowerCase()} articles` : "No articles yet"}
          description="Agents can only cite what's in the knowledge base."
          action={
            <Button size="sm" onClick={() => setDialog({ editing: true })}>
              <Plus data-icon="inline-start" />
              New article
            </Button>
          }
        />
      ) : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {list.data.items.map((article) => (
              <li
                key={article.id}
                className="bg-card group flex flex-col rounded-xl p-4 ring-1 ring-white/[0.06] transition-colors hover:ring-white/10"
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setDialog({ article, editing: false })}
                  >
                    <span className="line-clamp-1 text-sm font-medium group-hover:underline">{article.title}</span>
                  </button>
                  {rowActions(article)}
                </div>
                <p className="text-muted-foreground mt-1.5 line-clamp-2 text-sm">{article.content}</p>
                <div className="mt-3 flex items-center gap-1.5 text-xs">
                  <ToneBadge tone="neutral">{categoryLabel[article.category]}</ToneBadge>
                  {article.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                      {tag}
                    </span>
                  ))}
                  {article.tags.length > 3 && <span className="text-muted-foreground">+{article.tags.length - 3}</span>}
                  <RelativeTime value={article.updated_at} className="ml-auto" />
                </div>
              </li>
            ))}
          </ul>
          <PaginationBar
            noun="articles"
            total={list.data.total}
            limit={list.data.limit}
            offset={list.data.offset}
            onOffsetChange={setOffset}
          />
        </>
      )}

      <ArticleDialog
        open={!!dialogState}
        onOpenChange={(open) => !open && closeDialog()}
        article={dialogState?.article}
        startEditing={dialogState?.editing}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(undefined)}
        icon={Trash2}
        destructive
        title="Delete this article?"
        description={
          <>
            <span className="text-foreground">{toDelete?.title}</span> will be removed from search. Past drafts that
            cited it keep the reference.
          </>
        }
        confirmLabel="Delete article"
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/** Renders backend search snippets, turning highlight markers into <mark> safely (no innerHTML). */
function Highlighted({ text }: { text: string }) {
  const parts = text.split(config.kbHighlightStart);
  return (
    <>
      {parts.map((part, i) => {
        if (i === 0) return <span key={i}>{part}</span>;
        const [hit, ...rest] = part.split(config.kbHighlightEnd);
        return (
          <span key={i}>
            <mark className="rounded-sm bg-indigo-500/25 px-0.5 text-indigo-100">{hit}</mark>
            {rest.join(config.kbHighlightEnd)}
          </span>
        );
      })}
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}
