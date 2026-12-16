"""Reply endpoints: the human review actions."""

from fastapi import APIRouter

from app.routes.deps import DB
from app.schemas import ReplyRead, ReplyReject, ReplySend, ReplyUpdate
from app.services import replies as reply_service

router = APIRouter(prefix="/replies", tags=["replies"])


@router.patch("/{reply_id}", response_model=ReplyRead)
def edit_reply(reply_id: str, data: ReplyUpdate, db: DB):
    return reply_service.update_reply(db, reply_id, data)


@router.post("/{reply_id}/send", response_model=ReplyRead)
def send_reply(reply_id: str, data: ReplySend, db: DB):
    return reply_service.send_reply(db, reply_id, data)


@router.post("/{reply_id}/reject", response_model=ReplyRead)
def reject_reply(reply_id: str, data: ReplyReject, db: DB):
    return reply_service.reject_reply(db, reply_id, data)
