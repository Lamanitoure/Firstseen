"""Structural and domain validation for First Seen trend YAML data."""

import re
from typing import Any

from engine.schema import KINDS

REQUIRED_KEYS = ("id", "kind", "names", "summary", "creators", "contents", "claims")
ID_PATTERN = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def _check_required_keys(data: dict[str, Any]) -> list[str]:
    """Return V01 errors for any missing required top-level keys."""
    errors: list[str] = []
    for key in REQUIRED_KEYS:
        if key not in data:
            errors.append(f"V01: missing key '{key}'")
    return errors


def _check_id_and_kind(data: dict[str, Any]) -> list[str]:
    """Return V02 errors if trend id or kind is invalid."""
    errors: list[str] = []
    trend_id = data.get("id")
    if not isinstance(trend_id, str) or not ID_PATTERN.fullmatch(trend_id):
        errors.append(f"V02: bad id {trend_id!r}")
    kind = data.get("kind")
    if not isinstance(kind, str) or kind not in KINDS:
        errors.append(f"V02: bad kind {kind!r}")
    return errors


def _check_english_field(data: dict[str, Any], field: str) -> list[str]:
    """Return V03 error if a localized mapping lacks a non-empty 'en' string."""
    mapping = data.get(field)
    if not isinstance(mapping, dict):
        return [f"V03: '{field}' must be a mapping with 'en'"]
    text = mapping.get("en")
    if not isinstance(text, str) or not text.strip():
        return [f"V03: missing English text in '{field}'"]
    return []


def _check_unique_ids(items: Any, section: str) -> list[str]:
    """Return V04 errors if duplicate item ids appear within a list section."""
    if not isinstance(items, list):
        return []
    errors: list[str] = []
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, dict) or "id" not in item:
            continue
        item_id = item["id"]
        key = item_id if isinstance(item_id, str) else repr(item_id)
        if key in seen:
            errors.append(f"V04: duplicate id {item_id!r} in '{section}'")
        else:
            seen.add(key)
    return errors


def _check_contents_non_empty(contents: Any) -> list[str]:
    """Return V15 error if contents is missing, null, or empty."""
    if not isinstance(contents, list) or len(contents) == 0:
        return ["V15: contents must not be empty"]
    return []


def validate_trend(
    data: Any,
    platforms: set[str],
    countries: set[str],
) -> list[str]:
    """Validate a trend mapping and return a list of error strings."""
    if not isinstance(data, dict):
        return ["V01: file is not a mapping"]

    missing_errors = _check_required_keys(data)
    if missing_errors:
        return missing_errors

    errors: list[str] = []
    errors.extend(_check_id_and_kind(data))
    errors.extend(_check_english_field(data, "names"))
    errors.extend(_check_english_field(data, "summary"))
    for section in ("creators", "contents", "claims"):
        errors.extend(_check_unique_ids(data.get(section), section))
    errors.extend(_check_contents_non_empty(data.get("contents")))
    return errors
