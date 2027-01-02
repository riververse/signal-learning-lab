/* 第一周连续阅读。固定工况与交互实验分别给条件，代码仅供读者本地运行。 */
window.RiverChapters = Object.assign(window.RiverChapters || {}, {
  "course-1-1": [
    {
      "id": "sample-age",
      "title": "用轴转过的角度理解数据年龄",
      "terms": [
        "数据年龄",
        "锁存",
        "角速度"
      ],
      "html": "<p data-block-id=\"scenario\">转轴以 1200 转/分匀速正转。编码器在 30° 锁存位置，控制器用 120 μs 收齐这一帧，再排队 <span class=\"rc-quantity\" data-age-part=\"queue\">18 μs</span> 才取用。校验通过，读到的仍是 30°。此时轴已经转过了 31° 吗？<span class=\"rc-sketch\" role=\"group\" aria-label=\"同一帧的三个时刻，按事件顺序排列\" style=\"display:block;margin:15px auto 2px;max-width:420px;color:inherit\"><svg viewBox=\"0 0 300 99\" width=\"300\" height=\"99\" fill=\"currentColor\" style=\"display:block;width:100%;height:auto;font:13px system-ui,sans-serif\"><text x=\"9\" y=\"20\">锁存角度</text><text x=\"150\" y=\"20\" text-anchor=\"middle\">收齐</text><text x=\"291\" y=\"20\" text-anchor=\"end\">取用</text><path d=\"M13 46H150\" stroke=\"var(--accent,#246bd9)\" stroke-width=\"4\"/><path d=\"M150 46H287\" stroke=\"currentColor\" opacity=\".18\" stroke-width=\"1.5\"/><path data-age-segment d=\"M150 46H252.75\" stroke=\"var(--orange,#bf590e)\" stroke-width=\"4\" stroke-dasharray=\"4 3\"/><circle cx=\"13\" cy=\"46\" r=\"4\"/><circle cx=\"150\" cy=\"46\" r=\"4\"/><circle data-age-tip cx=\"252.75\" cy=\"46\" r=\"4\"/><text x=\"9\" y=\"69\">0 μs</text><text x=\"150\" y=\"69\" text-anchor=\"middle\">120 μs</text><text x=\"291\" y=\"69\" text-anchor=\"end\" data-age-part=\"age\">138 μs</text><text x=\"150\" y=\"93\" text-anchor=\"middle\" data-age-part=\"timeline\">虚线为排队时间 · 已放大</text></svg></span></p>\n<p data-block-id=\"origin\"><strong>数据年龄要从锁存算起。</strong>读数记录的是采样时刻的位置。轴在通信时已开始往前转，不能等到收齐再开始计时。</p>\n<p data-block-id=\"reasoning\">先求角速度。每秒转 1200 ÷ 60 = 20 圈，每圈 360°，合计每秒 7200°。1 秒有 100 万微秒，所以每过 1 μs 就多转 0.0072°。</p>\n<p data-block-id=\"split\">这组模拟共用同一时钟，不做预测补偿，先忽略标定等其他误差。收齐时，轴已转过 120 × 0.0072° = 0.8640°。排队的 <span class=\"rc-quantity\" data-age-part=\"queue\">18 μs</span> 又增加 <span class=\"rc-quantity\" data-age-part=\"wait\">0.1296°</span>。</p>\n<p data-block-id=\"age-parts\"><strong>帧龄 <span class=\"rc-quantity\" data-age-part=\"age\">138 μs</span>，运动滞后 <span class=\"rc-quantity\" data-age-part=\"angle\">0.9936°</span>。</strong>把这段转角加回 30°，就得到取用时的轴角 <span class=\"rc-quantity\" data-age-part=\"position\">30.9936°</span>。若允许落后 1°，这一帧<strong><span class=\"rc-quantity\" data-age-part=\"result\">合格，还剩 0.0064°</span></strong>。</p>\n<p data-block-id=\"verify\">核对日志时，用同一个帧号串起锁存、收齐、取用三个时刻。若只能记录进入接收中断的时刻，前面还可能有中断等待。它不能直接代表通信结束，更不能替代锁存时刻。</p>\n<details data-block-id=\"scale-check\"><summary>换成 600 转/分，再算一次</summary><p>这组固定练习同时改变了转速和时间。轴匀速正转，锁存时仍为 30°。若 2 ms 后才取用，轴在哪里？</p><p>每秒转 600 ÷ 60 = 10 圈，即 3600°。2 ms 是 0.002 秒，轴再走 7.2°，到达 37.2°。</p><p>再把帧龄缩到 200 μs。通信 120 μs 走过 0.432°，等待 80 μs 走过 0.288°，合计 0.72°。改成反转会到 29.28°。若轴变速，实际位移要对速度积分，只知道最大速度时可用它乘帧龄估计上界。</p></details>"
    },
    {
      "id": "queue-boundary",
      "title": "从 1° 的允许误差算出还能排队多久",
      "terms": [
        "排队",
        "角度误差",
        "锁存"
      ],
      "html": "<p data-block-id=\"scenario\">转速仍为 1200 转/分，通信仍需 120 μs。实验中排队 <span class=\"rc-quantity\" data-age-part=\"queue\">18 μs</span>，帧龄 <span class=\"rc-quantity\" data-age-part=\"age\">138 μs</span>，运动滞后 <span class=\"rc-quantity\" data-age-part=\"angle\">0.9936°</span>。只看运动，结论是<span class=\"rc-quantity\" data-age-part=\"result\">合格，还剩 0.0064°</span>。如果调度按整微秒安排，最多能等多久？</p>\n<p data-block-id=\"reasoning\">每微秒走 0.0072°。用允许的 1° 除以 0.0072°/μs，总时间约为 138.889 μs。取 139 μs 就多走了一点，所以最后可用的整数时刻是 138 μs。</p>\n<p data-block-id=\"budget\">通信已经用掉 120 μs，留给排队的是 138 − 120 = <strong>18 μs</strong>。用下面两行固定边界值验证。</p>\n<table data-block-id=\"edge\"><thead><tr><th scope=\"col\">排队</th><th scope=\"col\">帧龄</th><th scope=\"col\">运动滞后</th></tr></thead><tbody><tr><td>18 μs</td><td>138 μs</td><td>0.9936°</td></tr><tr><td>19 μs</td><td>139 μs</td><td>1.0008°</td></tr></tbody></table>\n<p data-block-id=\"verify\">第一行只剩 0.0064°，不够再走 1 μs 的 0.0072°。第二行超出 0.0008°，但保留两位小数只显示 1.00°。先判断再舍入，才能发现这次超限。</p>\n<p data-block-id=\"residual\"><strong>轴停着也可能读偏。</strong>把轴固定在已知位置，校正后读数仍有的偏差叫标定残差。上面的仪表只算运动滞后。若两者可能同向，验收时还要加上整个工作范围内的残差绝对值上界。</p>\n<details data-block-id=\"uncertainty\"><summary>预留 0.1° 标定误差后，排队时间只剩 5 μs</summary><p>留给运动的角度只有 1° − 0.1° = 0.9°，时间是 0.9 ÷ 0.0072 = 125 μs。扣掉通信，只能再等 5 μs。</p><p>如果关中断还会额外拖延 8 μs，即使主动等待设成零也无法保证。先缩短不可打断的区间，再复测最坏时间。</p></details>",
      "lab": "angle"
    },
    {
      "id": "integer-budget",
      "title": "用 Python 对时限两侧各验一次",
      "terms": [
        "整数微度",
        "assert",
        "数据年龄"
      ],
      "html": "<p data-block-id=\"scenario\">先把标定残差设为零，沿用 1200 转/分和 1° 上限。用 Python 分别测试三种固定通信耗时。希望函数同时区分三种状态：能排队、收齐后只能立刻用、收齐时就已经太迟。</p>\n<p data-block-id=\"reasoning\">用整数微度做判断。1° 等于 1 000 000 微度，1 秒也等于 1 000 000 微秒，所以每微秒转过的微度数正好是转速乘 6。固定传输时间和调度间隔都用整数微秒。</p>\n<p data-block-id=\"why\"><code>//</code> 取整除的下界。两个 <code>assert</code> 分别查“这一拍还能用”和“下一微秒已经越界”。少查第二项，一个过分保守的结果也能通过。</p>\n<pre data-block-id=\"code\"><code>def queue_limit(rpm, fixed_us):\n    # 假定恒定正转速，误差上限固定为 1°\n    speed = rpm * 6\n    q = 1_000_000 // speed - fixed_us\n    if q &lt; 0:\n        return None\n    age = fixed_us + q  # 数据年龄，单位 μs\n    assert age * speed &lt;= 1_000_000\n    assert (age + 1) * speed &gt; 1_000_000\n    return q\n\nfor fixed in (120, 138, 139):\n    print(fixed, queue_limit(1200, fixed))</code></pre>\n<p data-block-id=\"verify\">在 Python 3 中直接运行，预期打印 <code>120 18</code>、<code>138 0</code>、<code>139 None</code>。0 是有效预算，表示必须马上用。<code>None</code> 表示通信本身已超时。调用方要用 <code>q is None</code> 判断，不能用 <code>if not q</code> 把两者混为一谈。</p>\n<details data-block-id=\"ticks\"><summary>按 4 μs 调度间隔选取最后一个可用时刻</summary><p>若收齐时恰好对齐调度刻度，允许的等待有 0、4、8、12、16 μs。下一档 20 μs 已经越界。若相位不固定，还要计入等到第一个刻度的时间。</p><p>这个算例只接受正整数转速。反向运动按速度大小算绝对误差。转速为零时，角度约束不再给出时限，应单独按通信超时处理，不能直接做除法。</p></details>"
    },
    {
      "id": "travel-interval",
      "title": "把旋转时限迁移到直线位移",
      "terms": [
        "采样周期",
        "数据年龄",
        "最坏情况"
      ],
      "html": "<p data-block-id=\"scenario\">直线读头以 10 m/s 匀速前进，每微秒移动 10 μm。若允许滞后 1 mm，就有 100 μs 的数据年龄预算。每 100 μs 更新一帧，能守住这条线吗？</p>\n<p data-block-id=\"reasoning\">先忽略解算时间。假设同一时基，传输固定 30 μs，不丢帧、不做预测。第 1 帧在 0 μs 采样、30 μs 到达。第 2 帧在 100 μs 采样，130 μs 才能到达。</p>\n<table data-block-id=\"at-use\"><thead><tr><th scope=\"col\">取用时刻</th><th scope=\"col\">可用采样</th><th scope=\"col\">滞后</th></tr></thead><tbody><tr><td>30 μs</td><td>0 μs</td><td>0.30 mm</td></tr><tr><td>129 μs</td><td>0 μs</td><td>1.29 mm</td></tr><tr><td>130 μs</td><td>100 μs</td><td>0.30 mm</td></tr></tbody></table>\n<p data-block-id=\"hold\">最后一行假定同一时刻先收齐再取用。若收到即用，年龄是 30 μs。若控制器单独定时取最新值，第二帧还在路上时只能读旧缓存，年龄就能逼近 130 μs。</p>\n<p data-block-id=\"verify\">对这种异步取数，先从 100 μs 扣除传输的 30 μs，采样周期最多 70 μs。若选中样本后还要等 5 μs 才参与控制，周期再减到 65 μs。这里忽略其他测量误差和抖动。</p>\n<details data-block-id=\"missed\"><summary>80 μs 帧周期下漏收一帧的位置滞后</summary><p>设解算 20 μs、传输 30 μs。收到即用只滞后 0.50 mm。异步取用时再留一帧，最坏上界变成 1.30 mm。</p><p>若允许连续漏一帧，最坏年龄是 50 + 2 × 80 = 210 μs，上界变成 2.10 mm。此时需要约定多旧就停用，不能只报平均刷新率。</p></details>\n<p data-block-id=\"handoff\">直线实验默认还会计入 20 μs 解算。重置到 100 μs 一帧、传输 30 μs。收齐就用滞后 0.50 mm，异步取最新帧的上界变成 1.50 mm。要压回 1 mm，周期最多为 50 μs。记录采样与到达两列，下一课用它们分开排查。</p>"
    }
  ],
  "course-1-2": [
    {
      "id": "clock-difference",
      "title": "用 np.diff 找到晚采的那一次",
      "terms": [
        "采样周期",
        "时间戳",
        "相邻差分",
        "np.diff"
      ],
      "html": "<p data-block-id=\"scenario\">Python 数值计算库 NumPy 的 <code>np.diff(t)</code> 用后一个数减前一个数。把五次采样时刻交给它，就能直接看到四个间隔。先猜猜第 3 次采样晚 50 μs 会改变几段间隔，再点“晚 50 μs”验证。</p>\n<p data-block-id=\"reasoning\">第 3 次采样从 500 μs 挪到 550 μs，前后两个时间戳仍为 250 和 750 μs。它既是上一段的终点，也是下一段的起点。</p>\n<p data-block-id=\"two-deltas\">前一段变成 550 − 250 = <strong>300 μs</strong>。后一段变成 750 − 550 = <strong>200 μs</strong>。把两个间隔平均，恰好又是 250 μs。只看平均值，会把一次晚采藏起来。</p>\n<p data-block-id=\"python\">在装有 NumPy 的 Python 3 中运行。<code>np.array</code> 把时间戳放进一个数组，<code>int64</code> 保留负差，<code>tolist()</code> 便于打印，<code>mean()</code> 计算算术平均值。</p>\n<pre data-block-id=\"code\"><code>import numpy as np\n\nt = np.array([0, 250, 550, 750, 1000],\n             dtype=np.int64)  # 有符号整数，单位 μs\ndt = np.diff(t)\nprint(dt.tolist(), dt.mean())</code></pre>\n<p data-block-id=\"verify\">预期打印 <code>[250, 300, 200, 250] 250.0</code>。把第 3 点改回 500，四段都是 250。若让后两点也顺延到 800 和 1050，就只剩一段 300，后续的采样时刻却一直晚 50 μs。</p>\n<p data-block-id=\"two-clocks\"><strong>如果出问题的是接收时间呢？</strong>再做一组对照。每行第一列记录采样，第二列记录同一帧的收齐时刻。这里两列共用时钟，行与行已按帧号配对。</p>\n<pre data-block-id=\"axis-code\"><code>import numpy as np\n\nt = np.array([[0, 30], [250, 280],\n              [500, 580], [750, 780],\n              [1000, 1030]], dtype=np.int64)\nprint(np.diff(t, axis=0).T.tolist())\nprint(np.diff(t, axis=1).ravel().tolist())</code></pre>\n<p data-block-id=\"axis-result\"><code>axis=0</code> 沿着相邻两行做差，<code>.T</code> 只把结果转成两行方便看。采样间隔全为 250，收齐间隔却是 250、300、200、250 μs。</p>\n<p data-block-id=\"latency\"><code>axis=1</code> 在同一行用收齐减采样，<code>ravel()</code> 把单列结果排成一行。你会看到链路耗时 30、30、80、30、30 μs。应查第 3 帧经过的传输和等待，暂时没有理由改采样定时器。</p>\n<details data-block-id=\"twins\"><summary>相同的收齐时间也可能来自采样推迟</summary><p>只把第 3 行改为 [550, 580]，再运行。收齐间隔完全没变，但链路耗时全是 30 μs，采样列出现一长一短。只保存收齐时间，就无法分开这两种原因。</p><p>二维数组省略 axis 时，np.diff 默认沿最后一维求差。在这张表上得到的是同帧耗时，不能当作相邻采样间隔。</p></details>",
      "lab": "diff"
    },
    {
      "id": "index-gap",
      "title": "把异常间隔标在后一条记录上",
      "terms": [
        "np.flatnonzero",
        "np.diff",
        "布尔数组"
      ],
      "html": "<p data-block-id=\"scenario\">现在把日志扩展到九行，采样时刻从 0 到 2000 μs，间隔 250 μs。故意只删掉归档中的 500 μs 那一行。怎样让程序直接指出缺口两边的记录？</p>\n<p data-block-id=\"reasoning\"><code>np.arange</code> 不包含终点，所以把停止值写为 2001。<code>sent != 500</code> 为每行产生一个真或假，方括号只保留为真的行。<code>np.flatnonzero</code> 返回满足条件的下标，第一项从 0 算起。</p>\n<pre data-block-id=\"code\"><code>import numpy as np\n\nsent = np.arange(0, 2001, 250)\nt = sent[sent != 500]  # 只改归档副本\ndt = np.diff(t)\nfor i in np.flatnonzero(dt != 250):\n    print(i, t[i], t[i+1], dt[i])</code></pre>\n<p data-block-id=\"verify\">输出 <code>1 250 750 500</code>。差值数组的第 1 号元素来自原数组的第 1、2 号元素。报告里把长间隔标在 750 μs 那一行，因为读到这一行才有证据。把删除目标换成 1000，缺口两端就变为 750 和 1250 μs。</p>\n<p data-block-id=\"tolerance\">若允许偏差 ±10 μs，把筛选条件换成 <code>np.abs(dt - 250) &gt; 10</code>。240 和 260 合格，239 和 261 才报警。时间戳来自无符号计数器时，先转为足够宽的有符号整数再作差。</p>\n<details data-block-id=\"duplicate-test\"><summary>用零间隔和帧号区分漏帧与时间戳重复</summary><p>五次计划时刻为 0、250、500、750、1000 μs。删第三行后有三段，间隔为 250、500、250 μs。若第三行仍在，却重复写成 250，会得到 250、0、500、250 μs。两份数据都有长间隔，先看行数和零间隔，再核对帧号。</p></details>\n<details data-block-id=\"rollover\"><summary>从 65530 到 4，先排除复位和迟到帧再修正回绕</summary><p>用有符号数相减得到 −65526。若已知这是 16 位计时器，帧序连续、没有复位，且相邻间隔小于一个计数周期，才能加上 65536，恢复为 10 个计数。</p><p>反例是 500 后面来了一个迟到的 250。负差为 −250，盲目加 65536 会造出 65286 的虚假长间隔。保留原始顺序，先判断帧号和复位状态。</p></details>"
    },
    {
      "id": "plot-gap",
      "title": "把位置跨零和时间缺口画在两条轴上",
      "terms": [
        "Matplotlib",
        "np.diff",
        "计数回绕",
        "plt.subplots"
      ],
      "html": "<p data-block-id=\"scenario\">每圈 8192 格的编码器缓慢正转，数到 8191 再前进一格就回到 0。若同一份日志还有一条缺行，怎样判断是哪一次位置跳变值得追查？</p>\n<figure data-block-id=\"aligned\"><svg role=\"img\" aria-label=\"共享横轴。位置图在 2000 微秒从 8191 回零，间隔图只在 750 微秒出现 500 微秒的峰值。上下两处异常并不同步。\" viewBox=\"0 0 300 186\" width=\"300\" height=\"186\" fill=\"currentColor\" style=\"display:block;width:100%;height:auto;font:13px system-ui,sans-serif\"><text x=\"0\" y=\"17\" text-anchor=\"start\" fill=\"currentColor\">计数</text><text x=\"0\" y=\"37\" text-anchor=\"start\" fill=\"currentColor\">8190</text><text x=\"22\" y=\"69\" text-anchor=\"middle\" fill=\"currentColor\">0</text><text x=\"0\" y=\"94\" text-anchor=\"start\" fill=\"currentColor\">间隔</text><text x=\"13\" y=\"109\" text-anchor=\"middle\" fill=\"currentColor\">500</text><text x=\"13\" y=\"139\" text-anchor=\"middle\" fill=\"currentColor\">250</text><g opacity=\".32\" stroke-dasharray=\"3 3\"><line x1=\"131.25\" y1=\"22\" x2=\"131.25\" y2=\"143\" stroke=\"currentColor\" stroke-width=\"1\"/><line x1=\"285\" y1=\"22\" x2=\"285\" y2=\"143\" stroke=\"currentColor\" stroke-width=\"1\"/><line x1=\"39\" y1=\"134\" x2=\"285\" y2=\"134\" stroke=\"currentColor\" stroke-width=\"1\"/></g><polyline points=\"39,29 69.75,29 131.25,29 162,20 192.75,20 223.5,20 254.25,20 285,65\" stroke=\"var(--accent,#246bd9)\" stroke-width=\"2.2\" fill=\"none\"/><circle cx=\"39\" cy=\"29\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"69.75\" cy=\"29\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"131.25\" cy=\"29\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"162\" cy=\"20\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"192.75\" cy=\"20\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"223.5\" cy=\"20\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"254.25\" cy=\"20\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"285\" cy=\"65\" r=\"5\" fill=\"var(--orange,#bf590e)\"/><polyline points=\"69.75,134 131.25,100 162,134 192.75,134 223.5,134 254.25,134 285,134\" stroke=\"var(--accent,#246bd9)\" stroke-width=\"2.2\" fill=\"none\"/><circle cx=\"69.75\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"131.25\" cy=\"100\" r=\"5\" fill=\"var(--orange,#bf590e)\"/><circle cx=\"162\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"192.75\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"223.5\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"254.25\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><circle cx=\"285\" cy=\"134\" r=\"3\" fill=\"var(--accent,#246bd9)\"/><text x=\"39\" y=\"156\" text-anchor=\"middle\" fill=\"currentColor\">0</text><text x=\"131.25\" y=\"156\" text-anchor=\"middle\" fill=\"currentColor\">750</text><text x=\"291\" y=\"156\" text-anchor=\"end\" fill=\"currentColor\">2000</text><text x=\"150\" y=\"180\" text-anchor=\"middle\" fill=\"currentColor\">采样时刻 / μs</text></svg><figcaption>上图纵轴分段放大了 8190 与 8191 的差别，用来辨认计数回绕。下图的间隔单位是 μs。</figcaption></figure>\n<p data-block-id=\"reasoning\">用 Matplotlib 绘图库的 <code>plt.subplots</code> 建两张共享横轴的图。上图画计数，下图画相邻时刻的差。用 <code>t[1:]</code> 作下图横轴，确保每段都对准后一条记录。代码在当前目录写入 timing.png，请用空目录运行。</p>\n<pre data-block-id=\"code\"><code>import numpy as np\nimport matplotlib.pyplot as plt\n\nt = np.arange(0, 2001, 250)\np = (8190 + t // 1000) % 8192\nkeep = t != 500\nt, p = t[keep], p[keep]\n\nfig, (pos, gap) = plt.subplots(2, sharex=True)\npos.plot(t, p, \"o-\")\npos.set_ylabel(\"count\")\ngap.plot(t[1:], np.diff(t), \"o-\")\ngap.axhline(250, ls=\"--\", color=\"gray\")\ngap.set(xlabel=\"sample (us)\", ylabel=\"gap (us)\")\nfig.tight_layout()\nfig.savefig(\"timing.png\", dpi=150)\nplt.close(fig)</code></pre>\n<p data-block-id=\"verify\">750 μs 是长间隔的终点，2000 μs 才是计数回绕点。把筛选条件改成 <code>keep = t &gt;= 0</code> 再画，缺口峰值消失，回绕仍在。实际输出使用连续纵轴，8190 和 8191 几乎重叠。</p>\n<details data-block-id=\"speed\"><summary>从 8191 格到 0 格的跨零测速</summary><p>从 8191 到 0 直接相减是 −8191 格。若已知相邻运动小于半圈，按最短有向位移修正，应为 +1 格。间隔是 250 μs，于是该段平均速度为 4000 格/秒。</p><p>若丢帧后间隔过长，轴有可能转过半圈，最短位移就不能唯一确定真实方向。先检查时间轴，才知道哪些段能用这个算法。</p></details>"
    },
    {
      "id": "manifest",
      "title": "用独立发送清单发现末尾缺行",
      "terms": [
        "发送清单",
        "np.setdiff1d",
        "采样率"
      ],
      "html": "<p data-block-id=\"scenario\">采集器已独立记下 0 至 2000 μs 的九条发送记录。归档结果只有前八条，却查不出一个长间隔。为什么？</p>\n<p data-block-id=\"reasoning\">最后一行缺失时，没有后一条记录与它组成间隔。<code>np.setdiff1d(sent, saved)</code> 从发送清单中找出归档里没有的值。本例的时间戳唯一，两份清单来自同一个时基。</p>\n<pre data-block-id=\"code\"><code>import numpy as np\n\nsent = np.arange(0, 2001, 250)\nsaved = sent[:-1]\nprint(np.diff(saved).tolist())\nprint(np.setdiff1d(sent, saved).tolist())</code></pre>\n<p data-block-id=\"verify\">第一行是七个 250，第二行是 <code>[2000]</code>。这说明最后一个时间戳没有出现在归档中。只有计划表、没有独立发送记录时，还不能区分“没有采到”和“采到但未保存”。</p>\n<p data-block-id=\"multiplicity\">再试一组同样长的数组。<code>np.unique</code> 配合 <code>return_counts=True</code> 会同时给出各个不同值和出现次数。先用它查重复行，再看原顺序中的负差或零差。</p>\n<pre data-block-id=\"duplicates\"><code>import numpy as np\n\na = np.array([0, 250, 250, 500])\nb = np.array([0, 250, 500, 500])\nprint(np.setdiff1d(a, b).tolist())\nfor t in (a, b):\n    key, n = np.unique(t, return_counts=True)\n    print(key[n &gt; 1].tolist(), np.diff(t).tolist())</code></pre>\n<p data-block-id=\"multiplicity-result\">集合差为空。第一份重复了 250，间隔是 250、0、250。第二份重复了 500，间隔是 250、250、0。若相同时间戳可能由计时分辨率不足造成，仍须核对帧号。</p>\n<p data-block-id=\"handoff\">250 μs 一次对应每秒 4000 个样本。第 3 周做频谱分析时，先选连续且等间隔的一段。把缺行两侧直接拼接，会把两段之间相隔的真实时间压短。</p>"
    }
  ],
  "course-1-3": [
    {
      "id": "position-fields",
      "title": "把 20 位位置通道拆成三个受检字段",
      "terms": [
        "BiSS-C",
        "位置通道",
        "高位在先"
      ],
      "html": "<p data-block-id=\"scenario\">模拟一次 BiSS-C 编码器读数。主站已对齐位置通道，得到 20 位数据。先遮住后六位。若位置落在量程内，是否可以立即交给控制器？</p>\n<table data-block-id=\"fields\"><thead><tr><th scope=\"col\">位号</th><th scope=\"col\">内容</th><th scope=\"col\">读法</th></tr></thead><tbody><tr><td>1～12</td><td>010011010101</td><td>位置</td></tr><tr><td>13～14</td><td>11</td><td>状态</td></tr><tr><td>15～20</td><td>110000</td><td>校验</td></tr></tbody></table>\n<p data-block-id=\"reasoning\">本例规定高位先传。每四位分一组，位置是 0100、1101、0101，即十六进制 4D5。换算成十进制是 4 × 256 + 13 × 16 + 5 = 1237。</p>\n<p data-block-id=\"status\">第 13 位为错误标志 nE，第 14 位为警告标志 nW。二者低有效，11 表示没有报告这两种异常。若 nE 为 0，本例拒绝更新位置。nW 单独报出，实际控制策略要结合设备说明。</p>\n<p data-block-id=\"verify\">从左数第 10 位，右边还剩两个位置位，所以权重为 4。把这一位从 1 翻成 0，读数变为 1233。它仍在 0 到 4095 内。量程检查不能发现这次错误。</p>\n<details data-block-id=\"angular-effect\"><summary>12 位单圈编码器中四格对应的角度误差</summary><p>假设 12 位恰好覆盖一整圈，共 4096 格。四格就是 4 × 360 ÷ 4096 = 0.3515625°。即使你把通信等待压到零，错误值仍然存在。下一节先查位流完整性，再判断设备状态。实际帧宽和状态位定义请核对器件配置。</p></details>"
    },
    {
      "id": "frame-check",
      "title": "复算六位校验，区分传输翻位与设备报错",
      "terms": [
        "循环冗余校验",
        "CRC",
        "反馈位"
      ],
      "html": "<p data-block-id=\"scenario\">造帧端发出位置 1237、状态 11、校验 110000。接收端若解出 1233，要回答两个不同的问题。位流在传输中有没有出错？传感器自己是否报告故障？</p>\n<p data-block-id=\"data\">先查位流。位置按高位在前写成 12 位二进制 010011010101，再拼上状态 11，合计 14 位参与六位循环冗余校验（CRC）。收到的六位留在旁边，最后才和复算值比较。</p>\n<p data-block-id=\"walk\">本教学模型的寄存器从零开始。每步把最高位与输入位异或，得到反馈位。寄存器左移一位并截到指定宽度。反馈为 1 时再异或 3。全部处理完才逐位取反。</p>\n<details data-block-id=\"register\"><summary>单步跟踪开头的 010</summary><p>第一个输入 0，寄存器仍是 000000。第二个输入 1，反馈为 1，左移后异或 000011，得到 000011。第三个输入 0，反馈为 0，只左移得到 000110。</p><p>若程序从第二步就不同，先核对移位方向与最高位。中间都相同但最终六位完全相反，再查有没有在输出时取反。</p></details>\n<p data-block-id=\"format\">Python 的 <code>012b</code> 把位置写成 12 位二进制，不足时在左侧补零。末行另算寄存器应答中 8 位数据的四位校验。每调用一次函数，寄存器都从零开始。</p>\n<pre data-block-id=\"code\"><code>def check(bits, width):\n    # 仅用于本例六位、四位两种约定\n    mask = (1 &lt;&lt; width) - 1\n    reg = 0\n    for bit in bits:\n        fb = (reg &gt;&gt; (width - 1)) ^ int(bit)\n        reg = (reg &lt;&lt; 1) &amp; mask\n        if fb:\n            reg ^= 3\n    return reg ^ mask\n\nfor p in (1237, 1233):\n    print(p, format(check(f\"{p:012b}11\", 6), \"06b\"))\nprint(format(check(\"00000010\", 4), \"04b\"))</code></pre>\n<p data-block-id=\"verify\">正常位置复算得到 110000。位置翻位成 1233 后复算得到 000000，与收到的 110000 不同，应拒收。最后一行控制数据的输出为 1001。</p>\n<p data-block-id=\"device-error\">再把第一处拼接的状态 <code>11</code> 改成 <code>01</code>，保持位置 1237。若设备发出的校验也是复算得到的 110110，数据通过校验，nE 却明确报错。此时应保留旧位置并报告设备异常。</p>"
    },
    {
      "id": "read-tail",
      "title": "为什么收齐八位数据还要等五个周期",
      "terms": [
        "应答尾段",
        "寄存器",
        "读事务"
      ],
      "html": "<p data-block-id=\"scenario\">主站发出读寄存器的请求，每个位置周期只带回一位控制响应。旧寄存器缓存为 1。现在应答已收到 <strong>101 00000010</strong>。值 2 已经看得见，什么时候能提交？</p>\n<p data-block-id=\"reasoning\">这次只看已经对齐的应答尾段。前 3 位是头，之后 8 位是数据。到第 11 位时还缺对数据复算的四位校验，以及一个停止位。</p>\n<table data-block-id=\"reply-parts\"><thead><tr><th scope=\"col\">累计位数</th><th scope=\"col\">本段</th><th scope=\"col\">下一步</th></tr></thead><tbody><tr><td>3</td><td>101</td><td>开始收数</td></tr><tr><td>11</td><td>00000010</td><td>暂存 2</td></tr><tr><td>15</td><td>1001</td><td>比较校验</td></tr><tr><td>16</td><td>0</td><td>核对并提交</td></tr></tbody></table>\n<p data-block-id=\"verify\">确认头、校验和停止位都符合约定，并且应答属于当前请求，才把缓存从 1 改成 2。每周期 250 μs，从第 11 位到第 16 位还需 5 × 250 = 1250 μs。完整读事务还要加上发命令和等待应答的时间。</p>\n<details data-block-id=\"reply-error\"><summary>数据翻位与停止位错误的不同检查位置</summary><p>在教学位流中，把应答数据从 2 翻成 6，四位校验复算变为 0101，和原来的 1001 不同。保留缓存 1，查数据与校验。</p><p>另做纸面反例。只把停止位从 0 改成 1，数据校验仍能通过，但尾段格式错了，同样不能提交。记录错误阶段，下一次才知道要查哪几位。</p></details>"
    },
    {
      "id": "commit-pair",
      "title": "用两份缓存隔开位置与读回结果",
      "terms": [
        "缓存",
        "事务",
        "校验"
      ],
      "html": "<p data-block-id=\"scenario\">旧位置为 1236，旧寄存器为 1。新位置 1237 已经通过校验且状态正常，读应答只收到 11 位。如果共用一个成功标志，提前置位会误交寄存器，等到第 16 位又会耽误实时位置。</p>\n<p data-block-id=\"reasoning\">让两个通道分别决定何时提交。下表每行从相同旧值开始，只看完整性与设备状态，暂不考查年龄。</p>\n<table data-block-id=\"values\"><thead><tr><th>位置</th><th>读事务</th><th>保留位置 / 寄存器</th></tr></thead><tbody><tr><td>通过</td><td>11 位</td><td>1237 / 1</td></tr><tr><td>翻位</td><td>16 位通过</td><td>1236 / 2</td></tr><tr><td>通过</td><td>16 位通过</td><td>1237 / 2</td></tr></tbody></table>\n<p data-block-id=\"verify\">把第三行改成应答校验失败，位置仍可更新，寄存器应保留 1，且本次请求应报告失败。<strong>保留旧值和本次成功是两回事。</strong></p>\n<details data-block-id=\"late-reply\"><summary>请求超时后丢弃旧应答并重新对齐</summary><p>在本机为每次请求保留目标寄存器、起始周期和接收阶段。超时时丢弃未完成的拼接状态。只有在协议规定的起点重新对齐后，才接收下一次应答。</p><p>本地给请求编号无法凭空给线上应答加编号。若无法判定归属，须等待明确的同步条件。真实链路若失步导致两通道都不可辨认，应先冻结两份提交。</p></details>"
    }
  ],
  "course-1-4": [
    {
      "id": "receive-limit",
      "title": "判断第 102 帧是否允许写入缓存",
      "terms": [
        "缓存",
        "到达时刻",
        "年龄上限"
      ],
      "html": "<p data-block-id=\"scenario\">第 102 帧在 12000 μs 采样，12500 μs 收齐。两端同钟，校验通过且序号更新。测试规则允许年龄等于 500 μs，能否写入缓存？</p>\n<p data-block-id=\"reasoning\">收齐减采样，结果正好是 500 μs。只改收齐时刻，检查边界两侧。</p>\n<table data-block-id=\"limits\"><thead><tr><th scope=\"col\">收齐时刻</th><th scope=\"col\">年龄</th><th scope=\"col\">决定</th></tr></thead><tbody><tr><td>12499</td><td>499 μs</td><td>接收</td></tr><tr><td>12500</td><td>500 μs</td><td>接收</td></tr><tr><td>12501</td><td>501 μs</td><td>保留旧值</td></tr></tbody></table>\n<p data-block-id=\"verify\">如果程序拒收中间一行，检查拒收条件是否把大于误写成了大于等于。再喂一行 11999 μs，年龄为 −1 μs，必须复核时基。只写“年龄小于等于 500”会让这个输入意外通过。</p>\n<details data-block-id=\"stamp-choice\"><summary>帧收齐与进入中断之间的 4 μs 延迟</summary><p>如果验收的是链路，到达列应取完整帧到达的硬件时刻。假设真正在 12499 μs 收齐，12503 μs 软件才读到，链路花了 499 μs，软件看到时已过去 503 μs。</p><p>如果只有中断打点，就把它标为软件观察时刻。仅凭这个时刻无法证明超时发生在传输阶段。</p></details>"
    },
    {
      "id": "commit-order",
      "title": "迟到帧和坏帧为何都不能刷新时间戳",
      "terms": [
        "乱序",
        "时间戳",
        "序号"
      ],
      "html": "<p data-block-id=\"scenario\">接收器已接纳第 100 帧，采样时刻为 10000 μs。第 99 帧在 11000 μs 才到，校验通过。随后第 101 帧在 11200 μs 到达，校验失败。现在缓存里的时间戳应该是多少？</p>\n<p data-block-id=\"reasoning\">假定序号不回绕。先查内容，再查序号是否严格变大，最后查年龄。第 99 帧编号更小，拒绝。第 101 帧的内容已不可信，真实接收端连其中的序号也不能依赖。这里的编号来自造帧记录。</p>\n<p data-block-id=\"verify\">两次拒收后，缓存仍是第 100 帧，采样时刻仍为 10000 μs。到 11200 μs 已经过去 1200 μs，超过 500 μs 上限。若只保留之前的位置，却把时间戳刷新为最近收包时间，年龄会被错误地算成零。</p>\n<details data-block-id=\"pair-snapshot\"><summary>分次写入可能给旧角度配上新时间戳</summary><p>若接收中断先写入新时间，控制任务在写入新角度前读取，就可能给旧角度配上新时间。把帧号、位置、采样时刻作为一份快照发布。</p><p>在模拟器里故意把读操作塞在两次写之间。验收要求每次只看到完整的旧快照或新快照，禁止读到拼接状态。控制任务自己的取用时间另记。</p></details>"
    },
    {
      "id": "read-deadline",
      "title": "接收时还合格，等 2 μs 再用会怎样",
      "terms": [
        "使用年龄",
        "数据年龄",
        "缓存"
      ],
      "html": "<p data-block-id=\"scenario\">同一帧在 12000 μs 采样，12499 μs 收齐。接收与使用都限 500 μs。控制任务若晚 2 μs 才读缓存，还能沿用接收时给出的“合格”吗？</p>\n<p data-block-id=\"deadline\">把截止时刻写出来。12000 + 500 = 12500 μs，收齐时只剩 1 μs 余量。将接收状态冻结，再改变控制任务的取用时刻。</p>\n<pre data-block-id=\"code\"><code>sample = 12000\narrive = 12499\nlimit = 500\nfor wait in (0, 1, 2):\n    now = arrive + wait\n    age = now - sample  # 数据年龄，单位 μs\n    print(wait, age, 0 &lt;= age &lt;= limit)</code></pre>\n<p data-block-id=\"verify\">等待 0、1、2 μs 时，年龄依次为 499、500、501 μs。只有最后一次不可用。把到达时间推迟 1 μs 再算，只剩零等待可用。</p>\n<p data-block-id=\"silence\"><strong>再试一次完全没有新帧。</strong>让程序在 12510 μs 再读一次。此时缓存仍存在，但年龄已是 510 μs。只有在接收中断里判断时效的程序，很可能一直把它标成有效。</p>\n<p data-block-id=\"value\">控制接口应独立返回有效状态及原因。无数据时不能用 0° 代替失效，轴本来就可能位于零点。</p>"
    },
    {
      "id": "tightest-limit",
      "title": "把控制精度换成第二条使用时限",
      "terms": [
        "角速度",
        "年龄上限",
        "滞后角"
      ],
      "html": "<p data-block-id=\"scenario\">一帧从采样到收齐花了 499 μs。接口允许最多 500 μs，轴以 1200 转/分匀速正转。控制要求从 5° 收紧到 1°，需要修改收包驱动吗？</p>\n<p data-block-id=\"reasoning\">每微秒转 0.0072°，假设无补偿且不计其他误差。先把两个条件换成相同单位，再选更紧的条件。</p>\n<table data-block-id=\"deadlines\"><thead><tr><th scope=\"col\">角度上限</th><th scope=\"col\">可用整微秒</th><th scope=\"col\">与 500 取小</th></tr></thead><tbody><tr><td>5°</td><td>694</td><td>500</td></tr><tr><td>1°</td><td>138</td><td>138</td></tr></tbody></table>\n<p data-block-id=\"verify\">这帧收齐时已滞后 499 × 0.0072 = 3.5928°。它仍能写入通信缓存，可以用于 5° 的任务，却不能用于 1° 的任务。报告分开列出接收和控制两项，别用一个布尔值向所有任务发布。</p>\n<p data-block-id=\"handoff\">这四个判断都默认采样与收齐能在同一时间轴上对齐。若下次日志里收齐时间反而早于采样时间，先别急着改为无符号减法。</p>"
    }
  ],
  "course-1-5": [
    {
      "id": "clock-difference-sign",
      "title": "把发送端的采样时刻换到接收端",
      "terms": [
        "时钟偏移",
        "时间戳",
        "时基"
      ],
      "html": "<p data-block-id=\"scenario\">关节板记录采样时间 10800 μs，控制器记录收齐时间 10200 μs。直接相减得到 −600 μs。有人建议把差取绝对值，这样做会得到真正的链路耗时吗？</p>\n<p data-block-id=\"reasoning\">把同一事件在两只钟上的读数写成一行。假设两钟走速相同，关节板始终比控制器快 800 μs。定义偏移为关节板读数减控制器读数。</p>\n<table data-block-id=\"same-event\"><thead><tr><th scope=\"col\">事件</th><th scope=\"col\">关节板 / μs</th><th scope=\"col\">控制器 / μs</th></tr></thead><tbody><tr><td>采样</td><td>10800</td><td>10000</td></tr><tr><td>收齐</td><td>11000</td><td>10200</td></tr></tbody></table>\n<p data-block-id=\"convert\">只在同一列里做减法。将采样时刻换到控制器一侧，10800 − 800 = 10000 μs。收齐减采样，10200 − 10000 = 200 μs。</p>\n<p data-block-id=\"verify\">反向验一次。将收齐时刻加 800 μs，得到关节板上的 11000 μs。减去 10800 μs，结果仍为 200 μs。取绝对值会误报 600 μs。两条换算路径不一致时，优先查偏移的正负定义。</p>\n<details data-block-id=\"no-absolute\"><summary>用相邻帧的耗时差消去固定时钟偏移</summary><p>若两钟走速一致且偏移不随时间变化，连续两帧的“收齐减采样”分别为 −600 和 −550 μs，第二帧相对第一帧多花了 50 μs。做两次差分抵消了常量偏移。</p><p>这足以发现耗时突变，却无法给出任一帧的绝对年龄。若偏移也在漂移，相对差值同样含有时钟误差。</p></details>"
    },
    {
      "id": "offset-band",
      "title": "用偏移范围判定能否保证 220 μs",
      "terms": [
        "偏移",
        "误差范围",
        "时限"
      ],
      "html": "<p data-block-id=\"scenario\">关节板在本地 10800 μs 采样，控制器在本地 10200 μs 收齐。偏移估计为 800 μs，最大误差 ±30 μs。要求传输时间不超过 220 μs，按中心值 200 μs 放行可靠吗？</p>\n<p data-block-id=\"reasoning\">直接差为 −600 μs。偏移可以低到 770，也可以高到 830 μs。分别相加得到可能耗时 170 至 230 μs。</p>\n<figure data-block-id=\"offset-interval\"><svg role=\"img\" aria-label=\"从 170 到 230 微秒的不确定区间跨过 220 微秒截止线，中心值是 200 微秒。\" viewBox=\"0 0 300 103\" width=\"300\" height=\"103\" fill=\"currentColor\" style=\"display:block;width:100%;height:auto;font:13px system-ui,sans-serif\"><line x1=\"18\" y1=\"51\" x2=\"282\" y2=\"51\" stroke=\"currentColor\" stroke-width=\"1\"/><line x1=\"51\" y1=\"51\" x2=\"216\" y2=\"51\" stroke=\"var(--accent,#246bd9)\" stroke-width=\"6\"/><line x1=\"216\" y1=\"51\" x2=\"249\" y2=\"51\" stroke=\"var(--orange,#bf590e)\" stroke-width=\"6\"/><line x1=\"216\" y1=\"24\" x2=\"216\" y2=\"65\" stroke=\"var(--orange,#bf590e)\" stroke-width=\"2\"/><circle cx=\"150\" cy=\"51\" r=\"4\" fill=\"currentColor\"/><text x=\"51\" y=\"83\" text-anchor=\"middle\" fill=\"currentColor\">170</text><text x=\"150\" y=\"83\" text-anchor=\"middle\" fill=\"currentColor\">200</text><text x=\"249\" y=\"83\" text-anchor=\"middle\" fill=\"currentColor\">230</text><text x=\"216\" y=\"16\" text-anchor=\"middle\" fill=\"var(--orange,#bf590e)\">上限 220 μs</text></svg><figcaption>同一份日志允许两种结论。真实耗时可能及时，也可能超时。</figcaption></figure>\n<p data-block-id=\"verify\">把校时误差缩到 ±20 μs，上界刚好是 220 μs。只有在允许等于上限时才可以保证及时。若控制任务还要排队 5 μs，整个链路的上界便变成 225 μs。</p>\n<p data-block-id=\"policy\">可以按保守策略拒绝采用这帧，同时在日志中保留“证据不足”。这样后续分析才不会把时钟不确定性统计成链路真实超时。</p>"
    },
    {
      "id": "three-verdicts",
      "title": "让脚本保留证据不足这一种结果",
      "terms": [
        "偏移",
        "上界",
        "下界"
      ],
      "html": "<p data-block-id=\"scenario\">继续用 10800、10200 μs 这对时间戳，时限仍为 220 μs。写一个能区分“确定及时”“确定超时”“证据不足”的检查函数。</p>\n<p data-block-id=\"ranges\">设 <code>offset</code> 为发送端减接收端的偏移，<code>error</code> 为非负的最大偏移误差。若整个区间都在界内，最慢的可能值也合格。若整个区间都在界外，最快的可能值也超时。剩下的情况需要更多证据。</p>\n<pre data-block-id=\"code\"><code>def verdict(offset, error):\n    if offset is None:\n        return \"偏移未知\"\n    center = 10200 - 10800 + offset\n    lo, hi = center - error, center + error\n    if lo &lt; 0:\n        return \"复核时基\"\n    if hi &lt;= 220:\n        return \"确定及时\"\n    if lo &gt; 220:\n        return \"确定超时\"\n    return \"证据不足\"\n\nfor pair in [(800, 20), (800, 30),\n             (850, 10), (None, 0)]:\n    print(verdict(*pair))</code></pre>\n<p data-block-id=\"verify\">预期依次为确定及时、证据不足、确定超时、偏移未知。第三组中心为 250 μs，下界 240 μs 也超过上限。若改成 <code>(830, 10)</code>，范围为 220 至 240 μs，最短仍可能刚好合格，所以结论变成证据不足。</p>\n<details data-block-id=\"invalid-input\"><summary>“偏移未知”和“复核时基”的适用条件</summary><p>它们说明输入尚不满足判定前提。未知偏移不能填零。若估出的区间含负值，本例保守地要求复核时间戳单位、校时方向和打点位置。</p><p>这套分类保留的是证据。控制器是否暂时拒用，还要由具体系统规定。调用方不能只判断返回字符串是否非空。</p></details>"
    },
    {
      "id": "clock-drift",
      "title": "给校时结果设置有效期",
      "terms": [
        "频率偏差",
        "偏移",
        "ppm"
      ],
      "html": "<p data-block-id=\"scenario\">两块板刚完成校时，初始偏移误差最多 10 μs。之后相对频率偏差的绝对值最多为百万分之二十（20 ppm），即每过 1 秒最坏再累积 20 μs 误差。多久以后原来的校时结果就不够用了？</p>\n<p data-block-id=\"reasoning\">假设标称耗时为 200 μs，限时为 220 μs。总共可容纳 20 μs 不确定性，初始校时用去 10 μs。把剩余的 10 μs 除以每秒增长的 20 μs，得到 0.5 秒。</p>\n<p data-block-id=\"verify\">在校时后 0.4 秒和 0.6 秒分别取一帧。耗时上界应为 218 和 222 μs。后一帧无法保证及时，结论取决于距离最近一次校时过了多久。</p>\n<details data-block-id=\"two-oscillators\"><summary>两只钟各偏 ±20 ppm 时的最坏相对漂移</summary><p>题设给的是相对偏差。若规格只保证各自对同一参考的偏差最多 20 ppm，一只快一只慢，每秒最多可相差 40 μs。按这个最坏差值，10 μs 预算只能支撑 0.25 秒。</p><p>实际还要扣掉时间戳量化、打点位置和链路不对称的影响。记录最近校时时刻及偏移误差上界，才能在回放里复核。</p></details>"
    }
  ],
  "course-1-6": [
    {
      "id": "replay-input",
      "title": "按到达次序写下五帧的独立预期",
      "terms": [
        "回放",
        "循环冗余校验",
        "乱序"
      ],
      "html": "<p data-block-id=\"scenario\">周末把前五课串起来。合成编码器以 600 转/分匀速正转，收发同钟、收齐即用、序号不回绕。接收上限为 1000 μs。先按下表到达顺序手推，再写脚本。坏帧编号来自测试端，两个时间列均以 μs 计。</p>\n<table data-block-id=\"values\"><thead><tr><th>序号</th><th>采样</th><th>到达</th><th>预期</th></tr></thead><tbody><tr><td>100</td><td>10000</td><td>10200</td><td>接收</td></tr><tr><td>99</td><td>9000</td><td>11000</td><td>乱序</td></tr><tr><td>101</td><td>11000</td><td>11200</td><td>校验失败</td></tr><tr><td>102</td><td>12000</td><td>14000</td><td>超时</td></tr><tr><td>103</td><td>14000</td><td>14200</td><td>接收</td></tr></tbody></table>\n<p data-block-id=\"verify\">第 99 帧也迟了 2000 μs，但先查校验，再查顺序，最后才查年龄，所以报告应先给出乱序。第 101 帧校验失败，不再信任它的内容。缓存依次应为 100、100、100、100、103。</p>\n<p data-block-id=\"ordering\">把表按序号重排会把第 99 帧挪到第 100 帧之前，接收器失去“已经见过更新数据”这一证据。归档可以另建按帧号查询的索引，回放要按原到达顺序。</p>\n<details data-block-id=\"independent\"><summary>用实测日志替换合成记录的准备步骤</summary><p>先用校验结果和独立发送清单确认身份。时钟不同就保留原时间戳、最近校时及误差范围，另算换算后的时间。无法确认偏移的记录单独标记，不填成零延迟。</p><p>五条教学记录刻意固定了到达顺序和校验结果。下面的回放验证缓存更新规则，不能代替真实位流校验和跨时钟测量。</p></details>"
    },
    {
      "id": "replay-script",
      "title": "用纯 Python 生成可比较的逐帧报告",
      "terms": [
        "缓存",
        "回放",
        "assert"
      ],
      "html": "<p data-block-id=\"scenario\">在空目录把以下代码保存为 replay.py，执行 <code>python replay.py</code>。只需 Python 3。每行输入依次是造帧序号、采样时刻、耗时和测试端给出的校验结果。</p>\n<p data-block-id=\"mental-model\">想象有两张纸。第一张记录每次收包时发生了什么。第二张只写最后一次通过检查的序号和采样时刻。每次收包都重新算第二张纸上的数据有多旧，但只有接收成功才能换掉那张纸。</p>\n<pre data-block-id=\"code\"><code>def replay(delay=2000):\n    frames = [(100, 10000, 200, True),\n              (99, 9000, 2000, True),\n              (101, 11000, 200, False),\n              (102, 12000, delay, True),\n              (103, 14000, 200, True)]\n    last = None\n    rows = []\n    for seq, t, dt, ok in frames:\n        now = t + dt\n        if not ok:\n            why = \"坏帧\"\n        elif last and seq &lt;= last[0]:\n            why = \"乱序\"\n        elif not 0 &lt;= dt &lt;= 1000:\n            why = \"超时\"\n        else:\n            why = \"接收\"\n            last = seq, t\n        age = now - last[1] if last else None\n        kept = last[0] if last else None\n        rows.append((seq, why, kept, age))\n    return rows\n\nreport = replay()\nassert report == replay()\nassert [r[1] for r in report] == [\n    \"接收\", \"乱序\", \"坏帧\", \"超时\", \"接收\"]\nfor row in report:\n    print(*row)\nprint(\"边界\", *replay(1000)[3])</code></pre>\n<p data-block-id=\"verify\"><code>last</code> 保存最后接纳的帧，<code>now</code> 是这次观察时刻。输出依次为造帧序号、判定、缓存序号、缓存年龄。第 4 行应是 <code>102 超时 100 4000</code>，最后一行应是 <code>边界 102 接收 102 1000</code>。</p>\n<p data-block-id=\"invariant\">两次运行一致，只能证明结果可重复。原脚本还核对了判定顺序。再把下面两行接在文件末尾，专门捕捉“拒收时偷偷刷新了缓存时间”的错误。</p>\n<pre data-block-id=\"oracle\"><code>assert report[2][2:] == (100, 1200)\nassert report[4][2:] == (103, 200)</code></pre>\n<details data-block-id=\"inject\"><summary>故意让坏帧刷新时间戳，验证断言的检错能力</summary><p>在测试副本里，故意在计算 age 之前插入一行 <code>if not ok and last: last = (last[0], now)</code>，与 age 那行对齐。坏帧把缓存年龄改成 0，原因序列和重复运行检查却仍能通过。第一条新断言应失败。还原后再跑。</p><p>本例把第 102 帧耗时限制在 0 至 2000 μs，保证回放顺序不变。改成更大范围时要重新安排到达事件。</p></details>"
    },
    {
      "id": "cached-age",
      "title": "分清候选帧耗时和上一次好帧的年龄",
      "terms": [
        "数据年龄",
        "缓存",
        "有效位置"
      ],
      "html": "<p data-block-id=\"scenario\">在 14000 μs 到达的第 102 帧采样于 12000 μs，候选耗时为 2000 μs。它未被接纳。为什么程序打印的年龄却是 4000 μs？</p>\n<p data-block-id=\"reasoning\">接收失败以后，控制器还能看到的最后一帧仍是第 100 帧。它采样于 10000 μs，年龄是 14000 − 10000 = 4000 μs。两个差值的终点相同，起点不同。</p>\n<p data-block-id=\"motion\">设轴在 0 μs 位于零位，600 转/分时每微秒转过 0.0036°。第 100 帧记录的是 36°，当前已到 50.4°，相差 14.4°。诊断可以显示最后读数，控制列应明确标为无有效位置。</p>\n<p data-block-id=\"verify\">第 103 帧在 14000 μs 采样、14200 μs 收齐，检查通过后年龄降回 200 μs，滞后回到 0.72°。若仍报 4000 μs，查缓存是否真的完成替换。若仍拒用，查无效状态是否允许新证据解除。</p>"
    },
    {
      "id": "control-gate",
      "title": "让 1 ms 接收边界暴露控制精度问题",
      "terms": [
        "接收时限",
        "角度预算",
        "回归测试"
      ],
      "html": "<p data-block-id=\"scenario\">按 600 转/分匀速正转，接收上限为 1000 μs，控制允许滞后 1°。将第 102 帧耗时从 2000 改成 1000 μs，接收会通过。控制也该用吗？</p>\n<p data-block-id=\"reasoning\">1000 μs 期间轴已经转了 3.6°。用第 1 课的整数微度法，1 000 000 ÷ 3600 只容许 277 个完整微秒。下面在 Python 中验两条边界，假定序号和校验都通过。</p>\n<pre data-block-id=\"code\"><code>for age in (-1, 277, 278, 1000, 1001):\n    accepted = 0 &lt;= age &lt;= 1000\n    usable = accepted and age * 3600 &lt;= 1_000_000\n    print(age, accepted, usable)</code></pre>\n<p data-block-id=\"verify\">只有 277 μs 同时通过，滞后为 0.9972°。278 μs 时为 1.0008°，和 1000 μs 一样只能接收。1001 μs 超时，−1 μs 要复核时基，两者都不能用。</p>\n<p data-block-id=\"system\"><strong>最后把两条规则叠到同一份回放上。</strong>上面判断的是候选帧。实际控制要检查已保留的快照，拒收一个包不必然导致停用。把下面一段接在 replay.py 末尾，最后一列输出控制能否取用。</p>\n<pre data-block-id=\"report-check\"><code>def control(rows, wait=0):\n    flags = []\n    for seq, why, kept, age in rows:\n        use_age = None if age is None else age + wait\n        ok = (use_age is not None\n              and 0 &lt;= use_age &lt;= 1000\n              and use_age * 3600 &lt;= 1_000_000)\n        flags.append(ok)\n        print(seq, why, kept, use_age, ok)\n    return flags\n\nexpected = [True, False, False, False, True]\nnow = control(report)\nlater = control(report, 78)\nassert now == expected\nassert later == [False] * 5</code></pre>\n<p data-block-id=\"handoff\">默认只有第 100 和 103 帧到达时可用。每次再等 78 μs，原来年龄 200 μs 的两帧都变成 278 μs，五行全部不可用。这里假设等待时仍使用同一快照。第 2 周保留这份输入与预期，把固定的 78 拆成任务实际排队和计算的耗时。</p>"
    }
  ]
});

