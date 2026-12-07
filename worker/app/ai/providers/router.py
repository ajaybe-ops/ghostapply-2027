"""Provider router: retries, per-provider pacing, 429 failover, JSON repair.

Order comes from AI_PROVIDER_ORDER. A provider that is not configured is skipped.
A 429/5xx from one provider immediately moves to the next — the free tiers are
small enough that waiting is usually worse than switching.
"""

from __future__ import annotations

import asyncio
import json
import re
import time
from typing import Any

from app.ai.providers.base import Provider, ProviderError
from app.ai.providers.gemini import GeminiProvider
from app.ai.providers.groq import GroqProvider
from app.ai.providers.ollama import OllamaProvider
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("ghostapply.ai")

_JSON_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


def parse_json_object(text: str) -> dict[str, Any]:
    """Best-effort JSON extraction from chatty models."""
    cleaned = _JSON_FENCE.sub("", text).strip()
    try:
        value = json.loads(cleaned)
        if isinstance(value, dict):
            return value
    except json.JSONDecodeError:
        pass
    # Fall back to the outermost {...} block.
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        candidate = cleaned[start : end + 1]
        try:
            value = json.loads(candidate)
            if isinstance(value, dict):
                return value
        except json.JSONDecodeError:
            pass
    raise ValueError("model did not return a JSON object")


class AIRouter:
    def __init__(self, providers: list[Provider]) -> None:
        self.providers = providers
        self._last_call: dict[str, float] = {}
        self._cooldown_until: dict[str, float] = {}

    @classmethod
    def from_settings(cls) -> AIRouter:
        available: dict[str, Provider] = {}
        if settings.gemini_api_key:
            available["gemini"] = GeminiProvider(
                settings.gemini_api_key, settings.gemini_model, settings.gemini_embed_model
            )
        if settings.groq_api_key:
            available["groq"] = GroqProvider(settings.groq_api_key, settings.groq_model)
        if settings.ollama_enabled:
            available["ollama"] = OllamaProvider(
                settings.ollama_base_url, settings.ollama_model
            )
        ordered = [available[name] for name in settings.provider_order if name in available]
        if not ordered:
            logger.warning("No AI provider configured — only deterministic fallbacks will work")
        return cls(ordered)

    async def _pace(self, provider: Provider) -> None:
        wait_until = self._cooldown_until.get(provider.name, 0.0)
        if wait_until > time.monotonic():
            raise ProviderError(provider.name, "cooling down after rate limit", status=429)
        gap = provider.min_interval
        if gap:
            elapsed = time.monotonic() - self._last_call.get(provider.name, 0.0)
            if elapsed < gap:
                await asyncio.sleep(gap - elapsed)

    async def complete(
        self,
        *,
        system: str,
        prompt: str,
        json_mode: bool = False,
        temperature: float | None = None,
    ) -> str:
        if not self.providers:
            raise RuntimeError("No AI provider configured")
        last_error: Exception | None = None
        for provider in self.providers:
            for attempt in range(settings.ai_max_retries + 1):
                try:
                    await self._pace(provider)
                    text = await provider.complete(
                        system=system,
                        prompt=prompt,
                        json_mode=json_mode,
                        temperature=settings.ai_temperature if temperature is None else temperature,
                    )
                    self._last_call[provider.name] = time.monotonic()
                    return text
                except ProviderError as exc:
                    last_error = exc
                    logger.warning("provider %s failed (attempt %d): %s", provider.name, attempt + 1, exc)
                    if exc.status == 429:
                        self._cooldown_until[provider.name] = time.monotonic() + 30
                        break  # switch provider immediately
                    if not exc.retryable:
                        break
                    await asyncio.sleep(1.5 * (attempt + 1))
                except Exception as exc:  # network, timeout
                    last_error = exc
                    logger.warning("provider %s error: %s", provider.name, exc)
                    await asyncio.sleep(1.5 * (attempt + 1))
        raise RuntimeError(f"All AI providers failed: {last_error}")

    async def complete_json(
        self,
        *,
        system: str,
        prompt: str,
        temperature: float | None = None,
    ) -> dict[str, Any]:
        """Ask each provider in turn until one returns valid JSON."""
        if not self.providers:
            raise RuntimeError("No AI provider configured")
        last_error: Exception | None = None
        for provider in self.providers:
            try:
                await self._pace(provider)
                text = await provider.complete(
                    system=system,
                    prompt=prompt,
                    json_mode=True,
                    temperature=settings.ai_temperature if temperature is None else temperature,
                )
                self._last_call[provider.name] = time.monotonic()
                return parse_json_object(text)
            except ProviderError as exc:
                last_error = exc
                if exc.status == 429:
                    self._cooldown_until[provider.name] = time.monotonic() + 30
                logger.warning("provider %s JSON attempt failed: %s", provider.name, exc)
            except ValueError as exc:
                last_error = exc
                logger.warning("provider %s returned invalid JSON: %s", provider.name, exc)
            except Exception as exc:
                last_error = exc
                logger.warning("provider %s error: %s", provider.name, exc)
        raise RuntimeError(f"No provider returned valid JSON: {last_error}")

    async def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        preferred = settings.embedding_provider.lower()
        for provider in self.providers:
            if preferred != "local" and provider.name != preferred:
                continue
            try:
                vectors = await provider.embed(texts)
                return vectors
            except ProviderError as exc:
                logger.warning("embedding provider %s failed: %s", provider.name, exc)
        # Last resort: local sentence-transformers, if installed.
        from app.ai.local_embeddings import embed_local

        return await embed_local(texts)


_router: AIRouter | None = None


def get_router() -> AIRouter:
    global _router
    if _router is None:
        _router = AIRouter.from_settings()
    return _router
