# 18 — The Sources pages

> [Index](s00-index.md) · **the site around the atlas** (ATLAS-617), written 2026-12-09 from the dev's brief: _"it must
> be as digestible as possible, easy to read"_, and _"everything must be automated"_. **Built as plain markup on 2026-12-10** (ATLAS-678: the dates, a year, its cities, its works, its contradictions, its links, a work); the search, a city's chain step by step, a work place by place and the plates' styling are not. Plates of lot B: 17
> and 26 (the dates), 36 and 37 (a year), 38 and 39 (a work) — the year's plate nests three folds in one page; these
> scenarios replace it by short pages, each with its address, and **one fold only: a city, on its proofs**. The pages of
> the works of a year, of a sovereign, of a direct vassal, of the contradictions and of the vassals have no plate: built
> from the pieces of plates 36 and 38. How they are generated: `../sources-pages.md`.
>
> **The cities are filed by the hierarchical chain of their time, never by today's countries** (the dev, 2026-12-09 at
> night: _"it is the hierarchical chain that helps to situate — Carcassonne, the viscounty of Carcassonne, which
> depends on the county of Toulouse, which depends on the king of France"_ · _"the names of the time are very good"_).
> The first version of these scenarios filed them by country and region of today (« Croatie › Šibenik-Knin »): mine,
> never his, and it asked the export for a ground of present borders the base does not have. The tree is **the
> sovereign, then its direct vassals, then the cities**; the search by name is how a reader who knows only « Knin »
> finds it.
>
> **The words**: a _proof_ is a testimony read in a source, with its page and its quotation; a _deduction_ is a holder
> taken from the city's district and never read — said as such, never counted as a proof.

## The dates

```gherkin
Scenario: the stack of dates
  Given the site open
  When I choose « Sources » in the site's bar
  Then the page « Les sources » shows the common ground with each licence, then one capsule per date on a vertical line
  And a century's date is large, an intermediate date small under its century

Scenario: a published date
  Given the map of 1100 is online
  Then its capsule is dark, and beside it: its cities, its proofs, its deductions apart, its works, its events
  When I click it
  Then the page of the year 1100 opens

Scenario: a date under way
  Given the base holds 190 cities for 1500 and its map is not online
  Then its capsule is light and is no link, and beside it reads « 190 villes saisies, carte en préparation »

Scenario: a date to come
  Given nothing exists for 1700
  Then its capsule is outlined, in italics, « à venir », and is no link
```

## A year — a summary

```gherkin
Scenario: the year at a glance
  Given the page of the year 1100
  Then I read, in one screen: « ‹ 1000 · 1100 · 1200 › », the counters — proofs and deductions apart — and the anchors
  And seven short blocks follow: Frontières, Ouvrages, Villes, Contradictions, Vassaux, Événements, Incertitudes
  And a block too long for the page shows its first lines and a link « tout voir »

Scenario: what the map was drawn from
  Then « Frontières » lists every source of the outlines, each with its licence and « calque » or « référence »

Scenario: the works of the year
  When I follow « tous les ouvrages »
  Then the year's bibliography opens: the documents of the period, then the scholars' works, then the encyclopedias
  And a sentence at its head says how the first ones were chosen — those that carry 80 % of the year's proofs
  And each line gives the number of cities the work proves, and leads to the work's page

Scenario: filtering the works
  When I choose « document d'époque », or « libres seulement »
  Then only those works remain, and the count beside each filter follows

Scenario: an encyclopedia is one line
  Then « Wikipédia » is a single line — « 4 721 articles » — leading to its page
```

## The cities

