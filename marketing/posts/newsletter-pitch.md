# Newsletter & creator pitch kit

> **Status:** Draft. Send only after the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` published to npm (pending as of 2026-12-31); clean install verified.
> - [ ] Repo public, README quickstart + security model + limitations sections live.
> - [ ] Landing page live, GIF (20–30s), 90–120s demo video, and press-kit folder (logo, 2–3 screenshots, 1280×640 social card) ready. See `assets.md`.
> - [ ] `RacFor4k` and `[bracketed placeholders]` replaced.
> - [ ] Decide your one-line "why now" angle per outlet (below).

---

## Who to pitch, and what is actually verified

| Target | What it is | Fit | Contact / how | Status |
| --- | --- | --- | --- | --- |
| **Console** (`console.dev`) | Free weekly devtools newsletter, 30k+ subscribers, every Thursday. Reviews 2–3 tools and lists "betas and previews" (pre-1.0). | Strong: developer tool, CLI + TUI, security angle. Pre-1.0 fits their **Betas and previews** section. | Email **hello@console.dev** with the details ("Submit a tool" on their selection-criteria page). | **Verified** 2026-12-31 (homepage + console.dev/submit). Their criteria: developer-first, self-service, actively maintained, good docs, security/privacy considered. No sponsored reviews. |
| **AI Coding Weekly** (`aicodingweekly.news`) | Daily email (<3 min read) rounding up what working engineers say about coding with AI; has an **Opencode** topic page (5 stories since Oct 2026). | Good if you have a public technical write-up (the DEV article) they can cite; it's a roundup of public discussion, not a press-release newsletter. | Contact via the site / X handle shown in their metadata (@adamc0dez). | **Coverage verified** (Opencode topic page, fetched 2026-12-31). **Contact channel assumed** — check the site footer before sending. |
| TLDR AI / TLDR DevOps (`tldr.tech`) | Large daily tech newsletters with "tools" / "misc" sections. | Possible short link mention, not a review. | Check current submission form on tldr.tech. | **Not verified** in this research — confirm fit and contact route. |
| Changelog News (`changelog.com`) | Developer news roundup + podcast. | Good for open-source infrastructure stories. | Check changelog.com/contact or their news submission form. | **Not verified** — confirm. |
| Node Weekly / JavaScript Weekly (Cooperpress) | Weekly newsletters for Node/JS devs. | Possible "briefs" mention (TypeScript plugin + CLI). | Cooperpress submission forms (check current URL). | **Not verified** — confirm. |
| Self-Hosted podcast / newsletter | Self-hosting audience. | Moderate: GitHub is the backend, so be upfront about the self-hosted caveat (see `reddit-selfhosted.md`). | Check selfhosted.show contact. | **Not verified** — confirm fit; don't oversell "self-hosted". |
| YouTube creators covering OpenCode | Tutorials like "OpenCode setup", "OpenCode + MCP", "OpenCode skills", "OpenCode vs Claude Code". | High intent: their viewers are exactly the audience. | Find recent OpenCode videos, use the channel's business email / X DM. | **Method verified — names not verified here.** Find them yourself (see below); do not use stale contact lists. |

### Find current OpenCode creators/newsletters yourself (15 minutes)

- YouTube search (filter: This month): `opencode setup`, `opencode mcp`, `opencode skills`, `opencode agents`, `opencode vs claude code`, `opencode tutorial`.
- X search: `opencode mcp`, `opencode skills`, `opencode workflow` — look for people posting their setup; they are practitioners first, promoters second.
- Newsletter search: `"OpenCode" newsletter`, `"OpenCode" site:substack.com`.
- Only pitch people who have published about OpenCode or AI coding tools in the last ~90 days. A generic "AI newsletter" is a weak fit; an OpenCode tutorial channel is a strong one.

---

## Email pitch (primary) — ~150 words

**Subject lines (pick one, keep it literal):**
- `opencode-sync: sync OpenCode setup across machines via GitHub PRs, secrets encrypted`
- `Tool for OpenCode users: config/MCP sync with an encrypted vault (open source)`

**Body:**

```
Hi [Name],

