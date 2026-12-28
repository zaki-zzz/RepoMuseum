# RepoMuseum

**逐提交回放 GitHub PR，找出首尾 diff 看不到的文件。** 有些路径只在中间几次提交里出现过。

**[回放 Requests #6986](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986)** · [下载离线版 ZIP](https://github.com/zaki-zzz/RepoMuseum/releases) · [English](README.md)

4 次提交动了 **108 条路径**，首尾比较只显示 **65 条**。沿紫色弧线可以看到，消失路径的内容在别处逐字节重现。内容相同无法说明变更意图。

[![紫色弧线连起 Requests #6986 中 req/ 下消失的路径和 pub/ 下的同内容文件](pull-preview.zh.png)](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986)

[打开在线 3D 展馆](https://zaki-zzz.github.io/RepoMuseum/?zh) · [跨窗口复原实验 (`windows.html`)](https://zaki-zzz.github.io/RepoMuseum/windows.html?zh)

## 核心看点

- **找回首尾 Diff 漏掉的文件与搬迁轨迹**：在 [Requests #6986](https://github.com/psf/requests/pull/6986) 中，4 次提交实际动过 **108 条路径**，首尾净差异只剩 **65 条**；中途消失的 **43 条路径**里，有 **39 条**可通过紫色连线在末帧找到逐字节相同的文件（[立即体验 →](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986)）。
- **捕捉等长修改复原与跨审阅窗口隐藏变更**：在 [Ky #745](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky-pr-745&frame=4&scope=hidden&path=source%2Fcore%2FKy.ts) 查看字节长度未变但内容修改后又恢复原样的文件；在 [Requests #6998 跨窗报告](https://zaki-zzz.github.io/RepoMuseum/windows.html?zh)中拖动窗口宽度（`11 → 61` 步），直观看到为何分成 6 段审阅只能发现 58 条隐藏路径，而整段回放会暴露出 **120 条**跨窗复原（[PULLS.md](PULLS.md#cn)）。
- **免安装免令牌即开即用，亦支持纯离线本地 Git 导出**：浏览器粘贴公开 PR 或仓库地址即可直接生成城市；全部 5 个固定展品、JSON 导入导出与单文件跨窗报告均可断网运行。

---

## 30 秒快速体验

### 1. 在浏览器直接回放公开 PR 或仓库

1. 打开 **[zaki-zzz.github.io/RepoMuseum/?zh](https://zaki-zzz.github.io/RepoMuseum/?zh)**（或解压[离线包](https://github.com/zaki-zzz/RepoMuseum/releases)打开 `index.html`）。
2. 粘贴任意公开 PR 链接（如 `https://github.com/sindresorhus/ky/pull/745`）或仓库首页（如 `https://github.com/zaki-zzz/LanMend`），点击 **生成城市**。
3. 用左右方向键切换提交帧；点击 **最后出现 → 查看连线** 沿紫色弧线双向跳转新旧路径，或切到 **平面图** 俯瞰全局。

### 2. 免额度离线展品与实测数据对照

| 内置离线展品 | 历史范围 | 逐次变化 | 首尾净差异 | 中途消失 / 复原 | 推荐观察点 |
|---|---:|---:|---:|---:|---|
| **[Requests #6986](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=requests-pr-6986)** | 4 次 PR 提交 | 108 | 65 | **43**（39 条找到同内容） | 点「最后出现 → 查看连线」，从 `req/` 空地跳到 `pub/` 下的同内容文件 |
| **[Requests #6998 跨窗实验](https://zaki-zzz.github.io/RepoMuseum/windows.html?zh)** | 第一父链 61 步 | 147 | 27 | **120**（逐窗相加仅 58） | 把窗口从 11 步拖到 61 步，看第 21 步出现、第 30 步消失的跨窗文件 |
| **[Ky #745](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky-pr-745&frame=4&scope=hidden&path=source%2Fcore%2FKy.ts)** | 2 次 PR 提交 | 2 | 1 | **1**（恢复原样） | 第 4 帧发生等字节长度改动，点「5 · 恢复原样」核对内容还原 |
| **[Ky 连续提交窗](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)** | 8 帧快照 | 34 | 25 | **9** | 第 5 帧出现 `test/formdata-boundary.ts`，第 8 帧消失留下空心轮廓 |
| **[Flask 连续提交窗](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=flask&scope=hidden&frame=6)** | 8 帧快照 | 33 | 31 | **2** | 两条中途变动后消失的 SVG 路径（[Git 独立复算说明](TRAILS.md)） |
| **[Veritas 连续提交窗](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=Veritas-Context-Lab&scope=hidden&frame=8)** | 8 帧快照 | 26 | 25 | **1** | 中途修改后恢复原样的 `README` |

[![Ky 第 7 帧：9 条将在末帧消失的中间路径](city-preview.zh.png)](https://zaki-zzz.github.io/RepoMuseum/?zh#exhibit=ky&scope=hidden&frame=7&path=test%2Fformdata-boundary.ts)

---

<a id="offline"></a>
## 用本地 Git 生成展品

已有可信本地完整克隆时，可用 Python 3.10+ 和 Git 离线导出最多 8 帧第一父链快照（直接读取 Git 对象，不检出文件、不含工作区未提交改动、不请求外部网络）：

```sh
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend.json
# 可选：指定任意 40 位提交编号作为窗口终点
python export_trail.py ../LanMend zaki-zzz/LanMend lanmend-window.json --tip <40位提交SHA>
```

打开 `index.html`，点击 **打开展品** 载入生成的 JSON 即可断网回放。若需从任意本地 Git 历史生成独立单文件跨窗复原报告，请参阅 [PULLS.md#long](PULLS.md#long)。

---

## Python 导入关系与演进展馆（`gallery.html`）

仓库还包含独立的 WebGL 2 **Python 导入架构展馆**（[在线打开 →](https://zaki-zzz.github.io/RepoMuseum/gallery.html?zh)），用琥珀色弧线展示模块依赖关系、版本标签对比与匿名贡献者重叠路径：

![TableGuard 的文件高楼与模块导入弧线](preview.png)

用本机 Python 与 Git 从可信小型公开仓库构建合集（采用无重定向临时裸克隆与静态语法树解析，不导入或执行目标仓库代码，会更新本地 `history.js`）：

```sh
python museum.py https://github.com/zaki-zzz/TableGuard https://github.com/zaki-zzz/DemandForecast https://github.com/pallets/itsdangerous
```

---

## 统计口径与使用边界

- **精确路径与 Git Blob 编号比对**：「逐次变化」统计窗口内曾发生变动的去重路径；「首尾差异」仅比较首末两帧；「被遗漏」为两者差集。重命名按一删一增计入路径变化，紫色连线则按 Git 普通文件对象哈希（Blob OID）精确匹配同内容文件（详见 [PULLS.md](PULLS.md#cn) 与 [TRAILS.md](TRAILS.md)）。
- **长历史翻页口径**：在线 PR 每窗展示 1 个起点加最多 11 步第一父链提交，「更早 / 更新」相邻两窗共享边界帧；顶部汇总按已浏览的连续窗口去重。
- **隐私提示**：构建器用仓库内编号代替作者姓名和邮箱，但证据链接会指向公开 GitHub 提交页；分享导出的 JSON 或 `history.js` 前请先检查文件路径。

## 本地开发与自动化测试

需 Node.js 22+ 与 Python 3.10+（Windows 默认使用本机 Edge 跑无头浏览器验收，其他系统可运行 `npx playwright-core install chromium`）：

```sh
npm ci --ignore-scripts
npm run build
python -m unittest -v
npm test
node visitor.cjs --screenshot
node check.cjs --screenshot
```

## 开源许可

原创代码采用 [MIT](LICENSE) 许可；内置 Three.js 遵循其 [MIT 声明](LICENSE-three)，示例展品仅汇总各上游公开仓库的 Git 历史元数据。
