# RepoMuseum · Replay a pull request in 3D

[简体中文](README.zh-CN.md) · [Open the 3D museum](https://zaki-zzz.github.io/RepoMuseum/?en) · [Download the offline viewer](https://github.com/zaki-zzz/RepoMuseum/releases) · [Audit the counts](TRAILS.md)

[**43 paths disappeared. Can you still find the files? →**](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986)

[![A violet arc links the vanished req path to matching content in pub](pull-preview.png)](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986)

Four commits in [Requests #6986](https://github.com/psf/requests/pull/6986) touched **108 paths**. Only **65** differed at the two ends. Of the 43 paths that appeared and vanished in between, **39** have a byte-for-byte match elsewhere in the last snapshot.

1. Click **Last seen** to visit the old file under `req/`.
2. Click **Trace match** to see the empty plot connected to `pub/`. Open the violet path, then use **Same content** to jump back.
3. Try [Ky #745](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky-pr-745&frame=4&scope=hidden&path=source%2Fcore%2FKy.ts). A file changed without changing size. Click **5 · Restored** to see its original contents return.

Paste a public PR link such as `https://github.com/sindresorhus/ky/pull/745`. Each window starts with a baseline and replays up to eleven first-parent steps. **Earlier** and **Later** share a boundary frame. The total above the city counts each path once across visited windows. The sidebar and JSON cover just the current window. [Evidence, limits and Git commands](PULLS.md)

## Why do six reviews find 58 hidden paths when the full history finds 120?

[Drag the window size from 11 to 61 →](https://zaki-zzz.github.io/RepoMuseum/windows.html?en) Watch the first file. It appears at step 21 and disappears at step 30, across a boundary between reviews. Both changes look permanent in their individual windows.

This standalone report follows the 61 first-parent steps of [Requests #6998](https://github.com/psf/requests/pull/6998). It runs without API calls. [Generate a report from any local Git history](PULLS.md#long).

## Explore a repository

**In eight Ky commits, 34 paths changed. A diff of the first and last commits shows 25. Where did the other nine go?**

[![Ky at frame 7, nine paths that disappear before the last frame](city-preview.png)](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)

[Start at frame 5](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky&scope=hidden&frame=5&path=test%2Fformdata-boundary.ts). The file `test/formdata-boundary.ts` appears. Click **8 · Disappears**. The same plot is now hollow. Open the commit next to either event to check the original change. The path is absent at both ends.

## Try your repository

Paste a public URL such as `https://github.com/zaki-zzz/LanMend` and choose **Build city**. The browser reads ordinary file metadata across languages. No installation or access token required. Building a city or paging through a live PR contacts the GitHub API. The five pinned exhibits, both languages and JSON import run offline. External evidence links open GitHub.

- **Touched** counts distinct paths changed at any step. **Net diff** shows those that differ at the endpoints. **Missed** lists the remainder, including paths restored to their original content. **All paths** also includes unchanged files.
- Drag to orbit, scroll to zoom, click a building or use **Flat map**. Step through commits with the arrow keys. A white outline tracks the selection, including when it disappears. The plot stays fixed. Building height scales with log byte size.
- **Export JSON** saves a self-contained data file. **Open JSON** replays it locally. The URL of a pinned example records the active file and frame. Live and imported data stay out of the address bar. Review paths before sharing an export.

| Eight consecutive first-parent snapshots | Touched | Net diff | Missed |
|---|---:|---:|---:|
| [Ky · temporary test paths](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky&scope=hidden&frame=7) | 34 | 25 | 9 |
| [Flask · two SVG paths](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=flask&scope=hidden&frame=6) | 33 | 31 | 2 |
| [Veritas · restored README](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=Veritas-Context-Lab&scope=hidden&frame=8) | 26 | 25 | 1 |

These are selected historical windows. A repository link starts from the default branch tip. Renames count as path removal and addition. A path disappearing does not establish that its code was lost. [Limits, pinned commits and independent Git checks](TRAILS.md)

<a id="offline"></a>
## Run from local Git

With a trusted full clone, Python 3.10+ and recent Git, use `export_trail.py` from source or the offline ZIP. For example, if LanMend is cloned next to RepoMuseum, run this from RepoMuseum.

~~~sh
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend.json
~~~

Open `index.html` and choose **Open JSON**. The script reads up to eight committed snapshots ending at local HEAD. To replay a specific window, append `--tip` followed by a full 40-character commit ID. It does not fetch, check out files or include working changes. Use a fresh output name. The owner and repository name label GitHub evidence links. Check that label and the exported paths before sharing.

A live refresh in the same tab checks the commit list and reuses matching trees from the last successful online exhibit. Importing JSON clears this reuse. When GitHub reports an exhausted primary quota, the viewer shows the expected local reset time if available.

## Python import gallery

[Explore the Python collection](https://zaki-zzz.github.io/RepoMuseum/gallery.html?en) or open `gallery.html` locally in a WebGL 2 browser. This separate gallery retains import arcs, tags and contributor views.

![TableGuard in RepoMuseum, with import arcs above fourteen file towers](preview.png)

## Take a tour

- In [TableGuard](https://github.com/zaki-zzz/TableGuard), choose `queue_window.py` to inspect the imports attached to one tower. Drag to orbit and scroll to zoom. **Reset view** restores the whole city.
- In [DemandForecast](https://github.com/zaki-zzz/DemandForecast), compare the latest tags. A tag diff counts all changed files, while the timeline counts only Python files. Some commits leave the skyline unchanged.
- For a longer history choose [ItsDangerous](https://github.com/pallets/itsdangerous) and press **Replay**. Pause or use the arrow keys on the timeline to step between twelve snapshots. Follow the change summary to the sampled commit. A change count compares adjacent snapshots, which may span many commits.

Like [CodeCity](https://github.com/grahambrooks/codecity), RepoMuseum maps source files into buildings. Each path keeps a fixed plot during replay. Height scales with log file size in bytes. Amber arcs are inferred imports, with direction shown by arrows in the file details.

## Build a local exhibit

Use Python 3.10+ and Git with a small public GitHub repository. Run from the project root and refresh the gallery.html page after generation. Multiple URLs create a collection and replace `history.js`. Upstream histories may change.

```sh
python museum.py https://github.com/zaki-zzz/TableGuard https://github.com/zaki-zzz/DemandForecast https://github.com/pallets/itsdangerous
```

The builder accepts only canonical HTTPS GitHub URLs, disables redirects and performs a temporary bare clone without checking out files or initializing submodules. It reads blobs with Git and parses Python syntax without importing repository code. A full branch history can consume considerable network, memory and disk. Each Git command has a 120-second timeout. Use a current Git installation and trusted small sources. This local tool has no public ingestion endpoint.

The export uses per-repository contributor numbers and omits author names, emails and commit text. It retains public paths, URLs, commit identifiers, dates and numeric tag comparisons. GitHub links can reveal contributor identities. Review filenames before sharing a new exhibit. Treat `history.js` as executable JavaScript and generate it locally from reviewed sources.

## Reading the evidence

- Up to twelve evenly spaced commits in reverse Git log order cover reachable default-branch history. The first record may postdate project creation. A rename appears as a removal and addition.
- The viewer displays up to 300 paths. Static analysis checks the first 100 sorted files up to 250,000 bytes when a snapshot has at most 200 Python files. Matching imports by unique filename stem can miss dynamic and ambiguous imports or mistake external modules for local ones.
- Contributor counts group commits by author name. Shared paths count overlapping Python filenames among the 25 most frequent authors over the latest 2,000 commits. Names may collide or vary. The overlap alone cannot establish collaboration.
- Possible fixes come from title keywords. Review the linked commits before inferring a defect or severity. Up to five numeric tag comparisons follow creation order and can span branches.

## Development

Use Node 22 and Python 3.10+. The browser check uses Edge on Windows. On other platforms run `npx playwright-core install chromium` after installing dependencies.

```sh
npm ci --ignore-scripts
npm run build
python -m unittest -v
npm test
node visitor.cjs --screenshot
node check.cjs --screenshot
```

Edit `city.mjs` and commit the rebuilt `city.js`. The last command regenerates `preview.png`. The browser test exercises each exhibit locally and checks timeline navigation, selection, reset, network requests and mobile width.

## License

Original code is available under [MIT](LICENSE). Bundled Three.js carries its [own MIT notice](LICENSE-three). The sample data summarizes public Git history. The linked projects retain their respective licenses.
