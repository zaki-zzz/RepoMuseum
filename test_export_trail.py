"""Exercise the local exporter strictly through its command-line interface."""
import json
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile
import unittest


EXPORT = Path(__file__).resolve().with_name("export_trail.py")
SLUG = "example/project"


class ExportTrailTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.root = Path(tmp.name)
        repo = cls.root / "work"
        cls.env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
        cls.env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
                       GIT_ALLOW_PROTOCOL="file", GIT_TERMINAL_PROMPT="0")
        for role in ("AUTHOR", "COMMITTER"):
            cls.env[f"GIT_{role}_NAME"] = "Private Person"
            cls.env[f"GIT_{role}_EMAIL"] = "private@example.invalid"
            cls.env[f"GIT_{role}_DATE"] = "2025-07-09T12:00:00+00:00"

        def git(*args, data=None):
            return sp.check_output(["git", "-c", "core.autocrlf=false", *args],
                                   cwd=cls.root, env=cls.env, input=data, timeout=30).decode().strip()

        git("init", "-q", "--object-format=sha1", "work")
        cls.commits = []
        for n in range(10):
            (repo / "a.txt").write_bytes(b"hidden payload" if n != 5 else b"edited payload")
            (repo / "n.txt").write_bytes(str(n).encode())
            git("-C", "work", "add", "a.txt", "n.txt")
            git("-C", "work", "commit", "-qm", "private subject")
            cls.commits.append(git("-C", "work", "rev-parse", "HEAD"))
        git("-C", "work", "tag", "-a", "v1", "-m", "a tag object")
        cls.tag = git("-C", "work", "rev-parse", "refs/tags/v1")
        cls.blob = git("-C", "work", "rev-parse", "HEAD:a.txt")
        tree = git("-C", "work", "mktree", "-z",
                   data=f"100644 blob {cls.blob}\tbad\nname\0".encode())
        cls.unsafe = git("-C", "work", "commit-tree", tree, "-m", "bad name")
        (repo / "a.txt").write_bytes(b"dirty")
        (repo / "untracked.txt").write_bytes(b"local")
        git("init", "-q", "empty")
        git("clone", "-q", "--no-local", "--depth=1", "work", "shallow")
        git("clone", "-q", "--bare", "work", "bare")

    def invoke(self, output, *flags, repo="work", slug=SLUG, reject=False):
        path = self.root / output
        before = path.read_bytes() if path.exists() else None
        result = sp.run([sys.executable, "-B", EXPORT, self.root / repo, slug, path, *flags],
                        env=self.env, cwd=self.root, capture_output=True, timeout=45)
        if reject:
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(path.read_bytes() if path.exists() else None, before)
            return
        self.assertEqual(result.returncode, 0, result.stderr)
        raw = path.read_bytes()
        for private in (b"Private Person", b"private@example.invalid", b"private subject",
                        b"hidden payload", b"edited payload", b"untracked.txt", b"dirty"):
            self.assertNotIn(private, raw)
        data = json.loads(raw)
        self.assertEqual(set(data), {"slug", "frames", "stop"})
        self.assertEqual(data["slug"], SLUG)
        for frame in data["frames"]:
            self.assertEqual(set(frame), {"sha", "parent", "tree", "date", "files"})
            self.assertRegex(frame["tree"], r"^[a-f0-9]{40}$")
            self.assertEqual(frame["date"], "2025-07-09")
            self.assertEqual([r[0] for r in frame["files"]], ["a.txt", "n.txt"])
        return data

    def test_head_window_and_reversion(self):
        data = self.invoke("latest.json")
        frames = data["frames"]
        self.assertEqual(data["stop"], "limit")
        self.assertEqual([f["sha"] for f in frames], self.commits[-8:])
        self.assertEqual([f["parent"] for f in frames], self.commits[-9:-1])
        first_file = [f["files"][0] for f in frames]
        self.assertNotEqual(first_file[3][2], self.blob)
        self.assertEqual(first_file[2], first_file[4])
        self.assertEqual(first_file[-1], ["a.txt", 14, self.blob])

    def test_earlier_tip_reaches_root(self):
        data = self.invoke("early.json", "--tip", self.commits[2])
        self.assertEqual(data["stop"], "root")
        self.assertEqual([f["sha"] for f in data["frames"]], self.commits[:3])
        self.assertIsNone(data["frames"][0]["parent"])

    def test_rejected_exports_leave_no_output(self):
        for name in ("empty", "shallow"):
            self.invoke("no.json", repo=name, reject=True)
        for slug in ("../project", "org/a/b", "https://github.com/owner/repo"):
            self.invoke("no.json", slug=slug, reject=True)
        for tip in ("HEAD", self.commits[2][:8], "g" * 40, self.blob, self.tag, self.unsafe):
            with self.subTest(tip=tip):
                self.invoke("tip-" + tip + ".json", "--tip", tip, reject=True)
        self.invoke("work/.git/private.json", reject=True)
        self.invoke("bare/private.json", repo="bare", reject=True)
        (self.root / "keep.json").write_bytes(b"preserve")
        self.invoke("keep.json", reject=True)
