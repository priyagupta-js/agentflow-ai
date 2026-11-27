from typing import Annotated

from fastapi import APIRouter, Query, status

from app.api.deps import KBServiceDep, PaginationDep, SettingsDep
from app.core.errors import InvalidRequestError
from app.models.enums import TicketCategory
from app.models.limits import SEARCH_QUERY_MAX
from app.schemas.common import Page
from app.schemas.kb import KBArticleCreate, KBArticleRead, KBArticleUpdate, KBSearchHit

router = APIRouter(prefix="/kb", tags=["knowledge base"])


@router.get("/search", response_model=list[KBSearchHit], summary="Full-text search (BM25)")
async def search_kb(
    service: KBServiceDep,
    settings: SettingsDep,
    q: Annotated[str, Query(min_length=1, max_length=SEARCH_QUERY_MAX)],
    limit: Annotated[int | None, Query(ge=1)] = None,
    category: TicketCategory | None = None,
) -> list[KBSearchHit]:
    if limit is not None and limit > settings.max_page_size:
        raise InvalidRequestError(f"limit must be <= {settings.max_page_size}")
    return await service.search(q, limit=limit, category=category)


@router.post("/articles", response_model=KBArticleRead, status_code=status.HTTP_201_CREATED)
async def create_article(data: KBArticleCreate, service: KBServiceDep) -> KBArticleRead:
    return KBArticleRead.model_validate(await service.create(data))


@router.get("/articles", response_model=Page[KBArticleRead])
async def list_articles(
    service: KBServiceDep, page: PaginationDep, category: TicketCategory | None = None
) -> Page[KBArticleRead]:
    return await service.list_page(category, page)


@router.get("/articles/{article_id}", response_model=KBArticleRead)
async def get_article(article_id: int, service: KBServiceDep) -> KBArticleRead:
    return KBArticleRead.model_validate(await service.get_or_404(article_id))


@router.patch("/articles/{article_id}", response_model=KBArticleRead)
async def update_article(
    article_id: int, data: KBArticleUpdate, service: KBServiceDep
) -> KBArticleRead:
    return KBArticleRead.model_validate(await service.update(article_id, data))


@router.delete("/articles/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_article(article_id: int, service: KBServiceDep) -> None:
    await service.delete(article_id)
