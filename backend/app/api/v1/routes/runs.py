import uuid

from fastapi import APIRouter

from app.api.deps import PaginationDep, RunServiceDep
from app.models.enums import AgentName
from app.schemas.common import Page
from app.schemas.run import AgentExecutionRead, RunDetail

router = APIRouter(tags=["runs"])


@router.get("/runs/{run_id}", response_model=RunDetail, summary="Run with its agent executions")
async def get_run(run_id: uuid.UUID, service: RunServiceDep) -> RunDetail:
    return RunDetail.model_validate(await service.get_detail(run_id))


@router.get(
    "/agent-executions",
    response_model=Page[AgentExecutionRead],
    summary="Recent agent executions across all runs",
)
async def list_agent_executions(
    service: RunServiceDep, page: PaginationDep, agent_name: AgentName | None = None
) -> Page[AgentExecutionRead]:
    return await service.list_executions(agent_name, page)
