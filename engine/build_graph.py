"""Build a Relate graph database from First Seen trend data."""

import argparse
from pathlib import Path
import sys
from typing import Any

from engine.load import ROOT, load_platforms, load_trends
from engine.relate_io import GRAPH_SUFFIX, close_graph, execute, open_graph

NODE_LABELS = (
    "Trend",
    "Content",
    "Creator",
    "Account",
    "Platform",
    "Country",
    "Claim",
)
EDGE_TYPES = (
    "PART_OF",
    "POSTED_ON",
    "POSTED_BY",
    "BELONGS_TO",
    "DERIVES_FROM",
    "DOCUMENTED_IN",
    "ABOUT",
    "MADE_BY",
    "CONTRADICTED_BY",
)


def _create_platforms(handle: Any) -> None:
    """Create Platform nodes for every configured platform."""
    for platform in load_platforms().values():
        execute(
            handle,
            "CREATE (:Platform {id: $id, name: $name})",
            {"id": platform["id"], "name": platform["name"]},
        )


def _create_trend_node(handle: Any, trend: dict[str, Any]) -> None:
    """Create a Trend node for a single trend."""
    names = trend.get("names") or {}
    execute(
        handle,
        "CREATE (:Trend {id: $id, kind: $kind, name_en: $name_en, name_fr: $name_fr})",
        {
            "id": trend["id"],
            "kind": trend["kind"],
            "name_en": names.get("en", ""),
            "name_fr": names.get("fr", ""),
        },
    )


def _create_creators(
    handle: Any, trend_id: str, creators: list[dict[str, Any]]
) -> None:
    """Create Creator nodes for a trend."""
    for creator in creators:
        execute(
            handle,
            "CREATE (:Creator {uid: $uid, id: $id, display: $display})",
            {
                "uid": f"{trend_id}:{creator['id']}",
                "id": creator["id"],
                "display": creator["display"],
            },
        )


def _create_contents(
    handle: Any, trend_id: str, contents: list[dict[str, Any]]
) -> None:
    """Create Content nodes for a trend."""
    for content in contents:
        execute(
            handle,
            "CREATE (:Content {uid: $uid, id: $id, published: $published, "
            "date_precision: $date_precision, certainty: $certainty, url: $url})",
            {
                "uid": f"{trend_id}:{content['id']}",
                "id": content["id"],
                "published": content["published"],
                "date_precision": content["date_precision"],
                "certainty": content["certainty"],
                "url": content["url"],
            },
        )


def _create_claims(
    handle: Any, trend_id: str, claims: list[dict[str, Any]]
) -> None:
    """Create Claim nodes for a trend."""
    for claim in claims:
        execute(
            handle,
            "CREATE (:Claim {uid: $uid, id: $id, certainty: $certainty, text_en: $text_en})",
            {
                "uid": f"{trend_id}:{claim['id']}",
                "id": claim["id"],
                "certainty": claim["certainty"],
                "text_en": claim["text"]["en"],
            },
        )


def _create_accounts(handle: Any, trends: list[dict[str, Any]]) -> None:
    """Create one Account node per distinct (platform, handle) pair."""
    seen: set[tuple[str, str]] = set()
    for trend in trends:
        for content in trend.get("contents") or []:
            pair = (content["platform"], content["account"])
            if pair in seen:
                continue
            seen.add(pair)
            execute(
                handle,
                "CREATE (:Account {uid: $uid, platform: $platform, handle: $handle})",
                {
                    "uid": f"{pair[0]}:{pair[1]}",
                    "platform": pair[0],
                    "handle": pair[1],
                },
            )


def _create_countries(handle: Any, trends: list[dict[str, Any]]) -> None:
    """Create one Country node per distinct non-null country code used."""
    seen: set[str] = set()
    for trend in trends:
        for content in trend.get("contents") or []:
            code = content.get("country")
            if code is None or code in seen:
                continue
            seen.add(code)
            execute(
                handle,
                "CREATE (:Country {code: $code})",
                {"code": code},
            )


