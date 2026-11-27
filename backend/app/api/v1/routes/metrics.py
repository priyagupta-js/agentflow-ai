from fastapi import APIRouter

from app.api.deps import MetricsServiceDep
from app.schemas.metrics import AgentStats, MetricsOverview

router = APIRouter(prefix="/metrics", tags=["metrics"])


@router.get("/overview", response_model=MetricsOverview)
async def metrics_overview(service: MetricsServiceDep) -> MetricsOverview:
    return await service.overview()


@router.get("/agents", response_model=list[AgentStats], summary="Per-agent latency/tokens/failures")
async def agent_metrics(service: MetricsServiceDep) -> list[AgentStats]:
    return await service.agent_stats()
