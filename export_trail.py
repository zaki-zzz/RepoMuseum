"""Create one RepoMuseum JSON file from committed history in a trusted local clone."""

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess as sp


def git(repo, *args):
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
    env.update(GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="", GIT_TERMINAL_PROMPT="0")
    return sp.check_output(
        ["git", "--no-replace-objects", "-C", str(repo), *args],
        env=env, stderr=sp.DEVNULL, timeout=60,
    )


def read_files(repo, sha):
    files = []
    for item in git(repo, "ls-tree", "-rlz", sha).split(b"\0")[:-1]:
        meta, path = item.split(b"\t", 1)
        mode, _, blob, size = meta.split()
        if mode not in (b"100644", b"100755"):
            continue
        name = path.decode("utf8")
        order = name.encode("utf-16-be")  # Browser strings sort by UTF-16 code unit.
        if (len(order) > 8192 or re.search(r"[\x00-\x1f\x7f\\]", name)
                or any(p in ("", ".", "..") for p in name.split("/"))):
            raise ValueError("Unsupported Git path.")
        if len(files) >= 12000 or not 0 <= int(size) < 2**53:
            raise ValueError("Snapshot exceeds the viewer limit.")
        files.append((order, [name, int(size), blob.decode("ascii")]))
    return [item for _, item in sorted(files)]


def collect(repo, slug, tip=None, *, pinned=False):
    if (not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,38}/[a-zA-Z0-9_.-]{1,100}", slug)
            or slug.endswith(("/.", "/..", ".git"))):
        raise ValueError("Supply owner/repo without a URL or .git suffix.")
    if tip is None:
        tip = "HEAD"
    elif not re.fullmatch(r"[0-9a-fA-F]{40}", tip):
        raise ValueError("Use a full 40-character commit ID.")
    shallow = git(repo, "rev-parse", "--is-shallow-repository").strip() == b"true"
    if shallow and not pinned:
        raise ValueError("Use a full clone. A shallow boundary can look like a root.")
    rows = git(repo, "log", "--no-show-signature", "--no-notes", "--no-decorate",
               "--first-parent", "-8", "--format=%H %T %ct %P", tip, "--").splitlines()
    if not rows or (pinned and len(rows) != 8):
        raise ValueError("Incomplete history for this exhibit.")
    frames = []
    for line in reversed(rows):
        sha, tree, seconds, *parents = line.decode("ascii").split()
        if not re.fullmatch(r"[0-9a-f]{40}", sha) or (frames and parents[:1] != [frames[-1]["sha"]]):
            raise ValueError("Expected a continuous first-parent chain of 40-character IDs.")
        if shallow and not parents:
            raise ValueError("Pinned window reaches a shallow boundary.")
        day = datetime.fromtimestamp(int(seconds), timezone.utc).date().isoformat()
        frames.append(dict(sha=sha, tree=tree, date=day, parent=parents[0] if parents else None,
                           files=read_files(repo, sha)))
    if tip != "HEAD" and frames[-1]["sha"] != tip.lower():
        raise ValueError("Specify a commit ID, not a tag object.")
    return dict(slug=slug, stop="limit" if len(frames) == 8 else "root", frames=frames)


def export(repo, slug, output, tip):
    output = output.absolute()
    if output.suffix.lower() != ".json":
        raise ValueError("Choose a new .json file.")
    destination = output.parent.resolve(strict=True) / output.name
    if any(part.casefold() == ".git" for part in destination.parts):
        raise ValueError("Choose a destination outside Git metadata.")
    for key in ("--git-dir", "--git-common-dir"):
        raw = git(repo, "rev-parse", "--path-format=absolute", key)
        if destination.is_relative_to(Path(os.fsdecode(raw.rstrip(b"\r\n"))).resolve()):
            raise ValueError("Choose a destination outside Git metadata.")
    data = collect(repo, slug, tip)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    if len(payload) > 16 * 1024 * 1024:
        raise ValueError("The viewer accepts at most 16 MiB of JSON.")
    with output.open("xb") as f:
        f.write(payload)
    print(f"{len(data['frames'])} snapshots. Open this JSON in RepoMuseum.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    parser.add_argument("slug", help="Public GitHub owner/repo for evidence links")
    parser.add_argument("output", type=Path)
    parser.add_argument("--tip", help="Full commit ID (default HEAD)")
    args = parser.parse_args()
    try:
        export(args.repo, args.slug, args.output, args.tip)
    except (OSError, ValueError, OverflowError, sp.SubprocessError) as exc:
        parser.exit(1, f"Cannot export: {exc}\n")
