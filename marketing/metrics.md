# Metrics — how to tell whether promotion is working

> opencode-sync promises **no telemetry** inside the product. That promise holds for marketing too: everything below uses public repo data, package download counts and optional cookieless analytics on the **landing page only**. No user IDs, no usage pings from the plugin, no buying stars.

---

## 1. What to measure, and where

| Signal | Source | Notes |
| --- | --- | --- |
| Stars / forks / watchers | Repo page, GitHub API `GET /repos/RacFor4k/opencode-sync` | Record weekly; star *velocity* matters more than the total. |
| Unique visitors / views / clones | GitHub → Insights → Traffic | **Only a rolling 14-day window.** Export the CSVs every Monday or the data is gone. |
| Referring sites | Traffic → Referring sites | Best free attribution you have. Shows domains (reddit.com, news.ycombinator.com, producthunt.com, habr.com, dev.to, console.dev, github.com…). |
| Popular content | Traffic → Popular content | Tells you whether people land on README, a specific doc, or release page. |
| npm downloads | `https://api.npmjs.org/downloads/point/last-week/opencode-sync` (also `last-day`, `last-month`, range `YYYY-MM-DD:YYYY-MM-DD`) | Only exists after npm publish. Weekly is the stable number; daily swings wildly. |
| Issues / Discussions / PRs | Repo notifications, GitHub search | Separate *newcomer reports* from *maintainer activity*. "First-run worked on X" comments count. |
| Release asset downloads | Release page | Useful if you attach the demo video or binaries. |
| Landing page traffic | Optional: GoatCounter, Plausible, or server logs of GitHub Pages | Cookieless only. Put a one-line note in the site footer ("No cookies, no tracking; aggregate visit counts only") if you enable it. |
| Channel-native metrics | HN item page, Reddit post insights, PH dashboard, X analytics, DEV stats, Habr stats, newsletter/creator replies | Screenshot or note them at +2h, +24h, +72h. |
| Replies and mentions | X search, Reddit inbox, GitHub mentions | Count substantive conversations, not likes. |

**Do not track:** individual users of the plugin, OpenCode session contents, npm install telemetry beyond npm's own aggregate counts, or anyone's config.

---

## 2. Linking and UTM scheme

Keep it boring and consistent. Campaign name stays `launch_v01` for the whole 4-week window; bump to a new campaign for a major release.

| Channel | Link to use | Why |
| --- | --- | --- |
| Hacker News | Repo URL, **no UTM** | HN readers dislike marketing params; GitHub referrers already show `news.ycombinator.com`. |
| Reddit | Repo URL, plain; site link with `?utm_source=reddit&utm_medium=social&utm_campaign=launch_v01&utm_content=r-opencode` | Reddit rewrites/appends its own params anyway; plain repo link reads naturally. Use a distinct `utm_content` per subreddit (`r-opencode`, `r-opencodecli`, `r-selfhosted`, `r-localllama`, `r-opensource`, `r-coolgithubprojects`). |
| X / Twitter | `?utm_source=x&utm_medium=social&utm_campaign=launch_v01&utm_content=thread` (or `single`) | Works on the landing-page link; profile link can stay plain. |
| Product Hunt | Website field = landing page with `?utm_source=producthunt&utm_medium=launch&utm_campaign=launch_v01&utm_content=listing`; maker comment GitHub link can carry the same params (PH allows them) | PH often strips or keeps params depending on click path; referrer `producthunt.com` is the backup. |
| dev.to | Link to repo with `?utm_source=devto&utm_medium=article&utm_campaign=launch_v01&utm_content=devto-article` | Canonical URL on the article itself is separate (SEO), not analytics. |
| Habr | `?utm_source=habr&utm_medium=article&utm_campaign=launch_v01&utm_content=habr-ru` | Habr referral traffic often shows as `habr.com`; the UTM helps the landing page split. |
| LinkedIn | First comment: `?utm_source=linkedin&utm_medium=social&utm_campaign=launch_v01&utm_content=post` | External link kept out of the post body for reach. |
| Newsletters / creators | Give **each outlet its own** `utm_source` (`console`, `aicodingweekly`, `tldr`, `yt-<channel>`) and `utm_medium=newsletter` or `referral` | Without unique codes you can't tell which pitch worked. GitHub referrers also show the newsletter's sending domain (e.g. `console.dev`). |
| Awesome lists / OpenCode Market | Plain repo URL | Referrer shows `github.com` or the market's domain; market install traffic shows in npm downloads. |

