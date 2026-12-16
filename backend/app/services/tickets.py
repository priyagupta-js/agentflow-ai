"""Ticket business logic. Routes call these functions; they never touch HTTP."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import NotFoundError
from app.models import Category, Priority, ReplyStatus, Ticket, TicketStatus
from app.schemas import TicketCreate, TicketPublic


def create_ticket(db: Session, data: TicketCreate) -> Ticket:
    ticket = Ticket(**data.model_dump())
    db.add(ticket)  # stage the new row
    db.commit()  # write it to the database
    db.refresh(ticket)  # reload defaults (id, created_at) from the DB
    return ticket


def get_ticket(db: Session, ticket_id: str) -> Ticket:
    ticket = db.get(Ticket, ticket_id)  # lookup by primary key
    if ticket is None:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    return ticket


def list_tickets(
    db: Session,
    *,
    limit: int,
    offset: int,
    status: TicketStatus | None = None,
    category: Category | None = None,
    priority: Priority | None = None,
) -> tuple[list[Ticket], int]:
    query = select(Ticket)
    if status:
        query = query.where(Ticket.status == status)
    if category:
        query = query.where(Ticket.category == category)
    if priority:
        query = query.where(Ticket.priority == priority)

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(query.order_by(Ticket.created_at.desc()).limit(limit).offset(offset)).all()
    return list(items), total or 0


def get_public_status(db: Session, ticket_id: str) -> TicketPublic:
    """Customer view: only safe fields + the reply that was actually sent."""
    ticket = get_ticket(db, ticket_id)
    sent = next((r for r in ticket.replies if r.status == ReplyStatus.SENT), None)
    return TicketPublic(
        id=ticket.id,
        subject=ticket.subject,
        status=ticket.status,
        created_at=ticket.created_at,
        reply=sent.body if sent else None,
        replied_at=sent.sent_at if sent else None,
    )
