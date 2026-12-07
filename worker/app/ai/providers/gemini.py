"""Google Gemini free tier (generateContent + batchEmbedContents REST)."""

from __future__ import annotations

from typing import Any

from app.ai.providers.base import ProviderError
from app.core.http import get_http

BASE = "https://generativelanguage.googleapis.com/v1beta"


class GeminiProvider:
    name = "gemini"
    # Free tier is 15 RPM → keep ≥4.1 s between calls.
    min_interval = 4.1

    def __init__(self, api_key: str, model: str, embed_model: str) -> None:
        self.api_key = api_key
        self.model = model
        self.embed_model = embed_model

    async def complete(
        self,
        *,
        system: str,
        prompt: str,
        json_mode: bool = False,
        temperature: float = 0.2,
    ) -> str:
        body: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": 2048,
                **({"responseMimeType": "application/json"} if json_mode else {}),
            },
            "safetySettings": [
                {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_ONLY_HIGH"},
                {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_ONLY_HIGH"},
            ],
        }
        response = await get_http().post(
            f"{BASE}/models/{self.model}:generateContent",
            params={"key": self.api_key},
            json=body,
        )
        if response.status_code >= 400:
            raise ProviderError(
                self.name, response.text[:300], status=response.status_code
            )
        data = response.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise ProviderError(self.name, "empty candidates")
        parts = candidates[0].get("content", {}).get("parts", [])
        text = "".join(part.get("text", "") for part in parts).strip()
        if not text:
            raise ProviderError(self.name, "empty completion")
        return text

    async def embed(self, texts: list[str]) -> list[list[float]]:
        requests = [
            {
                "model": f"models/{self.embed_model}",
                "content": {"parts": [{"text": text[:8_000]}]},
                "taskType": "SEMANTIC_SIMILARITY",
            }
            for text in texts
        ]
        response = await get_http().post(
            f"{BASE}/models/{self.embed_model}:batchEmbedContents",
            params={"key": self.api_key},
            json={"requests": requests},
        )
        if response.status_code >= 400:
            raise ProviderError(
                self.name, response.text[:300], status=response.status_code
            )
        data = response.json()
        embeddings = [item.get("values") or [] for item in data.get("embeddings", [])]
        if len(embeddings) != len(texts) or any(not e for e in embeddings):
            raise ProviderError(self.name, "incomplete embedding batch")
        return embeddings
