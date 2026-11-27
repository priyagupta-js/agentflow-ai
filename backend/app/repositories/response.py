import uuid

from sqlalchemy import func, select

from app.models import AIResponse
from app.models.enums import ResponseStatus
from app.repositories.base import BaseRepository


class ResponseRepository(BaseRepository[AIResponse]):
    model = AIResponse

    async def list_page(
        self, status: ResponseStatus | None, limit: int, offset: int
    ) -> tuple[list[AIResponse], int]:
        stmt = select(AIResponse).order_by(AIResponse.created_at.desc())
        if status:
            stmt = stmt.where(AIResponse.status == status)
        return await self._paginate(stmt, limit, offset)

    async def list_for_ticket(self, ticket_id: uuid.UUID) -> list[AIResponse]:
        stmt = (
            select(AIResponse)
            .where(AIResponse.ticket_id == ticket_id)
            .order_by(AIResponse.version.desc())
        )
        return list((await self.session.scalars(stmt)).all())

    async def next_version(self, ticket_id: uuid.UUID) -> int:
        current = await self.session.scalar(
            select(func.max(AIResponse.version)).where(AIResponse.ticket_id == ticket_id)
        )
        return (current or 0) + 1

    async def count_by_status(self) -> dict[ResponseStatus, int]:
        rows = await self.session.execute(
            select(AIResponse.status, func.count()).group_by(AIResponse.status)
        )
        return {status: count for status, count in rows.all()}
