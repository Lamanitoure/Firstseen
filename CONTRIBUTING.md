# Contributing to First Seen

Thank you for helping document cultural trend origins openly and accurately.

## Core Editorial Standards

1. **First documented trace only:** Never label anyone an "inventor". Record the earliest verifiable public trace.
2. **No scraping:** Only submit human-curated public URLs and verifiable citations (`https://`).
3. **Neutrality on disputes:** When claims conflict, add a `claims[]` entry with its public source and `contradicted_by` references so both versions appear side by side.
4. **Creator privacy (`V16`):** Linking more than one account handle to the same `creator` requires an explicit public `identity_source` HTTPS URL.

## How to Submit a Trend

1. Open `/en/contribute/` (or `/fr/contribute/`) in the web app to build and validate your YAML against the Zod schema (`V01`–`V18`), **or** copy `data/trends/_TEMPLATE.yaml` to `data/trends/<trend-id>.yaml`.
2. Run validation locally:
   ```bash
   npm run check:data -- --include-fixtures
   npm test
   ```
3. Open a pull request or submit via the GitHub Issue form (`Document a trend`).

## Adding a Language or Platform

- **Language:** Add `locales/<lang>.json` with all keys from `locales/en.json`. No code edits required — `npm test` verifies key parity automatically.
- **Platform:** Add an entry under `platforms[]` in `data/config.yaml` with `hosts` and `canonical_rules`.
