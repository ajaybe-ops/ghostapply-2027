"""Supabase client (service role).

The worker is the only component that writes shared data (`jobs`) and the only
one allowed to bypass RLS. It must never be exposed to the browser.
"""

from __future__ import annotations

from functools import lru_cache

from supabase import Client, create_client

from app.core.config import settings


@lru_cache(maxsize=1)
def get_supabase() -> Client:
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for worker DB access"
        )
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


def storage():
    return get_supabase().storage.from_(settings.supabase_storage_bucket)
