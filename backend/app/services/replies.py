"""Reply business logic: the human-in-the-loop rules.

Lifecycle:  draft ──edit──► draft ──send──► sent
                  └────────reject──────────► rejected
Only one draft per ticket at a time; sent/rejected replies can't change.
"""

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.errors import ConflictError, NotFoundError
from app.models import Reply, ReplySource, ReplyStatus, TicketStatus
from app.schemas import ReplyCreate, ReplyReject, ReplySend, ReplyUpdate
from app.services.tickets import get_ticket


def get_reply(db: Session, reply_id: str) -> Reply:
    reply = db.get(Reply, reply_id)
    if reply is None:
        raise NotFoundError(f"Reply {reply_id} not found")
    return reply


def _require_draft(reply: Reply) -> None:
    if reply.status != ReplyStatus.DRAFT:
        raise ConflictError(f"Reply is already {reply.status.value}")


def create_reply(db: Session, ticket_id: str, data: ReplyCreate, source: ReplySource) -> Reply:
    ticket = get_ticket(db, ticket_id)
    if ticket.status == TicketStatus.SENT:
        raise ConflictError("This ticket already has a sent reply")
    if any(r.status == ReplyStatus.DRAFT for r in ticket.replies):
        raise ConflictError("This ticket already has a draft; edit it instead")

    reply = Reply(ticket_id=ticket.id, body=data.body, source=source)
    ticket.status = TicketStatus.PENDING_REVIEW
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply


def update_reply(db: Session, reply_id: str, data: ReplyUpdate) -> Reply:
    reply = get_reply(db, reply_id)
    _require_draft(reply)
    reply.body = data.body
    db.commit()
    db.refresh(reply)
    return reply


def send_reply(db: Session, reply_id: str, data: ReplySend) -> Reply:
    """'Send' = mark as sent so the customer sees it on their status page.
    (Real email delivery is out of scope.)"""
    reply = get_reply(db, reply_id)
    _require_draft(reply)
    reply.status = ReplyStatus.SENT
    reply.reviewed_by = data.reviewed_by
    reply.sent_at = datetime.now(UTC)
    reply.ticket.status = TicketStatus.SENT
    db.commit()
    db.refresh(reply)
    return reply


def reject_reply(db: Session, reply_id: str, data: ReplyReject) -> Reply:
    reply = get_reply(db, reply_id)
    _require_draft(reply)
    reply.status = ReplyStatus.REJECTED
    reply.reviewed_by = data.reviewed_by
    reply.review_note = data.review_note
    reply.ticket.status = TicketStatus.REJECTED
    db.commit()
    db.refresh(reply)
    return reply
