from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.models.enums import TicketCategory
from app.models.limits import KB_CONTENT_MAX, KB_TAG_MAX, KB_TAGS_MAX_COUNT, KB_TITLE_MAX
from app.schemas.common import ORMModel

Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=KB_TAG_MAX)]


class KBArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=KB_TITLE_MAX)
    content: str = Field(min_length=1, max_length=KB_CONTENT_MAX)
    category: TicketCategory
    tags: list[Tag] = Field(default_factory=list, max_length=KB_TAGS_MAX_COUNT)


class KBArticleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=KB_TITLE_MAX)
    content: str | None = Field(default=None, min_length=1, max_length=KB_CONTENT_MAX)
    category: TicketCategory | None = None
    tags: list[Tag] | None = Field(default=None, max_length=KB_TAGS_MAX_COUNT)


class KBArticleRead(ORMModel):
    id: int
    title: str
    content: str
    category: TicketCategory
    tags: list[str]
    created_at: datetime
    updated_at: datetime


class KBSearchHit(BaseModel):
    article: KBArticleRead
    score: float = Field(description="Relevance (higher is better; negated BM25)")
    snippet: str = Field(description="Matching excerpt with highlight markers from settings")
