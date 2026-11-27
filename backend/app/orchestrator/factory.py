from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import Settings
from app.core.errors import AppError
from app.orchestrator.base import Orchestrator
from app.orchestrator.mock import MockOrchestrator


class PipelineModeUnavailableError(AppError):
    status_code = 501
    code = "pipeline_mode_unavailable"


def get_orchestrator(
    settings: Settings, sessionmaker: async_sessionmaker[AsyncSession]
) -> Orchestrator:
    """Pick the implementation from `pipeline.mode` in config/agents.yaml."""
    if settings.pipeline.mode == "mock":
        return MockOrchestrator(sessionmaker, settings)
    raise PipelineModeUnavailableError(
        f"Pipeline mode '{settings.pipeline.mode}' is not implemented yet (Phase 5)"
    )
