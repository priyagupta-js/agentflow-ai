from decimal import Decimal

from pydantic import BaseModel

from app.models.enums import AgentName


class MetricsOverview(BaseModel):
    total_tickets: int
    tickets_by_status: dict[str, int]
    pending_approval: int
    escalated: int
    responses_reviewed: int
    approval_rate: float | None  # approved / (approved + rejected)
    runs_total: int
    runs_failed: int
    avg_run_latency_ms: float | None
    total_input_tokens: int
    total_output_tokens: int
    total_cost_usd: Decimal | None


class AgentStats(BaseModel):
    agent_name: AgentName
    executions: int
    failures: int
    avg_latency_ms: float | None
    avg_input_tokens: float | None
    avg_output_tokens: float | None
