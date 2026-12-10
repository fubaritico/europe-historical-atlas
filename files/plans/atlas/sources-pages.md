# The Sources pages — generated from the base, at any volume

> ATLAS-617. Prepared on 2026-12-09 with the dev: _"everything must be automated"_ · _"we are at four maps already, and
> there will be many"_ · _"will it hold the volume"_. The pages and how they are read: `scenarii/s18-the-sources-pages.md`.
> How professionals present sources, and the measures of the base: the ticket's comments of 2026-12-09. This file is
> the plan of the generation. Rewritten the same day: its first version handed the dev six decisions that were mine.

## 1. The rule

**Nothing is written by hand.** A page exists because data exists: the historian exports the base, the build makes
every page. A new map online adds its pages with no gesture; a date with sheets and no map says « en cours » by itself.

## 2. The volume — today, and where it goes

| | today (4 maps) | at 20 centuries | with intermediate dates (~40) |
| --- | --- | --- | --- |
| city sheets | 36 900 | ~200 000 | ~400 000 |
| the export, one file | **59.6 MB** | ~300 MB | ~600 MB |
| sovereigns' and direct vassals' pages (190–570 a year, counted in the export) | ~1 600 | ~8 000 | ~16 000 |
| works' pages | ~1 760 | several thousand (works are shared by the years) | — |

**Three things break on the way, in this order:**

1. **The export as one file — soon.** `content/cartographer.json` is 59.6 MB; GitHub warns past 50 MB and **refuses a
   file past 100 MB**: two more full maps and the historian's push is refused. Every export also rewrites the whole
   file into the repository's history. **Severity: blocking within two maps.** Remedy, step 1 below: one file a year.
2. **The build redoing everything.** Pre-rendering every page at every build grows with every map. Remedy: a year
   whose content did not change is not generated again (step 3).
3. **A list too long for a page.** The kingdom of Germany under the Empire in 1400 is 3 256 cities under one direct
   vassal. Remedy: automatic pages (step 2).

What does not grow: a page's size (bounded by rule), the reader's path (the same four levels at 4 maps or 40).

## 3. The chain, each link automatic

```
the CMS ──export──▶ content/years/<year>.json + content/sources.json ──index──▶ a year's index ──pages──▶ the site
 (historian)          one file a year, a source written once            (cached by the year's hash)   (only what changed)
```

**Step 1 — the export, one file a year (format 13).** `pnpm export:content` writes `content/years/1100.json` (that
year's sheets and events), and `content/sources.json` — **each source once** (title, author, publisher, year, nature,
licence, address, what it repeats), a testimony naming it by its id; today a source is copied into each of its
testimonies. **The hierarchical links are exported with their sources** (`content/links.json`: every link, effective or
homage alone, its lines, and the titles it names), and each title of a city's chain carries its id — so a step of a
chain finds the links, and the proofs, between its two titles. **No country nor region of today** (the dev, 2026-12-09
at night: the chain of the time is what situates a city; the first version of this plan, mine, asked for a ground of
present borders). A
year's file changes only when that year changes: small diffs, no file near 100 MB (the largest year ~15 MB, measured
after the split). The Cartographer and the atlas read the year they show. The single file goes.

**Step 2 — the index of a year, pure and bounded.** `core/content/sourcesIndex`: from a year's file and the sources,
everything its pages show — the counters (proofs and deductions apart), the works ranked by the cities they prove and
the cut at 80 %, the tree sovereign → direct vassal → cities (from each sheet's chain; a chain that stops short of a
sovereign filed under its last title, said unknown), the contradictions (computed: two holders for one place), the
state of each date (online / sheets without a map / nothing). **The bounds are rules of the index, not of the pages**:
a list over 200 cities is cut into pages by the alphabet; a page's weight has a budget, and the build fails past it.
Tested with literals, the five levels.

