# Between commits · 提交之间

[English](README.md) · [简体中文](README.zh-CN.md) · [Raw audit / 原始差异记录](audit.json)

## Counting paths · 计数规则

For each exact path, compare its ordinary-file blob ID or absence between adjacent frames. Let A be the set of paths with at least one change, B the set changed between the first and last observations. **Missed** is A minus B. Equal sizes can hide a content edit. A file can return to its starting content after an edit or a deletion. A change entirely outside the chosen first-parent chain is out of scope.

精确按路径比较相邻帧，状态是普通文件的 Git 内容编号或不存在。逐次比较取所有发生过变化的路径并集，减去首尾差异，得到遗漏集合。即使文件大小相同，也可能有内容变化。改动后恢复、删除再恢复都可能落入此集合。合并只比较第一父提交，不追踪分支内部未进入这条链的中间状态。

| Window / 观察窗口 | First / 起点 | Last / 终点 | Example events / 事件帧号 |
|---|---|---|---|
| Ky | [323b98f](https://github.com/sindresorhus/ky/commit/323b98f0a326f3967dc16acd34f2755da3ebd63a) | [83c711c](https://github.com/sindresorhus/ky/commit/83c711cb7f051beb4533a601d54f28eeb0ad1eb3) | `test/formdata-boundary.ts` · 5, 8 |
| Flask | [bc14349](https://github.com/pallets/flask/commit/bc143499cf1137a271a7cf75bdd3e16e43ede2f0) | [85c5d93](https://github.com/pallets/flask/commit/85c5d93cbd049c4bd0679c36fd1ddcae8c37b642) | `docs/_static/flask-horizontal.svg` · 5, 6, 7, 8 |
| Veritas | [799bdbd](https://github.com/zaki-zzz/Veritas-Context-Lab/commit/799bdbd54e33bfb8a7abb625a6092f78ded800ac) | [5e45666](https://github.com/zaki-zzz/Veritas-Context-Lab/commit/5e4566679d55781f367f275745f7f32b90c6ffaf) | `results/README.md` · 7, 8 |

We chose examples showing the two kinds of missed path. The observed proportions do not estimate typical projects. Dates use UTC committer days. Steps follow parents, even when timestamps coincide. Only regular 100644 and 100755 blobs count. Mode-only edits, symlinks, submodules and empty directories are excluded. Renames are path changes. A commit page can summarize a merge differently. Inspect the file and parent at the displayed revisions.

三个窗口特意选择了两种遗漏情形，比例不代表一般项目。日期按提交者时间转 UTC，顺序依父链。只比较 100644 和 100755 普通文件，忽略仅权限变动、符号链接、子模块及空目录。改名按两条路径统计。合并提交的页面摘要可能采用不同口径，可查看当前文件和第一父提交。

## Reproduce · 独立复算

With local clones containing the pinned history, run from the source root. The builder overwrites `trails.js` and `audit.json`. The first pass uses `git ls-tree` to reconstruct each city. The independent pass uses adjacent and endpoint `git diff-tree --no-renames` records. The JS tests compare the full event lists for every missed path with the audit.

准备包含固定历史的本地 Git 仓库，替换下方目录。第一条命令用 Git 文件树重建展品，覆盖上述两个文件。第二条可单独运行，只用 Git 的原始差异复算 Ky。最后一条用网页算法与审计记录逐项比对。

~~~sh
python build_trails.py PATH_TO_KY PATH_TO_FLASK PATH_TO_VERITAS
python audit_trails.py PATH_TO_KY 83c711cb7f051beb4533a601d54f28eeb0ad1eb3
node --test paths.test.mjs github.test.mjs
~~~

## Live GitHub mode · 在线读取

One [commit list](https://docs.github.com/en/rest/commits/commits#list-commits) of up to 100 records, then at most eight distinct [recursive trees](https://docs.github.com/en/rest/git/trees#get-a-tree). If the next first parent is outside that list we stop and mark the gap. Incomplete trees fail the whole load. The visitor's browser contacts api.github.com directly. [Unauthenticated limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) apply. No proxy, login or token. API responses may include names and messages. Only the slug, frame IDs, first parent IDs, root trees, UTC dates, paths, byte sizes, blob IDs and the stop reason enter exports.

浏览器向 GitHub 发一次请求取至多 100 条提交记录，沿第一父链回溯至多 8 帧，再按不同文件树分别读取。找不到下一条父提交时标记断档。树不完整则保留原展品，停止分析。匿名接口受限额约束。接口原始响应可能含个人信息，导出只保留仓库标识、提交及第一父提交编号、根树编号、UTC 日期、路径、大小、内容编号与停止原因。

Each response is limited to 8 MiB decoded and each snapshot to 12,000 ordinary files. Counts cover all accepted paths. Up to 300 buildings are drawn, prioritizing missed and changed paths. Search within a category to narrow the first 400 options. Picking a path outside the city replaces its final plot. JSON imports and exports are limited to 16 MiB. Imported data are structurally checked, without verifying provenance. Use exact HTTPS GitHub URLs for public repositories. No private-repository support.

响应解码后每次上限 8 MiB，每帧最多 12,000 个普通文件。计数覆盖所有纳入的路径，画面优先显示遗漏和变动路径，最多 300 栋。下拉框列出前 400 个匹配项，可在当前分类内搜索。选择未画出的路径后会替换末位地块。JSON 导入导出限 16 MiB，导入只检查结构，不能验证来源。只支持公开 GitHub 仓库。

## Refresh checks · 刷新验证

The browser keeps the most recent extra exhibit in memory. An online refresh reuses only identical root tree IDs from a successful live build of the same repository. Every refresh reads a new first-parent chain. Imported JSON cannot seed the cache. [GitHub response headers](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) supply the optional reset estimate. The UI never retries automatically.

以 8 帧对应 8 棵不同文件树为例，模拟测试首次生成、原样重新生成、新增 1 帧且复用其余 7 帧，分别断言 9、1、2 次请求。只复用同一仓库上次在线成功读取且根树编号匹配的文件树。每次都重新取提交链。页面不自动重试，关闭页面不会保留数据。见 [测试代码](github.test.mjs) 和 [本地导出](README.zh-CN.md#offline)。

## Related work · 同类工具

[CodeMap](https://github.com/joellithgow95/codemap) uses a browser-based GitHub timeline. [CodeCity-3D](https://github.com/Marchie-seven/CodeCity-3D) offers first-person traversal. [Repo Atlas](https://github.com/miuzel/repo-atlas) maps Git history offline. [codecity](https://github.com/thalida/codecity) marks deleted plots. [git-cities](https://github.com/elwoodradley/git-cities) records rename events. RepoMuseum focuses on the difference between two comparison methods and links the result back to each step.

已有项目覆盖在线时间轴、第一人称漫游、离线地图、删除地块和改名事件。这里把逐次比较与首尾比较放到同一个窗口，访客可点回两种结果不同的具体路径和提交。
