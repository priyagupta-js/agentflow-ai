from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.errors import NotFoundError
from app.models import KBArticle
from app.models.enums import TicketCategory
from app.repositories import KBRepository
from app.schemas.common import Page, PaginationParams
from app.schemas.kb import KBArticleCreate, KBArticleRead, KBArticleUpdate, KBSearchHit


class KBService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self.session = session
        self.settings = settings
        self.articles = KBRepository(session)

    async def get_or_404(self, article_id: int) -> KBArticle:
        article = await self.articles.get(article_id)
        if article is None:
            raise NotFoundError(f"Article {article_id} not found")
        return article

    async def create(self, data: KBArticleCreate) -> KBArticle:
        article = await self.articles.add(KBArticle(**data.model_dump()))
        await self.session.commit()
        return article

    async def list_page(
        self, category: TicketCategory | None, page: PaginationParams
    ) -> Page[KBArticleRead]:
        items, total = await self.articles.list_page(category, page.limit, page.offset)
        return Page[KBArticleRead](
            items=[KBArticleRead.model_validate(a) for a in items],
            total=total,
            limit=page.limit,
            offset=page.offset,
        )

    async def update(self, article_id: int, data: KBArticleUpdate) -> KBArticle:
        article = await self.get_or_404(article_id)
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(article, field, value)
        await self.session.commit()
        await self.session.refresh(article)
        return article

    async def delete(self, article_id: int) -> None:
        article = await self.get_or_404(article_id)
        await self.articles.delete(article)
        await self.session.commit()

    async def search(
        self, query: str, limit: int | None = None, category: TicketCategory | None = None
    ) -> list[KBSearchHit]:
        """Full-text search. Also used by the Knowledge Retrieval agent's `search_kb` tool."""
        rows = await self.articles.search(
            query,
            limit=limit or self.settings.pipeline.kb_search_top_k,
            snippet_tokens=self.settings.kb_snippet_tokens,
            highlight_start=self.settings.kb_snippet_highlight_start,
            highlight_end=self.settings.kb_snippet_highlight_end,
            min_token_length=self.settings.kb_min_token_length,
            category=category,
        )
        return [
            KBSearchHit(
                article=KBArticleRead.model_validate(r.article), score=r.score, snippet=r.snippet
            )
            for r in rows
        ]
