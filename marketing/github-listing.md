# GitHub listing kit — `opencode-sync`

> **How to use:** everything here is copy-paste ready for the GitHub repository settings, templates and directories. Items marked **[main agent]** are suggestions for files outside `marketing/` (README, package.json, `.github/`) and were not applied by the marketing agent.
>
> **Placeholders:** `RacFor4k` = the GitHub account that hosts the repo. Replace everywhere before publishing.
>
> **Repo state checked 2026-12-31 (reads only, latest revision):** `README.md`, `SECURITY.md`, `LICENSE` (MIT), `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, `.github/ISSUE_TEMPLATE/{bug_report,feature_request,install_problem}.yml`, `.github/pull_request_template.md`, `.github/workflows/{ci,pages}.yml` and `package.json` exist. `package.json` already carries the 101-char description and 18 discovery keywords; README has a status line ("pre-1.0 (0.1.0) … npm publishing is pending"), states **OpenCode V2 only** (`opencode plugin add @racfor/opencode-sync`, Node.js 20+ for the CLI), and documents a pre-publish fallback (build from checkout, add its absolute path to `plugins` — `opencode plugin add` accepts only npm/Git specifiers). `.github/workflows/pages.yml` already deploys `marketing/site` to GitHub Pages on push to `main`.

---

## 1. Repository description

### Short description (101 chars — use in package.json, awesome lists, X bio, directories)

```
Sync your OpenCode config, skills, AGENTS.md and MCP servers across devices via your own GitHub repo.
```

Alternates (all ≤120 chars):

- `Sync OpenCode config, skills, agents and MCP servers across machines through your own GitHub repo.` (98)
- `Sync OpenCode config, skills and MCP servers across devices through your own GitHub repo. Secrets stay encrypted.` (113)

### GitHub "About" description (≤350 chars)

```
Sync your OpenCode setup — opencode.json(c), cli.json, AGENTS.md, skills, agents, commands and MCP servers — across all your machines through a private GitHub repo. One branch and PR per device, an encrypted vault for API keys, and a fail-closed secret scanner. OpenCode V2, no backend, no telemetry, no account.
```

(312 chars — verify the 350-char limit in the GitHub UI if it complains.)

### Website field

```
https://RacFor4k.github.io/opencode-sync/
```

### package.json alignment — already applied (re-checked 2026-12-31, later revision)

The repo's latest `package.json` now has:

- `description`: the 101-char version (`Sync your OpenCode config, skills, AGENTS.md and MCP servers across devices via your own GitHub repo.`) — matches this kit.
- `keywords` (18): `opencode`, `opencode-plugin`, `opencode-plugins`, `opencode-sync`, `opencode-v2`, `ai-coding-agent`, `ai-coding-tools`, `mcp`, `model-context-protocol`, `dotfiles`, `config-sync`, `cross-device-sync`, `secrets-management`, `encrypted-vault`, `github`, `cli`, `tui`, `typescript`.

These keywords are a discovery input for **OpenCode Market** ("npm keywords, GitHub topics, submissions" — verified 2026-12-31). Nothing further is needed here; the GitHub topics in section 2 mirror them.

---

## 2. Topics (GitHub)

GitHub allows up to 20 topics; lowercase letters, numbers and hyphens only. Copy-paste list (19) — mirrors the `package.json` keywords:

```
opencode
opencode-plugin
opencode-plugins
opencode-sync
opencode-v2
ai-coding-agent
ai-coding-tools
mcp
model-context-protocol
dotfiles
config-sync
cross-device-sync
secrets-management
encrypted-vault
github
cli
tui
typescript
developer-tools
```

Notes:
- Put `opencode` and `opencode-plugin` first — they are the discovery terms. `opencode-plugins` matches the naming used by ecosystem lists; `opencode-sync` is the project topic named in the brief.
- `opencode-v2` is justified because the README states the plugin uses the V2 plugin API (OpenCode V2 only). Drop it if V1 support is ever added.
- Avoid vanity topics (`awesome`, `hacktoberfest`) and anything you can't back up in the README.

---

## 3. Social preview

- **Size:** 1280×640 px (GitHub's recommended social preview size), PNG, under 1 MB.
- **Upload:** Settings → General → Social preview.
- **Copy on the card:**
  - Eyebrow (mono): `OPENCODE V2 PLUGIN · MIT`
  - Headline: `One OpenCode setup. Every machine.`
  - Subline: `Config, skills, agents and MCP servers synced through your own GitHub repo. Secrets encrypted. Every change a pull request.`
  - Small footer: `github.com/RacFor4k/opencode-sync`
- **Visual direction:** ink-black or paper background (match the landing page in `site/`), one rust-orange branch line from a laptop glyph to a "main" node to a desktop glyph, no stock photos, no emoji, no purple gradients.
- **Alt text:** `opencode-sync social card: "One OpenCode setup. Every machine." with a diagram of a laptop and desktop connected through a main branch.`
- Full art direction is in `assets.md`.

---

## 4. Repository setup checklist (day 0)

Already in repo as of the latest check (2026-12-31, later revision): `README.md` (status line "pre-1.0 (0.1.0) … npm publishing is pending", one-liner, install with pre-publish fallback, requirements, quickstart, what syncs / what doesn't, security model, limitations, OpenCode V2), `SECURITY.md`, `LICENSE` (MIT), `CONTRIBUTING.md`, `CHANGELOG.md` (0.1.0 unreleased), `docs/ARCHITECTURE.md`, `.github/ISSUE_TEMPLATE/{bug_report,feature_request,install_problem}.yml`, `.github/pull_request_template.md`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml` (deploys `marketing/site`), `package.json` (101-char description, 18 keywords).

