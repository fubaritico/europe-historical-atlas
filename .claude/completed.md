## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-23 (18 h) → 2026-12-24 (3 h 34) — europe-map-d2, codeur : les doublons, le suzerain, le menu, 1300 reliée

Deux plages du journal : la fin de 9 h 19 → 20 h 57, puis 22 h 48 → 3 h 34 ; le dev en remote. Neuf commits, `81295e74` à `ce94d7cc`, poussés.

- **CARTO-794, CMS-796, CMS-797** commités après deux tours de revue : la synchronisation, les fiches au nom proche contre les doublons, la règle
  du suzerain. **CARTO-795** : le menu « Entités politiques ». Rien de tout ça n'est essayé par le dev.
- **CARTO-790** : 71 entités de 1300 reliées au CMS (382 sur 467), chacune relue ; Tver sous son bon identifiant ; en 1400, cinq pays dessinés
  deux fois réunis en un.
- **REPO-798, REPO-799** : deux plantages de la chasse corrigés, sans déchet laissé.
- **Mes fautes** : un bug mis par ma propre correction (le nom anglais réduit à une lettre), vu par la revue ; des nombres mélangés (1 354 pour
  1 377) ; le suzerain proposé à la synchronisation avant d'avoir relu la règle qui fait passer un livre avant une carte.

### 2026-12-23 (16 h 11 → 18 h) — europe-map-d2, codeur : la synchronisation entre la carte et le CMS

Dans la plage 9 h 19 → 17 h 57 du journal ; le dev présent. Rien de commité.

- **CARTO-794**, dicté et mis en ticket avec sa maquette, puis codé : « Ajouter au CMS » sans Wikidata, la boîte « Synchronize polity »
  (clic droit sur une entité), le verrou d'Edit polity retiré. Testé, pas encore essayé dans l'application.
- **CMS-796** : la couleur d'un territoire dans sa fiche, validée par lui. Avec elle : le nom court et la case « Proposé, à vérifier »
  (migration `territory_sync_fields` appliquée à sa base, copie faite avant).
- **La frise « Sous l'autorité de »** refaite : elle affichait une année de fin inventée (1425). Validée par lui ; sa description ajoutée.
- **CARTO-795** créé : un troisième menu en haut, pour les entités politiques, après la boîte.
- **Mes fautes** : une commande illisible de cent lignes, refusée avec raison ; des interdictions mises dans la synchronisation alors qu'il
  n'en veut aucune ; une question mal posée sur les années du suzerain ; un `cd`.
