# First Seen — Spec and Tasks

Specification and task list for the coding agent. Start with S0 (the rules). Do one task, then stop.

## 1. Agent rules and workflow

### S0 — Agent rules (read at the start of every session, then follow them)

1. **One microtask per turn.** When its Check passes: update `PROGRESS.md`, commit (PROGRESS.md included), print the REPORT, then STOP. Never start the next task until the user writes `continue`.
2. **Read only** S0, `PROGRESS.md`, the current task block, and the spec sections the task lists after READ. Print blocks with `bash tools/show.sh <ID>`. Never open the whole `docs/SPEC.md`.
3. **Touch only the files the task lists.** No refactoring, no renaming, no extra features, no "improvements".
4. **EXACT applies to data and texts** (YAML data, locale texts, fixed sentences). Copy them character for character. Code is written by you, following the behavior described in the task.
5. **Never invent Relate commands or APIs.** Use only what is written in `docs/relate-notes.md`. If it is missing or unclear, STOP and ask the user.
6. **If a command fails twice, STOP.** Print the command and the full error text. Do not try a third fix without the user.
7. **Install nothing** that the task does not name. Do not upgrade versions.
8. **No real personal data.** Only the fictional fixture until the user provides public sources (tasks T9.x).
9. **English only** in code, comments and commit messages. No visible text in code or templates: only keys from `locales/*.json`.
10. **Never edit `docs/SPEC.md`.**
11. **ASK USER:** when a task says ASK USER, ask exactly that question, then STOP and wait for the answer. Never answer it yourself.
12. **If the Check output differs from the expected output, the task is NOT done.** Report FAIL.
13. Python commands run inside the virtual environment: `source .venv/bin/activate` first.
14. **Tests first.** When a task gives a test table, write exactly those tests first, run them and see them FAIL, then write the code until they pass. Test names are given; the number of passing tests in the Check must match exactly.
15. **Standard library first.** Use only the packages named in T0.5 (PyYAML, Jinja2, pytest, mcp, the Relate package). No pandas, no web frameworks, no JavaScript frameworks or bundlers.
16. **Small functions, plain code, no cleverness.** One job per function, clear names, a short docstring per public function.

**PROGRESS.md format.** Line 1 is `NEXT: <task id>`. Every finished task adds one line `DONE <id> <YYYY-MM-DD>`. After a task, replace line 1 with the id of the next task in the task index (section 3).

**REPORT format (print exactly this, then stop):**

```
REPORT <task id>
Status: PASS or FAIL
Files created/changed: <list>
Commands run and output: <paste the Check output>
Commit: <hash or none>
Next: <next task id>
Waiting for: continue
```

## 2. Specification (reference — read only when a task says READ)

### S1 — Product

First Seen is an open archive that shows where trends (dance, sound, challenge, meme) come from and how they travelled, with a proof for every step.

- It documents the **first documented trace**. It never says "inventor" or "creator proven".
- It is **not** a popularity tool and it **never scrapes** platforms. Data is typed by humans from public sources.
- Default language English, second language French, a link at the top switches language.
- The public interface uses no technical words (no "graph", "Cypher", "MCP").
- Not in the contest version: image or sound search, AI features, WebMCP, WhatsApp, remote server, user accounts.

### S2 — Repository layout

```
first-seen/
  README.md  LICENSE  CONTRIBUTING.md  CODE_OF_CONDUCT.md  PROGRESS.md
  package.json  pytest.ini  requirements.txt  .gitignore
  docs/        SPEC.md  relate-notes.md  mcp.md  for-agents.md  takedown.md  submission.md
  data/        platforms.yaml  countries.yaml  LICENSE-DATA.md
  data/trends/ <trend-id>.yaml  _TEMPLATE.yaml
  rules/       first_seen.cypher  path_to_country.cypher  conflicting_claims.cypher
  engine/      schema.py load.py validate.py check_data.py normalize.py reference.py
               export_json.py build_site.py build_all.py build_graph.py query.py
               backends.py answers.py
  graph/       firstseen<suffix>            (the Relate single file, committed)
  locales/     en.json  fr.json
  templates/   base.html  home.html  trend.html  redirect.html
  site/assets/ style.css  app.js  normalize.js  share.js  story.js
  site/        (generated: en/ fr/ data/ index.html sitemap.xml robots.txt)
  mcp_server/  __init__.py  server.py       (NOT named "mcp": that would shadow the SDK)
  tests/       test_*.py  normalize.test.mjs
  tools/       show.sh
  scratch/     (ignored by git: experiments)
  .github/     workflows/ci.yml  workflows/pages.yml  ISSUE_TEMPLATE/*.yml
```

### S3 — Data format

One YAML file per trend in `data/trends/`. Start from `data/trends/_TEMPLATE.yaml`. Files whose name starts with `_` are ignored. A file with `fixture: true` is demo data, ignored unless `--include-fixtures` is passed.

- Allowed values: `kind` = dance, sound, challenge, meme · `certainty` = documented, probable, to_confirm · `derive_type` = copy, remix, duet, reply · `date_precision` = day, month, year · `country_meaning` = documented_in, creator_based.
- Dates are quoted `"YYYY-MM-DD"`. For month or year precision use the 1st (`"2024-03-01"`).
- `country` is an ISO code listed in `data/countries.yaml`, or `null`. It means "where the content is documented", not "where the creator lives", unless `country_meaning` says `creator_based`.
- All links start with `https://`. Each content has a `url` (the content) and `source.url` (a public page that documents it).
- Validation codes: V01 missing key · V02 bad id or kind · V03 `names.en` or `summary.en` missing · V04 duplicate id · V05 unknown platform · V06 unknown creator · V07 bad date or precision · V08 bad country or `country_meaning` · V09 link not https · V10 bad certainty · V11 bad `derives_from` or `derive_type` · V12 derived content older than its parent · V13 derivation cycle · V14 bad claim · V15 no content.

### S4 — Graph model and rules

Nodes (property `uid` is globally unique): **Trend**(id, kind, name_en, name_fr) · **Content**(uid, id, published, date_precision, certainty, url) · **Creator**(uid, id, display) · **Account**(uid, platform, handle) · **Platform**(id, name) · **Country**(code) · **Claim**(uid, id, certainty, text_en).

`uid` formats: Content `<trend>:<content id>` · Creator `<trend>:<creator id>` · Claim `<trend>:<claim id>` · Account `<platform>:<handle>`.

Edges: `(Content)-[:PART_OF]->(Trend)` · `(Content)-[:POSTED_ON]->(Platform)` · `(Content)-[:POSTED_BY]->(Account)` · `(Account)-[:BELONGS_TO]->(Creator)` · `(Content)-[:DERIVES_FROM {type}]->(Content)` · `(Content)-[:DOCUMENTED_IN]->(Country)` · `(Claim)-[:ABOUT]->(Trend)` · `(Claim)-[:MADE_BY]->(Creator)` · `(Claim)-[:CONTRADICTED_BY]->(Content)`.

Three rules (Cypher in `rules/`, pure-Python twin in `engine/reference.py`; both must agree):

1. **first_seen**: the content of the trend with the smallest `published` (ties: smallest `id`).
2. **path_to_country**: take the earliest content documented in that country (ties: smallest `id`), then follow `DERIVES_FROM` up to the root. Return ids from root to that content.
3. **conflicting_claims**: claims that have at least one `CONTRADICTED_BY` content.

Expected answers on the fixture `demo-dance`:

| Question | Answer |
|---|---|
| first_seen | `c1` |
| path_to_country CI | `["c1"]` |
| path_to_country FR | `["c1","c2","c3"]` |
| path_to_country NG | `["c1","c2","c3","c4"]` |
| path_to_country BR | none |
| conflicting_claims | `[{"id":"k1","certainty":"to_confirm","contradicted_by":["c1"]}]` |

### S5 — Output files

`site/data/<trend-id>.json` (language-neutral values, text fields are `{"en":..,"fr":..}`): `schema_version`, `id`, `kind`, `names`, `summary`, `status` ("documented"), `first_seen`, `journey` (first content per country, chronological), `contents` (all, chronological), `claims`, `meta` (`license`, `last_verified`, `interpretation`, `permalink` per language).

`site/data/index.json`: `schema_version`, `trends` (id, kind, names), `urls` (normalized content link → trend id). Link normalization (same in Python and JavaScript): trim, add `https://` if no scheme, lowercase host, drop leading `www.`, drop query and fragment, drop trailing `/`, result is `host + path`; `null` if the text has spaces or the host has no dot.

### S6 — Site and languages

- Pages: `site/index.html` (redirect to `en/`), `site/<lang>/index.html`, `site/<lang>/trend/<id>/index.html`, plus `sitemap.xml`, `robots.txt`. One URL per language. The language switch is a normal link (`id="lang-toggle"`), not a script.
- All links are relative, using `data-root` on `<html>` (`../` on home pages, `../../../` on trend pages), so the site works under a GitHub Pages sub-path.
- Required element ids: `search-form`, `q`, `unknown`, `lang-toggle`, `first-seen`, `journey`, `conflict`, `share-btn`, `firstseen-data`.
- Visible text comes only from `locales/<lang>.json`; a missing French key falls back to English.
- The story is real HTML written at build time, so readers and agents that do not run JavaScript still see it.
- Serve locally with `python3 -m http.server 8000 --directory site` (opening files directly breaks `fetch`).

### S7 — AI readability

Five layers: (1) real HTML pages, (2) JSON-LD and the embedded `firstseen-data` JSON in each page, (3) downloadable JSON files and the graph file, (4) the MCP server, (5) later: WebMCP. Rules: an unknown trend returns `status: "not_documented"` (never an empty answer); every answer carries source, certainty, `last_verified`, `license`, `permalink` and `interpretation` = "first documented trace, not proof of invention".

### S8 — Safety, privacy, licences

- Only public information, each fact with a public source. No platform content is stored: only links, handles, dates and sourced facts.
- Link two accounts to one person only if the person shows it publicly themselves (and put that source in the file).
- Wording: "first documented trace", never "inventor".
- Anyone can ask for a correction or removal (`docs/takedown.md`, issue template).
- Code: MIT. Data: CC BY 4.0. Declare the use of an AI coding agent in the contest submission.

### S9 — Contest facts

Relate by Neo4j hackathon (Devpost). Deadline 2026-12-11 18:00 Pacific = 2026-12-12 02:00 in Abidjan; aim to submit by 2026-12-10. Project must be started on or after 2026-11-11. Public GitHub repo with topic `relate`, open licence, kept public until results. Submission: title, description, repo link, setup instructions, demo video of 2 minutes or less made by the author, list of Relate/third-party/AI tools, declaration of significant AI use, Relate mode "single file". Five equally weighted criteria: creativity, usefulness, completeness, clarity, effective use of Relate. No personal data of third parties without permission.

### S10 — Fact sheet format (input of task T9.2)

The user gives one fact sheet per trend, in exactly this format. Every field is filled (write `none` when there is nothing). Never invent a value.

```
TREND: <english name> | <french name> | <dance, sound, challenge or meme>
SUMMARY: <one or two sentences in English> | <in French, or none>
CREATORS: p1 = <name as publicly credited>; p2 = <...>
CONTENT c1: <platform> | <account> | <creator id> | <YYYY-MM-DD> | <day, month or year> | <country code or none> | <content link> | <derives from cN or none> | <copy, remix, duet, reply or none> | <documented, probable or to_confirm> | <source link> | <date the source was read>
CLAIM k1: <creator id> | <what they claim> | <source link> | <contradicted by cN> | <certainty>
```

## 3. Task index

Task ids are not contiguous on purpose (the missing ids are steps done by the user, outside this document). Start state: an empty cloned repository that contains only `docs/SPEC.md`.

Phase 0 — Setup: T0.2 folders and .gitignore · T0.3 block viewer script · T0.4 progress file · T0.5 Python environment · T0.6 licences · T0.7 first push.
Phase 1 — Relate discovery: T1.1 docs · T1.2 install · T1.3 graph file · T1.4 write and read · T1.5 Cypher features · T1.6 WebAssembly · T1.7 Relate MCP · T1.8 decision.
Phase 2 — Data core: T2.1 allowed values · T2.2 platforms and countries · T2.3 demo fixture · T2.4 YAML template · T2.5 loader · T2.6 validator: structure · T2.7 validator: contents · T2.8 validator: derivations · T2.9 validator: claims · T2.10 data checker command · T2.11 link normalization · T2.12 reference answers · T2.13 trend JSON · T2.14 index JSON.
Phase 3 — Graph: T3.1 relate_io · T3.2 graph nodes · T3.3 graph edges and counts · T3.4 rule first_seen · T3.5 rule path_to_country · T3.6 rule conflicting_claims · T3.7 query layer · T3.8 parity tests.
Phase 4 — Site: T4.1 locales · T4.2 styles · T4.3 base template · T4.4 home template · T4.5 trend template · T4.6 generator: home pages · T4.7 generator: trend pages · T4.8 generator: sitemap and robots · T4.9 build_all · T4.10 JS link normalization · T4.11 search script · T4.12 share image.
Phase 5 — Graph in the pipeline: T5.1 graph in build_all.
Phase 6 — MCP: T6.1 trend lookup · T6.2 answers: find_origin · T6.3 answers: path_between · T6.4 MCP server · T6.5 MCP guide.
Phase 7 — CI and deploy: T7.1 CI · T7.2 Pages workflow · T7.3 issue forms.
Phase 8 — Docs: T8.1 README · T8.2 contributing · T8.3 code of conduct · T8.4 takedown · T8.5 agent guide.
Phase 9 — Real data: T9.2 write a trend file from a fact sheet · T9.3 rebuild · T9.4 drop the fixture.
Phase 10 — Submission: T10.2 submission text.

