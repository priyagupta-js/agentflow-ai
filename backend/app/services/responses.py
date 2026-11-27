import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.db.base import utcnow
from app.models import AIResponse
from app.models.enums import ResponseStatus, TicketStatus
from app.repositories import ResponseRepository
from app.schemas.common import Page, PaginationParams
from app.schemas.response import AIResponseRead, AIResponseUpdate, ApproveRequest, RejectRequest
from app.services.tickets import TicketService


class ResponseService:
    """Human-in-the-loop review of AI drafts. Nothing is ever sent automatically (ADR-008)."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.responses = ResponseRepository(session)
        self.tickets = TicketService(session)

    async def get_or_404(self, response_id: uuid.UUID) -> AIResponse:
        response = await self.responses.get(response_id)
        if response is None:
            raise NotFoundError(f"Response {response_id} not found")
        return response

    async def list_page(
        self, status: ResponseStatus | None, page: PaginationParams
    ) -> Page[AIResponseRead]:
        items, total = await self.responses.list_page(status, page.limit, page.offset)
        return Page[AIResponseRead](
            items=[AIResponseRead.model_validate(r) for r in items],
            total=total,
            limit=page.limit,
            offset=page.offset,
        )

    async def list_for_ticket(self, ticket_id: uuid.UUID) -> list[AIResponse]:
        await self.tickets.get_or_404(ticket_id)
        return await self.responses.list_for_ticket(ticket_id)

    async def _get_pending(self, response_id: uuid.UUID) -> AIResponse:
        response = await self.get_or_404(response_id)
        if response.status != ResponseStatus.PENDING_APPROVAL:
            raise ConflictError(
                f"Response is already {response.status.value}",
                details={"status": response.status.value},
            )
        return response

    async def edit(self, response_id: uuid.UUID, data: AIResponseUpdate) -> AIResponse:
        response = await self._get_pending(response_id)
        response.final_body = data.final_body
        await self.session.commit()
        await self.session.refresh(response)
        return response

    async def approve(self, response_id: uuid.UUID, data: ApproveRequest) -> AIResponse:
        response = await self._get_pending(response_id)
        response.final_body = data.final_body or response.final_body or response.draft_body
        response.status = ResponseStatus.APPROVED
        response.reviewed_by = data.reviewed_by
        response.review_note = data.review_note
        response.reviewed_at = utcnow()

        ticket = await self.tickets.get_or_404(response.ticket_id)
        ticket.status = TicketStatus.RESOLVED
        await self.session.commit()
        await self.session.refresh(response)
        return response

    async def reject(self, response_id: uuid.UUID, data: RejectRequest) -> AIResponse:
        response = await self._get_pending(response_id)
        response.status = ResponseStatus.REJECTED
        response.reviewed_by = data.reviewed_by
        response.review_note = data.review_note
        response.reviewed_at = utcnow()

        ticket = await self.tickets.get_or_404(response.ticket_id)
        ticket.status = TicketStatus.REJECTED  # can be re-run via POST /tickets/{id}/runs
        await self.session.commit()
        await self.session.refresh(response)
        return response
