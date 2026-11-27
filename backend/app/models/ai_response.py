import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, str_enum
from app.models.enums import QAVerdict, ResponseStatus
from app.models.limits import NAME_MAX

if TYPE_CHECKING:
    from app.models.ticket import Ticket


class AIResponse(TimestampMixin, Base):
    """AI-drafted reply awaiting (or after) human review."""

    __tablename__ = "ai_responses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    ticket_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("tickets.id", ondelete="CASCADE"), index=True
    )
    run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("pipeline_runs.id", ondelete="SET NULL"), index=True
    )
    version: Mapped[int] = mapped_column(Integer, default=1)
    draft_body: Mapped[str] = mapped_column(Text)
    final_body: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[float | None] = mapped_column(Float)
    qa_verdict: Mapped[QAVerdict | None] = mapped_column(str_enum(QAVerdict))
    qa_scores_json: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    cited_article_ids: Mapped[list[int]] = mapped_column(JSON, default=list)
    status: Mapped[ResponseStatus] = mapped_column(
        str_enum(ResponseStatus), default=ResponseStatus.PENDING_APPROVAL, index=True
    )
    reviewed_by: Mapped[str | None] = mapped_column(String(NAME_MAX))
    review_note: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    ticket: Mapped["Ticket"] = relationship(back_populates="responses")
