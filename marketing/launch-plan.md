# opencode-sync — launch & distribution plan

> Prepared 2026-12-31. Everything here is a draft: no posting, publishing, emailing or DMing was done by the marketing agent.
> Source of truth for product claims: `docs/PRODUCT.md`, plus the repo's own `README.md` / `SECURITY.md`, which appeared during this work and were read (read-only) on 2026-12-31. Where the README is more specific than the brief (OpenCode V2 only, `secrets.enc`, CLI commands, JSONC-comment limitation, vault-key caching), all marketing assets were aligned to the README. Research method: direct page fetches + GitHub/npm APIs where possible; Reddit itself blocks automated access, so Reddit rule details come from third-party compilations and are marked **re-verify**.

---

## 0. Read me first: placeholders and gates

**Placeholders used in every asset**

| Placeholder | Replace with |
| --- | --- |
| `RacFor4k` | The GitHub account hosting `opencode-sync` |
| `https://github.com/RacFor4k/opencode-sync` | Real repo URL |
| `https://RacFor4k.github.io/opencode-sync/` | Real GitHub Pages URL |
| `opencode plugin add @racfor/opencode-sync` | Works only after npm publish. Until then, every asset's "pre-publish gate" stays red |

**npm status:** `opencode-sync` is **not published yet** (npm registry returned 404 on 2026-12-31). The README documents a pre-publish fallback: run `npm install && npm run build` in a checkout and add its absolute path to `plugins` in `~/.config/opencode/opencode.json` (or copy the directory to `~/.config/opencode/plugins/opencode-sync`), then reload OpenCode — `opencode plugin add` accepts only npm/Git specifiers. That is good for early testers and a private beta, **not** good enough for Show HN / Product Hunt / launch posts. Every post file has a pre-publish gate at the top. Do not publish any post that still assumes a live npm install.

**Repo state observed 2026-12-31 (read-only, latest revision):** `README.md` (status line "pre-1.0 (0.1.0) … npm publishing is pending"; requirements: OpenCode V2, Node.js 20+ for the CLI, git, GitHub account; TUI `/sync`, `/sync-setup`, `/sync-status` + footer indicator; CLI `opencode-sync setup|attach|status|sync|merge|unlock|mcp|change-passphrase|find`; repo layout `global/…`, `secrets.enc`; limitations incl. JSONC comments dropped, vault key cached locally, GitHub.com only, Desktop GUI not included), `SECURITY.md`, `LICENSE` (MIT), `CONTRIBUTING.md`, `CHANGELOG.md` (0.1.0 unreleased), `docs/ARCHITECTURE.md`, `.github/ISSUE_TEMPLATE/{bug_report,feature_request,install_problem}.yml`, `.github/pull_request_template.md`, `.github/workflows/ci.yml` and `pages.yml` (deploys `marketing/site`), `package.json` (101-char description, 18 discovery keywords). Still missing: GitHub Discussions, private vulnerability reporting on, optional `.github/ISSUE_TEMPLATE/config.yml`, repo description/topics/website/social preview, exported `social-card.png` in `marketing/site/`, GitHub release, npm publish.

**Hard gates before the first public post**

1. npm publish done (or an officially documented, one-command install path exists and every asset is updated to match). For Show HN and Product Hunt specifically: npm publish must be live.
2. `opencode plugin add @racfor/opencode-sync` verified on a **clean machine**, ideally two OSes (e.g. Windows + WSL and Linux or macOS).
3. Repo public; README has one-liner, install, quickstart, "what syncs / what doesn't", security model, limitations, compatibility (**OpenCode V2 only** per README — `awesome-opencode` requires this statement). `LICENSE` (MIT) and `SECURITY.md` are present.
4. GitHub listing done from `github-listing.md`: description, website, topics, social preview, Discussions on, 3 pinned issues, optional `ISSUE_TEMPLATE/config.yml`.
5. Landing page deployed from `site/` to GitHub Pages (`.github/workflows/pages.yml` already uploads `marketing/site`; enable Pages with "GitHub Actions" as the source and add `social-card.png` to `marketing/site/`).
6. P0 media recorded from `assets.md` (GIF, `/sync` shot, PR diff shot, new-device consent shot, social cards).
7. Links/UTM scheme understood (`metrics.md`).
8. You can be online to answer comments on the day of each post.

**Content map**

| File | What it is |
| --- | --- |
| `github-listing.md` | Description, About, topics, social preview copy, pinned issues, templates, release notes, directory submissions |
| `posts/show-hn.md` | Show HN title, text, first-comment material, rules |
| `posts/reddit-opencode.md` | r/opencode post + r/opencodecli variant + reply bank |
| `posts/reddit-selfhosted.md` | r/selfhosted megathread comment + conditional standalone post |
| `posts/reddit-other-subreddits.md` | r/LocalLLaMA, r/coolgithubprojects, r/opensource, r/commandline, r/devops, r/SideProject |
| `posts/x-thread.md` | 12-post thread (all ≤280 chars) + optional single post + alt text |
| `posts/devto-article.md` | Technical article with front matter, architecture, threat model, limits |
| `posts/habr-ru.md` | Russian engineering story for Habr + platform-rule notes |
| `posts/product-hunt.md` | Tagline, description, topics, gallery plan, maker comment, launch-day plan |
| `posts/linkedin.md` | Main post + short variant + first comment |
| `posts/newsletter-pitch.md` | Target list (verified vs not) + email/DM/follow-up templates |
| `assets.md` | Shot list, captions, alt text, demo-video script, social-card copy |
| `metrics.md` | What to measure, UTM scheme, per-channel indicators, weekly review |
| `site/` | Dependency-free static landing page (`index.html`, `styles.css`) |

---

## 1. Positioning in one page

**One-liner (from the brief):** Sync your OpenCode setup — config, skills, agents, commands, `AGENTS.md`, MCP servers — across all your machines through a private GitHub repository, without leaking secrets.

