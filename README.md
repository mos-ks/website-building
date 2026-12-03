# website-building

A Claude Code skill for product landing pages. The first screen says in one sentence what the product does, the hero is the product's own output that the visitor can move, and the price and what happens next sit beside the sign-up button. In a blind ranking against `ui-ux-pro-max`, Anthropic's `frontend-design` and plain Claude, its pages came first on a brief it was never tuned on.

English | [中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md)

![A page built with the skill: the visitor drags the tolerance and the claim total and every invoice line follow](docs/demo.gif)

*A page Claude Code built with the skill in the benchmark, unedited. More in the [gallery](https://mos-ks.github.io/website-building/gallery/).*

## Install

In Claude Code, as a plugin:

```
/plugin marketplace add mos-ks/website-building
/plugin install website-building@website-building
```

For Claude Code, Codex, Cursor and the other agents that read skills, with the [skills CLI](https://github.com/vercel-labs/skills):

```
npx skills add mos-ks/website-building
```

Or clone it into your skills folder:

```
git clone https://github.com/mos-ks/website-building ~/.claude/skills/website-building
```

On Windows PowerShell the clone target is `$HOME\.claude\skills\website-building`; for one project only, use `.claude/skills/website-building` inside that repo. Start a new session after installing. Claude loads the skill when a conversation is about a product site, a launch page or motion on a site, or call it directly with `/website-building`.

## Does it help?

![With and without the skill](docs/with-and-without.png)

Every run was a fresh Claude Code install with default settings (Claude Opus 5.5): a config folder holding nothing but a login, no CLAUDE.md, no other skills, no MCP servers, the same prompt and tools on every side. Two tasks, each a short brief plus a made-up data file the page should use, with "don't wait on questions":

- **Stock forecast:** a landing page for a reorder forecast app for small shops. The skill was tuned on this one.
- **Invoice checker, written after tuning:** a landing page for an app that checks restaurant invoices against delivery notes. Written after the skill was fixed and not used to change it until the rerun below.

Four sides, 3 runs each: this skill, no skill, Anthropic's `frontend-design` and `ui-ux-pro-max`.

| | Checks passed | Blind ranking, stock forecast | Blind ranking, invoice checker (written after tuning) | Loads a font CDN | Sideways scroll on a phone | Text visible without script |
|---|---|---|---|---|---|---|
| **website-building** | **100%** (48/48) | **1.4** (first 6 of 9) | 2.3 (first 3 of 9) | 0 of 6 runs | 0 of 6 runs | 99 to 100% |
| `ui-ux-pro-max` | 73% (35/48) | 2.0 | **1.6** (first 4 of 9) | 1 of 6 runs | 3 of 6 runs | 55 to 73% |
| `frontend-design` | 69% (33/48) | 3.3 | 2.3 | 6 of 6 runs | 2 of 6 runs | 55 to 95% |
| No skill | 71% (34/48) | 3.2 | 3.8 | 0 of 6 runs | 1 of 6 runs | 63 to 73% |

**How to read it.** The 8 checks per task come from this skill's own rules (the hero is the product's output, the visitor can move it, the page works without script, no font CDN, plain words, no invented claims, what happens after sign-up), so a high score there is expected. The blind ranking is the fairer test: for each run one judge saw all four pages as desktop and phone screenshots and as text, under random letters, and ranked them as the product's owner choosing one to publish. Each run was judged 3 times with the letters shuffled again, since one pass alone is noisy; the table shows the average place out of 4 (1 is best). The last three columns are measured in a browser, not judged.

**Where others are close.** On the invoice brief `ui-ux-pro-max` placed better on average (1.6 against 2.3; first 4 of 9 times against 3 of 9). Without a skill, Opus writes a clean page with a fixed summary of the product's output; what it skips, in almost every run, is a hero the visitor can move and text that shows without script. Every `frontend-design` page loaded Google Fonts, which sends each visitor's address to Google.

**Cost.** With this skill a run used 5 to 10 times the tokens of a plain run (median per task) and took 10 to 20 minutes against 4 to 12, because it builds the interactive hero and then checks it in a browser.

**Reruns, 3 December 2026.** A design check of the gallery pages found skipped heading levels, cream page backgrounds, coloured stripes down one side of cards and hero panels that ran well past the first screen. The skill got rules against all four and `kit/check-page.mjs` now flags them; only this skill's side was run again, and the other sides' unchanged pages were ranked again against the new ones. Two of the pages that showed these came from the invoice brief, so it is no longer strictly held out. The first version of the first-screen rule let pages hide rows that need action behind "and 3 more" and drop the panel's grouping; it ranked last, and the rule now fits the hero by density instead. The runs also no longer see the skill's gallery, which holds pages built from the same briefs. Ranked blind against each other (average place out of 5), the skill's versions came out level on the stock forecast (2.1 for the current one, 2.0 for the best earlier one), while on the invoice checker the earlier versions with a taller hero placed better (2.0 to 2.8 against 3.3). With 3 runs and 3 judgings per brief, read a difference under about half a place as noise.

Rerun it yourself: [`evals/`](evals/) holds the two tasks, their briefs, data files and checks; [`evals/bench/`](evals/bench/) holds the runner, the blind grader, the browser measurements and the ranking. They call `claude -p`, so they bill your plan or API key. `--fresh` runs a clean install as above: log in once with `CLAUDE_CONFIG_DIR=~/.claude-fresh claude` and pass that folder as `BENCH_CONFIG_DIR`.

```bash
BENCH_CONFIG_DIR=~/.claude-fresh python evals/bench/run.py . --cases landing-from-brief invoice-check-from-brief --runs 3 --out bench-runs --invoke --fresh --compare ~/.claude/skills/frontend-design   # --compare is optional: other skills as extra sides
python evals/bench/grade.py . bench-runs && python evals/bench/summarize.py bench-runs
node evals/bench/measure.mjs bench-runs/landing-from-brief && node evals/bench/measure.mjs bench-runs/invoice-check-from-brief
python evals/bench/rank.py . bench-runs/landing-from-brief && python evals/bench/rank.py . bench-runs/invoice-check-from-brief
```

## Gallery

The [gallery](https://mos-ks.github.io/website-building/gallery/) has all six pages the skill built in the benchmark, live and unedited, three per brief. Drag the hero on any of them.

| Shelfwise (stock forecast) | Tallymatch (invoice checker, written after tuning) |
|---|---|
| [![Shelfwise, run 2](docs/gallery/shelfwise-2.jpg)](https://mos-ks.github.io/website-building/gallery/shelfwise-2/) | [![Tallymatch, run 2](docs/gallery/tallymatch-2.jpg)](https://mos-ks.github.io/website-building/gallery/tallymatch-2/) |

## What is inside

| Path | Content |
|---|---|
| `SKILL.md` | Order of work, the rules, the rules from reviews, the decisions table, the header, verification and the launch checks |
| `kit/` | Working parts to copy into a site: `system.md` (site system and brief template), `tokens.css`, `motion.css`, `ScrubHero.tsx`, `scrub-model.ts`, `field.ts`, `scene.ts`, `theme.js`, `check-page.mjs` (sideways scroll, no-script, reduced-motion, faded-text, heading-order, first-screen hero, text under 12px, cream-page and side-stripe checks with screenshots), and the counter (`visits.py`, `geo.py`, `visits.sql`) |
| `references/sign-in.md` | Sign-in and the identity provider (Keycloak, Microsoft, second factors, mails, upgrades) |
| `references/performance-3d.md` | Keeping a page with 3D or heavy motion smooth |
| `references/tracking.md` | The cookie-free counter, its limits and the alternatives |
| `references/hosting-azure.md` | Hosting options on Azure with measured cost and traps |
| `references/security-pass.md` | The attack list before a site goes public |
| `references/skills.md` | Other skills this one works with, by step, and where to get them |
| `evals/` | The two benchmark tasks, their checks and the scripts that run, grade, measure and rank them |
| `gallery/` | The six pages the skill built in the benchmark, served at the gallery link above |
| `.claude-plugin/` | Plugin and marketplace manifests |

## Works better with

The skills named in `references/skills.md` (design direction, copy, GSAP, scroll, performance, accessibility and SEO). None is required. Install the ones you want the same way.

## Requirements of the kit

| Part | Needs |
|---|---|
| `motion.css` | Tailwind v4 |
| `ScrubHero.tsx`, `scene.ts` | React 19; `scene.ts` also `gsap` and `@gsap/react` |
| `field.ts`, `theme.js` | Nothing |
| `visits.py`, `geo.py` | FastAPI, SQLite, a local DB-IP country database |
| `check-page.mjs` | Node 18+ and Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`) |

## License

MIT. See [LICENSE](LICENSE).
