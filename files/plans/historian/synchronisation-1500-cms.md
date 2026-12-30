# La carte de 1500 et le CMS, reflets l'un de l'autre — plan de la nuit

**Le but** : pour les 785 territoires de 1500, la carte et la fiche du CMS disent la même chose. Aujourd'hui, 369 ont au moins un écart.

## Qui a raison, champ par champ

- **Dates et Wikidata** : la base. La carte reçoit 294 débuts, les fins et 12 numéros Wikidata. Exception : 13 débuts de sandjaks que seule la carte connaît vont dans la base.
- **Suzerain** : la carte. 43 liens à écrire dans la base, à partir de 1500, marqués « proposé, à vérifier ». Ceux de 1400 ne bougent pas.
- **Nom** : 3 fautes corrigées tout de suite. Les 22 autres relus un par un : faute, ou autre territoire, donc autre fiche.
- **Rang** : 5 relus un par un (Novgorod, Vaud, Comtat Venaissin, Glatz, Courlande). Kazan, Nogaï, la Grande Horde, les Ouzbeks et Astrakhan restent « khanat » dans la base et « tribu 4 » sur la carte : c'est un style de dessin, pas un rang.
- **Territoire qui change** (duché, puis plus rien ; terre, puis voïvodie) : une autre fiche, avec ses dates, jamais l'ancienne renommée.
- **Couleur** : rien cette nuit. Le sujet existe, c'est le ticket CMS-832, pas encore codé : une couleur par défaut, et une couleur par période de vassalité. Sans lui, écrire les 64 couleurs de 1500 abîmerait celles de 1400.

## Cette nuit, dans l'ordre

1. Copier la carte et la base avant de toucher à quoi que ce soit.
2. Synchroniser les dates, les Wikidata et les 3 fautes, puis refaire le relevé des écarts.
3. Écrire les 43 suzerains, puis les vérifier dans les livres, en commençant par les plus importants (Moscou, Moldavie, Valachie, Chypre, Milan).
4. Traiter les 22 territoires que la base dit finis avant 1500 (Chypre 1489, Autriche 1453, Novgorod 1478…). Pour chacun : la date est-elle juste, pourquoi il finit, à qui il passe, et l'effet sur ses villes, ses vassaux et sa couleur.
5. Corriger les dates fausses, preuve à l'appui. Si un territoire doit quitter la carte ou changer de maître, je le prépare et vous décidez au matin.
6. Relire les noms et les rangs, contrôler les villes, refaire la texture, regarder dans l'atlas.

## Pour le codeur, en tickets

- **CARTO-840, à compléter** : le nom court se saisit dans la fiche du territoire, un par langue ; le Cartographe et l'atlas lisent ce même champ.
- **Nouveau** : séparer le rang et le style de dessin ; le style n'existe que sur la carte et n'est jamais synchronisé.
- **Nouveau** : synchroniser une carte entière d'un coup, avec la liste des écarts. L'outil actuel va territoire par territoire.
- **CMS-832** : déjà écrit, à faire remonter, il bloque les couleurs.

## Avant de commencer, et à la fin

- L'onglet du Cartographe doit être fermé toute la nuit, sinon il peut effacer la synchronisation.
- Le point de reprise est écrit en premier, puis la session se ferme. La nuit part de là.
- Aucun commit sans votre mot. Au matin : ce qui est fait, ce qui reste, et les cas à trancher.
