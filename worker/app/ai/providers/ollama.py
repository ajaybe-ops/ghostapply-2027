"""Local Ollama fallback — unlimited, private, no API key."""

from __future__ import annotations

from app.ai.providers.base import ProviderError
from app.core.http import get_http


class OllamaProvider:
    name = "ollama"
    min_interval = 0.0

    def __init__(self, base_url: str, model: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model

    async def complete(
        self,
        *,
        system: str,
        prompt: str,
        json_mode: bool = False,
        temperature: float = 0.2,
    ) -> str:
        body = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            "stream": False,
            "options": {"temperature": temperature},
            **({"format": "json"} if json_mode else {}),
        }
        response = await get_http().post(f"{self.base_url}/api/chat", json=body, timeout=180)
        if response.status_code >= 400:
            raise ProviderError(self.name, response.text[:300], status=response.status_code)
        data = response.json()
        text = (data.get("message") or {}).get("content") or ""
        if not text.strip():
            raise ProviderError(self.name, "empty completion")
        return text.strip()

    async def embed(self, texts: list[str]) -> list[list[float]]:
        embeddings: list[list[float]] = []
        for text in texts:
            response = await get_http().post(
                f"{self.base_url}/api/embeddings",
                json={"model": self.model, "prompt": text[:8_000]},
                timeout=120,
            )
            if response.status_code >= 400:
                raise ProviderError(self.name, response.text[:300], status=response.status_code)
            values = response.json().get("embedding") or []
            if not values:
                raise ProviderError(self.name, "empty embedding")
            embeddings.append(values)
        return embeddings
