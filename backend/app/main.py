"""FastAPI application entry point.

Run from backend/:  uv run uvicorn app.main:app --reload
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import init_db
from app.errors import register_error_handlers
from app.routes import health, kb, replies, tickets

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()  # runs once at startup: create tables if missing
    yield


app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)

# CORS: allow the frontend's origin (e.g. http://localhost:3000) to call this API
# from the browser. Without this, the browser blocks the request.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_error_handlers(app)

# Every route lives under the API prefix, e.g. /api/tickets
for module in (health, tickets, replies, kb):
    app.include_router(module.router, prefix=settings.api_prefix)
