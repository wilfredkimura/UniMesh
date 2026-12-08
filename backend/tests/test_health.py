from fastapi.testclient import TestClient
from pymongo.errors import ServerSelectionTimeoutError

from app import main


client = TestClient(main.app)


def test_liveness_does_not_depend_on_database(monkeypatch):
    def unavailable():
        raise ServerSelectionTimeoutError("not reachable")

    monkeypatch.setattr(main, "probe_database", unavailable)
    assert client.get("/api/v1/health/live").json() == {"status": "alive"}


def test_readiness_requires_database(monkeypatch):
    monkeypatch.setattr(main, "probe_database", lambda: None)
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_readiness_fails_closed(monkeypatch):
    def unavailable():
        raise ServerSelectionTimeoutError("private database address")

    monkeypatch.setattr(main, "probe_database", unavailable)
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}


def test_readiness_without_configuration(monkeypatch):
    monkeypatch.delenv("MONGODB_URI", raising=False)
    main.database_client.cache_clear()
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