**Two caveats to remember:**
- GitHub Insights only shows the referring **domain**, and UTM parameters do nothing there. UTMs pay off on the landing page if you enable cookieless analytics.
- Always use the same base: `https://github.com/RacFor4k/opencode-sync` and `https://RacFor4k.github.io/opencode-sync/`. Don't mix `http`, trailing slashes or shorteners (shorteners get posts auto-removed on many subreddits).

**Extra zero-cost attribution:** add an optional line to the pinned "Start here" issue: *"How did you find opencode-sync? (HN / Reddit / X / Product Hunt / Habr / DEV / newsletter / search / don't remember)"*. Self-reported, imperfect, still useful.

---

## 3. Leading indicators per channel

"Leading" = visible within the first hours and the first week, before stars or downloads can tell you anything meaningful.

| Channel | First 1–6 hours | Days 2–7 | Working looks like | Typical failure → fix |
| --- | --- | --- | --- | --- |
| **Hacker News (Show HN)** | On `/new` then `/show`; points, comment count, comment tone | Referrer `news.ycombinator.com`; clone/visitor bump; follow-up issues | Front page or sustained discussion; comments about the design/crypto rather than "what is this" | Low points and no comments → title didn't say enough or install was broken; wait weeks, don't repost same day |
| **r/opencode / r/opencodecli** | Upvote ratio, comments in first 2h, removal check (open logged-out) | Referrer `reddit.com`; issues from users saying "saw it on r/opencode" | Questions about workflow and setup; people trying it on WSL/Windows | Removed → rules/flair/disclosure; downvoted as promo → lead with problem + limitations, cut links |
| **r/selfhosted & other subs** | Mod removal; top comments challenging "self-hosted" framing | Same as above | People arguing about architecture, not about you spamming | "Not self-hosted" backlash → acknowledge in the first line; megathread rule violated → move it there |
| **Product Hunt** | Upvotes vs. comments ratio, rank in "today's launches", maker comment replies | Referrer `producthunt.com`; 48h visitor bump; **feedback comments** | Many comments with real questions, even with modest upvotes | Upvotes without comments → supporters asking for feedback, not votes; never ask for upvotes |
| **X / Twitter** | Impressions, bookmarks, link clicks, profile visits, replies | Referrer `t.co` / `x.com`; follows of maintainer/repo | Bookmarks + replies asking specifics (crypto, workflow) | Impressions but no clicks → hook is fine, repo social card/README didn't convert; fix the preview |
| **dev.to** | Reads in first 24h, reactions, comments, bookmarks | Referrer `dev.to`; click-throughs to repo; canonical/SEO if original | Comments about architecture/secrets; saves | Reads but no repo visits → CTA too late or no clear "what is it" early |
| **Habr** | Views, reading time, bookmarks, comments in first day | Referrer `habr.com`; Russian-language issues/questions | Substantive technical comments; saves | Low reading time → lead too long; promo complaints → strengthen engineering framing, disclose authorship plainly |
| **Newsletters / creators** | Reply to your pitch (not the audience) | Referrer domain of the outlet; a traffic spike on send day; npm downloads bump | An actual mention/review with a link | No reply after one follow-up → drop it; don't resend with a different angle the same month |
| **Awesome lists / OpenCode Market** | PR review time, requested changes, market submission response | New stars/installs from list traffic; npm keyword discovery | Entry merged / approved; steady trickle of stars without a post | Rejected for eligibility → wait until 25★/30 days; scan flagged → answer reviewer questions with specifics |
| **GitHub search/topics (always-on)** | Search impressions aren't exposed — use referrer `github.com` and organic daily stars | npm downloads growth between launches | Slow baseline growth with no promotion | Flat baseline → description/topics/README keywords need work |

**The one ratio that matters early:** visitors → clones/installs → conversations. If people look but don't clone/install, the README/landing hero isn't selling the problem. If they clone/install but nobody opens an issue or says it worked, the first-run experience or the feedback prompt is broken.

---

## 4. Weekly dashboard (fill this in every Monday)

Copy into a spreadsheet or the repo wiki. One row per week; numbers as of Monday 09:00 local.

| Week (dates) | Stars (+Δ) | Forks | Unique visitors (14d window) | Clones (14d) | npm downloads last week | New issues / discussions | New PRs (external) | Top 3 referrers | Landing page visits (if enabled) | Notes / actions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Week 0 (pre-launch) | | | | | — | | | | | |
| Week 1 | | | | | | | | | | |
| Week 2 | | | | | | | | | | |
| Week 3 | | | | | | | | | | |
| Week 4 | | | | | | | | | | |

Also keep a small **per-post log**:

