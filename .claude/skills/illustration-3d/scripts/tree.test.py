import importlib.util
import io
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from pathlib import Path

spec = importlib.util.spec_from_file_location("tree", Path(__file__).with_name("tree.py"))
tree = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tree)

FOLDERS = ["landmarks", "sources", "sources-private", "scenes", "renders", "work", "history"]


def make_root(tmp: Path) -> Path:
    root = tmp / "illustration-3d"
    for d in FOLDERS:
        (root / "template" / d).mkdir(parents=True)
    for f in ("README.md", "NEXT.md", "scene.py"):
        (root / "template" / f).write_text("x")
    (root / "common").mkdir()
    (root / "cities").mkdir()
    (root / "README.md").write_text("x")
    return root


def run(*argv):
    out, err = io.StringIO(), io.StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        code = tree.main(list(argv))
    return code, out.getvalue() + err.getvalue()


class TreeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = make_root(Path(self.tmp.name))

    def tearDown(self):
        self.tmp.cleanup()

    def test_a_new_scene_is_in_its_model(self):
        self.assertEqual(run("--root", str(self.root), "new", "paris", "1200")[0], 0)
        code, out = run("--root", str(self.root), "check")
        self.assertEqual(code, 0, out)
        self.assertIn("the tree is in its model", out)

    def test_bad_names_are_refused(self):
        self.assertEqual(run("--root", str(self.root), "new", "Paris", "1200")[0], 1)
        self.assertEqual(run("--root", str(self.root), "new", "paris", "120")[0], 1)
        self.assertFalse((self.root / "cities" / "Paris").exists())

    def test_an_existing_scene_is_not_overwritten(self):
        run("--root", str(self.root), "new", "paris", "1200")
        self.assertEqual(run("--root", str(self.root), "new", "paris", "1200")[0], 1)

    def test_deviations_are_named(self):
        run("--root", str(self.root), "new", "paris", "1200")
        year = self.root / "cities" / "paris" / "1200"
        (year / "history").rmdir()
        (year / "extra").mkdir()
        (year / "renders" / "v10").mkdir()
        (year / "renders" / "v10" / "panorama.png").write_text("x")
        (year / "renders" / "v10" / "paris-1200_vue-port_soleil-dos_v09.png").write_text("x")
        (year / "renders" / "v10" / "paris-1200_vue-port_soleil-dos_v10.png").write_text("x")
        (year / "work" / "grid.png").write_text("x")
        code, out = run("--root", str(self.root), "check")
        self.assertEqual(code, 1)
        self.assertIn("missing history/", out)
        self.assertIn("out of the model: extra/", out)
        self.assertIn("badly named render renders/v10/panorama.png", out)
        self.assertIn("badly named render renders/v10/paris-1200_vue-port_soleil-dos_v09.png", out)
        self.assertNotIn("soleil-dos_v10.png", out)
        self.assertIn("work/ holds 1 files", out)
        self.assertIn("5 deviation(s)", out)


if __name__ == "__main__":
    unittest.main()
