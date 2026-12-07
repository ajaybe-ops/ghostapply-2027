"""Groq free tier — OpenAI-compatible chat completions."""

from __future__ import annotations

from app.ai.providers.base import ProviderError
from app.core.http import get_http

URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqProvider:
    name = "groq"
    min_interval = 1.2

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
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
            "temperature": temperature,
            "max_tokens": 2048,
            **({"response_format": {"type": "json_object"}} if json_mode else {}),
        }
        response = await get_http().post(
            URL,
            headers={"Authorization": f"Bearer {self.api_key}"},
            json=body,
        )
        if response.status_code >= 400:
            raise ProviderError(self.name, response.text[:300], status=response.status_code)
        data = response.json()
        choices = data.get("choices") or []
        if not choices:
            raise ProviderError(self.name, "empty choices")
        text = (choices[0].get("message") or {}).get("content") or ""
        if not text.strip():
            raise ProviderError(self.name, "empty completion")
        return text.strip()

    async def embed(self, texts: list[str]) -> list[list[float]]:
        raise ProviderError(self.name, "embeddings not supported on Groq free tier", status=400)
