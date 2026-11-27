from fastapi.testclient import TestClient

from app.core.config import get_settings


def test_health_ok(client: TestClient, api: str) -> None:
    response = client.get(f"{api}/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["pipeline_mode"] == "mock"


def test_yaml_config_loaded(client: TestClient) -> None:
    settings = get_settings()

    assert {"classifier", "retriever", "resolver", "reviewer"} <= settings.agents.keys()
    assert settings.pipeline.max_revisions >= 0
    assert settings.mock_pipeline.category_rules


def test_env_overrides_yaml(make_client) -> None:  # type: ignore[no-untyped-def]
    make_client(AGENTS__RESOLVER__MODEL="override-model")

    assert get_settings().agents["resolver"].model == "override-model"


def test_unknown_route_uses_error_envelope(client: TestClient, api: str) -> None:
    response = client.get(f"{api}/does-not-exist")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
