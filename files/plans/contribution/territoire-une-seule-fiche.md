# Le territoire, une seule fiche dans le CMS et dans le Cartographe — plan du codeur pour la nuit

> **Fait le 30/12/2026** : les tickets 1 à 5 (CARTO-840, 841, CMS-832, CARTO-842, 843) et le premier temps du 6 (CARTO-844, les textes à l'écran). Reste le renommage du code.

**Le but** : la carte et le CMS portent les mêmes informations, avec les mêmes mots. Le dessin se règle à part, devant la carte.

## Les règles que j'ai retenues

- **Synchronisé** : nom et nom court en français et en anglais, rang, dates, Wikidata, suzerain, couleur.
- **Sur la carte seulement** : montrer le territoire, afficher son nom, toujours le nom court, et le style.
- **Un territoire qui change est une autre fiche.** L'historien demande un nom et un rang par période (terre, puis voïvodie de Poznań) : avec votre règle, ce sont deux fiches, donc pas de champ en plus.
- **Le rang dit ce qu'est le territoire, le style dit comment on le dessine.** Chaque rang a son style par défaut, qu'on peut changer sur la carte.

## Les tickets, dans l'ordre

1. **Le nom court par langue** (CARTO-840, à réécrire) : un nom court français et un anglais, dans le CMS et dans le Cartographe. L'atlas écrit celui de sa langue. Votre essai du Périgord sert de test.
2. **Le style séparé du rang** (nouveau) : un champ « Style » dans la fenêtre du territoire, sur « Automatique » au départ.
   - Les choix : souverain, vassal, tribu 1, 2, 3 et 4, peuple (nom seul), pays lointain. « Tribu 1 » est le dessin actuel des confédérations.
   - Pas de style « duché » : aujourd'hui un duché se dessine comme un souverain ou comme un vassal.
   - Kazan et les quatre autres redeviennent des khanats, avec le style « tribu 4 ». Aucune carte ne change d'aspect.
3. **La couleur par période** (CMS-832, déjà écrit) : elle débloque les 64 couleurs de 1500 de l'historien.
4. **Synchroniser une carte entière** (nouveau, demandé par l'historien) : la liste des écarts, et le choix de la carte ou du CMS pour chacun.
5. **La même fiche des deux côtés** (nouveau) : mêmes champs, mêmes mots, même ordre, et un bloc « Affichage sur la carte » à part.
6. **« Territoire » partout** (nouveau) : d'abord à l'écran et dans le glossaire. Puis dans le code, environ 10 000 fois, seul et en dernier. Les fichiers des cartes gardent leur format tant que l'historien écrit dedans.

## Avec l'historien

- Son plan est lu. Il commence par les dates et les Wikidata, qui ne dépendent pas de moi. Ses couleurs attendent le ticket 3.
- Les tickets 1 et 3 changent la base : une seule migration, essayée sur une copie, la base sauvegardée avant, et l'historien en pause pendant ce temps.
- Lui seul écrit dans la base et dans la carte de 1500. Je lui donne les cinq khanats à corriger.

## Cette nuit

- Je travaille dans `main`. L'onglet du Cartographe doit rester fermé.
- Chaque ticket est testé, relu et commité avant le suivant. Je ne pousse rien sans votre mot.
- Les textures se refont une seule fois, à la fin.
- Si je n'arrive pas au bout, je m'arrête entre deux tickets, jamais au milieu. Au matin : ce qui est fait, ce qui reste, ce que vous avez à regarder.
