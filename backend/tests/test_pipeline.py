import uuid

from fastapi.testclient import TestClient

from tests.conftest import create_article, create_ticket, run_pipeline


def test_mock_pipeline_runs_all_agents_in_order(client: TestClient, api: str) -> None:
    create_article(client, api)
    ticket = create_ticket(client, api)

    run = run_pipeline(client, api, ticket["id"])

    assert run["status"] == "succeeded"
    assert run["mode"] == "mock"
    assert [e["agent_name"] for e in run["executions"]] == [
        "classifier",
        "retriever",
        "resolver",
        "reviewer",
    ]
    assert all(e["status"] == "succeeded" for e in run["executions"])
    assert run["total_input_tokens"] > 0
    assert run["duration_ms"] is not None


def test_pipeline_classifies_ticket_and_creates_grounded_draft(
    client: TestClient, api: str
) -> None:
    article = create_article(client, api)
    ticket = create_ticket(client, api)

    run_pipeline(client, api, ticket["id"])

    updated = client.get(f"{api}/tickets/{ticket['id']}").json()
    responses = client.get(f"{api}/tickets/{ticket['id']}/responses").json()
    assert updated["status"] == "pending_approval"
    assert updated["category"] == "billing"
    assert len(responses) == 1
    assert responses[0]["status"] == "pending_approval"
    assert responses[0]["qa_verdict"] == "pass"
    assert responses[0]["cited_article_ids"] == [article["id"]]
    assert ticket["customer_name"] in responses[0]["draft_body"]


def test_angry_critical_ticket_is_escalated(client: TestClient, api: str) -> None:
    create_article(client, api)
    ticket = create_ticket(
        client,
        api,
        subject="Outage for all users",
        body="This is unacceptable, everything is down.",
    )

    run_pipeline(client, api, ticket["id"])

    assert client.get(f"{api}/tickets/{ticket['id']}").json()["status"] == "escalated"


def test_ticket_without_kb_support_is_escalated(client: TestClient, api: str) -> None:
    ticket = create_ticket(client, api, subject="Partnership", body="Sponsorship idea.")

    run_pipeline(client, api, ticket["id"])

    response = client.get(f"{api}/tickets/{ticket['id']}/responses").json()[0]
    assert response["qa_verdict"] == "escalate"
    assert "no supporting knowledge-base articles" in response["qa_scores_json"]["issues"]


def test_rerun_creates_new_response_version(client: TestClient, api: str) -> None:
    create_article(client, api)
    ticket = create_ticket(client, api)

    run_pipeline(client, api, ticket["id"])
    run_pipeline(client, api, ticket["id"])

    versions = [r["version"] for r in client.get(f"{api}/tickets/{ticket['id']}/responses").json()]
    runs = client.get(f"{api}/tickets/{ticket['id']}/runs").json()
    assert versions == [2, 1]
    assert len(runs) == 2


def test_trigger_while_run_active_returns_409(make_client, api: str) -> None:  # type: ignore[no-untyped-def]
    client = make_client(noop_pipeline=True)
    ticket = create_ticket(client, api)

    first = client.post(f"{api}/tickets/{ticket['id']}/runs")
    second = client.post(f"{api}/tickets/{ticket['id']}/runs")

    assert first.status_code == 202
    assert first.json()["status"] == "queued"
    assert client.get(f"{api}/tickets/{ticket['id']}").json()["status"] == "processing"
    assert second.status_code == 409


def test_trigger_for_missing_ticket_returns_404(client: TestClient, api: str) -> None:
    assert client.post(f"{api}/tickets/{uuid.uuid4()}/runs").status_code == 404


def test_live_mode_not_available_yet(make_client, api: str) -> None:  # type: ignore[no-untyped-def]
    client = make_client(PIPELINE__MODE="live")
    ticket = create_ticket(client, api)

    response = client.post(f"{api}/tickets/{ticket['id']}/runs")

    assert response.status_code == 501
    assert response.json()["error"]["code"] == "pipeline_mode_unavailable"
    assert client.get(f"{api}/tickets/{ticket['id']}/runs").json() == []


def test_agent_executions_listing(client: TestClient, api: str) -> None:
    create_article(client, api)
    run_pipeline(client, api, create_ticket(client, api)["id"])

    page = client.get(f"{api}/agent-executions", params={"agent_name": "retriever"}).json()

    assert page["total"] == 1
    assert page["items"][0]["output_json"]["articles"]
