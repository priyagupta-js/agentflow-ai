"""Database tables (SQLAlchemy models).

A model describes how data is STORED. What the API accepts/returns is described
separately in schemas.py — so internal fields never leak by accident.
"""

import uuid
from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import JSON, DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

# ---------------------------------------------------------------------------
# Enums: the only allowed values. A typo like "pendng" becomes an error.
# ---------------------------------------------------------------------------


class TicketStatus(StrEnum):
    NEW = "new"  # just submitted
    PROCESSING = "processing"  # AI pipeline running (Phase 5)
    PENDING_REVIEW = "pending_review"  # a draft reply is waiting for a human
    ESCALATED = "escalated"  # AI flagged it for careful human handling (Phase 5)
    SENT = "sent"  # reply sent to the customer
    REJECTED = "rejected"  # draft rejected; needs a new reply
    FAILED = "failed"  # pipeline error (Phase 5)


class Category(StrEnum):
    BILLING = "billing"
    ACCOUNT = "account"
    SHIPPING = "shipping"
    TECHNICAL = "technical"
    PRODUCT = "product"
    OTHER = "other"


class Priority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class Sentiment(StrEnum):
    POSITIVE = "positive"
    NEUTRAL = "neutral"
    NEGATIVE = "negative"
    ANGRY = "angry"


class ReplySource(StrEnum):
    HUMAN = "human"  # written by a support agent
    AI = "ai"  # drafted by the agents (Phase 5)


class ReplyStatus(StrEnum):
    DRAFT = "draft"
    SENT = "sent"
    REJECTED = "rejected"


def _enum(enum_cls: type[StrEnum]) -> Enum:
    """Store enums as their string value (e.g. "pending_review")."""
    return Enum(enum_cls, native_enum=False, values_callable=lambda e: [m.value for m in e])


def _now() -> datetime:
    return datetime.now(UTC)


def _uuid() -> str:
    return str(uuid.uuid4())


# ---------------------------------------------------------------------------
# Tables
# ---------------------------------------------------------------------------


class Ticket(Base):
    __tablename__ = "tickets"

    # UUID (not 1, 2, 3...) so customer status links can't be guessed
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_email: Mapped[str] = mapped_column(String(254), index=True)
    subject: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[TicketStatus] = mapped_column(_enum(TicketStatus), default=TicketStatus.NEW, index=True)

    # Filled by the Classifier agent in Phase 5 (empty until then)
    category: Mapped[Category | None] = mapped_column(_enum(Category))
    priority: Mapped[Priority | None] = mapped_column(_enum(Priority))
    sentiment: Mapped[Sentiment | None] = mapped_column(_enum(Sentiment))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    # One ticket has many replies (drafts, rejected ones, the sent one)
    replies: Mapped[list["Reply"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", order_by="Reply.created_at.desc()"
    )


class Reply(Base):
    __tablename__ = "replies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    ticket_id: Mapped[str] = mapped_column(ForeignKey("tickets.id"), index=True)
    body: Mapped[str] = mapped_column(Text)
    source: Mapped[ReplySource] = mapped_column(_enum(ReplySource))
    status: Mapped[ReplyStatus] = mapped_column(_enum(ReplyStatus), default=ReplyStatus.DRAFT)

    # Human review
    reviewed_by: Mapped[str | None] = mapped_column(String(120))
    review_note: Mapped[str | None] = mapped_column(Text)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    ticket: Mapped[Ticket] = relationship(back_populates="replies")


class KBArticle(Base):
    """Help article. The text lives here; its embedding will live in Chroma (Phase 5)."""

    __tablename__ = "kb_articles"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text)
    category: Mapped[Category] = mapped_column(_enum(Category), index=True)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
