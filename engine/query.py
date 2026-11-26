"""Unified query layer backed by Relate Cypher rules."""

from pathlib import Path
from typing import Any

from engine.relate_io import GRAPH_SUFFIX, close_graph, execute, open_graph

RULES_DIR = Path(__file__).resolve().parent.parent / "rules"


class RelateBackend:
    """Query backend executing First Seen Cypher rules on a Relate graph."""

    def __init__(self, path: str | Path) -> None:
        """Open the Relate graph at path."""
        self._handle = open_graph(path)

    def _run_rule(self, rule_name: str, params: dict[str, Any]) -> list[dict[str, Any]]:
        """Read a Cypher rule file from rules/ and execute it with params."""
        cypher = (RULES_DIR / f"{rule_name}.cypher").read_text(encoding="utf-8")
        return execute(self._handle, cypher, params)

    def first_seen(self, trend_id: str) -> dict[str, Any] | None:
        """Return the earliest documented content dict for trend_id, or None."""
        rows = self._run_rule("first_seen", {"trend": trend_id})
        if not rows:
            return None
        row = rows[0]
        return {"id": row["id"], "published": row["published"]}

    def path_to_country(self, trend_id: str, country: str) -> list[str] | None:
        """Return root-to-content ids for the earliest content in country, or None."""
        rows = self._run_rule(
            "path_to_country", {"trend": trend_id, "country": country}
        )
        if not rows:
            return None
        return list(reversed(rows[0]["chain"]))

    def conflicting_claims(self, trend_id: str) -> list[dict[str, Any]]:
        """Return conflicting claims for trend_id with sorted contradicted_by ids."""
        rows = self._run_rule("conflicting_claims", {"trend": trend_id})
        return [
            {
                "id": row["id"],
                "certainty": row["certainty"],
                "contradicted_by": sorted(row["contradicted_by"]),
            }
            for row in rows
        ]

    def close(self) -> None:
        """Close the underlying Relate graph handle."""
        close_graph(self._handle)


__all__ = ["GRAPH_SUFFIX", "RelateBackend"]
