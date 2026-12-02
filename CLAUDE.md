# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Marketing site and knowledge base for Revanite (revanite.io). Static Astro site: every page is pre-rendered HTML, there is no backend. Content is blog posts and guides written in Markdown, gathered by topic.

## Commands

| Task | Command |
| --- | --- |
| Install deps | `npm install` (or `make install`) |
| Dev server | `npm run dev` (or `make start`; opens browser). Same rules as production on the real clock: no drafts, nothing unreleased. |
| Dev server, preview | `npm run dev:preview` (`PREVIEW=1`): shows drafts, and the release clock defaults to 2026-12-24 05:00 UTC so every Advent day is active. |
| Production build | `npm run build` (or `make build`), outputs `dist/` |
| Preview built site | `npm run preview` (or `make preview`) |
| Simulate CI build | `npm run test:build` (runs `./test-build.sh`) |

There is no test suite or linter. `npm run build` is the check: it validates every content file's frontmatter against `src/content.config.ts` and fails naming the file and field. `astro check` is not wired in because `@astrojs/check` does not yet accept TypeScript 7.

## Deployment

**Production is a Cloudflare Pages project connected to this repo**: it builds and deploys every push to `main` on Cloudflare's clock (the "Cloudflare Pages" check on the commit), and revanite.io's DNS points there. It does not rebuild on a schedule. `.github/workflows/pages.yaml` also builds every push and deploys to GitHub Pages, which nobody reaches through revanite.io; its `verify` job checks the real revanite.io, so it does catch a production build that is out of date. There is no staging environment. `.github/workflows/ci.yaml` builds every pull request. Both workflows pin every action to a commit SHA, and Dependabot maintains the pins; keep that convention.

## Content model