| Date | Channel | Asset / title | Posted at (UTC) | Result @2h | Result @24h | Removed? | Referrer visits (7d) | Follow-up |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | |

---

## 5. Weekly review checklist (30–45 minutes, every Monday)

1. **Export before it expires.** GitHub → Insights → Traffic → export *Referring sites*, *Popular content*, *Clones* and *Views* (rolling 14 days). Save to a folder like `marketing-private/traffic/YYYY-MM-DD/` (outside this repo if you prefer).
2. **Pull the numbers.** Stars/forks via the GitHub API; npm downloads (`last-week`, and a 30-day range for the trend); issue/discussion/PR counts; landing page totals if enabled.
3. **Attribute by referrer.** For each channel that ran last week, note visits and what those visitors did (stars, clones, issues). Mark channels with visits but no second-step action.
4. **Read the conversations, not just the counts.** Tag every comment/issue into: bug, docs confusion, security question, feature request, "doesn't sync X" (out of scope), praise. Count the top tag.
5. **Check removals.** Search your posts logged-out (or in a private window) to confirm they're still visible. A removed post is data, not a mystery: re-read the rules before doing anything else.
6. **Apply the decision rules:**
   - **Traffic up, stars flat** → visitors don't see the value in 10 seconds. Rewrite README first screen + GitHub description + social card. Don't buy more traffic.
   - **Stars up, clones/installs flat** → curiosity, not need. Publish a concrete workflow post (what actually changes on a new machine) instead of more launch posts.
   - **Clones/installs up, issues silent** → add a nudge in the README ("if it worked or broke, tell us in the Start here issue") and ask in the next post.
   - **Same question three times** → put it in the README FAQ and the landing page FAQ; mention it in the next channel post.
   - **Bugs from real users** → pause promotion for the week, fix, cut a patch release, then resume with release notes as the hook.
   - **A channel over-performs** → double down there (a follow-up comment, a second tailored post weeks later), not on five new channels.
   - **A channel under-performs twice** → stop posting there; keep answering questions if you're already a member.
   - **An awesome-list gate is met** (≥25★ and repo ≥30 days) → submit/open the PR that week.
7. **Set next week's one bet.** Write down a single sentence: "Next week we test X on Y; we'll know it worked if Z happens within 7 days." Put it at the top of next week's row.
8. **Update the per-post log** and archive screenshots of the best-performing threads (for your own learning; don't repost other people's comments as testimonials without permission).

---

## 6. What "working" means in the first 4 weeks (no vanity targets)

There is no honest absolute number to promise for a new open-source plugin in a fast-moving ecosystem. Use **milestones** instead, and judge them relative to your own baseline:

| Week | Milestone that means the launch did its job | If missed |
| --- | --- | --- |
| **Week 1** | Install works on a second clean machine owned by someone else; at least a few substantive comments (not just upvotes) on one channel; no unresolved "can't install" reports | Stop new posts; fix install/docs; ask the most engaged commenters what blocked them |
| **Week 2** | At least one piece of external validation: a bug report or "it worked" from a stranger, a creator/newsletter reply, or an awesome-list/OpenCode Market response | Revisit channel fit: smaller, higher-intent places (r/opencode, OpenCode Market, direct creator outreach) beat bigger generic ones |
| **Week 3** | Referrer data shows ≥2 channels producing visitors who then clone/star; first-run bug reports trending down week over week | Double down on the top channel; rewrite README/landing for the most common misunderstanding |
| **Week 4** | Steady organic baseline (stars/clones/npm downloads continue on days with no post) + list of next concrete improvements + repo old enough / starred enough to submit to awesome-opencode | Don't extend the push; ship fixes and docs, then plan a v0.2 relaunch with a real update |

**Long-term signals worth more than launch spikes:** npm weekly downloads trending up without a launch day; returning contributors (external PRs, docs fixes); issues opened by people you don't know; mentions in lists/newsletters months later; search/referral traffic from `github.com` topic pages.

---

## 7. Ethics guardrails (non-negotiable)

- Never buy stars, upvotes, installs or reviews; never use alt accounts to seed or defend posts; never DM strangers a link.
- Never ask for upvotes (Hacker News, Product Hunt and many subreddits treat it as manipulation).
- Keep claims to what `docs/PRODUCT.md` supports: no invented users, stars, benchmarks, "battle-tested", or availability dates.
- If you add analytics to the landing page, keep it cookieless and disclosed; don't add analytics to the plugin.
- If a post is removed, don't repost it elsewhere with the same text on the same day. Fix the rule violation first.