Still to do in the repo / settings:

- [ ] Description, website (`https://RacFor4k.github.io/opencode-sync/`), topics set as above.
- [ ] Social preview uploaded (1280×640) in Settings → General.
- [ ] **Discussions enabled** (Q&A + Show and tell categories) and **private vulnerability reporting enabled**. Note: `anomalyco/opencode` has Discussions disabled, so this repo's Discussions is the natural place for setup questions; pin a welcome post.
- [ ] Optional: add `.github/ISSUE_TEMPLATE/config.yml` (section 6) so the template chooser links to Security Advisories and Discussions.
- [ ] Optional polish for existing templates: in `bug_report.yml` the placeholder says "(V1 or V2)" — could say "(V2 expected)" now that README states V2 only. Existing templates already include the "don't paste secrets" warnings, good.
- [ ] Pin the 3 issues below (section 5).
- [ ] Release `v0.1.0` published (even if npm is pending, a GitHub release with source tarball is useful; add the npm note when live). Use the template in section 8 and the existing `CHANGELOG.md`.
- [ ] Put the exported `social-card.png` in `marketing/site/` next to `index.html` (the Pages workflow uploads that folder; `index.html` already references `social-card.png` for OG/Twitter cards).
- [ ] After npm publish: update README status/pre-publish note and remove "npm pending" caveats from `marketing/site/index.html` (header chip, installer note, CTA note) — the Pages workflow redeploys automatically on push.

---

## 5. Pinned issues (3) — titles + bodies

Pin these three in order. They give newcomers a place to report setup details, make the limits visible, and collect compatibility data you can actually use.

### Pin 1 — "Start here: tried opencode-sync? Drop your OS, OpenCode version and setup"

```markdown
Thanks for trying opencode-sync. This issue is the place for first-run reports and general feedback.

If you want to help make setup smoother, reply with:

- **OS + shell:** e.g. Windows 11 + PowerShell, WSL2 Ubuntu 24.04, macOS 15, Arch
- **OpenCode version:** output of `opencode --version`
- **Where this device sits:** first machine (created the repo) or additional machine (joined an existing repo)
- **What you synced:** config only / config + skills / MCP servers / all
- **What happened:** worked, or the exact step where it didn't

Please don't paste real API keys, passphrases, recovery codes or the contents of your vault. Redact paths if they contain your username.

Bug reports with logs are best as a separate issue using the **Bug report** template. Security problems go through SECURITY.md, not here.
```

### Pin 2 — "Known limitations & non-goals (read before asking for sessions sync)"

