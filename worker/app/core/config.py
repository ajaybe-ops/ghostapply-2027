"""Typed, environment-driven configuration.

All values are read from the process environment (and an optional `.env` file).
Names are case-insensitive so the shared `.env.example` works unchanged.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---- app ----
    app_env: str = Field(default="development", alias="NODE_ENV")
    log_level: str = "info"
    app_url: str = "http://localhost:3000"
    worker_port: int = 8001

    # ---- supabase ----
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "resumes"

    # ---- security ----
    worker_shared_secret: str = ""
    credentials_encryption_key: str = ""

    # ---- AI ----
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    gemini_embed_model: str = "text-embedding-004"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1:8b"
    ollama_enabled: bool = False
    ai_provider_order: str = "gemini,groq,ollama"
    ai_max_retries: int = 2
    ai_timeout_seconds: float = 45.0
    ai_temperature: float = 0.2

    embedding_provider: str = "gemini"
    embedding_dimensions: int = 768
    sentence_transformers_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    # ---- matching ----
    match_threshold: float = 70.0
    llm_second_pass: bool = True
    llm_second_pass_limit: int = 25
    max_jobs_per_run: int = 300
    embed_batch_size: int = 16

    # ---- scraping ----
    enabled_sources: str = "remotive,remoteok,arbeitnow,himalayas,jobicy,weworkremotely_rss"
    max_jobs_per_source: int = 200
    scrape_concurrency: int = 3
    scrape_user_agent: str = "GhostApply/1.0 (+https://github.com/your-handle/ghostapply-2027)"
    scrape_min_delay_ms: int = 2000
    scrape_max_delay_ms: int = 4500
    respect_robots_txt: bool = True
    himalayas_api_key: str = ""
    rss_feeds: str = "https://weworkremotely.com/categories/remote-programming-jobs.rss"

    # ---- email ----
    resend_api_key: str = ""
    resend_webhook_secret: str = ""
    email_from: str = "GhostApply <onboarding@resend.dev>"
    email_reply_to: str = ""
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 465
    smtp_secure: bool = True
    smtp_user: str = ""
    smtp_pass: str = ""
    imap_host: str = "imap.gmail.com"
    imap_port: int = 993
    imap_user: str = ""
    imap_pass: str = ""
    imap_mailbox: str = "INBOX"
    daily_email_cap: int = 90
    digest_hour_utc: int = 8

    # ---- applying ----
    max_applications_per_day: int = 30
    human_approval_mode: bool = True
    apply_dry_run: bool = True
    tier_a_enabled: bool = True
    tier_b_enabled: bool = True
    tier_c_enabled: bool = False
    tier_c_domains: str = "greenhouse.io,lever.co,workable.com"
    apply_allowlist: str = ""
    playwright_headless: bool = True
    playwright_timeout_ms: int = 45000

    # ---- observability ----
    sentry_dsn: str = ""

    @field_validator("app_env", mode="before")
    @classmethod
    def _normalise_env(cls, value: object) -> str:
        if isinstance(value, str):
            return value.lower()
        return "development"

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def provider_order(self) -> list[str]:
        return [p.strip().lower() for p in self.ai_provider_order.split(",") if p.strip()]

    @property
    def sources(self) -> list[str]:
        return [s.strip().lower() for s in self.enabled_sources.split(",") if s.strip()]

    @property
    def feeds(self) -> list[str]:
        return [f.strip() for f in self.rss_feeds.split(",") if f.strip()]

    @property
    def allowed_tier_c_domains(self) -> list[str]:
        return [d.strip().lower() for d in self.tier_c_domains.split(",") if d.strip()]

    @property
    def allowlist(self) -> list[str]:
        return [d.strip().lower() for d in self.apply_allowlist.split(",") if d.strip()]

    def missing_required(self) -> list[str]:
        required = {
            "SUPABASE_URL": self.supabase_url,
            "SUPABASE_SERVICE_ROLE_KEY": self.supabase_service_role_key,
            "WORKER_SHARED_SECRET": self.worker_shared_secret,
        }
        return [name for name, value in required.items() if not value]

    def ai_configured(self) -> bool:
        return bool(
            self.gemini_api_key
            or self.groq_api_key
            or (self.ollama_enabled and self.ollama_base_url)
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
