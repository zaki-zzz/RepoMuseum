"""Audit a RepoMuseum window offline with Git's raw first-parent diffs.

Frame 1 is the oldest snapshot. Hidden paths list the destination frame
of every transition, including the final one that restores the initial state.
"""

import argparse
import json
import os
import re
import subprocess


REGULAR = {b"100644", b"100755"}


def diff_tree(repo, *args):
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
    env.update(GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="", GIT_TERMINAL_PROMPT="0")
    return subprocess.check_output(
        ["git", "--no-replace-objects", "-C", repo, "diff-tree", *args, "--"],
        env=env,
        stderr=subprocess.DEVNULL,
        timeout=60,
    )


def first_parents(repo, anchor, count):
    if not re.fullmatch(r"[0-9a-fA-F]{40}(?:[0-9a-fA-F]{24})?", anchor):
        raise ValueError("Use a full commit SHA.")
    if not 3 <= count <= 12:
        raise ValueError("Use a frame count between 3 and 12.")
    sha = anchor.lower()
    chain = []
    while True:
        # %P preserves parent order even on a merge with no tree changes.
        ids = diff_tree(repo, "--always", "--no-patch", "--format=%H %P", sha).split()
        if not ids or ids[0] != sha.encode("ascii"):
            raise ValueError("The anchor must identify a commit.")
        chain.append(sha)
        if len(chain) == count:
            return chain[::-1]
        if len(ids) < 2:
            raise ValueError("Insufficient local first-parent history for this window.")
        sha = ids[1].decode("ascii")


def changes(repo, before, after):
    raw = diff_tree(
        repo, "--raw", "-r", "-z", "--no-renames", "--no-abbrev", "--no-color",
        "--no-commit-id", "--no-ext-diff", "--no-textconv", "--no-relative",
        "--ignore-submodules=none", before, after,
    )
    # Without rename pairing every record has exactly one NUL-delimited path.
    fields = raw.split(b"\0")
    if fields.pop() or len(fields) % 2:
        raise ValueError("Incomplete raw Git diff.")
    result = {}
    for i in range(0, len(fields), 2):
        old_mode, new_mode, old, new, _ = fields[i].removeprefix(b":").split()
        # A symlink or submodule is absent from the regular-file city.
        a = old if old_mode in REGULAR else None
        b = new if new_mode in REGULAR else None
        if a != b:
            result[fields[i + 1].decode("utf-8", "surrogateescape")] = (a, b)
    return result


def audit(repo, anchor, count=8):
    frames = first_parents(repo, anchor, count)
    events, initial, current = {}, {}, {}
    for frame, (a, b) in enumerate(zip(frames, frames[1:]), start=2):
        for path, (old, new) in changes(repo, a, b).items():
            if path in current and current[path] != old:
                raise ValueError("Inconsistent path transitions.")
            initial.setdefault(path, old)
            current[path] = new
            events.setdefault(path, []).append(frame)
    endpoints = changes(repo, frames[0], frames[-1])
    composed = {p: (initial[p], current[p]) for p in events if initial[p] != current[p]}
    if endpoints != composed:
        raise ValueError("The endpoint diff disagrees with the intermediate diffs.")
    return {
        "first": frames[0], "last": frames[-1],
        "seen": len(events), "endpoints": len(endpoints),
        "hidden": {p: events[p] for p in sorted(events) if p not in endpoints},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", metavar="LOCAL_REPO")
    parser.add_argument("anchor", metavar="FULL_ANCHOR_SHA")
    parser.add_argument("--count", type=int, default=8, choices=range(3, 13))
    args = parser.parse_args()
    try:
        print(json.dumps(audit(args.repo, args.anchor, args.count), indent=2))
    except (OSError, subprocess.SubprocessError):
        parser.error("Git could not read the requested local commits and trees.")
    except ValueError as error:
        parser.error(str(error))
