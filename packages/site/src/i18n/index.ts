import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link SITE_MESSAGES}.
 *
 * Its messages — none takes a value but those of the pages of sources, said with each:
 * - `atlasTitle`, `sourcesTitle`, `contributeTitle`, `aboutTitle`, `legalTitle` — each page's title, its heading and its tab's name.
 * - `atlasTab`, `sourcesTab`, `contributeTab`, `aboutTab`, `legalTab` — each page's name in the browser's tab.
 * - `openAtlas` — the link from the Atlas page to the map (plate 16's « Ouvrir l'atlas »).
 * - `atlasLettering` — the Atlas page's title as it is drawn, its « A » written « λ » (lot B, plate 16).
 * - `atlasLead` — the italic paragraph under the Atlas page's title.
 * - `atlasImageAlt` — what the still of the map shows, for a reader who cannot see it.
 * - `howItIsMade` — the light button-link from the Atlas page to the About page.
 * - `seenTitle`, `legendTitle`, `unseenTitle` — the Atlas page's three section headings.
 * - `seenBody` — the first paragraph of « Ce que l'on voit ».
 * - `controlsTitle`, `ctl<Theme>Title`, `ctl<Theme>Body` — « Les commandes », told by theme in prose (the dev,
 *   2026-12-03: « pas de tableau, on explique »): `Navigation`, `Territory`, `Century`, `Event`.
 * - `legend<Sign>Term`, `legend<Sign>Line` — the legend's signs, a term and a line each, the map's own drawings (the
 *   dev, 2026-12-03): the events' icons `Swords`, `Siege`, `Conquest`, `Crown`, `Tomb`, `Council`, `Bishopric`, `Pin`,
 *   then the cities' marks `Capital`, `LargeCity`, `City`.
 * - `unseenBody`, `unseenLink` — « Ce que l'on ne voit pas encore », and the words of its link to the Sources page.
 * - `errorTitle`, `errorBody` — what a page that failed to render says in its place.
 * - the pages of sources (ATLAS-678): `sourcesIntro`, `sourcesDatesTitle`, `sourcesDatesNote` — the page of the dates;
 *   `sourcesCounters` (`cities`, `proofs`, `deductions`, `sources`), `sourcesDateUnderWay` (`cities`),
 *   `sourcesDateToCome` — a date's line; `sourcesYearTitle`, `sourcesYearTab` (`year`), `sourcesAllDates`, `sourcesSeeMap` (`year`) — a year's
 *   page; `sourcesSovereignsTitle`, `sourcesUnplacedTitle`, `sourcesUnplacedNote`, `sourcesNoHolderTitle`,
 *   `sourcesNoHolderNote`, `sourcesCityCount` (`cities`) — the year's tree; `sourcesWorksTitle`, `sourcesWorksNote`,
 *   `sourcesWorkProves` (`cities`) — its works; `sourcesContradictionsTitle`, `sourcesContradictions` (`count`);
 *   `sourcesCitiesTitle`, `sourcesCitiesTab` (`name`, `year`), `sourcesVassalsTitle`, `sourcesOwnCitiesTitle`,
 *   `sourcesPagesLabel`, `sourcesTrailLabel`, `sourcesNoCity` — a page of cities; `sourcesLineSources` (`sources`),
 *   `sourcesDeduced`, `sourcesDivergent`, `sourcesContradicted`, `sourcesDeduction` — a city's line and its proofs;
 *   `sourcesAllWorks`, `sourcesWorksPageTitle`, `sourcesWorksPageTab` (`year`), `sourcesWorksLead` (`head`),
 *   `sourcesPrimaryTitle`, `sourcesScholarlyTitle`, `sourcesTertiaryTitle`, `sourcesUnfiledTitle`, `sourcesArticles`
 *   (`named`), `sourcesHeadMark`, `sourcesReadOnline` — a year's bibliography; `sourcesAllContradictions`,
 *   `sourcesContradictionsPageTitle`, `sourcesContradictionsPageTab` (`year`), `sourcesContradictionsLead`,
 *   `sourcesNoContradiction` — a year's contradictions; `sourcesLinksTitle`, `sourcesLinksCount` (`count`),
 *   `sourcesAllVassals`, `sourcesVassalsPageTitle`, `sourcesVassalsPageTab` (`year`), `sourcesVassalsLead`,
 *   `sourcesAnswersToNoOne`, `sourcesHomage`, `sourcesContested`, `sourcesNoSourceYet`, `sourcesNoLink`,
 *   `sourcesAsWritten` (`name`) — who answers to whom in a year; `sourcesWorkTab` (`title`),
 *   `sourcesWorkYearsTitle`, `sourcesWorkCounters` (`cities`, `proofs`, `deductions`), `sourcesKind<Kind>` and
 *   `sourcesLicence<Licence>` — a kind and a licence of the format, said, with `Unfiled` for one not filed — a work's
 *   page.
 */
export type SiteMessageKey = keyof typeof en

/** {@link SiteMessageKey}, in French and English. */
export const SITE_MESSAGES: Catalogue<SiteMessageKey> = { fr, en }
