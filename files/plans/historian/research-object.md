# L'objet de la recherche — le schéma passé de main en main

> Proposé le 21/12/2026 par le codeur, d'après la réponse du dev du même jour (`~/Documents/workflow-dev-211226.md`).
> À valider par le dev avant tout code. **Mis aux chaînes par territoires le 22/12** (REPO-782, épique CMS-772) : le lien
> d'un territoire est une suite d'**éléments « sous l'autorité de »**, chacun avec sa durée datée (une date de début, une date de fin), comme dans le CMS (`authority-elements`) et dans `core`
> (`AuthorityElement`, son nom dans le code) ; une ville est **sous l'autorité d'un** territoire à son année. Il remplace le rapport de `source-researcher.md` (`districts`, `towns`, `chain`
> de `lord` → `holdsOf`) que `chasse.py` écrit, que `audit_lot.py` et `juge_sens.py` jugent, et que `build_saisie.py`
> change en saisie.

## À quoi il sert

À tirer **une topographie des territoires** : une ville existe à l'année, le territoire dont elle dépend existe, et
ainsi de suite jusqu'à un souverain. Elle se reporte sur une carte, ou elle conforte le tracé d'une carte décalquée.

- **La chaîne monte par les territoires.** Les personnes sont un bonus : le détenteur et la nature du lien (de fait, de
  droit, hommage) renforcent le lien quand on les trouve ; quand on ne les trouve pas, rien ne manque.
- **Aucun refus.** Une recherche donne toujours un résultat. Une chaîne qui s'arrête avant le souverain s'arrête à son
  dernier territoire attesté, et elle entre telle quelle. Ce qui manque est une note interne, jamais montrée au public.
