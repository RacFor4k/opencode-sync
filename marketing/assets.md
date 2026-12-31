# Visual assets — shot list, captions and social-card copy

> Everything here is a brief for the maintainer to record/export. No asset in this file was produced by the marketing agent, and no screenshot should show a feature that isn't in the build.
>
> **Aligned with README/SECURITY.md on 2026-12-31:** real commands are `/sync`, `/sync-setup`, `/sync-status`; CLI is `opencode-sync setup|attach|status|sync|merge|unlock|…`; repo files are `global/opencode.json`, `global/cli.json`, `global/AGENTS.md`, `global/skills/`, `global/agents/`, `global/commands/`, `secrets.enc`; secrets materialize at `~/.config/opencode/secrets/<slug>`; requirements: OpenCode V2, Node.js 20+ for the CLI, git, GitHub.com.
>
> **Golden rules**
> - **Never show real secrets.** Use obvious dummies (`demo-not-a-real-key`). Never record your real vault, real recovery code or real API keys.
> - **No personal data on screen:** no real email addresses, no unrelated private repos, no full home path with your username (use a clean demo user or blur it).
> - **Record what actually ships.** If a dialog label differs from the caption below, change the caption.
> - Use one consistent demo story across all assets: **work laptop (Windows + WSL) creates the repo → adds an MCP server → desktop (Linux) joins**.
> - **PR diffs never contain plaintext secrets.** Sanitization happens before anything is staged, so record the real diff (sanitized `{file:...}` references plus the updated `secrets.enc`) and never stage a real or dummy key just to make a prettier "removed key" line.

---

## 1. Asset inventory

| # | File (suggested) | Type / size | Where it's used | Priority |
| --- | --- | --- | --- | --- |
| 1 | `hero-loop.gif` (+ `.mp4`) | GIF, 1280×720, 20–25 s, ≤8 MB | README top, landing page, X post 1, Reddit | **P0** |
| 2 | `tui-sync.png` | PNG, 1600×1000 | README, landing page "How it works", PH gallery | **P0** |
| 3 | `pr-diff.png` | PNG, 1600×1000 | README, X post 3, PH gallery, dev.to, Habr | **P0** |
| 4 | `new-device-consent.png` | PNG, 1600×1000 | README, PH gallery, X post 5, Habr | **P0** |
| 5 | `device-overlay.png` | PNG, 1600×900 (two panes) | README, landing page, PH gallery | **P1** |
| 6 | `scanner-blocked.png` | PNG, 1280×720 | README, dev.to, Habr, X follow-up | **P1** |
| 7 | `cli-status.png` | PNG, 1280×720 | README (CLI section), PH gallery | **P1** |
| 8 | `architecture.svg` (+ `.png`) | SVG + 1600×900 PNG | README, landing page, newsletter pitches | **P1** |
| 9 | `demo-120s.mp4` | MP4, 1920×1080, 90–120 s, captions burned in | README, landing page, newsletter/creator pitches | **P2** |
| 10 | Social cards (set) | PNG, sizes below | GitHub, X, PH, Habr, dev.to, LinkedIn, OG | **P0** |

---

## 2. Shot-by-shot storyboard

### Shot 1 — `hero-loop.gif` (20–25 s loop)

**Purpose:** show the whole idea in one loop: change on one machine → PR → merge → other machine pulls.
**Setup:** two terminals side by side (left: `work-laptop`; right: `desktop`), OpenCode open in a small repo with no real code secrets, dummy repo `opencode-config` (private).

| Time | Screen / action | On-screen caption (burned in) |
| --- | --- | --- |
| 0.0–2.0 s | Left terminal. Type `opencode` — TUI opens. | `work-laptop` |
| 2.0–5.0 s | Type `/sync`. The sync panel appears (footer indicator visible). | "Run `/sync`" |
| 5.0–8.0 s | Add or enable a `browser` MCP server with a dummy `EXA_API_KEY` value. | "Add an MCP server with an inline key" |
| 8.0–12.0 s | `/sync` again → plan shows the change; confirmation dialog; PR link appears. Cut to browser: the PR diff in `global/opencode.json`, where the key is only a `{file:...}` reference, and the updated `secrets.enc`. | "Inline key → `{file:...}` reference + encrypted `secrets.enc`" |
| 12.0–15.0 s | Click **Merge pull request** (or show it already merged). | "Review. Merge." |
| 15.0–20.0 s | Right terminal (`desktop`, Linux): `/sync` → plan shows the update; MCP confirmation dialog appears; press confirm; footer status updates. | "Other devices pull — and ask before enabling MCP servers" |
| 20.0–23.0 s | Hold on the footer status / success state, then loop. | "No backend. No account. No telemetry." |

