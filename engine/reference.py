"""Pure-Python reference answers for First Seen trend questions."""

from typing import Any


def first_seen(trend: dict[str, Any]) -> dict[str, Any] | None:
    """Return the earliest content dict by (published, id), or None if empty."""
    contents = trend.get("contents") or []
    if not contents:
        return None
    return min(contents, key=lambda item: (item["published"], item["id"]))


def chain_to_root(trend: dict[str, Any], content_id: str) -> list[str]:
    """Return content ids from derivation root down to content_id."""
    contents = trend.get("contents") or []
    by_id = {item["id"]: item for item in contents}
    chain: list[str] = []
    current: str | None = content_id
    for _ in range(len(contents)):
        if current is None or current not in by_id:
            break
        chain.append(current)
        current = by_id[current].get("derives_from")
    chain.reverse()
    return chain


def path_to_country(trend: dict[str, Any], country_code: str) -> list[str] | None:
    """Return the root-to-content derivation path for the earliest content in country_code."""
    contents = trend.get("contents") or []
    matches = [item for item in contents if item.get("country") == country_code]
    if not matches:
        return None
    earliest = min(matches, key=lambda item: (item["published"], item["id"]))
    return chain_to_root(trend, earliest["id"])


def conflicting_claims(trend: dict[str, Any]) -> list[dict[str, Any]]:
    """Return claims that have at least one contradicting content id."""
    results: list[dict[str, Any]] = []
    for claim in trend.get("claims") or []:
        contradicted = claim.get("contradicted_by") or []
        if contradicted:
            results.append(
                {
                    "id": claim["id"],
                    "certainty": claim["certainty"],
                    "contradicted_by": list(contradicted),
                }
            )
    return results
