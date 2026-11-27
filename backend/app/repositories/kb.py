import re
from dataclasses import dataclass

from sqlalchemy import select, text

from app.models import KBArticle
from app.models.enums import TicketCategory
from app.repositories.base import BaseRepository

_TOKEN_RE = re.compile(r"\w+", re.UNICODE)


@dataclass(frozen=True)
class SearchRow:
    article: KBArticle
    score: float
    snippet: str


def build_fts_query(raw: str, min_token_length: int = 1) -> str | None:
    """Turn free text into a safe FTS5 query: each word quoted, OR-ed together.

    Quoting neutralizes FTS5 syntax (AND/OR/NEAR, column filters, `*`, `"`)
    so user or LLM input can't break or alter the query.
    """
    tokens = [t for t in _TOKEN_RE.findall(raw) if len(t) >= min_token_length]
    if not tokens:
        return None
    return " OR ".join(f'"{token}"' for token in tokens)


class KBRepository(BaseRepository[KBArticle]):
    model = KBArticle

    async def list_page(
        self, category: TicketCategory | None, limit: int, offset: int
    ) -> tuple[list[KBArticle], int]:
        stmt = select(KBArticle).order_by(KBArticle.updated_at.desc())
        if category:
            stmt = stmt.where(KBArticle.category == category)
        return await self._paginate(stmt, limit, offset)

    async def search(
        self,
        query: str,
        limit: int,
        snippet_tokens: int,
        highlight_start: str,
        highlight_end: str,
        min_token_length: int,
        category: TicketCategory | None = None,
    ) -> list[SearchRow]:
        fts_query = build_fts_query(query, min_token_length)
        if fts_query is None:
            return []

        sql = """
            SELECT kb_articles.id AS id,
                   bm25(kb_articles_fts) AS rank,
                   snippet(kb_articles_fts, 1, :hl_start, :hl_end, '…', :tokens) AS snippet
            FROM kb_articles_fts
            JOIN kb_articles ON kb_articles.id = kb_articles_fts.rowid
            WHERE kb_articles_fts MATCH :q
            {category_filter}
            ORDER BY rank
            LIMIT :limit
        """.format(category_filter="AND kb_articles.category = :category" if category else "")
        params: dict[str, object] = {
            "q": fts_query,
            "limit": limit,
            "tokens": snippet_tokens,
            "hl_start": highlight_start,
            "hl_end": highlight_end,
        }
        if category:
            params["category"] = category.value

        rows = (await self.session.execute(text(sql), params)).mappings().all()
        if not rows:
            return []

        articles = {
            a.id: a
            for a in await self.session.scalars(
                select(KBArticle).where(KBArticle.id.in_([r["id"] for r in rows]))
            )
        }
        # bm25(): lower is better, so negate for a "higher is better" score.
        return [
            SearchRow(article=articles[r["id"]], score=-float(r["rank"]), snippet=r["snippet"])
            for r in rows
            if r["id"] in articles
        ]
