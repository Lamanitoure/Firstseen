"""Build public language-neutral JSON payloads for trends."""

from typing import Any

from engine.normalize import normalize_url
from engine.reference import first_seen
from engine.schema import INTERPRETATION, LANGS, SCHEMA_VERSION


def _creator_names(trend: dict[str, Any]) -> dict[str, str]:
    """Return a mapping of creator id to public display name."""
    return {
        item["id"]: item["display"]
        for item in trend.get("creators") or []
    }


def _public_content(content: dict[str, Any], creators: dict[str, str]) -> dict[str, Any]:
    """Convert a raw content dict into its public JSON representation."""
    creator_id = content["creator"]
    return {
        "id": content["id"],
        "platform": content["platform"],
        "account": content["account"],
        "creator": creators.get(creator_id, creator_id),
        "published": content["published"],
        "date_precision": content["date_precision"],
        "country": content.get("country"),
        "country_meaning": content.get("country_meaning"),
        "url": content["url"],
        "source_url": content["source"]["url"],
        "certainty": content["certainty"],
        "derives_from": content.get("derives_from"),
        "derive_type": content.get("derive_type"),
        "note": content.get("note"),
    }


def _build_journey(sorted_public_contents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep the earliest public content per non-null country in chronological order."""
    journey: list[dict[str, Any]] = []
    seen_countries: set[str] = set()
    for item in sorted_public_contents:
        country = item.get("country")
        if country is None or country in seen_countries:
            continue
        seen_countries.add(country)
        journey.append(item)
    return journey


def _build_claims(trend: dict[str, Any], creators: dict[str, str]) -> list[dict[str, Any]]:
    """Convert raw claims into public JSON claim entries."""
    claims: list[dict[str, Any]] = []
    for claim in trend.get("claims") or []:
        by_id = claim["by"]
        claims.append(
            {
                "id": claim["id"],
                "by": creators.get(by_id, by_id),
                "text": claim["text"],
                "certainty": claim["certainty"],
                "source_url": claim["source_url"],
                "contradicted_by": list(claim.get("contradicted_by") or []),
            }
        )
    return claims


def _build_meta(trend_id: str, contents: list[dict[str, Any]]) -> dict[str, Any]:
    """Build the meta section for a trend JSON document."""
    retrieved_dates = [item["source"]["retrieved"] for item in contents if item.get("source")]
    last_verified = max(retrieved_dates) if retrieved_dates else None
    return {
        "license": "CC-BY-4.0",
        "last_verified": last_verified,
        "interpretation": INTERPRETATION,
        "permalink": {lang: f"/{lang}/trend/{trend_id}/" for lang in LANGS},
    }


def build_trend_json(trend: dict[str, Any]) -> dict[str, Any]:
    """Build the language-neutral S5 public JSON dict for a single trend."""
    creators = _creator_names(trend)
    raw_contents = sorted(
        trend.get("contents") or [],
        key=lambda item: (item["published"], item["id"]),
    )
    public_contents = [_public_content(item, creators) for item in raw_contents]
    earliest = first_seen(trend)
    first_seen_public = _public_content(earliest, creators) if earliest is not None else None
    trend_id = trend["id"]
    return {
        "schema_version": SCHEMA_VERSION,
        "id": trend_id,
        "kind": trend["kind"],
        "names": trend["names"],
        "summary": trend["summary"],
        "status": "documented",
        "first_seen": first_seen_public,
        "journey": _build_journey(public_contents),
        "contents": public_contents,
        "claims": _build_claims(trend, creators),
        "meta": _build_meta(trend_id, raw_contents),
    }


def build_index(trends: list[dict[str, Any]]) -> dict[str, Any]:
    """Build the S5 public index JSON dict across all given trends."""
    summaries: list[dict[str, Any]] = []
    urls: dict[str, str] = {}
    for trend in trends:
        trend_id = trend["id"]
        summaries.append(
            {
                "id": trend_id,
                "kind": trend["kind"],
                "names": trend["names"],
            }
        )
        for content in trend.get("contents") or []:
            normalized = normalize_url(content.get("url"))
            if normalized is None:
                continue
            existing = urls.get(normalized)
            if existing is not None and existing != trend_id:
                raise ValueError(
                    f"duplicate url '{normalized}' in '{existing}' and '{trend_id}'"
                )
            urls[normalized] = trend_id
    return {
        "schema_version": SCHEMA_VERSION,
        "trends": summaries,
        "urls": urls,
    }
