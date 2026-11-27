import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.models import PipelineRun
from app.models.enums import AgentName, RunStatus, TicketStatus
from app.repositories import ExecutionRepository, RunRepository
from app.schemas.common import Page, PaginationParams
from app.schemas.run import AgentExecutionRead
from app.services.tickets import TicketService


class RunService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.runs = RunRepository(session)
        self.executions = ExecutionRepository(session)
        self.tickets = TicketService(session)

    async def trigger(self, ticket_id: uuid.UUID, mode: str) -> PipelineRun:
        """Create a queued run. The caller schedules the orchestrator in the background."""
        ticket = await self.tickets.get_or_404(ticket_id)
        if await self.runs.get_active_for_ticket(ticket_id):
            raise ConflictError("A pipeline run is already in progress for this ticket")

        run = await self.runs.add(
            PipelineRun(ticket_id=ticket.id, status=RunStatus.QUEUED, mode=mode)
        )
        ticket.status = TicketStatus.PROCESSING
        await self.session.commit()
        await self.session.refresh(run)
        return run

    async def get_detail(self, run_id: uuid.UUID) -> PipelineRun:
        run = await self.runs.get_with_executions(run_id)
        if run is None:
            raise NotFoundError(f"Run {run_id} not found")
        return run

    async def list_for_ticket(self, ticket_id: uuid.UUID) -> list[PipelineRun]:
        await self.tickets.get_or_404(ticket_id)
        return await self.runs.list_for_ticket(ticket_id)

    async def list_executions(
        self, agent_name: AgentName | None, page: PaginationParams
    ) -> Page[AgentExecutionRead]:
        items, total = await self.executions.list_page(agent_name, page.limit, page.offset)
        return Page[AgentExecutionRead](
            items=[AgentExecutionRead.model_validate(e) for e in items],
            total=total,
            limit=page.limit,
            offset=page.offset,
        )
