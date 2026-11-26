"""URL normalization helpers for First Seen."""

from typing import Any
from urllib.parse import urlparse


def normalize_url(raw: Any) -> str | None:
    """Normalize a URL into lowercase host (without www.) plus path, or None."""
    if raw is None:
        return None
    text = str(raw).strip()
    if not text or any(ch.isspace() for ch in text):
        return None
    if "://" not in text:
        text = f"https://{text}"
    try:
        parsed = urlparse(text)
        hostname = parsed.hostname
    except ValueError:
        return None
    if not hostname:
        return None
    host = hostname.lower()
    if host.startswith("www."):
        host = host[4:]
    if "." not in host:
        return None
    return f"{host}{parsed.path}".rstrip("/")