**Who it's for:** developers who use OpenCode on 2+ machines (desktop + laptop, Windows + WSL/macOS/Linux, work + home), people who already version dotfiles, privacy-conscious users, OpenCode power users who collect skills/agents/commands/MCP servers.

**The three messages to repeat (and nothing else):**
1. **Your setup, reviewed like code.** A repo in your own GitHub account; one branch (`sync/<device>`) and one PR to `main` per device; you merge, other machines pull.
2. **Secrets never land in git.** Inline keys become OpenCode `{file:...}` references; real values sit in an end-to-end encrypted vault in the same repo (XChaCha20-Poly1305; vault key wrapped via Argon2id-derived key from your passphrase; one-time recovery code as second wrapping); a fail-closed scanner blocks pushes that look like secrets.
3. **Nothing runs without a yes.** New devices confirm MCP servers/plugins before enabling them; device-specific state (e.g. a Windows-only MCP server on Linux) stays local. No backend, no account, no telemetry.

**Always say what it doesn't do (it builds trust and pre-empts the top comments):** no sessions/history/SQLite/logs/snapshots; no OAuth logins (sign in again via `/connect`, `/mcps`); no project-level configs; single user + own repo, not team/enterprise; lose passphrase + recovery code → secrets unrecoverable (config and skills remain in git); public repo is opt-in with a warning.

**Never claim:** users, stars, benchmarks, "battle-tested", availability dates, "zero-knowledge", "unhackable", "npm published" before it is true, or that it syncs sessions.

### Competitive landscape (internal only — never post this table)

Verified via GitHub API on 2026-12-31. Use this to answer "how is this different?" honestly; do not disparage other projects, and do not cite their star counts in public posts.

| Project | Stars | What it is (from its own description/README) | How opencode-sync differs (per PRODUCT.md) |
| --- | --- | --- | --- |
| `iHildy/opencode-synced` | 173 | Plugin syncing global OpenCode config via Git; optional secrets sync when repo is private; optional session/prompt sync; listed in awesome-opencode | opencode-sync: client-side encrypted vault (secrets never plaintext in repo), PR-per-device review, fail-closed scanner, explicit MCP/plugin consent, device-local overlay; no session sync by design |
| `lazyalex616/opencode-github-sync` | 40 | CLI: push/pull/autosync config + sessions via a private GitHub repo; direct push model | opencode-sync: PR-gated flow, TUI + CLI, encrypted vault, scanner, consent flow |
| `runkids/skillshare` | 3,946 | Syncs skills/agents/MCP/plugins across multiple AI CLI tools, team sharing | opencode-sync is OpenCode-specific: config + secrets + PR review; skillshare is cross-tool skills sharing |
| `nicepkg/vsync` | 63 | Sync MCP servers, skills, agents, commands across Claude Code, Cursor, OpenCode, Codex | Multi-tool canonical config vs OpenCode-native plugin with encrypted secrets and PR review |
| `spxrogers/agentsync` | 45 | Sync AI coding-agent configs from one canonical source | Multi-tool, no encrypted vault/PR flow in the description |
| `allswebtech/hoprig` | 1,288 | Sets up and keeps Claude Code/OpenCode on computers/servers, syncs projects via GitHub, dashboard | Provisioning/dashboard tool, different job |

**Answer to "why not X?" (use in comments):** "There are a few tools in this space now, and some of them sync more than we do (sessions, multiple agents). opencode-sync is deliberately narrow: OpenCode global config through PRs you review, secrets in a client-side encrypted vault, and explicit consent before anything runs on a new device. If those aren't your pain points, another tool may fit better."

---

## 2. Channel matrix

Verification legend: **[V]** verified directly on 2026-12-31 · **[3P]** from a third-party compilation, re-verify before posting · **[A]** assumption/folklore, unverified.