- `src/content/blog/<slug>.md` serves `/blog/<slug>`: dated posts. Announcements carry the `news` tag.
- `src/content/guides/<slug>.md` serves `/guides/<slug>`: dated like posts (`date`, optional `updated`); `layout: how-to` (numbered H2 steps, prerequisites, outcome) or `layout: explainer` (prose).
- `src/content/topics/<slug>.md` serves `/topics/<slug>`: intro copy plus every post and guide tagged with that topic. **Every tag must be a topic file**; the schema enforces it.
- `src/content/authors.yaml`: author ids for `authors:`.
- `aliases:` in any frontmatter lists old URLs; `src/pages/[...alias].astro` builds a redirect page for each, and the sitemap leaves them out. Use it whenever a page moves.
- `draft: true` keeps an entry out of the production build.
- An entry dated in the future also stays out of the production build until 05:00 UTC on its `date:` (midnight US Eastern), and only appears once production is rebuilt after that. Cloudflare rebuilds only on a push, so each Advent day is released by pushing to `main` (or using Retry deployment in Cloudflare) after midnight Eastern; the Pages workflow's daily schedule (cron 05:17 UTC) only rebuilds GitHub Pages. `BUILD_DATE=2026-12-01T05:00Z npm run build` previews a given release. The dev server follows the same rule on the real clock; `npm run dev:preview` shows drafts and defaults to `2026-12-24T05:00Z`, so every Advent of Gemara day is active (`BUILD_DATE` overrides either).
- **Scheduled releases are checked, not trusted.** `scripts/test-release.sh` (CI) builds at each release edge and asserts which Advent days are released, how many calendar days are locked and whether the homepage banner shows; the Pages workflow's `verify` job runs `scripts/check-live.sh` after every deploy and fails if the live site does not match the release rule for that build's time. GitHub's limits on the daily `schedule:` run: it only fires from the default branch (`main`), it can start late (often by minutes, sometimes much more under load) and is occasionally dropped, and GitHub pauses it in a repo with no activity for 60 days. None of that reaches production (see Deployment).
- Guides only: a series intro (`/guides/advent-of-gemara`) sets `start:` (day 1's date) and `days:` (a count), and shows a calendar where each day shows only its date until its guide (`series: <intro id>`, `day: N`) is released; a locked day's title must not appear anywhere in the build but its own hidden page (`scripts/test-release.sh` checks). **Preview of unreleased days:** a written, non-draft Advent day is built before its date as a hidden page (`getHiddenDays()` in `src/lib/content.ts`): noindexed, left out of the sitemap, never linked, with a generic `<title>`, showing only "This day opens on…" unless the visitor adds `?preview=true` (kept for the tab in sessionStorage; `?preview=false` ends it), which also opens those days' calendar doors. This is a convenience, not secrecy: the content is in the page source (and the repo is public). The homepage Advent banner comes down at 05:00 UTC on 2027-01-02 by the same rule (`isReleased` in `src/lib/content.ts`). `scripts/check-links.sh` (CI, and at every release edge in `test-release.sh`) fails if any internal link in `dist/` does not resolve to a built page. `scripts/vet-advent.sh` (CI) checks Advent code blocks opened as ```` ```yaml vet=#Definition ```` and the audit-log puzzle files in `public/advent-of-gemara/` with `cue vet`.
- **Advent of Gemara days** are YAML, not Markdown: `src/content/advent/day-N/` serves `/guides/advent-of-gemara-day-N` as a guide (loader: `src/advent/loader.ts`). `index.yaml` holds the frontmatter fields and a `story: |` Markdown block; a line `{% include "file.yaml" %}` places the challenge in that file. Readers see the story up to the first unsolved challenge; solved ones are kept in `localStorage`. Each other `.yaml` in the directory is a challenge, named for its type (`<name>-<type>.yaml`, e.g. `audit-definition-multiple-choice.yaml`; Day 1 keeps older names, since a file's name is the id readers' saved progress uses), and must be included exactly once, and a day's `date:` must match its calendar date; the build fails naming the file otherwise. Challenge types: `true-false`, `multiple-choice` (each wrong option has its own `hint:`), `multiple-select` (mark all that apply; every right option says `answer: true`), `word-scramble` (letter tiles tapped into order, sharing `sentence-scramble/tiles.ts`; checking ignores case), `sentence-scramble` (word tiles tapped into order; `prompt`, `answer` (one sentence, or a list of accepted orders of the same words), optional `scrambled` word order, `hint`, `correct`; checking ignores case and final punctuation), `sort` (`bins:` maps each section's name to its terms; terms in the wrong section go back to the bank on Check), `fill-in-the-blank` (word bank: drag a word into a blank, or tap a word then tap a blank, and a placed word leaves the bank; each decoy has its own hint; `{answer|group}` marks blanks whose answers may go in any order among them; each line of `text` is its own line, and when every line has a `|` outside braces the text is a table, the bars splitting cells; `code: yaml` instead shows `text` as a highlighted YAML block, blanks standing for whole or partial keys and values, and braces can't be used for anything else) and `match-pairs` (`pairs:` of `[left, right]`, tapped together; a left label may repeat, once per right it takes, and is shown once, staying open until all its rights are matched; every pick is checked at once). After 3 wrong answers on a challenge (empty or unfinished checks don't count), a "Skip and show the answer" button appears; it fills in the right answer and counts the challenge as solved. Any challenge file may set `skip-after: N` to change the 3 (`0`: the button is there from the start); the default is `SKIP_AFTER` in `src/advent/loader.ts`. Each type is a folder in `src/advent/challenges/` (`schema.ts` + `Challenge.astro`, plus one line in its `index.ts`). Days are never listed as guides (`/guides`, topic pages, the homepage): `getGuides()` leaves out entries with `series:`, and they are reached only through the series calendar, which also ends every day page (the current day outlined); `getAllGuides()` includes them, for building pages. Released days are still in the sitemap. In a story, `<aside class="elf-note">`, a blank line, Markdown, a blank line and `</aside>` styles a handwritten elf's note. `src/content/advent/example/` is a draft worked example of every type, visible only with `npm run dev:preview`, at `/guides/advent-of-gemara-example`.
- The Advent daily reminder sign-up (`src/components/AdventSignup.astro`, below the series calendar and at the end of each day) posts emails to HubSpot's form submission API, with no HubSpot script. Its portal ID, form ID and region live in `src/lib/hubspot.ts`; an empty one (e.g. `HUBSPOT_FORM_ID= npm run build`) drops the block from the build, which `scripts/test-release.sh` checks.
- Templates: `blog/_template.md`, `guides/_template.md` (files starting with `_` are not content).

## Architecture

**Stack:** Astro 7 (with `@astrojs/react` for the one island, the scrolling logo strip `src/components/PartnersSection.tsx`), Tailwind CSS 4 (via `@tailwindcss/vite`) with `@tailwindcss/typography` for rendered Markdown, `astro-icon` (Lucide), `@astrojs/sitemap`, `@astrojs/rss`.

**Pages:** `src/pages/index.astro` (home; project and founder copy lives as arrays at the top), `blog/`, `guides/`, `topics/`, `404.astro`, `rss.xml.ts`, `robots.txt.ts`. Output uses `build.format: 'file'` and `trailingSlash: 'never'`, so `/blog/x` is `dist/blog/x.html`.

**Layouts:** `Layout.astro` owns per-page meta (title, description, canonical, Open Graph, JSON-LD). `Article.astro` renders posts and guides, `Listing.astro` the index and topic pages.

**Design:** based on the Meridian marketing site (`~/dev/rev/meridian-site`): light stone palette, Inter body, Source Serif 4 headings, tokens as `--color-*` in `@theme` in `src/styles/global.css`. The accent is Revanite teal (`--color-accent`, a darker cut of the logo cyan `--color-brand`). Use the tokens, not hard-coded colours. This replaces the earlier "Sharp Contrast" dark theme in `design-doc.md`.

**Assets:** static files in `public/` (absolute URLs); partner logos in `src/assets/images/partners/` are optimised by `astro:assets` on the home page. `unused-assets/` is not imported.

**Legacy:** the previous React/Vite SPA has been removed. `tsconfig.json` still excludes its old paths; `src/vite-env.d.ts` is left from it.
