"""Single module encapsulating all Relate database interactions."""

from pathlib import Path
import tempfile
from typing import Any

import relate

GRAPH_SUFFIX = ".rl"


def open_graph(path: str | Path) -> Any:
    """Open or create a single-file Relate graph at path and return its handle."""
    target = str(path)
    if target != ":memory:":
        Path(target).parent.mkdir(parents=True, exist_ok=True)
    return relate.connect(target)


def close_graph(handle: Any) -> None:
    """Close an open Relate graph handle."""
    handle.close()


def execute(
    handle: Any, cypher: str, params: dict[str, Any] | None = None
) -> list[dict[str, Any]]:
    """Run one Cypher statement with named params and return rows as dicts."""
    result = handle.execute(cypher, params or {})
    rows = result.data()
    if not rows:
        return []
    return [row if isinstance(row, dict) else dict(row) for row in rows]


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / f"self_test{GRAPH_SUFFIX}"
        conn = open_graph(db_path)
        try:
            execute(conn, "CREATE (:T {id: $id})", {"id": "a"})
            rows = execute(conn, "MATCH (n:T) RETURN n.id AS id")
        finally:
            close_graph(conn)
    if rows == [{"id": "a"}]:
        print("relate_io ok")
