"""CLI command to validate all trend YAML files."""

import argparse
import sys
from typing import Any

from engine.load import load_countries, load_platforms, load_trends
from engine.validate import validate_trend


def _trend_label(trend: Any) -> str:
    """Return the trend id for error messages, or '?' when missing."""
    if isinstance(trend, dict):
        trend_id = trend.get("id")
        if isinstance(trend_id, str) and trend_id:
            return trend_id
    return "?"


def check_all(include_fixtures: bool = False) -> tuple[int, list[str]]:
    """Validate loaded trends and return (trend_count, formatted_errors)."""
    platforms = set(load_platforms())
    countries = set(load_countries())
    trends = load_trends(include_fixtures=include_fixtures)
    formatted_errors: list[str] = []
    for trend in trends:
        label = _trend_label(trend)
        for error in validate_trend(trend, platforms, countries):
            formatted_errors.append(f"{label}: {error}")
    return len(trends), formatted_errors


def _build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for data checking."""
    parser = argparse.ArgumentParser(description="Validate First Seen trend YAML files.")
    parser.add_argument(
        "--include-fixtures",
        action="store_true",
        help="Include trend files marked with fixture: true.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Run data validation from the command line and return exit status."""
    args = _build_parser().parse_args(argv)
    count, errors = check_all(include_fixtures=args.include_fixtures)
    for line in errors:
        print(line)
    print(f"checked {count} trend(s), {len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
