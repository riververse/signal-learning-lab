# RIVER 信号学习实验室

## 2026-12-12 信号分站

电子秤三课在同一台模拟秤上操作。点击或横拖图形可选任一采样点，方向键以 10 毫秒步进，Home 和 End 定位首尾。切换 1、5、9 次平均保留当前时刻。蓝色背景表示参与平均的可见时间段，展开“这个点怎么算出来的？”可核对完整窗口。譬如第三课在 20 毫秒处最近 5 笔读数为 0、0、100、100、100 克，显示 60 克。

“查找算法”进入知识图谱，支持按原理名、工程问题或 FFT 等别名筛选。课堂、目录和筛选不写入完成记录。阅读页的章节目录能检索正文片段，优先显示匹配的标题。小屏实验若原图已滚出视口，在调参时会短暂显示当前参数与波形，采用对应实验的原始画布。开启系统减弱动态后，调节控件和目录直接更新。

三课与十二周计划的衔接链接统一为 `start/index.html#week-6`，总封面的文件由首页目录统一管理。本分站的 `index.html` 与 `knowledge.html` 保持相同，探索页、工程案例页和接着学的资源版本号须分别同步生成源和模板。

首页并排放置入门路线与可直接操作的合成波形。改变 2 Hz 幅度会更新橙色截线和时域曲线。拖动任一图形都能移动时间光标，按“去掉慢波”可用初始波形作对照。完整实验与首页共用原来的图、滑杆和采样函数。选择“分解波形”可在首页直接对齐三个分量，完整实验还提供逐点相加和三道单步练习。

电子秤入门路线共三课。第一课让读者开关电机，分辨重量和振动。第二课在同一段模拟数据上比较不平均、平均 5 次和 9 次。第三课关掉电机，在 0 毫秒放上砝码，对照 20 毫秒内显示值达到 50 克的要求选参数。三课都可以直接进入，不要求登录或答对问题。

`first-steps.js` 每隔 10 毫秒生成一个读数。前两课用稳态序列，平均值可以取到图左边界之前的数据。第三课从空秤开始，放上砝码的瞬间取得第一笔新读数，分别在 0、20、40 毫秒首次达到或超过 50 克。这个时间是本例的半程响应时间，达到稳定值还需单独判断。图和结果使用相同的采样点。切课时在本机单独保留课次、选项和采样时刻（`river.signal.balance.v1`）。拒绝本地储存时仅在当前页面保留，任何情况下都不写入正式学习记录。

`knowledge.js` 按地址显示当前视图。`index.html` 默认打开入门路线，`knowledge.html` 默认打开专题目录。电子秤实验的地址是 `#lesson-1` 至 `#lesson-3`。从路线点进课程时缩略图衔接到实验图，课间切换保留仪表框架。

首页 `#field-notes` 按工程问题分流。编码器测速实验 `#encoder-speed` 用每圈 20 个周期、每周期 4000 格、采样间隔 1 毫秒的模拟数据比较首尾差分与逐帧解绕。设置 600 转/分，选 4 毫秒后，首尾应为 −150 转/分，逐帧为 +600 转/分。转速恰为 ±1500 转/分时，每一帧相差半个周期，逐帧结果应为“方向不定”。实验未使用实机数据。原有 `#wave-lab`、`#knowledge-map`、`#continue` 和带专题参数的链接仍然有效。

### 总首页与十二周计划

总首页「江河奔涌」位于 `start/`。封面可点击日月、在画面横滑或选择三个题名。山水画的日轮坐标由 `panorama.js` 标定，当地 17:40–18:00 进入夜景，06:00–06:20 恢复白天。画面滚出视口后停止逐帧计算。以后增加摄影、调色等站点，只需在 `index.html` 的 `.shelves` 加入带唯一 `data-site` 的卡片，填好链接、站名和 `.site-type` 分类。导航按卡片分组，逐篇搜索需要在 `river-editorial.js` 接入文章目录。

天见其明的六条知识路线、篇章和收藏都使用 `library.js` 目录。`routes.js` 维护六幅地图和节点坐标，路径顺序与 `library.js` 保持一致。每个航点直接打开 `note.html#topic/专题键`，还可在末尾加知识点序号。收藏和学习进度保存在当前浏览器。