def _create_content_edges(
    handle: Any,
    trend_id: str,
    contents: list[dict[str, Any]],
    seen_accounts: set[str],
) -> None:
    """Create edges originating from Content and Account nodes for a trend."""
    for content in contents:
        content_uid = f"{trend_id}:{content['id']}"
        account_uid = f"{content['platform']}:{content['account']}"
        creator_uid = f"{trend_id}:{content['creator']}"
        execute(
            handle,
            "MATCH (c:Content {uid: $c}), (t:Trend {id: $t}) CREATE (c)-[:PART_OF]->(t)",
            {"c": content_uid, "t": trend_id},
        )
        execute(
            handle,
            "MATCH (c:Content {uid: $c}), (p:Platform {id: $p}) CREATE (c)-[:POSTED_ON]->(p)",
            {"c": content_uid, "p": content["platform"]},
        )
        execute(
            handle,
            "MATCH (c:Content {uid: $c}), (a:Account {uid: $a}) CREATE (c)-[:POSTED_BY]->(a)",
            {"c": content_uid, "a": account_uid},
        )
        if account_uid not in seen_accounts:
            seen_accounts.add(account_uid)
            execute(
                handle,
                "MATCH (a:Account {uid: $a}), (cr:Creator {uid: $cr}) CREATE (a)-[:BELONGS_TO]->(cr)",
                {"a": account_uid, "cr": creator_uid},
            )
        country = content.get("country")
        if country is not None:
            execute(
                handle,
                "MATCH (c:Content {uid: $c}), (co:Country {code: $co}) CREATE (c)-[:DOCUMENTED_IN]->(co)",
                {"c": content_uid, "co": country},
            )
        parent = content.get("derives_from")
        if parent is not None:
            execute(
                handle,
                "MATCH (a:Content {uid: $src}), (b:Content {uid: $dst}) "
                "CREATE (a)-[:DERIVES_FROM {type: $type}]->(b)",
                {
                    "src": content_uid,
                    "dst": f"{trend_id}:{parent}",
                    "type": content["derive_type"],
                },
            )


def _create_claim_edges(
    handle: Any, trend_id: str, claims: list[dict[str, Any]]
) -> None:
    """Create edges originating from Claim nodes for a trend."""
    for claim in claims:
        claim_uid = f"{trend_id}:{claim['id']}"
        creator_uid = f"{trend_id}:{claim['by']}"
        execute(
            handle,
            "MATCH (k:Claim {uid: $k}), (t:Trend {id: $t}) CREATE (k)-[:ABOUT]->(t)",
            {"k": claim_uid, "t": trend_id},
        )
        execute(
            handle,
            "MATCH (k:Claim {uid: $k}), (cr:Creator {uid: $cr}) CREATE (k)-[:MADE_BY]->(cr)",
            {"k": claim_uid, "cr": creator_uid},
        )
        for cid in claim.get("contradicted_by") or []:
            execute(
                handle,
                "MATCH (k:Claim {uid: $k}), (c:Content {uid: $c}) CREATE (k)-[:CONTRADICTED_BY]->(c)",
                {"k": claim_uid, "c": f"{trend_id}:{cid}"},
            )


def _read_counts(handle: Any) -> dict[str, dict[str, int]]:
    """Query node and relationship counts back from the graph."""
    nodes: dict[str, int] = {}
    for label in NODE_LABELS:
        rows = execute(handle, f"MATCH (n:{label}) RETURN count(n) AS n")
        nodes[label] = rows[0]["n"] if rows else 0
    edges: dict[str, int] = {}
    for rel_type in EDGE_TYPES:
        rows = execute(handle, f"MATCH ()-[r:{rel_type}]->() RETURN count(r) AS n")
        edges[rel_type] = rows[0]["n"] if rows else 0
    return {"nodes": nodes, "edges": edges}


def build(path: str | Path, trends: list[dict[str, Any]]) -> dict[str, dict[str, int]]:
    """Build a fresh Relate graph file at path and return node and edge counts."""
    target = Path(path)
    if target.exists():
        target.unlink()
    target.parent.mkdir(parents=True, exist_ok=True)
    handle = open_graph(target)
    try:
        _create_platforms(handle)
        for trend in trends:
            trend_id = trend["id"]
            _create_trend_node(handle, trend)
            _create_creators(handle, trend_id, trend.get("creators") or [])
            _create_contents(handle, trend_id, trend.get("contents") or [])
            _create_claims(handle, trend_id, trend.get("claims") or [])
        _create_accounts(handle, trends)
        _create_countries(handle, trends)
        seen_accounts: set[str] = set()
        for trend in trends:
            trend_id = trend["id"]
            _create_content_edges(
                handle, trend_id, trend.get("contents") or [], seen_accounts
            )
            _create_claim_edges(handle, trend_id, trend.get("claims") or [])
        return _read_counts(handle)
    finally:
        close_graph(handle)


def _build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for graph building."""
    parser = argparse.ArgumentParser(description="Build the First Seen Relate graph.")
    parser.add_argument(
        "--include-fixtures",
        action="store_true",
        help="Include trend files marked with fixture: true.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Build the Relate graph from trend data and print node/edge counts."""
    args = _build_parser().parse_args(argv)
    trends = load_trends(include_fixtures=args.include_fixtures)
    graph_path = ROOT / "graph" / f"firstseen{GRAPH_SUFFIX}"
    counts = build(graph_path, trends)
    print("nodes:", " ".join(f"{k}={v}" for k, v in counts["nodes"].items()))
    print("edges:", " ".join(f"{k}={v}" for k, v in counts["edges"].items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