Order of ids is the order of work. After T9.2 for the last trend the user writes `all trends done`. After T10.2 print "ALL DONE".

## 4. Tasks

Every task ends with the **standard finish**: set line 1 of `PROGRESS.md` to the next id, add the `DONE` line, commit (with the message given), print the REPORT, STOP.

### Phase 0 — Setup

### T0.2 — Folders and .gitignore

**Goal:** the empty folder structure and the ignore list.
**Do:**
1. Create these folders (S2): `docs data/trends rules engine graph locales templates site/assets mcp_server tests tools scratch .github/workflows .github/ISSUE_TEMPLATE`.
2. Create `.gitignore` containing exactly these lines, one per line: `.venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`, `node_modules/`, `.DS_Store`, `scratch/`, `site/en/`, `site/fr/`, `site/data/`, `site/index.html`, `site/sitemap.xml`, `site/robots.txt`.
3. Git does not track empty folders: put an empty file named `.gitkeep` in each of: `rules`, `graph`, `locales`, `templates`, `tests`, `.github/workflows`, `.github/ISSUE_TEMPLATE`, `site/assets`.

**Check:** `ls -a rules graph` shows `.gitkeep` in both, and `cat .gitignore | wc -l` prints `13`.
**Commit:** `chore: folders and gitignore`

### T0.3 — Block viewer script

**Goal:** a script so that you (and later sessions) read only one block of `docs/SPEC.md`.
**Do:** create `tools/show.sh`, a bash script using only standard tools (`awk` or `sed`; no installs).
**Behavior:**
- `bash tools/show.sh <ID>` prints one block of the spec file. The block starts at the line beginning with `### <ID> ` (three hashes, a space, the id, a space) and ends just before the next line that begins with `## ` or with `### S` or `### T` followed by a digit.
- Lines inside a code fence (between two lines that begin with three backticks) are never headings, even if they start with `##` or `### T`.
- The block includes its own fence lines. If the id is not found, print nothing and exit with code 0.
- An optional second argument gives another spec path (default `docs/SPEC.md`).
- Make it executable (`chmod +x`).

**Self-test (do it before the check):** create `scratch/spec-sample.md` with the 12 lines below. Each line that says `[FENCE]` must be replaced by a line made of exactly three backtick characters.

```
## A
### S1 — One
text one
### T1.1 — Two
before
[FENCE]
## inside fence
### T9.9 inside fence
[FENCE]
after
### T1.10 — Three
other
```

**Check:**
- `bash tools/show.sh T1.1 scratch/spec-sample.md` prints 7 lines: from `### T1.1 — Two` to `after` (it includes the fence and the two inner lines).
- `bash tools/show.sh T1.10 scratch/spec-sample.md` prints exactly `### T1.10 — Three` then `other`.
- `bash tools/show.sh T9.9 scratch/spec-sample.md` prints nothing.
- `bash tools/show.sh S0 | head -1` prints `### S0 — Agent rules (read at the start of every session, then follow them)`.

**Commit:** `chore: spec block viewer`

### T0.4 — Progress file

