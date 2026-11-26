"""CLI command to validate all trend YAML files."""

import argparse
import sys

from engine.load import load_countries, load_platforms, load_trends
from engine.validate import validate_trend


def _build_parser() -> argparse.ArgumentParser:
    """Build the CLI argument parser for trend validation."""
    parser = argparse.ArgumentParser(description="Validate First Seen trend YAML files.")
    parser.add_argument(
        "--include-fixtures",
        action="store_true",
        help="Include trend files marked with fixture: true.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Validate trend files, print errors, and return exit code 0 or 1."""
    args = _build_parser().parse_args(argv)
    platforms = set(load_platforms())
    countries = set(load_countries())
    trends = load_trends(include_fixtures=args.include_fixtures)
    error_count = 0
    for trend in trends:
        trend_id = trend.get("id") or "?"
        for err in validate_trend(trend, platforms, countries):
            print(f"{trend_id}: {err}")
            error_count += 1
    print(f"checked {len(trends)} trend(s), {error_count} error(s)")
    return 1 if error_count > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