| Channel | Role in the plan | Rules / self-promo status | Asset | Priority |
| --- | --- | --- | --- | --- |
| **Hacker News — Show HN** | Reach among engineers who like honest infra tools | **[V]** Show HN rules: must be tryable, personal, title starts with "Show HN", no upvote asking; don't post before it's ready | `posts/show-hn.md` | High, but **only after npm live + clean install** |
| **r/opencode** (~58k members) | Highest-intent audience; first real feedback | **[A]/[3P]** sub exists and is active; rules not fetchable — **modmail first**, check sidebar flair | `posts/reddit-opencode.md` | Highest |
| **r/opencodecli** | Smaller OpenCode sub; more tolerant of tool posts **[3P]** (unverified) | **[3P]** verify | variant in `posts/reddit-opencode.md` | Medium-high (after r/opencode) |
| **OpenCode Discord** (`discord.gg/opencode` **[V]**) | Real-time feedback, ecosystem regulars | **[A]** channel names/rules unknown until you join — read pins, use the designated plugin/showcase channel, never dump links in general | Short version of the r/opencode text; GIF | Medium-high (Day 1–2) |
| **X / Twitter** (`@opencode` is the official account **[V]**) | Build-in-public thread; evergreen link | Platform norms; no tag-begging | `posts/x-thread.md` | High (Day 0) |
| **DEV Community** | Technical article for search + newsletters citing it | **[A]** self-authored OSS write-ups tolerated if useful; use `canonical_url` when syndicating **[V]** via dev.to posts | `posts/devto-article.md` | High (Week 1) |
| **Product Hunt** | Broad launch moment, needs assets | **[V]** free; personal account; schedule 1–30 days ahead; live 12:01 AM PT for 24h; never ask for upvotes; needs ≥1 topic, logo, ≥1 gallery image | `posts/product-hunt.md` | High (Week 2) |
| **LinkedIn** | Professional network, former colleagues, DevOps/security crowd | Platform norms; link in first comment | `posts/linkedin.md` | Medium (PH day) |
| **Habr** (RU) | Large Russian dev audience already reading about OpenCode | **[V]** promo only in company blogs or once in hub «Я пиарюсь»; otherwise must be a knowledge/experience article | `posts/habr-ru.md` | Medium-high (Week 3) |
| **r/selfhosted** | Self-owned/no-vendor angle | **[3P]** young projects → New Project Megathread; Wednesdays for tools; be honest that GitHub is the storage | `posts/reddit-selfhosted.md` | Medium (megathread first) |
| **r/LocalLLaMA** | Privacy/local-first crowd | **[3P]** ~10% self-promo, disclose affiliation | `posts/reddit-other-subreddits.md` | Medium (Week 3–4) |
| **r/coolgithubprojects** | Project discovery | **[3P]** GitHub-hosted only; repost only after 6 months + new features | same file | Medium (Week 2) |
| **r/opensource** | Open-source community | **[3P]** Promotional flair; under-10% guideline; no drive-by | same file | Medium (Week 2) |
| **r/commandline / r/devops** | High-signal, low tolerance for promo | **[A]** treat as comment-first; standalone only if rules clearly allow | same file | Low |
| **r/SideProject** | Backlink / feedback only | **[3P]** no posted rules; title format `[Project name] - [Short description]` | same file | Low |
| **Console** (console.dev) | 30k+ devs newsletter review, "betas and previews" | **[V]** email `hello@console.dev`; editorial, no sponsored reviews | `posts/newsletter-pitch.md` | Medium-high (Week 2–3) |
| **AI Coding Weekly** | Daily AI-coding roundup; already covers OpenCode | **[V]** coverage; `[A]` contact via site / @adamc0dez | `posts/newsletter-pitch.md` | Medium (after DEV article) |
| **Other newsletters / YouTubers** | Amplification to high-intent audience | `[A]` — find and verify per outlet | `posts/newsletter-pitch.md` | Medium (Week 3) |
| **awesome-opencode** (11.5k★) | Evergreen discovery for OpenCode users | **[V]** YAML PR in `data/plugins/`; ≥25★ **and** repo ≥30 days old; commit within 90 days; must state supported OpenCode major version (ours: V2 only) | `github-listing.md` §9.1 | High when eligible (~Day 30+) |
| **OpenCode Market** | In-OpenCode marketplace used by OpenCode users | **[V]** discovery via npm keywords + GitHub topics + submission issue; scan + human review | `github-listing.md` §9.2 | High (submit once public/published) |
| **AlternativeTo** | Evergreen search traffic | `[A]` specifics unverified | `github-listing.md` §9.3 | Low-medium (Week 3–4) |
| **Other awesome lists** | Minor | **[V]** bradAGI/awesome-cli-coding-agents = ineligible (needs a CLI agent); others unverified | `github-listing.md` §9 | Low |

**Not recommended:** paid ads, Twitter/X giveaways, buying stars, generic startup promo subs. The product is niche and technical; reputation in OpenCode-specific spaces converts better than broad promo.

---

## 3. Channel-by-channel playbook

### 3.1 Hacker News — Show HN — **verified**
- **Verified rules (news.ycombinator.com/showhn.html, 2026-12-31):** Show HN is for something you made that people can try; title begins with "Show HN"; on-topic = things people can run; must be non-trivial and personal; you must be around to discuss; don't post before users can try it; don't ask friends to upvote or comment.
- **Implication:** Show HN is **gated on npm publish + clean install**. A "coming soon" Show HN violates the rules and wastes the post. The README's pre-publish fallback (build from a checkout, add its absolute path to `plugins` in `~/.config/opencode/opencode.json`) is fine for private testers but too much friction for HN — wait for `opencode plugin add @racfor/opencode-sync` to just work.
- **How:** URL = repo, text = body from `posts/show-hn.md`; title = `Show HN: opencode-sync – Sync OpenCode config and MCP servers via GitHub` (72 chars).
- **When:** Week 3, Thursday, 13:00–16:00 UTC (08:00–11:00 US Eastern) — **[A]** timing heuristic, not a rule. Give HN a day of its own.
- **Etiquette:** answer every technical question for 4–6 hours; concede valid criticism and say what you'll change; no link-dropping, no "please upvote"; if it doesn't get traction, don't repost immediately (HN allows reposts only after a quiet story, and later with a real update).

### 3.2 Reddit (all subs) — **rules re-verify required**
Reddit blocks automated access, so exact rule text could not be fetched. What we have:
- **Direct existence/activity:** r/opencode exists (~58k members per reddapi; 50 posts/day, 490 comments/day, busiest 15:00 UTC, busiest weekday Tuesday per Syften Dec 2026). r/opencodecli exists as a related sub.
- **Third-party rule compilations (Sep–Dec 2026):** r/selfhosted: new projects (<3 months) only in the New Project Megathread; Wednesdays for tools, flaired. r/opensource: Promotional flair, under-10% guideline, no drive-by. r/coolgithubprojects: GitHub-hosted projects only. r/LocalLLaMA: ~10% of posts, affiliation disclosed. r/SideProject: no posted rules; title `[Project name] - [Short description]`. Prowlo found the 9:1 rule explicitly cited in only 1 of 13 subs — don't treat 9:1 as universal, read each sub.
- **Universal Reddit approach for this launch:**
  1. Check `reddit.com/r/<sub>/about/rules` and the pinned posts the day you post.
  2. If unclear, modmail a two-line question and wait for an answer.
  3. Disclose authorship in the first two lines; lead with the problem; include the "what it doesn't do" list.
  4. Use the sub's flair; never put a link in the title; never use URL shorteners.
  5. Space posts 2–3 days apart; write fresh text for each sub (files in `posts/` are already different).
  6. Stay 2–3 hours after posting; reply to every substantive comment. If removed, ask mods politely, don't repost.
  7. Keep a 10:1 ratio of helpful non-promo comments to promo posts in each sub; in r/opencode specifically, spend time answering other people's `/sync`, plugin, MCP threads before and after your post.

