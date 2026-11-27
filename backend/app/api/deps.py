from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.errors import InvalidRequestError
from app.orchestrator.base import Orchestrator
from app.orchestrator.factory import get_orchestrator
from app.schemas.common import PaginationParams
from app.services.kb import KBService
from app.services.metrics import MetricsService
from app.services.responses import ResponseService
from app.services.runs import RunService
from app.services.tickets import TicketService

SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_sessionmaker(request: Request) -> async_sessionmaker[AsyncSession]:
    return request.app.state.sessionmaker


SessionmakerDep = Annotated[async_sessionmaker[AsyncSession], Depends(get_sessionmaker)]


async def get_session(sessionmaker: SessionmakerDep) -> AsyncIterator[AsyncSession]:
    async with sessionmaker() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


def get_pagination(
    settings: SettingsDep,
    limit: Annotated[int | None, Query(ge=1, description="Page size")] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PaginationParams:
    size = limit or settings.default_page_size
    if size > settings.max_page_size:
        raise InvalidRequestError(
            f"limit must be <= {settings.max_page_size}",
            details={"max_page_size": settings.max_page_size},
        )
    return PaginationParams(limit=size, offset=offset)


PaginationDep = Annotated[PaginationParams, Depends(get_pagination)]


def get_ticket_service(session: SessionDep) -> TicketService:
    return TicketService(session)


def get_run_service(session: SessionDep) -> RunService:
    return RunService(session)


def get_response_service(session: SessionDep) -> ResponseService:
    return ResponseService(session)


def get_kb_service(session: SessionDep, settings: SettingsDep) -> KBService:
    return KBService(session, settings)


def get_metrics_service(session: SessionDep) -> MetricsService:
    return MetricsService(session)


def get_orchestrator_dep(settings: SettingsDep, sessionmaker: SessionmakerDep) -> Orchestrator:
    return get_orchestrator(settings, sessionmaker)


TicketServiceDep = Annotated[TicketService, Depends(get_ticket_service)]
RunServiceDep = Annotated[RunService, Depends(get_run_service)]
ResponseServiceDep = Annotated[ResponseService, Depends(get_response_service)]
KBServiceDep = Annotated[KBService, Depends(get_kb_service)]
MetricsServiceDep = Annotated[MetricsService, Depends(get_metrics_service)]
OrchestratorDep = Annotated[Orchestrator, Depends(get_orchestrator_dep)]
