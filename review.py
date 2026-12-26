"""Build a local, standalone path history from first-parent Git metadata."""
import argparse
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

from export_trail import git


def collect(repo, slug, steps, tip=None):
    if (not isinstance(slug, str) or not re.fullmatch(
            r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,38}/[a-zA-Z0-9_.-]{1,100}", slug)
            or slug.endswith(("/.", "/..", ".git"))):
        raise ValueError("Expected GitHub owner/repository.")
    if type(steps) is not int or not 2 <= steps <= 250:
        raise ValueError("Choose 2 to 250 steps.")
    if tip is not None and (not isinstance(tip, str) or not re.fullmatch(r"[0-9a-fA-F]{40}", tip)):
        raise ValueError("Expected the full 40-digit commit ID.")
    lines = git(repo, "rev-list", "--first-parent", "--parents", "--max-count=" + str(steps + 1),
                tip or "HEAD", "--").decode("ascii").splitlines()
    if len(lines) != steps + 1:
        raise ValueError("Not enough first-parent commits. Try fewer steps or fetch more history.")
    frames = []
    for line in reversed(lines):
        sha, *parents = line.split()
        if not re.fullmatch("[a-f0-9]{40}", sha) or (frames and parents[:1] != [frames[-1]["sha"]]):
            raise ValueError("Broken first-parent chain.")
        frames.append({"sha": sha, "merger": len(parents) > 1})
    if tip and frames[-1]["sha"] != tip.lower():
        raise ValueError("Specify a commit, not a tag object.")

    # Replay raw Git object transitions. No file content, sizes, working tree
    # changes, subject lines, commit messages or contributor data are needed.
    states = {}
    for i, (first, last) in enumerate(zip(frames, frames[1:])):
        raw = git(repo, "diff-tree", "-r", "-z", "--no-commit-id", "--no-renames",
                  "--no-abbrev", "--no-ext-diff", "--no-textconv", "--raw",
                  first["sha"], last["sha"], "--")
        records = raw.split(b"\0")[:-1]
        if len(records) % 2:
            raise ValueError("Invalid Git change list.")
        for attr, path in zip(records[::2], records[1::2]):
            mode1, mode2, a, b, _ = attr[1:].split()
            before = a if mode1 in (b"100644", b"100755") else None
            after = b if mode2 in (b"100644", b"100755") else None
            if before == after:
                continue
            name = path.decode()
            if len(name) > 4096 or re.search(r"[\x00-\x1f\x7f\\\u202a-\u202e\u2066-\u2069]", name):
                raise ValueError("Unsupported path.")
            if name not in states:
                if len(states) >= 12000:
                    raise ValueError("Over 12,000 changed paths. Shorten the range.")
                states[name] = ([before], {None: 0})
            history, codes = states[name]
            if history[-1] != before:
                raise ValueError("Inconsistent Git changes.")
            history.extend([before] * (i + 1 - len(history)))
            history.append(after)

    rows = []
    for name, (history, codes) in sorted(states.items()):
        history.extend([history[-1]] * (len(frames) - len(history)))
        rows.append([name, [codes.setdefault(x, len(codes)) for x in history]])
    return {"slug": slug, "frames": frames, "rows": rows}


def render(data):
    template = Path(__file__).with_name("review.in.html").read_text(encoding="utf8")
    payload = json.dumps(data, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    # Only the fixed script can run. Treat every file name as untrusted data.
    script = template.split("<script>", 1)[1].split("</script>", 1)[0]
    digest = b64encode(sha256(script.encode()).digest()).decode()
    return template.replace("SCRIPT_HASH", digest).replace("REVIEW_RECORD", payload)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    parser.add_argument("slug")
    parser.add_argument("steps", type=int)
    parser.add_argument("output", type=Path)
    parser.add_argument("--tip")
    opts = parser.parse_args()
    try:
        target = opts.output.absolute()
        if target.suffix.lower() != ".html" or any(part.lower() == ".git" for part in target.resolve().parts):
            raise ValueError("Choose a fresh HTML file outside Git metadata.")
        for key in ("--git-dir", "--git-common-dir"):
            admin = git(opts.repo, "rev-parse", "--path-format=absolute", key).decode().strip()
            if target.resolve().is_relative_to(Path(admin).resolve()):
                raise ValueError("Choose a location outside the Git metadata directory.")
        data = collect(opts.repo, opts.slug, opts.steps, opts.tip)
        html = render(data).encode()
        with target.open("xb") as out:
            out.write(html)
        print(len(data["rows"]), "changed paths,", len(html), "bytes")
    except (ValueError, OSError, subprocess.SubprocessError) as e:
        parser.exit(1, f"Review failed: {e}\n")


if __name__ == "__main__":
    main()
