# Product Hunt launch kit

> **Status:** Draft. Do not schedule until the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` published to npm (pending as of 2026-12-31); `opencode plugin add @racfor/opencode-sync` verified on a clean machine.
> - [ ] `RacFor4k` replaced; landing page live (GitHub Pages) and repo public.
> - [ ] Logo, gallery images (1270×760), and a square thumbnail ready (see `assets.md`).
> - [ ] Product Hunt account is a **personal** account with a verified email; you are listed as a maker.
> - [ ] You can be online for most of launch day (the PH day runs 12:01 AM–11:59 PM Pacific).

---

## Verified Product Hunt rules (help.producthunt.com, fetched 2026-12-31)

- Launching is free. **Never pay for or ask for upvotes.**
- You do **not** need a hunter — "you can, and should, hunt your own product."
- Launches and comments must come from **personal accounts**, not company accounts.
- Required to submit: verified email, product URL, name, tagline, description, **at least one launch tag**, **logo**, **at least one gallery image**, and your role (maker).
- **Go-live time:** 12:01 AM Pacific Time on the scheduled date; the launch runs 24 hours until midnight PT. You can schedule **from tomorrow up to 30 days ahead**.
- **Best day:** Product Hunt's own answer is "the day you're most prepared for and can be fully present. There's no day that guarantees a top spot." (Community folklore says Tue–Thu; treat it as folklore.)
- **Featuring is editorial**, not guaranteed.
- **Promotion:** "Share your link wherever your audience is, and ask people to try it and leave feedback. Never ask for upvotes."
- **Relaunch:** allowed with a major update; if your last launch was less than two months ago you need to request a relaunch.
- Asking for upvotes, using multiple accounts, or posting from a company account can get the account flagged as spam.

---

## Listing fields

**Name:** `opencode-sync`

**Tagline (59 / 60 chars):**

```
Sync your OpenCode setup across machines, secrets encrypted
```

Alternate tagline (55 chars):

```
Sync OpenCode config, skills and MCP servers via GitHub
```

**Short description (179 chars — fits the ~260-char field):**

```
An open-source OpenCode plugin that syncs config, skills, agents and MCP servers across machines through your own GitHub repo — with PR review and an encrypted vault for API keys.
```

**Topics / launch tags:** Developer Tools, Open Source, Artificial Intelligence, Privacy. Add GitHub or Command Line if Product Hunt offers them. (At least one is required.)

**Links:**
- Product URL / website: `https://RacFor4k.github.io/opencode-sync/` (GitHub Pages landing page)
- GitHub: `https://github.com/RacFor4k/opencode-sync`

**Pricing:** Free · Open source (MIT)

**Gallery (order matters; captions below):**
1. Hero: "Your OpenCode setup, synced like code." — landing-page hero or a clean terminal title card.
2. `/sync` inside OpenCode: "Run `/sync`: pick your repo, review the plan, open the first PR."
3. GitHub PR diff: "Every device opens a PR. Inline keys become `{file:...}` references; the vault stays encrypted."
4. New device consent: "New device? Review the plan, confirm MCP servers and plugins, enter the passphrase once."
5. Device-local overlay: "Windows-only MCP server on Linux: disabled, not copied as a broken command."
6. Secret scanner: "Fail-closed scanner: if something looks like a secret, the push is blocked."
(Export at 1270×760; no real keys or personal paths on screen — use obvious dummy values.)

**Logo / thumbnail:** square 240×240 (PH crops thumbnails); rust-orange git-branch glyph on ink-black, or the paper-and-ink "ref" wordmark from the landing page.

---

## Maker's first comment (post as soon as the launch is live, then stay around)