**Step 3 — the pages, a year at a time, kept when unchanged.** Each year's pages are generated from its index into the
site's output, **stamped with the hash of what they were made from** (the year's file, the sources it names, the
templates' version) — the pattern of `bake:year` and its `year.ready.bin`. A year whose stamp matches is copied from
the cache (locally, a folder; in the CI, a cache keyed by the stamp). The work pages are stamped per work the same way.
So a build after one map's correction regenerates one year, whatever the number of maps.

**Step 4 — the checks, in the build.** No orphan: every link of a generated page resolves. The counts on the pages
equal the counts of the base's export. No page over its budget. The search file of a year (its cities' names and where
each lives) under its budget. Any failure fails the build and names the page.

**Step 5 — the search.** One small file a year — the cities' names and their page — fetched when the reader types
(~13 700 names for 1100, a few hundred kB). Never one file for all the years.

## 4. How the pages are rendered — measured on 2026-12-10: React Router

Two ways to write a page's HTML, and the choice is a measure, not a taste:

| way | for | against |
| --- | --- | --- |
| **React Router's pre-rendering** (what the site uses for its four pages) | one way for the whole site; a click between pages loads a small data file | renders **every** page at every build — no per-year cache of its own; its time per page is unknown at 2 300 pages |
| **our own generation per year** (the `ui` components rendered to HTML by a build script, as `bake:` does for the map's files) | per-year cache by construction; scales to 40 dates | a second way to make pages; a click between two source pages is a plain page load |

**First gesture of the build**: generate 1100's pages both ways and time them. Under ~10 ms a page, React Router holds
to 20 centuries with the CI's cache of its output; over, our own generation per year. Decided on the figure.

**Measured on 2026-12-10**, on the 213 pages of cities of 1100 (a throwaway route and a throwaway script, both removed;
the same markup both ways: a line a city, unfolding on its proofs with their quotations):

| | time | a page | the 213 pages |
| --- | --- | --- | --- |
| our own generation (`renderToStaticMarkup`) | 0.22 s, after 0.3 s to read and index the year | **1 ms** | 7.8 MB of HTML |
| React Router's pre-rendering | 1.35 s more than the site's build without them (1.4 s) | **~6 ms** | 20.6 MB of HTML and 8.5 MB of `.data` |

**Decided on the figure, as written: React Router** — under 10 ms a page, so the whole site keeps one way to make a
page, its bar and its links. At 40 dates and ~600 pages a date, a build spends about two and a half minutes on them.

**What it costs, known**: a page ships its data twice — in its HTML and again for React to take the page over — so the
same page weighs 2.6 times our own HTML: the fullest page (200 cities and every proof) about 600 kB before
compression. **The way out if it bites, already measured**: the pages of cities alone made by our own generation per
year (1 ms a page, the per-year cache with it), the rest of the site unchanged. Step 3's stamp then applies to those
pages only; until then a year untouched is rendered again at each build — two and a half minutes at the worst, no
cache needed.

## 5. The order

> **An epic since 2026-12-09** (the dev: _"the Sources section becomes an epic, it has to be laid piece by piece"_):
> ATLAS-617, its pieces CMS-676 (the export a file a year), CORE-677 (the index), ATLAS-678 (the generation and its
> checks), then the pages — ATLAS-679 the dates, 680 a year, 681 its works, 682 its cities, 683 its contradictions,
> 684 its vassals, 685 a work, 686 the search, 687 from the map. Progress is read on the board.

1. The export in one file a year, format 13 — the Cartographer's and the atlas's readers follow; the historian runs it.
   **First, because the 100 MB wall is near whatever happens to the pages.**
2. `sourcesIndex` and its bounds.
3. The measure of § 4 on 1100, then the generation and its cache.
4. The components (`ui`, a story each) and the pages of `s18`, the phone, the checks of step 4.
5. The link « ses sources » from the atlas's city panel.

## 6. What stays outside this plan

- **A page per city across the centuries** — the natural next step; 18 900 places today, so it waits for the cache of
  step 3 to be proven.
- **The export out of the repository** (a data store read at the build) — when even a year's file weighs too much in the
  history; not before 20 maps at today's rate.
- **The why of an uncertain zone** — not stored; the zone and its kind are shown, the why with DESIGN-262.
