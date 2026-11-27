import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.models import Ticket
from app.repositories import RunRepository, TicketRepository
from app.schemas.common import Page, PaginationParams
from app.schemas.ticket import TicketCreate, TicketFilters, TicketRead, TicketUpdate


class TicketService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.tickets = TicketRepository(session)
        self.runs = RunRepository(session)

    async def get_or_404(self, ticket_id: uuid.UUID) -> Ticket:
        ticket = await self.tickets.get(ticket_id)
        if ticket is None:
            raise NotFoundError(f"Ticket {ticket_id} not found")
        return ticket

    async def create(self, data: TicketCreate) -> Ticket:
        ticket = await self.tickets.add(Ticket(**data.model_dump()))
        await self.session.commit()
        return ticket

    async def list_page(self, filters: TicketFilters, page: PaginationParams) -> Page[TicketRead]:
        items, total = await self.tickets.list_page(filters, page.limit, page.offset)
        return Page[TicketRead](
            items=[TicketRead.model_validate(t) for t in items],
            total=total,
            limit=page.limit,
            offset=page.offset,
        )

    async def update(self, ticket_id: uuid.UUID, data: TicketUpdate) -> Ticket:
        ticket = await self.get_or_404(ticket_id)
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(ticket, field, value)
        await self.session.commit()
        await self.session.refresh(ticket)
        return ticket

    async def delete(self, ticket_id: uuid.UUID) -> None:
        ticket = await self.get_or_404(ticket_id)
        if await self.runs.get_active_for_ticket(ticket_id):
            raise ConflictError("Cannot delete a ticket while a pipeline run is in progress")
        await self.tickets.delete(ticket)
        await self.session.commit()
