# 十二周日课维护指南

课程在 `start/`，保持 12 周 × 6 课的顺序。周次表示学习顺序，暂停几天不会多出补课任务。工作日每课核心 45 分钟，可另做 15 分钟拓展，周末实践 150 分钟可分段。按 60 次日课和 12 次实践计算，核心与实践共 75 小时，含全部拓展共 90 小时。

## 先选读，再实践

从 [今日阅读](https://riververse.github.io/signal-learning-lab/start/#today) 进入，一次只显示一篇。72 节课都有独立选读，例如 [编码器的数据年龄与角度误差](https://riververse.github.io/signal-learning-lab/start/#read-course-1-1)。短文与完整课程分开标时。文末可进入原课，也可以只记为已读。学习路线保留手选方向、六课预览与手动验收。学习记录中可查阅读足迹、问题、能力档案与手动摘要。

`#daily-method` 是软件选读书签。目录浏览与主动换题分开，`#course-1-1` 仍是原课，`#week-1` 仍是旧周课。个人书签留在当前浏览器的 `river.reading.v1`，不生成练习成绩，不加入私有同步。清理站点数据会删除本机记录。

`start/reading-lessons.js` 从原课提取场景、原理和算例，选读标题、摘要及下一篇衔接在此维护。`reading-home.js` 处理折叠、书签入口和回程。软件专栏、索引、状态与阅读器来自软件站的同名静态文件。修改源后同步发布副本，用 `node test-reading-home.cjs` 检查 72 个选读、实验与后继地址。

## 独立预览

把本仓库放在一个单独的预览目录下，文件结构为 `river-preview/signal-learning-lab/start/index.html`。只预览首页时，也可按这个结构复制 `start/` 目录。用 Python 3 在 **river-preview 目录**启动静态服务，这样会保留 GitHub Pages 的项目名前缀。该目录只放用于预览的公开文件。

```sh
python -m http.server 8371 --bind 127.0.0.1
```

Windows 上也可以用 `py -3` 代替 `python`。打开 [每日规划](http://127.0.0.1:8371/signal-learning-lab/start/#today) 或 [完整课表](http://127.0.0.1:8371/signal-learning-lab/start/#learning-path)。其他子站的本地跳转需有对应的同级站点目录。测试尽量使用独立浏览器配置，避免混入个人进度。

| 首次检查 | 重点观察 |
| --- | --- |
| [1-1 位置时效](http://127.0.0.1:8371/signal-learning-lab/start/#course-1-1) | 先预测再改排队时长，分别核对收帧时限和位置精度 |
| [4-2 滤波预算](http://127.0.0.1:8371/signal-learning-lab/start/#course-4-2) | 锁定噪声基线，换窗口后对比九成响应时间 |
| [9-2 欧拉近似](http://127.0.0.1:8371/signal-learning-lab/start/#course-9-2) | 改步长，在同一时刻对照连续解，刷新检查断点 |
| [12-4 故障缩减](http://127.0.0.1:8371/signal-learning-lab/start/#course-12-4) | 比较错交、显式拒交和正确交付，再换规格复测 |

## 修改入口

下表路径均相对于 `start/`。在使用生成脚本的站群中，先改生成源再同步到这里，避免下一次同步覆盖改动。独立仓库中的网页和测试可直接读取 `start/`。

| 文件 | 职责 |
| --- | --- |
| `course-days.js`、`course-links.js` | 课表、原题、验收条件、周产物和跨周交接。保留 `周-课` 编号 |
| `adaptive-w01.js` 至 `adaptive-w12.js` | 按编号注册 `RiverLessons`，提供实验模型、讲解、反例和双轨变式 |
| `adaptive-engine.js` | 题目判定、证据、先修、复验、断点与推荐策略 |
| `today.js`、`daybook.js`、`learning-plan.js` | 今日主任务、预览和返回主线。旧 `RiverPath.task()` 仍指首个未勾选任务 |
| `course.js`、`course-reader.js`、`week-one.js` | 课次导航、原课示范、方法手册和文本导出 |
| `adaptive-tutor.js`、`adaptive-sketch.js`、`adaptive-plot.js` | 按需挂载当前课、情境图、单步读数和曲线 |
| `adaptive-delivery.js`、`confluence.js` | 周末实践材料与「百川汇流」交接 |
| `adaptive-profile.js`、`study.js` | 分项证据、个人实践与可编辑的分享摘要 |

## 推荐如何变化

`RiverAdaptive.recommend()` 从本地记录组装快照。调试可直接调用 `decide(snapshot, version, goal, date)`，日期用 `YYYY-MM-DD`，函数不会写入学习记录。只预览用 `suggest(id)`，正式学习才调用 `save(id, patch)`。

1. 优先处理当日指定方向、主线疑问和主动重练。临时改线后可返回原课。
2. 未完成的课保留步骤、预测、参数和提示状态。出现首错时先补对应能力，另一轨原有证据保留。
3. 复验按首次独立通过后第 2、7 个实际学习日安排，每天至多一项。已有主课时可嵌在回忆环节。间隔和关键先修集中在 `rules` 中。
4. 继续有缺口的主线课程，原有勾选、主动快进和两轨独立通过分别记录。主线安排完后提供综合实践入口。

例如第 4 周第 2 课，首次接触可先短测。若已算对响应时刻，却选了超时的窗口，下次只补工程取舍。看过提示后答对计为引导练习，换条件独立通过后可继续往前。模拟通过只说明该题的关键项通过，外部程序和实机结果需单独复核。

## 给已有课程加变式

1. 找到对应周文件中的 `variant(track, n)`，保留课次和能力标识 `skill`。原理与数学用 `theory`，实现与工程判断用 `practice`。同一题号、同一版本必须生成相同条件。前八组输入应有实质区别。
2. 先改变约束再算预期。例如滤波题固定采样周期与噪声，改变产品总时限和已占用时间，按剩余预算重新判定两个窗口。保留「两者均满足」和「都不满足」的可能性。仅重排选项不产生新证据。
3. 返回 `prompt`、`fields`、`hint`、`steps`、`remedial`。至少核对两个关键项。数值项提供 `label, answer, unit, tol, why`，其中 `tol` 为绝对容差，整数边界填 0。选择项提供 `options` 和与其完全匹配的答案，并另核对判断依据。首屏、图例和读屏文本不预填独立题答案。
4. 实验也有变动时，同步更新 `controls`、`fault` 和 `run(p)`。用同一批运算生成行表、图线、关键行、判据与解释。变更已有题目的条件或判据时，更新引擎中的 `VERSION`，旧版成绩保留版本标记。同步检查 `index.html` 的资源版本。

## 运行验证

在 **signal-learning-lab 仓库根目录**运行以下命令。测试使用 Node.js 内置模块和合成记录，已在 Node.js 24 验证。

```sh
node test-adaptive-engine.cjs
node test-adaptive-models.cjs
node test-adaptive-models.cjs --stress
```

引擎测试使用可控日期，覆盖中断、复验、错因分流、撤回、存储失败和旧记录。模型测试覆盖 72 课的控制输入、双轨变式、首错定位和四个固定参考例。扩展检查增加混合参数及变式生成。新增计算规则时，应补独立手算预期。题库自身生成的正确答案只能检查接口配合，不能单独证明计算正确。

另用浏览器检查 320、390、800、1440 像素布局、键盘、减少动态效果、前进后退、跨标签页、导出及离线复跑。浏览器练习不会执行用户粘贴的程序。电脑复跑和板测均由学习者自行记录条件与结果。

新进度存于 `river.course.adaptive.v1`，交接草稿用当前会话的 `river.course.handoff.v1`。清除新增记录不会清除旧课勾选、个人规则、学习反馈和工程项目。存储不可用时仅在当前页面保留进度。分享前先核对并编辑摘要，切勿把个人答案、实测日志或浏览器存储提交到公开仓库。
