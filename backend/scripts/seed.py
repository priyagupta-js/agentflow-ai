"""Load demo help articles and tickets into SQLite.

Run from backend/:
    uv run python -m scripts.seed          # add missing data
    uv run python -m scripts.seed --reset  # drop all tables first, then seed

Safe to run twice: articles are matched by title, tickets by subject + email.
"""

import argparse
import json
from pathlib import Path

from sqlalchemy import select

from app.config import get_settings
from app.database import Base, SessionLocal, engine, init_db
from app.models import KBArticle, Ticket
from app.schemas import KBArticleCreate, TicketCreate


def load(name: str) -> list[dict]:
    path = Path(get_settings().seed_data_dir) / name
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="drop all tables before seeding")
    args = parser.parse_args()

    if args.reset:
        Base.metadata.drop_all(bind=engine)
        print("Dropped all tables")
    init_db()

    with SessionLocal() as db:
        titles = set(db.scalars(select(KBArticle.title)))
        articles = [
            KBArticle(**KBArticleCreate(**row).model_dump())  # validate with the API schema
            for row in load("kb_articles.json")
            if row["title"] not in titles
        ]

        existing = {(t.subject, t.customer_email) for t in db.scalars(select(Ticket))}
        tickets = [
            Ticket(**TicketCreate(**row).model_dump())
            for row in load("tickets.json")
            if (row["subject"], row["customer_email"]) not in existing
        ]

        db.add_all(articles + tickets)
        db.commit()
        print(f"Added {len(articles)} help articles and {len(tickets)} tickets")


if __name__ == "__main__":
    main()