```gherkin
Scenario: from the year to a city, by the tree
  Given the Empire holds more cities in 1400 than a page lists
  When I choose « Saint-Empire romain germanique » in the list of sovereigns
  Then its page lists the cities it holds itself, then its direct vassals with their number of cities
  When I choose « royaume de Germanie », which holds more than a page too
  Then its page lists its own cities, then its direct vassals — the tree goes as deep as the volume asks
  When I choose « duché de Bavière », whose cities fit a page
  Then its page lists all its cities, those of its vassals with them, one line each: the name, the chain from the holder up, the number of sources

Scenario: a sovereign whose cities fit a page
  Given the kingdom of Denmark holds 52 cities in 1500
  Then its page lists them all, and no page of a vassal exists under it

Scenario: a city's chain, each step with its proof
  When I open « Carcassonne »
  Then its chain reads from its holder up — « vicomté de Carcassonne › comté de Toulouse › royaume de France »
  And under each step, the sources that say this title answers to that one, each with its page and its quotation
  And a step no source says yet reads « saisi sans source »

Scenario: a chain that does not reach a sovereign
  Given a city whose chain stops at a title no link places under another
  Then it is filed under that title, in the list « on ne sait pas de qui ils relèvent », after the sovereigns
  And nothing presents that title as a sovereign

Scenario: a city two readings place under two lords
  Given a city whose chain has two readings
  Then it is filed under the reading the map shows, its line marked « lecture divergente », the other reading on its line
  And it is listed in the contradictions

Scenario: a city without a holder
  Given a city whose sheet names no holder
  Then it is filed in the year's list « sans détenteur », never under a sovereign

Scenario: a city's proofs
  When I open « Knin »
  Then under it, each proof: the author, the title, the page, the nature of the source, and the quotation in its language
  And « voir sur la carte » opens the atlas on Knin in 1100
  When I click a title
  Then the page of that work opens

Scenario: searching a city
  Given any page of the year 1100
  When I type « Knin » in the search field and choose it
  Then the page it is filed on opens, Knin unfolded

Scenario: the search finds nothing
  When I type a name no city of 1100 bears
  Then it reads « Aucune ville de ce nom en 1100 », and, when the city exists at another date, a link to that date

Scenario: coming from the map
  Given the atlas on 1100, the detail of Knin open
  When I choose « ses sources »
  Then the page it is filed on opens, Knin unfolded

Scenario: a deduced city
  Given a city whose holder was taken from its district and never read
  Then its line bears « déduit », and opened it reads « déduit de son district, jamais lu », with no quotation
  And it is counted in the deductions, never in the proofs

Scenario: a long list
  Given the kingdom of Germany under the Empire in 1400, 3 256 cities
  Then its list is cut into pages by the alphabet, each page's range said — nothing is left out

Scenario: changing the year, keeping the place
  Given the page of the kingdom of Croatia in 1100
  When I click « 1200 › »
  Then the page of the kingdom of Croatia in 1200 opens
  And when that territory holds no city at that date, the page says so and offers the year's page
```

## The disagreements, the vassals

```gherkin
Scenario: where the sources disagree
  When I follow « toutes les contradictions » on the year's page
  Then each city two sources give to two holders is listed, the two readings side by side, each with its source
  And nothing says which is right
  And « voir sur la carte » opens the atlas on the hatched ground

Scenario: who answers to whom
  When I follow « tous les vassaux »
  Then each link reads « X relève de Y », with the sources of the link, a contested link marked
```

## A work

```gherkin
Scenario: the page of a work
  Given the page of Šišić 1925
  Then I read its author, title, publisher and year, its nature and licence, « lire en ligne », who repeats it
  And the years it serves, as capsules, and what it proves: cities, proofs, deductions, contradicted
  When I choose the capsule 1100
  Then what it asserts in 1100 is listed place by place, by sovereign, each with its page and its quotation
  And a red mark where another source says otherwise, that source named

Scenario: an encyclopedia's page
  Given the page of Wikipédia
  Then its articles are reached by year, then by sovereign, each with its link — never one page per article
```

## Reading anywhere

```gherkin
Scenario: on a phone
  Then every page is one column, the search at the top (plates 26, 37, 39)

Scenario: without scripts
  Given a browser with JavaScript off
  Then every page reads whole and a city still unfolds
  And only the search is missing: the list of sovereigns stands in for it

Scenario: a page sent to someone
  Given the address of a vassal's page ending in « #knin »
  When someone opens it
  Then the page opens on Knin, unfolded
```

## Generated, never kept by hand

```gherkin
Scenario: a new map comes online
  Given the historian exports the base and a year is added to the published years
  When the site is built
  Then the year's capsule turns dark, and its pages exist, with nothing written by hand

Scenario: a year untouched is not made again
  Given 1100's content has not changed since the last build
  Then its pages are taken from the last build, and only the years that changed are generated
```
