"""Ticket endpoints. Routes only handle HTTP; the logic is in services/."""

from fastapi import APIRouter, status

from app.models import Category, Priority, ReplySource, TicketStatus
from app.routes.deps import DB, Paging
from app.schemas import (
    Page,
    ReplyCreate,
    ReplyRead,
    TicketCreate,
    TicketCreated,
    TicketDetail,
    TicketPublic,
    TicketRead,
)
from app.services import replies as reply_service
from app.services import tickets as ticket_service

router = APIRouter(prefix="/tickets", tags=["tickets"])


# --- Customer portal --------------------------------------------------------


@router.post("", response_model=TicketCreated, status_code=status.HTTP_201_CREATED)
def submit_ticket(data: TicketCreate, db: DB):
    """Customer submits a support request."""
    return ticket_service.create_ticket(db, data)


@router.get("/{ticket_id}/status", response_model=TicketPublic)
def ticket_status(ticket_id: str, db: DB):
    """Customer status page: safe fields + the sent reply only."""
    return ticket_service.get_public_status(db, ticket_id)


# --- Support dashboard --------------------------------------------------------


@router.get("", response_model=Page[TicketRead])
def list_tickets(
    db: DB,
    page: Paging,
    status: TicketStatus | None = None,
    category: Category | None = None,
    priority: Priority | None = None,
):
    items, total = ticket_service.list_tickets(
        db, limit=page.limit, offset=page.offset, status=status, category=category, priority=priority
    )
    return Page[TicketRead](items=items, total=total, limit=page.limit, offset=page.offset)


@router.get("/{ticket_id}", response_model=TicketDetail)
def get_ticket(ticket_id: str, db: DB):
    return ticket_service.get_ticket(db, ticket_id)


@router.post("/{ticket_id}/replies", response_model=ReplyRead, status_code=status.HTTP_201_CREATED)
def write_reply(ticket_id: str, data: ReplyCreate, db: DB):
    """Support agent writes a reply by hand (saved as a draft)."""
    return reply_service.create_reply(db, ticket_id, data, source=ReplySource.HUMAN)
