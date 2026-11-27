import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, status

from app.api.deps import (
    OrchestratorDep,
    PaginationDep,
    ResponseServiceDep,
    RunServiceDep,
    SettingsDep,
    TicketServiceDep,
)
from app.models.enums import Priority, TicketCategory, TicketStatus
from app.schemas.common import Page
from app.schemas.response import AIResponseRead
from app.schemas.run import RunRead
from app.schemas.ticket import TicketCreate, TicketFilters, TicketRead, TicketUpdate

router = APIRouter(prefix="/tickets", tags=["tickets"])


@router.post("", response_model=TicketRead, status_code=status.HTTP_201_CREATED)
async def create_ticket(data: TicketCreate, service: TicketServiceDep) -> TicketRead:
    return TicketRead.model_validate(await service.create(data))


@router.get("", response_model=Page[TicketRead])
async def list_tickets(
    service: TicketServiceDep,
    page: PaginationDep,
    status_: Annotated[TicketStatus | None, Query(alias="status")] = None,
    priority: Priority | None = None,
    category: TicketCategory | None = None,
    q: Annotated[str | None, Query(description="Search subject, body, customer")] = None,
) -> Page[TicketRead]:
    filters = TicketFilters(status=status_, priority=priority, category=category, q=q)
    return await service.list_page(filters, page)


@router.get("/{ticket_id}", response_model=TicketRead)
async def get_ticket(ticket_id: uuid.UUID, service: TicketServiceDep) -> TicketRead:
    return TicketRead.model_validate(await service.get_or_404(ticket_id))


@router.patch("/{ticket_id}", response_model=TicketRead)
async def update_ticket(
    ticket_id: uuid.UUID, data: TicketUpdate, service: TicketServiceDep
) -> TicketRead:
    return TicketRead.model_validate(await service.update(ticket_id, data))


@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_ticket(ticket_id: uuid.UUID, service: TicketServiceDep) -> None:
    await service.delete(ticket_id)


@router.post(
    "/{ticket_id}/runs",
    response_model=RunRead,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Trigger the multi-agent pipeline",
)
async def trigger_run(
    ticket_id: uuid.UUID,
    service: RunServiceDep,
    orchestrator: OrchestratorDep,
    settings: SettingsDep,
    background_tasks: BackgroundTasks,
) -> RunRead:
    run = await service.trigger(ticket_id, mode=settings.pipeline.mode)
    background_tasks.add_task(orchestrator.run, run.id)
    return RunRead.model_validate(run)


@router.get("/{ticket_id}/runs", response_model=list[RunRead])
async def list_ticket_runs(ticket_id: uuid.UUID, service: RunServiceDep) -> list[RunRead]:
    return [RunRead.model_validate(r) for r in await service.list_for_ticket(ticket_id)]


@router.get("/{ticket_id}/responses", response_model=list[AIResponseRead])
async def list_ticket_responses(
    ticket_id: uuid.UUID, service: ResponseServiceDep
) -> list[AIResponseRead]:
    return [AIResponseRead.model_validate(r) for r in await service.list_for_ticket(ticket_id)]
