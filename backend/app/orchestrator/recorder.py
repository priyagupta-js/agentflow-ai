"""Persists each agent step to `agent_executions` and rolls usage up to the run.

Shared by the mock orchestrator (Phase 3) and the live one (Phase 5).
"""

import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.base import utcnow
from app.llm.pricing import calculate_cost
from app.models import AgentExecution, PipelineRun
from app.models.enums import AgentName, ExecutionStatus
from app.repositories import ExecutionRepository


@dataclass
class StepResult:
    output: dict[str, Any]
    input_tokens: int
    output_tokens: int


class StepRecorder:
    def __init__(self, session: AsyncSession, settings: Settings, run: PipelineRun) -> None:
        self.session = session
        self.settings = settings
        self.run = run
        self.executions = ExecutionRepository(session)

    async def record(
        self,
        agent: AgentName,
        step_input: dict[str, Any],
        step: Callable[[], Awaitable[StepResult]],
        attempt: int = 1,
    ) -> dict[str, Any]:
        agent_cfg = self.settings.agents[agent.value]
        execution = await self.executions.add(
            AgentExecution(
                run_id=self.run.id,
                agent_name=agent,
                step_order=await self.executions.next_step_order(self.run.id),
                attempt=attempt,
                status=ExecutionStatus.RUNNING,
                model=agent_cfg.model,
                prompt_version=agent_cfg.prompt_version,
                input_json=step_input,
            )
        )
        await self.session.commit()  # make the running step visible to pollers

        started = time.perf_counter()
        try:
            result = await step()
        except Exception as exc:
            execution.status = ExecutionStatus.FAILED
            execution.error = f"{type(exc).__name__}: {exc}"
            execution.latency_ms = int((time.perf_counter() - started) * 1000)
            execution.finished_at = utcnow()
            await self.session.commit()
            raise

        cost = calculate_cost(
            agent_cfg.model, result.input_tokens, result.output_tokens, self.settings.pricing
        )
        execution.status = ExecutionStatus.SUCCEEDED
        execution.output_json = result.output
        execution.input_tokens = result.input_tokens
        execution.output_tokens = result.output_tokens
        execution.cost_usd = cost
        execution.latency_ms = int((time.perf_counter() - started) * 1000)
        execution.finished_at = utcnow()

        self.run.total_input_tokens += result.input_tokens
        self.run.total_output_tokens += result.output_tokens
        if cost is not None:
            self.run.total_cost_usd = (self.run.total_cost_usd or 0) + cost
        await self.session.commit()
        return result.output
