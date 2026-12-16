"""Database setup: engine, sessions and table creation.

- Engine  = the connection to the SQLite file (created once).
- Session = one "unit of work": you add/query objects, then commit.
- Base    = parent class of every table in models.py.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

settings = get_settings()

engine = create_engine(
    settings.database_url,
    echo=settings.db_echo,
    # SQLite only: FastAPI may use a session from a different thread than the
    # one that created the connection. This flag allows that.
    connect_args={"check_same_thread": False} if settings.database_url.startswith("sqlite") else {},
)

SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    """Create any tables that don't exist yet (no migrations in v2).

    Note: this does NOT change existing tables. If you change a model, delete
    the .db file and run the seed script again.
    """
    import app.models  # noqa: F401  (registers the models on Base)

    Base.metadata.create_all(bind=engine)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, always closed afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
