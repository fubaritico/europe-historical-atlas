# Les noms de lieux à trier — nom d’époque ou nom actuel ?

> Écrit par `pnpm names:check` le 2026-12-13 (CMS-495), depuis le contenu du CMS : le nom de chaque lieu comparé au nom
> que Wikidata donne au même lieu — son nom français, sinon son nom anglais, sinon son nom multilingue. Un nom déjà
> trié et gardé tel quel n’y revient pas tant qu’il ne change pas (`packages/cms/src/names/keptNames.ts`). Un nom
> d’époque se trie ainsi : le lieu prend son nom d’aujourd’hui, l’ancien devient son « Nom d’époque ».

## Le compte

| ce que la comparaison dit | lieux |
| --- | --- |
| le nom de la base est celui de Wikidata | 18589 |
| le nom diffère, déjà trié et gardé | 303 |
| **le nom diffère : à trier** | **38** |
| Wikidata ne connaît pas l’identifiant du lieu | 0 |
| Wikidata ne donne ni nom français, ni anglais, ni multilingue | 41 |
| pas d’identifiant Wikidata | 0 |
| **lieux lus** | **18971** |

## À trier

« alias » : Wikidata connaît le nom de la base comme un autre nom français du lieu.

| lieu | nom dans la base | nom de Wikidata | langue | alias | identifiant |
| --- | --- | --- | --- | --- | --- |
| 2811 | Ouistreham | Ouistreham-Riva-Bella | français | oui | Q274825 |
| 5214 | Thorn | Thorne | anglais |  | Q135397617 |
| 14267 | Peresopnytsia | Peressopnytsia | français |  | Q4350947 |
| 15114 | Burg Linn | Castle Linn | anglais |  | Q1012990 |
| 16115 | Q640355 | Kartuzy | multilingue |  | Q640355 |
| 16150 | Żory (Sohrau) | Żory | multilingue |  | Q393171 |
| 16679 | Bingenstadt | Trstená | multilingue |  | Q847350 |
| 16721 | Turdoschin | Tvrdošín | multilingue |  | Q509715 |
| 16734 | Wary | Vary | anglais |  | Q546133 |
| 16750 | Groß-Magendorf | Veľký Meder | multilingue |  | Q740469 |
| 16779 | Ruttek | Vrútky | multilingue |  | Q837456 |
| 16781 | Scharnowitz | Žarnovica | multilingue |  | Q393421 |
| 16792 | Bad Stuben | Turčianske Teplice | anglais |  | Q135647 |
| 16793 | Werbau | Vrbové | multilingue |  | Q846444 |
| 16895 | Kasimir | Kazimierz | multilingue |  | Q93706 |
| 17361 | Drijeva (Gabela) | Drijeva | anglais |  | Q13081631 |
| 17392 | Pınarhisar (Brysis) | Pınarhisar | anglais |  | Q49107742 |
| 17420 | Mošćenice (Moschienizze) | Mošćenice | anglais |  | Q3515159 |
| 17423 | Nea Zichni (Zichna) | Nea Zichni | anglais |  | Q3399414 |
| 17534 | Axevalla hus | Axevalla House | anglais |  | Q10423748 |
| 17627 | Gülek Kalesi | Gülek Castle | anglais |  | Q64066667 |
| 17669 | Bergstadt Bad Grund (Harz) | Bad Grund | anglais |  | Q15785070 |
| 17882 | Grötzingen | Aichtal-Grötzingen | anglais |  | Q112195533 |
| 18351 | Nagykapos | Veľké Kapušany | multilingue |  | Q842022 |
| 18352 | Groß-Scharosch | Veľký Šariš | multilingue |  | Q852313 |
| 18359 | Zelis | Želiezovce | multilingue |  | Q393609 |
| 18689 | Herakleia Sintike | Heraclea Sintica | anglais |  | Q1607763 |
| 18909 | Viatka | Kirov | français | oui | Q5384 |
| 18910 | Joukotine | Cükätaw | français |  | Q4181580 |
| 18911 | Solkhat / Krym | Staryï Krym | français |  | Q576937 |
| 18914 | Smotrycz | Smotrytch | français |  | Q1020118 |
| 18915 | Czerwonogród | Tchervonohorod | français |  | Q4512232 |
| 18916 | Bracław | Bratslav | français |  | Q903241 |
| 18917 | Winnica | Vinnytsia | français |  | Q157144 |
| 18918 | Hotin | Khotyn | français |  | Q45883 |
| 18919 | Cernăuți | Tchernivtsi | français |  | Q157725 |
| 18920 | Vardøhus | forteresse de Vardøhus | français |  | Q1476429 |
| 18921 | Orekhov | fort d'Oretchek | français |  | Q14690 |
