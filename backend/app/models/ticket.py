import uuid
from typing import TYPE_CHECKING

from sqlalchemy import String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, str_enum
from app.models.enums import (
    Priority,
    Sentiment,
    TicketCategory,
    TicketChannel,
    TicketStatus,
    Urgency,
)
from app.models.limits import EMAIL_MAX, NAME_MAX, SUBJECT_MAX

if TYPE_CHECKING:
    from app.models.ai_response import AIResponse
    from app.models.pipeline_run import PipelineRun


class Ticket(TimestampMixin, Base):
    __tablename__ = "tickets"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    subject: Mapped[str] = mapped_column(String(SUBJECT_MAX))
    body: Mapped[str] = mapped_column(Text)
    customer_name: Mapped[str] = mapped_column(String(NAME_MAX))
    customer_email: Mapped[str] = mapped_column(String(EMAIL_MAX), index=True)
    channel: Mapped[TicketChannel] = mapped_column(str_enum(TicketChannel))
    status: Mapped[TicketStatus] = mapped_column(
        str_enum(TicketStatus), default=TicketStatus.NEW, index=True
    )

    # Filled by the classification agent
    category: Mapped[TicketCategory | None] = mapped_column(str_enum(TicketCategory), index=True)
    priority: Mapped[Priority | None] = mapped_column(str_enum(Priority), index=True)
    urgency: Mapped[Urgency | None] = mapped_column(str_enum(Urgency))
    sentiment: Mapped[Sentiment | None] = mapped_column(str_enum(Sentiment))

    runs: Mapped[list["PipelineRun"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", passive_deletes=True
    )
    responses: Mapped[list["AIResponse"]] = relationship(
        back_populates="ticket", cascade="all, delete-orphan", passive_deletes=True
    )
