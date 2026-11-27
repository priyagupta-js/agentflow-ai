from sqlalchemy import JSON, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, str_enum
from app.models.enums import TicketCategory
from app.models.limits import KB_TITLE_MAX


class KBArticle(TimestampMixin, Base):
    """Knowledge-base article. Indexed by the `kb_articles_fts` FTS5 table (see migration)."""

    __tablename__ = "kb_articles"

    # Integer PK: FTS5 external-content tables key on rowid.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(KB_TITLE_MAX))
    content: Mapped[str] = mapped_column(Text)
    category: Mapped[TicketCategory] = mapped_column(str_enum(TicketCategory), index=True)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
