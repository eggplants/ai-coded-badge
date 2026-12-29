# AGENTS.md

## Commands

```bash
mise run install     # bun install --frozen-lockfile, and the git pre-commit hook
mise run build       # render every badge and the top page into _site/
mise run preview     # build, then serve _site/ at http://localhost:4000/
mise run pre-commit  # format, then lint, type check, knip, ghalint, tests
mise run ci          # the same checks without changing files, plus a build

mise run renovate-validate  # check .github/renovate.json
mise run renovate-dry-run   # report what Renovate would raise, changing nothing
```

Renovate (`.github/renovate.json`) raises the action digests and the tools in `mise.toml` once a month, and refreshes `bun.lock` then; a range in `package.json` changes only when a release falls outside it. It leaves a tool set to `latest` alone, so `mise.toml` names a version for each.

Every check must pass with no warnings (`denyWarnings` in `.oxlintrc.json`).

`bun test` prints only failures and the summary when `CLAUDECODE=1` (set by Claude Code) or `AGENT=1` is in the environment.

## Architecture

The site is static: `scripts/build.ts` writes `_site/`, and GitHub Pages serves it. Nothing runs when a badge is requested, so a badge exists only if a build made its file.

- `badges.yaml`: the one source of the badges. Labels (`by`, `with`) and groups of services (`Coding agents`, `Models`), each service with a colour, an optional logo and its models. Do not keep a service, model, colour or logo anywhere else.
- `src/catalog.ts`: reads and validates `badges.yaml` with zod. Unknown keys are errors. The id of a service is unique among all groups, since a group is no part of a badge's path.
- `src/logo.ts`: parses a logo of `badges.yaml`. It accepts a `viewBox` and shape elements with an allowlist of attributes, and refuses the rest (scripts, styles, text, links, `url(...)`): a logo is copied into every badge of its service.
- `src/badge.ts`: draws one badge. The size, font and spacing are those of a Shields.io flat badge: text is measured with `anafanafo` (Verdana 11px) and set with `textLength`, so a fallback font keeps the width.
- `src/badges.ts`: the badges of a catalog and their paths, `<label>/<service>.svg` and `<label>/<service>/<model>.svg`.
- `src/page.ts`: the top page, a section per group. The services without models share one card, a row each; a service with models has a card of its own. Each badge is a link to its file; `site/site.ts` turns the links into buttons that copy a snippet, and filters the list.
- `src/site.ts`: writes the badges, the page, `site/site.css` and the bundle of `site/site.ts` into an emptied `_site/`.

## Data

- The group `Coding agents` holds coding agents in wide use, as services without models. A product that ended or was renamed is not listed under its old name: Roo Code shut down in May 2026, and Windsurf became Devin Desktop. Antigravity is left out at the maintainer's request: do not add it back unasked.
- The group `Models` holds the models ranked in the Agent Index (<https://llmleaderboard.com/benchmarks/agent-index>; JSON at `/api/rank-index`, entries with `status: "ranked"`). A model's `id` is the leaderboard's `modelId`, its `name` the leaderboard's `model`, and `vendor` the leaderboard's `provider`.
- A service of `Models` is a family of models, named by what the names of its models begin with (`GPT`, not `OpenAI`). A model named exactly like its service is left out: its badge would repeat the service's.
- Logos come from lobe-icons (MIT, `licenses/lobe-icons.txt`), or simple-icons (CC0) where lobe-icons has none that reads at 14px. Use the single-colour variant, drop `<title>`, `width`, `height` and `style`, and keep `fill="currentColor"`.
- Paths of badges are public URLs that READMEs link to. Renaming the `id` of a label, service or model breaks them.

## Checking a change

- `tests/` covers the logo parser, the badge's geometry (against the widths Shields.io gives), the validation of `badges.yaml` and the files of a build.
- Look at badges in a browser after changing `src/badge.ts` or a logo: `mise run preview`. Tests do not show a logo that is unreadable at 14px.

## Workflows

Run `mise run ghalint` after changing `.github/workflows`: it enforces job-level permissions, `timeout-minutes` and `persist-credentials: false`. Pin actions with `mise run pin`.
