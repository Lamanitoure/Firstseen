"""Tests for pure-Python reference answers on trend data."""

from engine.load import load_trends
from engine.reference import conflicting_claims, first_seen, path_to_country


def load_demo_trend() -> dict:
    """Return the demo-dance fixture trend dict."""
    for trend in load_trends(include_fixtures=True):
        if trend.get("id") == "demo-dance":
            return trend
    raise AssertionError("demo-dance fixture not found")


def test_first_seen() -> None:
    """Earliest content in demo-dance is c1."""
    trend = load_demo_trend()
    assert first_seen(trend)["id"] == "c1"


def test_path_to_country() -> None:
    """Derivation paths to CI, FR, NG, and missing BR match reference answers."""
    trend = load_demo_trend()
    assert path_to_country(trend, "CI") == ["c1"]
    assert path_to_country(trend, "FR") == ["c1", "c2", "c3"]
    assert path_to_country(trend, "NG") == ["c1", "c2", "c3", "c4"]
    assert path_to_country(trend, "BR") is None


def test_conflicting_claims() -> None:
    """Conflicting claims returns k1 with its contradicted_by list."""
    trend = load_demo_trend()
    assert conflicting_claims(trend) == [
        {"id": "k1", "certainty": "to_confirm", "contradicted_by": ["c1"]}
    ]
