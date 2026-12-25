import json
import unittest
from pathlib import Path, PureWindowsPath
from unittest.mock import patch

from museum import exhibit


class MuseumTests(unittest.TestCase):
    def test_reject_non_github_and_arguments(self):
        with patch("museum.sp.check_output") as git:
            for value in (
                "file:///tmp/project",
                "https://github.com/a/..",
                "--help",
                "https://git.example.org/a/b",
                "https://github.com/a/b?x=foo",
                "https://github.com/a/b;echo hello",
                "https://github.com/a/b\n",
                "https://github.com/a/b/../c",
                "http://github.com/a/b",
            ):
                with self.subTest(value=value), self.assertRaises(ValueError):
                    exhibit(value)
            git.assert_not_called()

    def test_no_checkout_or_source_execution(self):
        def git(args, **kwargs):
            self.assertEqual(kwargs["env"]["GIT_ALLOW_PROTOCOL"], "https")
            self.assertNotIn("checkout", args)
            self.assertNotIn("shell", kwargs)
            if "clone" in args:
                self.assertIn("--bare", args)
                self.assertIn("--template=", args)
                return b""
            if "log" in args:
                if "--name-only" in args:
                    return b"AUTHOR:Test Person\nmain.py"
                return b"aabbccdd\t2020-01-01\tTest Person\tFix private subject"
            if "ls-tree" in args:
                return (
                    b"100644 blob aa 42\tmain.py\0"
                    b"100644 blob bb 20\tdep.py\0"
                    b"120000 blob cc 22\tlink.py\0"
                )
            if "cat-file" in args:
                return b"import dep\nraise RuntimeError('do not run')"
            if "tag" in args:
                return b"v1.2\npersonal-tag"
            raise AssertionError(args)

        with patch("museum.sp.check_output", side_effect=git):
            data = exhibit("https://github.com/owner/project")
        self.assertEqual(data["tags"], ["v1.2"])
        self.assertEqual(data["frames"][0]["edges"], [("main.py", "dep.py")])
        self.assertNotIn("link.py", data["frames"][0]["files"])
        self.assertEqual(len(data["fixes"]), 1)
        for text in ("Test Person", "private subject", "RuntimeError"):
            self.assertNotIn(text, json.dumps(data))

    def test_public_data(self):
        source = Path("history.js").read_text(encoding="utf8")
        self.assertTrue(source.startswith("window.historyData="))
        self.assertNotIn("<", source)
        self.assertNotIn("@", source)
        for repo in json.loads(source.split("=", 1)[1]):
            self.assertRegex(repo["url"], r"^https://github\.com/[\w-]+/[\w.-]+$")
            for name, _ in repo["authors"]:
                self.assertRegex(name, r"^Contributor \d+$")
            for row in [repo["first"], *repo["fixes"]]:
                self.assertEqual(row[3], row[0][:8])
                self.assertRegex(row[2], r"^Contributor \d+$")
            for frame in repo["frames"]:
                self.assertRegex(
                    frame["title"],
                    r"^(First recorded snapshot|\d+ added · \d+ updated · \d+ removed)$",
                )
                for p in frame["files"]:
                    self.assertFalse(PureWindowsPath(p).anchor or ".." in Path(p).parts)
                for a, b in frame["edges"]:
                    self.assertTrue(a in frame["files"] and b in frame["files"])
