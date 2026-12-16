"""Knowledge-base article endpoints (CRUD)."""

from fastapi import APIRouter, status

from app.models import Category
from app.routes.deps import DB, Paging
from app.schemas import KBArticleCreate, KBArticleRead, KBArticleUpdate, Page
from app.services import kb as kb_service

router = APIRouter(prefix="/kb/articles", tags=["knowledge base"])


@router.get("", response_model=Page[KBArticleRead])
def list_articles(db: DB, page: Paging, category: Category | None = None):
    items, total = kb_service.list_articles(db, limit=page.limit, offset=page.offset, category=category)
    return Page[KBArticleRead](items=items, total=total, limit=page.limit, offset=page.offset)


@router.post("", response_model=KBArticleRead, status_code=status.HTTP_201_CREATED)
def create_article(data: KBArticleCreate, db: DB):
    return kb_service.create_article(db, data)


@router.get("/{article_id}", response_model=KBArticleRead)
def get_article(article_id: int, db: DB):
    return kb_service.get_article(db, article_id)


@router.patch("/{article_id}", response_model=KBArticleRead)
def update_article(article_id: int, data: KBArticleUpdate, db: DB):
    return kb_service.update_article(db, article_id, data)


@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_article(article_id: int, db: DB):
    kb_service.delete_article(db, article_id)
