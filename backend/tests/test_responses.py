from typing import Any

from fastapi.testclient import TestClient

from tests.conftest import create_article, create_ticket, run_pipeline


def _pending_response(client: TestClient, api: str) -> tuple[dict[str, Any], dict[str, Any]]:
    create_article(client, api)
    ticket = create_ticket(client, api)
    run_pipeline(client, api, ticket["id"])
    response = client.get(f"{api}/tickets/{ticket['id']}/responses").json()[0]
    return ticket, response


def test_approval_queue_lists_pending(client: TestClient, api: str) -> None:
    _, response = _pending_response(client, api)

    queue = client.get(f"{api}/responses", params={"status": "pending_approval"}).json()

    assert [r["id"] for r in queue["items"]] == [response["id"]]


def test_edit_then_approve_uses_edited_body(client: TestClient, api: str) -> None:
    ticket, response = _pending_response(client, api)

    client.patch(f"{api}/responses/{response['id']}", json={"final_body": "Edited reply"})
    approved = client.post(
        f"{api}/responses/{response['id']}/approve", json={"reviewed_by": "Priya"}
    ).json()

    assert approved["status"] == "approved"
    assert approved["final_body"] == "Edited reply"
    assert approved["draft_body"] == response["draft_body"]  # AI draft preserved
    assert approved["reviewed_by"] == "Priya"
    assert client.get(f"{api}/tickets/{ticket['id']}").json()["status"] == "resolved"


def test_approve_without_edit_uses_draft(client: TestClient, api: str) -> None:
    _, response = _pending_response(client, api)

    approved = client.post(
        f"{api}/responses/{response['id']}/approve", json={"reviewed_by": "Priya"}
    ).json()

    assert approved["final_body"] == response["draft_body"]


def test_cannot_approve_twice(client: TestClient, api: str) -> None:
    _, response = _pending_response(client, api)
    url = f"{api}/responses/{response['id']}/approve"

    client.post(url, json={"reviewed_by": "Priya"})
    second = client.post(url, json={"reviewed_by": "Priya"})

    assert second.status_code == 409
    assert second.json()["error"]["details"]["status"] == "approved"


def test_reject_requires_note(client: TestClient, api: str) -> None:
    _, response = _pending_response(client, api)

    response_ = client.post(
        f"{api}/responses/{response['id']}/reject", json={"reviewed_by": "Priya"}
    )

    assert response_.status_code == 422


def test_reject_marks_ticket_rejected_and_allows_rerun(client: TestClient, api: str) -> None:
    ticket, response = _pending_response(client, api)

    rejected = client.post(
        f"{api}/responses/{response['id']}/reject",
        json={"reviewed_by": "Priya", "review_note": "Too generic"},
    ).json()
    rerun = run_pipeline(client, api, ticket["id"])

    assert rejected["status"] == "rejected"
    assert rerun["status"] == "succeeded"
    assert client.get(f"{api}/tickets/{ticket['id']}").json()["status"] == "pending_approval"


def test_cannot_edit_after_approval(client: TestClient, api: str) -> None:
    _, response = _pending_response(client, api)
    client.post(f"{api}/responses/{response['id']}/approve", json={"reviewed_by": "Priya"})

    edit = client.patch(f"{api}/responses/{response['id']}", json={"final_body": "late edit"})

    assert edit.status_code == 409
