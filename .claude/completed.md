## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-05 (nuit) — le codeur : tout généré d'avance, un changement de carte de 6,2 s à 1,15 s

Une plage : 22:04 → 23:48 (1 h 44), dans le prolongement de celle du soir.

- **Sa décision** : tout est généré d'avance, plus rien au clic ; la cible, un Mac récent en fibre, un passage de carte
  à carte imperceptible. Son reproche, juste : « comme si t'osais pas faire le truc jusqu'au bout » — le 08/11 j'avais
  écarté les pays générés pour toute connexion, ce que sa cible ne partage pas.
- **ATLAS-638** (critique sur son mot), `8c241a56` puis `809057cc`, poussés, déployés, CI verte : la construction et
  « Générer la texture » écrivent `fills.tiles.bin` (les pays prêts à poser, par tuile) et `year.ready.bin` (l'année
  calculée et ses tribus) ; la page les lit au lieu de calculer, un fichier inutilisable n'échoue jamais l'année.
  Mesuré dans mon onglet, 1300 non préparée : **6,2 s → 1,15 s**. Revue à six relecteurs : un point haut et sept
  moyens corrigés, puis, sur sa demande, les points laissés ouverts traités le soir même.
- **CARTO-648** créé (critique, À faire) : la fenêtre de « Générer la texture », avec Annuler ; ses décisions dedans.
- **Mes fautes** : le format écrit avant de lui en dire l'approche ; « aucun test » annoncé alors que le fichier refusé
  était sur le disque ; une question de lecture posée sur une phrase qui n'avait qu'un sens ; un `cd`.

### 2026-12-05 (soir) — le codeur : les tuiles posées de bout en bout, Safari, et un gain qui ne se voit pas

Une plage : 17:20 → 21:58 (4 h 37).

- **ATLAS-638**, en quatre commits : la construction et « Générer la texture » écrivent `bands.tiles.bin` (`64607796`,
  poussé) ; le worker pose une liste de tuiles depuis ce fichier (`b04f4346`) ; la page pose une année demandée là où
  la caméra regarde d'abord, le reste ensuite, et dit à l'écran une carte générée pas à jour (`59ce2457`) — ces deux
  derniers non poussés. Essayé dans une page, en dev puis sur son site construit : la carte entière, aucune erreur.
- **Mesuré sur son site construit, après coup** : le découpage des tuiles du champ est 6 % du chargement de 1100 ; la
  texture du relief 55 %, les tribus 13 % (mon onglet, des proportions). Son mot : « j'ai l'impression que ça fait
  rien ». Le plan disait « l'attente, c'est le découpage » — mesuré sous Node, sur le découpage seul.
- **ATLAS-646**, Safari (`cb8b0ef5`, `f938e60e`, poussés, CI verte) : le fond des fenêtres (un arrêt de dégradé
  négatif dans le masque du cadre), le rectangle de focus après un clic (le focus toujours rendu, son contour tu), l'ombre
  de la boîte des siècles retirée dans Safari — les ombres « déconnent toujours, mais moins », laissé ouvert par lui.
- **Ses décisions** : un fichier préparé manquant n'échoue jamais l'année — même comportement en ligne et en local, dit
  à l'écran ; il construit lui-même (`pnpm preview:site`) ; un seul ticket pour les défauts propres à Safari.
- **Mes fautes** : construit trois commits de tuiles sans mesurer le chargement entier dans la page ; un script de
  console et deux pages d'essai qui ne reproduisaient rien, là où il fallait mettre la correction dans le code ; deux
  commits refusés pour une ligne trop longue ; un `cd` ; une coupe trop large dans `political.ts`, rattrapée par git.