十二周计划在 `index.html#learning-path` 直接展示，三个阶段各四周。勾选周次才改变进度，阶段切换、实验调参与浏览均不计为完成。旧计划地址 `learning-plan.html` 保留转跳。切换动画和进度条在 `motion.js`，课程状态由 `learning-plan.js` 维护。

第 5 周连接波形合成。三课末尾与第 6 周滤波任务可以双向跳转。电子秤用半程响应时间作为入门观察值，第 6 周用阶跃变化量的 90% 比较各组参数。第 9 周连接传感器的换通道案例与抗混叠实验。

### 波形合成实验

实验页的卷首图展示合成信号随时间和 2 Hz 幅度的变化，橙色截线对应当前幅度。下方时域图将各分量和合成波形按同一纵向比例绘制，移动光标可在两幅图上定位同一个采样点。数值直接代入正弦公式计算，分项四舍五入后若与总和末位有差异，则以近似号标明。读数和调参都不会写入学习记录。

选择“波形合成实验”后，可以在同一张图上做三个练习。第一题用虚线保留原始合成波，便于观察去掉 2 Hz 后的变化。第二题把光标停在 125 ms，滑杆步长细化为 0.01，能准确调到 0.53。第三题按 250 ms 单步前进，以起点为参照比较各分量反号和复原。切题或重置恢复初始幅度和时刻，手机横拖读数、纵滑翻页，键盘方向键每次移动 1 ms，按住 Shift 改为 25 ms。三个练习分别连接高通、滑动平均和傅里叶实验，各实验使用自身的输入条件。

知识图谱按问题分组，桌面分列对齐标题和提要，窄屏下每篇纵向排列。二级阅读页用白底和细分隔线，保留实验原有图例。总封面与实验室用分开的链接，点击 RIVER 返回总封面。

### 交互细节

顶栏只保留品牌和四个栏目，移动端站名居中。所有正式页面及生成模板都停止加载旧版 `signal-motion.js` 和 `question-helper` 组件。两份旧脚本保留在仓库供回归比对，实验区原有的控制键仍可使用。

点击演示时，`river-home.js` 仅在起点与终点间改变幅度或时刻，逐帧按公式计算波形和读数。再次按单步键会完成上一步再继续，直接拖动时交还控制。系统开启减弱动态时不播放过渡。分开和叠合只移动分量曲线和对应标记，合成曲线保持原位。

当前练习、光标、幅度和显示方式只附在当前浏览历史项中。从深入实验返回时一并恢复。打开图谱中的专题时，`knowledge.js` 记录所选条目在视野内的位置，返回时重定位并交还焦点。直接打开某个专题再返回时，定位到相应专题。

维持原有样式加载顺序。在 `river-experiments.css` 开头引入两份范围受限的样式。入门页布局与实验由 `first-steps.css` 和 `first-steps.js` 管理。修改导航、图谱或波形合成实验时查看 `river-atlas.css` 与 `river-home.js`。阅读目录、筛选与手机调参预览在 `river-study.css` 与 `river-study.js`。首页与知识图谱共用同一份内容，更改后应核对两个文件完全相同。探索、案例和接着学页面由对应的构建脚本和模板同步生成。

总封面位于 `start/`，使用独立的 `river-editorial.css` 和 `river-editorial.js`。当封面接近更新区或打开搜索时，浏览器读取三个站点的公开目录。传感器条目只解析标题等字段。改变目录结构后应复测各分站条数和深层链接。原主题资源和许可证文件保留在仓库，现版不加载旧主题。

下方为先前的设计记录。涉及样式、首页和入口的内容以上述本地版为准。

## RIVER visual direction · approved 2026-10-19

The approved design is an open, cool-toned signal learning studio. Start with the phenomenon, connect a readable explanation to a broad figure, then offer a meaningful action. The homepage signal decomposition is real-valued and user-driven, not ambient decoration. All legacy numerical engines, content, URLs and learning records remain authoritative.

## Final stylesheet ownership
Load in this order after legacy compatibility styles: `river-design.css`, `river-reading.css`, `river-experiments.css`. The last three stylesheets own current presentation. `signal-studio.css` remains compatibility only; do not append a future design there. Every formal page uses `body.river-v2`. Catalog generators and next-learning templates carry the same final styles.

