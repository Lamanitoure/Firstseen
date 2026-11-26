"""Structural and domain validation for First Seen trend YAML data."""

from datetime import date
import re
from typing import Any

from engine.schema import CERTAINTY, COUNTRY_MEANING, DATE_PRECISION, DERIVE_TYPES, KINDS

REQUIRED_KEYS = ("id", "kind", "names", "summary", "creators", "contents", "claims")
ID_PATTERN = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")
HTTPS_PREFIX = "https://"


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


def _creator_ids(data: dict[str, Any]) -> set[str]:
    """Return the set of declared creator ids in the trend."""
    creators = data.get("creators")
    if not isinstance(creators, list):
        return set()
    return {
        item["id"]
        for item in creators
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    }


def _is_valid_date_str(value: Any) -> bool:
    """Return True if value is a quoted YYYY-MM-DD real calendar date string."""
    if not isinstance(value, str) or not DATE_PATTERN.fullmatch(value):
        return False
    try:
        date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _is_https_url(value: Any) -> bool:
    """Return True if value is a string starting with https:// and non-empty after."""
    return isinstance(value, str) and value.startswith(HTTPS_PREFIX) and len(value) > len(HTTPS_PREFIX)


def _check_content_dates(content: dict[str, Any], cid: str) -> list[str]:
    """Return V07 errors for invalid published, date_precision, or source.retrieved."""
    errors: list[str] = []
    published = content.get("published")
    if not _is_valid_date_str(published):
        errors.append(
            f"V07: content '{cid}' bad published date {published!r}; write dates in quotes as YYYY-MM-DD"
        )
    precision = content.get("date_precision")
    if not isinstance(precision, str) or precision not in DATE_PRECISION:
        errors.append(f"V07: content '{cid}' bad date_precision {precision!r}")
    source = content.get("source")
    retrieved = source.get("retrieved") if isinstance(source, dict) else None
    if not _is_valid_date_str(retrieved):
        errors.append(
            f"V07: content '{cid}' bad source.retrieved {retrieved!r}; write dates in quotes as YYYY-MM-DD"
        )
    return errors


def _check_content_country(
    content: dict[str, Any], cid: str, countries: set[str]
) -> list[str]:
    """Return V08 errors when country is set and country or country_meaning is invalid."""
    country = content.get("country")
    if country is None:
        return []
    errors: list[str] = []
    if not isinstance(country, str) or country not in countries:
        errors.append(f"V08: content '{cid}' unknown country {country!r}")
    meaning = content.get("country_meaning")
    if not isinstance(meaning, str) or meaning not in COUNTRY_MEANING:
        errors.append(f"V08: content '{cid}' bad country_meaning {meaning!r}")
    return errors


def _check_content_urls(content: dict[str, Any], cid: str) -> list[str]:
    """Return V09 errors if content url or source.url is not an https:// string."""
    errors: list[str] = []
    url = content.get("url")
    if not _is_https_url(url):
        errors.append(f"V09: content '{cid}' url must start with https:// ({url!r})")
    source = content.get("source")
    source_url = source.get("url") if isinstance(source, dict) else None
    if not _is_https_url(source_url):
        errors.append(f"V09: content '{cid}' source.url must start with https:// ({source_url!r})")
    return errors


def _check_single_content(
    content: Any,
    platforms: set[str],
    countries: set[str],
    creator_ids: set[str],
) -> list[str]:
    """Return V05-V10 errors for a single content entry."""
    if not isinstance(content, dict):
        return ["V05: content entry is not a mapping"]
    cid = str(content.get("id", "<unknown>"))
    errors: list[str] = []
    platform = content.get("platform")
    if not isinstance(platform, str) or platform not in platforms:
        errors.append(f"V05: content '{cid}' unknown platform {platform!r}")
    creator = content.get("creator")
    if not isinstance(creator, str) or creator not in creator_ids:
        errors.append(f"V06: content '{cid}' unknown creator {creator!r}")
    errors.extend(_check_content_dates(content, cid))
    errors.extend(_check_content_country(content, cid, countries))
    errors.extend(_check_content_urls(content, cid))
    certainty = content.get("certainty")
    if not isinstance(certainty, str) or certainty not in CERTAINTY:
        errors.append(f"V10: content '{cid}' bad certainty {certainty!r}")
    return errors


def _check_contents(
    data: dict[str, Any], platforms: set[str], countries: set[str]
) -> list[str]:
    """Return V05-V10 errors for all content items in the trend."""
    contents = data.get("contents")
    if not isinstance(contents, list):
        return []
    creators = _creator_ids(data)
    errors: list[str] = []
    for content in contents:
        errors.extend(_check_single_content(content, platforms, countries, creators))
    return errors


def _content_by_id(contents: list[Any]) -> dict[str, dict[str, Any]]:
    """Return a mapping of content id to content dict for valid entries."""
    mapping: dict[str, dict[str, Any]] = {}
    for item in contents:
        if isinstance(item, dict) and isinstance(item.get("id"), str):
            mapping.setdefault(item["id"], item)
    return mapping