/* 随堂推理与迁移练习。按课号和小节定位，保留原阅读锚点。 */
window.RiverCheckpoints = Object.assign(window.RiverCheckpoints || {}, {
  "course-1-1": {
    "after": "queue-boundary",
    "ask": "直线轴匀速 10 m/s，每 100 μs 锁存一次位置，传输固定 25 μs。控制器每次在锁存后 20 μs 取最新已到帧。稳定运行后，不做预测会落后多少？",
    "choices": [
      [
        "0.20 mm",
        "20 μs 从本轮锁存起算。先检查这一帧此时是否已经到达。"
      ],
      [
        "1.20 mm",
        "本轮还在传输，只能读上轮。把取数点和上轮锁存点放在同一条时间轴上。"
      ],
      [
        "1.25 mm",
        "这是再等 5 μs、下一帧即将到达前的极限值。题目给了明确的取数时刻。"
      ]
    ],
    "answer": 1,
    "steps": [
      "把本轮锁存记为 0。上轮在 −100 μs 锁存，−75 μs 到达。本轮到 25 μs 才收到。",
      "取数时刻是 20 μs，实际帧龄为 20 − (−100) = 120 μs。每微秒走 10 μm，落后 1200 μm。"
    ],
    "transfer": [
      "取数相位推迟到 30 μs，反而会更准吗？",
      "此时本轮帧已到，帧龄降到 30 μs，落后 0.30 mm。若传输偶尔拉长到 35 μs，又会读到上轮，落后达 1.30 mm。先量最迟到达时刻，再定取数相位。"
    ]
  },
  "course-1-2": {
    "after": "index-gap",
    "ask": "四帧的采样时刻依次为 0、200、400、600 μs，接收时刻为 40、240、510、640 μs。两端共用一只钟，帧号连续。哪项能解释接收间隔先长后短？",
    "choices": [
      [
        "第三帧的传送耗时多了 70 μs",
        "第三帧推迟到达会同时拉长前一段、压短后一段。两次偏差可以由同一帧造成。"
      ],
      [
        "第三次采样触发晚了 70 μs",
        "对采样列单独做相邻差分，观察从 200 到 400 μs 的间隔。"
      ],
      [
        "第四帧只花 130 μs 传送",
        "130 μs 是两次接收之间的距离。传送耗时要沿同一行比较采样和接收时刻。"
      ]
    ],
    "answer": 0,
    "steps": [
      "分别对两列做 np.diff，采样间隔全是 200 μs，接收间隔为 200、270、130 μs。",
      "逐行用接收减采样，得到 40、40、110、40 μs。第三帧比前后两帧各多耗 70 μs。"
    ],
    "transfer": [
      "若只保留接收列，还能定位到传送环节吗？",
      "不能。若采样时刻改为 0、200、470、600 μs，固定传送 40 μs 就能生成完全相同的接收列。下次应保留两列时间和对应帧号。"
    ]
  },
  "course-1-3": {
    "after": "frame-check",
    "ask": "教学位置通道有 12 位位置、2 位状态和 6 位校验，校验覆盖前 14 位。测试人员要验证程序能否识别设备主动报错。正常帧应怎样修改，才能单独测到这条分支？",
    "choices": [
      [
        "只把错误标志从 1 改为 0",
        "原校验仍对应旧状态。接收器可能在检查状态之前就因位流不一致而退出。"
      ],
      [
        "只把警告标志从 1 改为 0，再重算校验",
        "先核对哪一位表示错误。即使两个标志都低有效，警告和错误的处置也可能不同。"
      ],
      [
        "把错误标志置 0，重新生成校验",
        "保持位置和警告不变，让校验仍通过，才能单独观察设备错误的处理结果。"
      ]
    ],
    "answer": 2,
    "steps": [
      "以状态 11 为基线，把 nE、nW 依次改成 01，位置的 12 位原样保留。",
      "用修改后的 14 位重新生成 6 位校验。回放时要求先记录校验通过，再记录设备报错。只看到拒收还不够。"
    ],
    "transfer": [
      "如果要专测线路翻位，应该把故障插在哪里？",
      "在正常帧完成校验编码之后翻转一位位置数据，保留线上校验。此时预期在校验处被拦下，不能把它统计为设备主动报错。"
    ]
  },
  "course-1-4": {
    "after": "commit-order",
    "ask": "用人造帧测接收规则。校验通过后，只接纳序号严格递增且帧龄不超 300 μs 的帧。当前已接纳 20 号。依次送入 22 号（350 μs）、21 号（250 μs），都通过校验。最终保留哪帧？",
    "choices": [
      [
        "20 号",
        "若先用见过的最大序号筛选，过期帧就会影响后续判定。检查规则到底拿哪个序号作基准。"
      ],
      [
        "21 号",
        "22 号未通过年龄检查，不能推进接纳序号。21 号到来前，比较基准仍是 20。"
      ],
      [
        "22 号",
        "编号更大只满足了一个条件。年龄限制在接纳时也必须成立。"
      ]
    ],
    "answer": 1,
    "steps": [
      "把接纳状态记为一对值，序号和采样时刻一起更新。22 号超限 50 μs，两者都保留。",
      "21 大于 20，且 250 ≤ 300，因而可以接纳。这个判定只按给出的规则执行。"
    ],
    "transfer": [
      "若帧号严格按采样先后分配，且共用准确时钟，上述时间记录可信吗？",
      "不可信。21 号采得更早却到得更晚，其帧龄应比 22 号更大。规则回放能执行，物理日志却矛盾，应查时钟、编号含义或配对错误。"
    ]
  },
  "course-1-5": {
    "after": "offset-band",
    "ask": "两只钟走速相同，发送钟比接收钟快 180～220 μs。两帧各自的“接收时刻减发送时刻”为 −120、−90 μs。偏移在两帧间固定。第二帧传送比第一帧慢多少？",
    "choices": [
      [
        "无法判断，两个耗时区间重叠",
        "重叠只说明绝对耗时不唯一。两帧使用同一个偏移，不能各自任取不同端点。"
      ],
      [
        "慢 70 μs",
        "你把第二帧的最大偏移和第一帧的最小偏移搭配了。两帧之间并没有重新校时。"
      ],
      [
        "慢 30 μs",
        "两个耗时都加同一个偏移，相减时它正好抵消。"
      ]
    ],
    "answer": 2,
    "steps": [
      "记固定偏移为 b。两帧的实际耗时分别为 b − 120 和 b − 90，单位均为 μs。",
      "取 b = 180，耗时为 60 和 90。取 b = 220，耗时为 100 和 130。两组差都为 30。"
    ],
    "transfer": [
      "若两帧之间重新校时，两次偏移可各自落在原区间，方向还能确定吗？",
      "不能。耗时差变成 30 加上两次偏移之差，范围为 −10～70 μs。要定位抖动，应记录校时事件，把同一偏移段的帧放在一起比较。"
    ]
  },
  "course-1-6": {
    "after": "replay-script",
    "ask": "回放器对比每帧的接收或拒收结论以及最后缓存。第 7 帧接收，第 8 帧校验失败，第 9 帧接收。怀疑程序拒收时偷偷刷新了时间戳。最少再观察什么能抓住这个错误？",
    "choices": [
      [
        "第 8 帧处理前后的缓存采样时刻",
        "在正常帧覆盖现场之前比较状态，可以直接检查拒收是否有副作用。"
      ],
      [
        "第 9 帧处理后的缓存采样时刻",
        "第 9 帧成功写入后，先前错误写入的时间戳很可能已被覆盖。"
      ],
      [
        "整段回放的拒收次数",
        "判定结果可能正确，但保存的时间戳已经改变。次数看不见这次写入。"
      ]
    ],
    "answer": 0,
    "steps": [
      "设置第 7 帧采于 700 μs，第 8 帧采于 800 μs。第 8 帧被拒后，预期缓存采样时刻仍是 700 μs。",
      "刻意让错误版本只改时间戳。若读到 800 μs 就应当场报告第 8 帧失败，后续恢复不得抹掉这次差异。"
    ],
    "transfer": [
      "接口不允许直接读取缓存，怎样从外部观察这个错误？",
      "在第 9 帧前插入一次 850 μs 的使用请求，年龄上限取 100 μs。正确缓存已有 150 μs，应拒用。误刷新后只有 50 μs，会被错误放行。"
    ]
  }
});
