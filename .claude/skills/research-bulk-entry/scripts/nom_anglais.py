"""The English name of a territory a script creates — required: the CMS refuses a territory without it, and the dev's
rule (2026-11-22) is that a translation field never stays empty (« Quand on crée un champ de traduction, il ne peut pas
rester vide »). Every script that creates a territory asks its English name here.

Where it is read, in this order:
  1. Wikidata's English label of the territory's QID, when it says the same kind of territory (« County of Foix » for a
     comté; never « Roman Catholic Diocese of … » for an évêché, nor a French label left in English);
  2. the name composed: the word of the territory (« comté » → « County ») and its proper name as the base already
     writes it in English (« Bourgogne » → « Burgundy »). A proper name the base does not have, or has under several
     English names (Vienne: Vienne, Vienna), is kept as it is, and said, to be checked;
  3. Wikidata's label whatever its kind, when the name cannot be composed.
None when nothing gives it: the territory is then listed by the caller, never created with its French name as English.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chasse_noms import fold  # noqa: E402
from premiere_passe import entity_of  # noqa: E402

#: The word a territory's name begins with, French → English.
TERMS = {
    "empire": "Empire", "royaume": "Kingdom", "grand-duché": "Grand Duchy", "duché": "Duchy", "comté": "County",
    "vicomté": "Viscounty", "principauté": "Principality", "marquisat": "Marquisate", "marche": "March",
    "seigneurie": "Lordship", "baronnie": "Barony", "châtellenie": "Castellany", "république": "Republic",
    "commune": "Commune", "sultanat": "Sultanate", "califat": "Caliphate", "khanat": "Khanate", "émirat": "Emirate",
    "taïfa": "Taifa", "despotat": "Despotate", "évêché": "Bishopric", "archevêché": "Archbishopric",
    "abbaye": "Abbey", "sénéchaussée": "Seneschalty", "bailliage": "Bailiwick", "viguerie": "Viguerie",
}
_ENGLISH = re.compile(r"^(?:the )?(?:%s|earldom|march) of (?:the )?(.+)$" % "|".join(sorted(set(TERMS.values()), key=len, reverse=True)), re.I)
_LINK = r"(de la |de l['’]|du |de |d['’])"


def _split(name):
    """A French name cut into its word and its proper names: « comté de Valentinois et Diois » → (« comté »,
    [« Valentinois », « Diois »]); None when it does not read « <word> de <name> »."""
    first, _, rest = (name or "").strip().partition(" ")
    m = re.match("^" + _LINK + r"(\S.*)$", rest)
    if first.lower() not in TERMS or not m or re.search(r"[(),]", rest):
        return None
    parts = re.split(r"(?<=\S) et (?=\S)", m.group(1) + m.group(2))
    out = []
    for p in parts:
        q = re.match("^" + _LINK + r"(\S.*)$", p)
        article = {"de la ": "La ", "de l'": "L'", "de l’": "L'"}.get(q.group(1), "") if q else ""
        proper = q.group(2) if q else p
        if not proper[0].isupper():
            return None  # « comté de la ville de … »: words to translate, not a name
        out.append(article + proper)
    return first.lower(), out


class EnglishNames(object):
    """The English names of the territories, read from Wikidata and from the base.

    Args:
        db (sqlite3.Connection): the CMS's base, read-only.
        fetch (callable | None): a URL → its JSON; None reads the base alone.
    """

    def __init__(self, db, fetch=None):
        self.db, self.fetch, self._known = db, fetch, None

    def _proper_names(self):
        """Each French proper name of the base → its English forms, from its territories and its places —
        the accents kept: the Breton Léon is not the Spanish León."""
        if self._known is None:
            self._known = {}
            sql = ("select r.name, o.form from {0} r join {0}_other_names o on o._parent_id = r.id "
                   "where o.language = 'en' and r.deleted_at is null")
            for french, english in self.db.execute(sql.format("territories")):
                cut, m = _split(french), _ENGLISH.match(english)
                if cut and m and len(cut[1]) == 1:
                    self._known.setdefault(cut[1][0].lower(), set()).add(m.group(1))
            for french, english in self.db.execute(sql.format("places")):
                self._known.setdefault(french.lower(), set()).add(english)
        return self._known

    def of(self, name, qid=None):
        """The English name of a territory.

        Args:
            name (str): its French name.
            qid (str | None): its Wikidata item.

        Returns:
            tuple[str | None, str | None]: the name, None when nothing gives it; and what is to be checked in it, None
            when nothing is.
        """
        label = None
        if qid and self.fetch:
            entity = entity_of(qid, self.fetch) or {}
            label = ((entity.get("labels") or {}).get("en") or {}).get("value")
            if label and fold(label) == fold(name):
                label = None  # the French name left as the English label
        cut = _split(name)
        if cut is None:
            return label, None
        word = TERMS[cut[0]]
        if label and label.lower().startswith(word.lower() + " of "):
            return label, None
        out, kept = [], []
        for proper in cut[1]:
            forms = self._proper_names().get(proper.lower()) or set()
            if len({fold(f) for f in forms}) == 1:
                out.append(sorted(forms)[0])
            else:
                out.append(proper)
                kept.append(proper)
        check = "nom anglais à vérifier : « %s » gardé tel quel" % " », « ".join(kept) if kept else None
        return "%s of %s" % (word, " and ".join(out)), check
