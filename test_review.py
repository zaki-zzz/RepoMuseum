"""Offline integration tests for the standalone Git review."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class ReviewTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.repo = Path(tmp.name)
        cls.slug = "owner/project"
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
        env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
                   GIT_ALLOW_PROTOCOL="", GIT_TERMINAL_PROMPT="0")

        def git(*args, data=None):
            return subprocess.check_output(["git", *args], input=data, cwd=cls.repo,
                                           timeout=30, env=env)

        git("init", "-q", "--initial-branch=main", "--object-format=sha1")
        # Import the full window in a single process without a checkout.
        edits = {
            0: {"constant": "k", "restore": "a", "again": "x"},
            1: {"restore": "b", "again": None, "brief": "z"},
            2: {"restore": "a", "again": "x", "brief": None},
            250: {"last": "t"},
        }
        stream = []
        for i in range(251):
            stream.append(f"commit refs/heads/main\nmark :{i+1}\n"
                          f"committer Fixture <test@example.invalid> {1700000000+i} +0000\n"
                          "data 1\nx\n")
            if i:
                stream.append(f"from :{i}\n")
            for path, value in edits.get(i, {}).items():
                stream.append(f"D {path}\n" if value is None else
                              f"M 100644 inline {path}\ndata 1\n{value}\n")
            stream.append("\n")
        git("fast-import", "--quiet", data="".join(stream).encode("ascii"))
        cls.ids = git("rev-list", "--first-parent", "--reverse", "HEAD").decode().splitlines()

    def test_restore_reappear_and_escape(self):
        import review
        data = review.collect(self.repo, self.slug, 2, tip=self.ids[2])
        self.assertEqual(data["slug"], self.slug)
        self.assertEqual(data["frames"], [{"sha": h, "merger": False} for h in self.ids[:3]])
        rows = dict(data["rows"])
        self.assertEqual(len(data["rows"]), 3)
        self.assertEqual(set(rows), {"restore", "again", "brief"})
        self.assertEqual(rows["again"], [1, 0, 1])
        self.assertEqual(rows["brief"], [0, 1, 0])
        self.assertEqual(rows["restore"][0], rows["restore"][2])
        self.assertEqual(set(rows["restore"]), {1, 2})
        # Git for Windows rejects '<' in imported paths. Exercise the renderer directly.
        data["rows"] = [["x</script>y" if p == "brief" else p, states]
                        for p, states in data["rows"]]
        page = review.render(data)
        self.assertNotIn("x</script>y", page)
        self.assertIn(r"\u003c", page.lower())

    def test_full_window_includes_both_ends(self):
        import review
        data = review.collect(self.repo, self.slug, 250)
        self.assertEqual(len(data["frames"]), 251)
        self.assertEqual([f["sha"] for f in data["frames"]], self.ids)
        rows = dict(data["rows"])
        self.assertNotIn("constant", rows)
        self.assertEqual(rows["last"], [0] * 250 + [1])
        self.assertEqual(rows["again"], [1, 0] + [1] * 249)

    def test_invalid_arguments_and_short_history(self):
        import review
        for steps, slug, tip in [
            (1, self.slug, None), (251, self.slug, None), (3, self.slug, self.ids[2]),
            (2, "../project", None), (2, "owner/a/b", None),
            (2, self.slug, "--all"), (2, self.slug, "HEAD~2"),
        ]:
            with self.subTest(steps=steps, slug=slug, tip=tip), self.assertRaises(ValueError):
                review.collect(self.repo, slug, steps, tip=tip)