**Do:** create `PROGRESS.md` with exactly 4 lines (replace `<date>` with today's date, `YYYY-MM-DD`): line 1 is `NEXT: T0.5`, then one line each `DONE T0.2 <date>`, `DONE T0.3 <date>`, `DONE T0.4 <date>`.
**Check:** `head -1 PROGRESS.md` prints `NEXT: T0.5` and `wc -l PROGRESS.md` prints `4`.
**Commit:** `chore: progress file`

### T0.5 — Python environment

**Do:**
1. Run `python3 --version`. If it is lower than 3.10, STOP and tell the user.
2. Create a virtual environment `.venv` and activate it.
3. Create `requirements.txt` with these four packages, one per line, no versions: `pyyaml`, `jinja2`, `pytest`, `mcp`.
4. Create `pytest.ini` that tells pytest to look for tests in `tests` and to add the project root to the Python path (key `pythonpath = .` under `[pytest]`).
5. Create `package.json` containing only a JSON object with the key `type` set to `module` (it lets Node read `.mjs` and ES modules).
6. Create two empty files: `engine/__init__.py` and `mcp_server/__init__.py`.
7. Install the requirements. If a package fails to install, STOP and report the error (do not skip it).

**Check:** `python -c "import yaml, jinja2, pytest, mcp; print('ok')"` prints `ok`.
**Commit:** `chore: python environment`

### T0.6 — Licences

**Do:**
1. Ask the user for the copyright holder name and wait for the answer.
2. Create `LICENSE` with the standard MIT License text, year 2026, holder = the name given.
3. Create `data/LICENSE-DATA.md` (data, EXACT text):

```
# Data license

All files in `data/` are licensed under the Creative Commons Attribution 4.0 International license (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/

Attribution: "First Seen contributors", with a link to this repository.

The data contains only public information, with a public source for each fact. To ask for a correction or a removal, see `docs/takedown.md`.
```

**Check:** `head -1 LICENSE` prints `MIT License` and `ls data/LICENSE-DATA.md` prints the path.
**Commit:** `docs: add licenses`

### T0.7 — First push

**Do:** push the current branch to `origin` (set the upstream). If it fails, STOP and print the full error: the remote may not be configured, and the user will fix it.
**Check:** `git status` says the branch is up to date with the remote, and `git log --oneline | wc -l` prints at least `4`.
**Commit:** none needed (record `DONE T0.7` in `PROGRESS.md`, then commit with `chore: progress`).

### Phase 1 — Relate discovery

Goal of this phase: find out, with real commands, what Relate can do. **Never guess.** Everything you learn goes into `docs/relate-notes.md`. Experiments go in `scratch/` (ignored by git).

### T1.1 — Find the Relate documentation

**Do:**
1. Open `https://relate.devpost.com/` and find the link to the Relate documentation (look in the overview or resources). If you cannot browse the web, STOP and ask the user to paste the documentation URL and the text of its install page.
2. Create `docs/relate-notes.md` with EXACTLY this content, filling only section 1:

```
# Relate notes (filled by the agent, every line verified by a command)

## 1. Docs
- Docs URL:
- Date checked:

## 2. Python install
- Package name:
- Install command:
- Version installed (command and output):

## 3. Graph file
- GRAPH_SUFFIX (file extension of the single file, with the dot, or "none"):
- Python code to create or open a graph:
- Python code to close it:

## 4. Write and read
- Python code to create a node with properties:
- Python code to create a relationship with a property:
- Python code to run a Cypher query with parameters and get rows as dicts:
- Output of a test query:

## 5. Cypher features (PASS or FAIL, with query and output)
- parameters ($x):
- ORDER BY with LIMIT:
- OPTIONAL MATCH:
- collect():
- variable-length path [:R*0..10]:
- nodes(p) with list comprehension:
- length(p):

## 6. WebAssembly in the browser
- Result (WORKS, DOES NOT WORK, UNKNOWN):
- Evidence:

## 7. Relate MCP server
- Command:
- Tools listed:

## 8. Decision
- FALLBACK_RULES (rules computed in Python instead of Cypher, or "none"):
- BROWSER_GRAPH (yes or no):
```

**Check:** `head -4 docs/relate-notes.md` shows the docs URL filled in.
**Commit:** `docs: relate notes, docs url`

### T1.2 — Install Relate for Python

**READ:** `docs/relate-notes.md` section 1 only.
**Do:**
1. In the Relate documentation find how to install the Python package. Write the package name and the exact install command in section 2.
2. Run that command inside the virtual environment.
3. Add the package line (name only, no version) to the end of `requirements.txt`.
4. Write in section 2 the command you used to show the installed version and its output (for example `pip show <package>`).

**Check:** run the version command from section 2; it prints a version number.
**Commit:** `chore: add relate dependency`

### T1.3 — Create and reopen a graph file

**READ:** `docs/relate-notes.md` sections 2 and 3.
**Do:**
1. Create `scratch/relate_create.py`. It creates a new single-file graph at `scratch/test` plus the right suffix, then closes it.
2. Create `scratch/relate_reopen.py`. It opens that same file, prints `opened`, closes it.
3. Run both. Write in section 3: the suffix, and the exact working code to create/open and to close.
4. If Relate only supports a directory or only an in-memory graph, STOP and ask the user.

**Check:** `python scratch/relate_create.py && python scratch/relate_reopen.py` prints `opened` and `ls scratch` shows a single file named `test<suffix>`.
**Commit:** `docs: relate notes, graph file`

### T1.4 — Write and read data

**READ:** `docs/relate-notes.md` sections 3 and 4.
**Do:** create `scratch/relate_rw.py`. It opens a fresh graph and creates three `Content` nodes with properties `id` and `published` (`c1` `"2024-03-02"`, `c2` `"2024-03-09"`, `c3` `"2024-03-15"`), and two relationships: `(c2)-[:DERIVES_FROM]->(c1)` and `(c3)-[:DERIVES_FROM]->(c2)`. Then it runs `MATCH (c:Content) RETURN c.id AS id ORDER BY c.id` and prints the rows. Write in section 4 the working code for each item, and the printed output.
**Check:** `python scratch/relate_rw.py` prints three rows with ids `c1`, `c2`, `c3`.
**Commit:** `docs: relate notes, write and read`

### T1.5 — Test the Cypher features we need

**READ:** `docs/relate-notes.md` sections 3 and 4.
**Do:** create `scratch/relate_cypher.py`. It builds the same graph as T1.4, then runs each query below and prints the rows. Fill section 5 with PASS or FAIL for each, plus the query and its output. A query that raises an error is FAIL.

Run these six queries (Q1 uses the parameter `id` = `"c2"`) and compare with the expected result:

```
Q1  MATCH (c:Content {id: $id}) RETURN c.published AS published
    expected: one row, published = "2024-03-09"

Q2  MATCH (c:Content) RETURN c.id AS id ORDER BY c.published DESC LIMIT 1
    expected: one row, id = "c3"

Q3  MATCH (c:Content {id: 'c1'}) OPTIONAL MATCH (c)-[:DERIVES_FROM]->(p:Content) RETURN c.id AS id, p.id AS parent
    expected: one row, id = "c1", parent empty

Q4  MATCH (c:Content) RETURN collect(c.id) AS ids
    expected: one row, a list holding c1, c2, c3 (any order)

Q5  MATCH p = (leaf:Content {id: 'c3'})-[:DERIVES_FROM*0..10]->(root:Content) RETURN [x IN nodes(p) | x.id] AS chain, length(p) AS n ORDER BY n DESC LIMIT 1
    expected: one row, chain = ["c3","c2","c1"], n = 2

Q6  MATCH p = (a:Content)-[:DERIVES_FROM*1..10]->(b:Content) RETURN count(p) AS n
    expected: one row, n = 3
```

**Check:** section 5 has exactly 7 lines, each starting with PASS or FAIL: parameters (Q1), ORDER BY with LIMIT (Q2), OPTIONAL MATCH (Q3), collect (Q4), variable-length path (Q5 and Q6), nodes(p) with list comprehension (Q5), length(p) (Q5).
**Commit:** `docs: relate notes, cypher features`

### T1.6 — WebAssembly in the browser

**READ:** `docs/relate-notes.md` section 1.
**Do:**
1. In the documentation find how to use Relate in a browser (WebAssembly). If there is nothing, write `UNKNOWN` in section 6 with a one-line reason and finish the task.
2. Create `scratch/wasm-test.html` that loads Relate in the browser, creates an in-memory graph, creates 2 nodes, runs `MATCH (n) RETURN count(n) AS n` and writes the result into `<pre id="out">`.
3. Run `python3 -m http.server 8000 --directory scratch` in a second terminal.
4. **ASK USER:** `Please open http://localhost:8000/wasm-test.html in your browser and tell me what the text on the page shows (expected: the number 2).` Then STOP and wait.
5. After the answer, write in section 6 WORKS or DOES NOT WORK, with the evidence.

**Check:** the user answered what `#out` shows.
**Commit:** `docs: relate notes, wasm`

### T1.7 — Relate MCP server (information only)

**READ:** `docs/relate-notes.md` section 1.
**Do:** find in the documentation the command that starts the built-in Relate MCP server and the tools it lists. Fill section 7. If you cannot run it, write what the documentation says and add `NOT RUN`.
**Check:** section 7 is filled.
**Commit:** `docs: relate notes, mcp`

### T1.8 — Decision

**READ:** `docs/relate-notes.md` sections 5 and 6.
**Do:**
1. Fill section 8. `FALLBACK_RULES`: list `first_seen` if query 2 FAILED; `path_to_country` if any of query 5 items FAILED; `conflicting_claims` if query 4 FAILED; otherwise `none`. `BROWSER_GRAPH`: `yes` only if section 6 says WORKS.
2. Print a 5-line summary for the user.
3. **ASK USER:** `Relate notes are complete. Shall I continue with phase 2?` Then STOP and wait.

**Check:** section 8 is filled and the user answered.
**Commit:** `docs: relate notes, decision`

### Phase 2 — Data core

### T2.1 — Allowed values

**READ:** S3.
**Goal:** one place that defines every allowed value.
**Do:** create `engine/schema.py` containing only constants (no functions), with exactly these names and values:

| Name | Value |
|---|---|
| `KINDS` | a set: `dance`, `sound`, `challenge`, `meme` |
| `CERTAINTY` | a set: `documented`, `probable`, `to_confirm` |
| `DATE_PRECISION` | a set: `day`, `month`, `year` |
| `DERIVE_TYPES` | a set: `copy`, `remix`, `duet`, `reply` |
| `COUNTRY_MEANING` | a set: `documented_in`, `creator_based` |
| `LANGS` | a list, in this order: `en`, `fr` |
| `DEFAULT_LANG` | the string `en` |
| `INTERPRETATION` | the string `first documented trace, not proof of invention` |
| `SCHEMA_VERSION` | the string `1` |

**Check:** `python -c "from engine.schema import KINDS, LANGS; print(sorted(KINDS), LANGS)"` prints `['challenge', 'dance', 'meme', 'sound'] ['en', 'fr']`.
**Commit:** `feat: allowed values`

### T2.2 — Platforms and countries

**Do:** create the two data files below (EXACT).

`data/platforms.yaml`:

```yaml
platforms:
  - id: tiktok
    name: TikTok
    host: tiktok.com
  - id: instagram
    name: Instagram
    host: instagram.com
  - id: youtube
    name: YouTube
    host: youtube.com
  - id: x
    name: X
    host: x.com
```

`data/countries.yaml`:

```yaml
countries:
  - {code: CI, names: {en: "Ivory Coast", fr: "Côte d'Ivoire"}}
  - {code: FR, names: {en: "France", fr: "France"}}
  - {code: NG, names: {en: "Nigeria", fr: "Nigéria"}}
  - {code: SN, names: {en: "Senegal", fr: "Sénégal"}}
  - {code: GH, names: {en: "Ghana", fr: "Ghana"}}
  - {code: CM, names: {en: "Cameroon", fr: "Cameroun"}}
  - {code: US, names: {en: "United States", fr: "États-Unis"}}
  - {code: GB, names: {en: "United Kingdom", fr: "Royaume-Uni"}}
  - {code: ZA, names: {en: "South Africa", fr: "Afrique du Sud"}}
  - {code: MA, names: {en: "Morocco", fr: "Maroc"}}
  - {code: KE, names: {en: "Kenya", fr: "Kenya"}}
  - {code: BR, names: {en: "Brazil", fr: "Brésil"}}
```

**Check:** `python -c "import yaml; print(len(yaml.safe_load(open('data/platforms.yaml'))['platforms']), len(yaml.safe_load(open('data/countries.yaml', encoding='utf-8'))['countries']))"` prints `4 12`.
**Commit:** `feat: platforms and countries`

### T2.3 — Demo fixture

**READ:** S3.
**Goal:** a fictional trend used by every test. It is fake on purpose.
**Do:** create `data/trends/demo-dance.yaml` (EXACT):

```yaml
fixture: true
id: demo-dance
kind: dance
names:
  en: "Demo Dance"
  fr: "Danse démo"
summary:
  en: "A fictional dance used to test First Seen. Not real data."
  fr: "Une danse fictive utilisée pour tester First Seen. Données non réelles."
creators:
  - id: p1
    display: "Creator One"
  - id: p2
    display: "Creator Two"
  - id: p3
    display: "Creator Three"
contents:
  - id: c1
    platform: tiktok
    account: "@demo_one"
    creator: p1
    published: "2024-03-02"
    date_precision: day
    country: CI
    country_meaning: documented_in
    url: "https://example.com/tiktok/demo_one/1"
    derives_from: null
    derive_type: null
    certainty: documented
    source:
      url: "https://example.com/articles/demo-dance-origin"
      retrieved: "2026-11-23"
    note:
      en: "Earliest documented upload (fictional)."
      fr: "Plus ancien contenu documenté (fictif)."
  - id: c2
    platform: tiktok
    account: "@demo_two"
    creator: p2
    published: "2024-03-09"
    date_precision: day
    country: CI
    country_meaning: documented_in
    url: "https://example.com/tiktok/demo_two/2"
    derives_from: c1
    derive_type: remix
    certainty: probable
    source:
      url: "https://example.com/articles/demo-dance-remix"
      retrieved: "2026-11-23"
  - id: c3
    platform: instagram
    account: "@demo_two_ig"
    creator: p2
    published: "2024-03-15"
    date_precision: day
    country: FR
    country_meaning: documented_in
    url: "https://example.com/instagram/demo_two_ig/3"
    derives_from: c2
    derive_type: copy
    certainty: documented
    source:
      url: "https://example.com/articles/demo-dance-paris"
      retrieved: "2026-11-23"
  - id: c4
    platform: youtube
    account: "@demo_three"
    creator: p3
    published: "2024-04-01"
    date_precision: day
    country: NG
    country_meaning: documented_in
    url: "https://example.com/youtube/demo_three/4"
    derives_from: c3
    derive_type: reply
    certainty: probable
    source:
      url: "https://example.com/articles/demo-dance-lagos"
      retrieved: "2026-11-23"
  - id: c5
    platform: tiktok
    account: "@demo_three_b"
    creator: p3
    published: "2024-05-20"
    date_precision: day
    country: NG
    country_meaning: documented_in
    url: "https://example.com/tiktok/demo_three_b/5"
    derives_from: null
    derive_type: null
    certainty: to_confirm
    source:
      url: "https://example.com/articles/demo-dance-claim"
      retrieved: "2026-11-23"
claims:
  - id: k1
    by: p3
    text:
      en: "Creator Three says they created this dance."
      fr: "Creator Three dit avoir créé cette danse."
    source_url: "https://example.com/articles/demo-dance-claim"
    contradicted_by: [c1]
    certainty: to_confirm
```

**Check:** `python -c "import yaml; d=yaml.safe_load(open('data/trends/demo-dance.yaml', encoding='utf-8')); print(d['id'], len(d['contents']), d['fixture'])"` prints `demo-dance 5 True`.
**Commit:** `feat: demo fixture`

### T2.4 — YAML template for contributors

**Do:** create `data/trends/_TEMPLATE.yaml` (EXACT):

```yaml
# Copy this file to data/trends/<trend-id>.yaml (lowercase letters, digits and hyphens only).
# Write every date in quotes: "2024-03-02". Every link must start with https://
# Allowed values: kind = dance | sound | challenge | meme
#                 certainty = documented | probable | to_confirm
#                 derive_type = copy | remix | duet | reply
#                 date_precision = day | month | year (if month or year, use the 1st: "2024-03-01")
#                 country_meaning = documented_in | creator_based
# Only public information. Every content needs a public source.
id: my-trend
kind: dance
names:
  en: "Trend name"
  fr: "Nom de la tendance"
summary:
  en: "One or two sentences."
  fr: "Une ou deux phrases."
creators:
  - id: p1
    display: "Name as publicly credited"
contents:
  - id: c1
    platform: tiktok
    account: "@account"
    creator: p1
    published: "2024-01-01"
    date_precision: day
    country: CI
    country_meaning: documented_in
    url: "https://..."
    derives_from: null
    derive_type: null
    certainty: to_confirm
    source:
      url: "https://..."
      retrieved: "2026-11-23"
    note:
      en: "Optional short note."
claims: []
```

**Check:** `head -1 data/trends/_TEMPLATE.yaml` prints `# Copy this file to data/trends/<trend-id>.yaml (lowercase letters, digits and hyphens only).`
**Commit:** `docs: yaml template`

### T2.5 — Loader

**READ:** S3.
**Goal:** read the data files.
**Do:** create `engine/load.py` (PyYAML `safe_load`, files read as UTF-8).
**Behavior:**
- Module constants `ROOT` (the repository folder, computed from the file location, not from the current directory) and `DATA` (`ROOT / "data"`).
- `load_platforms()` returns a dict: platform id → the platform's dict from `platforms.yaml`.
- `load_countries()` returns a dict: country code → its `names` dict (`{"en": ..., "fr": ...}`).
- `load_trends(include_fixtures=False)` returns a list of trend dicts, one per `*.yaml` file in `data/trends/`, sorted by file name. It skips files whose name starts with `_`. It skips a trend whose top-level `fixture` is true, unless `include_fixtures` is true.

**Check:** `python -c "from engine.load import load_platforms, load_countries, load_trends; print(sorted(load_platforms()), len(load_countries()), len(load_trends()), len(load_trends(include_fixtures=True)))"` prints `['instagram', 'tiktok', 'x', 'youtube'] 12 0 1`.
**Commit:** `feat: data loader`

### T2.6 — Validator: structure

**READ:** S3.
**Goal:** the first part of the trend validator.
**Do (tests first, rule 14):** create `tests/test_validate.py`, then `engine/validate.py`.

**The function:** `validate_trend(data, platforms, countries)` returns a **list of error strings**. An empty list means valid. `platforms` is a set of platform ids, `countries` a set of country codes. Every error string starts with its code and a colon, for example `V02: bad id 'Bad Id'`, and names the faulty item. Never raise an exception for bad data: report it.

**Checks in this task:**
- **V01** — if `data` is not a dict, return exactly one error (`V01: file is not a mapping`) and stop. If any of the top-level keys `id`, `kind`, `names`, `summary`, `creators`, `contents`, `claims` is missing, return one V01 error per missing key and stop (no other check runs).
- **V02** — `id` must be a string made of lowercase letters and digits, optionally separated by single hyphens (no spaces, no uppercase, no leading or trailing hyphen). `kind` must be in `KINDS`.
- **V03** — `names` and `summary` must each be a dict with a non-empty string under `en`.
- **V04** — within `creators`, within `contents` and within `claims`, each `id` appears only once.
- **V15** — `contents` must not be empty (an empty list or `null`).

**Test helpers in the test file:** a function that loads the fixture YAML fresh for each test (never share one object between tests), a constant set of platform ids `{tiktok, instagram, youtube, x}`, a constant set of the 12 country codes, and a function `codes(data)` returning the set of code prefixes (`V01`, `V02`, …) found in the errors.

**Write exactly these 8 tests (name → what it does → expected):**

| Test name | Action on the fixture | Expected |
|---|---|---|
| `test_fixture_is_valid` | none | `validate_trend(...) == []` |
| `test_not_a_mapping` | pass `[]` instead of a dict | codes are exactly `{"V01"}` |
| `test_missing_key` | delete the key `claims` | `V01` in codes |
| `test_bad_id` | `id = "Bad Id"` | `V02` in codes |
| `test_bad_kind` | `kind = "song"` | `V02` in codes |
| `test_missing_english_name` | `names = {"fr": "Seulement français"}` | `V03` in codes |
| `test_duplicate_content_id` | rename content `c2` to `c1` | `V04` in codes |
| `test_no_contents` | `contents = []` | `V15` in codes |

**Check:** `python -m pytest tests/test_validate.py -q` ends with `8 passed`.
**Commit:** `feat: validator structure checks`

### T2.7 — Validator: contents

**READ:** S3.
**Do (tests first):** add the 7 tests below to `tests/test_validate.py`, then add the checks to `engine/validate.py`. Keep every earlier test passing.

**Checks (they run for every content; name the content id in the message):**
- **V05** — `platform` must be in the `platforms` set.
- **V06** — `creator` must be the id of one of the trend's creators.
- **V07** — `published` must be a **string** shaped `YYYY-MM-DD` that is a real calendar date, and `date_precision` must be in `DATE_PRECISION`. Also `source.retrieved` must be such a date string. The message must tell the author to write dates in quotes (YAML turns unquoted dates into non-string values).
- **V08** — if `country` is not null it must be in the `countries` set, and `country_meaning` must be in `COUNTRY_MEANING`. If `country` is null, nothing is checked here.
- **V09** — `url` and `source.url` must be strings starting with `https://` and longer than that prefix.
- **V10** — `certainty` must be in `CERTAINTY`.

| Test name | Action on the fixture | Expected |
|---|---|---|
| `test_unknown_platform` | content `c1` platform = `myspace` | `V05` in codes |
| `test_unknown_creator` | content `c1` creator = `p99` | `V06` in codes |
| `test_bad_date` | content `c1` published = `2024-13-40` | `V07` in codes |
| `test_unknown_country` | content `c1` country = `XX` | `V08` in codes |
| `test_country_meaning_required` | content `c1` country_meaning = null (country stays `CI`) | `V08` in codes |
| `test_url_must_be_https` | content `c1` url = `http://example.com/x` | `V09` in codes |
| `test_bad_certainty` | content `c1` certainty = `sure` | `V10` in codes |

**Check:** `python -m pytest tests/test_validate.py -q` ends with `15 passed`.
**Commit:** `feat: validator content checks`

### T2.8 — Validator: derivations

**READ:** S3.
**Do (tests first):** add the 4 tests below, then the checks. Keep earlier tests passing.

**Checks (per content):**
- **V11** — `derives_from` and `derive_type` go together. If `derives_from` is null, `derive_type` must be null. If `derives_from` is set: it must not be the content's own id; it must be the id of another content of the same trend; and `derive_type` must be in `DERIVE_TYPES`.
- **V12** — when the parent exists and both dates are valid, the content's `published` must not be earlier than its parent's `published` (compare the date strings).
- **V13** — no derivation cycle: following `derives_from` from a content must never come back to that same content (for example `c1 → c3 → c2 → c1`). Stop following after as many steps as there are contents, so the check cannot loop forever. A content deriving from itself is V11, not V13.

| Test name | Action on the fixture | Expected |
|---|---|---|
| `test_derive_type_required` | content `c2` derive_type = null | `V11` in codes |
| `test_derives_from_unknown` | content `c2` derives_from = `c99` | `V11` in codes |
| `test_derived_before_parent` | content `c2` published = `2024-01-01` | `V12` in codes |
| `test_cycle` | content `c1` derives_from = `c3` and derive_type = `copy` | `V13` in codes |

**Check:** `python -m pytest tests/test_validate.py -q` ends with `19 passed`.
**Commit:** `feat: validator derivation checks`

### T2.9 — Validator: claims

**READ:** S3.
**Do (tests first):** add the test below, then the checks.

**Checks (per claim, name the claim id):**
- `by` must be a creator id (**V06**).
- `text` must be a dict with a non-empty `en` (**V14**).
- `source_url` must be an https link (**V09**).
- `certainty` must be in `CERTAINTY` (**V10**).
- every id in `contradicted_by` (a missing or null value means an empty list) must be the id of a content of the trend (**V14**).

| Test name | Action on the fixture | Expected |
|---|---|---|
| `test_claim_unknown_content` | claim `k1` contradicted_by = `["c99"]` | `V14` in codes |

**Check:** `python -m pytest tests/test_validate.py -q` ends with `20 passed`.
**Commit:** `feat: validator claim checks`

### T2.10 — Data checker command

**Goal:** one command that validates all data files.
**Do:** create `engine/check_data.py`, runnable as `python -m engine.check_data [--include-fixtures]`.
**Behavior:** load platforms (ids as a set), countries (codes as a set) and trends (fixtures only when the flag is given); validate each trend; print each error as `<trend id>: <error>` (use `?` when the id is missing); finally print `checked N trend(s), M error(s)`; exit code 1 if M is greater than 0, otherwise 0.
**Check:** `python -m engine.check_data --include-fixtures` prints `checked 1 trend(s), 0 error(s)`; `python -m engine.check_data` prints `checked 0 trend(s), 0 error(s)`.
**Commit:** `feat: data checker command`

### T2.11 — Link normalization

**READ:** S5 (last paragraph).
**Do (tests first):** create `tests/test_normalize.py`, then `engine/normalize.py` with one function `normalize_url(raw)`.
**Behavior:** returns a string `host + path`, or `None` when the text is not a usable link. Steps, in order: convert to text and trim spaces; return `None` if it is empty or contains any whitespace; if it has no `://`, put `https://` in front; parse it (return `None` if parsing fails); host in lowercase; remove a leading `www.` from the host; return `None` if the host contains no dot; result = host + path with all trailing `/` removed; query string and fragment are dropped; path case is kept; the scheme is ignored.

| Test name | Input | Expected |
|---|---|---|
| `test_strips_www_query_fragment_and_whitespace` | `"  https://www.example.com/a/b/?x=1#y "` | `"example.com/a/b"` |
| `test_lowercases_host_keeps_path_case` | `"https://www.TikTok.com/@User/video/123?is_from_webapp=1#x"` | `"tiktok.com/@User/video/123"` |
| `test_http_and_no_path` | `"http://EXAMPLE.com"` | `"example.com"` |
| `test_no_scheme` | `"example.com/a/"` | `"example.com/a"` |
| `test_root_path_only` | `"https://example.com/"` | `"example.com"` |
| `test_not_a_link` | `"not a url"`, `"hello"`, `""` | `None` for each |

**Check:** `python -m pytest tests/test_normalize.py -q` ends with `6 passed`.
**Commit:** `feat: link normalization`

### T2.12 — Reference answers

**READ:** S4 (rules and expected table).
**Goal:** the three questions answered in plain Python. They are the truth that the Cypher rules must match later.
**Do (tests first):** create `tests/test_reference.py`, then `engine/reference.py`. Functions take one trend dict (as loaded from YAML).
**Behavior:**
- `first_seen(trend)`: the content dict with the smallest `published`; if equal, the smallest `id`; `None` if there is no content.
- `chain_to_root(trend, content_id)`: the list of content ids from the root of the derivation chain down to `content_id` (follow `derives_from` upward, then reverse). Stop after as many steps as there are contents (cycle guard).
- `path_to_country(trend, country_code)`: look at contents whose `country` equals the code; `None` if there are none; otherwise take the earliest of them (same ordering as `first_seen`) and return `chain_to_root` of it.
- `conflicting_claims(trend)`: for each claim with a non-empty `contradicted_by`, in file order, a dict `{"id", "certainty", "contradicted_by"}` (the list copied).

| Test name | Asserts (on the fixture) |
|---|---|
| `test_first_seen` | `first_seen(t)["id"] == "c1"` |
| `test_path_to_country` | CI → `["c1"]`; FR → `["c1","c2","c3"]`; NG → `["c1","c2","c3","c4"]`; BR → `None` |
| `test_conflicting_claims` | equals `[{"id": "k1", "certainty": "to_confirm", "contradicted_by": ["c1"]}]` |

**Check:** `python -m pytest tests/test_reference.py -q` ends with `3 passed`.
**Commit:** `feat: reference answers`

### T2.13 — Trend JSON

**READ:** S5.
**Do (tests first):** create `tests/test_export_json.py` (first test only), then `engine/export_json.py` with `build_trend_json(trend)`.
**Behavior:** returns the language-neutral dict of S5 for one trend:
- Sort the contents by (`published`, `id`).
- A **public content** is a dict with exactly these keys: `id`, `platform`, `account`, `creator` (the creator's **display name**, not its id), `published`, `date_precision`, `country`, `country_meaning`, `url`, `source_url` (taken from `source.url`), `certainty`, `derives_from`, `derive_type`, `note` (the note dict, or null if there is none).
- Top-level keys: `schema_version`, `id`, `kind`, `names`, `summary`, `status` (always `"documented"`), `first_seen` (the public content of `first_seen` from `engine.reference`), `journey`, `contents` (all public contents, sorted), `claims`, `meta`.
- `journey`: walk the sorted contents; keep a content only if its `country` is not null and no earlier kept content has the same country. So there is one step per country, in chronological order.
- `claims`: for each claim a dict with `id`, `by` (creator display name), `text`, `certainty`, `source_url`, `contradicted_by` (list).
- `meta`: `license` = `"CC-BY-4.0"`, `last_verified` = the largest `source.retrieved` among the contents, `interpretation` = `INTERPRETATION`, `permalink` = for each language in `LANGS`, the string `/<lang>/trend/<id>/`.

**Test `test_trend_json` asserts (fixture):** `schema_version == "1"`; `id == "demo-dance"`; `status == "documented"`; `first_seen.id == "c1"` and `first_seen.creator == "Creator One"`; journey countries are `["CI","FR","NG"]` and journey ids `["c1","c3","c4"]`; contents ids `["c1","c2","c3","c4","c5"]`; first claim `by == "Creator Three"` and `contradicted_by == ["c1"]`; `meta.last_verified == "2026-11-23"`; `meta.interpretation == "first documented trace, not proof of invention"`; `meta.permalink == {"en": "/en/trend/demo-dance/", "fr": "/fr/trend/demo-dance/"}`.

**Check:** `python -m pytest tests/test_export_json.py -q` ends with `1 passed`.
**Commit:** `feat: trend json export`

### T2.14 — Index JSON

**READ:** S5.
**Do (tests first):** add 2 tests to `tests/test_export_json.py`, then `build_index(trends)` in `engine/export_json.py`.
**Behavior:** takes a list of trend dicts and returns `{"schema_version", "trends", "urls"}`. `trends` is a list of `{"id", "kind", "names"}` in the given order. `urls` maps `normalize_url(content url)` of every content of every trend to the trend id. If the same normalized link belongs to two different trends, raise `ValueError` with a message that contains `duplicate url`.

| Test name | Asserts |
|---|---|
| `test_index` | with the fixture: `trends == [{"id": "demo-dance", "kind": "dance", "names": {"en": "Demo Dance", "fr": "Danse démo"}}]`; `urls["example.com/tiktok/demo_one/1"] == "demo-dance"`; `len(urls) == 5` |
| `test_index_duplicate_url` | two copies of the fixture with different ids but the same content links → `ValueError` is raised |

**Check:** `python -m pytest -q` ends with `32 passed`.
**Commit:** `feat: index json export`

### Phase 3 — Graph in Relate (uses `docs/relate-notes.md`; never guess)

### T3.1 — The only module that talks to Relate

**READ:** `docs/relate-notes.md` sections 2, 3, 4, 8.
**Goal:** isolate all Relate-specific code in one file, so a change in Relate touches one place.
**Do:** create `engine/relate_io.py`, using ONLY the working code recorded in the notes. It must provide:
- `GRAPH_SUFFIX`: a string, the file suffix from section 3 (`""` if the notes say `none`).
- `open_graph(path)`: open the single-file graph at `path`, creating it if it does not exist; return a handle.
- `close_graph(handle)`: close it.
- `execute(handle, cypher, params=None)`: run one Cypher statement with named parameters and return **a list of dicts** (column name → value); return `[]` when the statement returns no rows. If Relate returns another row type, convert it.

At the bottom add a self-test under `if __name__ == "__main__":`: create a graph in a temporary folder, run a statement that creates one node labeled `T` with `id = 'a'`, run a query that returns that id, print `relate_io ok` if the result is exactly `[{'id': 'a'}]`, delete the temporary folder.
**Check:** `python -m engine.relate_io` prints `relate_io ok`.
**Commit:** `feat: relate io module`

### T3.2 — Graph: nodes

**READ:** S4 (nodes and uid formats).
**Do:** create `engine/build_graph.py` with the function `build(path, trends)`. In this task it creates **nodes only**.
**Behavior:**
- If a file already exists at `path`, delete it. Create the parent folder if needed. Open a new graph with `relate_io.open_graph`.
- Create a **Platform** node for every platform of `data/platforms.yaml` (use the loader).
- For each trend: a **Trend** node (`name_fr` = `names.get("fr", "")`); a **Creator** node per creator; a **Content** node per content; an **Account** node for each distinct (platform, handle) pair, created only once overall; a **Claim** node per claim. Properties and `uid` formats are in S4.
- Create **Country** nodes only for the codes actually used by contents, once each.
- Use parameters (`$name`) in every statement, never string concatenation.
- If Relate rejects a statement, write the exact error in `docs/relate-notes.md` section 4 and STOP.
- Return nothing yet; close the graph at the end.

**Check:** run `python -c "from engine.build_graph import build; from engine.load import load_trends; build('scratch/g1', load_trends(include_fixtures=True))"` (use the suffix from the notes if needed), then in a second `python -c` open the file with `relate_io` and count the nodes with `MATCH (n) RETURN count(n) AS n`: the answer is `[{'n': 22}]` (1 Trend + 5 Content + 3 Creator + 5 Account + 4 Platform + 3 Country + 1 Claim = 22).
**Commit:** `feat: graph nodes`

### T3.3 — Graph: edges and counts

**READ:** S4 (edges).
**Do:** extend `build` in `engine/build_graph.py`.
**Behavior:**
- Create the edges after all nodes exist, using `MATCH` on the two end nodes (by `uid`, `id` or `code` as in S4) then `CREATE` the relationship. Edge list: `PART_OF` (Content → Trend), `POSTED_ON` (Content → Platform), `POSTED_BY` (Content → Account), `BELONGS_TO` (Account → Creator of that content, once per account), `DERIVES_FROM` (Content → parent Content, with a property `type` holding the derive type), `DOCUMENTED_IN` (Content → Country, only when the country is not null), `ABOUT` (Claim → Trend), `MADE_BY` (Claim → Creator), `CONTRADICTED_BY` (Claim → Content, one per id in `contradicted_by`).
- At the end `build` reads the counts back **from the graph** (one `count` query per node label and per relationship type) and returns `{"nodes": {...}, "edges": {...}}`, keys in the order of the lists in the Check below.
- Add `main(argv)` (run with `python -m engine.build_graph [--include-fixtures]`): load trends (fixtures only with the flag), build at `graph/firstseen` + `GRAPH_SUFFIX` (use `engine.load.ROOT`), print the two lines shown below, exit code 0.

**Check:** `python -m engine.build_graph --include-fixtures` prints EXACTLY:

```
nodes: Trend=1 Content=5 Creator=3 Account=5 Platform=4 Country=3 Claim=1
edges: PART_OF=5 POSTED_ON=5 POSTED_BY=5 BELONGS_TO=5 DERIVES_FROM=3 DOCUMENTED_IN=5 ABOUT=1 MADE_BY=1 CONTRADICTED_BY=1
```

**Commit:** `feat: graph edges and counts`

### T3.4 — Rule: first_seen (Cypher)

**READ:** S4 (rule 1).
**Do:** create `rules/first_seen.cypher`, one Cypher query.
**Contract:** parameter `$trend` (the trend id). It returns **at most one row** with two columns named `id` (the content id, for example `c1`) and `published`. It picks, among the contents that are `PART_OF` that trend, the one with the smallest `published`, ties broken by the smallest `id`. Hint: sort ascending on both properties and keep one row. Write no comments inside the file unless T1.5 showed that comments work.
**Check:** `python -c "from pathlib import Path; from engine import relate_io as r; g=r.open_graph('graph/firstseen'+r.GRAPH_SUFFIX); print(r.execute(g, Path('rules/first_seen.cypher').read_text(), {'trend':'demo-dance'})); r.close_graph(g)"` prints `[{'id': 'c1', 'published': '2024-03-02'}]`.
**Commit:** `feat: rule first_seen`

### T3.5 — Rule: path_to_country (Cypher)

**READ:** S4 (rule 2) and `docs/relate-notes.md` section 5.
**Do:** create `rules/path_to_country.cypher`.
**Contract:** parameters `$trend` and `$country` (a country code). It returns **at most one row** with the columns `chain` (a list of content ids **from the earliest content documented in that country down to the root of its derivation chain**, so leaf first, root last) and `n` (the number of steps, an integer). Steps: (1) among the contents of the trend that are `DOCUMENTED_IN` that country, keep the one with the smallest `published` (ties: smallest `id`); (2) from it follow `DERIVES_FROM` upward as far as possible, using a variable-length path that allows zero steps (up to 10); (3) among the paths found keep the longest. No row when the country has no content. Hint: the Python side will reverse `chain`.
**Check:** same command as T3.4 with the file `rules/path_to_country.cypher` and params `{'trend':'demo-dance','country':'FR'}` prints `[{'chain': ['c3', 'c2', 'c1'], 'n': 2}]`; with country `BR` it prints `[]`.
If it fails twice, STOP (S0 rule 6): the user may choose the Python fallback.
**Commit:** `feat: rule path_to_country`

### T3.6 — Rule: conflicting_claims (Cypher)

**READ:** S4 (rule 3).
**Do:** create `rules/conflicting_claims.cypher`.
**Contract:** parameter `$trend`. It returns one row per claim of that trend that has at least one `CONTRADICTED_BY` content, with the columns `id` (claim id), `certainty` and `contradicted_by` (the **list** of the contradicting content ids, built with an aggregation), ordered by claim id.
**Check:** same command as T3.4 with that file and params `{'trend':'demo-dance'}` prints `[{'id': 'k1', 'certainty': 'to_confirm', 'contradicted_by': ['c1']}]`.
**Commit:** `feat: rule conflicting_claims`

### T3.7 — Query layer

**Goal:** the same interface for the Cypher answers and the Python answers, so the rest of the code does not care which one runs.
**Do:** create `engine/query.py`.
**Behavior:**
- Re-export `GRAPH_SUFFIX` from `relate_io`.
- Class `RelateBackend(path)`: opens the graph in `__init__`. Methods:
  - `first_seen(trend_id)` → `{"id": ..., "published": ...}` or `None` (runs `rules/first_seen.cypher`).
  - `path_to_country(trend_id, country)` → the list of content ids **root first** (reverse the `chain` column) or `None` when there is no row.
  - `conflicting_claims(trend_id)` → a list of `{"id", "certainty", "contradicted_by"}` with `contradicted_by` **sorted**.
  - `close()`.
- A private helper reads a rule file from the `rules/` folder (path computed from the file location) and runs it with `relate_io.execute`.
- If `docs/relate-notes.md` section 8 lists a rule in `FALLBACK_RULES`, implement that method with the matching function of `engine.reference` instead, loading the trend with `load_trends(include_fixtures=True)`, and put the comment `FALLBACK` above that method.

**Check:** `python -c "from engine.query import RelateBackend, GRAPH_SUFFIX; b=RelateBackend('graph/firstseen'+GRAPH_SUFFIX); print(b.first_seen('demo-dance'), b.path_to_country('demo-dance','NG')); b.close()"` prints `{'id': 'c1', 'published': '2024-03-02'} ['c1', 'c2', 'c3', 'c4']`.
**Commit:** `feat: query layer`

### T3.8 — Parity tests (Cypher must equal the Python reference)

**Goal:** prove that the graph answers are the same as the plain-Python answers.
**Do:** create `engine/backends.py` with the class `ReferenceBackend(trends)`: same four methods as `RelateBackend` (`first_seen`, `path_to_country`, `conflicting_claims`, `close`), built on `engine.reference`; `first_seen` returns `{"id", "published"}` or `None`; `conflicting_claims` returns `contradicted_by` sorted. It takes a list of trends and finds the trend by id.
Then create `tests/test_queries_parity.py` with a module-scoped pytest fixture that builds a graph in a temporary folder from the fixture trend (suffix from `GRAPH_SUFFIX`) and opens a `RelateBackend`, closing it at the end.

**Write exactly these 6 test runs:**

| Test | Asserts |
|---|---|
| `test_first_seen` | the Relate answer equals the reference answer, and its `id` is `c1` |
| `test_path_to_country` (4 runs) | the Relate answer equals the reference answer for each country code `CI`, `FR`, `NG`, `BR` (use `pytest.mark.parametrize`) |
| `test_conflicting_claims` | the Relate answer equals the reference answer, and the first claim id is `k1` |

(1 + 4 + 1 = 6 runs.)

**Check:** `python -m pytest tests/test_queries_parity.py -q` ends with `6 passed`.
**If a rule fails:** do not change the tests. Record in `docs/relate-notes.md` section 8 (`FALLBACK_RULES`) which rule fails and STOP: the user decides.
**Commit:** `test: relate parity tests`

### Phase 4 — Website

### T4.1 — Texts in two languages

**READ:** S6.
**Goal:** every visible text lives in two files; nothing is written in the templates.
**Do (tests first for the test file):**
1. Create `locales/en.json` (EXACT, data):

```json
{
  "app.name": "First Seen",
  "lang.switch_label": "Switch language",
  "home.title": "Where did this trend come from?",
  "home.subtitle": "Paste a link or type a name. We trace the first documented appearance, with proof for every step.",
  "home.input_label": "Name or link",
  "home.input_placeholder": "Trend name or https://…",
  "home.submit": "Find the origin",
  "home.try": "Try with",
  "unknown.title": "This trend is not documented yet",
  "unknown.text": "We could not find this in the archive. First Seen does not read platforms: the archive grows through sourced contributions.",
  "unknown.give_title": "What you can give us",
  "unknown.give_text": "The link, what you know about the origin, and a source that proves it.",
  "unknown.cta": "Help us document it",
  "unknown.privacy": "Your link is processed on your device: nothing is sent to a server.",
  "story.back": "Back",
  "story.first": "First documented appearance",
  "story.journey": "How it travelled",
  "story.proof": "See the proof",
  "story.source": "See the source",
  "story.share": "Share this story",
  "story.disclaimer": "First documented trace, not proof of invention.",
  "story.last_verified": "Last verified",
  "conflict.title": "Two versions exist",
  "conflict.text": "Several people claim to be at the origin. We do not decide: here are the sources.",
  "conflict.claim_by": "Claim by",
  "conflict.contradicted_by": "Contradicted by",
  "certainty.documented": "Well documented",
  "certainty.probable": "Probable",
  "certainty.to_confirm": "To be confirmed",
  "kind.dance": "Dance",
  "kind.sound": "Sound",
  "kind.challenge": "Challenge",
  "kind.meme": "Meme",
  "share.title_line": "First seen",
  "footer.license": "Data: CC BY 4.0. Code: MIT.",
  "footer.report": "Report an error or ask for removal"
}
```

2. Create `locales/fr.json` (EXACT, data):

```json
{
  "app.name": "First Seen",
  "lang.switch_label": "Changer de langue",
  "home.title": "D’où vient cette tendance ?",
  "home.subtitle": "Colle un lien ou tape un nom. Nous retraçons la première apparition documentée, avec la preuve de chaque étape.",
  "home.input_label": "Nom ou lien",
  "home.input_placeholder": "Nom de la tendance ou https://…",
  "home.submit": "Retrouver l’origine",
  "home.try": "Essaie avec",
  "unknown.title": "Cette tendance n’est pas encore documentée",
  "unknown.text": "Nous n’avons pas trouvé cela dans l’archive. First Seen ne lit pas les plateformes : l’archive grandit grâce à des contributions sourcées.",
  "unknown.give_title": "Ce que tu peux nous donner",
  "unknown.give_text": "Le lien, ce que tu sais de l’origine, et une source qui le prouve.",
  "unknown.cta": "Aide-nous à la documenter",
  "unknown.privacy": "Ton lien est traité sur ton appareil : rien n’est envoyé à un serveur.",
  "story.back": "Retour",
  "story.first": "Première apparition documentée",
  "story.journey": "Comment elle a voyagé",
  "story.proof": "Voir la preuve",
  "story.source": "Voir la source",
  "story.share": "Partager cette histoire",
  "story.disclaimer": "Première trace documentée, pas preuve d’invention.",
  "story.last_verified": "Dernière vérification",
  "conflict.title": "Deux versions existent",
  "conflict.text": "Plusieurs personnes se disent à l’origine. Nous ne tranchons pas : voici les sources.",
  "conflict.claim_by": "Revendication de",
  "conflict.contradicted_by": "Contredite par",
  "certainty.documented": "Bien documenté",
  "certainty.probable": "Probable",
  "certainty.to_confirm": "À confirmer",
  "kind.dance": "Danse",
  "kind.sound": "Son",
  "kind.challenge": "Défi",
  "kind.meme": "Mème",
  "share.title_line": "Première apparition",
  "footer.license": "Données : CC BY 4.0. Code : MIT.",
  "footer.report": "Signaler une erreur ou demander un retrait"
}
```

3. Create `tests/test_locales.py` with exactly these 2 tests: `test_same_keys` (the key sets of `en.json` and `fr.json` are identical) and `test_no_empty_values` (every value in both files is a non-empty string once trimmed; the failure message names the language and the key).

**Check:** `python -m pytest tests/test_locales.py -q` ends with `2 passed`.
**Commit:** `feat: locales`

### T4.2 — Styles

**READ:** S6.
**Goal:** `site/assets/style.css`, plain CSS, no framework, mobile first.
**Do:** write the stylesheet to this design (taken from the approved mockups). Use CSS variables on `:root`.

**Colors (variables):** `--bg #FAF6EE` (page) · `--ink #1B1A17` (text) · `--muted #5B574E` · `--accent #C2410C` · `--accent-dark #9A3412` · `--card #FFFFFF` · `--line #D9D2C3` · `--green-bg #DDF0E8` · `--green-ink #0F5A44` · `--amber-bg #FFF1D6` · `--amber-ink #5A2E00` · `--radius 14px`.

**Typography:** body `Inter` then system fonts, 16px, line-height 1.5. Headings `Space Grotesk` then system fonts. `.h1` bold, fluid size between 30px and 44px (use `clamp`) and tight line-height; `.h2` 18px semibold; `.h3` 15px; `.lead` muted; `.muted` muted 14px; `.label` 14px semibold muted, displayed as a block.

**Rules for the whole page:** `box-sizing: border-box` everywhere; links use `--accent-dark` (hover darker); visible keyboard focus: `:focus-visible` gets a 3px accent outline with 2px offset; the HTML attribute `[hidden]` must always hide an element (use `display: none !important`).

**Layout and components (class names are used by the templates):**
- `.topbar`: flex row, space between, centered, max width 720px, padding 20px 24px 0. `.brand`: Space Grotesk 22px bold, ink color, no underline. `.lang-toggle`: 14px semibold, pill with a 1.5px ink border, padding 6px 12px, ink text, no underline.
- `.page`: max width 720px, centered, padding 24px, vertical flex with 20px gap. `.footer`: max width 720px, centered, padding 24px, 13px muted.
- `.search`: vertical flex, 12px gap. `.input`: height 56px, padding 0 14px, 16px, white background, 1.5px ink border, radius. `.btn`: inline block, centered, no underline, height 52px, padding 0 20px, no border, radius, 16px semibold, pointer cursor; `.btn-primary`: accent background, white text, darker on hover.
- `.card`: white, radius, padding 16px. `.card.inner`: 10px top margin. `.example`: flex, space between, centered, 10px top margin, ink text, no underline (it is a card that is a link).
- `.chips`: flex row with wrap and 8px gap, no margin. `.chip`: inline pill, padding 2px 10px, white, 13px. Variants `.chip-documented` (green background, green text, semibold), `.chip-probable` (amber background, amber text), `.chip-to_confirm` (background `#EDE7DA`, muted text).
- `.conflict`: amber background and amber text, its links amber text.
- `.timeline`: list without bullets or padding. `.step`: relative, vertical flex, 2px gap, padding 0 0 18px 26px, a 2px left border in `--line`, left margin 6px; a round 12px accent dot drawn with `::before` on the left border at the top; the last step has a transparent left border.
- `.back`: 14px.
- From 768px up: `.search` becomes a row aligned at the bottom, its `.label` is hidden and `.input` grows to fill.

**Check:** `grep -c "var(--accent)" site/assets/style.css` prints a number greater than 0, and `grep -c "\[hidden\]" site/assets/style.css` prints a number greater than 0.
**Commit:** `feat: styles`

### T4.3 — Base template

**READ:** S6.
**Goal:** `templates/base.html`, the Jinja2 page frame shared by all pages.
**Do:** create the template. Jinja2 autoescape is on (the generator turns it on).
**Variables the template receives:** `lang`, `other_lang`, `root`, `t` (the texts dict), `site_url`, `canonical_path`, `other_path`, `default_path`, `alternates` (list of `{lang, path}`), `page_title`, `page_description`, `report_url`.
**Structure, in this order:**
1. `<!doctype html>` and `<html>` with attributes `lang` = the page language and `data-root` = `root`.
2. `<head>`: charset UTF-8; viewport (`width=device-width, initial-scale=1`); `<title>` = page title; meta description; `<link rel="canonical">` with `site_url + canonical_path`; one `<link rel="alternate" hreflang="<lang>">` per item of `alternates` with `site_url + path`; one more with `hreflang="x-default"` and `site_url + default_path`; a preconnect to `https://fonts.googleapis.com`; the Google Fonts stylesheet for Inter (weights 400 and 600) and Space Grotesk (weights 600 and 700) with `display=swap`; the stylesheet `root + "assets/style.css"`; then an empty Jinja block named `head_extra`.
3. `<body>` → `<header class="topbar">` with: an `<a class="brand">` linking to `root + lang + "/"` with the text `t["app.name"]`; an `<a id="lang-toggle" class="lang-toggle">` linking to `root + other_path`, with `hreflang` and `lang` attributes set to `other_lang`, `aria-label` = `t["lang.switch_label"]`, and the visible text = `other_lang` in upper case.
4. `<main class="page">` containing a Jinja block named `content`.
5. `<footer class="footer">` with a `<p>` holding `t["footer.license"]` and a `<p>` holding a link to `report_url` with the text `t["footer.report"]`.
6. After the footer, an empty Jinja block named `scripts`, then `</body></html>`.

**Check:** `grep -c "{% block" templates/base.html` prints `3`, and `grep -c 'id="lang-toggle"' templates/base.html` prints `1`.
**Commit:** `feat: base template`

### T4.4 — Home template

**READ:** S6.
**Do:** create `templates/home.html`, extending `base.html`.
**Extra variables:** `examples` (list of `{id, kind, names}`), `contribute_url`.
**Content block, in this order (all texts from `t[...]`):**
1. `<h1 class="h1">` = `home.title`; `<p class="lead">` = `home.subtitle`.
2. `<form id="search-form" class="search" novalidate>` containing: `<label class="label" for="q">` = `home.input_label`; `<input id="q" name="q" class="input" type="text" autocomplete="off">` with `placeholder` = `home.input_placeholder`; `<button class="btn btn-primary" type="submit">` = `home.submit`.
3. `<section id="unknown" class="card unknown" hidden>` with: `<h2 class="h2">` = `unknown.title`; `<p>` = `unknown.text`; `<h3 class="h3">` = `unknown.give_title`; `<p>` = `unknown.give_text`; `<a class="btn btn-primary">` linking to `contribute_url` with text `unknown.cta`; `<p class="muted">` = `unknown.privacy`.
4. Only if `examples` is not empty: `<section class="examples">` with `<h2 class="label">` = `home.try`, then for each example an `<a class="card example">` linking to `root + lang + "/trend/" + id + "/"`, holding a `<span>` with `<b>` (the trend name in the page language, falling back to English) then `<br>` then `<span class="muted">` (`t["kind." + kind]`), and a second `<span aria-hidden="true">` with the character `→`.
5. Scripts block: `<script type="module" src="<root>assets/app.js">`.

**Check:** `grep -c 'id="search-form"' templates/home.html` prints `1` and `grep -c 'id="unknown"' templates/home.html` prints `1`.
**Commit:** `feat: home template`

### T4.5 — Trend template

**READ:** S6, S5.
**Do:** create `templates/trend.html` and `templates/redirect.html`.
**`trend.html` extends `base.html`. Extra variables:** `data` (the trend JSON of S5), `data_json` (the same as a JSON string), `jsonld` (a JSON string), `name`, `summary` (already in the page language), and three functions: `platform_name(id)`, `country_name(code)`, `note(content)`.
**Block `head_extra`:** `<script type="application/ld+json">` containing `jsonld` marked safe (not escaped).
**Content block, in this order:**
1. `<a class="back">` to `root + lang + "/"` with `← ` + `t["story.back"]`.
2. `<h1 class="h1">` = `name`.
3. `<p class="chips">` with `<span class="chip">` = `t["kind." + data.kind]` and `<span class="chip chip-<certainty of first_seen>">` = `t["certainty." + certainty]`.
4. `<p class="lead">` = `summary`.
5. `<section id="first-seen" class="card">`: `<h2 class="h2">` = `story.first`; `<p class="muted">` = platform name + ` · ` + published date of `first_seen`; `<p>` with `<b>` account + ` · ` + creator; the note of `first_seen` in a `<p>` only if it is not empty; a link (`rel="noopener"`) to `first_seen.source_url` with text `story.proof`.
6. `<section id="journey">`: `<h2 class="h2">` = `story.journey`; `<ol class="timeline">` with one `<li class="step">` per journey step holding: `<b>` = date + ` · ` + country name; `<span class="muted">` = platform name + ` · ` + account; a `<span class="chip chip-<certainty>">` with the certainty label; a link (`rel="noopener"`) to the step's `source_url` with text `story.proof`.
7. Only if at least one claim has a non-empty `contradicted_by`: `<section id="conflict" class="card conflict">` with `<h2 class="h2">` = `conflict.title`, `<p>` = `conflict.text`, then for each such claim a `<div class="card inner">` holding: `<b>` = `conflict.claim_by` + space + `by`; `<p>` = the claim text in the page language (fallback English); a certainty chip; a link (`rel="noopener"`) to the claim `source_url` with text `story.source`; `<p class="muted">` = `conflict.contradicted_by` + `: ` + the ids joined with `, `.
8. `<p class="muted">` = `story.disclaimer` + space + `story.last_verified` + `: ` + `meta.last_verified`.
9. `<button id="share-btn" class="btn btn-primary" type="button">` with the attributes `data-app-name` = `app.name`, `data-first-line` = `share.title_line`, `data-disclaimer` = `story.disclaimer`, and the text `story.share`.
10. `<script type="application/json" id="firstseen-data">` containing `data_json` marked safe.
**Scripts block:** `<script type="module" src="<root>assets/story.js">`.

**`redirect.html`** is a standalone small page (it does not extend `base.html`): `<html lang="en">`, a `<meta http-equiv="refresh" content="0; url=en/">`, a canonical link to `site_url + "en/"`, the title `First Seen`, and a body with one link to `en/`. Variable: `site_url`.
**Check:** `ls templates` lists `base.html home.html redirect.html trend.html`; `grep -c 'id="first-seen"' templates/trend.html` prints `1`.
**Commit:** `feat: trend and redirect templates`

### T4.6 — Generator: home pages

**READ:** S6.
**Goal:** `engine/build_site.py` writes the two home pages. Later tasks add the rest.
**Do (tests first):** create `tests/test_build_site.py` with the test below, then `engine/build_site.py`.
**Module constants:** `SITE` (= `ROOT / "site"`); `SITE_URL` from the environment variable `SITE_URL`, default `https://example.github.io/first-seen/`; `REPO_URL` from `REPO_URL`, default `https://github.com/example/first-seen`.
**Function `build(trends, out=SITE)`:**
- Load platforms and countries (loader) and both locale files (`locales/<lang>.json`, UTF-8).
- Build the Jinja2 environment on the `templates/` folder (computed from the file location) with autoescape on for `.html`.
- First remove what an earlier build may have left in `out`: the folders `en` and `fr`, and the files `index.html`, `sitemap.xml`, `robots.txt` (do not touch `assets` or `data`).
- Compute `index = build_index(trends)`.
- For each language in `LANGS`: the texts dict `t` is the English texts overlaid by that language's texts (missing French key falls back to English). `other_lang` is the other language of the two.
- Write `out/<lang>/index.html` from `home.html` with: `root` = `../`; `canonical_path` = `<lang>/`; `other_path` = `<other_lang>/`; `default_path` = `en/`; `alternates` = one `{lang, path}` per language with path `<lang>/`; `page_title` = `t["app.name"] + " — " + t["home.title"]`; `page_description` = `t["home.subtitle"]`; `report_url` = `REPO_URL + "/issues/new?template=correction-or-removal.yml"`; `contribute_url` = `REPO_URL + "/issues/new?template=document-a-trend.yml"`; `examples` = the first 3 items of `index["trends"]`.
- Write parent folders as needed, UTF-8. Return the list of page paths written, for example `["en/", "fr/"]`.

| Test name | Action | Asserts |
|---|---|---|
| `test_home_pages` | call `build(load_trends(include_fixtures=True), out=<pytest tmp_path>)` | files `en/index.html` and `fr/index.html` exist; the English file contains `<html lang="en"`, the ids `search-form`, `q`, `unknown`, the text `Demo Dance` and the text `Where did this trend come from?`; the French file contains `<html lang="fr"`, the text `Danse démo` and the text `D’où vient cette tendance ?`; the English file has a language link whose `href` is `../fr/` |

**Check:** `python -m pytest tests/test_build_site.py -q` ends with `1 passed`.
**Commit:** `feat: site generator, home pages`

### T4.7 — Generator: trend pages

**READ:** S6, S5.
**Do (tests first):** add the test below, then extend `build`.
**Behavior:** for each language and each trend write `out/<lang>/trend/<trend id>/index.html` from `trend.html`:
- `data` = `build_trend_json(trend)`; `data_json` = that dict as JSON (`ensure_ascii=False`) with every `<` replaced by the text `\u003c` (so the data can never close the script tag).
- `name` and `summary` = the trend's `names` and `summary` in the page language, falling back to English.
- `root` = `../../../`; `canonical_path` = `<lang>/trend/<id>/`; `other_path` = same page in the other language; `default_path` = same page in English; `alternates` = both languages; `page_title` = `name + " — " + t["app.name"]`; `page_description` = `summary`; plus `report_url` and `contribute_url` as before.
- `jsonld` = JSON text (same escaping rule) of: `@context` `https://schema.org`; `@type` `WebPage`; `name`; `description` = summary; `inLanguage` = the language; `dateModified` = `meta.last_verified`; `license` = `https://creativecommons.org/licenses/by/4.0/`; `isBasedOn` = the sorted list of distinct `source_url` of all contents.
- Functions: `platform_name(id)` → the platform's `name`, or the id if unknown; `country_name(code)` → the country name in the page language (fallback English), empty text for null; `note(content)` → the content's note in the page language (fallback English), empty text if none.
- Append each trend page path to the returned list. Order of the list: for each language, the home page then its trend pages.

| Test name | Asserts (build into `tmp_path`) |
|---|---|
| `test_trend_pages` | `en/trend/demo-dance/index.html` and `fr/trend/demo-dance/index.html` exist; the English page contains the ids `first-seen`, `journey`, `conflict`, `firstseen-data`, `lang-toggle`, the text `Two versions exist`, the text `application/ld+json`, a link `href="../../../fr/trend/demo-dance/"`, a `hreflang="fr"` and a `hreflang="x-default"`, and does **not** contain `Deux versions existent`; the French page contains `Deux versions existent` and does **not** contain `Two versions exist` |

**Check:** `python -m pytest tests/test_build_site.py -q` ends with `2 passed`.
**Commit:** `feat: site generator, trend pages`

### T4.8 — Generator: redirect, sitemap, robots

**Do (tests first):** add the test below, then finish `build`.
**Behavior:**
- Write `out/index.html` from `redirect.html` (variable `site_url`).
- Write `out/sitemap.xml`: an XML declaration, a `urlset` with the namespace `http://www.sitemaps.org/schemas/sitemap/0.9`, and one `<url><loc>` per page path with the value `SITE_URL + path`.
- Write `out/robots.txt` with exactly these three lines: `User-agent: *`, `Allow: /`, `Sitemap: <SITE_URL>sitemap.xml`.
- Add `main(argv)` (run as `python -m engine.build_site [--include-fixtures]`): load trends; if there are none print `no trends to build (use --include-fixtures for the demo data)` and return 1; otherwise build, print `wrote N page(s) + sitemap.xml + robots.txt` and return 0.

| Test name | Asserts (build into `tmp_path`) |
|---|---|
| `test_sitemap_and_robots` | the returned list equals `["en/", "en/trend/demo-dance/", "fr/", "fr/trend/demo-dance/"]`; `index.html` exists and contains `url=en/`; `sitemap.xml` contains exactly 4 `<url>`; `robots.txt` contains `Allow: /` and `Sitemap:` |

**Check:** `python -m pytest tests/test_build_site.py -q` ends with `3 passed`.
**Commit:** `feat: site generator, sitemap and robots`

### T4.9 — One command to build everything

**READ:** S5.
**Do:** create `engine/build_all.py`, run as `python -m engine.build_all [--include-fixtures]`. (T5.1 will extend it.)
**Behavior, in order:**
1. Load trends (fixtures only with the flag). If none: print `no trends to build (use --include-fixtures for the demo data)` and return 1.
2. Validate every trend. If there is any error, print each as `<trend id>: <error>` and return 1 without writing anything.
3. Create `site/data/`, delete the old `*.json` files in it, write `<trend id>.json` for every trend (`build_trend_json`, indented 2 spaces, `ensure_ascii=False`, ending with a newline) and `index.json` (`build_index`).
4. Call the site generator.
5. Print `built N trend(s), M page(s), data in site/data/` and return 0.

**Check:** `python -m engine.build_all --include-fixtures` prints `built 1 trend(s), 4 page(s), data in site/data/`, then `ls site/data` prints `demo-dance.json` and `index.json`.
**Commit:** `feat: build_all`

### T4.10 — Link normalization in JavaScript

**READ:** S5 (last paragraph).
**Do (tests first):** create `tests/normalize.test.mjs` (Node's built-in test runner `node:test` and `node:assert/strict`), then `site/assets/normalize.js`: an ES module exporting `normalizeUrl(raw)` that behaves exactly like the Python function of T2.11 (same steps, same results; `null` instead of `None`; ASCII-only links are supported).
**Tests:** the same 6 cases as T2.11, with the same names written as test titles.
**Check:** `node --test tests/normalize.test.mjs` shows `# pass 6` and `# fail 0` (give the file path explicitly, not the folder). If `node` is missing, STOP and tell the user (Node 20 or newer).
**Commit:** `feat: js link normalization`

### T4.11 — Search script

**Do:** create `site/assets/app.js` (ES module, imports `normalizeUrl`). It runs on the home pages.
**Behavior:**
- Reads the site root from `document.documentElement.dataset.root` (default `./`) and the language from `document.documentElement.lang` (default `en`).
- Listens to the `submit` event of `#search-form` (if it exists), cancels the default submit, reads `#q`.
- Fetches `<root>data/index.json`. Computes `normalizeUrl(value)`; if it is not null and exists in `index.urls`, goes to `<root><lang>/trend/<trend id>/`.
- Otherwise looks for a trend by name: case-insensitive; first an **exact** match with any of the trend's names (any language), then a **partial** match (the typed text is contained in a name); if found, goes to the same kind of address.
- Otherwise shows the `#unknown` box (remove its `hidden` attribute) and scrolls it into view smoothly.
- Nothing else: no analytics, no other network call, no storage.

**Check:** `node --check site/assets/app.js` prints nothing.
**Commit:** `feat: search script`

### T4.12 — Share image

**Do:** create `site/assets/share.js` and `site/assets/story.js` (ES modules).
**`share.js` exports:**
- `drawShareImage(canvas, data, labels, lang)`: sizes the canvas 1080×1080 and draws: background `#FAF6EE`; a 24px band `#C2410C` at the top; the app name (`labels.appName`) at x=80, y=140 in bold 56px Space Grotesk, ink `#1B1A17`; the line `labels.firstLine` at y=330 in 40px Inter, muted `#5B574E`; the trend name (`data.names[lang]`, else English) in bold 88px Space Grotesk, ink, wrapped to a maximum width of 920px, first line at y=440 and 104px between lines; below it, 40px under the last line, the text `<first_seen.published> · <first_seen.platform> · <first_seen.account>` in 44px Inter muted; at the bottom (y = 1000) the text `labels.disclaimer` in 32px Inter muted. Use plain canvas 2D calls and a small word-wrap helper.
- `downloadCanvas(canvas, filename)`: creates a temporary link with the PNG data URL, sets `download`, clicks it.
**`story.js`:** on click of `#share-btn` (if it exists): parse the JSON in `#firstseen-data`; labels = the button's `data-app-name`, `data-first-line`, `data-disclaimer`; draw on a new canvas; download as `first-seen-<trend id>.png`.

**Check:** `node --check site/assets/share.js && node --check site/assets/story.js` prints nothing.
**Commit:** `feat: share image`

### Phase 5 — Relate in the build pipeline

### T5.1 — Build the graph file with the site

**READ:** S2 (the `graph/` line) and S4.
**Do:** extend `engine/build_all.py`.
**Behavior, inserted after the validation step and before the JSON step:**
1. Build the Relate graph with `engine.build_graph.build` at `graph/firstseen` + `GRAPH_SUFFIX` (from `engine.query`; path from `ROOT`).
2. Open a `RelateBackend` on that file. For every trend compare `backend.first_seen(trend id)["id"]` with `build_trend_json(trend)["first_seen"]["id"]`. If they differ, print `graph mismatch for <trend id>: first_seen <got> != <expected>` and return 1. Always close the backend (use `try`/`finally`).
3. After the JSON files are written, copy the graph file into `site/data/` under the same file name.
4. The final line becomes `built N trend(s), M page(s), graph firstseen<suffix>, data in site/data/`.

**Check:** `python -m engine.build_all --include-fixtures` prints a line starting with `built 1 trend(s), 4 page(s), graph firstseen`; `ls graph` shows one file named `firstseen<suffix>`; `ls site/data` shows 3 entries (the trend JSON, `index.json`, the graph copy). If the graph path is a folder instead of a single file, STOP and tell the user.
**Commit:** `feat: build the relate graph with the site`

### Phase 6 — MCP server

### T6.1 — Trend lookup

**READ:** S7.
**Do (tests first):** create `tests/test_answers.py` with the 3 tests below, then `engine/answers.py` with the function `find_trend(trends, text)`.
**Behavior:** `text` is converted to a string, trimmed, lower-cased; empty → `None`. First pass: a trend whose `id` equals the text, or whose name in any language (lower-cased) equals it. Second pass: a trend whose name in any language contains the text. Otherwise `None`.

| Test name | Asserts (fixture trend list) |
|---|---|
| `test_find_trend_by_id_and_name` | `"demo-dance"`, `"Demo Dance"` and `"danse démo"` each return the fixture trend |
| `test_find_trend_substring` | `"demo"` returns the fixture trend |
| `test_find_trend_unknown` | `"nothing"` and `"   "` both return `None` |

**Check:** `python -m pytest tests/test_answers.py -q` ends with `3 passed`.
**Commit:** `feat: trend lookup`

### T6.2 — Answers: find_origin

**READ:** S7.
**Do (tests first):** add the 3 tests below, then `find_origin(backend, trends, trend_query, lang="en")` in `engine/answers.py`. In the tests use `ReferenceBackend(trends)` from `engine.backends`.
**Behavior:** returns a dict.
- Trend not found → `{"status": "not_documented", "query": <the text>, "interpretation": INTERPRETATION}`.
- Otherwise: `status` `"documented"`; `trend` = `{"id", "name"}` (name in `lang`, falling back to English); `first_seen` = the public content (from `build_trend_json`) whose id equals `backend.first_seen(trend id)["id"]`; `conflicting_claims` = `backend.conflicting_claims(trend id)`; `last_verified`, `license` from the JSON `meta`; `permalink` = `meta.permalink[lang]`; `interpretation` = `INTERPRETATION`.

| Test name | Asserts |
|---|---|
| `test_find_origin_documented` | for `"Demo Dance"`: status `documented`; `first_seen.id == "c1"`; `trend == {"id": "demo-dance", "name": "Demo Dance"}`; `conflicting_claims == [{"id": "k1", "certainty": "to_confirm", "contradicted_by": ["c1"]}]`; `interpretation` is the sentence of S8; `permalink == "/en/trend/demo-dance/"` |
| `test_find_origin_french_name_and_lang` | for `"danse démo"` with `lang="fr"`: status `documented`, `trend.name == "Danse démo"`, `permalink == "/fr/trend/demo-dance/"` |
| `test_find_origin_unknown` | for `"no such trend"`: status `not_documented` |

**Check:** `python -m pytest tests/test_answers.py -q` ends with `6 passed`.
**Commit:** `feat: answers, find_origin`

### T6.3 — Answers: path_between

**Do (tests first):** add the 2 tests below, then `path_between(backend, trends, trend_query, country, lang="en")`.
**Behavior:** trend not found → the same `not_documented` dict as in T6.2. The country code is trimmed and upper-cased. If `backend.path_to_country(...)` returns `None`: `{"status": "not_documented_in_country", "trend": {id, name}, "country": <code>, "interpretation": ...}`. Otherwise: `status` `"documented"`, `trend`, `country`, `path` = the list of public contents for the returned ids in order, `last_verified`, `permalink`, `license`, `interpretation`.

| Test name | Asserts |
|---|---|
| `test_path_between` | for `("demo dance", "ng")`: status `documented`; path ids `["c1","c2","c3","c4"]`; `country == "NG"` |
| `test_path_between_country_without_content` | for `("demo dance", "br")`: status `not_documented_in_country` |

**Check:** `python -m pytest -q` ends with `51 passed` (all test files together).
**Commit:** `feat: answers, path_between`

### T6.4 — MCP server

**READ:** S7.
**Do:** create `mcp_server/server.py` (plain Python, run as a script). It uses the official Python MCP SDK (`from mcp.server.fastmcp import FastMCP`).
**Behavior:**
- At the top, add the repository root to `sys.path` (computed from the file location) so `engine` can be imported when the file is run as a script.
- Trends: `load_trends(include_fixtures=...)` where fixtures are included only if the environment variable `FIRSTSEEN_FIXTURES` equals `1`.
- Backend: if the file `graph/firstseen` + `GRAPH_SUFFIX` exists, use `RelateBackend` on it; if anything fails or the file is missing, use `ReferenceBackend(trends)`. Wrap this choice in `try/except Exception`.
- `mcp = FastMCP("first-seen")`.
- Tool `find_origin(trend: str, lang: str = "en") -> dict`, calling `answers.find_origin`. Its docstring (it becomes the tool description) must say: it finds the first documented appearance of a trend by name or id; it returns the source, certainty and any conflicting claims; if the status is `not_documented` the caller must not guess an origin; the result is a first documented trace, not proof of invention.
- Tool `path_between(trend: str, country: str, lang: str = "en") -> dict`, calling `answers.path_between`. Docstring: it shows how a trend arrived in a country given as an ISO 3166-1 alpha-2 code such as `FR`, as a chain of contents from the first documented one to the earliest one in that country, each with source and certainty.
- Under `if __name__ == "__main__":` run the server (`mcp.run()`, standard input/output transport).

**Check (macOS or Linux):** `FIRSTSEEN_FIXTURES=1 python -c "import mcp_server.server as s; print(s.find_origin('demo dance')['first_seen']['id'])"` prints `c1`. On Windows PowerShell: `$env:FIRSTSEEN_FIXTURES='1'; python -c "import mcp_server.server as s; print(s.find_origin('demo dance')['first_seen']['id'])"`.
If the import of `mcp.server.fastmcp` fails, STOP and print the error (the SDK API may have changed). If the decorated function is not directly callable, STOP and report.
**Commit:** `feat: mcp server`

### T6.5 — MCP guide

**Do:** create `docs/mcp.md` in English. Required content, in this order:
1. Title `Using First Seen with an AI assistant (MCP)` and one sentence: the server runs on your own machine, reads the archive, and nothing is sent to us.
2. `## Install`: clone the repository, create and activate the virtual environment, install `requirements.txt` (real commands, `OWNER` as the placeholder in the clone address).
3. `## Connect`: an example configuration for Claude Desktop (`claude_desktop_config.json`) with a server named `first-seen`, `command` = the absolute path of the venv's Python and `args` = the absolute path of `mcp_server/server.py`. Say that other MCP clients use the same two values.
4. `## Tools`: a bullet each for `find_origin(trend, lang="en")` and `path_between(trend, country, lang="en")`, one sentence each.
5. `## How to read the answers`: `status` is `documented`, `not_documented` or `not_documented_in_country` and in the last two cases the assistant must not guess; always quote `source_url`, `certainty` and `interpretation`; data license CC BY 4.0, please credit First Seen.

**Check:** `grep -c "find_origin" docs/mcp.md` prints `2` or more.
**Commit:** `docs: mcp guide`

### Phase 7 — Automatic checks and deployment

### T7.1 — Continuous integration

**Goal:** GitHub runs the checks on every push.
**Do:** create `.github/workflows/ci.yml`.
**Behavior:**
- Workflow name `CI`. Triggers: a push to the branch `main`, and every pull request.
- One job named `test` on `ubuntu-latest` with these steps in order: check out the code (`actions/checkout@v4`); set up Python 3.12 (`actions/setup-python@v5`); set up Node 22 (`actions/setup-node@v4`); `pip install -r requirements.txt`; `python -m engine.check_data --include-fixtures`; `python -m pytest`; `node --test tests/normalize.test.mjs`; `python -m engine.build_all --include-fixtures`.
- The action versions above are the ones known to exist; if GitHub later says one is outdated, do not change anything and tell the user.

**Check:** `python -c "import yaml; d=yaml.safe_load(open('.github/workflows/ci.yml')); print(d['name'], list(d['jobs']))"` prints `CI ['test']`.
**Commit:** `ci: tests on every push`

### T7.2 — Site deployment workflow

**Do:** create `.github/workflows/pages.yml`.
**Behavior:**
- Workflow name `Deploy site`. Triggers: a push to `main`, and manual start (`workflow_dispatch`).
- Permissions: `contents: read`, `pages: write`, `id-token: write`. Concurrency group `pages`, cancelling runs in progress.
- One job `deploy` on `ubuntu-latest`, with the environment `github-pages` whose URL is the output `page_url` of the deployment step.
- Steps in order: check out (`actions/checkout@v4`); set up Python 3.12 (`actions/setup-python@v5`); `pip install -r requirements.txt`; run `python -m engine.build_all --include-fixtures` with two environment variables: `SITE_URL` = `https://<repository owner>.github.io/<repository name>/` and `REPO_URL` = `https://github.com/<owner>/<repository>` (build them with the GitHub expressions `github.repository_owner`, `github.event.repository.name` and `github.repository`); upload the folder `site` as the Pages artifact (`actions/upload-pages-artifact@v3`); deploy it (`actions/deploy-pages@v4`, step id `deployment`).
- Note: the flag `--include-fixtures` stays until task T9.4.

**Check:** `python -c "import yaml; d=yaml.safe_load(open('.github/workflows/pages.yml')); print(d['name'], list(d['jobs']))"` prints `Deploy site ['deploy']`.
**Commit:** `ci: deploy the site`

### T7.3 — Issue forms

**Do:** create two GitHub issue forms (YAML, `.github/ISSUE_TEMPLATE/`).
**`document-a-trend.yml`:** name `Document a trend`; description `Help us document where a trend comes from.`; title prefix `[Trend] `; label `new-trend`. Body, in order: a markdown block saying `Only share public information. Do not post private data about anyone.`; a required single-line input `Link to a content you know`; a required text area `What do you know about the origin?`; a required single-line input `A public source that supports it (article, post, video)`; a required checkbox `I only share public information, and I understand First Seen shows a first documented trace, not proof of invention.`
**`correction-or-removal.yml`:** name `Correction or removal request`; description `Report an error, or ask for information about you to be corrected or removed.`; title prefix `[Correction] `; label `correction`. Body: a required input `Link to the First Seen page`; a required dropdown `What do you need?` with the options `Correct an error`, `Remove information about me`, `Add a missing source`; a required text area `Details and public sources`.

**Check:** `python -c "import yaml,glob; fs=glob.glob('.github/ISSUE_TEMPLATE/*.yml'); [yaml.safe_load(open(f, encoding='utf-8')) for f in fs]; print(len(fs), 'yaml ok')"` prints `2 yaml ok`.
**Commit:** `ci: issue forms`

### Phase 8 — Documentation

### T8.1 — README

**READ:** S1, S8, S9.
**Do:** create `README.md` in English with exactly these `##` sections in this order. Every statement must be true and checkable in the repository. Run every command you write and make sure it works. Do not write "TODO".
1. `# First Seen`: one line: `An open archive that traces where trends come from, with a proof for every step.`
2. `## What it does`: three bullets: search by name or link; the story page (first documented appearance, how it travelled, proof for each step); "Two versions exist" when claims conflict.
3. `## Try it`: ASK USER first: `What is the address of the published site? (answer "none yet" if it is not online)`. Write the address, or `[HUMAN: add the site address]` if there is none yet.
4. `## Why a graph database`: 5 lines: trends are chains of derivations and contested claims; the archive is stored as a Relate single file in `graph/`; the rules in `rules/` are Cypher queries; the Cypher results are tested against a pure-Python reference; the build and the MCP server use the graph file.
5. `## For AI agents`: links to `docs/for-agents.md` and `docs/mcp.md`, and the sentence: `An unknown trend returns status "not_documented"; nothing is guessed.`
6. `## Run it locally`: the real commands: create the venv, install `requirements.txt`, `python -m engine.build_all --include-fixtures`, `python3 -m http.server 8000 --directory site`, `python -m pytest -q`.
7. `## Add a trend`: copy `data/trends/_TEMPLATE.yaml`, fill it, run `python -m engine.check_data`, open a pull request, or use the issue form.
8. `## Data model`: the seven entities of S4 in one short list.
9. `## What this is not`: `First Seen shows the first documented trace, not proof of invention. It does not scrape platforms; every fact has a public source.`
10. `## Licenses`: code MIT, data CC BY 4.0.
11. `## Built with AI assistance`: `[HUMAN: review and edit this sentence] This project was built with an AI coding agent following docs/SPEC.md. The author directed and reviewed the work.`
12. `## Contest`: `Built for the Relate by Neo4j hackathon (2026). Relate mode: single file.`

**Check:** `grep -c '^## ' README.md` prints `11` and `grep -ci 'todo' README.md` prints `0`.
**Commit:** `docs: readme`

### T8.2 — Contributing guide

**Do:** create `CONTRIBUTING.md` in English, short and friendly. Required content:
1. A one-line thank you, then three ways to contribute, each as a `##` section:
   - `## 1. Document a trend`: copy `data/trends/_TEMPLATE.yaml` to `data/trends/<trend-id>.yaml`; fill it, every content needs a public source, dates in quotes; run `python -m engine.check_data` and fix every error; open a pull request, or use the "Document a trend" issue form if Git is not comfortable.
   - `## 2. Add a rule`: rules are Cypher queries in `rules/`; each rule needs a pure-Python twin in `engine/reference.py` and a test proving both give the same answer.
   - `## 3. Translate`: texts live in `locales/`; copy `en.json`, translate the values, keep the keys.
2. `## House rules` with these bullets: only public information with a public source; say "first documented trace", never "inventor"; do not link two accounts to one person unless that person shows the link publicly; run `python -m pytest -q` before opening a pull request.

**Check:** `grep -c '^## ' CONTRIBUTING.md` prints `4`.
**Commit:** `docs: contributing`

### T8.3 — Code of conduct

**Do:** create `CODE_OF_CONDUCT.md` in English, about 10 lines. Required content: a first sentence saying First Seen should be a respectful place for creators, fans and researchers; four rules (be kind, no harassment, insults or discrimination; never publish private information about anyone, no doxxing; credit people fairly and accept corrections; discuss facts and sources, not people); a last paragraph saying how to report a problem (open an issue with the label `conduct`, or write to `[HUMAN: add a contact email]`) and that maintainers may remove content and block contributors who break these rules.
**Check:** `grep -c "HUMAN" CODE_OF_CONDUCT.md` prints `1`.
**Commit:** `docs: code of conduct`

### T8.4 — Correction and removal policy

**Do:** create `docs/takedown.md` in English. Required content: a title `Corrections and removal`; an intro sentence (if something is wrong, or if you want information about you corrected or removed, do this); numbered steps: (1) open the issue form "Correction or removal request" or write to `[HUMAN: add a contact email]`; (2) give the link to the page and, if possible, a public source; (3) the response time and the rule for information about living people. **Do not invent the commitments:** write `[HUMAN: confirm the response time, for example 7 days]` and `[HUMAN: confirm that information about a living person with no public source is removed at once]` instead of numbers or promises. End with the sentence: `First Seen only shows the first documented trace of a trend. It never claims who invented it.`
**Check:** `grep -c "HUMAN" docs/takedown.md` prints `3`.
**Commit:** `docs: takedown policy`

### T8.5 — Agent guide

**READ:** S7.
**Do:** create `docs/for-agents.md` in English. Required content:
1. Title `For AI agents and tools`.
2. `## Read order`, from simplest to richest, numbered: (1) pages: each trend has a page per language at `/en/trend/<id>/` and `/fr/trend/<id>/`, the story is plain HTML, and each page holds the full data as JSON in `<script id="firstseen-data">` plus a JSON-LD summary; (2) files: `/data/<id>.json`, `/data/index.json`, the Relate graph file under `/data/`, and `sitemap.xml`; (3) MCP: see `mcp.md`, tools `find_origin` and `path_between`.
3. `## Rules for answering users` with bullets: quote the source link and the certainty; say "first documented trace", never "inventor"; if `status` is not `documented`, say the trend is not documented and do not guess; data license CC BY 4.0, credit First Seen.

**Check:** `grep -c '^## ' docs/for-agents.md` prints `2`.
**Commit:** `docs: agent guide`

### Phase 9 — Real data (the user provides the facts)

### T9.2 — Write one trend file from a fact sheet

**READ:** S3, S10 and `data/trends/_TEMPLATE.yaml`.
**Do:**
1. **ASK USER:** `Please paste ONE fact sheet (format S10). Write "all trends done" instead when there are no more.` Then STOP and wait. If the answer is `all trends done`, set `NEXT: T9.3` and finish.
2. Create `data/trends/<id>.yaml` from the fact sheet. `<id>` is the English name in lowercase with hyphens.
3. Use ONLY facts written in the sheet. Do not browse the web to fill gaps. If a field is missing or unclear, leave the task unfinished and list the missing fields for the user.
4. Write all dates in quotes and all links as given.

**Check:** `python -m engine.check_data` prints `checked N trend(s), 0 error(s)` (N counts the real trends only).
**Commit:** `data: add <id>`
**Finish:** keep `NEXT: T9.2` (the next trend) until the user answers `all trends done`.

### T9.3 — Rebuild with real data

**Do:** run `python -m engine.build_all` (without the fixture flag).
**Check:** the command prints `built N trend(s)` with N equal to the number of real trends, and `ls site/en/trend` lists only real trend ids.
**Then ask the user** to check every fact of every page against its source, one trend at a time, and to report mistakes.
**Commit:** `data: rebuild graph with real trends`

### T9.4 — Remove the demo data from the public site

**Do:** in `.github/workflows/pages.yml` remove the flag `--include-fixtures` from the build command. Change nothing else.
**Check:** `grep -n "build_all" .github/workflows/pages.yml` shows the line without `--include-fixtures`. After `python -m engine.build_all` (without the flag), `grep -c "demo-dance" site/data/index.json` prints `0`.
**Commit:** `ci: publish real data only`

### Phase 10 — Submission

### T10.2 — Draft the submission text

**READ:** S9.
**Do:** create `docs/submission.md` with these sections, every claim checkable in the repository, no marketing exaggeration:
1. `## Title` and `## Tagline` (one line).
2. `## Description` (maximum 250 words): the problem (creators of trends are often not credited), what First Seen does, why a graph (derivation chains, contested claims).
3. `## How Relate is used`: the single file in `graph/`, the Cypher rules in `rules/`, the parity tests against the Python reference, the build pipeline, the MCP server. State only what the code really does.
4. `## Tools used`: the packages in `requirements.txt` and the GitHub Actions used in `.github/workflows/`.
5. `## AI use`: `[HUMAN: review] An AI coding agent wrote most of the code from docs/SPEC.md, one small task at a time. The author wrote the specification, chose the data, checked every fact against its source and reviewed the code.`
6. `## Setup instructions`: copy the commands of the README section "Run it locally".
7. `## Video script (2 minutes)`: 0:00–0:15 the problem; 0:15–0:45 search a trend, read its story; 0:45–1:10 a proof link and the "Two versions exist" box; 1:10–1:30 an AI assistant asking the MCP server; 1:30–1:50 under the hood: `rules/` and the graph file; 1:50–2:00 call to contribute. The author records the video herself.

**Check:** `grep -c '^## ' docs/submission.md` prints `7`.
**Commit:** `docs: submission text`
Finish: print `ALL DONE`.
