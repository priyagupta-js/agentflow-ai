import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.models import AgentExecution, PipelineRun
from app.models.enums import ACTIVE_RUN_STATUSES, AgentName, ExecutionStatus, RunStatus
from app.repositories.base import BaseRepository


class RunRepository(BaseRepository[PipelineRun]):
    model = PipelineRun

    async def get_with_executions(self, run_id: uuid.UUID) -> PipelineRun | None:
        stmt = (
            select(PipelineRun)
            .where(PipelineRun.id == run_id)
            .options(selectinload(PipelineRun.executions))
        )
        return await self.session.scalar(stmt)

    async def list_for_ticket(self, ticket_id: uuid.UUID) -> list[PipelineRun]:
        stmt = (
            select(PipelineRun)
            .where(PipelineRun.ticket_id == ticket_id)
            .order_by(PipelineRun.created_at.desc())
        )
        return list((await self.session.scalars(stmt)).all())

    async def get_active_for_ticket(self, ticket_id: uuid.UUID) -> PipelineRun | None:
        stmt = select(PipelineRun).where(
            PipelineRun.ticket_id == ticket_id, PipelineRun.status.in_(ACTIVE_RUN_STATUSES)
        )
        return await self.session.scalar(stmt.limit(1))

    async def stats(self) -> dict[str, int | float | Decimal | None]:
        row = (
            await self.session.execute(
                select(
                    func.count(PipelineRun.id),
                    func.count(PipelineRun.id).filter(PipelineRun.status == RunStatus.FAILED),
                    func.avg(PipelineRun.duration_ms),
                    func.coalesce(func.sum(PipelineRun.total_input_tokens), 0),
                    func.coalesce(func.sum(PipelineRun.total_output_tokens), 0),
                    func.sum(PipelineRun.total_cost_usd),
                )
            )
        ).one()
        return {
            "runs_total": row[0],
            "runs_failed": row[1],
            "avg_run_latency_ms": row[2],
            "total_input_tokens": row[3],
            "total_output_tokens": row[4],
            "total_cost_usd": row[5],
        }


class ExecutionRepository(BaseRepository[AgentExecution]):
    model = AgentExecution

    async def list_page(
        self, agent_name: AgentName | None, limit: int, offset: int
    ) -> tuple[list[AgentExecution], int]:
        stmt = select(AgentExecution).order_by(AgentExecution.created_at.desc())
        if agent_name:
            stmt = stmt.where(AgentExecution.agent_name == agent_name)
        return await self._paginate(stmt, limit, offset)

    async def next_step_order(self, run_id: uuid.UUID) -> int:
        current = await self.session.scalar(
            select(func.max(AgentExecution.step_order)).where(AgentExecution.run_id == run_id)
        )
        return (current or 0) + 1

    async def stats_by_agent(self) -> list[tuple[AgentName, int, int, float, float, float]]:
        rows = await self.session.execute(
            select(
                AgentExecution.agent_name,
                func.count(AgentExecution.id),
                func.count(AgentExecution.id).filter(
                    AgentExecution.status == ExecutionStatus.FAILED
                ),
                func.avg(AgentExecution.latency_ms),
                func.avg(AgentExecution.input_tokens),
                func.avg(AgentExecution.output_tokens),
            ).group_by(AgentExecution.agent_name)
        )
        return list(rows.all())
