#!/usr/bin/env bash
# Boundary builds for the release rule: builds the site as of each release edge and asserts which
# Advent of Gemara days are released, how many calendar days are locked, and whether the banner shows.
# An unreleased day is built as a hidden page (shown only with ?preview=true, src/lib/preview.ts):
# noindexed, never linked or in the sitemap, and its title appears nowhere but its own page.
set -euo pipefail
cd "$(dirname "$0")/.."

BANNER='24 days of workshops and puzzles, December 1 to 24'
fail=0
no() { echo "FAIL $when: $*"; fail=1; }

# check <build date> <banner: on|off> <locked days> <day pages that must exist> -- <that must not>
check() {
  when=$1; local banner=$2 locked=$3; shift 3
  BUILD_DATE=$when npm run build > /dev/null
  local want=1 page
  for page in "$@"; do
    if [[ $page == -- ]]; then want=0; continue; fi
    if [[ ! -f dist/guides/$page.html ]]; then no "$page missing"; continue; fi
    local hidden=0; grep -q 'data-preview-notice' "dist/guides/$page.html" && hidden=1
    if (( want && hidden )); then no "released $page is still hidden"; fi
    if (( ! want && ! hidden )); then no "$page is not hidden before its release"; fi
    if (( ! want )) && ! grep -qF '<meta name="robots" content="noindex"' "dist/guides/$page.html"; then no "hidden $page is not noindex"; fi
    # Days are reached only through the series calendar, never listed as guides of their own.
    if grep -qE "/guides/$page[\"<]" dist/index.html dist/guides.html dist/topics/*.html; then no "$page is listed as a guide"; fi
    if (( ! want )) && { grep -qF "/guides/$page<" dist/sitemap-0.xml || grep -rqF "href=\"/guides/$page\"" dist; }; then
      no "unreleased $page is linked or in the sitemap"
    fi
    # A locked day's title must not appear anywhere in the build but its own hidden page.
    # Advent days live in src/content/advent/day-N/index.yaml; other guides are Markdown.
    local src=src/content/guides/$page.md
    [[ -f $src ]] || src=src/content/advent/${page#advent-of-gemara-}/index.yaml
    local title; title=$(sed -n 's/^title: *"\(.*\)"$/\1/p' "$src")
    [[ -n $title ]] || no "no quoted title: in $src"
    if (( ! want )) && grep -rlF "$title" dist | grep -vqx "dist/guides/$page.html"; then no "locked $page title \"$title\" is in the build"; fi
  done
  # The intro and its calendar are live the whole time; locked days show only their date.
  [[ -f dist/guides/advent-of-gemara.html ]] || no "the intro /guides/advent-of-gemara is missing"
  local n; n=$(grep -o 'data-locked' dist/guides/advent-of-gemara.html | wc -l | tr -d ' ')
  (( n == locked )) || no "$n locked days on the calendar, expected $locked"
  if [[ $banner == on ]]; then grep -qF "$BANNER" dist/index.html || no "homepage banner missing"
  else ! grep -qF "$BANNER" dist/index.html || no "homepage banner still up"; fi
  ./scripts/check-links.sh > /dev/null || no "broken internal links (run scripts/check-links.sh)"
  echo "checked $when"
}

check 2026-11-30T05:00Z on 24 -- advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-01T04:59Z on 24 -- advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-01T05:00Z on 23 advent-of-gemara-day-1 -- advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-02T04:59Z on 23 advent-of-gemara-day-1 -- advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-02T05:00Z on 22 advent-of-gemara-day-1 advent-of-gemara-day-2 -- advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-03T04:59Z on 22 advent-of-gemara-day-1 advent-of-gemara-day-2 -- advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-03T05:00Z on 21 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 -- advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-04T04:59Z on 21 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 -- advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-04T05:00Z on 20 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 -- advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-05T04:59Z on 20 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 -- advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-05T05:00Z on 19 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 -- advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-06T04:59Z on 19 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 -- advent-of-gemara-day-6 advent-of-gemara-day-7
check 2026-12-06T05:00Z on 18 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 -- advent-of-gemara-day-7
check 2026-12-07T04:59Z on 18 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 -- advent-of-gemara-day-7
check 2026-12-07T05:00Z on 17 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7
# Days 11-24 are not written yet, so they stay locked; update these counts as days are added.
check 2026-12-24T05:00Z on 14 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7 advent-of-gemara-day-8 advent-of-gemara-day-9 advent-of-gemara-day-10
check 2026-12-25T05:00Z on 14 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7 advent-of-gemara-day-8 advent-of-gemara-day-9 advent-of-gemara-day-10
check 2027-01-02T04:59Z on 14 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7 advent-of-gemara-day-8 advent-of-gemara-day-9 advent-of-gemara-day-10
check 2027-01-02T05:00Z off 14 advent-of-gemara-day-1 advent-of-gemara-day-2 advent-of-gemara-day-3 advent-of-gemara-day-4 advent-of-gemara-day-5 advent-of-gemara-day-6 advent-of-gemara-day-7 advent-of-gemara-day-8 advent-of-gemara-day-9 advent-of-gemara-day-10

exit $fail
