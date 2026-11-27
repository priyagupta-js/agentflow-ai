"""Load demo knowledge-base articles and tickets.

Usage (from backend/):
    uv run python -m scripts.seed               # insert missing articles + tickets
    uv run python -m scripts.seed --with-runs   # ...and run the pipeline on new tickets
    uv run python -m scripts.seed --reset       # wipe all data first

Data lives in SEED_DATA_DIR (default scripts/seed_data/). Idempotent:
articles are matched by title, tickets by subject + customer email.
"""

import argparse
import asyncio
import json
from pathlib import Path
from typing import Any

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import create_engine, create_sessionmaker
from app.models import AgentExecution, AIResponse, KBArticle, PipelineRun, Ticket
from app.models.enums import RunStatus
from app.orchestrator.factory import get_orchestrator
from app.schemas.kb import KBArticleCreate
from app.schemas.ticket import TicketCreate


def _load(path: Path) -> list[dict[str, Any]]:
    return json.loads(path.read_text(encoding="utf-8"))


async def seed(reset: bool, with_runs: bool) -> None:
    settings = get_settings()
    configure_logging(settings.log_level)
    engine = create_engine(settings)
    sessionmaker = create_sessionmaker(engine)
    data_dir = settings.seed_data_dir

    async with sessionmaker() as session:
        if reset:
            for model in (AgentExecution, AIResponse, PipelineRun, Ticket, KBArticle):
                await session.execute(delete(model))
            await session.commit()
            print("Reset: all data deleted")

        existing_titles = set(await session.scalars(select(KBArticle.title)))
        new_articles = [
            KBArticle(**KBArticleCreate(**row).model_dump())
            for row in _load(data_dir / "kb_articles.json")
            if row["title"] not in existing_titles
        ]
        session.add_all(new_articles)

        existing_tickets = {
            (subject, email)
            for subject, email in await session.execute(
                select(Ticket.subject, Ticket.customer_email)
            )
        }
        new_tickets = [
            Ticket(**TicketCreate(**row).model_dump())
            for row in _load(data_dir / "tickets.json")
            if (row["subject"], row["customer_email"]) not in existing_tickets
        ]
        session.add_all(new_tickets)
        await session.commit()
        print(f"Inserted {len(new_articles)} KB articles, {len(new_tickets)} tickets")

        if with_runs and new_tickets:
            orchestrator = get_orchestrator(settings, sessionmaker)
            for ticket in new_tickets:
                run = PipelineRun(
                    ticket_id=ticket.id, status=RunStatus.QUEUED, mode=settings.pipeline.mode
                )
                session.add(run)
                await session.commit()
                await orchestrator.run(run.id)
            print(f"Ran the {settings.pipeline.mode} pipeline on {len(new_tickets)} tickets")

    await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--reset", action="store_true", help="delete all data before seeding")
    parser.add_argument("--with-runs", action="store_true", help="run the pipeline on new tickets")
    args = parser.parse_args()
    asyncio.run(seed(reset=args.reset, with_runs=args.with_runs))


if __name__ == "__main__":
    main()
