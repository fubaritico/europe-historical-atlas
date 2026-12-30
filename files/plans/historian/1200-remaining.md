# The map of 1200 — what remains (review of 2026-12-02)

> The dev, 2026-12-02: _"review the 1200 map and make me the inventory of what remains, to see whether we are aligned,
> whether we see the same thing"_ — then _"drawing first; afterwards we will go through your remaining points"_.
> Measured by the historian the same day, read-only: `cities:alerts --map 1200`, the registry and the shapes of
> `years/1200` against `years/1200-cliopatria`. Scripts and raw output on the archive disk,
> `/Volumes/Acer/atlas-historien/workspaces/find-sources/1200/toutes-zones/travail/revue-2026-12-02/`. Ticket: **CARTO-580**.
> **« from memory »** marks what no work has been read for yet: to be checked before it is entered or drawn.

**The state in the morning.** 515 territories in the registry, 372 drawn, 143 declared without a shape. 6 366 city sheets
of 1200, 1 041 in alert: 285 under a territory not in their chain, 116 with a chain cut short, 23 whose checked holder is
not drawn, 617 with no holder at all.

## Done on 2026-12-02 (pushed `2b4e2a86`, `02e56ea5`)

**The state in the evening**: 508 territories in the registry, 456 drawn; 6 446 sheets, **857 in alert — 87 % right**,
over the dev's bar of about 80 % (his rule of the day: a map passes at about 80 % of good cities).

- **The lords' enclaves of the Empire (point 5)**: tested on the dev's word, the discs welded after his look (« c'est
  mieux comme ça »); kept.
- **One chain per territory, the closest lord** (the dev's call): the 19 territories placed directly under the Empire moved
  under their lord or their king; Guelders under Brabant, as a county.
- **The Middle East (point 1)** — CARTO-619: researched (Le Strange 1905, Bosworth, Humphreys 1977), 80 sheets entered,
  ten territories assembled from Natural Earth's provinces; 19 territories from Cliopatria (India, Tibet, Africa, Shirvan,
  the Uyunids); the Ghurids brought back east of Iran; Antioch cut by its witness cities; Wrocław's land to Silesia.
