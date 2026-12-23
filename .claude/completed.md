## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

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

### 2026-12-23 (11 h 36 → 14 h 55) — europe-map-d2, codeur : 1500 refaite, la Hongrie et l'Italie, l'épique des cartes ordonnée

Dans la plage 9 h 19 → 14 h 44 du journal ; le dev présent. Rien de commité.

- **CARTO-790** : 1500 refaite pour la fin de l'année 1500 (444 territoires). Hongrie d'après Csánki, 1490 ; Italie d'après la carte de 1499 que le dev a
  donnée ; Milan et Gênes hachurées. Un contrôle de la forme des pays existe (`formes.py`) ; il a trouvé une vingtaine de fautes.
- **CARTO-789** : les couleurs de 1300, 1400 et 1500 désaturées et accordées.
- **La skill des cartes** réécrite en liste à cocher ; **CARTO-794** créé (la synchronisation vers le CMS) ; l'épique passée « En cours ».
- **`core`** : la règle d'un lien proposé, écrite et testée, non commitée.
- **Mes fautes** : être parti sur le CMS alors que le travail était les cartes ; avoir lu Wikipédia par mots clés au lieu de suivre son plan ; avoir
  refait la carte sept fois par petits morceaux ; avoir recopié ses paroles au lieu d'en tirer des règles ; avoir laissé l'épique dans le Backlog.
