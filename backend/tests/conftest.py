"""Test fixtures: each test gets a fresh, migrated SQLite database.

Tests never call the Claude API (ADR-010); the pipeline runs in mock mode
with zero simulated latency.
"""

import os
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient

from alembic import command
from app.api.deps import get_orchestrator_dep
from app.core.config import get_settings
from app.main import create_app

BACKEND_DIR = Path(__file__).resolve().parents[1]

ClientFactory = Callable[..., TestClient]


class NoopOrchestrator:
    """Leaves runs queued, to test behavior while a run is 'in progress'."""

    async def run(self, run_id: uuid.UUID) -> None:
        return None


@pytest.fixture
def make_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[ClientFactory]:
    monkeypatch.chdir(BACKEND_DIR)
    clients: list[TestClient] = []

    def factory(noop_pipeline: bool = False, **env: str) -> TestClient:
        base_env = {
            "DATABASE_URL": f"sqlite+aiosqlite:///{tmp_path / 'test.db'}",
            "MOCK_PIPELINE__STEP_DELAY_SECONDS": "0",
            "LOG_LEVEL": "WARNING",
        }
        for key, value in {**base_env, **env}.items():
            monkeypatch.setenv(key, value)
        get_settings.cache_clear()

        command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")

        app = create_app()
        if noop_pipeline:
            app.dependency_overrides[get_orchestrator_dep] = NoopOrchestrator
        client = TestClient(app)
        client.__enter__()
        clients.append(client)
        return client

    yield factory

    for client in clients:
        client.__exit__(None, None, None)
    get_settings.cache_clear()
    os.environ.pop("PIPELINE__MODE", None)


@pytest.fixture
def client(make_client: ClientFactory) -> TestClient:
    return make_client()


@pytest.fixture
def api() -> str:
    return get_settings().api_v1_prefix


# --- data helpers ---------------------------------------------------------------------


def ticket_payload(**overrides: Any) -> dict[str, Any]:
    return {
        "subject": "Charged twice for my subscription",
        "body": "I was charged twice this month, please refund the duplicate.",
        "customer_name": "Asha Mehta",
        "customer_email": "asha@example.com",
        "channel": "email",
        **overrides,
    }


def article_payload(**overrides: Any) -> dict[str, Any]:
    return {
        "title": "How to request a refund",
        "content": "Go to Billing > Invoices and click Request refund. Refunds take 5-7 days.",
        "category": "billing",
        "tags": ["refund", "billing"],
        **overrides,
    }


def create_ticket(client: TestClient, api: str, **overrides: Any) -> dict[str, Any]:
    response = client.post(f"{api}/tickets", json=ticket_payload(**overrides))
    assert response.status_code == 201, response.text
    return response.json()


def create_article(client: TestClient, api: str, **overrides: Any) -> dict[str, Any]:
    response = client.post(f"{api}/kb/articles", json=article_payload(**overrides))
    assert response.status_code == 201, response.text
    return response.json()


def run_pipeline(client: TestClient, api: str, ticket_id: str) -> dict[str, Any]:
    """Trigger a run; TestClient executes background tasks before returning."""
    response = client.post(f"{api}/tickets/{ticket_id}/runs")
    assert response.status_code == 202, response.text
    detail = client.get(f"{api}/runs/{response.json()['id']}")
    assert detail.status_code == 200
    return detail.json()
