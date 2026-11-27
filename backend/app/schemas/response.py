import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.enums import QAVerdict, ResponseStatus
from app.models.limits import BODY_MAX, NAME_MAX, REVIEW_NOTE_MAX
from app.schemas.common import ORMModel


class AIResponseRead(ORMModel):
    id: uuid.UUID
    ticket_id: uuid.UUID
    run_id: uuid.UUID | None
    version: int
    draft_body: str
    final_body: str | None
    confidence: float | None
    qa_verdict: QAVerdict | None
    qa_scores_json: dict[str, Any] | None
    cited_article_ids: list[int]
    status: ResponseStatus
    reviewed_by: str | None
    review_note: str | None
    reviewed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class AIResponseUpdate(BaseModel):
    """Human edit of a pending draft (stored as final_body; the AI draft is kept)."""

    final_body: str = Field(min_length=1, max_length=BODY_MAX)


class ApproveRequest(BaseModel):
    reviewed_by: str = Field(min_length=1, max_length=NAME_MAX)
    final_body: str | None = Field(default=None, min_length=1, max_length=BODY_MAX)
    review_note: str | None = Field(default=None, max_length=REVIEW_NOTE_MAX)


class RejectRequest(BaseModel):
    reviewed_by: str = Field(min_length=1, max_length=NAME_MAX)
    review_note: str = Field(min_length=1, max_length=REVIEW_NOTE_MAX)
