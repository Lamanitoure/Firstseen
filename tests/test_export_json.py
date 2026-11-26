"""Tests for public JSON export builders."""

import copy

import pytest

from engine.export_json import build_index, build_trend_json
from engine.load import load_trends


def load_demo_trend() -> dict:
    """Return the demo-dance fixture trend dict."""
    for trend in load_trends(include_fixtures=True):
        if trend.get("id") == "demo-dance":
            return trend
    raise AssertionError("demo-dance fixture not found")


def test_trend_json() -> None:
    """build_trend_json matches the S5 schema and demo-dance fixture values."""
    data = build_trend_json(load_demo_trend())
    assert data["schema_version"] == "1"
    assert data["id"] == "demo-dance"
    assert data["status"] == "documented"
    assert data["first_seen"]["id"] == "c1"
    assert data["first_seen"]["creator"] == "Creator One"
    assert [step["country"] for step in data["journey"]] == ["CI", "FR", "NG"]
    assert [step["id"] for step in data["journey"]] == ["c1", "c3", "c4"]
    assert [item["id"] for item in data["contents"]] == ["c1", "c2", "c3", "c4", "c5"]
    assert data["claims"][0]["by"] == "Creator Three"
    assert data["claims"][0]["contradicted_by"] == ["c1"]
    assert data["meta"]["last_verified"] == "2026-11-23"
    assert data["meta"]["interpretation"] == "first documented trace, not proof of invention"
    assert data["meta"]["permalink"] == {
        "en": "/en/trend/demo-dance/",
        "fr": "/fr/trend/demo-dance/",
    }


def test_index() -> None:
    """build_index returns schema_version, trends summary list, and normalized urls map."""
    index = build_index([load_demo_trend()])
    assert index["schema_version"] == "1"
    assert index["trends"] == [
        {
            "id": "demo-dance",
            "kind": "dance",
            "names": {"en": "Demo Dance", "fr": "Danse démo"},
        }
    ]
    assert index["urls"]["example.com/tiktok/demo_one/1"] == "demo-dance"
    assert len(index["urls"]) == 5


def test_index_duplicate_url() -> None:
    """Same normalized url across two different trends raises ValueError."""
    first = load_demo_trend()
    second = copy.deepcopy(first)
    second["id"] = "demo-dance-copy"
    with pytest.raises(ValueError, match="duplicate url"):
        build_index([first, second])
