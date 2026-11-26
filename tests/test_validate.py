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


def test_unknown_platform() -> None:
    """An unknown platform on a content produces V05."""
    data = load_fixture()
    data["contents"][0]["platform"] = "myspace"
    assert "V05" in codes(data)


def test_unknown_creator() -> None:
    """An unknown creator on a content produces V06."""
    data = load_fixture()
    data["contents"][0]["creator"] = "p99"
    assert "V06" in codes(data)


def test_bad_date() -> None:
    """An invalid calendar date on a content produces V07."""
    data = load_fixture()
    data["contents"][0]["published"] = "2024-13-40"
    assert "V07" in codes(data)


def test_unknown_country() -> None:
    """An unknown country code on a content produces V08."""
    data = load_fixture()
    data["contents"][0]["country"] = "XX"
    assert "V08" in codes(data)


def test_country_meaning_required() -> None:
    """A non-null country with null country_meaning produces V08."""
    data = load_fixture()
    data["contents"][0]["country_meaning"] = None
    assert "V08" in codes(data)


def test_url_must_be_https() -> None:
    """A non-https content url produces V09."""
    data = load_fixture()
    data["contents"][0]["url"] = "http://example.com/x"
    assert "V09" in codes(data)


def test_bad_certainty() -> None:
    """An unknown certainty on a content produces V10."""
    data = load_fixture()
    data["contents"][0]["certainty"] = "sure"
    assert "V10" in codes(data)


def test_derive_type_required() -> None:
    """Setting derives_from without derive_type produces V11."""
    data = load_fixture()
    data["contents"][1]["derive_type"] = None
    assert "V11" in codes(data)


def test_derives_from_unknown() -> None:
    """Pointing derives_from to an unknown content id produces V11."""
    data = load_fixture()
    data["contents"][1]["derives_from"] = "c99"
    assert "V11" in codes(data)


def test_derived_before_parent() -> None:
    """A derived content published earlier than its parent produces V12."""
    data = load_fixture()
    data["contents"][1]["published"] = "2024-01-01"
    assert "V12" in codes(data)


def test_cycle() -> None:
    """A derivation cycle across contents produces V13."""
    data = load_fixture()
    data["contents"][0]["derives_from"] = "c3"
    data["contents"][0]["derive_type"] = "copy"
    assert "V13" in codes(data)


def test_claim_unknown_content() -> None:
    """A claim referencing an unknown content in contradicted_by produces V14."""
    data = load_fixture()
    data["claims"][0]["contradicted_by"] = ["c99"]
    assert "V14" in codes(data)
