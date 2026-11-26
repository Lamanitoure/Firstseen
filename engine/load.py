"""Load YAML data files for First Seen."""

from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def _read_yaml(path: Path) -> dict[str, Any]:
    """Read a UTF-8 YAML file and return its parsed mapping."""
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    return data if isinstance(data, dict) else {}


def load_platforms() -> dict[str, dict[str, Any]]:
    """Return a mapping of platform id to its configuration dict."""
    data = _read_yaml(DATA / "platforms.yaml")
    return {item["id"]: item for item in data.get("platforms", [])}


def load_countries() -> dict[str, dict[str, str]]:
    """Return a mapping of country ISO code to localized names."""
    data = _read_yaml(DATA / "countries.yaml")
    return {item["code"]: item["names"] for item in data.get("countries", [])}


def load_trends(include_fixtures: bool = False) -> list[dict[str, Any]]:
    """Return sorted trend dicts from data/trends, optionally including fixtures."""
    trends_dir = DATA / "trends"
    trends: list[dict[str, Any]] = []
    for path in sorted(trends_dir.glob("*.yaml"), key=lambda p: p.name):
        if path.name.startswith("_"):
            continue
        trend = _read_yaml(path)
        if trend.get("fixture") is True and not include_fixtures:
            continue
        trends.append(trend)
    return trends