### 3.3 OpenCode community — Discord + GitHub
- **Verified:** `https://discord.gg/opencode` is the official community link on opencode.ai; OpenCode's GitHub repo is `anomalyco/opencode` and **Discussions are disabled** there (checked via GitHub API) — so do not send people to GitHub Discussions of OpenCode. The project's own repo should enable Discussions for Q&A.
- **Discord playbook:** join before launch, read rules and pins, find the right channel for plugins/showcases/help (names not verified — pick the channel whose pinned rules invite sharing plugins; if none, ask a mod in the designated channel before posting). Post once, short: what it is, the problem, three honest limits, link, GIF, "feedback welcome". Then be a useful member: answer `/sync`/MCP/config questions where you actually know the answer, without dropping your link unless it directly answers the question.
- **Official X account:** `@opencode` is OpenCode's account (from opencode.ai metadata). Don't beg for a shout-out; it may notice organically — a plain launch thread is fine.

### 3.4 X / Twitter
- Use `posts/x-thread.md`. Post the thread on Day 0 morning (13:00–16:00 UTC is the US-morning/EU-afternoon overlap, **[A]**). Attach `hero-loop.gif` to post 1 with alt text.
- One thread, then one follow-up single post 2–3 days later with a concrete artifact (the PR screenshot, or the scanner blocking a dummy key). Don't tag large accounts for reach; reply to everyone who engages.
- Pin the thread. Put the repo link in the bio for the launch month.

### 3.5 DEV Community — **verified posting mechanics via dev.to posts, rules assumption**
- Publish `posts/devto-article.md` on Day 2 (Thursday-ish) morning US time. It is a full technical write-up (architecture + vault + limits), so it stands on its own without the launch.
- Tags max 4: `opencode, ai, security, opensource`. If you also publish on your own site/Hashnode, set `canonical_url` to the first publication (standard dev.to practice, verified in multiple dev.to posts; not an official rule fetch).
- It is also the artifact to point newsletters/creators at ("here's the write-up"), which is why it precedes outreach.

### 3.6 Product Hunt — **verified**
- Rules from help.producthunt.com (2026-12-31): free; **hunt your own product**; **personal account** with verified email; must supply product URL, name, tagline, description, **≥1 launch tag, logo, ≥1 gallery image**, and role; launch goes live **12:01 AM Pacific** and runs 24h; schedule **1–30 days ahead**; **never ask for upvotes**; share the link and ask people to try it and leave feedback; featuring is editorial; relaunch allowed with a major update, <2 months requires a relaunch request.
- PH's own guidance on the best day: the day you're most prepared and can be fully present. (Tue–Thu is folklore.)
- Plan: schedule during Week 1 for a **Week 2 Tuesday** launch, once assets from `assets.md` are exported. Maker comment from `posts/product-hunt.md` posted immediately at launch. Be present early PT morning, US morning and the last hours. Cross-post one LinkedIn post and one X post that day asking for feedback, **not** upvotes.
- Don't put PH links in subreddits (many auto-remove them; e.g. r/roastmystartup removes PH links per one third-party note).

### 3.7 LinkedIn
- Post the main text from `posts/linkedin.md` on PH day (or the day after), with the link in the first comment. Reply to comments for the first 2 hours. Short variant is for a personal profile that rarely posts technical content.

### 3.8 Habr (RU) — **rules verified**
- **Verified from habr.com/ru/docs/help/rules/:** unauthorized ads/self-promo are prohibited; promo posts are allowed only in company blogs or **once in the hub «Я пиарюсь»**; content must match the site's topics/hubs.
- Therefore `posts/habr-ru.md` is written as an **engineering story with an explicit author disclosure at the end**, published in «Open source» + «Искусственный интеллект» (or «Программирование»). Don't make the article an announcement; the link comes last. If you'd rather run a pure announcement, use hub «Я пиарюсь» once — but the technical article is the better play for this audience.
- **Timing:** Week 3, Tuesday or Wednesday, morning–noon Moscow time (**[A]** heuristic). Recent OpenCode posts on Habr publish around late morning MSK (e.g. the 2026-12-31 OpenCode piece at 11:33 MSK).
- **Audience check (verified):** Habr's RSS search for `opencode` returned 20 posts in the last year, including multiple in Dec 2026; hubs: Open source 135k, AI 142k, Programming 407k, Information Security 624k.
- **Engage:** answer comments for the first day; Habr readers reward specifics (crypto, git layout, why not Gitea) and punish hype.

### 3.9 r/selfhosted — **third-party rules, re-verify**
- Per Okara (rules read Sep 2026): promotion allowed in moderation for production-ready, documented self-hosted projects; **projects under 3 months old only in the New Project Megathread**; **Wednesdays** allow tools for self-hosters with correct flair.
- Play: post the megathread comment from `posts/reddit-selfhosted.md` first (Week 2–3). Only do the standalone Wednesday post if current rules or a mod allow it. Be upfront: "GitHub is the backend; not self-hosted in the strict sense, but no vendor/account/telemetry beyond your own GitHub repo."

### 3.10 Other subreddits (r/LocalLLaMA, r/coolgithubprojects, r/opensource, r/commandline, r/devops, r/SideProject)
- Drafts, rules status and triage are in `posts/reddit-other-subreddits.md`. r/coolgithubprojects and r/opensource are worth one post each in Week 2; r/LocalLLaMA in Week 3–4 (only if you have genuine comment history there); r/commandline/r/devops comment-first; r/SideProject optional.
- For r/LocalLLaMA: the angle is local-first/privacy (your config, MCP servers and encrypted vault live in your own repo), never model benchmarks.

### 3.11 Newsletters & creators
- **Verified:** Console (console.dev) — 30k+ subscribers, weekly Thursdays, reviews 2–3 tools, has a "Betas and previews" section for pre-1.0; submit by emailing `hello@console.dev`; selection criteria include developer-first, self-service, actively maintained, docs, security/privacy; no sponsored reviews.
- **Verified coverage:** AI Coding Weekly (aicodingweekly.news) has an Opencode topic page with 5 stories since Oct 2026. Contact channel assumed (site/X handle in metadata).
- Others (TLDR, Changelog, Node Weekly, Self-Hosted, YouTubers) are listed as unverified targets with a 15-minute method to find current OpenCode creators; templates in `posts/newsletter-pitch.md`.
- Send pitches after the DEV article is live (so there's a linkable technical story) and after PH (so there's a launch datapoint to mention). One follow-up after 5–7 days, then stop.

