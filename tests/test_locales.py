"""Tests for First Seen locale files."""

import json
from pathlib import Path

LOCALES_DIR = Path(__file__).resolve().parent.parent / "locales"
LANGS = ("en", "fr")


def _load_locale(lang: str) -> dict[str, str]:
    """Load and parse a UTF-8 locale JSON file."""
    path = LOCALES_DIR / f"{lang}.json"
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def test_same_keys() -> None:
    """en.json and fr.json define the exact same set of keys."""
    en_keys = set(_load_locale("en"))
    fr_keys = set(_load_locale("fr"))
    assert en_keys == fr_keys


def test_no_empty_values() -> None:
    """Every value in en.json and fr.json is a non-empty string once trimmed."""
    for lang in LANGS:
        data = _load_locale(lang)
        for key, value in data.items():
            assert isinstance(value, str) and value.strip(), (
                f"empty or non-string value in {lang}.json for key '{key}'"
            )