```markdown
A short list so nobody has to dig for it. These are deliberate boundaries, not a roadmap promise.

**Not synced, by design**
- Chat sessions, history, the SQLite database, logs and snapshots
- OAuth login sessions for providers or MCP servers — sign in again on the new device (`/connect`, `/mcps`)
- Project-level configs inside your repositories (they already live in project git)

**Limits to know**
- If you lose **both** the passphrase and the recovery code, vault secrets cannot be recovered. Config and skills remain safe in git.
- Public repositories are opt-in with a warning: secrets stay encrypted, but configs, `AGENTS.md` and skills can contain personal paths and notes.
- Built for one person and their own repository — not a team or organization config manager.
- The secret scanner is a safety net (vault values + token patterns + unsanitized sensitive config fields), not a proof that nothing sensitive is in a file.
- `opencode.json(c)` is normalized to canonical JSON: comments are not carried across devices.
- After unlock, the vault key is cached in a local file (mode 0600; OS keychain storage is planned, not implemented yet). GitHub.com only (no GitHub Enterprise Server); hidden files, symlinks and files over 5 MB in synced directories are skipped.

Pull requests are the review gate: synced config can install packages/plugins and start MCP servers. New or changed MCP servers and newly added plugins require explicit confirmation before they are enabled.

If you think one of these should change, open a **Feature request** and make the case — but please read this list first.
```

### Pin 3 — "Compatibility reports: OpenCode versions and OS combinations"

```markdown
opencode-sync is pre-1.0, so compatibility is something we verify together.

When reporting, please include:
- `opencode --version` (and whether you are on OpenCode V1 or V2)
- OS and shell (Windows native, WSL, macOS, Linux distro)
- Node version (`node --version`)
- The command or screen where something failed (TUI `/sync`, CLI, or repo setup)
- Whether it reproduces on a second machine

Reports where things **worked** are just as useful — a quick "V2 on WSL2, first machine + second machine, OK" helps confirm what's tested.
```

---

## 6. Issue templates, PR template and CONTRIBUTING

> **Status (latest check, 2026-12-31):** the main agent has already added working versions of `bug_report.yml`, `feature_request.yml`, `install_problem.yml`, `pull_request_template.md` and `CONTRIBUTING.md` in `.github/` and the repo root. **Do not overwrite them with the drafts below** — they are kept as reference and for optional small merges. The one file still missing is `.github/ISSUE_TEMPLATE/config.yml` (contact links), which is the actionable item here. The repo's `CONTRIBUTING.md` covers dev setup, design rules (no plaintext secrets in snapshots/logs, MCP/plugin confirmation, device-local overlay, semantic JSON merge, redacted errors) and PR expectations; section 6.2 lists optional additions if you want them.

### `[actionable]` `.github/ISSUE_TEMPLATE/config.yml` — still missing

Adding this gives the issue chooser two extra links (security reports and Discussions). Enable Discussions and private vulnerability reporting first, or edit the URLs.

```yaml
blank_issues_enabled: false
contact_links:
  - name: Security vulnerability
    url: https://github.com/RacFor4k/opencode-sync/security/advisories/new
    about: Please report security issues privately, not as public issues.
  - name: Setup help and general questions
    url: https://github.com/RacFor4k/opencode-sync/discussions
    about: Ask setup questions or share your configuration in Discussions.
```

### `[reference draft — already implemented]` `.github/ISSUE_TEMPLATE/bug_report.yml`

```yaml
name: Bug report
description: Something broke while syncing, sanitizing or applying a plan.
labels: ["bug", "needs-triage"]
body:
  - type: markdown
    attributes:
      value: |
        **Do not paste API keys, passphrases, recovery codes or vault contents.** Redact usernames in paths.
  - type: input
    id: version
    attributes:
      label: opencode-sync version
      placeholder: "0.1.0"
    validations:
      required: true
  - type: input
    id: opencode
    attributes:
      label: OpenCode version and major line
      placeholder: "output of `opencode --version` (V1 or V2)"
    validations:
      required: true
  - type: input
    id: os
    attributes:
      label: OS, shell and Node version
      placeholder: "Windows 11 + PowerShell, Node 20.18; or WSL2 Ubuntu 24.04, Node 22"
    validations:
      required: true
  - type: dropdown
    id: surface
    attributes:
      label: Where did it happen?
      options:
        - TUI (/sync)
        - CLI
        - GitHub repo / PR creation
        - Joining an existing repo on a new device
        - Vault unlock or secrets materialization
        - Secret scanner
        - Other
    validations:
      required: true
  - type: textarea
    id: what
    attributes:
      label: What happened, and what did you expect?
      description: Steps to reproduce, then actual vs expected. Logs without secrets are welcome.
    validations:
      required: true
  - type: checkboxes
    id: redacted
    attributes:
      label: Confirmation
      options:
        - label: I removed keys, passphrases, recovery codes and vault contents from this report.
          required: true
```

