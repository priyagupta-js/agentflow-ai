"""Knowledge-base articles (stored in SQLite).

In Phase 5, create/update/delete will also update the article's embedding in Chroma.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import NotFoundError
from app.models import Category, KBArticle
from app.schemas import KBArticleCreate, KBArticleUpdate


def get_article(db: Session, article_id: int) -> KBArticle:
    article = db.get(KBArticle, article_id)
    if article is None:
        raise NotFoundError(f"Article {article_id} not found")
    return article


def list_articles(
    db: Session, *, limit: int, offset: int, category: Category | None = None
) -> tuple[list[KBArticle], int]:
    query = select(KBArticle)
    if category:
        query = query.where(KBArticle.category == category)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(query.order_by(KBArticle.title).limit(limit).offset(offset)).all()
    return list(items), total or 0


def create_article(db: Session, data: KBArticleCreate) -> KBArticle:
    article = KBArticle(**data.model_dump())
    db.add(article)
    db.commit()
    db.refresh(article)
    return article


def update_article(db: Session, article_id: int, data: KBArticleUpdate) -> KBArticle:
    article = get_article(db, article_id)
    # exclude_unset: only change the fields the client actually sent
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(article, field, value)
    db.commit()
    db.refresh(article)
    return article


def delete_article(db: Session, article_id: int) -> None:
    db.delete(get_article(db, article_id))
    db.commit()
