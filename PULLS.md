# Where did the file go? · 消失的文件去了哪里？

[Explore Requests](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986) · [Explore Ky](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=ky-pr-745) · [简体中文](#cn) · [Git audit / 复算](#audit)

| Public pull request | First parent before the first step | Last commit | Paths changed at each step | Touched | Window diff | Hidden |
|---|---|---|---|---:|---:|---:|
| [Requests #6986](https://github.com/psf/requests/pull/6986) | [91a3eab](https://github.com/psf/requests/commit/91a3eabd3dcc4d7f36dd8249e4777a90ef9b4305) | [765c4d1](https://github.com/psf/requests/commit/765c4d18a4f202d52b973a5c20f2286bb0fdc940) | 56, 1, 6, 100 | 108 | 65 | 43 |
| [Ky #745](https://github.com/sindresorhus/ky/pull/745) | [053afa2](https://github.com/sindresorhus/ky/commit/053afa2b273603187d929490d7fb70b4db7eb013) | [ae931ab](https://github.com/sindresorhus/ky/commit/ae931ab7c09a5980b1d4836480bdf7fb80f17817) | 1, 1, 1, 1 | 2 | 1 | 1 |

These are two selected examples. Requests #6986 closed without merging. Ky #745 merged. Both exhibits follow the PR head through four steps, starting with a fifth snapshot for comparison. Neither describes subsequent releases.

### What can a match tell us?

For each temporary path, take its last Git blob ID and look it up across all ordinary files in the last frame. In Requests, 38 paths under `req/` disappeared in the same step that matching files appeared under `pub/`. Compare [the old path](https://github.com/psf/requests/blob/07d1503938d1af56558bd8945b4f6457d0434a5d/req/template/bootstrap.bundle.min.js) to [the matching file](https://github.com/psf/requests/blob/765c4d18a4f202d52b973a5c20f2286bb0fdc940/pub/template/bootstrap.bundle.min.js). Both have blob ID starting with `b1999d9a`.

A 39th pair, [two .doorstop.yml paths](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986&frame=5&scope=kept&path=requests%2Freq%2F.doorstop.yml), already coexisted. Four [unmatched paths](https://zaki-zzz.github.io/RepoMuseum/?en#exhibit=requests-pr-6986&frame=5&scope=gone) lack an exact match. Edited copies may exist. Multiple matches stay selectable. A line shows content equality only.

Ky has one file that returned to its starting blob. [Step 3](https://github.com/sindresorhus/ky/commit/10ce5bc3877486949ee0f815598e269c091aaf19) changed `source/core/Ky.ts` while its length stayed at 11,889 bytes. The final step restored the initial 11,965 bytes and original blob ID.

### Reading a longer review

GitHub's [Files changed](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-comparing-branches-in-pull-requests) uses the merge base. The city compares frame 1 with the last displayed frame. A merge event includes the incoming branch’s combined effect. Its separate internal commits may be absent from the first-parent path. Only the current PR commit list is available. Earlier force-pushed versions cannot be recovered from it.

Windows are anchored at the head. Each covers 11 steps or fewer and the parent before them. Revisiting a page cannot inflate totals. For each changed path, compare the state before its earliest visited change with the state after its latest one. This catches a rollback split across two windows and counts repeated disappearances once. A changed PR head or inconsistent boundary stops paging. Building again starts a fresh range. At more than 100,000 tracked paths or 8 million path characters the cumulative index is dropped. Current-window analysis stays available.

### Scope

- Accepts public GitHub repository and PR URLs, including the PR's Files and Commits tabs. Uses at most 17 API calls per window with no token. GitHub's [PR commit list](https://docs.github.com/en/rest/pulls/pulls#list-commits-on-a-pull-request) caps this mode at 250 commits. The common four-step examples take eight requests on a cold load and three on immediate repeat.
- Only regular files count, up to 12,000 per tree. Each API response is limited to 8 MiB, a JSON exhibit to 16 MiB. Truncated trees are refused. Only 300 plots are visible at once. Path search covers the selected filter. A partial window with just one step cannot reveal intermediate events.
- Imported JSON can be edited. Check the commit links independently. It never seeds an online refresh. Its contents are local until you share it.

[Git's rename detection](https://git-scm.com/docs/git-diff) already supports exact matches. [gh-pr-diff](https://github.com/nashif/gh-pr-diff) compares PR versions. Here the starting point is a path missing from both ends. The viewer shows when it last existed, all final paths with that exact blob and the intervening commits.

<a id="cn"></a>
## 如何理解这些数字

[Requests 展品](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986) 对应一个已关闭、未合并的 PR。[Ky 展品](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky-pr-745) 对应一个已合并的 PR。两者都按 PR 头部的第一父链回放四步，另加最早一步之前的父提交，合计五帧。上表依次列出起点、终点、每步变动路径数、逐次去重、首尾差异与中途变化。两个案例为说明机制而选，不能据此推算其他仓库的比例。

Requests 的 43 条路径都只在中途出现。取每条路径消失前最后一次出现时的 Git 内容编号，在最后一帧查找相同对象。

- **38 条**在 `req/` 下消失时，`pub/` 下同时出现了完全相同的内容。
- [另 1 条](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986&frame=5&scope=kept&path=requests%2Freq%2F.doorstop.yml)在旧路径消失前就有相同的副本。紫线只表示内容相同，不能据此推断改名意图。
- [其余 4 条](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986&frame=5&scope=gone)没有完全一致的对象，仍可能有编辑过的版本。

Ky 的 `source/core/Ky.ts` 在第 3 步前后都是 11,889 字节，但内容编号变了。最后一步恢复了最初的编号与 11,965 字节长度。

GitHub 的文件对比从合并基点开始。右栏只比较当前窗口的首尾，合并以第一父提交为起点，不展开其他分支内部的全部变化。每页最多 11 步，页面按 PR 当前头部向前切分。跨窗去重取每条路径最早变动前和最晚变动后的状态，能识别跨窗恢复，重复出现的路径只计一次。翻页发现头部已变或边界不同即停止。重新生成会重置累计范围，无法从当前列表找回强制推送前已被替换的历史。

每窗最多 17 次匿名请求，支持不超过 250 次提交的公开 PR。每棵树最多 12,000 个普通文件，单个响应上限 8 MiB，展品 JSON 上限 16 MiB。截断的文件树不参与对比。地图最多同时显示 300 个地块，搜索覆盖当前筛选中的全部路径。累计索引超过 10 万条路径或 800 万路径字符时，保留当前窗口统计。导出的 JSON 只含当前窗口，可离线打开，来源请按提交链接另行核对。

<a id="audit"></a>
## Reproduce · 独立核对

Run these commands at the repository root. Use two fresh bare repositories. The audit compares every regular path and blob ID, then separately uses `git diff-tree --no-renames` for each step and the endpoints. It does not check out files. Live Chromium tests additionally compare the API result including sizes against [the saved exhibits](pulls.js).

在仓库根目录执行。用两个新的裸仓库，不检出文件。脚本核对 1,115 条路径和内容编号，再独立逐步与首尾对比。在线浏览器测试还会对照包含文件大小的完整展品。

~~~sh
git init --bare requests-audit
git init --bare ky-audit
git -C requests-audit fetch --depth=6 --no-tags --filter=blob:none https://github.com/psf/requests.git refs/pull/6986/head
git -C ky-audit fetch --depth=6 --no-tags --filter=blob:none https://github.com/sindresorhus/ky.git refs/pull/745/head
python -B audit_pulls.py requests-audit ky-audit
npm ci --ignore-scripts
npm run build
npx --no-install playwright-core install chromium
npm test
node replay.cjs --live
~~~

[Manual workflow / 手动运行完整核对](https://github.com/zaki-zzz/RepoMuseum/actions/workflows/check.yml)

<a id="long"></a>
## Six reviews, one history · 同一段历史，拆成六次审查

[Interactive report](https://zaki-zzz.github.io/RepoMuseum/windows.html?en) · [中文实验](https://zaki-zzz.github.io/RepoMuseum/windows.html?zh) · [Standalone HTML / 单文件](windows.html)

[Requests #6998](https://github.com/psf/requests/pull/6998) listed 79 commits. Its head's first-parent path contains **61 changes**, including 12 merge steps. The displayed interval runs from [91a3eab](https://github.com/psf/requests/commit/91a3eabd3dcc4d7f36dd8249e4777a90ef9b4305) to [29b98b1](https://github.com/psf/requests/commit/29b98b193c762736bd5157eea685078c5906a76a). This PR closed without merging. A merge inside the trace can include many incoming paths.

We compared 8,835 regular-file observations in 62 Git trees with GitHub tree metadata. Windows were anchored at the latest commit, so the oldest one has six steps. Each row below is an independent comparison. Only the bottom row spans the whole interval.

该 PR 有 79 次提交，沿头部第一父链走过 61 步，包含 12 步合并。该 PR 最终关闭，未合并到主线。我们对比了 62 帧中的 8,835 条普通文件记录。每窗从最新提交向前切分，最早一窗只有 6 步。表中各行独立统计，最后一行覆盖全程。

| Steps / 步号 | Touched / 逐次去重 | Net / 首尾不同 | Hidden / 中途复原 |
|---|---:|---:|---:|
| 1–6 | 65 | 64 | 1 |
| 7–17 | 54 | 54 | 0 |
| 18–28 | 91 | 34 | 57 |
| 29–39 | 5 | 5 | 0 |
| 40–50 | 3 | 3 | 0 |
| 51–61 | 6 | 6 | 0 |
| **1–61** | **147** | **27** | **120** |

Adding the six local counts gives 58. Another 62 paths changed back across boundaries. In this example the 58 are unique and also hidden across the full range. Other histories can include repeated counts or purely local returns. The report separates those cases. State numbers identify successive contents within a single path. Zero means absent. Changes to permissions alone are ignored.

六窗内分别复原的路径数相加是 58，本例中恰好没有重复，也没有只在局部复原的路径。另有 62 条跨窗才看得出恢复原状。其他历史里可能出现重复或仅局部复原，页面分别统计。路径内相同的数字代表相同的 Git 内容，0 代表不存在。只改文件权限不计。

### Make a report · 生成自己的报告

From this repository's main branch, pass a trusted local Git directory, its public GitHub slug for the evidence links, a step count (2–250), and a **new** HTML destination. The history must contain the requested steps plus a baseline. The generator reads Git objects locally, without a checkout. A report contains paths, commit IDs and path-local content states. Check them before sharing. Limit of 12,000 changed paths. Use the source on main for this generator, which was added after the 0.3.0 ZIP.

在主分支源码目录运行下面的命令。参数依次为可信的本地仓库、证据链接使用的 GitHub 仓库名、步数（2 至 250）和新的 HTML 文件名。需要足够的历史和一个比较起点。程序仅从本地 Git 读取元数据，无需切换工作区。报告包含路径、提交编号和每条路径的内容状态，分享前请核对。最多 12,000 条变动路径。生成器在 0.3.0 离线包之后加入主分支。

~~~sh
python -B review.py ../LanMend zaki-zzz/LanMend 10 lanmend-history.html
~~~

Rebuild the public report · 复现公开案例

~~~sh
git init --bare review-audit
git -C review-audit fetch --depth=68 --no-tags --filter=blob:none https://github.com/psf/requests.git refs/pull/6998/head
python -B review.py review-audit psf/requests 61 replay.html --tip 29b98b193c762736bd5157eea685078c5906a76a
git diff --no-index --exit-code windows.html replay.html
node review.cjs
~~~

The last test needs the same Playwright setup as above. It checks every integer width from 1 to 61, both languages, search and narrow screens. The report can be opened directly without these tools.

最后的浏览器测试依赖上文的 Playwright 环境，覆盖 1 至 61 的全部整数窗口宽度、双语切换、路径查找和窄屏。直接打开报告无需安装这些工具。