### `[reference draft — already implemented]` `.github/ISSUE_TEMPLATE/install_problem.yml`

```yaml
name: Install or first-run problem
description: Install failed, or the first repo/PR couldn't be created.
labels: ["install", "needs-triage"]
body:
  - type: markdown
    attributes:
      value: |
        The most common first-run issues are GitHub auth/permissions and Node version. Include the exact command you ran and its output (with secrets redacted).
  - type: input
    id: command
    attributes:
      label: Install command used
      placeholder: "opencode plugin add @racfor/opencode-sync"
    validations:
      required: true
  - type: input
    id: versions
    attributes:
      label: OpenCode and Node versions
    validations:
      required: true
  - type: input
    id: os
    attributes:
      label: OS and shell
    validations:
      required: true
  - type: textarea
    id: output
    attributes:
      label: Output / error (redacted)
      render: text
    validations:
      required: true
  - type: checkboxes
    id: redacted
    attributes:
      label: Confirmation
      options:
        - label: I removed keys, tokens, passphrases and vault contents.
          required: true
```

### `[reference draft — already implemented]` `.github/ISSUE_TEMPLATE/feature_request.yml`

```yaml
name: Feature request
description: Suggest an improvement or a new thing to sync.
labels: ["enhancement"]
body:
  - type: textarea
    id: problem
    attributes:
      label: What problem are you trying to solve?
      description: Describe your setup (machines, OSes, workflow) and what's getting in the way.
    validations:
      required: true
  - type: textarea
    id: proposal
    attributes:
      label: What would you like to happen?
    validations:
      required: true
  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives you've considered
      description: Including "do nothing" and other tools.
  - type: checkboxes
    id: scope
    attributes:
      label: Scope check
      options:
        - label: I've read the "Known limitations & non-goals" issue and this isn't asking for sessions/history/OAuth sync (or I'm making an explicit case for it).
```

### `[reference draft — already implemented]` `.github/pull_request_template.md`

```markdown
## What this changes

<!-- One or two sentences. Link the issue if there is one. -->

## Why

<!-- The problem or use case. -->

## Checklist

- [ ] `npm test` and `npm run typecheck` pass locally
- [ ] No plaintext secrets, real keys or personal paths in code, tests, fixtures or docs
- [ ] If behavior changed: README / security notes updated in the same PR
- [ ] If the sync format or vault format changed: backwards compatibility considered and noted below
- [ ] I did not commit generated files, logs or local config

## Compatibility notes

<!-- Vault format, repo layout, OpenCode versions tested (V1/V2), OSes tested. Write "none" if not applicable. -->
```

### `CONTRIBUTING.md` — already implemented; optional additions

The repo's `CONTRIBUTING.md` (checked 2026-12-31) already covers: dev setup (`npm install`, `typecheck`, `test`, `build`, `node dist/cli.js help`), the in-process `LocalForge` test setup, design rules (never write plaintext secrets to snapshots/logs, never apply MCP servers/new plugins without confirmation, keep `mcp.servers.*.disabled` device-local, semantic JSON merge, actionable/redacted errors), and PR expectations (tests, typecheck, build, no real tokens/paths).

Optional additions if you want to merge ideas from the outline below:

1. **Scope first:** link to the non-goals (no sessions/history/OAuth sync; personal tool, not team management). Say that drive-by PRs adding large features without an issue may be asked to wait.
2. **Dev setup:** Node 20+, `npm install`, `npm test`, `npm run typecheck`, `npm run build`; how to load the plugin locally into OpenCode (from the README) and test with a throwaway GitHub repo, never with your real config repo.
3. **Golden rule for tests and issues:** use obviously fake data; keys like `demo-not-a-real-key`; never attach real vaults or real config exports.
4. **Commit / PR style:** small PRs, one concern each; tests for scanner rules and sanitization changes; update docs with behavior changes.
5. **Security issues:** never in public issues — follow `SECURITY.md`.
6. **Where help is most useful:** cross-OS testing (Windows, WSL, macOS, Linux), scanner false-positive/false-negative cases, vault format review, merge edge cases in `opencode.jsonc`, docs and examples.

---

## 7. `SECURITY.md` — already present (reviewed 2026-12-31)

