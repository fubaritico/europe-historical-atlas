# Les noms de lieux à trier — nom d’époque ou nom actuel ?

> Écrit par `pnpm names:check` le 2026-12-04 (CMS-495), depuis le contenu du CMS : le nom de chaque lieu comparé au nom
> que Wikidata donne au même lieu — son nom français, sinon son nom anglais, sinon son nom multilingue. Un nom déjà
> trié et gardé tel quel n’y revient pas tant qu’il ne change pas (`packages/cms/src/names/keptNames.ts`). Un nom
> d’époque se trie ainsi : le lieu prend son nom d’aujourd’hui, l’ancien devient son « Nom d’époque ».

## Le compte

| ce que la comparaison dit | lieux |
| --- | --- |
| le nom de la base est celui de Wikidata | 14578 |
| le nom diffère, déjà trié et gardé | 285 |
| **le nom diffère : à trier** | **18** |
| Wikidata ne connaît pas l’identifiant du lieu | 0 |
| Wikidata ne donne ni nom français, ni anglais, ni multilingue | 42 |
| pas d’identifiant Wikidata | 0 |
| **lieux lus** | **14923** |

## À trier

« alias » : Wikidata connaît le nom de la base comme un autre nom français du lieu.

| lieu | nom dans la base | nom de Wikidata | langue | alias | identifiant |
| --- | --- | --- | --- | --- | --- |
| 12604 | Kirchberg (Jülich) | Kirchberg | français |  | Q1742454 |
| 13461 | Gersfeld (Rhön) | Gersfeld | français |  | Q593813 |
| 13783 | Castillo de Alarcos | Castle of Alarcos | anglais |  | Q50323885 |
| 14152 | château du Toron (Tibnine) | Toron des chevaliers | français |  | Q681554 |
| 14178 | Varbola | Varbola Stronghold | anglais |  | Q1014364 |
| 14189 | Apuolė | Apuolė hillfort | anglais |  | Q16444347 |
| 14215 | Daugmale | Daugmale hill fort | anglais |  | Q3920888 |
| 14217 | Borgund | Borgund Municipaliy | anglais |  | Q4588533 |
| 14225 | Valjala | Commune de Valjala | français |  | Q610250 |
| 14230 | abbaye de Munkeliv | Munkeliv Abbey | anglais |  | Q922112 |
| 14253 | Vchtchij | Vshchizh | anglais |  | Q1111914 |
| 14414 | Burgruine Vellenberg | Vellenberg Castle | anglais |  | Q1015557 |
| 14426 | Giechburg | Höhenburg | anglais |  | Q1523220 |
| 14444 | Plainburg | Burgruine Plainburg | anglais |  | Q1750850 |
| 14464 | Schloss Glanegg | Schloss Glanegg, Grödig | anglais |  | Q2241195 |
| 14525 | Burgstall Ottenburg | Cultural heritage D-1-7635-0033 in Eching (Landkreis Freising) | anglais |  | Q98397458 |
| 14736 | Darbsak | forteresse de Trapezac | français |  | Q3078440 |
| 14752 | Landskrona (fort suédois de l'Okhta) | Landskrona | anglais |  | Q4253875 |