- Canvas: #FFFFFF; working figure ground #F4F6FA; selected state #E8EEFB.
- Heading #192C43; prose #34465B; secondary text #586B82.
- Signal blue #3361D8; output violet #6C4FCE; secondary trace #2D7391. Preserve established experimental trace/legend mappings.
- Ordinary text targets at least 4.5:1, including labels and coordinates. Decorative rules can remain #D9E1EC.
- Chinese sans typography with strong heading/body rhythm; compact metadata, generous long-form line-height. Reading measures generally 35–42 Chinese characters.
- A single broad experimental ground, rather than repeated nested cards. Distinguish controls, data and interpretation using spacing and structure.
- Mobile keeps every main navigation destination, reflows topic rows and controls, and redraws the homepage diagram instead of shrinking tiny desktop labels.
- Preserve real pause/resume, off-screen and reduced-motion behavior. Motion must convey changing samples, states or user actions. Do not add decorative particle loops.

Before publishing, rerun all model, learning, routing and generator tests. Then inspect actual HTTPS desktop and narrow-browser pages against the approved artboards; source/static validation is not visual acceptance. Do not infer mastery from published lessons.

## Previous design record

# RIVER mathematical studio

The interface is a clean coordinate space for learning signals. Lesson content,
learning evidence, local self-reported progress and numerical experiments remain
the source of truth. The approved visual direction is cool, geometric and typographic.

## Visual system

- Ground: `#f2f5fa`; plot/reading surfaces: `#ffffff`; graphite text: `#202734`.
- Secondary text: `#536176`; quiet rules: `#bdc8d8`; primary action: `#4b43e8`.
- Data series: graphite truth/reference, teal `#087d70`, blue `#1d64b3`,
  ochre `#9a5800`, violet `#8748a7`, rose `#b74167`. Keep labels, legends,
  dash patterns and point shapes: color alone must not carry meaning.
- Native sans-serif with CJK fallbacks; monospace for coordinates, symbols and code.
- Generous whitespace, strong type hierarchy, thin rules, restrained radii.
- Reading boundaries follow meaning: one continuous white notebook sheet with chapter
  rules, distinct project/recommendation surfaces, and cool `#e9edf6` inset controls.
  Long supporting prose uses `#344155`; reserve quieter text for metadata. Keep plot
  areas white and separate controls/captions with spacing and fine rules, not heavy frames.
- The overview owns the expressive waveform composition. Its full-width topic
  directory is a reading index, not a wall of identical cards.
- Reading pages and instruments use the same cool surfaces and typographic system.
  No paper texture, warm editorial palette, glow field or decorative particle cloud.
- Preserve all four primary destinations and evidence/status labels. Opening a page
  or seeing an explanation does not establish mastery.

## Motion contract

`signal-motion.js` adds illustrative packets to curated signal-flow paths. It never
changes experiment traces or storage. Probability densities and response plots stay
static. The overview's frequency components are schematic, not measured data.

One shared, capped 30 fps scheduler updates pre-created SVG circles using cached
geometry. Offscreen figures, hidden topic panels and background documents do not
animate. Reduced motion, print and the visible pause control are respected. No
pointer chasing, layout animation, random clouds, dependencies or network requests.
Preserve SVG source attributes used as motion selectors; theme them through CSS.

## Maintenance

Production pages carry the `math-studio` body class and load `signal-studio.css`
last, after legacy page-specific styles and `signal-design.css`. Legacy styles stay
available for compatibility; the final scoped stylesheet owns the visual identity.
Use `color-scheme: light`. Every embedded simulator receives the same theme.

Keep `index.html` and `knowledge.html` identical. Keep the shared header class
`lab-site-header architecture-header` for generator extraction. Changes to generated
pages must be accompanied by their source/template changes. Rebuild with:

```
python build-exploration.py
python build-engineering-cases.py
python build-next-learning.py
```

The preview URLs remain a design reference; production navigation uses actual routes.
Learning updates follow `README-learning.md`. Do not put visual logic in the learning
progress or simulation-routing engines and do not rewrite manual progress on updates.

Before a release, compare nonvisual lesson content, links, IDs, data attributes,
calculations and state/security logic against the base. Run numerical, learning,
question-helper, generator, simulation-history and motion-lifecycle regressions.
Check every production page and knowledge reading view at desktop and narrow widths,
including diagrams, keyboard focus, disclosures, Back/Forward, deep links, reduced
motion, pause controls and all three simulator iframe engines.
