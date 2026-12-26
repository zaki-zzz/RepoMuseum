"""Verify the two pinned PR windows against local Git objects. No checkout or network."""
import argparse
import json
import os
from pathlib import Path
import subprocess


HERE = Path(__file__).resolve().parent


def git(repo, *args):
    return subprocess.check_output(
        ["git", "--no-replace-objects", "-C", str(repo), *args],
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"},
    )


def require(value, info):
    if not value:
        raise ValueError(info)


def tree(repo, commit):
    rows = git(repo, "ls-tree", "-rz", commit).split(b"\0")
    files = {}
    for row in filter(bool, rows):
        meta, name = row.split(b"\t", 1)
        mode, kind, blob = meta.split()
        if kind == b"blob" and mode in (b"100644", b"100755"):
            files[name.decode()] = blob.decode()
    return files


def verify(repo, exhibit):
    frames = exhibit["frames"]
    number = exhibit["pull"]["number"]
    first, last = frames[0]["sha"], frames[-1]["sha"]
    require(exhibit["pull"]["head"] == last, "Head mismatch")
    require(len(frames) == 5, "Expected four steps")
    states = []
    for i, frame in enumerate(frames):
        oid = frame["sha"]
        meta = git(repo, "cat-file", "commit", oid).split(b"\n\n", 1)[0].splitlines()
        parents = [line.split()[1].decode() for line in meta if line.startswith(b"parent ")]
        require(meta[0].decode() == "tree " + frame["tree"], oid)
        require(parents[0] == frame["parent"], oid)
        if i:
            require(parents == [frames[i - 1]["sha"]], oid)
        files = tree(repo, oid)
        require(len(files) == len(frame["files"]), oid)
        require(files == {name: blob for name, _, blob in frame["files"]}, oid)
        states.append(files)

    # In these two windows Git reports no mode-only changes. Run a separate
    # diff traversal with renames disabled to compare exact path sets.
    def changed(a, b):
        names = git(repo, "diff-tree", "--no-commit-id", "--no-renames", "-r", "-z",
                    "--name-only", a, b).split(b"\0")
        return {name.decode() for name in names if name}

    steps = [changed(a["sha"], b["sha"]) for a, b in zip(frames, frames[1:])]
    touched, net = set.union(*steps), changed(first, last)
    require(net <= touched, "Endpoint set")
    brief = (touched - net) - states[0].keys()
    final = set(states[-1].values())
    same = 0
    for path in brief:
        previous = next(frame[path] for frame in reversed(states) if path in frame)
        same += previous in final
    summary = [len(touched), len(net), len(touched - net), len(brief), same]
    require(summary == {6986: [108, 65, 43, 43, 39], 745: [2, 1, 1, 0, 0]}[number], summary)
    print(exhibit["slug"], number, "rows", sum(map(len, states)), "steps", list(map(len, steps)),
          "touched/net/hidden/brief/match", summary)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("requests", type=Path)
    parser.add_argument("ky", type=Path)
    options = parser.parse_args()
    raw = (HERE / "pulls.js").read_text(encoding="utf8").strip()
    data = json.loads(raw.removeprefix("window.pullExamples=").removesuffix(";"))
    require(len(data) == 2, "Expected two examples")
    for repo, example in zip([options.requests, options.ky], data):
        verify(repo, example)
