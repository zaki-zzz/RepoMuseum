# RepoMuseum

[简体中文](README.zh-CN.md)

[Explore the Python collection](https://zaki-zzz.github.io/RepoMuseum/) or open `index.html` locally in a WebGL 2 browser. The bundled viewer runs offline. Only following evidence links takes you to GitHub.

![TableGuard in RepoMuseum, with import arcs above fourteen file towers](preview.png)

## Take a tour

- In [TableGuard](https://github.com/zaki-zzz/TableGuard), choose `queue_window.py` to inspect the imports attached to one tower. Drag to orbit and scroll to zoom. **Reset view** restores the whole city.
- In [DemandForecast](https://github.com/zaki-zzz/DemandForecast), compare the latest tags. A tag diff counts all changed files, while the timeline counts only Python files. Some commits leave the skyline unchanged.
- For a longer history choose [ItsDangerous](https://github.com/pallets/itsdangerous) and press **Replay**. Pause or use the arrow keys on the timeline to step between twelve snapshots. Follow the change summary to the sampled commit. A change count compares adjacent snapshots, which may span many commits.

Like [CodeCity](https://github.com/grahambrooks/codecity), RepoMuseum maps source files into buildings. Each path keeps a fixed plot during replay. Height scales with log file size in bytes. Amber arcs are inferred imports, with direction shown by arrows in the file details.

## Build a local exhibit

Use Python 3.10+ and Git with a small public GitHub repository. Run from the project root and refresh the browser after generation. Multiple URLs create a collection and replace `history.js`. Upstream histories may change.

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
node check.cjs --screenshot
```

Edit `city.mjs` and commit the rebuilt `city.js`. The last command regenerates `preview.png`. The browser test exercises each exhibit locally and checks timeline navigation, selection, reset, network requests and mobile width.

## License

Original code is available under [MIT](LICENSE). Bundled Three.js carries its [own MIT notice](LICENSE-three). The sample data summarizes public Git history. The linked projects retain their respective licenses.
