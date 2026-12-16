"""Shared route dependencies."""

from typing import Annotated

from fastapi import Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db

# `db: DB` in a route = "give me a database session for this request"
DB = Annotated[Session, Depends(get_db)]


class Pagination:
    """`page: Paging` in a route reads ?limit=&offset= with defaults from settings."""

    def __init__(
        self,
        limit: Annotated[int | None, Query(ge=1)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ) -> None:
        settings = get_settings()
        self.limit = limit or settings.default_page_size
        if self.limit > settings.max_page_size:
            raise HTTPException(422, f"limit must be <= {settings.max_page_size}")
        self.offset = offset


Paging = Annotated[Pagination, Depends()]
