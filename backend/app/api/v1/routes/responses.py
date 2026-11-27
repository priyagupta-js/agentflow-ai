import uuid
from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import PaginationDep, ResponseServiceDep
from app.models.enums import ResponseStatus
from app.schemas.common import Page
from app.schemas.response import AIResponseRead, AIResponseUpdate, ApproveRequest, RejectRequest

router = APIRouter(prefix="/responses", tags=["responses"])


@router.get("", response_model=Page[AIResponseRead], summary="Approval queue / all drafts")
async def list_responses(
    service: ResponseServiceDep,
    page: PaginationDep,
    status_: Annotated[ResponseStatus | None, Query(alias="status")] = None,
) -> Page[AIResponseRead]:
    return await service.list_page(status_, page)


@router.get("/{response_id}", response_model=AIResponseRead)
async def get_response(response_id: uuid.UUID, service: ResponseServiceDep) -> AIResponseRead:
    return AIResponseRead.model_validate(await service.get_or_404(response_id))


@router.patch("/{response_id}", response_model=AIResponseRead, summary="Edit a pending draft")
async def edit_response(
    response_id: uuid.UUID, data: AIResponseUpdate, service: ResponseServiceDep
) -> AIResponseRead:
    return AIResponseRead.model_validate(await service.edit(response_id, data))


@router.post("/{response_id}/approve", response_model=AIResponseRead)
async def approve_response(
    response_id: uuid.UUID, data: ApproveRequest, service: ResponseServiceDep
) -> AIResponseRead:
    return AIResponseRead.model_validate(await service.approve(response_id, data))


@router.post("/{response_id}/reject", response_model=AIResponseRead)
async def reject_response(
    response_id: uuid.UUID, data: RejectRequest, service: ResponseServiceDep
) -> AIResponseRead:
    return AIResponseRead.model_validate(await service.reject(response_id, data))
