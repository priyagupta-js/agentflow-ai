from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import text

from app.api.deps import SessionDep, SettingsDep

router = APIRouter(tags=["health"])


class HealthRead(BaseModel):
    status: str
    env: str
    version: str
    database: str
    pipeline_mode: str


@router.get("/health", response_model=HealthRead)
async def health(session: SessionDep, settings: SettingsDep) -> HealthRead:
    try:
        await session.execute(text("SELECT 1"))
        database = "ok"
    except Exception:
        database = "unavailable"
    return HealthRead(
        status="ok" if database == "ok" else "degraded",
        env=settings.app_env,
        version=settings.app_version,
        database=database,
        pipeline_mode=settings.pipeline.mode,
    )