`SECURITY.md` already exists in the repo and is consistent with `docs/PRODUCT.md`: it covers private reporting via GitHub Security Advisories, client-side encryption (`secrets.enc`, XChaCha20-Poly1305, Argon2id 64 MiB/t=3/p=1, 120-bit recovery code, AAD), the local `vault.key` (mode 0600, keychain planned), the fail-closed scanner with `OPENCODE_SYNC_SCAN_ALLOW`, the code-execution surface and confirmation flow, GitHub token handling, public-repo warning, and out-of-scope items (local attacker with data-dir access, OAuth sessions, GitHub Enterprise Server, lost passphrase + recovery code). **No rewrite needed.**

Optional refinements if you touch it later:

- Add an expected response window (e.g. "we aim to acknowledge within 72 hours") only if you intend to honor it.
- Optionally add a short "Supported versions" line (currently pre-1.0 / `0.1.x`).
- Make sure the repo's Security tab has **Private vulnerability reporting** enabled so "Report a vulnerability" works before launch.

Marketing assets reference `SECURITY.md` as the reporting route — keep that link working (e.g. from the issue template chooser in section 6).

---

## 8. Release notes template

```markdown
# vX.Y.Z — <short theme>

<One or two sentences: what this release is about.>

## Highlights
- <User-visible change, phrased as an outcome.>

## Fixes
- <Bug fix. Link the issue.>

## Security / vault / repo format
- <"No changes to vault or repo format." OR describe the change and upgrade steps.>

## Compatibility
- OpenCode: V2 (uses the V2 plugin API)
- OS tested: <Windows, WSL, macOS, Linux — list what you actually tested>
- Node: >= 20 (for the CLI); git required; GitHub.com only

## Install / upgrade
```sh
opencode plugin add @racfor/opencode-sync
```

## Known limitations
- Sessions/history/SQLite/logs/OAuth logins are not synced by design.
- Losing both passphrase and recovery code makes vault secrets unrecoverable.

## Thank you
<Contributors and reporters, if any.>
```

### Draft: v0.1.0 (first public release)

```markdown
# v0.1.0 — first public release

opencode-sync is an OpenCode plugin (with a CLI sharing the same engine) that syncs your global OpenCode setup across machines through a GitHub repository you own.

## Highlights
- Creates a GitHub repo in your own account on first run (default `opencode-config`, private by default; name and visibility are your choice).
- Syncs global OpenCode artifacts: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/` and MCP server definitions.
- One branch per device (`sync/<device>`) and a pull request to `main` — review the diff, merge, other devices pull.
- Inline keys are replaced with OpenCode `{file:...}` references; real values live in an encrypted vault (`secrets.enc`) in the same repo (XChaCha20-Poly1305 with a random 256-bit vault key and entry names bound as AAD; vault key wrapped with an Argon2id-derived key from your passphrase, plus a separate 120-bit recovery-code wrapping).
- Fail-closed secret scanner before every push (vault values, token patterns, unsanitized sensitive config fields; findings masked).
- New or changed MCP servers and newly added plugins require explicit confirmation on a device; per-device enabled/disabled state stays local, and MCP servers that can't run on the OS are auto-disabled with a reason.
- TUI inside OpenCode (`/sync`, `/sync-setup`, `/sync-status`, footer indicator, confirmation dialogs) and a CLI with the same engine (`opencode-sync setup|attach|status|sync|merge|unlock|…`).
- No backend, no account, no telemetry. GitHub.com is the storage, history and review UI.

## Not included (by design)
- Chat sessions, history, SQLite DB, logs, snapshots.
- OAuth login sessions for providers/MCP servers — sign in again on a new device (`/connect`, `/mcps`).
- Project-level configs inside your repositories.
- Team/enterprise management.
- Desktop GUI plugin (TUI + CLI only for now).

## Important limitations
- If you lose both the passphrase and the recovery code, vault secrets cannot be recovered (config and skills remain safe in git).
- Public repositories are opt-in with a warning: configs and `AGENTS.md` can contain personal paths and notes even without secrets.
- The scanner is a safety net, not a proof.
- Configs are normalized to canonical JSON: `opencode.jsonc` comments are not carried across devices.
- After unlock, the vault key is cached locally (mode 0600; OS keychain planned, not implemented yet).
- GitHub.com only (no GitHub Enterprise Server); hidden files, symlinks and files over 5 MB in synced directories are skipped; conflicts are reported rather than auto-resolved.

