"""Build the three pinned trails from local Git object stores, without checkout."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess as sp

from audit_trails import audit

PINS = (
    ("sindresorhus/ky", "83c711cb7f051beb4533a601d54f28eeb0ad1eb3"),
    ("pallets/flask", "85c5d93cbd049c4bd0679c36fd1ddcae8c37b642"),
    ("zaki-zzz/Veritas-Context-Lab", "5e4566679d55781f367f275745f7f32b90c6ffaf"),
)


def collect(repo, slug, tip):
    def git(*args):
        return sp.check_output(["git", "--no-replace-objects", "-C", str(repo), *args], timeout=60)

    rows = git("log", "--first-parent", "-8", "--format=%H %T %ct %P", tip).splitlines()
    if len(rows) != 8:
        raise ValueError("Need eight consecutive first-parent commits.")
    frames = []
    for line in reversed(rows):
        sha, tree, seconds, *parents = line.decode("ascii").split()
        files = []
        for item in git("ls-tree", "-rlz", sha).split(b"\0")[:-1]:
            meta, path = item.split(b"\t", 1)
            mode, _, blob, size = meta.split()
            if mode in (b"100644", b"100755"):
                files.append([path.decode("utf8"), int(size), blob.decode("ascii")])
        day = datetime.fromtimestamp(int(seconds), timezone.utc).date().isoformat()
        frames.append(dict(sha=sha, tree=tree, date=day, parent=parents[0] if parents else None,
                           files=sorted(files)))
    return dict(slug=slug, stop="limit", frames=frames)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name, _ in PINS:
        parser.add_argument(name.split("/")[-1], type=Path)
    repos = vars(parser.parse_args())
    examples = []
    reports = {}
    for slug, sha in PINS:
        source = repos[slug.split("/")[-1]]
        item = collect(source, slug, sha)
        check = audit(source, sha, 8)
        examples.append(item)
        reports[slug] = check
        print(slug, "all", check["seen"], "net", check["endpoints"], "hidden", len(check["hidden"]))
    content = json.dumps(examples, separators=(",", ":")).replace("<", "\\u003c")
    Path("trails.js").write_bytes(("window.trails=" + content + ";\n").encode())
    Path("audit.json").write_bytes((json.dumps(reports, indent=2) + "\n").encode())