### 3.12 Directories & lists
- **awesome-opencode:** **verified** rules; not eligible until ≥25★ **and** ≥30 days old. Use the YAML from `github-listing.md` §9.1 — it states **OpenCode V2 only (V2 plugin API)**. Earliest date if repo goes public on D0 = 2027-01-05 is **2027-02-04**.
- **OpenCode Market:** **verified** discovery via npm keywords, GitHub topics and submission issue. Set package keywords + repo topics on Day 0; submit the issue when public (template text in `github-listing.md` §9.2). Be ready for human review questions about why the code reads config files and calls GitHub.
- **bradAGI/awesome-cli-coding-agents:** verified ineligible (requires a CLI agent that reads/writes code or runs commands autonomously). Don't submit.
- **AlternativeTo:** Week 3–4, low effort (fields drafted in `github-listing.md` §9.3).
- OpenCode Market's web catalog and trend board (`opencode-plugins.zhuikan.com`) are additional passive discovery once listed — no action beyond submitting.

---

## 4. Sequencing logic

1. **Publish, then be quiet for a day.** Day 0 is npm + GitHub release + X thread only. It surfaces install bugs to a small audience before the high-intent sub sees it.
2. **OpenCode-native first.** r/opencode (Day 1) and OpenCode Discord (Day 2) have the highest intent and the most forgiving context: people already use OpenCode. Fix whatever they find before broader channels.
3. **Technical depth second.** DEV article (Day 2–3) gives newsletter writers and creators something to link to, and gives searchers a long-tail page.
4. **Own the "launch" moment once.** Product Hunt in Week 2, with real assets and a working product, after a week of feedback. Cross-feed with LinkedIn and a single X post.
5. **Then the broader dev subs** (r/coolgithubprojects, r/opensource) spaced around PH week.
6. **Big-reach, high-variance channels get their own days later:** Habr (Week 3 Tue/Wed) and Show HN (Week 3 Thu). Both punish a broken install and reward a maintained repo.
7. **Niche and long-tail last:** r/selfhosted megathread (Week 3), r/LocalLLaMA (Week 4), AlternativeTo (Week 4), creator outreach (Week 3, after demo video).
8. **Evergreen directories when eligible:** OpenCode Market as soon as public/published (auto-discovery + issue); awesome-opencode at Day 30+ and 25★.
9. **Every week has a review** (`metrics.md`) that can pause promotion if bug reports pile up.

**Why not the reverse order (HN/PH first)?** HN and Product Hunt amplify a working product; they don't fix friction. A broken first-run on launch day wastes the single best post each platform allows. OpenCode-specific spaces are smaller, more forgiving, and their feedback makes HN/PH stronger.

---

## 5. Timing rules of thumb

| When | What | Basis |
| --- | --- | --- |
| Tue–Thu, 13:00–16:00 UTC | Show HN, X thread | HN timing is folklore **[A]**; r/opencode busiest 15:00 UTC, Tuesday per Syften **[V]** |
| Tue–Thu, ~15:00 UTC | r/opencode | Syften data (Dec 2026) **[V]**; don't post same day as HN/PH |
| Wed | r/selfhosted (if standalone) | Third-party rule summary **[3P]**; otherwise megathread any day |
| Product Hunt: live 12:01 AM PT (08:01 UTC in January), 24h | PH launch day | Product Hunt Help Center **[V]**; scheduling 1–30 days ahead **[V]** |
| Tue–Thu, morning US Eastern | DEV article, LinkedIn | Platform norm **[A]** |
| Tue–Thu, morning–noon MSK | Habr | Heuristic **[A]** + recent OpenCode posts' publish times **[V]** |
| Avoid Fri–Sun and US holidays | All major posts | General norm **[A]** |
| One major post per day | Always | Attention and comment coverage; cross-posting identical text reads as spam |

> Note on time zones: in January, US Eastern = UTC−5, US Pacific = UTC−8, Moscow = UTC+3. 08:00 ET = 13:00 UTC = 16:00 MSK. PH go-live 00:01 PT = 08:01 UTC = 11:01 MSK.

---

## 6. Four-week calendar

**Assumption for dates:** `D0 = Tuesday 2027-01-05` (npm publish + clean install verified). If your real publish day differs, keep the **weekday + week** structure and shift dates. Week 1 is short because D0 is Tuesday.

### Week 0 — Pre-launch (now → Mon 2027-01-04)

| Day | Action | Owner check |
| --- | --- | --- |
| Wed 2026-12-31 → Sun 2027-01-03 | Finish build; freeze features. README (with status line), SECURITY.md, LICENSE, CONTRIBUTING, issue/PR templates, CHANGELOG, Pages workflow and aligned `package.json` already exist. Set GitHub description/About/topics/website/social preview; enable Discussions + private vulnerability reporting; add optional `.github/ISSUE_TEMPLATE/config.yml`; pin the 3 issues. Enable GitHub Pages (source: GitHub Actions) for `marketing/site` and add exported `social-card.png` to `marketing/site/`. Export P0 assets. | Gates 1–6 |
| Fri 2027-01-01 → Mon 01-04 | npm publish; clean-install test on Windows+WSL and Linux/macOS; fix install bugs; create Product Hunt draft (or wait); join OpenCode Discord and read channel rules/pins; modmail r/opencode; start genuine comment history on r/opencode and in Discord (answer 3–5 threads, no links) | Gates 1–2, 8 |

### Week 1 — Publish + OpenCode-native channels (Tue 01-05 → Sun 01-10)

