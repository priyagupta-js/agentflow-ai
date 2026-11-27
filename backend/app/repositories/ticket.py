from sqlalchemy import func, or_, select

from app.models import Ticket
from app.models.enums import TicketStatus
from app.repositories.base import BaseRepository
from app.schemas.ticket import TicketFilters


class TicketRepository(BaseRepository[Ticket]):
    model = Ticket

    async def list_page(
        self, filters: TicketFilters, limit: int, offset: int
    ) -> tuple[list[Ticket], int]:
        stmt = select(Ticket).order_by(Ticket.created_at.desc())
        if filters.status:
            stmt = stmt.where(Ticket.status == filters.status)
        if filters.priority:
            stmt = stmt.where(Ticket.priority == filters.priority)
        if filters.category:
            stmt = stmt.where(Ticket.category == filters.category)
        if filters.q:
            pattern = f"%{filters.q}%"
            stmt = stmt.where(
                or_(
                    Ticket.subject.ilike(pattern),
                    Ticket.body.ilike(pattern),
                    Ticket.customer_email.ilike(pattern),
                    Ticket.customer_name.ilike(pattern),
                )
            )
        return await self._paginate(stmt, limit, offset)

    async def count_by_status(self) -> dict[TicketStatus, int]:
        rows = await self.session.execute(
            select(Ticket.status, func.count()).group_by(Ticket.status)
        )
        return {status: count for status, count in rows.all()}
