"""Tests for trend structural validation."""

from pathlib import Path

import yaml

from engine.validate import validate_trend

FIXTURE_PATH = Path(__file__).resolve().parent.parent / "data" / "trends" / "demo-dance.yaml"
PLATFORMS = {"tiktok", "instagram", "youtube", "x"}
COUNTRIES = {"CI", "FR", "NG", "SN", "GH", "CM", "US", "GB", "ZA", "MA", "KE", "BR"}


def load_fixture() -> dict:
    """Load a fresh copy of the demo-dance fixture YAML."""
    with FIXTURE_PATH.open("r", encoding="utf-8") as handle:
        return yaml.safe_load(handle)


def codes(data: object) -> set[str]:
    """Return the set of validation error code prefixes for data."""
    return {err.split(":", 1)[0] for err in validate_trend(data, PLATFORMS, COUNTRIES)}


def test_fixture_is_valid() -> None:
    """The demo-dance fixture passes validation with zero errors."""
    assert validate_trend(load_fixture(), PLATFORMS, COUNTRIES) == []


def test_not_a_mapping() -> None:
    """Passing a non-dict produces only V01."""
    assert codes([]) == {"V01"}


def test_missing_key() -> None:
    """Deleting a required top-level key produces V01."""
    data = load_fixture()
    del data["claims"]
    assert "V01" in codes(data)


def test_bad_id() -> None:
    """An id with uppercase or spaces produces V02."""
    data = load_fixture()
    data["id"] = "Bad Id"
    assert "V02" in codes(data)


def test_bad_kind() -> None:
    """An unknown kind produces V02."""
    data = load_fixture()
    data["kind"] = "song"
    assert "V02" in codes(data)


def test_missing_english_name() -> None:
    """Missing names.en produces V03."""
    data = load_fixture()
    data["names"] = {"fr": "Seulement français"}
    assert "V03" in codes(data)


def test_duplicate_content_id() -> None:
    """Duplicate content ids produce V04."""
    data = load_fixture()
    data["contents"][1]["id"] = "c1"
    assert "V04" in codes(data)


def test_no_contents() -> None:
    """An empty contents list produces V15."""
    data = load_fixture()
    data["contents"] = []
    assert "V15" in codes(data)