| Date | Channel | Asset | Notes |
| --- | --- | --- | --- |
| Tue 01-05 (D0) | npm publish, GitHub release v0.1.0, repo website field | `github-listing.md` §8 | Announce nothing yet beyond the release |
| Tue 01-05, 13:00–16:00 UTC | X thread | `posts/x-thread.md` | Attach GIF; reply to all; pin thread |
| Wed 01-06, 15:00 UTC | r/opencode | `posts/reddit-opencode.md` | Only after modmail answer or rules check; stay 3h |
| Thu 01-07, morning US ET | DEV article | `posts/devto-article.md` | Cover image; tags; respond to comments |
| Thu 01-07 or Fri 01-08 | OpenCode Discord | short text + GIF | Only in the appropriate channel per its pinned rules |
| Fri 01-08 | r/opencodecli (variant) | `posts/reddit-opencode.md` | Only if r/opencode went reasonably and rules allow |
| Sat–Sun | Fix bugs from feedback; patch release if needed; schedule PH launch (go-live Week 2 Tue) | — | Update pinned Start-here issue if needed |
| Mon 01-11 | Week 1 review | `metrics.md` §5 | Export GitHub traffic; decide whether PH is still on track |

### Week 2 — Launch platforms & broader dev subs (Mon 01-11 → Sun 01-17)

| Date | Channel | Asset | Notes |
| --- | --- | --- | --- |
| Mon 01-11 | Prep PH gallery, logo, tags; confirm scheduled launch; prep LinkedIn + X launch-day posts | `posts/product-hunt.md`, `assets.md` | Must have ≥1 gallery image + logo, or PH won't accept |
| Tue 01-12 (D7) | Product Hunt launch (live 12:01 AM PT) | `posts/product-hunt.md` | Maker comment at go-live; present at PT morning, US morning, final hours; never ask for upvotes |
| Tue 01-12 | LinkedIn post (same day) + one X post | `posts/linkedin.md` | Link in first comment; "try it and leave feedback" |
| Wed 01-13 | r/coolgithubprojects | `posts/reddit-other-subreddits.md` | Check rules; short text; the day after PH (different audience, fresh post) |
| Wed 01-13 or Thu 01-14 | Pitch Console (`hello@console.dev`) + AI Coding Weekly | `posts/newsletter-pitch.md` | After DEV article + PH exist; personalize each |
| Thu 01-14 (or Fri 01-15) | r/opensource (Promotional flair) | `posts/reddit-other-subreddits.md` | Check flair name |
| Fri 01-15 | OpenCode Market submission issue | `github-listing.md` §9.2 | Verify npm keywords + topics are live |
| Sun 01-17 | Week 2 review; prep Habr final draft + cover | `metrics.md` | — |

### Week 3 — Big-reach + niche (Mon 01-18 → Sun 01-24)

| Date | Channel | Asset | Notes |
| --- | --- | --- | --- |
| Mon 01-18 | Habr final proofread, cover, hub choice; creator list (5–8 channels) | `posts/habr-ru.md`, `posts/newsletter-pitch.md` | Check Habr rules page once more |
| Tue 01-19, morning MSK | Habr article | `posts/habr-ru.md` | Disclose authorship; answer comments |
| Wed 01-20 | r/selfhosted New Project Megathread comment (and Wednesday standalone **only if rules allow**) | `posts/reddit-selfhosted.md` | Re-read rules + pinned megathread |
| Thu 01-21, 13:00–16:00 UTC | **Show HN** | `posts/show-hn.md` | Own day; stay 4–6h; no upvote asks |
| Thu 01-21 → Sat 01-23 | DM/email 5–8 OpenCode YouTubers/creators | `posts/newsletter-pitch.md` | After demo video exists; one follow-up later |
| Fri 01-23 | Follow up on unanswered PH/Reddit threads; check OpenCode Market review status | — | Answer reviewer questions |
| Sun 01-24 | Week 3 review | `metrics.md` | If bug reports piled up, pause Week 4 posts |

### Week 4 — Long tail + review (Mon 01-25 → Sun 01-31)

| Date | Channel | Asset | Notes |
| --- | --- | --- | --- |
| Mon 01-25 | Send one follow-up to newsletter/creator pitches from Week 2–3 (if no reply) | `posts/newsletter-pitch.md` | Once only |
| Tue 01-26 | r/LocalLLaMA (if rules + your comment history there make it appropriate) **or** r/SideProject (low priority) | `posts/reddit-other-subreddits.md` | If unsure, skip; comment-only instead |
| Wed 01-27 | Optional follow-up artifact: README FAQ update from real questions + a short "what I learned" post or X post | — | Only if there is real content |
| Thu 01-28 | AlternativeTo listing; verify OpenCode Market status; check awesome-opencode eligibility (stars + repo age) | `github-listing.md` §9.3 | — |
| Fri 01-29 → Sun 01-31 | Week 4 review + decide v0.2 scope; write down which channels produced installs/clones/conversations | `metrics.md` | — |

### Week 5 tail (when gates are met)

| Date (if D0 = 2027-01-05) | Action |
| --- | --- |
| Thu 2027-02-04 (D30, if ≥25★) | Open awesome-opencode PR with `data/plugins/opencode-sync.yaml` (`github-listing.md` §9.1) |
| Ongoing | Reply to comments on old threads (HN/Reddit/Habr notify you), answer Discord questions, keep commits within 90 days, cut a patch release when fixes land |

---

## 7. Universal etiquette (applies everywhere)

1. **Disclose authorship** in the first two lines on Reddit/HN/Habr/DEV/PH. No pretending to be a happy user.
2. **Never ask for upvotes, likes or shares.** Asking for feedback, tests and bug reports is fine.
3. **One community at a time, one post per community per launch.** Tailor text; no copy-paste across subs.
4. **Modmail when unsure.** A two-line question costs nothing; a removed post costs credibility.
5. **Answer every substantive comment** for at least 2–3 hours (4–6 on HN/PH days). Critics are often your best bug reporters.
6. **Lead with the problem, list the limits early, link at the end.**
7. **Don't argue about removals in public.** Fix the rule issue, ask mods privately.
8. **Don't put product links in other people's threads** unless someone explicitly asks for a tool that does this and the sub allows it; then disclose.
9. **No alt accounts, no vote rings, no buying stars.** Same for the maintainer's friends.
10. **Fix before you amplify.** If two users hit the same bug, fix it and say so in the thread before posting anywhere new.

