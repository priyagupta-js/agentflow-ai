from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import ResponseStatus, TicketStatus
from app.repositories import (
    ExecutionRepository,
    ResponseRepository,
    RunRepository,
    TicketRepository,
)
from app.schemas.metrics import AgentStats, MetricsOverview


class MetricsService:
    def __init__(self, session: AsyncSession) -> None:
        self.tickets = TicketRepository(session)
        self.runs = RunRepository(session)
        self.responses = ResponseRepository(session)
        self.executions = ExecutionRepository(session)

    async def overview(self) -> MetricsOverview:
        by_status = await self.tickets.count_by_status()
        response_counts = await self.responses.count_by_status()
        approved = response_counts.get(ResponseStatus.APPROVED, 0)
        rejected = response_counts.get(ResponseStatus.REJECTED, 0)
        reviewed = approved + rejected
        run_stats = await self.runs.stats()

        return MetricsOverview(
            total_tickets=sum(by_status.values()),
            tickets_by_status={s.value: by_status.get(s, 0) for s in TicketStatus},
            pending_approval=by_status.get(TicketStatus.PENDING_APPROVAL, 0),
            escalated=by_status.get(TicketStatus.ESCALATED, 0),
            responses_reviewed=reviewed,
            approval_rate=(approved / reviewed) if reviewed else None,
            **run_stats,  # type: ignore[arg-type]
        )

    async def agent_stats(self) -> list[AgentStats]:
        return [
            AgentStats(
                agent_name=name,
                executions=count,
                failures=failures,
                avg_latency_ms=avg_latency,
                avg_input_tokens=avg_in,
                avg_output_tokens=avg_out,
            )
            for name, count, failures, avg_latency, avg_in, avg_out in (
                await self.executions.stats_by_agent()
            )
        ]