**GIF caption (for README/site):** "A new MCP server on the laptop becomes a pull request; the desktop pulls it after review."
**Alt text:** "Two-pane screen recording of OpenCode: /sync on a laptop opens a pull request that replaces an inline API key with a {file:...} reference; after merge, the desktop pulls the change and asks for confirmation before enabling the MCP server."

---

### Shot 2 — `tui-sync.png`

**Screen:** OpenCode TUI with the `/sync` panel open (or `/sync-status` if it shows the richest single frame).
**Must show:** repo name (`opencode-config`), device branch (`sync/<hostname>-<id>`), what's changed / pending, and the footer `SYNC` indicator. If a first-run screen is more photogenic, capture the first-run flow at the "create a new repository / name / visibility (`Private` recommended)" step, or the passphrase + recovery-code screen (never with a real passphrase or recovery code visible).
**Caption:** "One command inside OpenCode. Pick a repo (private by default), review the plan, open the PR."
**Alt text:** "OpenCode TUI showing the /sync panel with repository opencode-config, a device branch, a pending change list, and the SYNC footer indicator."

---

### Shot 3 — `pr-diff.png`

**Screen:** the GitHub PR page in a browser, dark or light theme, zoomed so the diff is readable at 1600 px wide.
**Must show:**
- PR title / branches (e.g. `sync/work-laptop → main`), "Files changed" tab;
- the diff in `global/opencode.json` where the API key appears **only** as a `{file:~/.config/opencode/secrets/<slug>}` reference;
- `secrets.enc` in the changed files, unreadable ciphertext (not the plaintext value);
- ideally the PR description showing the plan/summary the plugin generates (names only, no secret values).

**Caption:** "Every change lands as a pull request from `sync/<device>` to `main`. In the repo, keys exist only as `{file:...}` references and ciphertext lives in `secrets.enc`."
**Alt text:** "GitHub pull request diff from sync/work-laptop to main: global/opencode.json adds a {file:...} reference and secrets.enc shows as modified."
**Note:** sanitization happens before staging, so the real PR diff never contains the old plaintext key. Do not fake a "removed key" line just for the screenshot — capture the real diff and adjust the caption.

---

### Shot 4 — `new-device-consent.png`

**Screen:** new device (Linux desktop) running `/sync` against the existing repo.
**Must show (in one frame if possible, otherwise a 2-panel composite):**
- the plan summary ("what will be applied on this device");
- a confirmation dialog listing an MCP server (and/or a plugin) with an explicit confirm/cancel — caption it as the "runs code, so it asks" moment;
- the passphrase prompt (no characters visible; never show a real passphrase);
- the success state after secrets are materialized locally.

**Caption:** "A new device reviews the plan, explicitly confirms MCP servers and plugins, and unlocks the vault with the passphrase once."
**Alt text:** "Composite of two OpenCode dialogs on a new Linux device: a plan review with an MCP server confirmation, and a passphrase prompt for unlocking the encrypted vault."

---

### Shot 5 — `device-overlay.png`

**Screen:** side-by-side terminals sharing the same repo.
**Left:** Windows (native or WSL) `/sync` status showing a Windows-only MCP server **enabled**.
**Right:** Linux `/sync` status showing the same server **disabled / skipped (not supported on this OS)** — and no broken command waiting to run.
**Caption:** "Per-device state stays local. A Windows-only MCP server is disabled on Linux instead of syncing as a broken command."
**Alt text:** "Side-by-side OpenCode status: on Windows a Windows-only MCP server is enabled; on Linux the same server is shown as disabled instead of failing."
**Note:** only capture this if the build actually presents it this way (e.g. in the plan or status view). If the UI shows a generic "skipped on this device" line, caption that instead.

---

### Shot 6 — `scanner-blocked.png`

