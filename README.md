# RepoMuseum

**Endpoint diffs hide intermediate history. Replay GitHub PRs commit-by-commit in 3D and trace vanished files to byte-identical survivors.**

[简体中文](README.zh-CN.md) · [Open Live 3D Museum](https://zaki-zzz.github.io/RepoMuseum/?en) · [Cross-Window Reversion Explorer](https://zaki-zzz.github.io/RepoMuseum/windows.html?en) · [Download Offline Viewer](https://github.com/zaki-zzz/RepoMuseum/releases)

When you review a pull request on GitHub, the **Files changed** tab only compares the base commit against the final commit. Files created and deleted mid-PR, moved across directories, or edited and later reverted vanish from the net diff. RepoMuseum maps every file onto a fixed 3D city plot across first-parent commits so hidden churn and surviving content become immediately visible.

[![Violet arc linking a vanished req/ path in Requests #6986 to its byte-identical survivor under pub/](pull-preview.png)](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986)

## Why RepoMuseum

- **Expose what `base..head` diffs miss**: In [Requests #6986](https://github.com/psf/requests/pull/6986), four commits touched **108 paths**, yet the endpoint diff shows only **65**. RepoMuseum surfaces all **43 vanished paths** and traces **39** of them via violet arcs to byte-for-byte identical blobs elsewhere in the final snapshot ([try live →](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986)).
- **Catch equal-size edits and cross-window reversions**: Spot files modified and restored to their original bytes without changing file size ([Ky #745 →](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky-pr-745&frame=4&scope=hidden&path=source%2Fcore%2FKy.ts)), or drag a sliding review window from 11 to 61 commits on [Requests #6998](https://github.com/psf/requests/pull/6998) to see why six separate review windows catch 58 hidden paths while the full history exposes **120** ([open window report →](https://zaki-zzz.github.io/RepoMuseum/windows.html?en), [PULLS.md](PULLS.md)).
- **Zero-token browser mode & offline Git replay**: Paste any public GitHub repository or PR URL directly in the browser with no install or API token, or export self-contained JSON trails offline from a local Git clone.

---

## 30-Second Quickstart

### 1. Replay Any Public PR or Repository in Your Browser

1. Open **[zaki-zzz.github.io/RepoMuseum](https://zaki-zzz.github.io/RepoMuseum/?en)** (or extract the [offline release ZIP](https://github.com/zaki-zzz/RepoMuseum/releases) and open `index.html`).
2. Paste a public PR URL (e.g. `https://github.com/sindresorhus/ky/pull/745`) or repository URL (e.g. `https://github.com/zaki-zzz/LanMend`) and click **Build city**.
3. Use arrow keys (or timeline buttons) to step through frames, click **Last seen** and **Trace match** to follow vanished files across directories, or switch to **Flat map** for a 2D plan view.

### 2. Explore Pinned Offline Exhibits (Zero GitHub API Calls)

| Pinned Exhibit | Commits / Window | Touched | Net Diff | Hidden / Vanished | What to Inspect |
|---|---:|---:|---:|---:|---|
| **[Requests #6986](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986)** | 4 PR commits | 108 | 65 | **43** (39 matched) | Click **Last seen → Trace match** to jump from `req/` to byte-identical `pub/` files |
| **[Requests #6998 Window Lab](https://zaki-zzz.github.io/RepoMuseum/windows.html?en)** | 61 first-parent steps | 147 | 27 | **120** (58 per-window) | Drag window width `11 → 61` to expose files created in one review window and deleted in another |
| **[Ky #745](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky-pr-745&frame=4&scope=hidden&path=source%2Fcore%2FKy.ts)** | 2 PR steps | 2 | 1 | **1** restored | Equal-length edit at frame 4 followed by exact restoration at **5 · Restored** |
| **[Ky Commit Window](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)** | 8 snapshots | 34 | 25 | **9** | Temporary test paths that appear at frame 5 and leave hollow plots at frame 8 |
| **[Flask Commit Window](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=flask&scope=hidden&frame=6)** | 8 snapshots | 33 | 31 | **2** | Two SVG asset paths touched mid-window ([audit methods](TRAILS.md)) |
| **[Veritas Commit Window](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=Veritas-Context-Lab&scope=hidden&frame=8)** | 8 snapshots | 26 | 25 | **1** | Restored `README` across eight first-parent commits |

[![Ky at frame 7 showing nine paths that vanish before the final snapshot](city-preview.png)](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)

---

<a id="offline"></a>
## Run Offline from a Local Git Clone

With Python 3.10+ and Git, export up to eight committed first-parent snapshots from any trusted local clone without checking out files, touching working tree edits, or calling the GitHub API:

```sh
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend.json
# Optional: pin a specific 40-char commit tip
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend-window.json --tip <40-char-sha>
```

Open `index.html` and click **Open JSON** to replay `lanmend.json` offline. To generate a standalone cross-window reversion HTML report from local Git history, see [PULLS.md#long](PULLS.md#long).

---

## Python Import & Architecture Gallery (`gallery.html`)

RepoMuseum also includes a dedicated WebGL 2 **Python Code City** ([open live gallery →](https://zaki-zzz.github.io/RepoMuseum/gallery.html?en)) displaying module import arcs, tag comparisons, and anonymized contributor overlap across up to 12 historical snapshots:

![TableGuard in RepoMuseum with amber import arcs above fourteen file towers](preview.png)

Build a custom Python collection locally from trusted public GitHub HTTPS URLs (performs an isolated bare clone and AST parse without executing repository code):

```sh
python museum.py https://github.com/zaki-zzz/TableGuard https://github.com/zaki-zzz/DemandForecast https://github.com/pallets/itsdangerous
```

---

## Accounting Rules & Scope Boundaries

- **Exact path & blob SHA accounting**: `Touched` counts distinct file paths altered at any step in the window; `Net diff` counts paths differing between start and end; `Missed` (`Touched − Net diff`) captures vanished and reverted paths. Git renames count as one path removal and one addition, while violet match arcs trace identical Git blob OIDs across paths ([PULLS.md](PULLS.md), [TRAILS.md](TRAILS.md)).
- **Long PR pagination**: Live PR windows replay a baseline plus up to 11 first-parent steps per page (`Earlier` / `Later` share one boundary frame); header totals deduplicate paths across visited contiguous windows.
- **Privacy & safety**: Live exports use per-repository contributor numbers (omitting author names, emails, and commit messages), though linked GitHub commit URLs remain public. Review file paths before sharing exported JSON or `history.js`.

## Development & Verification

Requires Node.js 22+ and Python 3.10+ (uses Edge on Windows or `npx playwright-core install chromium` on Linux/macOS):

```sh
npm ci --ignore-scripts
npm run build
python -m unittest -v
npm test
node visitor.cjs --screenshot
node check.cjs --screenshot
```

## License

[MIT](LICENSE). Bundled Three.js carries its [MIT notice](LICENSE-three); sample exhibits summarize public Git metadata under each upstream project's license.
