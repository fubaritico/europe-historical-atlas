#!/usr/bin/env python3
"""The judge of meaning: does each quotation really say what the report makes it say, at the year, as a fact?

audit_lot.py proves that a quotation is copied word for word; it cannot tell a conditional from a fact, a regnal
year 22 from the map's year, a homage from an effective holding. This script does that, one claim at a time, so that
no claim is judged in the shadow of a long report (the auditor had passed, on 2026-12-14, a conditional of Jahn as
the proof that Basel was Alamannic, and the council of Agde, regnal year 22 of Alaric II, i.e. 506, as a proof for 500).

Three passes, in order:
  1. extraction: every claim of a report (a chain link, a district or town holder witness, an existence, and for a year
     before feudalism a people's royalty, king, capital and suzerain, or a limit between territories) becomes one
     item: the claim in a sentence, the year, the quotation, the work, its declared kind;
  2. flags by script (no model): hedging words, years read in the quotation far from the year, a « where » with no
     page, an old work declared scholarly, the claim's subject not found in the quotation — warnings handed to the
     judge, never a verdict alone;
  3. the judge (a model, through `claude -p`, Sonnet by default): per claim, support (oui / partiel / non) of the
     territory alone — the place exists, it depends on that territory, or on no one — the date the quotation speaks of,
     hypothetical or not (an author's deduction counts as one), whether the quotation names the claim's subject itself
     or the report does (sujet: nomme / identifie / absent), a disappearance it tells (destroyed, abandoned, renamed…);
     and beside, the bonus of the persons: the holder the quotation names (detenteur) and the nature of the bond it says
     (contrôle / hommage / alliance / autre). The bonus reinforces, never withdraws (the dev, 2026-12-21: the chain is
     the territories', the persons a bonus); then one pass of coherence over the whole report.
The verdicts become errors and warnings by fixed rules (`decide`), never by the model. The four blind spots of the plan
(2026-12-17): a quotation that does not name its subject, an author's caution or deduction, an identification made by
the researcher, a name that disappears from the sources — each has its field and its rule. A calendar conflict is an error,
except between claims of peoples, limits and book readers' findings, where two readings that disagree are kept: a warning (divergence_gardee). The year is the report's « year »,
else YEAR, else the year folder of its path (find-sources/<year>/).

Usage:
  python3 -I juge_sens.py extraire <report.json>                      the claims and their flags, as JSON
  python3 -I juge_sens.py juger <report.json> [--modele sonnet] [--lot 8] [--verdicts <file>] [--sans-coherence]
      writes <travail>/audits/<NAME>-juge-c<N>.json (N = next cycle, never overwritten); exit 0 PASS, 1 REJECT,
      3 the judge did not answer (the research stops: no degraded mode, as for the oracle).
  --verdicts <file>: verdicts already given (a JSON list in the judge's format, coherence under the key
      "coherence" if the file is a dict) instead of calling the model — for the tests and for a judgment made elsewhere.
  JUGE_CMD (environment): the command that reads the prompt on stdin, default « claude -p --output-format json
      --max-turns 1 --tools "" --strict-mcp-config --model <modele> » (no tool: a tool call would end the turn unanswered).
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json
import os
import re
import shlex
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audit_lot import (LIMIT_PREFIX, OPEN_LIMIT, finding_place, finding_witnesses, limit_place,  # noqa: E402
                       limit_witnesses, people_place)

SCHOLARLY = {"primary", "scholarly", "historian-atlas"}

# Hedging words of the languages the reports quote. A warning for the judge, never a verdict alone: « wohl » or
# « si » are also plain words.
HEDGES = [
    r"peut-être", r"probablement", r"sans doute", r"vraisemblablement", r"semble", r"il est possible",
    r"on suppose", r"hypoth[eè]se", r"aurait", r"auraient", r"selon la tradition", r"l[ée]gende",
    r"perhaps", r"probably", r"possibly", r"presumably", r"may have", r"might have", r"seems?", r"tradition",
    r"must have", r"must have been", r"likely", r"doubtless", r"apparently", r"supposedly", r"reportedly",
    r"it is said", r"we may suppose", r"a d[ûu]", r"aurait d[ûu]", r"il faut donc", r"on peut penser", r"on en conclut",
    r"anscheinend", r"scheinbar", r"m[üu]ssen wir annehmen", r"ist anzunehmen", r"d[üu]rften",
    r"vermutlich", r"wahrscheinlich", r"d[üu]rfte", r"k[öo]nnte", r"scheint", r"angeblich", r"fragt es sich",
    r"fortasse", r"forsitan", r"ut videtur", r"fertur",
]
HEDGE_RE = re.compile(r"(?<![\w])(" + "|".join(HEDGES) + r")(?![\w])", re.IGNORECASE)
# A German sentence opening on its verb (« Befanden sich … , so … ») is a conditional; so is an « if / wenn / si … ».
CONDITIONAL_RE = re.compile(r"^\W*(befand|befanden|war|waren|hatte|hatten|ist|sind)\b|\b(wenn|falls|if|si)\b", re.IGNORECASE)
# Words of a subject's name that say nothing of which one it is: never searched in the quotation.
GENERIC_WORDS = {"royaume", "comte", "comté", "duche", "duché", "marche", "eveche", "évêché", "archeveche", "archevêché",
                 "abbaye", "seigneurie", "vicomte", "vicomté", "principaute", "principauté", "empire", "peuple", "saint",
                 "sainte", "pays", "kingdom", "county", "duchy", "konigreich", "königreich", "grafschaft", "herzogtum",
                 "bistum", "civitas", "pagus", "regnum", "comitatus"}
WORD_RE = re.compile(r"[^\W\d_]{4,}", re.UNICODE)
PATH_YEAR_RE = re.compile(r"[/\\]find-sources[/\\](\d{3,4})[/\\]")
# The claims whose contradictions are a divergence kept, never a refusal: those of peoples, limits and findings.
DIVERGENCE_TYPES = {"peuple", "limite", "trouvaille"}
# A limit whose status says it is disputed or not read yet is judged as fragile.
FRAGILE_LIMIT = {"contesté", OPEN_LIMIT}
YEAR_RE = re.compile(r"(?<![\d.,])([1-9]\d{2,3})(?![\d])")
PUBLISHED_RE = re.compile(r"\b(1[5-8]\d\d)\b")

PROMPT_HEAD = """Tu es le juge du sens d'un atlas historique. On te donne des affirmations tirées d'un rapport de recherche,
chacune avec la citation qui est censée la prouver. La citation est recopiée mot pour mot d'un livre (OCR : lettres
abîmées possibles, n'en tiens pas compte). Tu ne vérifies pas la copie, c'est déjà fait. Tu vérifies le SENS.

