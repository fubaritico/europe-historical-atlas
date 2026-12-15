import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verifier_disque as V  # noqa: E402

MODEL = {
    "required": ["LISEZ-MOI.md"],
    "files": {"LISEZ-MOI.md": ""},
    "dirs": {
        "TMP": {"required": ["LISEZ-MOI.md"], "files": {"LISEZ-MOI.md": ""},
                "patterns": [{"re": ".*", "type": "any", "d": "task", "purge": True, "node": {"open": True}}]},
        "livres": {"patterns": [{"re": "^[a-z0-9]+(-[a-z0-9]+)*$", "type": "dir", "d": "a work",
                                 "node": {"required": ["fiche.md"], "open": True}}]},
        "zone": {"dirs": {"travail": {"open": True, "purge": True}}},
        "cartes à dériver": {"open": True},
    },
}


def touch(root, rel):
    path = os.path.join(root, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write("x")


class Check(unittest.TestCase):
    def run_check(self, files):
        with tempfile.TemporaryDirectory() as root:
            for f in files:
                touch(root, f)
            out = []
            V.check(root, MODEL, "", out)
            return sorted(out)

    def test_a_drive_as_the_model_says_has_no_deviation(self):
        self.assertEqual(self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", "livres/a-1900-b/fiche.md"]), [])

    def test_an_entry_the_model_does_not_name_is_out_of_the_model(self):
        self.assertIn(("HORS MODÈLE", "stray.txt", "fichier"), self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", "stray.txt"]))

    def test_a_required_file_is_checked_even_in_a_folder_whose_content_is_free(self):
        self.assertIn(("MANQUE", "livres/a-1900-b", "fiche.md"), self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", "livres/a-1900-b/texte.txt"]))

    def test_a_task_left_in_tmp_and_a_full_travail_are_to_empty(self):
        out = self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", "TMP/essai/a.py", "zone/travail/lot.json"])
        self.assertEqual([k for k, _, _ in out], ["À VIDER", "À VIDER"])

    def test_a_name_with_an_accent_written_decomposed_on_the_drive_matches_the_model(self):
        import unicodedata
        self.assertEqual(self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", unicodedata.normalize("NFD", "cartes à dériver") + "/a.webloc"]), [])

    def test_macos_noise_is_ignored(self):
        self.assertEqual(self.run_check(["LISEZ-MOI.md", "TMP/LISEZ-MOI.md", "._LISEZ-MOI.md", ".DS_Store"]), [])


class TheModel(unittest.TestCase):
    """The drive's own model (modele.json), on the folders it names."""

    def test_the_models_neutral_folder_of_bulk_entry_is_in_the_model_and_may_be_missing(self):
        import json
        node = json.load(open(V.MODEL, encoding="utf-8"))["dirs"]["workspaces"]["dirs"]["bulk-entry"]
        with tempfile.TemporaryDirectory() as root:
            for f in ("LISEZ-MOI.md", "registre/attempts.jsonl", "research-log/2026-12-15.log"):
                touch(root, f)
            out = []
            V.check(root, node, "workspaces/bulk-entry", out)
            self.assertEqual(out, [], "no modele/ yet: nothing is missing (it recreates itself)")
            touch(root, "modele/.claude.json")
            out = []
            V.check(root, node, "workspaces/bulk-entry", out)
            self.assertEqual(out, [], "modele/ and whatever claude -p leaves in it: no deviation")


if __name__ == "__main__":
    unittest.main()