```
Hi Product Hunt — maker here.

I use OpenCode on more than one machine, and every new laptop started with the same scavenger hunt: which MCP servers do I actually use, where did I put that API key, did I copy AGENTS.md from the desktop or the other way around? Copying ~/.config/opencode into a git repo worked right up until I almost committed a live key.

opencode-sync is my fix for that. It's a free, open-source (MIT) OpenCode plugin with a CLI on the same engine:

• On first run it creates a GitHub repo in your account (private by default) and syncs your global OpenCode setup: opencode.json(c), cli.json, AGENTS.md, skills/, agents/, commands/ and MCP server definitions.
• Every device gets its own branch (sync/<device>) and opens a PR to main. You review the diff and merge it, like code.
• Inline API keys are replaced with OpenCode's native {file:...} references. Real values go into an encrypted vault in the same repo (XChaCha20-Poly1305; vault key wrapped with an Argon2id-derived key from your passphrase; a one-time recovery code as a second wrapping). Unlock once on a new device and the secrets are written locally.
• A fail-closed scanner blocks any push that looks like it contains a secret (vault values, token patterns, unsanitized sensitive config fields).
• On a new device, new or changed MCP servers and plugins are only enabled after you confirm — both run code.
• Device-specific state stays local: a Windows-only MCP server is auto-disabled on Linux with an explanation instead of syncing as a broken command.
• No backend, no account, no telemetry. GitHub.com is the storage, history and review UI.

What it doesn't do (on purpose): chat sessions, history, the SQLite DB, logs or snapshots; provider/MCP OAuth logins (just sign in again on the new device); project-level configs. Configs are normalized to canonical JSON, so opencode.jsonc comments don't survive sync. After unlock the vault key is cached in a local file (mode 0600) — OS keychain storage isn't implemented yet. And if you lose both the passphrase and the recovery code, the vault's secrets can't be recovered — your config and skills are still safe in git. It's built for one person with their own repo, not teams, and only GitHub.com is supported for now.

Needs OpenCode V2 and Node.js 20+ for the CLI. Install: opencode plugin add @racfor/opencode-sync
Repo + security model + limitations: https://github.com/RacFor4k/opencode-sync

I'd love feedback on three things: the PR-per-device flow, the vault design, and whether the "what syncs / what doesn't" line is drawn in the right place for how you actually use OpenCode. Happy to answer anything here today.
```

---

## Launch-day plan

**Before launch day (T−7 to T−1):**
- Schedule the launch in Product Hunt (allowed 1–30 days ahead). Pick the date only after npm publish + clean-install test.
- Upload logo, gallery (1270×760), thumbnail, topics, description, links.
- Don't schedule on the same day as Show HN or a Reddit push. Give PH its own day.
- Prepare a short "launch day" post for X and LinkedIn that links to the PH page and asks people to **try it and leave feedback** — not to upvote. Do **not** send mass DMs or post in communities that ban PH links (many subreddits auto-remove them; r/roastmystartup removes posts with PH links per a third-party note).

**Launch day (12:01 AM PT onwards):**
- Post the maker comment right away.
- Be present at 12:00–02:00 AM PT (EU morning), 06:00–10:00 AM PT (US morning, EU afternoon) and the final 2–3 hours.
- Reply to every comment with substance; thank people for critical feedback and ask what they'd change.
- Share the PH link once on X/LinkedIn with "we're live on Product Hunt today — would love your feedback" (never "please upvote").
- Do not ask friends, family, or chat groups to upvote; PH's ranking weighs authenticity, and vote rings get flagged.

**After launch day:**
- Follow up with everyone who left a question; note feature requests in the repo.
- Update the README FAQ with the best questions.
- Log results in `metrics.md` (upvotes, comments, referrer visits to the repo, stars, npm downloads over the next 48h).

---

## Do / Don't

| Do | Don't |
| --- | --- |
| Disclose you're the maker | Post from a company account |
| Ask for feedback and testers | Ask for upvotes, anywhere, ever |
| Use real product screenshots | Use mockups that show features that don't exist |
| Say what doesn't sync and the unrecoverable-vault limit | Call it "zero-knowledge", "unhackable", "battle-tested" |
| Answer critical comments with specifics | Argue or ask friends to defend you in the comments |
| Pick a date you can fully work | Launch the same day as HN or before npm is live |
