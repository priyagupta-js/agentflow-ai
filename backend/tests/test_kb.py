import pytest
from fastapi.testclient import TestClient

from app.repositories.kb import build_fts_query
from tests.conftest import create_article


def test_article_crud(client: TestClient, api: str) -> None:
    article = create_article(client, api)

    fetched = client.get(f"{api}/kb/articles/{article['id']}").json()
    updated = client.patch(f"{api}/kb/articles/{article['id']}", json={"tags": ["money"]}).json()
    deleted = client.delete(f"{api}/kb/articles/{article['id']}")

    assert fetched["title"] == article["title"]
    assert updated["tags"] == ["money"]
    assert deleted.status_code == 204
    assert client.get(f"{api}/kb/articles/{article['id']}").status_code == 404


def test_list_articles_by_category(client: TestClient, api: str) -> None:
    create_article(client, api)
    create_article(client, api, title="Reset password", content="Click forgot", category="account")

    page = client.get(f"{api}/kb/articles", params={"category": "account"}).json()

    assert page["total"] == 1
    assert page["items"][0]["title"] == "Reset password"


def test_search_ranks_relevant_article_first(client: TestClient, api: str) -> None:
    create_article(client, api)
    create_article(
        client, api, title="Reset your password", content="Use forgot password.", category="account"
    )

    hits = client.get(f"{api}/kb/search", params={"q": "refunded charge"}).json()

    assert hits[0]["article"]["title"] == "How to request a refund"  # porter stemming
    assert "<mark>" in hits[0]["snippet"]


def test_search_category_filter(client: TestClient, api: str) -> None:
    create_article(client, api, title="Refund for shipping", category="shipping")
    create_article(client, api)

    hits = client.get(f"{api}/kb/search", params={"q": "refund", "category": "shipping"}).json()

    assert [h["article"]["category"] for h in hits] == ["shipping"]


def test_search_index_follows_updates_and_deletes(client: TestClient, api: str) -> None:
    article = create_article(client, api)
    client.patch(f"{api}/kb/articles/{article['id']}", json={"content": "Chargeback policy"})

    assert client.get(f"{api}/kb/search", params={"q": "chargeback"}).json()
    client.delete(f"{api}/kb/articles/{article['id']}")
    assert client.get(f"{api}/kb/search", params={"q": "chargeback"}).json() == []


@pytest.mark.parametrize("query", ['"refund', "refund*", "title:refund", "NEAR(a b)", "AND OR"])
def test_search_is_safe_against_fts_syntax(client: TestClient, api: str, query: str) -> None:
    create_article(client, api)

    response = client.get(f"{api}/kb/search", params={"q": query})

    assert response.status_code == 200


def test_build_fts_query_quotes_tokens_and_drops_short_ones() -> None:
    assert build_fts_query('refund* "now" a', min_token_length=2) == '"refund" OR "now"'
    assert build_fts_query("!!!") is None
