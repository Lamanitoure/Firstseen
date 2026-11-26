"""Tests for First Seen trend data validation."""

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


def codes(data) -> set[str]:
    """Return the set of Vxx error code prefixes returned by validate_trend."""
    return {err.split(":", 1)[0] for err in validate_trend(data, PLATFORMS, COUNTRIES)}


def test_fixture_is_valid() -> None:
    """The demo-dance fixture passes all validation checks."""
    assert validate_trend(load_fixture(), PLATFORMS, COUNTRIES) == []


def test_not_a_mapping() -> None:
    """Passing a non-dict produces only V01."""
    assert codes([]) == {"V01"}


def test_missing_key() -> None:
    """Missing required top-level key produces V01."""
    data = load_fixture()
    del data["claims"]
    assert "V01" in codes(data)


def test_bad_id() -> None:
    """Invalid trend id format produces V02."""
    data = load_fixture()
    data["id"] = "Bad Id"
    assert "V02" in codes(data)


def test_bad_kind() -> None:
    """Unknown trend kind produces V02."""
    data = load_fixture()
    data["kind"] = "song"
    assert "V02" in codes(data)


def test_missing_english_name() -> None:
    """Missing English name produces V03."""
    data = load_fixture()
    data["names"] = {"fr": "Seulement français"}
    assert "V03" in codes(data)


def test_duplicate_content_id() -> None:
    """Duplicate content id produces V04."""
    data = load_fixture()
    data["contents"][1]["id"] = "c1"
    assert "V04" in codes(data)


def test_no_contents() -> None:
    """Empty contents list produces V15."""
    data = load_fixture()
    data["contents"] = []
    assert "V15" in codes(data)


def test_unknown_platform() -> None:
    """Unknown content platform produces V05."""
    data = load_fixture()
    data["contents"][0]["platform"] = "myspace"
    assert "V05" in codes(data)


def test_unknown_creator() -> None:
    """Unknown content creator produces V06."""
    data = load_fixture()
    data["contents"][0]["creator"] = "p99"
    assert "V06" in codes(data)


def test_bad_date() -> None:
    """Invalid published date produces V07."""
    data = load_fixture()
    data["contents"][0]["published"] = "2024-13-40"
    assert "V07" in codes(data)


def test_unknown_country() -> None:
    """Unknown country code produces V08."""
    data = load_fixture()
    data["contents"][0]["country"] = "XX"
    assert "V08" in codes(data)


def test_country_meaning_required() -> None:
    """Null country_meaning when country is set produces V08."""
    data = load_fixture()
    data["contents"][0]["country_meaning"] = None
    assert "V08" in codes(data)


def test_url_must_be_https() -> None:
    """Non-https content url produces V09."""
    data = load_fixture()
    data["contents"][0]["url"] = "http://example.com/x"
    assert "V09" in codes(data)


def test_bad_certainty() -> None:
    """Invalid certainty produces V10."""
    data = load_fixture()
    data["contents"][0]["certainty"] = "sure"
    assert "V10" in codes(data)


def test_derive_type_required() -> None:
    """Setting derives_from without derive_type produces V11."""
    data = load_fixture()
    data["contents"][1]["derive_type"] = None
    assert "V11" in codes(data)


def test_derives_from_unknown() -> None:
    """Referencing unknown parent in derives_from produces V11."""
    data = load_fixture()
    data["contents"][1]["derives_from"] = "c99"
    assert "V11" in codes(data)


def test_derived_before_parent() -> None:
    """Derived content dated earlier than parent produces V12."""
    data = load_fixture()
    data["contents"][1]["published"] = "2024-01-01"
    assert "V12" in codes(data)


def test_cycle() -> None:
    """Circular derivation chain produces V13."""
    data = load_fixture()
    data["contents"][0]["derives_from"] = "c3"
    data["contents"][0]["derive_type"] = "copy"
    assert "V13" in codes(data)


def test_claim_unknown_content() -> None:
    """Unknown content id in claim contradicted_by produces V14."""
    data = load_fixture()
    data["claims"][0]["contradicted_by"] = ["c99"]
    assert "V14" in codes(data)
