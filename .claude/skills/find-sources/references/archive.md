# The archive

> Moved out of `SKILL.md` on 2026-12-09, word for word, when the page was cut under 5 000 tokens (Claude Code keeps only
> the first 5 000 tokens of a skill after a compaction). The checklist in `SKILL.md` names each step; this is its detail.

## The archive — `/Volumes/Acer/atlas-historien/` — the research's workspace

The external disk the dev allocates — **not given, not mine** — and **the single source of truth of the research**:
everything a research reads, downloads, tries and finds lives there, nothing on the internal disk, nothing in the
scratchpad. **What can serve again is at the root; what belongs to one year and one zone is under that year.**
Being allocated: tidy and readable by a person, every folder with its `fiche.md`; nothing of his touched
(`ATLAS-BOOKS/`; his PDFs gathered in `bibliotheque/` on 2026-11-23, at his word); nothing deleted without his word; never filled for nothing. French names;
what a person reads is a `.md`.

```
atlas-historien/
├── LISEZ-MOI.md              how it is filed, one page
├── journal/                  the journal he follows (pnpm research-log): one file a day, YYYY-MM-DD.log; ancien/ the single file before 24/11
├── registre/attempts.jsonl   every attempt of every research (research_log.py attempt); the gate reads it
├── ouvrages/                 REUSABLE — one folder per work, once: <author>-<year>-<short-title>/
│   ├── index.md              every work: author, title, what it covers (regions, centuries), the researches it served
│   └── <work>/               fiche.md · texte.txt · livre.pdf · pages/p-<n>.png — fetched straight here
├── lieux/                    REUSABLE — per place, the dated sentences read before 2026-11-23 (primings, never proofs)
├── bibliotheque.md           the works on the project's disk and his paper atlases: what each covers, its licence
├── outils/                   py (runs a script with the libraries) · python/ (pypdf, pillow… — pip --target, exFAT has no venv)
├── cartes/<year>/            my copies of a map before I draw on it, kept until his word
└── <year>/<zone>/            ONE RESEARCH
    ├── fiche.md              what was asked, when, where it stands, what is left
    ├── donne/                what the dev gave, numbered
    ├── recherches/           lectures.md · essais.md · journal.log (its part) · avant-2026-11-23/ (quality not assured)
    ├── resultats/            extraits.md · note-de-region.md · saisie.json · rapport.html
    └── travail/              the work in progress: Wikipedia pages, lots, copies — emptied at the end, on his word
```

- `<work>/fiche.md`: author, title, publisher, year, kind, in copyright or not, where found and when, its
  contents and index, the pages read and for which research.
- `recherches/lectures.md`: one line per reading — work (its folder), pages, question, result. It never copies a
  work, it points to it; the work's `fiche.md` lists the research in return.
- `recherches/essais.md`: every attempt — channel, words, found or nothing.
- `resultats/extraits.md`: every sentence kept — work, page, quotation, what it bears on.
- A work in copyright is marked so: its facts are read, its plates and images never reused in the atlas.
- **The oracle — built 2026-11-25 (epic REPO-538, plan `files/plans/historian/oracle.md`).** A TypeScript project on
  this disk, `outils/oracle/` (its own git), its data in `oracle-data/`: the catalogue of every filed book
  (`catalog has` before any download — `find_book.py get` and `archive.py work` refuse a book already filed), a
  full-text index of all their passages (FTS5, accents ignored), embeddings by `bge-m3` on a dedicated Ollama
  (port 11435, model in `outils/ollama-models/`), and `search` / `recall` — also as the MCP server `oracle` of the
  lead, researcher and reader agents. **Asked first, before any book is opened or downloaded.** Not a source: a
  passage it returns is its book's witness, re-read in the text. Re-indexed at the end of each zone
  (step 24: `node outils/oracle/src/cli.ts index build`, Node 24, then `embed` detached; the gate refuses a
  region while a book filed is not indexed). Every text is still filed
  with its page numbers where the scan has them.