## Compatibility
- OpenCode: V2 (uses the V2 plugin API)
- OS tested: <Windows, WSL, macOS, Linux — list what you actually tested>
- Node: >= 20 (for the CLI); git required; GitHub.com only

## Install
```sh
opencode plugin add @racfor/opencode-sync
```

## Feedback
- First-run reports: pinned "Start here" issue
- Bugs: Bug report template
- Security: see SECURITY.md
```

---

## 9. Awesome lists, directories and marketplaces

Status verified on 2026-12-31 unless marked. Re-check contribution files at submission time — these projects change fast.

| Directory | Reach | Eligible now? | How to submit | Status |
| --- | --- | --- | --- | --- |
| **awesome-opencode** — `github.com/awesome-opencode/awesome-opencode` | Largest OpenCode list: ~11.5k stars | **Not yet.** Rules: repo public + working, not archived, commit within 90 days, **≥25 stars AND repo ≥30 days old**, unique, complete YAML | Fork → add one YAML file in `data/plugins/` (do **not** edit README; it is generated) → PR | **Verified** from `contributing.md` (fetched 2026-12-31) |
| **OpenCode Market** — `github.com/awesome-market/awesome-opencode-market` | In-OpenCode marketplace plugin; catalog of 5,000+ entries; hourly scan/verify pipeline | Can **suggest** as soon as the repo/package is public | Discovery from **npm keywords + GitHub topics**, plus submission issue: `https://github.com/awesome-market/awesome-opencode-market/issues/new?template=submission.yml` | **Verified** from repo README (2026-12-31) |
| **awesome-opencode.com** — web directory | Small web directory ("Awesome Opencode" site linking a "Star on GitHub" repo) | Unknown | Site has no visible submission instructions; its GitHub link pointed to `no-fluff/awesome-opencode`, which returned 404 on 2026-12-31 | **Unverified** — low priority; skip unless a contact/submit route appears |
| **weisser-dev/awesome-opencode**, **techbuzzz/awesome-opencode**, **ankitmundada/awesome-opencode-subagents**, **jshsakura/awesome-opencode-skills**, etc. | Small lists (8–85 stars), mostly agents/skills/config collections | Likely no — they are curated skill/agent packs, not plugin directories | Check each README before opening an issue/PR | **Unverified** — skip unless the README invites plugin submissions |
| **bradAGI/awesome-cli-coding-agents** (`~1.6k` stars) | CLI coding agents + harnesses | **No.** Inclusion requires a CLI agent that reads/writes code or runs commands autonomously. opencode-sync is a plugin/utility, not an agent | — | **Verified ineligible** (contributing section fetched 2026-12-31) |
| **awesome-ai-agents lists** (e.g. `e2b-dev/awesome-ai-agents`, `slavakurilyak/awesome-ai-agents`, `caramaschiHG/awesome-ai-agents-2026`) | Huge general AI-agent lists | Probably not — they list agents/frameworks, not OpenCode utilities | Only if a list explicitly has a "tools/infrastructure" section and accepts PRs | **Unverified** — low priority |
| **AlternativeTo** (`alternativeto.net`) | Software alternatives directory; people search "dotfiles sync" / "config sync" alternatives | Yes (listing is free) | Create an account, search for the app; if absent, use "Add application" / the new-app flow and fill name, tagline, description, license (MIT/Open Source), platforms, topics, screenshots. Note: `alternativeto.net/manage/new/` could not be fetched from here | **Unverified specifics** — 15 minutes, do it Week 2–3 |
| **Product Hunt** | Launch platform | Yes, after npm publish | See `posts/product-hunt.md` | **Verified rules** (help.producthunt.com, 2026-12-31) |
| **Console** (`console.dev`) | 30k+ devs weekly devtools newsletter | Yes — pre-1.0 goes in "Betas and previews" | Email hello@console.dev | **Verified** (`console.dev/submit`) |
| **AI Coding Weekly** (`aicodingweekly.news`) | Daily AI-coding roundup, OpenCode topic page exists | Yes, with a public technical write-up | Contact via site / X | **Coverage verified; contact assumed** |

### 9.1 `awesome-opencode` YAML — ready file

