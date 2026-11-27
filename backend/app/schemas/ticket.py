import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import (
    Priority,
    Sentiment,
    TicketCategory,
    TicketChannel,
    TicketStatus,
    Urgency,
)
from app.models.limits import BODY_MAX, NAME_MAX, SUBJECT_MAX
from app.schemas.common import ORMModel


class TicketCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=SUBJECT_MAX)
    body: str = Field(min_length=1, max_length=BODY_MAX)
    customer_name: str = Field(min_length=1, max_length=NAME_MAX)
    customer_email: EmailStr
    channel: TicketChannel = TicketChannel.WEB


class TicketUpdate(BaseModel):
    """Partial update. Only provided fields change."""

    subject: str | None = Field(default=None, min_length=1, max_length=SUBJECT_MAX)
    body: str | None = Field(default=None, min_length=1, max_length=BODY_MAX)
    customer_name: str | None = Field(default=None, min_length=1, max_length=NAME_MAX)
    customer_email: EmailStr | None = None
    channel: TicketChannel | None = None
    status: TicketStatus | None = None
    category: TicketCategory | None = None
    priority: Priority | None = None
    urgency: Urgency | None = None
    sentiment: Sentiment | None = None


class TicketFilters(BaseModel):
    status: TicketStatus | None = None
    priority: Priority | None = None
    category: TicketCategory | None = None
    q: str | None = None


class TicketRead(ORMModel):
    id: uuid.UUID
    subject: str
    body: str
    customer_name: str
    customer_email: str
    channel: TicketChannel
    status: TicketStatus
    category: TicketCategory | None
    priority: Priority | None
    urgency: Urgency | None
    sentiment: Sentiment | None
    created_at: datetime
    updated_at: datetime
