"""Build a Relate graph database from First Seen trend data."""

from pathlib import Path
from typing import Any

from engine.load import load_platforms
from engine.relate_io import close_graph, execute, open_graph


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


def build(path: str | Path, trends: list[dict[str, Any]]) -> None:
    """Build a fresh Relate graph file at path from the given trends."""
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
    finally:
        close_graph(handle)
