# The Sources pages — what Claude Design drew, where each piece comes from, how it is built

> ATLAS-617, prepared on 2026-12-09 at the dev's request (*« comment templater la page source … quels appels on fait,
> comment on rassemble tout ça dans la page »*). Plates: lot B, 17 and 26 (the stack of dates), 36 and 37 (a year),
> 38 and 39 (a work); the stack's construction in `files/resources/claude-design/atlas-html/planches-lot-b/`
> `SiteSourcesB.dc.html` and `PhoneSourcesB.dc.html` — **the year's and the work's pages exist as PNG only**.
> The routes are already decided in `site-routing.md` § 4.3. Measures below taken on the export of 2026-12-09.

## 1. The three pages, as drawn

| page | path | what it holds, top to bottom |
| --- | --- | --- |
| **the stack of dates** (17, 26) | `/sources` | title band « Les sources » · crumb · a lead in italics · **« Le fond, commun à toutes les années »**: GEBCO, Natural Earth, the three faces, each with its licence pill · **« Date par date »**: a vertical line, one capsule per date — a **century's date large**, an **intermediate date small**, hooked under its century (1110 under 1100) · beside each, its **state** in small capitals and one line · a note (« à terme une vingtaine de dates ») · the legend of the signs (déplier, le texte en ligne, voir sur la carte, pointillé = une page du site) |
| **a year** (36, 37) | `/sources/1100` | title « L'année 1100 » · crumb · ‹ 1000 · **1100** · 1200 › · one sentence · **four counters** (villes, témoignages, sources, événements) · an anchor bar (frontières · vassaux · villes · événements · incertitudes) · **a filter**: nature of the source (toutes, encyclopédie, ouvrage savant, document d'époque, atlas d'historien, base collaborative), licence (libres seulement), a search field · five sections: **Frontières** (the works the map was drawn from, each with its nature, its licence and **calque / référence**) · **Vassaux** (who answers to whom, the contested links with their sources, « voir sur la carte ») · **Villes** (grouped by **country of today, then region**, each folding open; a city: its holder and its sources) · « les sources les plus citées de l'année » · **Événements** (date, name, its source) · **Incertitudes** (each zone: hatching or blur, the why, « voir sur la carte ») · back to all the dates, the previous and next year |
| **a work** (38, 39) | `/sources/oeuvre/<slug>` | title « Une source » · crumb Atlas › Sources › 1100 › Šišić 1925 · author, title, translation of the title, publisher, year · nature and licence pills, « lire l'ouvrage sur archive.org » · **Reprise par** (who copies it) · **Sert les années** (capsules) · **Ce qu'elle prouve** (47 villes, 11 régions, 52 témoignages, 4 contredits) · a filter (tout · contredits, a place) · **« Ce qu'elle affirme, lieu par lieu »**: grouped by region, each line the place, what it says, the page, **the quotation in its language** to fold open, and the red mark « contredit par … » |

**How the years are told apart** (the dev's question): on the stack, by **state** — *publiée* (a dark capsule, a full
dot, its page opens), *en cours* (a parchment capsule, an empty dot, one line on where it stands, no page yet), *à venir*
(an outlined capsule in italics, nothing behind it) — and by **rank**, a century's date large, an intermediate date small
under its century. On a year's page, by the ‹ › around the date and the crumb. A work serves several years: its
capsules say which.

## 2. Where each piece comes from — and the three gaps

| piece | source today | measured | gap |
| --- | --- | --- | --- |
| the dates published | `years/index.json` (`years`) | 1100–1400 | — |
| a date *en cours* and its line | nothing | 1000, 1500 have sheets in the base (190 for 1500) | **gap 1**: a small editorial file, `years/plan.json` — each date, its state, its line, fr and en |
| the common ground | the credits the site already writes (`SiteFooter`, About) | — | the list written once in `ui`, read by both |
| a year's counters | the export, `content/cartographer.json` | 1100: 13 705 sheets, 19 346 testimonies, 5 194 sources; 1400: 10 307, 22 651, 1 927 | — |
| a source's nature and licence | the CMS (`sources.kind`, `sources.licence`) | nature on every source; licence on 80 % (1 103 without → « licence à préciser », as on 38) | **gap 2**: the export writes neither — its format moves to 11 |
| « reprise par » | the CMS (`sources.copyOf`) | — | in gap 2 |
| a city's country and region of today | the CMS (`places.country_name`, `region_name`) | 89 % of 1100's sheets have both | in gap 2; the rest under « lieu sans région », said |
| the page, apart from « where » | `testimonies[].where` holds it in free text (« ch. XII, p. 385 ») | — | shown as written; no field split now |
| a contradiction (the red mark) | computed: two testimonies of one place and one year naming two holders | — | computed at the build — *concordance*, never typed |
| the map's works (Frontières) with calque / référence | `years/<y>/polities.json` `sources` names the outlines' sources and their licence; calque / référence lives on **ATLAS-152** (the board) | 1100: Cliopatria, Natural Earth, GISCO … | **gap 3**: a file per year, `years/<y>/provenance.json` — the works read for the drawing, their role (calque / référence), their licence — filled from ATLAS-152 |
| the vassals and their contested links | the export's `chain` on each city (the holder and his suzerains) | — | the links themselves with their sources are not exported — first cut: the chains, the contested ones later (CARTO-588's data) |
| the events | the export's `events` (`sources` on each) | 11 in 1100 | — |
| the uncertainties | the year's overlaps (`overlaps.json`, built) | 1100: 26 pieces | the *why* of each zone is not stored — first cut: the zone and its kind (hatching / blur), the why with DESIGN-262 |