- **Territories dead before 1200 out** (by Wikidata's dates): the Great Seljuks, the Hamdanids and six more; Halych and
  Volhynia one Galicia-Volhynia; one patriarchate of Aquileia.
- **The frames gone before 1200** (Franconia, the marches of Verona and Tuscany, Lower Lorraine, Romagna): each one's
  successor read, or none; their 29 vassals under the suzerain read, 22 links entered
  (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1200/cadres-disparus/`).
- **De facto and de jure, never confused** (the dev's rule): the map follows who holds and takes the taxes; the homage
  owed is noted apart (glossary, `/find-sources`); the base cannot tell them apart yet — CMS-620. Normandy and
  Aquitaine stay under England, Bohemia and Serbia unchanged.

**Left from point 1**: the Shirvan reduced to 479 km²; Maragha and al-Bira to draw by hand; Kerman given to the
Khwarazm on one reading of three; Gilan, Hadramawt, Najd and Cyrenaica without a holder read; Quhistan (Nizaris) and
Jableh to check; three straight cuts around Antioch, to redraw along the relief if they show. **Left from point 2**:
Przemyśl, Sanok, Czerwień and Polonne (Roman's) still under Hungary, Sandomierz and Kiev.

## A. The drawing — first, by the dev's call

### 1. The sovereigns with no shape (32) — the dev on CARTO-580, 2026-12-01: _"finish the last countries to complete the map, Middle East and India; take them from the Cliopatria copy of 1200"_

**To draw, from `1200-cliopatria`** (accepted by the dev, 2026-12-02):

| zone | territories |
| --- | --- |
| India | Ghurids, Gahadavala, Chauhan, Chaulukya, Paramara, Seuna, Kakatiya, Hoysala, Chola, Kashmir |
| Tibet | Tibetans |
| Africa | Ghana, Takrur, Kanem-Bornu, Makuria, Alodia, Zagwe |
| Near East | **Principality of Antioch** (the most visible gap), Shirvan, Uyunids, Ahmadilids of Maragha, lordship of al-Bira |
| Europe | Duchy of Wrocław, County of Pallars Sobirà |

**Not to take from Cliopatria — and what goes on their ground instead** (from memory, each to be read):

| Cliopatria's territory | why not | its ground today | what to draw there | research | cities |
| --- | --- | --- | --- | --- | --- |
| Great Seljuk Empire (≈ 1 025 000 km², Iran and Iraq) | ended 1194 (Toghrul III killed by the Khwarazmshah) | 6 % covered (Irbil, Ildeguzids, Georgia, Ahlat); **≈ 960 000 km² empty** | the **Abbasid caliphate** of al-Nasir (Iraq, Khuzestan) — **absent from the registry**; the **Khwarazmshahs** (Rayy, Hamadan, Isfahan since 1194; in the registry, check their shape); the Ildeguzids and the Ahmadilids (Azerbaijan); the Salghurids (Fars); the Hazaraspids (Luristan); the Nizaris (Alamut); Kerman | **yes** — the Iranian plateau in 1200 is a mosaic; one lot | the base has 41 sheets between 44° and 60° E (Azerbaijan), **none for Baghdad**; Tabriz, Ardabil, Maragha, Khoy, Ourmia, Marand, Ahar fall on empty land |
| Habbari dynasty (≈ 229 000 km², Sindh) | ended 1025 | empty | the **Soomras** (lower Sindh); the **Ghurids** in Multan and Uch | yes, short | none in the base |
| Hamdanid Emirates (≈ 80 000 km², Armenia) | ended in the 11th c. | **98 % covered** (Saltukids, Rum, Ildeguzids, Georgia, Byzantium, Ahlat) | nothing — drop it | no | 8, all held |
| Mahdids (≈ 91 000 km², drawn in Oman) | a Yemeni dynasty, ended 1174; misplaced by Cliopatria | empty | **Oman** — the Nabhanids (from memory) | yes, short | none |
| Lohara dynasty (≈ 227 000 km², Gilgit and the Hindu Kush) | ended 1171; a double of Kashmir | empty | local rulers of Gilgit and Badakhshan, or left blank (high mountains) — the dev's call | yes, short | none |
| Ayyubid Sultanate (≈ 2 145 000 km²) | a double of the « Sultanat ayyoubide » already drawn | 49 % covered; **empty**: Arabia (≈ 816 000 km²), **Cyrenaica** (≈ 169 000), Egypt's western desert (≈ 67 000), a strip of Iraq (≈ 25 000) | **Ayyubid Yemen** (al-Mu'izz Isma'il); the **Hejaz** of the sharifs of Mecca; Najd's tribes (blank or « peoples »); **Cyrenaica** — Barqa, Benghazi, Ajdabiya (held by no one in the base); the western desert to the Ayyubid sultanate | yes — Yemen, Hejaz, Cyrenaica | Barqa, Benghazi, Ajdabiya, Awjila, Ghadamès in the base with no holder |
| Brythons | not a territory; no shape | — | remove from the registry | no | — |
| Viking settlements (Hebrides) | not a territory | 100 % covered (Alba, Man) | remove from the registry | no | 2, held |

**Cities to add**: the base has **no sheet east of 60° E nor south of 20° N**. Proposed: none for India, Tibet and
Africa (outside the atlas's area of study — the dev's call), **the capitals only** for the Near East and Iran if their
names must show (Baghdad first).

### 2. The north-east — 23 red cities, their checked holder not drawn

Galicia-Volhynia of Roman Mstislavich (13), the Bagler kingdom in Norway (3), five Estonian lands — Ugaunia, Sakala,
Harjumaa, Saaremaa, Rävala (7).

### 3. Vassals declared without a shape (111) — the « third level », decided by the dev through the boxes

About 40 communes of Italy, 14 territories of the kingdom of Arles and of Provence (Savoy, Lyon, Vienne…), about 45 in
Germany (Fulda, Paderborn, Württemberg, Baden…).

### 4. Holes in the Empire — 3 072 km² in 13 pieces

Lunigiana (1 457 km², the bishopric of Luni not drawn), near Duisburg (449 km²), eleven pieces under 300 km².

### 5. The 191 lords' enclaves in the Empire — done 2026-12-02, see above

209 cities of the Empire are held by a lord drawn elsewhere. The copy that answers 191 of them is ready
(`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1200/enclaves-seigneurs/`, 0 broken shape) and waits on the dev's word; the
registry the dev saved on 2026-12-01 at 17:22 is carried into it first.

## B. The cities in the base

6. **617 cities with no holder**, 584 in the Empire — deduced from their read neighbours, « source requise », by script.
7. **Chains cut short**: Poland 62 (Sandomierz 34, Greater Poland 18, Opole 10), the Rus' 16, the British Isles 6
   (Chirk, Llangollen, Llandovery, Pilleth, Iona, Kintyre).
8. **About 75 cities outside the Empire under a territory not in their chain**: Anatolia (Rum, Cilicia, Byzantium), the
   Levant, Frisia.

## C. To be read in works

9. **The true reading of the Empire**, zone by zone — the costliest step; its cost said before it starts.
10. **Done from memory on 2026-11-30**: Galloway limited to Wigtownshire and Kirkcudbrightshire; Man under the kingdom
    of Man; the four Tees towns (Mickleton, Romaldkirk, Ovington, Yarm) given to the bishop of Durham.
11. **Already waiting**: the 14 territories the base puts under two suzerains; the Weimar-Orlamünde link; the 61 suzerains
    of the map that differ from the base; Lebus, Bosnia, Aquitaine.

## D. The dev's calls

12. A red camaïeu for the shires; Danish tints for Denmark's vassals; the Welsh March left to the kingdom.

## The order

The dev, 2026-12-02: **the drawing first** (A), then the remaining points reviewed with him (B to D).
