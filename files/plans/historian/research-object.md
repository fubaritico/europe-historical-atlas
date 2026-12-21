# L'objet de la recherche — le schéma passé de main en main

> Proposé le 21/12/2026 par le codeur, d'après la réponse du dev du même jour (`~/Documents/workflow-dev-211226.md`).
> À valider par le dev avant tout code. Il remplace le rapport de `source-researcher.md` (`districts`, `towns`, `chain`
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
      "dependsOn": { "node": "n2", "witnesses": [ { "...": "une citation" } ] },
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
      "dependsOn": { "node": "n3", "witnesses": [] },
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
      "dependsOn": { "node": null, "sovereign": true, "witnesses": [] },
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
| `dependsOn` | `node` : le territoire au-dessus (l'`id` d'un autre nœud), `null` s'il n'est pas trouvé ; `sovereign: true` si les sources disent qu'il ne dépend de personne ; ses citations |
| `holder` | le bonus : `{name, qid, witnesses}` ou `null` ; aucune étape ne le lit pour continuer ou s'arrêter |
| `notes` | interne : `{by: chasse \| juge \| audit, text}` — ce qui n'est pas trouvé, une divergence, une remarque du juge |

**La chaîne n'est pas stockée** : on la lit en suivant `dependsOn` d'une ville jusqu'à un nœud `sovereign: true`, ou
jusqu'au dernier nœud dont `dependsOn.node` est `null` (une chaîne incomplète, qui entre telle quelle). **Les vassaux ne
sont pas stockés** : ce sont les nœuds dont `dependsOn.node` est celui-ci. Les deux sens de recherche écrivent donc le
même champ.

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
| `chasse.py` | demande, pour chaque nœud : existe-t-il ? · de quel territoire dépend-il ? (un nouveau nœud, à qui on demande la même chose) · en bonus, qui le détient ? De haut en bas : quels sont les vassaux directs de ce nœud ? (de nouveaux nœuds). Écrit l'objet. |
| `audit_lot.py` | la citation est dans son livre, mot pour mot ; une note sinon |
| `juge_sens.py` | remplit `judge` sur chaque citation ; rien de plus |
| `build_saisie.py` | chaque nœud devient une saisie : une ville → sa fiche à l'année, son titre = le nœud au-dessus ; un territoire → son titre, son lien au titre du dessus (REPO-764), son détenteur s'il est trouvé |
| `cms:batch` | inchangé |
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