File path: `data/plugins/opencode-sync.yaml` (kebab-case filename, opened as a PR — not an edit to README.md).

```yaml
name: opencode-sync
repo: https://github.com/RacFor4k/opencode-sync
tagline: Sync OpenCode config, skills, agents and MCP servers across machines through your own GitHub repo.
description: >-
  Syncs global OpenCode artifacts (opencode.json(c), cli.json, AGENTS.md, skills/,
  agents/, commands/ and MCP server definitions) across machines through a GitHub
  repository in your own account. Each device pushes to its own branch and opens a
  pull request to main for review. Inline API keys are replaced with OpenCode
  {file:...} references, with real values stored in an encrypted vault (secrets.enc:
  XChaCha20-Poly1305 under a random 256-bit vault key, wrapped via Argon2id-derived
  key from the passphrase, plus a 120-bit recovery code as a second wrapping). A
  fail-closed secret scanner blocks pushes that look like secrets; new devices ask
  before enabling MCP servers or plugins; device-specific state stays local. No
  backend, no account, no telemetry. Supports OpenCode V2 (uses the V2 plugin API).
# min_version: "x.y.z"   # optional; only set to the lowest OpenCode V2 release that works
```

Checklist before opening the PR (all from `contributing.md`):
- [ ] Tagline ≤120 chars (98 as written).
- [ ] Description states the supported OpenCode major version — written for **V2 only**, matching the README; update if V1 support is ever added.
- [ ] Repo public, not archived, last commit within 90 days, **≥25 stars**, **≥30 days old**.
- [ ] Not already in the list; no duplicate open PR. (Note: `iHildy/opencode-synced` is already listed; `opencode-sync` is a different project — say so clearly in the PR description.)
- [ ] Branch name like `add-opencode-sync`, commit `docs: add opencode-sync to plugins`, one YAML file only.
- [ ] Earliest realistic submission: **~30 days after the repo goes public** (if the repo goes public on 2027-01-05, that's 2027-02-04) *and* ≥25 stars. Keep this in the Week 4+/Week 5 plan.

### 9.2 OpenCode Market submission — note to include

OpenCode Market's pipeline discovers via npm keywords and GitHub topics, then runs a static scan for "credential access, network exfil, lifecycle scripts, obfuscation, prompt-injection markers" before human review. A tool that legitimately reads config secrets and calls the GitHub API can reasonably attract a closer look. If a reviewer asks, be ready to point to:

- why the plugin reads local config: to find inline keys and replace them with `{file:...}` references, and to write materialized secrets to `~/.config/opencode/secrets/<slug>` (mode 0600);
- why it makes network calls: GitHub.com API only (creating the repo, branches, PRs); no backend, no telemetry;
- how secrets leave the device: only inside `secrets.enc` (XChaCha20-Poly1305, random 256-bit vault key, Argon2id-wrapped, 120-bit recovery-code wrapping), never plaintext and never in PR descriptions or logs;
- what runs on a new device: nothing is installed or started (plugins/MCP servers) without explicit confirmation in the plan;
- what it deliberately skips: sessions/history/SQLite/logs/snapshots, OAuth logins, project configs.

Suggested submission issue text:

```
Name: opencode-sync
Repo: https://github.com/RacFor4k/opencode-sync
npm: @racfor/opencode-sync
Category: plugin
Summary: Sync global OpenCode config, skills, agents, commands and MCP server definitions across machines via a GitHub repo you own — PR per device, encrypted vault for API keys, fail-closed secret scanner, no backend or telemetry.
OpenCode version: V2 (uses the V2 plugin API); Node.js 20+ for the CLI
```

Then answer review questions promptly and keep the repo's latest commit within 90 days.

### 9.3 AlternativeTo listing fields (draft)

- **Name:** opencode-sync
- **Tagline:** Sync your OpenCode setup across machines via your own GitHub repo, with secrets in an encrypted vault
- **Description:** (reuse the GitHub About text from section 1, trimmed to 2–3 sentences)
- **License:** Open Source (MIT)
- **Platforms:** Windows, macOS, Linux (OpenCode V2; Node 20+ for the CLI; git; GitHub.com)
- **Categories / alternatives to:** dotfile managers, file sync tools, config management — pick the closest existing categories on the site
- **Screenshots:** landing page hero + PR diff shot
- **Official site:** `https://RacFor4k.github.io/opencode-sync/`