- **Le critère de tout** : est-ce que ça permet au dev de dessiner quelque chose sur la carte ?
- **Un objet, deux sens.** De bas en haut (des villes de la base, en montant) et de haut en bas (d'un souverain, ses
  vassaux directs, puis les leurs, arrêt où l'on veut) remplissent les mêmes nœuds.

## L'objet

```json
{
  "lot": "c-comte-de-pazin-croatie-01",
  "year": 1400,
  "direction": "bottom-up",
  "tolerance": 30,
  "nodes": [
    {
      "id": "n1",
      "kind": "town",
      "name": "Pazin",
      "qid": "Q...",
      "sheet": 2523,
      "exists": { "state": "attested", "witnesses": [ { "...": "une citation" } ] },
      "underAuthorityOf": { "node": "n2", "witnesses": [ { "...": "une citation" } ] },
      "holder": null,
      "notes": []
    },
    {
      "id": "n2",
      "kind": "territory",
      "name": "Comté de Pazin",
      "qid": "Q...",
      "titleId": 123,
      "exists": { "state": "attested", "witnesses": [] },
      "dependsOn": [
        { "answersTo": "suzerain", "node": "n3", "nature": "effective", "start": 1374, "end": null,
          "persons": [ { "name": "Habsbourg (ducs d'Autriche)", "qid": "Q...", "from": null } ], "witnesses": [] }
      ],
      "holder": { "name": "Habsbourg (ducs d'Autriche)", "qid": "Q...", "witnesses": [] },
      "notes": [ { "by": "chasse", "text": "mise en gage de 1374, Benussi p. 449" } ]
    },
    {
      "id": "n3",
      "kind": "territory",
      "name": "Duché d'Autriche",
      "qid": "Q...",
      "titleId": 45,
      "exists": { "state": "attested", "witnesses": [] },
      "dependsOn": [ { "answersTo": "sovereign", "nature": "effective", "start": 1379, "end": null, "persons": [], "witnesses": [] } ],
      "holder": null,
      "notes": []
    }
  ],
  "worksRead": [ { "work": "...", "why": "a répondu | ne répond pas : …" } ]
}
```

### Un nœud — une ville ou un territoire

| champ | ce qu'il dit |
| --- | --- |
| `id` | la clé du nœud (`n1`…), que vise `dependsOn.node` |
| `kind` | `town` (ville) ou `territory` (territoire) |
| `name`, `qid` | le nom ; son QID Wikidata, vérifié sur les libellés de Wikidata |
| `sheet` | pour une ville : la fiche du CMS à l'année qu'elle corrige, ou absent (nouvelle) |
| `titleId` | pour un territoire : le titre du CMS, ou absent (à créer) |
| `exists` | `state` : `attested` (attesté) · `not-yet` (pas encore) · `not-found` (pas trouvé) ; ses citations |
| `underAuthorityOf` | pour une ville : le territoire sous l'autorité duquel elle est à l'année (`node`), `null` s'il n'est pas trouvé ; ses citations. Une fiche de ville vaut une année : pas de dates |
| `dependsOn` | pour un territoire : ses **éléments « sous l'autorité de »**, un par suzerain (jamais une par personne) — `answersTo` : `suzerain` (le territoire au-dessus, `node`) ou `sovereign` (une lecture dit qu'il ne relève d'aucun) ; « inconnu » n'est pas un élément, c'est l'état d'un territoire sans lecture ; `nature` : `effective` (de fait) ou `homage` — une lecture qui ne la dit pas est écrite `effective` et marquée `natureNotSaid` (le dev, 22/12) ; `start`, `end` (années ; `end` `null` quand le livre ne la donne pas : l'élément dure jusqu'au début du suivant de même nature ; `start` `null` quand le livre ne le donne pas : l'élément vaut pour l'année lue seulement) ; `persons`, le bonus ; ses citations |
| `holder` | le bonus : `{name, qid, witnesses}` ou `null` ; aucune étape ne le lit pour continuer ou s'arrêter |
| `notes` | interne : `{by: chasse \| juge \| audit, text}` — ce qui n'est pas trouvé, une divergence, une remarque du juge |

**La chaîne n'est pas stockée** : on la lit en suivant `underAuthorityOf` d'une ville, puis, de territoire en
territoire, l'élément « sous l'autorité de » de `dependsOn` **en vigueur à l'année** (la règle de `core`, `elementsInForce` : de fait d'abord,
l'hommage à défaut ; deux éléments de même nature et de même début sont deux lectures), jusqu'à un élément `sovereign`,
ou jusqu'au dernier territoire sans élément « sous l'autorité de » en vigueur (une chaîne incomplète, qui entre telle quelle). **Les vassaux ne
sont pas stockés** : ce sont les nœuds dont un élément « sous l'autorité de » vise celui-ci. Les deux sens de recherche écrivent donc le même
champ.

### La liste des territoires déjà recherchés pour l'année et la jonction (REPO-782, codé)

Les territoires déjà recherchés pour une année et leurs éléments « sous l'autorité de » vivent dans **la liste des territoires déjà recherchés pour l'année, que les lots de recherche se partagent pour ne pas rechercher deux fois le même territoire**
(`workspaces/find-sources/<année>/releve.json` sur Acer, `research-bulk-entry/scripts/releve.py`), partagé par tous les
lots et écrit sous verrou (trois lots en même temps). Chaque lien lu par `chasse.py` y est écrit. Avant d'ouvrir la
question d'un territoire, la montée regarde la liste des territoires déjà recherchés pour l'année : un territoire qui y a un élément « sous l'autorité de » en vigueur est **la jonction**
— sa chaîne est reprise avec les citations du lot qui l'a lue, rien n'est recherché deux fois. Nantes et Rennes se
rejoignent au premier cran (le duché de Bretagne) ; une seigneurie sous un comté sous le duché de Bourgogne rejoint le
royaume de France au troisième. Quand la chaîne de la liste des territoires déjà recherchés pour l'année s'arrête avant un sommet, la montée repart de là où elle
s'arrête. `chasse_zone.py` contrôle les territoires lus de deux façons dans la liste des territoires déjà recherchés pour l'année et compte les crans repris.

### Une citation

```json
{ "work": "...", "kind": "scholarly", "where": "p. 449", "file": "/Volumes/Acer/...", "quote": "...", "dateRead": "1374",
  "judge": { "support": "oui | partiel | non", "note": "..." },
  "nature": "controle | hommage | alliance | null" }
```

`judge` est écrit par `juge_sens.py` comme une remarque : il ne retire jamais la citation, ne change jamais un `state`,
n'arrête jamais la recherche. `nature` est le bonus du lien, `null` quand on ne la connaît pas.

## Qui le lit et l'écrit

| étape | fait |
| --- | --- |
| `chasse.py` | demande, pour une ville : existe-t-elle ? · sous l'autorité de quel territoire est-elle à l'année ? ; pour un territoire : sous l'autorité de quel territoire, depuis quand, jusqu'à quand, de fait ou par hommage — ou d'aucun (souverain) ? · en bonus, qui le tient ? S'arrête à la jonction. De haut en bas : quels sont les vassaux directs de ce nœud ? (de nouveaux nœuds, pas encore codé). Écrit le rapport et la liste des territoires déjà recherchés pour l'année. |
| `audit_lot.py` | la citation est dans son livre, mot pour mot ; une note sinon |
| `juge_sens.py` | remplit `judge` sur chaque citation ; rien de plus |
| `build_saisie.py` | chaque nœud devient une saisie (REPO-783, après le schéma CMS-775) : une ville → sa fiche à l'année, « sous l'autorité de » = le territoire ; un territoire → ses éléments « sous l'autorité de » (`authority-elements`), la personne en bonus |
| `cms:batch` | accepte les éléments « sous l'autorité de » (CMS-775) |
| les agents (`source-researcher`, `book-reader`, `source-auditor`) | leurs `.md` donnent ce schéma à la place de `districts` / `towns` |

## Ce qui reste, ce qui ne bloque plus

**Aucune propriété n'est enlevée.** `districts`, `chain` (`lord` → `holdsOf`), `holderBasis`, `fragile`,
`deJureSuzerain`, `borderConflict`, `divergence` restent dans l'objet et sont remplis quand on les a : ce sont des
informations. `nodes` s'y ajoute.

**Ce qui ne bloque plus** : les règles qui les lisent pour refuser — le « à décider » de la saisie,
`blocages.partial_only`, le second ouvrage exigé pour une chaîne qui sort du cadre, et toute erreur du juge ou de
l'audit qui arrête une recherche.

## Question au dev

- **Une citation qui ne dit pas ce qu'on lui fait dire compte-t-elle quand même comme preuve ? Oui ou non.**
