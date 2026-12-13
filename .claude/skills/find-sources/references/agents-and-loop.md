# Agents and the Loop

## Team Structure (No Intermediate Zone-Lead)

- **Main session (`historian`):** Owns setup, baseline knowledge (`evidents.md`), 10-year context, top-down sovereign framing, browser-gated reading (BnF, JSTOR, Gallica), final gate (`region_gate.py`), CMS entry (`/enter-in-cms`), indexing, and teardown.
- **Researchers & Readers (`2–3` in parallel max):** `source-researcher` (lots of 10–15 places, Opus, 60 turns) and `book-reader` (single queued books, Opus, 40 turns). Both work directly under the `historian`—never spawn `zone-lead`.
- **Auditor (`1` per run):** `source-auditor` (Sonnet, 20 turns, offline only). Runs `audit_lot.py` and inspects every report against local source files before the `historian` sees it.

## The Closed Loop (`Researchers/Readers` ⇄ `Source-Auditor`)

1. **Spawn & Dispatch:** The `historian` spawns `source-auditor` first (`AUDITOR_ID`), then launches 2–3 `source-researcher` agents in parallel on distinct district lots.
2. **Research & Build:** Each researcher climbs the hierarchical chain (`City → Lord → ... → Sovereign`), saves texts in `ROOT/sources/` or `atlas et livres/livres/`, and generates `ROOT/reports/<LOT>.json` via `build.py`.
3. **Audit Gate:** The researcher sends `ROOT/reports/<LOT>.json` to `AUDITOR_ID` via `SendMessage`.
   - **If `REJECT`:** The auditor returns the exact error list (`quote_mismatch`, `incomplete_chain`, `wikipedia_only_holder`, `date_mismatch`). The researcher fixes the JSON and resubmits (max **2 audit cycles** per lot).
   - **If `AUDIT PASS`:** The auditor certifies the lot to `main` (`historian`).
4. **Book Queue & Second Pass:**
   - Open-access books queued in `ROOT/a-lire.jsonl` are assigned to `book-reader` agents (max 3 in parallel), which also submit their reports to `AUDITOR_ID`.
   - Books behind login walls (BnF, JSTOR, Gallica) are read directly by the `historian` in the dev's Chrome.
5. **Stopping Rule:** Stop the loop when all open questions are resolved, when a pass resolves no new questions, or after **2 audit cycles** per lot. Remaining unresolved cases are the dev's choices in the report (`rapport_html.py`, « Choix du dev nécessaire »), never a page of text.
6. **Consolidation:** Only reports with `AUDIT PASS` are fed into `build_saisie.py` for `region_gate.py` and `/enter-in-cms`.
