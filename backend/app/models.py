"""Database tables (SQLAlchemy models).

A model describes how data is STORED. What the API accepts/returns is described
separately in schemas.py — so internal fields never leak by accident.
"""

import uuid
from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import JSON, DateTime, Enum, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import AgentName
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


class RunStatus(StrEnum):
    QUEUED = "queued"  # created, background task not started yet
    RUNNING = "running"
    COMPLETED = "completed"  # finished; the outcome is on the ticket (pending_review / escalated)
    FAILED = "failed"  # a step errored; `error` says why


class StepStatus(StrEnum):
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    SKIPPED = "skipped"  # e.g. Resolver skipped because no article passed the score threshold


class ReviewVerdict(StrEnum):
    PASS = "pass"
    ESCALATE = "escalate"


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
    # ...and many pipeline runs (first run on submit, more with "Run again")
    runs: Mapped[list["PipelineRun"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", order_by="PipelineRun.created_at.desc()"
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

    # AI drafts only (source=ai): where it came from and what the agents said about it
    run_id: Mapped[str | None] = mapped_column(ForeignKey("pipeline_runs.id"))
    confidence: Mapped[float | None] = mapped_column(Float)  # Resolver's self-rated 0..1
    cited_article_ids: Mapped[list[int] | None] = mapped_column(JSON)
    review_verdict: Mapped[ReviewVerdict | None] = mapped_column(_enum(ReviewVerdict))
    review_issues: Mapped[list[str] | None] = mapped_column(JSON)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    ticket: Mapped[Ticket] = relationship(back_populates="replies")


class PipelineRun(Base):
    """One execution of the 4-agent pipeline for a ticket."""

    __tablename__ = "pipeline_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    ticket_id: Mapped[str] = mapped_column(ForeignKey("tickets.id"), index=True)
    status: Mapped[RunStatus] = mapped_column(_enum(RunStatus), default=RunStatus.QUEUED, index=True)
    llm_mode: Mapped[str] = mapped_column(String(10))  # "live" or "mock", so mock runs are obvious later
    error: Mapped[str | None] = mapped_column(Text)

    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    ticket: Mapped[Ticket] = relationship(back_populates="runs")
    steps: Mapped[list["AgentStep"]] = relationship(
        back_populates="run", cascade="all, delete-orphan", order_by="AgentStep.position"
    )


class AgentStep(Base):
    """What one agent did in one run: input, output, model, cost, time. This is the
    "observability" log the dashboard timeline shows, and how you debug a bad answer."""

    __tablename__ = "agent_steps"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    run_id: Mapped[str] = mapped_column(ForeignKey("pipeline_runs.id"), index=True)
    position: Mapped[int]  # 1..4, order in the pipeline
    agent: Mapped[AgentName] = mapped_column(_enum(AgentName))
    status: Mapped[StepStatus] = mapped_column(_enum(StepStatus), default=StepStatus.RUNNING)

    model: Mapped[str | None] = mapped_column(String(120))
    input: Mapped[dict | None] = mapped_column(JSON)  # what the agent was given
    output: Mapped[dict | None] = mapped_column(JSON)  # validated JSON it returned
    reasoning: Mapped[str | None] = mapped_column(Text)  # model's thinking, if reasoning was on
    input_tokens: Mapped[int] = mapped_column(default=0)
    output_tokens: Mapped[int] = mapped_column(default=0)
    latency_ms: Mapped[int] = mapped_column(default=0)
    attempts: Mapped[int] = mapped_column(default=0)  # >1 means the JSON had to be repaired
    error: Mapped[str | None] = mapped_column(Text)

    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    run: Mapped[PipelineRun] = relationship(back_populates="steps")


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
