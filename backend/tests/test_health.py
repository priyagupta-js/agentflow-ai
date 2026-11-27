from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app


def test_health_ok() -> None:
    settings = get_settings()
    client = TestClient(app)

    response = client.get(f"{settings.api_v1_prefix}/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_yaml_config_loaded() -> None:
    settings = get_settings()

    assert {"classifier", "retriever", "resolver", "reviewer"} <= settings.agents.keys()
    assert settings.pipeline.max_revisions >= 0
