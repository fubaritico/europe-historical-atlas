## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-14 → 15 (0 h 05 → 3 h 55, 15 h 47 → 20 h 29, 2 h 08 → 3 h 08) — l'historien europe-map-f5 : l'an 500 lu et saisi, la chasse aux noms, puis le flux de recherche refait

Plages partagées avec le codeur a5 ; le dev présent la nuit, à distance le soir du 14/12. Détail : `next-historian.md`, section du haut.

- **Saisi et exporté** (`0ea6bd27`, poussé par a5 à son mot) : 27 opérations de 500 (le tour 2 de a5 et Tolbiac) — Arles et Marseille burgondes, Lyon capitale, Brumath et Sélestat sous les Alamans ; plus tard Singidunum garde l'Empire avec la ligne divergente de Schmidt.
- **Lu, tout AUDIT PASS** : Tolbiac (van de Vyver, Lot, Daly, Wood : la victoire décisive vers 506) ; Wozniak, Curta 2006 et 2001, Croke, Stein ; Jordanès, Procope I-VIII et Zeuss pour la chasse aux noms (le registre `500/peuples.tsv` de 47 à 108 peuples) ; les limites de Gaule et du Danube (les Alpes du Norique lues) ; les îles Britanniques et le Maghreb.
- **Rangés** : 14 cartes de Commons (puis Commons en 429) ; 13 livres (JSTOR par la BnF, Persée, archive.org), l'oracle réindexé deux fois ; Qdrant figé trois fois (6 Go de swap), relancé.
- **`af54b8db`** (à sa demande) : le flux de recherche refait avec Claude Desktop — `chasse.py` (la boucle Python), `juge_sens.py`, `/find-sources` réécrit, `/peoples-and-territories`.
- **Mes fautes** : six lectures sur Belgrade pendant que 22 territoires restaient ouverts (_« faut pas faire une fixette sur Belgrade »_ — mémoire `one-pass-per-point-the-map-first`) ; une conclusion sur Singidunum annoncée avant le dernier compte rendu, corrigée ; Persée renvoyé au dev alors qu'un clic de ma part suffisait ; des citations coupées « ... » d'abord acceptées par l'auditeur ; des doublons dans le registre (corrigés).

### 2026-12-14 → 15 (18 h 35 → 20 h 29, 2 h 08 → 3 h 08, 9 h 55 → 10 h 05) — europe-map-a5, codeur : les tuiles d'image en ligne, et les bandes qui tachaient les pays

Le chantier continue ; le dev présent, puis à distance.

- **Son constat** (Chrome) : la Prusse teutonique grise et tachetée, la France marbrée. Le défaut datait de l'étape 2, pas du décodage : les tuiles relues octet par octet sur la carte graphique sont celles des fichiers, et la bande coupée sur la carte graphique rend la carte du site.
- **`b9ef353b`** (ATLAS-635) : les distances jusqu'à la bande la plus large (20 km, pas 12) ; au niveau le plus éloigné, un vassal porte la bande du souverain. Format 3, cinq cartes repeintes ; un miroir de la bande sur le processeur, tenu contre celui des triangles. **`9dd72971`** : le décodage par le navigateur, commité sur son essai.
- **Poussé à son mot, f5 d'accord** (son export de 500 avec). La CI tombait : `fills.tiles.bin` ne se compresse pas pareil sous Linux ; le test garde une empreinte par fichier et décompresse chaque morceau (`54f2fe24`, `e79fad47`, REPO-731). **En ligne depuis le 15/12**, vérifié sur 1400.
- **`0c36929f`** à sa demande : les cinq fichiers de l'installeur juge-sens. Non poussé.
- **Mes fautes** : revenu vers lui en plein chantier, avec des numéros d'étapes qu'il ne pouvait pas suivre (mémoire `come-back-only-when-finished`) ; une hypothèse sur Safari avancée avant d'avoir mesuré ; un `cd`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