I'm the author of opencode-sync, an open-source (MIT) plugin for OpenCode V2, the terminal coding agent. It syncs a developer's global OpenCode setup — config, skills, agents, commands, AGENTS.md and MCP servers — across machines through a GitHub repo they own. Every device opens a pull request; inline API keys become {file:...} references backed by an encrypted vault (XChaCha20-Poly1305, vault key wrapped via Argon2id, 120-bit recovery code); a fail-closed scanner blocks pushes that look like secrets. No backend, no account, no telemetry. Needs OpenCode V2 and Node.js 20+ for the CLI.

Why it might suit [outlet]'s readers: [pick one: "the security angle — secrets never land in git, and MCP servers/plugins need explicit consent on a new device" / "the workflow angle — config changes are reviewed as PRs per device" / "it's a good fit for your betas section: pre-1.0, open source, already installable"].

Repo (README, security model, limitations): https://github.com/RacFor4k/opencode-sync
Landing page: https://RacFor4k.github.io/opencode-sync/
30-second demo GIF: [link]
90-second demo video: [link]

Happy to answer technical questions or send any assets you need.

Thanks for your time,
[Name]
[GitHub handle / X handle]
```

---

## Console-specific note (`hello@console.dev`)

Console reviews tools against published criteria and separates reviews from sponsorship. Make their job easy: in the first email, answer their criteria in one line each — developer-first (yes: OpenCode V2 users), self-service (yes: `opencode plugin add @racfor/opencode-sync`, no signup), actively maintained (link to commits/releases), docs (README + SECURITY.md + landing page), CLI/API (CLI + TUI + config), security/privacy (client-side encryption, no backend/telemetry, a threat-model section). Mention it is **pre-1.0 (0.1.0)**, which fits their "betas and previews" section, and say plainly what it does not do. Their page says: "Email hello@console.dev with the details and we'll happily take a look."

## AI Coding Weekly note

They summarize public stories from engineers, so pitch the **DEV article** rather than the product page: "I wrote up the architecture of an open-source OpenCode sync plugin — GitHub repo as storage, PR per device, encrypted vault, device-local overlay — with an honest limitations section: [link]. If it's useful for a story, happy to add details." Keep it to three sentences.

---

## DM / email to YouTubers and creators — ~90 words

**Subject / first line:** `OpenCode sync plugin — idea for a short segment (open source, MIT)`

```
Hi [Name] — your [specific video title, month] on [specific thing they covered] is why I'm writing.

I built opencode-sync, an MIT-licensed OpenCode plugin that syncs config, skills, agents and MCP servers across machines via your own GitHub repo, with secrets in an encrypted vault and a PR per device. It's installable today: opencode plugin add @racfor/opencode-sync

If it's useful for a video, I can send a 90-second demo clip, clean b-roll, or set up a 15-minute call. No strings and no expectations — and if it's not a fit for your channel, no problem at all.

[Name] · https://github.com/RacFor4k/opencode-sync
```

**Do not:** offer payment for a review, ask for a "positive" take, demand a publish date, send mass BCC emails, attach large files, or follow up more than once.

---

## Follow-up (send once, 5–7 business days later, same thread)

```
Hi [Name] — just floating this once in case it got buried. opencode-sync is live and installable (opencode plugin add @racfor/opencode-sync), and I've added [one concrete update, e.g. "the architecture write-up" / "a demo video"] since my last note: [link].

If it's not a fit for [outlet], no worries — I'll stop here.

[Name]
```

---

## Press-kit contents to have ready before pitching

- Repo URL + landing page URL.
- One-sentence description (the GitHub short description) and the 59-char tagline.
- Logo (SVG + PNG, light and dark), 1280×640 social card, 1270×760 gallery shots.
- 20–30s GIF and a 90–120s captioned demo video (no voice needed).
- A "facts sheet": what it does, what it doesn't, crypto primitives (XChaCha20-Poly1305; Argon2id 64 MiB, t=3, p=1; 120-bit recovery code; `secrets.enc`), requirements (OpenCode V2, Node.js 20+ for the CLI, git, GitHub.com), license (MIT), current version (0.1.0), npm status (pending until published). **No user counts, no star counts, no invented benchmarks.**

---

## Etiquette

- One personalized email per outlet. No mass mail, no fake "exclusive", no manufactured urgency.
- Never claim an outlet "featured" you unless they actually did. Don't say "as seen in" for a newsletter that only linked to you once without permission.
- If someone covers it, thank them with a link to the piece (not with a request for more coverage).
- If nobody replies after the single follow-up, move on. A relaunch with a real update (e.g., v0.2) is a legitimate new reason to reach out months later.
