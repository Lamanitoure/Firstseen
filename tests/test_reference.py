"""Tests for pure-Python reference answers."""

from engine.load import load_trends
from engine.reference import conflicting_claims, first_seen, path_to_country


def load_demo_trend() -> dict:
    """Return the demo-dance fixture trend dict."""
    for trend in load_trends(include_fixtures=True):
        if trend.get("id") == "demo-dance":
            return trend
    raise AssertionError("demo-dance fixture not found")


def test_first_seen() -> None:
    """first_seen returns c1 on the demo-dance fixture."""
    t = load_demo_trend()
    item = first_seen(t)
    assert item is not None
    assert item["id"] == "c1"


def test_path_to_country() -> None:
    """path_to_country returns expected derivation chains on the fixture."""
    t = load_demo_trend()
    assert path_to_country(t, "CI") == ["c1"]
    assert path_to_country(t, "FR") == ["c1", "c2", "c3"]
    assert path_to_country(t, "NG") == ["c1", "c2", "c3", "c4"]
    assert path_to_country(t, "BR") is None


def test_conflicting_claims() -> None:
    """conflicting_claims returns k1 on the demo-dance fixture."""
    t = load_demo_trend()
    assert conflicting_claims(t) == [
        {"id": "k1", "certainty": "to_confirm", "contradicted_by": ["c1"]}
    ]