---

## 8. Risk register

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Posting before npm is live; "can't install" comments dominate | High if gates skipped | Every post file starts with a pre-publish gate; Show HN explicitly requires tryable software |
| r/opencode or other sub removes the post | Medium | Modmail first; read rules on the day; correct flair; if removed, ask privately, don't repost same day |
| "This isn't self-hosted" backlash on r/selfhosted | Medium | Acknowledge in the first line; megathread first; no overclaiming |
| Security expert finds a real flaw in public | Medium | Treat as a gift: thank, reproduce, fix, publish patch + credit; never hand-wave. Have SECURITY.md ready before launch |
| Users expect session sync | Medium | "What it doesn't do" is in every post, README, landing page, FAQ and pinned issue |
| Product Hunt flagged as spam | Low | Personal account, no upvote asks, no mass DMs, no PH links in subs |
| awesome-opencode PR rejected for eligibility | High if submitted early | Wait for ≥25★ and ≥30 days; check all 7 rules before PR |
| OpenCode Market static scan flags credential access / network | Medium | Expected for this category; answer reviewer questions with `github-listing.md` §9.2; keep clean build, no obfuscation, no lifecycle scripts |
| OpenCode version churn (V1 vs V2) confuses users | Medium | README, landing page FAQ and posts state **OpenCode V2 only** (V2 plugin API); issue template asks for `opencode --version`; update everywhere if V1 support is ever added |
| Burnout from too many channels at once | Medium | One major post per day, never on consecutive days for the same audience, weekends free, pause promotion if bug reports pile up |
| Competitor comparison threads turn hostile | Low | Use the "why not X?" line from §1; never disparage other projects or cite their numbers |

---

## 9. Verification log

**Verified directly on 2026-12-31**

| Fact | Source |
| --- | --- |
| Show HN rules (tryable, personal, "Show HN" prefix, no upvote asks, no landing pages) | `https://news.ycombinator.com/showhn.html` |
| OpenCode V2 plugin CLI: `opencode plugin add <pkg>`; `cli.json` for TUI plugins; plugin arrays syntax | `https://opencode.ai/docs/plugins.md` |
| OpenCode current major line is V2; Discord invite `https://discord.gg/opencode`; X `@opencode`; repo `anomalyco/opencode` | `https://opencode.ai/llms.txt`, `https://opencode.ai/` |
| `anomalyco/opencode` has Discussions disabled | GitHub API `GET /repos/anomalyco/opencode` |
| `opencode-sync` not on npm | `https://registry.npmjs.org/opencode-sync` → 404 |
| Product Hunt: free, personal accounts, schedule 1–30 days ahead, live 12:01 AM PT, ≥1 tag + logo + ≥1 gallery image, never ask for upvotes, relaunch rules | `https://help.producthunt.com/en/articles/17734646-8-launch-faq-and-myths` |
| Habr: self-promo/ads prohibited except company blogs or once in hub «Я пиарюсь»; content must match hubs; indie-project clause | `https://habr.com/ru/docs/help/rules/` |
| Habr hubs + subscribers: Open source ~135k, AI ~142k, Programming ~407k, Information Security ~624k, DevOps ~22k | `https://habr.com/ru/hubs/` |
| Habr OpenCode coverage: 20 recent posts incl. Dec 2026 (e.g. 2026-12-31, 2026-12-29, 2026-11-29) | Habr RSS search `q=opencode` |
| awesome-opencode: ~11.5k★; contributing rules (YAML in `data/plugins/`, tagline ≤120 chars, ≥25★, ≥30 days old, commit in 90 days, public/not archived, unique, state V1/V2 support) | `https://raw.githubusercontent.com/awesome-opencode/awesome-opencode/main/contributing.md` |
| OpenCode Market: discovery by npm keywords + GitHub topics + submissions; scan areas (credential access, network exfil, lifecycle scripts, obfuscation, prompt-injection markers); submission issue template; 5,000+ entries | `https://github.com/awesome-market/awesome-opencode-market` README |
| bradAGI/awesome-cli-coding-agents: requires CLI that reads/writes code or runs commands autonomously (~1.6k★) | Its README contributing section |
| Console: weekly Thursdays, 30k+ subscribers, submit by emailing `hello@console.dev`, selection criteria, betas/pre-1.0 section, no sponsored reviews | `https://console.dev/`, `https://console.dev/submit` |
| AI Coding Weekly: daily email, Opencode topic page with 5 stories since Oct 2026 | `https://aicodingweekly.news/topics/opencode` |
| r/opencode: ~58k members; 50 posts/day, 490 comments/day; busiest 15:00 UTC; busiest weekday Tuesday; related sub r/opencodecli | Syften r/opencode stats (Dec 2026), reddapi snippet |
| Competitor metrics and descriptions | GitHub API `/repos/...` (2026-12-31) |
| opencode-sync requirements: OpenCode V2 (V2 plugin API), Node.js 20+ for the CLI, `git`, GitHub account; Status: pre-1.0 (0.1.0), npm publishing pending; pre-publish fallback = build from checkout and add absolute path to `plugins` (or copy to `~/.config/opencode/plugins/opencode-sync`); `opencode plugin add` accepts only npm/Git specifiers | `README.md` → header + Install |
| TUI commands `/sync`, `/sync-setup`, `/sync-status`, footer `SYNC` indicator, confirmation dialogs; CLI `opencode-sync setup`, `attach`, `status`, `sync`, `merge`, `unlock`, `mcp enable/disable`, `change-passphrase`, `find` | `README.md` → Commands |
| Repo layout `global/opencode.json`, `global/cli.json`, `global/AGENTS.md`, `global/skills/…`, `global/agents/…`, `global/commands/…`, `secrets.enc`, generated `README.md` + `sync.json`; device branch `sync/<hostname>-<id>` | `README.md` → Repository layout |
| Vault: random 256-bit key, XChaCha20-Poly1305 with entry name as AAD, Argon2id (64 MiB, t=3, p=1), 120-bit recovery code wrapping, `vault.key` cached locally (`0600`; keychain planned), `~/.config/opencode/secrets/<slug>` materialization | `README.md` → Secrets & security; `SECURITY.md` |
| Scanner: vault values, token patterns, unsanitized sensitive config fields; masked findings; `OPENCODE_SYNC_SCAN_ALLOW` path exemptions for token patterns only | `README.md` → Secret scanner (fail-closed) |
| Limitations: JSONC comments dropped (canonical JSON), files >5 MB / hidden files / symlinks skipped, conflicts surfaced not auto-resolved, GitHub.com only (no GHES), Desktop GUI not included, background sync never auto-merges or auto-confirms | `README.md` → Current limitations, Optional background sync |
| `SECURITY.md`, `LICENSE` (MIT), `.github/workflows/ci.yml` exist; no issue templates / `CONTRIBUTING.md` yet | Repo filesystem listing (2026-12-31) |

