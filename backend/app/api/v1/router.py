from fastapi import APIRouter

from app.api.v1.routes import health, kb, metrics, responses, runs, tickets
from app.schemas.common import ErrorResponse

api_router = APIRouter(
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    }
)
for module in (health, tickets, runs, responses, kb, metrics):
    api_router.include_router(module.router)
