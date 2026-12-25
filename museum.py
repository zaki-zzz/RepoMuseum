"""Build a local exhibit from public Git history without checking out code."""

import argparse
import subprocess as sp
import os
import tempfile
import re
import json
import ast
from itertools import combinations
from pathlib import Path, PureWindowsPath
from collections import Counter


def import_stems(source):
    refs = set()
    for obj in ast.walk(ast.parse(source)):
        if isinstance(obj, (ast.ImportFrom, ast.Import)):
            refs.update(v.name.split(".")[-1] for v in obj.names)
        if isinstance(obj, ast.ImportFrom) and obj.module:
            refs.add(obj.module.split(".")[-1])
    return refs


def exhibit(url):
    if not re.fullmatch(
        r"https://github\.com/[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+", url
    ) or url.split("/")[-1] in (".", ".."):
        raise ValueError("Expected https://github.com/owner/name")
    with tempfile.TemporaryDirectory() as d:

        def git(*a):
            env = dict(
                {
                    k: v
                    for k, v in os.environ.items()
                    if not k.upper().startswith(("GIT_", "GCM_"))
                },
                GIT_ALLOW_PROTOCOL="https",
                GIT_TERMINAL_PROMPT="0",
                GCM_INTERACTIVE="Never",
                GIT_CONFIG_NOSYSTEM="1",
                GIT_CONFIG_GLOBAL=os.devnull,
            )
            return sp.check_output(
                [
                    "git",
                    "-c",
                    "protocol.allow=never",
                    "-c",
                    "protocol.https.allow=always",
                    "-c",
                    "http.followRedirects=false",
                    *a,
                ],
                cwd=d,
                env=env,
                timeout=120,
            ).decode("utf8", "replace")

        git("clone", "--template=", "--bare", "--single-branch", "--quiet", url, ".")
        history = git(
            "log", "--reverse", "--format=%H%x09%as%x09%an%x09%s"
        ).splitlines()
        rows = [x.split("\t", 3) for x in history if x.count("\t") >= 3]
        tags = [
            t
            for t in git("tag", "--sort=-creatordate").splitlines()
            if re.fullmatch(r"v?\d+(?:\.\d+)*", t)
        ][:20]
        authors = Counter(r[2] for r in rows)
        if not rows:
            raise ValueError("No recorded commits")
        # Count shared paths, without assuming the developers communicated.
        touched = {}
        for line in git(
            "log", "-n", "2000", "--format=AUTHOR:%an", "--name-only", "--no-renames"
        ).splitlines():
            if line.startswith("AUTHOR:"):
                person = line[7:]
            elif line.endswith(".py"):
                touched.setdefault(line, set()).add(person)
        pairs = Counter()

        active = set(x for x, _ in authors.most_common(25))
        for people in touched.values():
            pairs.update(combinations(sorted(people & active), 2))
        releases = []
        for new, old in list(zip(tags, tags[1:]))[:5]:
            diff = git(
                "diff",
                "--no-ext-diff",
                "--no-textconv",
                "--shortstat",
                "refs/tags/" + old,
                "refs/tags/" + new,
                "--",
            )
            releases.append([old, new, diff.strip()])
        fixes = [
            r
            for r in rows
            if re.search(r"\b(fix|bug|fixes|fixed|regression)\b", r[3], re.I)
        ][-20:]
        aliases = {
            a: f"Contributor {i:02d}"
            for i, (a, _) in enumerate(authors.most_common(), 1)
        }
        fixes = [[sha, date, aliases[a], sha[:8]] for sha, date, a, _ in fixes]
        frames = []
        prev = {}
        cache = {}
        for i in sorted({round(k * (len(rows) - 1) / 11) for k in range(12)}):
            sha, date, author, title = rows[i]
            files = {}
            for line in git("ls-tree", "-rl", "-z", sha).split("\0"):
                if not line.startswith("100") or "\t" not in line:
                    continue
                info, path = line.split("\t", 1)
                if (
                    not path.endswith(".py")
                    or PureWindowsPath(path).anchor
                    or ".." in PureWindowsPath(path).parts
                    or "@" in path
                    or any(ord(c) < 32 for c in path)
                ):
                    continue
                _, _, oid, size = info.split()
                files[path] = (oid, int(size))
            edges = set()
            names = (
                {
                    Path(p).stem: p
                    for p in files
                    if sum(Path(q).stem == Path(p).stem for q in files) == 1
                }
                if len(files) <= 200
                else {}
            )
            for p, (oid, n) in sorted(files.items())[:100]:
                if n > 250000 or not names:
                    continue
                try:
                    if oid not in cache:
                        cache[oid] = import_stems(git("cat-file", "blob", oid))
                except (SyntaxError, ValueError, RecursionError):
                    continue
                for ref in cache[oid]:
                    q = names.get(ref)
                    if q and q != p:
                        edges.add((p, q))
            added = len(files.keys() - prev.keys())
            removed = len(prev.keys() - files.keys())
            changed = sum(prev[p] != files[p] for p in prev.keys() & files.keys())
            title = (
                f"{added} added · {changed} updated · {removed} removed"
                if frames
                else "First recorded snapshot"
            )
            prev = files
            frames.append(
                dict(
                    date=date,
                    title=title,
                    sha=sha,
                    files={p: n for p, (_, n) in files.items()},
                    edges=sorted(edges),
                )
            )
        return dict(
            url=url,
            first=rows[0][:2] + [aliases[rows[0][2]], rows[0][0][:8]],
            commits=len(rows),
            authors=[(aliases[a], n) for a, n in authors.most_common(15)],
            fixes=fixes,
            tags=tags,
            frames=frames,
            shared=[
                ((aliases[a], aliases[b]), n) for (a, b), n in pairs.most_common(8)
            ],
            releases=releases,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("urls", nargs="+")
    data = [exhibit(u) for u in p.parse_args().urls]
    Path("history.js").write_text(
        "window.historyData=" + json.dumps(data).replace("<", "\\u003c"),
        encoding="utf8",
    )
