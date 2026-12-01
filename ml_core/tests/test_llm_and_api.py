import os
import tempfile

import pytest
import requests

os.environ["REASONING_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "traces.db")

from ml_core import llm  # noqa: E402


def _clear(monkeypatch):
    for n in ("LLM_API_KEY", "XAI_API_KEY", "LLM_BASE_URL", "XAI_BASE_URL", "LLM_MODEL", "GROK_MODEL",
              "LLM_MAX_RETRIES", "GROK_MAX_RETRIES", "LLM_FALLBACK_MODELS"):
        monkeypatch.delenv(n, raising=False)


class FakeResp:
    def __init__(self, status=200, payload=None):
        self.status_code = status
        self._payload = payload or {}

    def json(self):
        return self._payload

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(str(self.status_code))


def test_no_key_uses_fallback(monkeypatch):
    _clear(monkeypatch)
    called = []
    monkeypatch.setattr(requests, "post", lambda *a, **k: called.append(1))
    out = llm.llm_qualitative_analysis("IT sector outlook on AI demand")
    assert called == []
    assert "impact" in out


def test_request_shape_and_parsing(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    seen = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        seen.update(url=url, headers=headers, body=json, timeout=timeout)
        return FakeResp(200, {"choices": [{"message": {"content": "hello"}}]})

    monkeypatch.setattr(requests, "post", fake_post)
    out = llm.llm_qualitative_analysis("p")
    assert out["impact"] == "hello"
    assert seen["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert seen["headers"]["Authorization"] == "Bearer test-key"
    assert seen["body"]["model"] == "openai/gpt-oss-120b"
    assert seen["body"]["messages"][1] == {"role": "user", "content": "p"}
    assert seen["timeout"] > 0


def test_legacy_xai_env_names_still_work(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("XAI_API_KEY", "k")
    monkeypatch.setenv("XAI_BASE_URL", "https://api.x.ai/v1")
    monkeypatch.setenv("GROK_MODEL", "grok-4.20-non-reasoning")
    seen = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        seen.update(url=url, model=json["model"])
        return FakeResp(200, {"choices": [{"message": {"content": "ok"}}]})

    monkeypatch.setattr(requests, "post", fake_post)
    assert llm.llm_qualitative_analysis("p")["impact"] == "ok"
    assert seen == {"url": "https://api.x.ai/v1/chat/completions", "model": "grok-4.20-non-reasoning"}


def test_xai_400_invalid_key_does_not_retry(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("LLM_API_KEY", "bad")
    n = []
    resp = FakeResp(400, {"error": "Incorrect API key provided."})
    monkeypatch.setattr(requests, "post", lambda *a, **k: (n.append(1), resp)[1])
    out = llm.llm_qualitative_analysis("p")
    assert len(n) == 1 and "Incorrect API key" in out["reasoning"]


def test_auth_failure_does_not_retry(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("LLM_API_KEY", "bad")
    n = []
    monkeypatch.setattr(requests, "post", lambda *a, **k: (n.append(1), FakeResp(401))[1])
    out = llm.llm_qualitative_analysis("p")
    assert out["impact"] == "" and len(n) == 1
    assert "bad" not in out["reasoning"]


def test_retries_then_gives_up(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("LLM_API_KEY", "k")
    monkeypatch.setenv("LLM_MAX_RETRIES", "2")
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    n = []
    monkeypatch.setattr(requests, "post", lambda *a, **k: (n.append(1), FakeResp(503))[1])
    out = llm.llm_qualitative_analysis("p")
    assert out["impact"] == "" and len(n) == 2


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient
    from ml_core.app import app

    return TestClient(app)


def test_health_is_public(client):
    assert client.get("/health").status_code == 200


def test_analysis_requires_token_fail_closed(client, monkeypatch):
    monkeypatch.delenv("ML_SERVICE_TOKEN", raising=False)
    monkeypatch.delenv("ML_ALLOW_UNAUTHENTICATED", raising=False)
    r = client.post("/analyze/query", json={"text": "best IT stocks?"})
    assert r.status_code == 401


def test_wrong_token_rejected(client, monkeypatch):
    monkeypatch.setenv("ML_SERVICE_TOKEN", "secret")
    r = client.post("/analyze/query", json={"text": "x"}, headers={"X-ML-Service-Token": "nope"})
    assert r.status_code == 401


def test_end_to_end_fallback_and_followup(client, monkeypatch):
    monkeypatch.setenv("ML_SERVICE_TOKEN", "secret")
    _clear(monkeypatch)
    h = {"X-ML-Service-Token": "secret"}
    r = client.post(
        "/summarize/query",
        json={"text": "What are the best IT stocks to invest in?", "session_id": "uid1:sess-12345678"},
        headers=h,
    )
    assert r.status_code == 200, r.text
    assert r.json()["success"] is True
    r2 = client.post(
        "/chat/follow-up",
        json={"session_id": "uid1:sess-12345678", "question": "Why?"},
        headers=h,
    )
    assert r2.status_code == 200, r2.text
    # a different user's scoped session id has no history
    r3 = client.post(
        "/chat/follow-up",
        json={"session_id": "uid2:sess-12345678", "question": "Why?"},
        headers=h,
    )
    assert "No previous analysis" in str(r3.json())


def test_legacy_key_in_payload_is_ignored(client, monkeypatch):
    monkeypatch.setenv("ML_SERVICE_TOKEN", "secret")
    _clear(monkeypatch)
    r = client.post(
        "/analyze/news",
        json={"text": "Oil prices surge", "openai_api_key": "sk-should-be-ignored"},
        headers={"X-ML-Service-Token": "secret"},
    )
    assert r.status_code == 200, r.text


def test_rate_limit_switches_to_fallback_model_without_sleeping(monkeypatch):
    _clear(monkeypatch)
    monkeypatch.setenv("LLM_API_KEY", "k")
    monkeypatch.setenv("LLM_FALLBACK_MODELS", "model-b")
    slept = []
    monkeypatch.setattr(llm.time, "sleep", lambda s: slept.append(s))
    used = []

    def fake_post(url, headers=None, json=None, timeout=None):
        used.append(json["model"])
        if json["model"] == "openai/gpt-oss-120b":
            return FakeResp(429)
        return FakeResp(200, {"choices": [{"message": {"content": "from-b"}}]})

    monkeypatch.setattr(requests, "post", fake_post)
    out = llm.llm_qualitative_analysis("p")
    assert out["impact"] == "from-b"
    assert used == ["openai/gpt-oss-120b", "model-b"] and slept == []
