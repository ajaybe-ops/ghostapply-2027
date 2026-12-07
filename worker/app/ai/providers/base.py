"""Provider protocol + typed errors."""

from __future__ import annotations

from typing import Protocol


class ProviderError(RuntimeError):
    def __init__(self, provider: str, message: str, *, status: int | None = None) -> None:
        super().__init__(f"{provider}: {message}")
        self.provider = provider
        self.status = status

    @property
    def retryable(self) -> bool:
        return self.status is None or self.status == 429 or self.status >= 500


class Provider(Protocol):
    name: str
    min_interval: float

    async def complete(
        self,
        *,
        system: str,
        prompt: str,
        json_mode: bool = False,
        temperature: float = 0.2,
    ) -> str: ...

    async def embed(self, texts: list[str]) -> list[list[float]]: ...