**Screen:** a terminal where a file containing a dummy key (e.g. `sk-demo-...` pasted into a scratch file that would be synced, or into an `AGENTS.md` note) triggers `/sync`, and the fail-closed scanner dialog/error appears, saying the push is blocked and naming the file/pattern (not the secret value).
**Caption:** "Fail-closed scanner: if something looks like a secret, the push is blocked — not warned about."
**Alt text:** "OpenCode dialog reporting that a push was blocked by the secret scanner because a file appears to contain an API key."
**Caution:** use a key pattern the scanner actually detects; if the scanner output prints a matched value, blur it in the screenshot.

---

### Shot 7 — `cli-status.png`

**Screen:** plain terminal showing the `opencode-sync` CLI from the README — e.g. `opencode-sync status` and `opencode-sync sync` (or `opencode-sync attach` during the new-device flow) — to show parity with the TUI.
**Caption:** "The same engine from the terminal: `opencode-sync status`, `sync`, `attach`, `merge`, `unlock` — for scripts and machines without the TUI."
**Note:** use only command names and flags that exist in the shipped CLI (see the README "Commands → CLI" list).

---

### Shot 8 — `architecture.svg`

A clean diagram (paper background, ink lines, one rust accent — see `site/` palette), landscape 1600×900:

```
[ Device A ] --push--> sync/<device-a> --PR--> [ main ] <--PR-- sync/<device-b> <--push-- [ Device B ]
      |                                             |
      +-- sanitize: inline keys -> {file:...}       +-- repo: global/opencode.json, cli.json, AGENTS.md,
      +-- vault key wrapped via Argon2id              skills/, agents/, commands/, secrets.enc
          + 120-bit recovery code (client-side)       (ciphertext only; GitHub.com)
```

Include three labels on the side: "No backend", "No telemetry", "No account". Do not draw a server in the middle — that's the point.

---

## 3. Demo video — `demo-120s.mp4` (90–120 s)

**Format:** 1920×1080 screen recording, burned-in captions, no voice-over required (add a calm instrumental bed or none; avoid loud intros). Keep each scene 8–15 s. Export 1080p H.264 MP4, under ~60 MB, plus a 720p version for embedding.

| Time | Scene | On-screen caption | Visual notes |
| --- | --- | --- | --- |
| 0:00–0:08 | Cold open | "New laptop. Same scavenger hunt: keys, MCP servers, skills, AGENTS.md." | Quick cuts of a terminal and a blank config, a dummy key pasted, a "git status" showing an untracked config with a key — then a hard cut. |
| 0:08–0:18 | What it is | "opencode-sync — sync your OpenCode setup through your own GitHub repo." | Landing page or title card + GitHub repo page. |
| 0:18–0:32 | First run | "1. Install. 2. /sync. 3. Pick account, repo name, visibility." | Type `opencode plugin add @racfor/opencode-sync` (once npm is live), then `/sync` on the laptop; show the private-default choice and the passphrase + one-time recovery code step (never real values). |
| 0:32–0:48 | Sanitize + first PR | "Inline keys become {file:...} references. Values go to secrets.enc. First PR opens." | Show the plan, then the PR diff (Shot 3). |
| 0:48–1:02 | Review like code | "Every device has its own branch. Review the diff, merge." | Scroll the PR; click merge. |
| 1:02–1:22 | New device | "On the desktop: review the plan, confirm MCP servers, enter the passphrase once." | Desktop `/sync`; confirmation dialog; passphrase dots; success. |
| 1:22–1:34 | Device overlay + scanner | "Device-specific state stays local. And if something looks like a secret, the push is blocked." | Quick cuts: Shot 5 and Shot 6. |
| 1:34–1:46 | Honest limits | "Not synced: sessions, history, DB, logs, OAuth logins. Lose passphrase + recovery code = secrets are gone." | Plain text card, calm music. |
| 1:46–1:55 | CTA | "Open source (MIT). github.com/RacFor4k/opencode-sync" | Repo page; end card with logo and URL. |

**Video description (for YouTube/X/README):**

```
opencode-sync in under 2 minutes: an OpenCode V2 plugin that syncs your global config, skills, agents, commands, AGENTS.md and MCP servers across machines through your own GitHub repo — one branch and pull request per device, an encrypted vault (secrets.enc) for API keys, a fail-closed secret scanner, and explicit confirmation before enabling MCP servers or plugins on a new device. No backend, no account, no telemetry. Needs OpenCode V2 and Node.js 20+ for the CLI.
Repo: https://github.com/RacFor4k/opencode-sync
```

---

