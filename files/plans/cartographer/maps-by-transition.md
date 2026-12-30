# Maps by transition — one map declined from its neighbour

> Decided with the dev on 2026-12-30 (evening), before he went remote for three days. Epic: CARTO-790. The progress is on
> the board; this file holds the method and the decisions.

## The rule: maps first, books afterwards

The dev, 2026-12-30: the documentary study first never worked for us; the change of paradigm (the approach by
territory, from maps) was the right one.

1. Gather as many maps of the year as possible.
2. Synthesise them: what they agree on is the consensus and is drawn; where they disagree is noted.
3. Draw from the neighbouring map (a copy of it), territory by territory.
4. Validate by the books, after the drawing, on precise questions — first where the maps disagree.
5. Correct only what a book clearly contradicts. A silent book changes nothing. The books never block the drawing.

## The phases

| phase | what | who |
| --- | --- | --- |
| 0 | the n8n flowchart that builds a map, tuned on 900 | coder |
| 1 | the tunnel towards 1100: 900 then 1000 (redone from the current 1000 and from 900), starting from 800 | coder |
| 1 | the other end of the tunnel: 1300, then 1200, then 1100, redone by territories | historian |
| 1 | the junction: 1000 and 1100 compared, every difference explained | coder |
| 2 | towards 800: 500 (reviewed), 600, 700 | coder |
| 3 | the Roman Empire: 300, 400, 476 from 200 — another way of working, tribes count more; planned when it comes | to say |

- The historian also validates the coder's maps by the books. **A drawn map waiting for its validation goes before his own drawing.**
- The dev, remote: adds maps and books when he finds some (he tells us), and advises when the books say nothing
  (Euratlas's bibliographies, readable on the disk).

## The flowchart — eleven boxes, one pass a map

1. Entry: the year, and the starting map.
2. Count the cartothèque's maps of the century, region by region (script).
3. Gate — enough maps? **Two general maps by different authors, and one map a region.**
4. If not: search the missing maps, file them, back to 2; two rounds at most, then the region keeps the general map (agent).
5. Synthesise the maps: agreements and disagreements (agent).
6. Draw from the starting map (agent and scripts).
7. Check the map (shapes, witness towns, alerts). Gate — clean? If not, back to 6, twice at most (scripts).
8. List the territories and look for their dates: Wikidata first, the books afterwards (scripts).
9. Validate against the research already done, through the oracle (script, and a model that reads a passage and says
   « confirms », « contradicts » or « says nothing »).
10. Gate — does a book contradict the map? If so the correction goes back to 6.
11. Exit: the CMS, the export, the texture, then a picture and the weak points for the dev.

It takes any year and any starting map: an intermediate date (1350) runs as 900 does. The atlas only shows round years
today; an intermediate date there is a ticket of its own.

## Where n8n lives

- **In the image on Acer** (`/Volumes/Acer/n8n-rag.sparseimage`, 10 GB at most): n8n itself, its base, its run history.
- **On Acer, with the oracle's models**: the free reading model (Ollama).
- **In the repository, the package `packages/n8n`** (the dev's order, 2026-12-30: an n8n project in `packages/`, that one
  can open and understand): the flowchart, the scripts of its boxes, the brief of the synthesis, and a README that says
  what each box does. A project of classic structure — a manifest, `npm start` and `npm stop` — that runs on the n8n of
  the mountable image above. `pnpm dev:n8n` from the root opens it in n8n's editor.
- **On the Mac**: nothing. The trial project of 2026-12-27 (`~/n8n`, 2.5 GB) is not a base; it is deleted on the dev's
  word, once its one map missing from the cartothèque (Muscovy 1390–1525) is filed.
- The flowchart only runs with Acer plugged in and the image mounted, as the oracle does.

**Proved by the trial of 2026-12-27**: n8n launches a Claude agent by a command, nobody at the keyboard. **Left to
prove, first**: an agent launched by n8n doing long work (scripts, files written); a free model reading a passage. If
one fails, a Claude session keeps that box and the flowchart chains the rest.

## While the dev is remote

We decide everything of the maps' work, each choice noted in the map's `suivi.md` with its reason. He is notified
(one sentence, the picture when there is one) only when:

1. a map is finished — its picture and weak points; we go on without waiting for his answer;
2. two maps disagree and no book settles it — both shown, once a map, at the end; meanwhile the most detailed map's
   version is drawn, and noted;
3. a region stays without a map after two rounds — named to him; the map goes on;
4. a gesture cannot be undone — deleting his trial project; nothing else of the kind is planned;
5. a spending — never without him; nothing paid is planned;
6. the coder's session reaches 60 % of its context — it stops with the resume point; he relaunches it.

Every finished map is committed and pushed, with the CMS's content (his call of 2026-12-28).