**Third-party rule summaries (re-verify on Reddit before posting)**

| Fact | Third-party source (date rules were read) |
| --- | --- |
| r/selfhosted: projects <3 months only in New Project Megathread; Wednesdays for tools, flaired; promote if production-ready + documented | Okara blog (Sep 2026) |
| r/opensource: Promotional flair; under-10% guideline; drive-by posts may be removed | Okara (Sep 2026); Hubbub (Sep 2026) |
| r/coolgithubprojects: GitHub-hosted projects; reposts only after 6 months with new features | Okara (Sep 2026) |
| r/LocalLLaMA: ~10% of posts; affiliation must be disclosed | certifiedkarma (Dec 2026) |
| r/SideProject: no posted rules; title format `[Project name] - [Short description]` | Prowlo (Sep 2026), Okara (Sep 2026) |
| 9:1 ratio explicitly cited by only 1 of 13 subs (r/webdev); r/SaaS = 1 mention/3 links per 60 days; r/webdev = Showoff Saturday | Prowlo (Sep 2026), Hubbub (Sep 2026) |
| r/selfhosted written rules take no clear position on promotion | Thread Otter profile (Oct 2026) |

**Assumed / still to verify**

- r/opencode and r/opencodecli exact rules, flair names, and whether plugin launch posts are welcome (Reddit blocked automated access; a search snippet suggested asking mods first). **Modmail before posting.**
- r/commandline and r/devops self-promotion rules (unverified).
- OpenCode Discord channel names and self-promotion rules (must read after joining).
- Best posting times on HN, X, DEV, Habr, LinkedIn (folklore/heuristics; the only hard data is PH's 12:01 AM PT go-live rule and r/opencode's Tuesday/15:00 UTC activity peak).
- AlternativeTo submission flow specifics (`/manage/new/` could not be fetched).
- Newsletter/creator contacts other than `hello@console.dev` (check each outlet's site).
- All product-internal questions below were resolved from `README.md` / `SECURITY.md` on 2026-12-31 (see §10).

---

## 10. Resolved and still-open items for the main agent

**Resolved from `README.md` / `SECURITY.md` on 2026-12-31 (all marketing assets aligned):**

| Question | Answer now in the repo |
| --- | --- |
| OpenCode V1 or V2? | **V2 only** — the plugin uses the V2 plugin API; Node.js 20+ for the CLI, git, GitHub.com account |
| CLI command names | `opencode-sync setup`, `attach`, `status`, `sync`, `merge`, `unlock`, `mcp enable/disable`, `change-passphrase`, `find`; TUI `/sync`, `/sync-setup`, `/sync-status` + footer `SYNC` indicator |
| Secret path pattern | `{file:~/.config/opencode/secrets/<slug>}` (e.g. `exa-api-key`); values materialized at mode `0600` (best effort on Windows) |
| Vault file / crypto | `secrets.enc`; random 256-bit vault key; XChaCha20-Poly1305 with entry name as AAD; Argon2id (64 MiB, t=3, p=1); 120-bit recovery code as separate wrapping; `vault.key` cached locally (`0600`), OS keychain planned |
| License | MIT (`LICENSE` present) |
| Security contact | `SECURITY.md`: GitHub Security Advisories ("Report a vulnerability") or the maintainer on the repository profile |
| Key limitations | JSONC comments not carried; hidden files, symlinks and files >5 MB skipped; GitHub.com only (no GHES); Desktop GUI not included; conflicts reported, not auto-resolved; generated `README.md` / `sync.json` overwritten |

**Still open / for the main agent to do (outside `marketing/`):**

1. **npm publish** — the gate for every launch post; until then every asset's pre-publish gate stays red. After publishing, update the README's pre-publish note ("prepared but not published yet…") and remove the "npm pending" caveats from the landing page (`site/index.html`: installer note, CTA note, brand-meta chip) and from the README status line.
2. ~~**`package.json` alignment**~~ — **done** in the latest revision (101-char description, 18 keywords matching the GitHub topics in `github-listing.md` §2). No action needed.
3. **GitHub metadata** — About description/website/topics/social preview, GitHub Discussions on, private vulnerability reporting on, optional `.github/ISSUE_TEMPLATE/config.yml`, 3 pinned issues, GitHub Pages enabled (source: GitHub Actions), exported `social-card.png` placed in `marketing/site/`. (Issue templates, PR template and `CONTRIBUTING.md` are already in the repo — review `github-listing.md` §4/§6 for the small remaining gaps.)
4. **README "Status" line** — **already added** ("pre-1.0 (0.1.0) … npm publishing is pending"). After npm publish, update the README status + pre-publish fallback note, and remove the "npm pending" caveats from the landing page (`site/index.html`: header chip, installer note, CTA note) so README and landing page agree.
5. **Release notes** — publish `v0.1.0` on GitHub; fill in the OS test matrix you actually verified (`github-listing.md` §8).
6. **awesome-opencode `min_version`** — once you know the lowest OpenCode V2 release that loads the plugin, set `min_version` in the YAML (`github-listing.md` §9.1).
