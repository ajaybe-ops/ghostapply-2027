from __future__ import annotations

import pytest

from app.ai.providers.base import ProviderError
from app.ai.providers.router import AIRouter, parse_json_object


def test_parse_plain_json() -> None:
    assert parse_json_object('{"score": 8}') == {"score": 8}


def test_parse_fenced_json() -> None:
    assert parse_json_object('```json\n{"score": 8}\n```') == {"score": 8}


def test_parse_json_with_chatter() -> None:
    assert parse_json_object('Here you go: {"score": 7} hope that helps') == {"score": 7}


def test_parse_rejects_non_json() -> None:
    with pytest.raises(ValueError):
        parse_json_object("no json here")


class FakeProvider:
    min_interval = 0.0

    def __init__(self, name: str, *, fail: bool = False) -> None:
        self.name = name
        self.fail = fail
        self.calls = 0

    async def complete(self, **_: object) -> str:
        self.calls += 1
        if self.fail:
            raise ProviderError(self.name, "rate limited", status=429)
        return '{"score": 9, "rationale": "fits"}'

    async def embed(self, texts: list[str]) -> list[list[float]]:
        return [[0.1, 0.2] for _ in texts]


@pytest.mark.asyncio
async def test_router_fails_over_on_429(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.ai.providers import router as router_module

    monkeypatch.setattr(router_module.settings, "ai_max_retries", 0)
    primary = FakeProvider("gemini", fail=True)
    secondary = FakeProvider("groq")
    router = AIRouter([primary, secondary])  # type: ignore[list-item]
    result = await router.complete_json(system="s", prompt="p")
    assert result["score"] == 9
    assert primary.calls == 1
    assert secondary.calls == 1


@pytest.mark.asyncio
async def test_router_raises_when_all_fail(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.ai.providers import router as router_module

    monkeypatch.setattr(router_module.settings, "ai_max_retries", 0)
    router = AIRouter([FakeProvider("gemini", fail=True)])  # type: ignore[list-item]
    with pytest.raises(RuntimeError):
        await router.complete_json(system="s", prompt="p")