Pour chaque affirmation, juge-la SEULE, sans t'appuyer sur les autres, et uniquement sur ce que dit la citation.
Ta mémoire ne sert qu'à deux choses : convertir une date que la citation donne autrement (année de règne, consulat,
indiction, « eo anno » d'une chronique dont l'année est dans l'œuvre citée), et reconnaître qu'une citation parle
d'une autre personne ou d'un autre lieu homonyme. Jamais à compléter ce que la citation ne dit pas.

Réponds pour chacune :
- "soutien" : l'affirmation ne parle que de territoires (un lieu existe, il dépend de tel territoire, il ne dépend de
  personne). "oui" si la citation l'affirme ; "partiel" si elle en dit une partie ou le rend seulement plausible ;
  "non" si elle ne le dit pas, dit autre chose, ou parle d'un autre. Le soutien juge le territoire seul : une citation
  qui dit que le lieu dépend de ce territoire le soutient "oui" même si elle ne nomme aucun seigneur ni la nature du
  lien. Un hommage ou un tribut disent aussi une dépendance ; une alliance ou un mariage n'en disent aucune.
- "sujet" : le « sujet » donné avec l'affirmation (le lieu, le seigneur, le peuple dont elle parle). "nomme" si la
  citation le nomme elle-même : ce nom, une graphie du même nom, sa forme ancienne usuelle sans doute possible
  (Lugdunum pour Lyon), ou une équivalence que la citation donne (« Avignon (Avennio) ») ; "identifie" si la citation
  nomme autre chose (un autre nom, une forme rare ou douteuse, un titre sans nom) et que c'est le rapport, pas la
  citation, qui en fait ce sujet ; "absent" si la citation ne le nomme pas du tout (« il », « la ville », « mit seinem
  Gebiete », une phrase qui suit celle qui le nommait). null si aucun sujet n'est donné.
- "date_lue" : l'année ou la période dont parle la citation, en chiffres (« 506 », « 461 », « 480-507 »), ou null.
- "date_ok" : "oui" si cette date est l'année demandée ou une période qui la contient ; "proche" si elle en est à
  moins de 15 ans ; "non" au-delà ; "absente" si la citation ne permet aucune date.
- "hypothetique" : true si la citation présente la chose comme une hypothèse, une condition, une tradition ou une
  probabilité (« si… », « sans doute », « vermutlich », « selon la tradition »), ou comme une déduction de l'auteur
  plutôt qu'un fait qu'il rapporte (« must have been », « il a dû », « il faut donc que », « muss … gewesen sein »,
  « on en conclut ») ; false si elle l'affirme comme un fait.
- "detenteur" (bonus) : la personne ou la maison que la citation nomme comme tenant le sujet, ou null si elle n'en
  nomme aucune. Ne compte jamais dans le soutien.
- "nature" (bonus) : la nature du lien si la citation la dit : "controle" (il tient, gouverne, lève l'impôt, commande,
  juge, investit), "hommage" (hommage, tribut, reconnaissance nominale), "alliance" (alliance, mariage, politique),
  "autre" ; null si elle n'en dit rien, et pour une existence. Ne compte jamais dans le soutien.
- "disparition" : si la citation dit que le sujet est détruit, ruiné, abandonné, déserté, rebaptisé, absorbé par un
  autre ou qu'il cesse d'être mentionné : quand (« 451 », « Ve siècle », « sans date ») ; sinon null.
- "raison" : une phrase en français, ce que dit vraiment la citation.

Les indices « drapeaux » viennent d'un script : ce sont des pistes, pas des preuves.

Réponds UNIQUEMENT par un tableau JSON, un objet par affirmation, avec la clé "id" recopiée.

Année demandée : {year}

Affirmations :
"""

COHERENCE_HEAD = """Tu es le juge de cohérence d'un atlas historique. Voici les affirmations d'un même rapport pour
l'année {year}, avec la date que chaque citation donne. Cherche UNIQUEMENT les paires qui ne peuvent pas être vraies
ensemble à cette année, d'après ce que disent les citations elles-mêmes : deux détenteurs du même lieu, un détenteur
mort ou chassé pendant l'année selon une autre citation du rapport (la carte montre alors celui qui tient la plus
longue partie de l'année : dis lequel si les citations le permettent), un lieu donné à deux souverains.
N'invente pas de conflit, ne juge pas l'histoire avec ta mémoire.

Réponds UNIQUEMENT par un tableau JSON (vide s'il n'y a rien) : [{{"ids": ["…", "…"], "raison": "une phrase"}}].

