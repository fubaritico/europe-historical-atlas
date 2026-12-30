# The ranks to enter for the banners — ATLAS-611

> The dev, 2026-12-01: *« s'il faut saisir des rangs, donne-moi la liste, je les saisis moi-même »*. A territory with no
> rank raises **no banner** on hover: the rank chooses the banner's model (`core/data/bannerName.bannerDegreeOf`), and a
> missing one is only said in the browser's console. First seen on the Duchy of Apulia and Calabria (1100).

## How to enter one

1. Open the year in the Cartographer.
2. Select the territory (by its name, in the panel of territories).
3. In its form, field **Rang**, choose the rank. The map saves itself two seconds later.
4. In the atlas, hover the territory at the second level of detail or closer (zoom 0.65 and over): the banner rises.

**Where**: in the Cartographer only — the rank lives in the year's map file (`registry.json`), which the Cartographer
writes; nothing to do in the CMS. **The distant countries are left alone** (the dev, 2026-12-01): skip the ones you
have drawn as distant — the dynasties of India and Central Asia, the Tibetans, Makuria and Alodia, if so.

The **suggestion** column is read from the name alone, never from a source — it is a hint, yours to keep or change.
A `?` is a name whose title says nothing; the choice is yours.

## The ranks and their banner

| rank in the form | banner |
| --- | --- |
| empire, califat | 6 — the closed crown of the Empire |
| royaume, sultanat | 5 — the open crown of the kings |
| duché, république, imamat, khanat, archevêché souverain | 4 — the ring of the kings' crown, no lilies |
| principauté, comté, émirat, seigneurie, marche | 3 — the orb and its cross |
| vicomté, confédération de tribus | 2 — the plain ball |
| tribu, tribu à contour, peuple, pays lointain | 1 — a small bead; a tribe, which the map does not fill, wears its colour from the registry |
| despotat | **no banner**: you have not given it a score yet |

## 1100 — 27 territories

- [ ] Kingdom of England — *royaume*
- [ ] Kingdom of Pamplona — *royaume*
- [ ] Duchy of Apulia and Calabria — *duché*
- [ ] Duchy of Gaeta — *duché*
- [ ] Duchy of Swabia — *duché*
- [ ] Duchy of Spoleto — *duché*
- [ ] Principality of Novgorod — *principauté*
- [ ] March of Tuscany — *marche*
- [ ] Uyunid Emirate — *émirat*
- [ ] Kievan Rus' — ?
- [ ] Icelandic Commonwealth — ?
- [ ] Thuringia — ?
- [ ] Romagna — ?
- [ ] Bosnia (early medieval) — ?
- [ ] Jämtland — ?
- [ ] Tripoli des Banu Ammar — ?
- [ ] Jablé — ?
- [ ] Khwarezmid Dynasty — ?
- [ ] Gahadavala Dynasty — ?
- [ ] Zurayid dynasty — ?
- [ ] Hammadid Dynasty — ?
- [ ] Zirid dynasty — ?
- [ ] Makuria — ?
- [ ] Alodia — ?
- [ ] Tibetans — ?
- [ ] Brythons — ?
- [ ] Viking settlements — ?

## 1200 — 21 territories

- [ ] Byzantine Empire — *empire*
- [ ] Holy Roman Empire — *empire*
- [ ] Second Bulgarian Empire — *empire*
- [ ] Great Seljuk Empire — *empire*
- [ ] Almohad Caliphate — *califat*
- [ ] Ayyubid Sultanate — *sultanat*
- [ ] Novgorod Republic — *république*
- [ ] Hamdanid Emirates — *émirat*
- [ ] Uyunid Emirate — *émirat*
- [ ] Kievan Rus' — ?
- [ ] Khwarezmid Dynasty — ?
- [ ] Ghurid Dynasty — ?
- [ ] Gahadavala Dynasty — ?
- [ ] Mahdids — ?
- [ ] Shirvan — ?
- [ ] Makuria — ?
- [ ] Alodia — ?
- [ ] Icelandic Commonwealth — ?
- [ ] Tibetans — ?
- [ ] Brythons — ?
- [ ] Viking settlements — ?

## 1300 — 39 territories

- [ ] Byzantine Empire — *empire*
- [ ] Second Bulgarian Empire — *empire*
- [ ] Almohad Caliphate — *califat*
- [ ] Mamluk Sultanate — *sultanat*
- [ ] Kampili Kingdom — *royaume*
- [ ] Duchies of Poland — *duché*
- [ ] Novgorod Republic — *république*
- [ ] Pskov Republic — *république*
- [ ] Ilkhanate — *khanat*
- [ ] Margraviate of Brandenburg — *marche*
- [ ] Comtat Venaissin — *comté*
- [ ] Despotate of Epirus — *despotat* (no banner until the despotate has a score)
- [ ] Crown of Castile — ?
- [ ] Crown of Aragon — ?
- [ ] Patriarchate of Aquileia — ?
- [ ] Holy Roman Empire Minor States — ?
- [ ] Swiss Confederation — ? (not a *confédération de tribus*)
- [ ] Teutonic Order — ?
- [ ] Banate of Bosnia — ?
- [ ] Galicia-Volhynia — ?
- [ ] Nizhny Novgorod — ?
- [ ] Tver — ?
- [ ] Thessaly — ?
- [ ] Dauphiné — ?
- [ ] House of Habsburg — ?
- [ ] House of Wittelsbach — ?
- [ ] House of Luxembourg — ?
- [ ] House of Ascania — ?
- [ ] House of Anjou-Sicily — ?
- [ ] Capetian House of Anjou — ?
- [ ] Yuan Dynasty — ?
- [ ] Hafsid Dynasty — ?
- [ ] Zayyanid dynasty — ?
- [ ] Bahrani Dynasty — ?
- [ ] Rasulid Dynasty — ?
- [ ] Mahdids — ?
- [ ] Makuria — ?
- [ ] Alodia — ?
- [ ] Viking settlements — ?

The list was read from `packages/atlas/public/years/<year>/registry.json` on 2026-12-01; 1000 (36 more) is not on the
site and is left out.
