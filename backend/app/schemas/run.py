import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from app.models.enums import AgentName, ExecutionStatus, RunStatus
from app.schemas.common import ORMModel


class AgentExecutionRead(ORMModel):
    id: uuid.UUID
    run_id: uuid.UUID
    agent_name: AgentName
    step_order: int
    attempt: int
    status: ExecutionStatus
    model: str
    prompt_version: str
    input_json: dict[str, Any] | None
    output_json: dict[str, Any] | None
    input_tokens: int
    output_tokens: int
    cost_usd: Decimal | None
    latency_ms: int | None
    error: str | None
    created_at: datetime
    finished_at: datetime | None


class RunRead(ORMModel):
    id: uuid.UUID
    ticket_id: uuid.UUID
    status: RunStatus
    mode: str
    started_at: datetime | None
    finished_at: datetime | None
    duration_ms: int | None
    total_input_tokens: int
    total_output_tokens: int
    total_cost_usd: Decimal | None
    error: str | None
    created_at: datetime


class RunDetail(RunRead):
    executions: list[AgentExecutionRead]