def _check_derivation_pair(
    content: dict[str, Any], cid: str, by_id: dict[str, dict[str, Any]]
) -> list[str]:
    """Return V11 errors for derives_from and derive_type mismatches."""
    derives_from = content.get("derives_from")
    derive_type = content.get("derive_type")
    if derives_from is None:
        if derive_type is not None:
            return [f"V11: content '{cid}' has derive_type without derives_from"]
        return []
    errors: list[str] = []
    if derives_from == cid:
        errors.append(f"V11: content '{cid}' cannot derive from itself")
    elif not isinstance(derives_from, str) or derives_from not in by_id:
        errors.append(f"V11: content '{cid}' derives_from unknown id {derives_from!r}")
    if not isinstance(derive_type, str) or derive_type not in DERIVE_TYPES:
        errors.append(f"V11: content '{cid}' bad derive_type {derive_type!r}")
    return errors


def _check_derivation_date(
    content: dict[str, Any], cid: str, by_id: dict[str, dict[str, Any]]
) -> list[str]:
    """Return V12 error if a derived content is dated earlier than its parent."""
    derives_from = content.get("derives_from")
    if not isinstance(derives_from, str) or derives_from == cid:
        return []
    parent = by_id.get(derives_from)
    if parent is None:
        return []
    child_date = content.get("published")
    parent_date = parent.get("published")
    if _is_valid_date_str(child_date) and _is_valid_date_str(parent_date):
        if child_date < parent_date:
            return [
                f"V12: content '{cid}' ({child_date}) is older than parent '{derives_from}' ({parent_date})"
            ]
    return []


def _check_derivation_cycle(
    content: dict[str, Any], cid: str, by_id: dict[str, dict[str, Any]], max_steps: int
) -> list[str]:
    """Return V13 error if following derives_from loops back to cid."""
    parent_id = content.get("derives_from")
    if not isinstance(parent_id, str) or parent_id == cid:
        return []
    current = parent_id
    for _ in range(max_steps):
        if current == cid:
            return [f"V13: content '{cid}' is part of a derivation cycle"]
        parent = by_id.get(current)
        if parent is None:
            return []
        nxt = parent.get("derives_from")
        if not isinstance(nxt, str):
            return []
        current = nxt
    return []


def _check_derivations(data: dict[str, Any]) -> list[str]:
    """Return V11-V13 errors for derivation links across contents."""
    contents = data.get("contents")
    if not isinstance(contents, list):
        return []
    by_id = _content_by_id(contents)
    max_steps = len(contents)
    errors: list[str] = []
    for content in contents:
        if not isinstance(content, dict):
            continue
        cid = str(content.get("id", "<unknown>"))
        errors.extend(_check_derivation_pair(content, cid, by_id))
        errors.extend(_check_derivation_date(content, cid, by_id))
        errors.extend(_check_derivation_cycle(content, cid, by_id, max_steps))
    return errors


def _check_single_claim(
    claim: Any, creator_ids: set[str], content_ids: set[str]
) -> list[str]:
    """Return V06, V09, V10, and V14 errors for a single claim entry."""
    if not isinstance(claim, dict):
        return ["V14: claim entry is not a mapping"]
    kid = str(claim.get("id", "<unknown>"))
    errors: list[str] = []
    by = claim.get("by")
    if not isinstance(by, str) or by not in creator_ids:
        errors.append(f"V06: claim '{kid}' unknown creator {by!r}")
    text = claim.get("text")
    if not isinstance(text, dict) or not isinstance(text.get("en"), str) or not text["en"].strip():
        errors.append(f"V14: claim '{kid}' missing English text")
    source_url = claim.get("source_url")
    if not _is_https_url(source_url):
        errors.append(f"V09: claim '{kid}' source_url must start with https:// ({source_url!r})")
    certainty = claim.get("certainty")
    if not isinstance(certainty, str) or certainty not in CERTAINTY:
        errors.append(f"V10: claim '{kid}' bad certainty {certainty!r}")
    contradicted = claim.get("contradicted_by")
    if contradicted is not None:
        if not isinstance(contradicted, list):
            errors.append(f"V14: claim '{kid}' contradicted_by must be a list")
        else:
            for cid in contradicted:
                if not isinstance(cid, str) or cid not in content_ids:
                    errors.append(
                        f"V14: claim '{kid}' unknown contradicted_by content {cid!r}"
                    )
    return errors


def _check_claims(data: dict[str, Any]) -> list[str]:
    """Return validation errors for all claims in the trend."""
    claims = data.get("claims")
    if claims is None:
        return []
    if not isinstance(claims, list):
        return ["V14: claims must be a list"]
    creator_ids = _creator_ids(data)
    contents = data.get("contents")
    content_ids = set(_content_by_id(contents)) if isinstance(contents, list) else set()
    errors: list[str] = []
    for claim in claims:
        errors.extend(_check_single_claim(claim, creator_ids, content_ids))
    return errors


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
    errors.extend(_check_contents(data, platforms, countries))
    errors.extend(_check_derivations(data))
    errors.extend(_check_claims(data))
    return errors
