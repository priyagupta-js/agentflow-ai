from decimal import Decimal

from fastapi.testclient import TestClient

from app.core.config import ModelPricing
from app.llm.pricing import calculate_cost
from tests.conftest import create_article, create_ticket, run_pipeline


def test_overview_reflects_pipeline_and_reviews(client: TestClient, api: str) -> None:
    create_article(client, api)
    approved = create_ticket(client, api)
    rejected = create_ticket(client, api, subject="Refund again")
    create_ticket(client, api, subject="Untouched")
    for ticket in (approved, rejected):
        run_pipeline(client, api, ticket["id"])
    first, second = (
        client.get(f"{api}/tickets/{t['id']}/responses").json()[0] for t in (approved, rejected)
    )
    client.post(f"{api}/responses/{first['id']}/approve", json={"reviewed_by": "P"})
    client.post(
        f"{api}/responses/{second['id']}/reject", json={"reviewed_by": "P", "review_note": "no"}
    )

    metrics = client.get(f"{api}/metrics/overview").json()

    assert metrics["total_tickets"] == 3
    assert metrics["tickets_by_status"]["resolved"] == 1
    assert metrics["tickets_by_status"]["rejected"] == 1
    assert metrics["tickets_by_status"]["new"] == 1
    assert metrics["approval_rate"] == 0.5
    assert metrics["runs_total"] == 2
    assert metrics["runs_failed"] == 0
    assert metrics["total_input_tokens"] > 0


def test_overview_empty_database(client: TestClient, api: str) -> None:
    metrics = client.get(f"{api}/metrics/overview").json()

    assert metrics["total_tickets"] == 0
    assert metrics["approval_rate"] is None
    assert metrics["avg_run_latency_ms"] is None


def test_agent_stats(client: TestClient, api: str) -> None:
    create_article(client, api)
    run_pipeline(client, api, create_ticket(client, api)["id"])

    stats = client.get(f"{api}/metrics/agents").json()

    assert {s["agent_name"] for s in stats} == {"classifier", "retriever", "resolver", "reviewer"}
    assert all(s["executions"] == 1 and s["failures"] == 0 for s in stats)


def test_calculate_cost() -> None:
    pricing = {"m": ModelPricing(input_per_mtok=3.0, output_per_mtok=15.0)}

    assert calculate_cost("m", 1_000_000, 100_000, pricing) == Decimal("4.5")
    assert calculate_cost("unknown", 10, 10, pricing) is None