## 3. The calls — none at runtime

The site has no server (`ssr: false`, `prerender: true`, decision R-2). So **every call is made at the build**:

1. **The CMS → the export** — the historian's chain, unchanged (`pnpm export:content`), its format moved to 11 (gap 2).
2. **The export → the site's build** — one reader in `core` (pure, tested with literals), `content/sourcesIndex`: from
   the export it makes, once per build, the index the pages need — the years and their counters, the works and what
   each proves, the cities by country and region, the contradictions.
3. **The build → the pages** — React Router's own: a `loader` per route reads the index at the build; `prerender`
   lists the paths (every published year, every work). React Router writes beside each page its data file
   (`<page>.data`, read in `@react-router/dev` 8, `createDataRequest`), so a click from one source page to another loads
   that file, never the 20 MB export.
4. **Folding open a region** — the only fetch in the page: a region's cities and testimonies are **a static file written
   at the build** (a resource route, pre-rendered like a page), fetched when the reader opens it.

**TanStack Query, or something else?** Not now. What it brings — a cache, de-duplication, retries, refetching — serves
data that changes while the page is open, from a live API. Here everything is a file written at the build: React
Router's loaders and its `useFetcher` cover the pages and the regions, with no dependency added. **It becomes worth it**
the day the site reads live data — the atlas's agent (ATLAS-557), or the CMS online (CMS-228). Said so it is not added
by habit.

## 4. The weight — why a year cannot be one page of HTML

1100's sheets weigh **19.8 MB** in the export, 1400's **21.6 MB**. A year's page holding every testimony would be
several megabytes of HTML. So:

- **in the page's HTML**: everything above the cities, and the cities' tree — countries, regions, **every city's name
  and holder** (what a search engine should find; about 13 700 short lines for 1100, to measure);
- **folded, fetched on opening**: a region's testimonies — sources, pages, quotations — one file per region and year.

A work's page holds its own testimonies whole (Šišić: 52); a work cited thousands of times — Wikipedia — is the case
to measure (decision D-3).

## 5. Decisions for the dev

| # | question | recommended | why |
| --- | --- | --- | --- |
| D-1 | the states and lines of the stack: `years/plan.json`, written by hand | yes, in the repository, fr and en | the export does not know what is « en cours »; one file, read at the build |
| D-2 | the export at version 11: nature, licence, `copyOf` of each source, country and region of each place | yes — my code, the historian runs it | the year's filter and the work's pills cannot be drawn without |
| D-3 | **a page for every source**, or only for works | **only works**: a page per source of nature *ouvrage savant, document d'époque, atlas d'historien, base collaborative* (~1 760); an encyclopedia's article is listed under its city, with its link, no page | 6 367 encyclopedia articles would make 6 367 thin pages; the plate's work is a book |
| D-4 | the map's works (Frontières) and their calque / référence: `years/<y>/provenance.json` | yes, filled from ATLAS-152 — by the historian (`/create-data-mention` writes it from now on) | the board is not data a build can read |
| D-5 | the slug of a work: « sisic-1925 » (author's name, year) | yes, unique by a suffix when two collide | short, readable, stable while the title is corrected |
| D-6 | the vassals and the uncertainties: a first cut (chains; zones and their kind), the rest later | yes | the full data comes with CARTO-588 and DESIGN-262 |

## 6. The order of the work, once D-1 to D-6 are settled

1. The export at version 11 (CMS, `toContentCity`, `toContent`) — tests; the historian told, he exports.
2. `core/content/sourcesIndex` — the index from the export: counters, works, regions, contradictions — tests with
   literals (the 5 levels).
3. The components in `ui`, each with its story (`/story`): `DateStack` (the stack, its capsules and states), `YearCounters`,
   `SourceFilter`, `SourceLine` (author, title, pills), `RegionFold`, `Testimony` (quotation folded), `ContradictionMark`.
   Their look from the lot B HTML (`SiteSourcesB.dc.html`: `.pile`, `.yrow`, `.ycap.wip/.todo`, `.st`, `.pill.nat/.lic/
   .calque/.ref`, `.src`, `.legend`), never its markup.
4. The routes: `/sources` (fills `routes/sources.tsx`), `/sources/:year`, `/sources/oeuvre/:slug`, the regions' resource
   route; `prerender` lists the paths; the build's time and weight measured (1100 and 1400).
5. The phone (26, 37, 39), then the ticket's criteria walked in the built site (`pnpm preview:site`).

**Glossary**: *pile des dates*, *date intermédiaire*, *état d'une date*, *page d'une œuvre* added on 2026-12-09.
