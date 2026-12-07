"""Storage helpers for the private `resumes` bucket."""

from __future__ import annotations

from app.core.config import settings
from app.db.client import storage


def upload_bytes(path: str, data: bytes, content_type: str = "application/pdf") -> str:
    storage().upload(
        path,
        data,
        {"content-type": content_type, "upsert": "true"},
    )
    return path


def download_bytes(path: str) -> bytes:
    return storage().download(path)


def signed_url(path: str, expires_in: int = 3600) -> str:
    res = storage().create_signed_url(path, expires_in)
    return str(res.get("signedURL") or res.get("signedUrl") or "")


def delete_user_files(user_id: str) -> int:
    """Remove every object under `{user_id}/`. Returns the count deleted."""
    removed = 0
    prefix = f"{user_id}"
    while True:
        items = storage().list(prefix, {"limit": 100})
        if not items:
            break
        files = [f"{prefix}/{item['name']}" for item in items if item.get("name")]
        if not files:
            break
        storage().remove(files)
        removed += len(files)
        if len(items) < 100:
            break
    return removed


def bucket_name() -> str:
    return settings.supabase_storage_bucket