Affirmations :
"""


def norm(text):
    """Collapse whitespace.

    Args:
        text (str | None): any text.

    Returns:
        str: one space between words, trimmed; empty for None.
    """
    return re.sub(r"\s+", " ", text or "").strip()


def fold(text):
    """Lower case without accents: « Genève » -> « geneve ».

    Args:
        text (str | None): any text.

    Returns:
        str: the folded text.
    """
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", (text or "").lower()) if unicodedata.category(c) != "Mn")


def subject_named(quote, subject):
    """Whether the quotation holds one word of the subject's name, by its first five letters, accents and case aside
    (« Avignon » is found in « …undAvignon [Marius… », « Genève » in « Genevensium », « Nevers » in the OCR'd
    « Nevcrs »; « Avennio » is not found for Avignon). A hint for the judge, who knows Avennio is Avignon, never a verdict.

    Args:
        quote (str | None): the quotation.
        subject (str | None): the claim's subject (a place, a lord, a people).

    Returns:
        bool | None: None when the subject has no word to look for (none given, or only generic words).
    """
    words = [w for w in WORD_RE.findall(fold(subject)) if w not in {fold(g) for g in GENERIC_WORDS}]
    if not words:
        return None
    q = fold(quote)
    if any(w[:5] in q for w in words):
        return True
    # an OCR'd letter (« Nevcrs » for Nevers) is the same word
    import difflib
    seen = WORD_RE.findall(q)
    return any(difflib.SequenceMatcher(None, w, x).ratio() >= 0.8 for w in words for x in seen if abs(len(w) - len(x)) <= 2)


def flags_for(quote, work, kind, where, year, subject=None):
    """The script's flags for one witness: warnings handed to the judge.

    Args:
        quote (str): the quotation.
        work (str): the work as the report names it.
        kind (str): the declared kind (primary, scholarly, historian-atlas, encyclopaedia…).
        where (str): the « where » of the witness.
        year (int): the year of the research.
        subject (str | None): the claim's subject; « nom_absent:<subject> » when no word of it is in the quotation.

    Returns:
        list[str]: zero or more of « hedge:<word> », « conditionnel », « annees:<list> loin de <year> »,
        « sans_annee », « ou_sans_page », « ouvrage_ancien:<year> », « nom_absent:<subject> ».
    """
    flags = []
    q = norm(quote)
    for m in sorted({m.group(1).lower() for m in HEDGE_RE.finditer(q)}):
        flags.append("hedge:" + m)
    if CONDITIONAL_RE.search(q) and ("," in q or " so " in q):
        flags.append("conditionnel")
    # Page and line references are not years: « S. 112 », « p. 304 », « 8. 83 » (an OCR'd « S. »), « l. 21124 ».
    dated = re.sub(r"\b(S|p|pp|8|l|col|n°|Bd|t)\.\s*\d+([—–-]\s*\d+)?", " ", q)
    years = sorted({int(y) for y in YEAR_RE.findall(dated) if 200 <= int(y) <= 1900})
    if years:
        if all(abs(y - year) > 15 for y in years):
            flags.append("annees:%s loin de %d" % (",".join(map(str, years)), year))
    else:
        flags.append("sans_annee")
    if where and "p." not in where and "col." not in where and not re.search(r"\b(livre|ch\.|chap|n°|§|[IVXL]+,)", where):
        flags.append("ou_sans_page")
    pub = PUBLISHED_RE.findall(work or "")
    if kind == "scholarly" and pub and int(pub[-1]) < 1880:
        flags.append("ouvrage_ancien:" + pub[-1])
    if subject_named(quote, subject) is False:
        flags.append("nom_absent:" + subject)
    return flags


def report_year(report, report_path):
    """The year a report is judged at.

    Args:
        report (dict): the report.
        report_path (str): its path.

    Returns:
        int: the report's « year », else the YEAR environment variable, else the year folder of the path
        (find-sources/<year>/); 0 when none of the three gives one.
    """
    if report.get("year"):
        return int(report["year"])
    if os.environ.get("YEAR"):
        return int(os.environ["YEAR"])
    m = PATH_YEAR_RE.search(os.path.abspath(report_path))
    return int(m.group(1)) if m else 0


def people_claim(p, year):
    """The sentence a witness of a people is judged against: everything the report says of the people at the year.

    Args:
        p (dict): a people of the report ('people', 'royaute', 'roi_500', 'capitale', 'suzerain_effectif', 'de_jure').
        year (int): the year.

    Returns:
        str: the claim; a witness supports it when its quotation affirms at least one of the points.
    """
    parts = [("royauté", p.get("royaute")), ("roi", p.get("roi_500")), ("capitale", p.get("capitale")),
             ("suzerain de fait", p.get("suzerain_effectif")), ("suzerain de droit", p.get("de_jure"))]
    said = " ; ".join("%s : %s" % (k, v) for k, v in parts if v)
    return "En %d, le peuple « %s » existe%s. La citation doit affirmer au moins l'un de ces points." % (
        year, p.get("people") or "?", (" — " + said) if said else "")


def finding_claim(f, year):
    """The sentence a witness of a book reader's finding is judged against.

    Args:
        f (dict): a finding ('name', 'asWritten', 'location', 'ruler', 'subjection', 'dateOfPassage'; or 'event').
        year (int): the year.

    Returns:
        str: the claim; a witness supports it when its quotation names the people (or the event) and affirms at least
        one of the points.
    """
    if f.get("event") and not f.get("name"):
        return "En %d, l'événement « %s » a lieu. La citation doit l'affirmer." % (year, f.get("event"))
    parts = [("écrit", f.get("asWritten")), ("lieu", f.get("location")), ("souverain", f.get("ruler") or f.get("who")),
             ("sujétion", f.get("subjection") or f.get("under"))]
    said = " ; ".join("%s : %s" % (k, v) for k, v in parts if v)
    return "Vers %d, le peuple « %s » existe%s. La citation doit le nommer et affirmer au moins l'un de ces points." % (
        year, f.get("name") or "?", (" — " + said) if said else "")


def extract_claims(report, year):
    """Every claim of a report, one item each.

    Args:
        report (dict): a researcher's or reader's report ('districts', 'towns', 'territories', 'peoples', 'limits',
            'findings').
        year (int): the year of the research.

    Returns:
        list[dict]: items {'id', 'type' (lien | detenteur | existence | peuple | limite | trouvaille), 'affirmation',
        'sujet' (what the quotation must name: the place, the lord of a link, the people; None for a limit), 'citation',
        'oeuvre', 'kind', 'ou', 'drapeaux', 'fragile', 'lieu'}.
    """
    items = []

    def add(cid, ctype, claim, w, fragile, place, subject=None):
        if not isinstance(w, dict):
            return
        items.append({
            "id": cid, "type": ctype, "affirmation": claim, "sujet": subject, "citation": norm(w.get("quote")),
            "oeuvre": w.get("work") or "", "kind": w.get("kind") or "", "ou": w.get("where") or "",
            "drapeaux": flags_for(w.get("quote"), w.get("work"), w.get("kind"), w.get("where"), year, subject),
            "fragile": bool(fragile), "lieu": place,
        })

    for i, d in enumerate(report.get("districts") or []):
        name = d.get("district") or "?"
        fragile = d.get("fragile")
        for j, link in enumerate(d.get("chain") or []):
            lord, above, status = link.get("lord"), link.get("holdsOf"), link.get("status")
            here = "« %s »" % name if j == 0 else lord
            if above:
                claim = "En %d, %s dépend de %s." % (year, here, above)
            elif status == "independent":
                claim = "En %d, %s ne dépend de personne (indépendant)." % (year, here)
            else:
                claim = "En %d, %s est au sommet de la chaîne de « %s » (%s)." % (year, here, name, status)
            add("D%d.c%d" % (i, j), "lien", claim, link.get("witness"), fragile, name, lord)
        for j, w in enumerate(d.get("witnesses") or []):
            add("D%d.w%d" % (i, j), "detenteur", "En %d, le territoire « %s » existe." % (year, name), w, fragile, name, name)
        for j, w in enumerate(d.get("independenceWitnesses") or []):
            add("D%d.i%d" % (i, j), "lien", "En %d, « %s » ne dépend d'aucun souverain." % (year, name), w, fragile, name, name)

    # A territory with no town (REPO-764): each link of its chain is a claim, as a district's.
    for i, r in enumerate(report.get("territories") or []):
        name = r.get("territory") or "?"
        for j, link in enumerate(r.get("chain") or []):
            lord, above, status = link.get("lord"), link.get("holdsOf"), link.get("status")
            if above:
                claim = "En %d, %s dépend de %s." % (year, lord, above)
            elif status == "independent":
                claim = "En %d, %s ne dépend de personne (indépendant)." % (year, lord)
            else:
                claim = "En %d, %s est au sommet de la chaîne de « %s » (%s)." % (year, lord, name, status)
            add("R%d.c%d" % (i, j), "lien", claim, link.get("witness"), r.get("fragile"), name, lord)
        first = (r.get("chain") or [{}])[0]
        claim = ("En %d, %s dépend de %s." % (year, first.get("lord"), first.get("holdsOf")) if first.get("holdsOf")
                 else "En %d, %s ne dépend de personne (indépendant)." % (year, first.get("lord")))
        for j, w in enumerate(r.get("witnesses") or []):
            add("R%d.w%d" % (i, j), "lien", claim, w, r.get("fragile"), name, first.get("lord"))

    for i, t in enumerate(report.get("towns") or []):
        name, holder = t.get("name") or "?", t.get("holder")
        fragile = t.get("fragile")
        if holder:
            above = t.get("districtRef") or holder
            for j, w in enumerate(t.get("witnesses") or []):
                add("T%d.w%d" % (i, j), "detenteur", "En %d, %s dépend de %s." % (year, name, above), w, fragile, name, name)
        ex = (t.get("existence") or {}).get("witness")
        if ex:
            state = t.get("existedAtYear")
            claim = ("En %d, %s n'existe pas encore." % (year, name)) if state == "not-yet" else ("%s existe en %d (ou avant, sans disparition connue)." % (name, year))
            add("T%d.ex" % i, "existence", claim, ex, fragile, name, name)

    for i, p in enumerate(report.get("peoples") or []):
        name = people_place(p.get("people"))
        claim = people_claim(p, year)
        for j, w in enumerate(p.get("witnesses") or []):
            add("P%d.w%d" % (i, j), "peuple", claim, w, p.get("fragile"), name, p.get("people"))

    for i, l in enumerate(report.get("limits") or []):
        place = limit_place(l.get("between"))
        claim = "En %d, la limite entre %s passe par %s." % (year, place[len(LIMIT_PREFIX):], l.get("feature") or l.get("limit") or "?")
        fragile = l.get("fragile") or l.get("status") in FRAGILE_LIMIT
        for j, w in enumerate(limit_witnesses(l)):
            add("L%d.w%d" % (i, j), "limite", claim, w, fragile, place)

    for i, f in enumerate(report.get("findings") or []):
        claim, place = finding_claim(f, year), finding_place(f)
        for j, w in enumerate(finding_witnesses(f)):
            add("F%d.w%d" % (i, j), "trouvaille", claim, w, f.get("fragile"), place, f.get("name") or f.get("event"))
    return items


RANK = {"oui": 2, "partiel": 1, "non": 0}
# What the judge is shown of a claim (chasse.py sends the same).
JUDGE_KEYS = ("id", "type", "affirmation", "sujet", "citation", "oeuvre", "kind", "drapeaux")


def judge_row(it):
    """A claim as the judge sees it (JUDGE_KEYS; « sujet » None when the claim has none)."""
    return {key: it.get(key) for key in JUDGE_KEYS}


def years_in(text):
    """The years written in a date the judge read: « 480-507 » -> [480, 507]; « Ve siècle » -> [].

    Args:
        text (str | int | None): the date.

    Returns:
        list[int]: the years.
    """
    return [int(m) for m in re.findall(r"\d{3,4}", str(text or ""))]


def group_claims(items):
    """Group the witnesses of one same claim (a town's holder may rest on several quotations).

    Args:
        items (list[dict]): the claims from extract_claims.

    Returns:
        list[list[dict]]: one list per claim (same place, type and sentence), in report order.
    """
    groups, order = {}, []
    for it in items:
        key = (it["lieu"], it["type"], it["affirmation"])
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append(it)
    return [groups[k] for k in order]


def decide(group, by_id, year):
    """Turn the verdicts of one claim's witnesses into errors and warnings, by fixed rules (never by the model).

    The claim stands on its best witness. Rules:
      - no witness supports it (all « non ») → error semantic_unsupported;
      - the best is « partiel »: error partial_support_not_fragile, unless the claim is fragile, two partial witnesses
        from two different works corroborate it (then a warning), or the bonus reinforces it: a partial witness that
        names the holder or the nature of the bond (then a warning renforce_par_les_personnes);
      - every supporting witness is hypothetical and the claim is not fragile → error hypothetical_witness;
      - a holder, a link, a people or a limit whose supporting witnesses all speak of another year (« non ») → error date_mismatch,
        a warning when fragile; all undated → warning date_absent;
      - an existence attested only more than 15 years after the year → error (less: a warning); only long before,
        or undated → warning;
      - a witness that says nothing of the claim while another supports it → warning temoin_inutile (remove it);
      - no supporting witness names the subject (« absent ») → error subject_not_named; some name something else and the
        report made it the subject (« identifie »), none names it → error identification_du_chercheur; both a warning
        when fragile (a claim with no « sujet » verdict, as a limit, is not concerned);
      - a supporting witness whose quotation has a hedging word or a conditional, judged a fact → warning
        prudence_non_retenue (to read again by hand);
      - an existence some witness says ended (« disparition ») at or before the year → error existence_contredite
        (a warning when fragile);
      - an existence last attested more than 15 years before the year, nothing after → error existence_non_suivie: the
        continuity is assumed (a warning existence_far when fragile, or undated).

    Args:
        group (list[dict]): the witnesses of one claim (group_claims).
        by_id (dict): the judge's verdicts by claim id.
        year (int): the year of the research.

    Returns:
        tuple[list[dict], list[dict]]: (errors, warnings), each {'place', 'check', 'detail'} as audit_lot.py writes them.
    """
    errors, warnings = [], []
    first = group[0]
    place = "%s [%s]" % (first["lieu"], ",".join(it["id"] for it in group))
    fragile = any(it["fragile"] for it in group)
    pairs = [(it, by_id.get(it["id"])) for it in group]
    missing = [it["id"] for it, v in pairs if not v]
    if missing:
        errors.append({"place": place, "check": "juge_sans_verdict", "detail": "Pas de verdict pour %s : à rejuger." % ", ".join(missing)})
        return errors, warnings
    best = max(RANK.get(v.get("soutien"), 0) for _, v in pairs)
    support = [(it, v) for it, v in pairs if RANK.get(v.get("soutien"), 0) >= 1]
    reasons = " | ".join("%s : %s" % (it["id"], v.get("raison", "")) for it, v in pairs)[:900]

    def err(check, detail):
        errors.append({"place": place, "check": check, "detail": "%s — %s" % (detail, reasons)})

    def warn(check, detail, who=None):
        warnings.append({"place": who or place, "check": check, "detail": detail})

    if best == 0:
        fix = "existedAtYear: unknown + fragile: true" if first["type"] == "existence" else "holder null + fragile: true"
        err("semantic_unsupported", "Aucune citation ne dit « %s ». Un autre témoin, ou %s." % (first["affirmation"], fix))
        return errors, warnings
    if best == 1:
        works = {it["oeuvre"] for it, _ in support}
        bonus = [v for _, v in support if v.get("detenteur") or v.get("nature") in {"controle", "hommage"}]
        if bonus:
            warn("renforce_par_les_personnes", "Soutien partiel du territoire, renforcé par ce que la citation dit des personnes : %s." % (
                ", ".join(str(v.get("detenteur") or v.get("nature")) for v in bonus)))
        elif len(support) >= 2 and len(works) >= 2:
            warn("partial_corroborated", "Soutien partiel seulement, mais par %d œuvres : à dire dans la note." % len(works))
        elif not fragile:
            err("partial_support_not_fragile", "Les citations ne soutiennent « %s » qu'en partie. Un témoin qui l'affirme, ou fragile: true." % first["affirmation"])
    for it, v in pairs:
        if RANK.get(v.get("soutien"), 0) == 0:
            warn("temoin_inutile", "Ce témoin ne dit pas l'affirmation : le retirer. %s" % v.get("raison", ""), "%s [%s]" % (it["lieu"], it["id"]))
    named = [v.get("sujet") for _, v in support if v.get("sujet") in ("nomme", "identifie", "absent")]
    if named and len(named) == len(support) and "nomme" not in named:
        if "identifie" in named:
            check, text = "identification_du_chercheur", ("Les citations ne nomment pas « %s » : c'est le rapport qui fait le rapprochement. "
                                                          "Un témoin qui le nomme ou qui donne l'équivalence, ou fragile: true." % first.get("sujet"))
        else:
            check, text = "subject_not_named", ("Aucune citation ne nomme « %s ». Une citation qui le nomme (la phrase d'avant, "
                                                 "souvent), ou fragile: true." % first.get("sujet"))
        if fragile:
            warn(check, text, place)
        else:
            err(check, text)
    for it, v in support:
        hedged = [f for f in it.get("drapeaux") or [] if f.startswith("hedge:") or f == "conditionnel"]
        if hedged and v.get("hypothetique") is False:
            warn("prudence_non_retenue", "%s jugée comme un fait malgré %s : à relire." % (it["id"], ", ".join(hedged)),
                 "%s [%s]" % (it["lieu"], it["id"]))
    if all(v.get("hypothetique") for _, v in support) and not fragile:
        err("hypothetical_witness", "Les citations présentent la chose comme hypothèse, condition ou tradition, pas comme un fait. Un témoin qui l'affirme, ou fragile: true.")
    dates = [v.get("date_ok") for _, v in support]
    read = ", ".join(str(v.get("date_lue")) for _, v in support if v.get("date_lue"))
    if first["type"] in {"lien", "detenteur", "peuple", "limite", "trouvaille"}:
        if dates and all(d == "non" for d in dates):
            if fragile:
                warn("date_far_fragile", "Les citations parlent de %s, pas de %d ; marqué fragile." % (read, year), place)
            else:
                err("date_mismatch", "Les citations parlent de %s, pas de %d. Un témoin de l'année, ou les deux dates qui l'encadrent et fragile: true." % (read, year))
        elif dates and all(d in {"absente", "non"} for d in dates):
            warn("date_absent", "Aucune citation ne date le fait à %d (lu : %s)." % (year, read or "rien"), place)
        elif dates and all(d in {"absente", "non", "proche"} for d in dates):
            warn("date_proche", "Le fait est lu à %s, pas à %d : la continuité est supposée." % (read, year), place)
    else:
        years = [y for _, v in support for y in years_in(v.get("date_lue"))]
        not_yet = "pas encore" in first["affirmation"]
        ended = [(it, v) for it, v in pairs if v.get("disparition") not in (None, "", False)]
        ended_before = [(it, v) for it, v in ended if not years_in(v.get("disparition")) or min(years_in(v.get("disparition"))) <= year]
        if ended_before and not not_yet:
            text = "Une citation dit que le lieu disparaît (%s) : %s. Un témoin qui l'atteste après, ou existedAtYear: unknown." % (
                ", ".join("%s : %s" % (it["id"], v.get("disparition")) for it, v in ended_before), ended_before[0][1].get("raison", ""))
            if fragile:
                warn("existence_contredite", text, place)
            else:
                err("existence_contredite", text)
        if years and min(years) > year + 15 and not not_yet:
            err("existence_after_year", "La première attestation lue (%s) est bien postérieure à %d : un témoin plus ancien, ou existedAtYear: unknown." % (read, year))
        elif years and min(years) > year and "pas encore" not in first["affirmation"]:
            warn("existence_attestee_apres", "Attesté seulement à %s, peu après %d." % (read, year), place)
        elif years and max(years) < year - 15 and not not_yet and not fragile and all(years_in(v.get("date_lue")) for _, v in support):
            err("existence_non_suivie", "Dernière attestation lue : %s. Rien ne dit que le lieu existe encore en %d : un témoin "
                "plus proche de %d (une liste d'évêques, un concile, une chronique), ou fragile: true." % (read, year, year))
        elif dates and all(d in {"non", "absente"} for d in dates):
            warn("existence_far", "Le lieu n'est attesté qu'à %s, pas autour de %d." % (read or "aucune date", year), place)
    return errors, warnings


def parse_json_array(text):
    """The first JSON array in a model's answer (it may wrap it in prose or a code fence).

    Args:
        text (str): the answer.

    Returns:
        list: the array.

    Raises:
        ValueError: when no array can be read.
    """
    return first_json(text, list)


def first_json(text, kind):
    """The first complete JSON value of a kind in a model's answer, whatever comes before or after it (2026-12-16,
    L1-inde-nord-t2: an array followed by more text gave « Extra data » when the slice ran to the last « ] »).

    Args:
        text (str | None): the answer.
        kind (type): list or dict.

    Returns:
        list | dict: the value.

    Raises:
        ValueError: when no value of that kind can be read.
    """
    text = text or ""
    opening = "[" if kind is list else "{"
    decoder = json.JSONDecoder()
    start = text.find(opening)
    while start >= 0:
        try:
            value, _ = decoder.raw_decode(text, start)
            if isinstance(value, kind):
                return value
        except json.JSONDecodeError:
            pass
        start = text.find(opening, start + 1)
    raise ValueError("pas de %s JSON dans la réponse" % ("tableau" if kind is list else "objet"))


def model_cwd():
    """A neutral folder to run the model command in, so that no project instructions (CLAUDE.md) and no project hooks
    of the repository are loaded with each claim: the Acer disk's workspaces/bulk-entry/modele/ when the disk is there
    (the skill's own folder, never emptied: TMP/ is emptied at the end of every task, the dev, 2026-12-13), else the system's
    temporary folder. MODELE_CWD overrides it.

    Returns:
        str: the folder (created when missing).
    """
    d = os.environ.get("MODELE_CWD")
    if not d:
        d = f"{ARCHIVE}/workspaces/bulk-entry/modele" if os.path.isdir(ARCHIVE) else os.path.join(tempfile.gettempdir(), "atlas-modele")
    os.makedirs(d, exist_ok=True)
    return d


# What the last call_model said of its own cost (claude -p --output-format json: total_cost_usd, duration_ms, usage);
# read by chasse.py to measure the real cost of a hunt (2026-12-15). Empty when the command gave no such JSON.
LAST_CALL = {}


def call_model(prompt, model, cmd_env="JUGE_CMD"):
    """Send one prompt to the model command and return its answer's text.

    Args:
        prompt (str): the whole prompt (sent on stdin).
        model (str): the model name for the default command.
        cmd_env (str): the environment variable that may replace the command (JUGE_CMD, CHASSE_CMD).

    Returns:
        str: the answer.

    Raises:
        RuntimeError: when the command fails or answers nothing readable.
    """
    # No tool at all (--tools "" for the built-in ones, --strict-mcp-config for the MCP servers): the model answers in
    # text, or under --max-turns 1 a tool call ends the turn with no answer (2026-12-16, L1-inde-nord-t2: stop_reason
    # « tool_use », the judge out of service twice).
    cmd = os.environ.get(cmd_env) or 'claude -p --output-format json --max-turns 1 --tools "" --strict-mcp-config --model %s' % model
    LAST_CALL.clear()
    run = subprocess.run(shlex.split(cmd), input=prompt, capture_output=True, text=True, timeout=900, cwd=model_cwd())
    if run.returncode != 0:
        raise RuntimeError("le modèle a échoué (%s) : %s" % (run.returncode, (run.stderr or run.stdout)[:500]))
    out = run.stdout.strip()
    try:
        wrapped = json.loads(out)
        if isinstance(wrapped, dict):
            for key in ("total_cost_usd", "duration_ms", "num_turns"):
                if key in wrapped:
                    LAST_CALL[key] = wrapped[key]
            usage = wrapped.get("usage") or {}
            for key in ("input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"):
                if isinstance(usage.get(key), (int, float)):
                    LAST_CALL[key] = usage[key]
            if wrapped.get("is_error") or str(wrapped.get("subtype", "")).startswith("error"):
                raise RuntimeError("le modèle n'a pas répondu (%s)" % (wrapped.get("subtype") or wrapped.get("result") or "erreur")[:300])
            if "result" in wrapped:
                return wrapped["result"]
    except json.JSONDecodeError:
        pass
    return out


def judge_items(items, year, model, batch):
    """Ask the judge, a few claims per call, each judged alone.

    Args:
        items (list[dict]): the claims.
        year (int): the year.
        model (str): the model.
        batch (int): claims per call.

    Returns:
        list[dict]: the verdicts, one per claim answered.
    """
    verdicts = []
    for k in range(0, len(items), batch):
        chunk = [judge_row(it) for it in items[k:k + batch]]
        prompt = PROMPT_HEAD.format(year=year) + json.dumps(chunk, ensure_ascii=False, indent=1)
        verdicts.extend(parse_json_array(call_model(prompt, model)))
    return verdicts


def judge_coherence(items, verdicts, year, model):
    """One pass over the whole report for claims that cannot be true together at the year.

    Args:
        items (list[dict]): the claims.
        verdicts (list[dict]): their verdicts (for the date each quotation gives).
        year (int): the year.
        model (str): the model.

    Returns:
        list[dict]: conflicts {'ids', 'raison'}.
    """
    by_id = {v.get("id"): v for v in verdicts}
    rows = [{"id": it["id"], "affirmation": it["affirmation"], "date_lue": (by_id.get(it["id"]) or {}).get("date_lue"),
             "citation": it["citation"][:400]} for it in items if it["type"] != "existence"]
    if len(rows) < 2:
        return []
    prompt = COHERENCE_HEAD.format(year=year) + json.dumps(rows, ensure_ascii=False, indent=1)
    return parse_json_array(call_model(prompt, model))


def next_cycle_path(report_path):
    """Where this judgment is written: <travail>/audits/<NAME>-juge-c<N>.json, N the next free cycle.

    Args:
        report_path (str): the report's path (<travail>/reports/<NAME>.json).

    Returns:
        str: the path, never an existing file.
    """
    rdir = os.path.dirname(os.path.abspath(report_path))
    adir = os.path.join(os.path.dirname(rdir), "audits")
    os.makedirs(adir, exist_ok=True)
    name = os.path.splitext(os.path.basename(report_path))[0]
    n = 1
    while os.path.exists(os.path.join(adir, "%s-juge-c%d.json" % (name, n))):
        n += 1
    return os.path.join(adir, "%s-juge-c%d.json" % (name, n))


def judge_report(report_path, model="sonnet", batch=8, verdicts_file=None, coherence=True, coherence_fn=None):
    """Judge every claim of a report and write the result.

    Args:
        report_path (str): the report.
        model (str): the judge's model.
        batch (int): claims per call.
        verdicts_file (str | None): verdicts given instead of calling the model.
        coherence (bool): run the coherence pass.
        coherence_fn (callable | None): (items, verdicts, year) -> conflicts, run even with verdicts given (chasse.py
            passes its own); None: the model's coherence pass, only when the verdicts are not given.

    Returns:
        dict: {'report', 'year', 'status', 'checkedCount', 'errors', 'warnings', 'verdicts', 'coherence', 'path'}.
    """
    with open(report_path, encoding="utf-8") as f:
        report = json.load(f)
    year = report_year(report, report_path)
    if not year:
        raise ValueError("le rapport ne donne pas son année (clé « year »), YEAR n'est pas posé et son chemin n'a pas de dossier find-sources/<année>/")
    items = extract_claims(report, year)
    conflicts = []
    if verdicts_file:
        with open(verdicts_file, encoding="utf-8") as f:
            given = json.load(f)
        verdicts = given.get("verdicts", []) if isinstance(given, dict) else given
        conflicts = given.get("coherence", []) if isinstance(given, dict) else []
        judge = (given.get("juge") if isinstance(given, dict) else None) or "verdicts donnés : " + os.path.basename(verdicts_file)
        if coherence and coherence_fn:
            conflicts = list(conflicts) + list(coherence_fn(items, verdicts, year) or [])
    else:
        judge = os.environ.get("JUGE_CMD") or "claude -p --model %s" % model
        verdicts = judge_items(items, year, model, batch)
        if coherence:
            conflicts = (coherence_fn or (lambda i, v, y: judge_coherence(i, v, y, model)))(items, verdicts, year)
    by_id = {v.get("id"): v for v in verdicts}
    errors, warnings = [], []
    for group in group_claims(items):
        e, w = decide(group, by_id, year)
        errors += e
        warnings += w
    if not items:
        errors.append({"place": os.path.basename(report_path), "check": "nothing_judged",
                       "detail": "Aucune affirmation à juger (ni district, ville, territoire, peuple, limite ou trouvaille avec une citation) : rien n'a été jugé."})
    places = {it["id"]: it["lieu"] for it in items}
    types = {it["id"]: it["type"] for it in items}
    for c in conflicts:
        ids = c.get("ids") or []
        if ids and all(types.get(i) in DIVERGENCE_TYPES for i in ids):
            # Two readings of a people or a limit that disagree are kept on purpose (the dev, 2026-12-16: « la contradiction
            # est signalée, mais elle ne provoque pas de refus »): a warning, never an error.
            warnings.append({"place": " / ".join("%s [%s]" % (places.get(i, "?"), i) for i in ids), "check": "divergence_gardee",
                             "detail": "Deux lectures ne tiennent pas ensemble en %d : %s Gardées toutes les deux, la divergence est signalée." % (year, c.get("raison") or "")})
            continue
        errors.append({"place": " / ".join("%s [%s]" % (places.get(i, "?"), i) for i in ids), "check": "calendar_conflict",
                       "detail": "Deux affirmations du rapport ne tiennent pas ensemble en %d : %s La carte montre celui qui tient la plus longue partie de l'année ; l'autre devient une divergence datée." % (year, c.get("raison") or "")})
    res = {"report": os.path.basename(report_path), "year": year, "juge": judge, "status": "PASS" if not errors else "REJECT",
           "checkedCount": len(items), "errors": errors, "warnings": warnings,
           "verdicts": [dict(v, affirmation=next((it["affirmation"] for it in items if it["id"] == v.get("id")), None)) for v in verdicts],
           "coherence": conflicts}
    path = next_cycle_path(report_path)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    res["path"] = path
    return res


def latest_judgment(report_path):
    """The last judgment of a report, if it is still valid (written after the report's last change).

    Args:
        report_path (str): the report (<travail>/reports/<NAME>.json).

    Returns:
        dict | None: {'status', 'path', 'errors'} of the newest <NAME>-juge-c<N>.json, or None when there is none or
        when the report was changed after it (a judgment of an older version judges nothing).
    """
    adir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(report_path))), "audits")
    name = os.path.splitext(os.path.basename(report_path))[0]
    found = []
    if os.path.isdir(adir):
        for f in os.listdir(adir):
            m = re.fullmatch(re.escape(name) + r"-juge-c(\d+)\.json", f)
            if m:
                found.append((int(m.group(1)), os.path.join(adir, f)))
    if not found:
        return None
    path = max(found)[1]
    if os.path.getmtime(path) < os.path.getmtime(report_path):
        return None
    with open(path, encoding="utf-8") as f:
        res = json.load(f)
    return {"status": res.get("status"), "path": path, "errors": res.get("errors", [])}


def main(argv):
    """Command line: extraire | juger.

    Args:
        argv (list[str]): the arguments after the script's name.

    Returns:
        int: the exit code.
    """
    if len(argv) < 2 or argv[0] not in {"extraire", "juger"}:
        print(__doc__, file=sys.stderr)
        return 2
    cmd, report_path, rest = argv[0], argv[1], argv[2:]
    if cmd == "extraire":
        with open(report_path, encoding="utf-8") as f:
            report = json.load(f)
        year = report_year(report, report_path)
        print(json.dumps(extract_claims(report, year), ensure_ascii=False, indent=1))
        return 0
    opts = {"--modele": "sonnet", "--lot": "8", "--verdicts": None}
    coherence = True
    k = 0
    while k < len(rest):
        if rest[k] == "--sans-coherence":
            coherence = False
            k += 1
        elif rest[k] in opts and k + 1 < len(rest):
            opts[rest[k]] = rest[k + 1]
            k += 2
        else:
            print("option inconnue : %s" % rest[k], file=sys.stderr)
            return 2
    try:
        res = judge_report(report_path, opts["--modele"], int(opts["--lot"]), opts["--verdicts"], coherence)
    except (RuntimeError, ValueError, subprocess.TimeoutExpired, json.JSONDecodeError) as e:
        print("JUGE HORS SERVICE — arrêt : %s" % e, file=sys.stderr)
        return 3
    summary = {k: res[k] for k in ("report", "status", "checkedCount", "path")}
    summary["errors"] = res["errors"]
    summary["warnings"] = len(res["warnings"])
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0 if res["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
