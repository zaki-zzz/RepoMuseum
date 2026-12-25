# RepoMuseum · 漫游代码的历史

[English](README.md) · [进入展馆](https://zaki-zzz.github.io/RepoMuseum/)

把 Python 仓库的历史变成一座可以拖动、缩放、回放的城市。用支持 WebGL 2 的浏览器打开 `index.html` 即可离线参观，点击证据链接时才会访问 GitHub。

![TableGuard 的文件和导入关系](preview.png)

## 三条参观路线

- **TableGuard**　选中 `queue_window.py`，查看与它相连的导入关系。拖动旋转，滚轮缩放，点 Reset view 返回全景。
- **DemandForecast**　比较两个版本标签。标签差异统计所有文件，天际线只展示 Python 文件，所以有些提交不会改变城市。
- **ItsDangerous**　点 Replay，在时间轴上用方向键查看十二个快照。点击变更摘要可回到原始提交。相邻快照之间可能跨过多次提交。

与 [CodeCity](https://github.com/grahambrooks/codecity) 类似，每座建筑代表一个文件。每条路径在回放期间保留固定地块，高度按文件字节数取对数。琥珀色弧线表示推断的导入，详情面板用箭头标方向。

## 自建展品

准备 Python 3.10+ 和新版 Git，在源码根目录运行以下命令，再刷新页面。多个地址将生成一个合集，**覆盖本地 history.js**。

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
node check.cjs --screenshot
~~~

修改 `city.mjs` 后同时提交重新生成的 `city.js`。最后一条命令更新预览图。浏览器测试覆盖展品切换、时间轴、选择、重置、网络请求和窄屏显示。

[项目 MIT 许可](LICENSE) · [Three.js 许可](LICENSE-three)。展品所引用的项目保留各自许可。
