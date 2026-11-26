"""In-memory Python reference backend matching the RelateBackend interface."""

from typing import Any

from engine import reference


class ReferenceBackend:
    """Query backend evaluating First Seen rules directly on trend dicts."""

    def __init__(self, trends: list[dict[str, Any]]) -> None:
        """Index trend dicts by their id."""
        self._by_id: dict[str, dict[str, Any]] = {
            trend["id"]: trend for trend in trends
        }

    def first_seen(self, trend_id: str) -> dict[str, Any] | None:
        """Return the earliest documented content dict for trend_id, or None."""
        trend = self._by_id.get(trend_id)
        if trend is None:
            return None
        item = reference.first_seen(trend)
        if item is None:
            return None
        return {"id": item["id"], "published": item["published"]}

    def path_to_country(self, trend_id: str, country: str) -> list[str] | None:
        """Return root-to-content ids for the earliest content in country, or None."""
        trend = self._by_id.get(trend_id)
        if trend is None:
            return None
        return reference.path_to_country(trend, country)

    def conflicting_claims(self, trend_id: str) -> list[dict[str, Any]]:
        """Return conflicting claims for trend_id with sorted contradicted_by ids."""
        trend = self._by_id.get(trend_id)
        if trend is None:
            return []
        return [
            {
                "id": claim["id"],
                "certainty": claim["certainty"],
                "contradicted_by": sorted(claim["contradicted_by"]),
            }
            for claim in reference.conflicting_claims(trend)
        ]

    def close(self) -> None:
        """Close the backend (no-op for in-memory reference data)."""
        return None
