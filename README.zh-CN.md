# RepoMuseum · 首尾对比漏掉了什么？

[English](README.md) · [打开 3D 展馆](https://zaki-zzz.github.io/RepoMuseum/?zh) · [下载离线版](https://github.com/zaki-zzz/RepoMuseum/releases) · [复算数据](TRAILS.md)

**Ky 的连续 8 次提交里，有 34 条文件路径发生过变化。只看首尾两个版本，能看到 25 条。另外 9 条去了哪里？**

[![Ky 第 7 帧。9 条路径即将在最后一帧消失。](city-preview.zh.png)](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)

[从第 5 帧进入](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky&scope=hidden&frame=5&path=test%2Fformdata-boundary.ts)，可以看到 `test/formdata-boundary.ts` 刚刚出现。点「8 · 消失」，同一地块会留下空心轮廓。点事件旁的提交编号，回到 GitHub 核对。这条路径在首尾两帧都不存在。

## 试试自己的仓库

粘贴公开仓库地址，例如 `https://github.com/zaki-zzz/LanMend`，点「生成城市」。浏览器直接读取 GitHub 的普通文件元数据，支持多种语言，无需安装或填写令牌。只有生成新城市才请求 GitHub 接口。三个固定展品、语言切换和导入 JSON 均可离线使用。证据链接会打开 GitHub。

- **逐次变化**统计窗口里曾经变化的路径，每条只计一次。**首尾差异**只看起点和终点。**被遗漏**列出前两者的差集，包括改动后又恢复原样的文件。点「浏览全部路径」也能看未变的文件。
- 拖动旋转，滚轮缩放，点选建筑或切到平面图。左右方向键切换提交。白色轮廓跟随当前选择，文件消失仍保留原地块。建筑高度按字节数取对数。
- 「导出展品」保存 JSON，「打开展品」可在本机回放。固定展品的地址会记录路径和帧号。实时读取或导入的内容不会写到地址栏。分享 JSON 前请检查文件路径。

| 连续 8 个第一父链提交 | 逐次变化 | 首尾差异 | 被遗漏 |
|---|---:|---:|---:|
| [Ky · 短暂出现的测试路径](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky&scope=hidden&frame=7) | 34 | 25 | 9 |
| [Flask · 两条 SVG 路径](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=flask&scope=hidden&frame=6) | 33 | 31 | 2 |
| [Veritas · 恢复原样的 README](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=Veritas-Context-Lab&scope=hidden&frame=8) | 26 | 25 | 1 |

表中是选定的历史窗口。输入网址会从默认分支最新提交开始取样。改名按一删一增处理，路径消失不能直接推断代码被丢弃。[适用范围、固定提交与复算方法](TRAILS.md)

<a id="offline"></a>
## 用本地 Git 生成展品

已有可信的完整克隆时，可用源码或离线包中的 `export_trail.py`，需要 Python 3.10+ 和新版 Git。假设 LanMend 和 RepoMuseum 放在同一目录下，在 RepoMuseum 内执行下面的命令。

~~~sh
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend.json
~~~

打开 `index.html`，点「打开展品」选择生成的 JSON。默认读取本地 HEAD 及其第一父链，合计最多 8 帧。也可在末尾追加 `--tip` 和完整的 40 位提交编号，回看以前的窗口。程序离线读取 Git 对象，不检出文件，不包含工作区未提交的改动。请使用新的输出文件名。第二个参数决定 GitHub 证据链接的目标，分享前核对它和导出的文件路径。

同一标签页内重新生成城市时，浏览器重新读取提交列表，复用上一次在线展品中相同的文件树。导入 JSON 会清除这份复用数据。GitHub 返回主额度已耗尽和有效的重置时间时，页面按本地时间提示预计何时恢复。

## Python 导入关系展馆

[进入展馆](https://zaki-zzz.github.io/RepoMuseum/gallery.html?zh) 或在支持 WebGL 2 的浏览器中打开 `gallery.html`。此展馆保留 Python 导入关系、版本标签和贡献者视图。

![TableGuard 的文件和导入关系](preview.png)

## 三条参观路线

- **TableGuard**　选中 `queue_window.py`，查看与它相连的导入关系。拖动旋转，滚轮缩放，点重置视角返回全景。
- **DemandForecast**　比较两个版本标签。标签差异统计所有文件，天际线只展示 Python 文件，所以有些提交不会改变城市。
- **ItsDangerous**　点回放，在时间轴上用方向键查看十二个快照。点击变更摘要可回到原始提交。相邻快照之间可能跨过多次提交。

与 [CodeCity](https://github.com/grahambrooks/codecity) 类似，每座建筑代表一个文件。每条路径在回放期间保留固定地块，高度按文件字节数取对数。琥珀色弧线表示推断的导入，详情面板用箭头标方向。

## 自建展品

准备 Python 3.10+ 和新版 Git，在源码根目录运行以下命令，再刷新 gallery.html 页面。多个地址将生成一个合集，**覆盖本地 history.js**。

~~~sh
python museum.py https://github.com/zaki-zzz/TableGuard https://github.com/zaki-zzz/DemandForecast https://github.com/pallets/itsdangerous
~~~

选择可信的小型公开仓库，使用标准 GitHub HTTPS 地址。构建器禁用重定向，临时裸克隆后读取 Git 对象并解析 Python 语法，跳过检出、子模块和代码导入。单次 Git 命令限时 120 秒，完整历史仍可能消耗较多流量和磁盘。

导出中用仓库内编号代表贡献者，保留公开路径、提交编号、日期、链接和标签比较数据。链接可能透露贡献者身份。分享前检查路径，使用自己生成的可信 `history.js`。

## 解读地图

默认分支可达历史最多取 12 个均匀分布的提交，首帧可能晚于项目诞生。重命名显示为删除和新增。最多展示 300 条路径。单帧 Python 文件数不超过 200 时，对排序前 100 个文件中不超过 250,000 字节的文件分析导入。按文件名匹配可能漏掉动态导入，或误识别外部包。

最近 2,000 次提交中，按作者名归并，取最常出现的 25 位统计共同修改过的路径。同名和别名会影响统计。修复线索来自标题关键词，严重程度需查看提交。最多比较五组数字标签，按创建顺序排列，可能跨分支。

## 开发

使用 Node 22 和 Python 3.10+。Windows 用 Edge，其他平台在安装依赖后先执行 `npx playwright-core install chromium`。

~~~sh
npm ci --ignore-scripts
npm run build
python -m unittest -v
npm test
node visitor.cjs --screenshot
node check.cjs --screenshot
~~~

修改 `city.mjs` 后同时提交重新生成的 `city.js`。最后一条命令更新预览图。浏览器测试覆盖展品切换、时间轴、选择、重置、网络请求和窄屏显示。

[项目 MIT 许可](LICENSE) · [Three.js 许可](LICENSE-three)。展品所引用的项目保留各自许可。
