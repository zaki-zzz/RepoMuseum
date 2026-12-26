"""Build the three pinned trails from local Git object stores, without checkout."""
import argparse
import json
from pathlib import Path

from audit_trails import audit
from export_trail import collect

PINS = (
    ("sindresorhus/ky", "83c711cb7f051beb4533a601d54f28eeb0ad1eb3"),
    ("pallets/flask", "85c5d93cbd049c4bd0679c36fd1ddcae8c37b642"),
    ("zaki-zzz/Veritas-Context-Lab", "5e4566679d55781f367f275745f7f32b90c6ffaf"),
)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name, _ in PINS:
        parser.add_argument(name.split("/")[-1], type=Path)
    repos = vars(parser.parse_args())
    examples = []
    reports = {}
    for slug, sha in PINS:
        source = repos[slug.split("/")[-1]]
        item = collect(source, slug, sha, pinned=True)
        check = audit(source, sha, 8)
        examples.append(item)
        reports[slug] = check
        print(slug, "all", check["seen"], "net", check["endpoints"], "hidden", len(check["hidden"]))
    content = json.dumps(examples, separators=(",", ":")).replace("<", "\\u003c")
    Path("trails.js").write_bytes(("window.trails=" + content + ";\n").encode())
    Path("audit.json").write_bytes((json.dumps(reports, indent=2) + "\n").encode())
