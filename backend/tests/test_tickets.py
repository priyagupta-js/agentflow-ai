import uuid

from fastapi.testclient import TestClient

from app.core.config import get_settings
from tests.conftest import create_ticket, ticket_payload


def test_create_ticket(client: TestClient, api: str) -> None:
    ticket = create_ticket(client, api)

    assert ticket["status"] == "new"
    assert ticket["category"] is None
    uuid.UUID(ticket["id"])


def test_create_ticket_validation_error_envelope(client: TestClient, api: str) -> None:
    response = client.post(f"{api}/tickets", json=ticket_payload(customer_email="not-an-email"))

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert error["details"][0]["loc"][-1] == "customer_email"


def test_get_missing_ticket_returns_404(client: TestClient, api: str) -> None:
    response = client.get(f"{api}/tickets/{uuid.uuid4()}")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_list_tickets_pagination(client: TestClient, api: str) -> None:
    for i in range(3):
        create_ticket(client, api, subject=f"Ticket {i}")

    page = client.get(f"{api}/tickets", params={"limit": 2, "offset": 0}).json()

    assert page["total"] == 3
    assert len(page["items"]) == 2
    assert page["limit"] == 2


def test_list_tickets_default_page_size_from_settings(client: TestClient, api: str) -> None:
    page = client.get(f"{api}/tickets").json()

    assert page["limit"] == get_settings().default_page_size


def test_list_tickets_rejects_limit_above_max(client: TestClient, api: str) -> None:
    response = client.get(f"{api}/tickets", params={"limit": get_settings().max_page_size + 1})

    assert response.status_code == 422


def test_list_tickets_filters(client: TestClient, api: str) -> None:
    create_ticket(client, api, subject="Refund please")
    other = create_ticket(client, api, subject="Login problem", body="Locked out of my account.")
    client.patch(f"{api}/tickets/{other['id']}", json={"priority": "high"})

    by_query = client.get(f"{api}/tickets", params={"q": "refund"}).json()
    by_priority = client.get(f"{api}/tickets", params={"priority": "high"}).json()
    by_status = client.get(f"{api}/tickets", params={"status": "new"}).json()

    assert [t["subject"] for t in by_query["items"]] == ["Refund please"]
    assert [t["id"] for t in by_priority["items"]] == [other["id"]]
    assert by_status["total"] == 2


def test_update_ticket_partial(client: TestClient, api: str) -> None:
    ticket = create_ticket(client, api)

    response = client.patch(f"{api}/tickets/{ticket['id']}", json={"category": "billing"})

    assert response.status_code == 200
    assert response.json()["category"] == "billing"
    assert response.json()["subject"] == ticket["subject"]


def test_delete_ticket(client: TestClient, api: str) -> None:
    ticket = create_ticket(client, api)

    assert client.delete(f"{api}/tickets/{ticket['id']}").status_code == 204
    assert client.get(f"{api}/tickets/{ticket['id']}").status_code == 404


def test_cannot_delete_ticket_with_active_run(make_client, api: str) -> None:  # type: ignore[no-untyped-def]
    client = make_client(noop_pipeline=True)
    ticket = create_ticket(client, api)
    client.post(f"{api}/tickets/{ticket['id']}/runs")

    response = client.delete(f"{api}/tickets/{ticket['id']}")

    assert response.status_code == 409