## 4. Social-card copy (copy-paste)

All cards use the landing-page visual language: warm paper `#F3EEE2`, ink `#16140F`, rust accent `#B8431F`, terminal panel `#15140F`. No purple gradients, no stock photos, no emoji.

### GitHub social preview — 1280×640

- Eyebrow: `OPENCODE V2 PLUGIN · MIT`
- Headline: `One OpenCode setup. Every machine.`
- Subline: `Config, skills, agents and MCP servers synced through your own GitHub repo. Secrets encrypted. Every change a pull request.`
- Footer: `github.com/RacFor4k/opencode-sync`
- Export this same 1280×640 card (or a 1200×630 crop) as **`marketing/site/social-card.png`** — `marketing/site/index.html` references `social-card.png` for its Open Graph/Twitter image and the Pages workflow uploads that folder. Also upload it as the GitHub social preview.

### Landing page OG/Twitter image — 1200×630

- Headline: `Your OpenCode setup, synced like code.`
- Subline: `Private GitHub repo · one PR per device · encrypted vault for API keys`
- Footer: `opencode-sync`

### X / Twitter launch card — 1600×900 (and 1200×675 crop)

- Top line: `Show HN / launch day` (omit; not needed)
- Headline: `Sync your OpenCode setup across machines — without leaking keys.`
- Three mono chips: `PR per device` · `XChaCha20-Poly1305 vault` · `No backend`
- Footer: `github.com/RacFor4k/opencode-sync`

### Product Hunt

- **Thumbnail 240×240:** ink `#16140F` square, rust branch glyph (a line from a small square to a filled circle), no text smaller than 40 px; or the wordmark `os` in mono over paper.
- **Gallery 1270×760 (slide 1, hero):** paper background; eyebrow `OPENCODE PLUGIN · MIT`; headline `Sync your OpenCode setup across machines.`; subline `Private GitHub repo. One PR per device. Encrypted vault for API keys.`; small terminal strip showing `opencode plugin add @racfor/opencode-sync`.
- **Gallery slides 2–6:** captions from Shots 2–6 above, each on a 1270×760 frame with the screenshot centered and the caption in a 2-line footer.

### Habr cover — 1200×630

- Kicker: `OpenCode · синхронизация · безопасность`
- Headline: `Один OpenCode — несколько машин: PR на устройство и шифрованное хранилище секретов`
- Footer: `github.com/RacFor4k/opencode-sync`
- No emoji, no "революция", no stock laptop photo.

### dev.to cover — 1000×420

- Headline: `Sync OpenCode across machines without leaking API keys`
- Subline: `PR per device · encrypted vault · device-local overlay`
- Footer: `opencode-sync`

### LinkedIn image — 1200×627

- Headline: `Every new laptop used to mean a scavenger hunt.`
- Subline: `opencode-sync — OpenCode config, skills and MCP servers, synced through your own GitHub repo.`
- Footer: `github.com/RacFor4k/opencode-sync`

---

## 5. Recording checklist

- [ ] Fresh dummy GitHub account or a clean demo repo (e.g. `opencode-config-demo`) — never the author's real config repo.
- [ ] Dummy secrets only; check the finished recording frame by frame for accidental keys, tokens, email addresses, or personal paths.
- [ ] Terminal font ≥ 16 px at 1080p; high-contrast theme; hide OS notifications; close unrelated tabs.
- [ ] Record at 1080p or 1440p and downscale; keep 16:9 or 16:10.
- [ ] Export GIFs at 12–15 fps, ≤25 s, ≤8 MB (use two passes/palette optimization); also upload MP4 for crispness.
- [ ] Every image has descriptive alt text (use the ones above; adjust to what's on screen).
- [ ] Social cards exported at exact sizes; test the GitHub preview by pasting the repo URL into a draft issue/social post before launch.
- [ ] Tools that work: OBS Studio or ShareX (Windows), ScreenToGif (GIF loops), ffmpeg (palette/optimization/MP4), Excalidraw/Figma/plain HTML+CSS for diagrams and cards.

### Don'ts

- No fake terminals, invented output, simulated errors or mocked PRs presented as screenshots.
- No real keys even briefly; no "blurred" key that is still readable in a paused frame.
- No star counts, user counts, testimonials, logos of companies that didn't consent, or benchmarks.
- No captions promising sessions sync, OAuth sync, team features or a hosted service.
