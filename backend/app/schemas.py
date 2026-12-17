"""API request/response shapes (Pydantic).

- *Create / *Update = what the client may SEND (validated automatically → 422 on bad input).
- *Read / *Public   = what the API RETURNS. `from_attributes=True` lets Pydantic
  read straight from a SQLAlchemy object.

Field length limits mirror the column sizes in models.py.
"""

from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field

from app.models import (
    Category,
    Priority,
    ReplySource,
    ReplyStatus,
    ReviewVerdict,
    Sentiment,
    TicketStatus,
)

NAME_MAX = 120
SUBJECT_MAX = 200
TEXT_MAX = 20_000
TITLE_MAX = 200
TAG_MAX = 50


def _as_utc(value: datetime) -> datetime:
    """SQLite stores datetimes without a timezone. We always save UTC, so mark
    them as UTC again; the JSON then ends in "+00:00" and browsers convert it
    to the user's local time correctly."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)


UTCDateTime = Annotated[datetime, AfterValidator(_as_utc)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseModel):
    """Paginated list response."""

    items: list[T]
    total: int
    limit: int
    offset: int


# --- Tickets ---------------------------------------------------------------


class TicketCreate(BaseModel):
    """Submitted by the customer portal."""

    customer_name: str = Field(min_length=1, max_length=NAME_MAX)
    customer_email: EmailStr
    subject: str = Field(min_length=1, max_length=SUBJECT_MAX)
    message: str = Field(min_length=1, max_length=TEXT_MAX)


class TicketCreated(ORMModel):
    """Returned to the customer right after submitting (contains their status-link id)."""

    id: str
    status: TicketStatus
    created_at: UTCDateTime


class TicketRead(ORMModel):
    """Full ticket, for the support dashboard."""

    id: str
    customer_name: str
    customer_email: str
    subject: str
    message: str
    status: TicketStatus
    category: Category | None
    priority: Priority | None
    sentiment: Sentiment | None
    created_at: UTCDateTime
    updated_at: UTCDateTime


class ReplyRead(ORMModel):
    id: str
    ticket_id: str
    body: str
    source: ReplySource
    status: ReplyStatus
    reviewed_by: str | None
    review_note: str | None
    sent_at: UTCDateTime | None
    # AI drafts only (null for human replies)
    run_id: str | None
    confidence: float | None
    cited_article_ids: list[int] | None
    review_verdict: ReviewVerdict | None
    review_issues: list[str] | None
    created_at: UTCDateTime
    updated_at: UTCDateTime


class TicketDetail(TicketRead):
    """Ticket + all its replies (newest first)."""

    replies: list[ReplyRead]


class TicketPublic(BaseModel):
    """What the CUSTOMER sees on their status page. No drafts, no internal notes."""

    id: str
    subject: str
    status: TicketStatus
    created_at: UTCDateTime
    reply: str | None  # only the SENT reply
    replied_at: UTCDateTime | None


# --- Replies ----------------------------------------------------------------


class ReplyCreate(BaseModel):
    """A support agent writes a reply by hand (AI drafts arrive in Phase 5)."""

    body: str = Field(min_length=1, max_length=TEXT_MAX)


class ReplyUpdate(BaseModel):
    body: str = Field(min_length=1, max_length=TEXT_MAX)


class ReplySend(BaseModel):
    reviewed_by: str = Field(min_length=1, max_length=NAME_MAX)


class ReplyReject(BaseModel):
    reviewed_by: str = Field(min_length=1, max_length=NAME_MAX)
    review_note: str = Field(min_length=1, max_length=TEXT_MAX)


# --- Knowledge base -------------------------------------------------------------


class KBArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=TITLE_MAX)
    content: str = Field(min_length=1, max_length=TEXT_MAX)
    category: Category
    tags: list[str] = Field(default_factory=list)


class KBArticleUpdate(BaseModel):
    """Partial update: only fields you send are changed."""

    title: str | None = Field(default=None, min_length=1, max_length=TITLE_MAX)
    content: str | None = Field(default=None, min_length=1, max_length=TEXT_MAX)
    category: Category | None = None
    tags: list[str] | None = None


class KBArticleRead(ORMModel):
    id: int
    title: str
    content: str
    category: Category
    tags: list[str]
    created_at: UTCDateTime
    updated_at: UTCDateTime
