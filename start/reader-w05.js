/* 第五周连续阅读。先以留出点检验换算，再迁移到正余弦校正与跨零验收。
 * 数值使用本周固定的合成样本，参数变化由同课的六步实验独立计算。 */
window.RiverChapters=Object.assign(window.RiverChapters||{}, {
 'course-5-1':[
 {id:'voltage-span',title:'用两次电压读数确定每码对应多少毫伏',terms:['增益','偏置'],html:`<p data-block-id="scenario">一台电压表在输入短接时仍报 10 码。若将码值直接乘系数，零点就会出错。先用一组无噪声的合成记录，假设转换器没有饱和，量程内的换算关系是一条直线。</p>
<p data-block-id="reasoning">参考电压由 0 mV 升到 50 mV，仪表由 10 码升到 110 码。两个读数相差 100 码，因此每码代表 0.5 mV，这个斜率称为增益。要让 10 码换算为 0 mV，还要加上 −5 mV 的偏置。于是原始码值为 x 时，预测电压为 0.5x − 5 mV。把图的两根轴对调，斜率就变成 100 ÷ 50 = 2 码/mV，描述的是输入电压怎样变成数字码。抄参数前先看箭头方向，否则两种不同单位的“增益”会混用。</p>
<p data-block-id="verify">不看中间点，先把两个端点代回公式。若 110 码算出 55 mV，检查是否只乘了增益，漏掉了零点修正。</p>`},
 {id:'rank-test',title:'用矩阵的秩识别重复的标定条件',terms:['矩阵','秩'],html:`<p data-block-id="scenario">要由电压表读数同时求出增益和偏置，重复采集两次 60 码、25 mV 够吗？假设两次输入完全一致。恒报 25 mV 和按 0.5x − 5 mV 换算都满足记录，但在 110 码处分别报 25 和 50 mV。</p>
<p data-block-id="reasoning">把每组码值 x 写成一行 [x, 1]，分别乘以增益和偏置再相加，得到参考电压。把多行叠起来就是设计矩阵。矩阵的秩表示有多少个相互独立的约束方向。两行 [60, 1] 相减后全为零，秩只有 1。把第二行换成 [110, 1]，相减留下 [50, 0]，可以单独求增益，秩升为 2。</p>
<p data-block-id="verify">再试把同一 60 码分别配给 0 和 50 mV。此时无法同时满足两个条件，应查量程、接线和记录配对，不能把两次参考电压取平均当作恢复了增益。</p>`},
 {id:'solve-and-hold',title:'让 Python 在参数不唯一时停止换算',terms:['NumPy','lstsq'],html:`<p data-block-id="scenario">给电压表生成换算参数时，数值库可能在信息不足时仍返回一组数。用 Python 的数组计算库 NumPy 调用 <code>lstsq</code>，同时取回最小二乘解和矩阵的秩。以下固定示例只输入 10、110 码两个端点，中间的 60 码不参与求解。<code>column_stack</code> 把码值和常数 1 并排列成两列，每一行对应一组参考电压。求解器寻找使电压误差平方和最小的增益与偏置。秩为 2 表示两列能提供两个独立约束。</p>
<pre data-block-id="code"><code>import numpy as np

def fit(x, mv):
    a = np.column_stack((x, np.ones(len(x))))
    p, _, rank, _ = np.linalg.lstsq(a, mv, rcond=None)
    if rank != 2:
        raise ValueError("需补测另一处码值")
    return p

k, b = fit([10, 110], [0, 50])
print(round(k, 4), round(b, 4))
print(round(k * 60 + b, 4))</code></pre>
<p data-block-id="verify">第一行结果为 0.5 和 −5.0，第二行应为 25.0 mV。将输入改成 <code>fit([60, 60], [25, 25])</code> 后，应抛出提示。两个点恰好求两个参数，<code>lstsq</code> 的第二项是空数组，不能据此判定误差为零。若 60 码实测参考为 26 mV，预测 25 mV 便已低报 1 mV。秩为 2 只代表参数可辨识，量程内误差还需要另外检验。</p>`},
 {id:'midpoint-check',title:'留一行检验直线能否推广',terms:['留出点','残差'],html:`<p data-block-id="scenario">电压表用 10 码、0 mV 和 110 码、50 mV 算出换算式 0.5x − 5 mV。现在拿出没有用于求参数的 60 码记录，这种独立检查样本称为留出点。若参考为 25 mV，预测恰好正确。若参考仪表实际记的是 26 mV，结论如何变化？</p>
<p data-block-id="reasoning">约定残差等于预测值减参考值。第二次仍预测 25 mV，残差变成 −1 mV，负号说明电压表少报。若要求绝对误差不超过 0.5 mV，中点已不合格，即使两个端点都没有误差。</p>
<p data-block-id="verify">把参考改为 24.5 mV，残差为 +0.5 mV，恰在允许范围内。想判断偏差来自弯曲还是偶然波动，可先复测中点，再另取 35 和 85 码作独立检查。</p>`}
 ],
 'course-5-2':[
 {id:'fit-score',title:'把建模数据和验收数据分开',terms:['最小二乘','插值'],html:`<p data-block-id="scenario">电压表在中段有轻微弯曲。固定合成例中，原始读数 x 从 0 到 100 码，每隔 10 码记录一次。参考电压以毫伏计，取 0.5x + 0.001x²。先把 10、30、50、70、90 码的结果封存，另六行用于两种换算。</p>
<p data-block-id="reasoning">最小二乘直线选取让六个点的误差平方和最小的斜率和截距。分段线性插值则用线段依次连接这六个点，端点上必然没有误差。若只比端点，就无法回答两点之间哪种方法更可靠。</p>
<p data-block-id="verify">预先定下判据，五个封存位置的最大绝对误差不超过 0.2 mV。可先算 50 码的参考值，应为 25 + 2.5 = 27.5 mV，别把 50 码放进拟合表。40 与 60 码的参考分别是 21.6 和 33.6 mV，连线中点为 27.6 mV，比封存值高 0.1 mV。若把 50 码也写回表再验，误差会人为降为零。</p>`},
 {id:'table-brackets',title:'用左右两个表项复算中点电压',terms:['线性插值','斜率'],html:`<p data-block-id="scenario">在一张合成电压表中，40 码对应 21.6 mV，60 码对应 33.6 mV。输入 50 码时，先算输入在这段中的比例 (50 − 40) ÷ (60 − 40) = 0.5。线性插值按这个比例分配电压增量，得到 21.6 + 0.5 × 12 = 27.6 mV。</p>
<p data-block-id="reasoning">若独立参考为 27.5 mV，插值高报 0.1 mV。另作整段对照，取 0、20、40、60、80、100 码六个点，按 0.5x + 0.001x² mV 生成参考值，其中 x 为码值。最小二乘拟合出的整段直线斜率为 0.6 mV/码，截距为 −4/3 mV，在 50 码处给出约 28.6667 mV，高报约 1.1667 mV。</p>
<p data-block-id="verify">换成 45 码，比例应为 0.25，插值为 24.6 mV。若仍得到 27.6 mV，说明程序把每个位置都当作正中点处理了。</p>`},
 {id:'fit-against-table',title:'用一份 Python 脚本比较两种最大误差',terms:['lstsq','interp'],html:`<p data-block-id="scenario">同一台模拟电压表有六个标定点，间隔 20 码。目标是检查五个区间中点。Python 数组库 NumPy 的 <code>lstsq</code> 给出直线参数，<code>interp</code> 在按码值递增的表格中定位相邻两项并插值。输入在表内，所有残差均按预测减参考计算，单位 mV。</p>
<pre data-block-id="code"><code>import numpy as np

def ref(x):
    return 0.5*x + 0.001*x*x

x = np.arange(0, 101, 20)
v = np.arange(10, 100, 20)
y = ref(x)
a = np.column_stack((x, np.ones(x.size)))
(k, b), _, rank, _ = np.linalg.lstsq(a, y, rcond=None)
assert rank == 2
for pred in (k*v+b, np.interp(v, x, y)):
    err = pred - ref(v)
    print(err.round(4))
    print(round(float(abs(err).max()), 4))</code></pre>
<p data-block-id="verify">直线最坏误差为 1.1667 mV，出现在 50 码。插值五点都高报 0.1 mV。若上限为 0.2 mV，只有插值通过这五点。保留原精度作判断，四位小数仅用于显示。另试 <code>np.interp(120, x, y)</code>，默认会返回最右端的 60 mV。120 码已在表外，结果看起来正常也不能当作有效测量。先在调用前检查输入范围。</p>`},
 {id:'single-knot',title:'定位一个错误表项影响的区间',terms:['标定点','验证点'],html:`<p data-block-id="scenario">模拟电压表每 20 码有一个标定点，每个区间中点都是独立验证点。在正常五个中点都高报 0.1 mV 的情况下，若把 40 码处的 21.6 mV 误记为 26.6 mV，哪些位置需要复查？</p>
<p data-block-id="reasoning">30 和 50 码恰好位于受影响的两条线段中间，各继承了 5 mV 的一半，误差都变成 +2.6 mV。10、70、90 码所用的两个端点都没有改，插值误差仍为 +0.1 mV。直线重新拟合后会影响全部验证位置，最坏误差为 2 mV。</p>
<p data-block-id="verify">单独复算时，导入 <code>import numpy as np</code>，令 <code>x = np.arange(0, 101, 20)</code>、<code>y = 0.5*x + 0.001*x*x</code>。用 <code>y[x == 40] += 5</code> 只改标定电压，再重新求参数。两种方法都超出 0.2 mV 上限，应先复查原始参考记录，不能用更换算法掩盖错录。</p>`}
 ],
 'course-5-3':[
 {id:'ellipse-origin',title:'从四个方位认出偏心和幅度差',terms:['偏置','半极差'],html:`<p data-block-id="scenario">转台上有两路编码器输出。把额定幅度记为 1，横路量余弦，纵路量正弦。固定合成例中，每隔 30° 同时读取两路，共 12 对数。若零点偏移，点云的中心会偏离原点。若两路幅度不等，点云会沿一条轴拉长。</p>
<table data-block-id="values"><thead><tr><th>参考角</th><th>横路</th><th>纵路</th></tr></thead><tbody><tr><td>0°</td><td>1.2</td><td>−0.05</td></tr><tr><td>90°</td><td>0.1</td><td>0.85</td></tr><tr><td>180°</td><td>−1</td><td>−0.05</td></tr><tr><td>270°</td><td>0.1</td><td>−0.95</td></tr></tbody></table>
<p data-block-id="verify">横路的偏置为 (1.2 − 1) ÷ 2 = 0.1，幅度取最大值与最小值之差的一半，称为半极差，等于 1.1。照此核对纵路，偏置为 −0.05，幅度为 0.9。若只转半圈，纵路的负峰可能没被采到，不能照搬这组估计。</p>`},
 {id:'undo-axes',title:'先平移再缩放，检查校正顺序',terms:['归一化','幅度'],html:`<p data-block-id="scenario">编码器两路读数分别为 x 和 y。一次合成标定已知横路偏移 0.1、幅度 1.1，纵路偏移 −0.05、幅度 0.9，量纲都按额定幅度折算。为恢复单位圆，归一化后的横坐标为 (x − 0.1) ÷ 1.1，纵坐标为 (y + 0.05) ÷ 0.9。</p>
<p data-block-id="reasoning">在 90° 代入 (0.1, 0.85)，应得到 (0, 1)。若先除横路幅度再减偏移，横坐标变成 0.1 ÷ 1.1 − 0.1 ≈ −0.0091。若纵坐标仍正确地校成 1，这一对坐标就会给出约 90.52°，多报 0.52°。用轴向点检验校正顺序，能在算角前先定位到横路的平移错误。</p>
<p data-block-id="verify">用 180° 的 (−1, −0.05) 回放，结果必须是 (−1, 0)。若某一路幅度接近零，应先排查断线、饱和或转角覆盖不足，不能把噪声放大后继续算角。</p>`},
 {id:'angle-quadrant',title:'用 atan2 检查左半圈的方向',terms:['atan2','弧度'],html:`<p data-block-id="scenario">合成编码器在 180° 报出横路 −1、纵路 −0.05。横路偏置为 0.1、幅度为 1.1，纵路偏置为 −0.05、幅度为 0.9，两路都按额定幅度折算。分别减偏置、除幅度，得到校正后的方向向量。若先用纵路除以横路，两个负号抵消，只凭比值会把左下方误判成右上方。Python 的 <code>atan2</code> 分开接收纵、横坐标，保留两者的符号。结果以弧度表示，用 <code>degrees</code> 换成度，再对 360 取余。</p>
<pre data-block-id="code"><code>from math import atan2, degrees

def angle(x, y):
    if x == 0 and y == 0:
        raise ValueError("零向量没有方向")
    return degrees(atan2(y, x)) % 360

x, y = -1.0, -0.05
print(round(angle(x, y), 4))
print(angle((x-0.1)/1.1, (y+0.05)/0.9))</code></pre>
<p data-block-id="verify">原始角应为 182.8624°，校正后为 180°。再输入 (0, 1)，应得到 90°。若得到 0°，检查函数参数顺序。</p>`},
 {id:'diagonal-holdout',title:'在 45° 揭露只去偏置的缺陷',terms:['偏置','留出角'],html:`<p data-block-id="scenario">一组正余弦编码器样本只消除了偏置，横、纵幅度仍为 1.1 和 0.9。恰在 0° 或 90° 时，总有一个分量为零。改变另一分量的长度不会改变方向，四个轴向测试可能都通过。</p>
<p data-block-id="reasoning">将转台移到没有参与标定的 45°，把这个位置作为留出角。按理想正余弦合成，两路去偏后分别为 1.1 ÷ √2 和 0.9 ÷ √2，算得 39.2894°，比参考少了 5.7106°。分别除以自己的幅度，两个分量才相等，方向恢复为 45°。</p>
<p data-block-id="verify">再在 135° 复算，只去偏置应得 140.7106°。误差符号反了，若程序只输出全圈平均误差，正负数可能互相抵消。只看这两个点，带符号平均误差接近 0°，最大绝对误差仍有 5.7106°。</p>`}
 ],
 'course-5-4':[
 {id:'phase-only',title:'固定校正参数，只改变纵路相位',terms:['正交','相位偏差'],html:`<p data-block-id="scenario">编码器在转台上按 0°、30° 一直到 330° 求过偏置和幅度。复测时锁定这四个参数，从 15° 开始每隔 30° 取一对数，共 12 对。这样能检查标定点之间的空隙。以下都用合成信号，忽略噪声和量化。</p>
<p data-block-id="reasoning">理想的正交信号相隔四分之一周期，去偏置并除以幅度后，应分别为参考角的余弦和正弦。给纵路额外加 3° 相位偏差，参考角为 15° 时，横路仍为 cos(15°)，纵路变成 sin(18°)。向量 (0.9659, 0.3090) 指向约 17.7404°。</p>
<p data-block-id="verify">先将相位偏差恢复为 0°，逐个复算 12 个位置，应只剩浮点舍入误差。若仍出现明显偏差，先核对角度单位和校正参数，再判断相位的影响。</p>`},
 {id:'constant-subtraction',title:'用两个角度否决固定补偿量',terms:['方向角','残差'],html:`<p data-block-id="scenario">模拟转台只让编码器纵路提前 3°，横路正常。仪表由两路坐标合成方向角，残差取显示角减参考角，并沿较短圆弧计。参考 15° 时高报 2.7404°，参考 75° 时仅高报 0.1791°。如果一律减掉 3°，第二处会怎样？</p>
<p data-block-id="reasoning">75° 处会变成少报 2.8209°。接近纵轴时，纵向读数的变化主要改变向量长度，对方向影响很小。靠近横轴时，同样大小的纵向变化会让向量明显转动。</p>
<p data-block-id="verify">在 45° 再检查一次，横坐标为 cos(45°)，纵坐标为 sin(48°)。合成角约 46.4235°，统一减 3° 后低报 1.5765°，说明同一个补偿量无法同时消除各处误差。</p>`},
 {id:'phase-sweep',title:'扫过十二个参考角，定位首次超限和最大偏差',terms:['arctan2','flatnonzero'],html:`<p data-block-id="scenario">模拟正余弦编码器在 15° 起每隔 30° 验证一次，要求各点角误差绝对值不超过 3°。以下 Python 用数组库 NumPy 的 <code>arctan2</code> 一次计算各个方向，用 <code>flatnonzero</code> 找到违反条件的行号。角度先转为弧度再进入三角函数。将预测与参考之差先加 180°，对 360° 取余再减 180°，会把残差折到 −180° 至不足 180°。例如参考 359°、预测 1°，残差应为 +2°。</p>
<pre data-block-id="code"><code>import numpy as np

a = np.arange(15, 360, 30)
x = np.cos(np.deg2rad(a))
for phase in (0, 3, 6):
    y = np.sin(np.deg2rad(a + phase))
    pred = np.rad2deg(np.arctan2(y, x))
    err = (pred - a + 180) % 360 - 180
    bad = np.flatnonzero(abs(err) &gt; 3)
    peak = abs(err).max()
    print(phase, round(float(peak), 4),
          a[bad[0]] if bad.size else "全部通过")</code></pre>
<p data-block-id="verify">纵路偏移 3° 时峰值 2.8526°，十二点都合格。改为 6° 后，15° 已超限，峰值 5.8007° 出现在 165° 和 345°。首次超限与最大误差回答的是两个不同问题。</p>`},
 {id:'phase-coupling',title:'判断什么时候能用横路消除纵路串入量',terms:['相位','采样时差'],html:`<p data-block-id="scenario">假定已在独立试验中量得编码器纵路固定提前 3°，两路已归一化。令参考角为 θ，横路 X = cos θ，纵路 Y = sin(θ + 3°)。展开后，Y = sin θ × cos 3° + X × sin 3°。其中 X × sin 3° 随横路变化，单独乘一个纵路增益消不掉。</p>
<p data-block-id="reasoning">可试着先算 (Y − X × sin 3°) ÷ cos 3°，再与横路一起求角。在参考角 0°，原来 Y ≈ 0.05234，修正后应回到 0。这个求逆方法要求相位稳定且分母远离零。</p>
<p data-block-id="verify">若偏移来自采样时差，例如每圈信号变化一个周期，纵路比横路晚采 100 μs，正转 600 转/分时相当于纵路多走 0.36°，1200 转/分时变为 0.72°。若每圈有多对信号周期，还要乘周期数。改用两种恒定转速复测同一组角，先验证固定相位假设，再考虑写入参数。</p>`}
 ],
 'course-5-5':[
 {id:'temperature-center',title:'用一支温度探头界定中点误差',terms:['标定','独立验证'],html:`<p data-block-id="scenario">模拟温度探头输出 0、50、100 码，恒温槽参考值分别为 0、24、50 ℃。只用首尾两点标定，直线斜率为 0.5 ℃/码，零点偏置为 0 ℃。将 50 码保留用于独立验证，模型预测为 25 ℃。</p>
<p data-block-id="reasoning">按预测减参考计算，误差为 +1 ℃。若要求绝对误差不超过 1 ℃，这一点恰好通过。若要求小于 1 ℃，同一结果便不通过。两个端点参与了参数计算，不能再计为两次独立通过。</p>
<p data-block-id="verify">把中点参考改成 26 ℃ 再判断，误差变为 −1 ℃。方向变了，绝对误差和是否满足原上限都没有变化。</p>`},
 {id:'extrapolation-gap',title:'用两条曲线说明量程外为什么没有误差保证',terms:['外推','斜率'],html:`<p data-block-id="scenario">温度探头只在 0 至 100 码之间有参考记录。对 120 码作预测属于外推，即把模型用到建模区间以外。假设两种模型在前 100 码都按 0.5 ℃/码换算，超过 100 码之后，甲维持原斜率，乙改为 0.3 ℃/码。</p>
<p data-block-id="reasoning">两条线在 100 码都给出 50 ℃。到 120 码，甲报 60 ℃，乙报 56 ℃。两种预测相差 4 ℃，但并无证据说明真实温度一定落在两者之间。</p>
<p data-block-id="verify">若独立参考后来给出 55 ℃，甲高报 5 ℃，乙高报 1 ℃。甲的误差甚至超过两条曲线的间距，因此不能把模型分歧写成误差上限。</p>`},
 {id:'probe-status',title:'让换算函数同时返回温度和证据范围',terms:['外推','参考值'],html:`<p data-block-id="scenario">温度探头的合成标定表用 0 码、0 ℃ 和 100 码、50 ℃ 建模，另留 50 码、24 ℃ 作独立中点。直线每增加 1 码升高 0.5 ℃，因此在 50 码处会预测 25 ℃。上位机若只拿到一个温度数值，可能误把外推当成已验证结果。以下 Python 示例分别返回预测、用途和可报告的独立误差，读数为整数码，温度单位为 ℃。</p>
<pre data-block-id="code"><code>def convert(x):
    value = 0.5*x
    if not 0 &lt;= x &lt;= 100:
        return value, "外推", None
    if x in (0, 100):
        return value, "建模端点", None
    if x == 50:
        return value, "独立验证", value - 24
    return value, "区间内未验", None

for code in (0, 50, 75, 100, 120):
    print(code, convert(code))</code></pre>
<p data-block-id="verify">只有 50 码这一行有独立参考值 24 ℃，误差为 +1 ℃。75 码应得 37.5 ℃、区间内未验。120 码应得 60 ℃、外推。没有独立误差时用 <code>None</code> 表示未知，不能填零。</p>`},
 {id:'choose-probe-points',title:'把新增的两个温度参考点用在最有价值的位置',terms:['插值','留出点'],html:`<p data-block-id="scenario">一支温度探头在 0 码和 100 码分别为 0 ℃、50 ℃，50 码处直线高报 1 ℃。若实际工作只落在 0 到 100 码之间，下一轮只有两次额外参考机会，可以把中点纳入建模，再用 25 和 75 码做新的留出点。</p>
<p data-block-id="reasoning">将 50 码、24 ℃ 加入分段线性插值，25 码预测 12 ℃，75 码预测 37 ℃。假设新参考分别为 12.2 ℃ 和 36.7 ℃，两点误差为 −0.2 ℃ 与 +0.3 ℃。此时中点已成为表项，误差为零不能再证明模型更好。</p>
<p data-block-id="verify">若工作范围要扩展到 120 码，应优先取得新范围内的独立参考。验证位置随实际用途调整，报告要注明还没测过哪一段。</p>`}
 ],
 'course-5-6':[
 {id:'wrap-residual',title:'先用跨零样本检查角误差的方向',terms:['最短角差','半圈'],html:`<p data-block-id="scenario">周末要验收编码器。假设转台给出的参考为 359°，仪表预测为 1°。按预测减参考直接算是 −358°，但从 359° 沿角度增加方向经过 0°，只需再走 2°。若把直接差用于峰值统计，报告会凭空多出接近一整圈的误差。</p>
<p data-block-id="reasoning">最短角差保留方向。可先把差值对 360 取余到 0° 至不足 360°，大于 180° 时再减 360°。恰好半圈时正反两条弧一样长，应另标方向待判。</p>
<p data-block-id="verify">单独复核三组输入。359° 到 1° 应为 +2°，1° 到 359° 应为 −2°，20° 到 200° 只能确定大小 180°。这些输入用来验证算法，不参加转台精度评分。移植时，整数表达式 <code>-358 % 360</code> 在 Python 得 2，在 C 中余数为 −358。C 端若余数小于 0，先补一圈，再检查是否大于 180°。</p>`},
 {id:'fit-and-hold',title:'冻结四个校正参数并导出逐行对照表',terms:['归一化','arctan2'],html:`<p data-block-id="scenario">合成编码器的两路信号按额定幅度归一化。用 0° 起每隔 30° 的十二个位置估算横纵偏置和幅度。固定这四个参数，再把独立检查位置移到 15°、45° 一直到 345°。以下 Python 脚本使用 NumPy，两次验证只改变纵路相位。<code>z</code> 有两行十二列，一行对应一个通道。<code>min(axis=1)</code> 沿各行找出两个最小值。<code>offset[:, None]</code> 把两项偏置排成一列，减法时就能给同一行的十二个读数减去同一个偏置。<code>arctan2</code> 由纵、横坐标求方向角。</p>
<pre data-block-id="code"><code>import numpy as np

def sample(a, phase):
    x = 1.1*np.cos(np.deg2rad(a)) + 0.1
    y = 0.9*np.sin(np.deg2rad(a + phase)) - 0.05
    return np.array([x, y])

def angle(x, y):
    return np.rad2deg(np.arctan2(y, x)) % 360

fit = np.arange(0, 360, 30)
z = sample(fit, 0)
lo, hi = z.min(axis=1), z.max(axis=1)
offset, scale = (lo+hi)/2, (hi-lo)/2
assert np.all(scale &gt; 0)
print(offset, scale)
a = fit + 15
for phase in (0, 3):
    raw = sample(a, phase)
    xy = (raw-offset[:, None])/scale[:, None]
    pred = angle(*xy)
    err = (pred-a+180) % 360 - 180
    assert not np.any(np.isclose(abs(err), 180))
    data = np.column_stack((a, angle(*raw), pred, err))
    np.savetxt(f"check-{phase}.csv", data,
               delimiter=",", fmt="%.8f",
               header="ref,raw,fixed,err", comments="")
    peak = abs(err).max()
    print(round(float(peak), 4),
          a[np.isclose(abs(err), peak)])</code></pre>
<p data-block-id="verify">运行前确认工作目录可写且不含同名文件。应生成两份表，四列依次为参考角、原始角、校正角、带符号误差，单位均为度。两路偏置应为 0.1、−0.05，幅度应为 1.1、0.9。正常组峰值约 0°，错相组为 2.8526°。</p>`},
 {id:'plot-residuals',title:'把拟合位置和验证残差画在同一张图上',terms:['Matplotlib','残差'],html:`<p data-block-id="scenario">验收正余弦编码器时，要分清哪些角度用于求参数，哪些角度用于独立计分。以下独立 Python 例只模拟去偏置、除幅度后的信号。横路取参考角余弦，纵路在复测时提前 3°。用绘图库 Matplotlib 的不同符号标出拟合点和两轮验证点。</p>
<pre data-block-id="code"><code>import numpy as np
import matplotlib.pyplot as plt

def residual(a, phase):
    x = np.cos(np.deg2rad(a))
    y = np.sin(np.deg2rad(a + phase))
    pred = np.rad2deg(np.arctan2(y, x))
    return (pred-a+180) % 360 - 180

fit = np.arange(0, 360, 30)
test = fit + 15
fig, ax = plt.subplots(figsize=(8, 4))
ax.plot(fit, residual(fit, 0), "x", label="fit")
ax.plot(test, residual(test, 0), "o", label="test")
ax.plot(test, residual(test, 3), "s-", label="test +3 deg")
ax.axhline(3, ls="--", color="gray")
ax.axhline(-3, ls="--", color="gray")
ax.set(xlabel="Reference (deg)", ylabel="Error (deg)")
ax.legend()
fig.tight_layout()
fig.savefig("residual.png", dpi=150)</code></pre>
<p data-block-id="verify">在空目录运行后检查 <code>residual.png</code>。叉号代表拟合点，圆点代表正常验证点，两者都应贴近零线。方块代表错相残差，165° 和 345° 并列最高。连线仅帮助辨认变化，不能替代未采位置的测量。</p>`},
 {id:'handoff-boundary',title:'保留失败样本，给下一轮移植设验收条件',terms:['峰值','误差上限'],html:`<p data-block-id="scenario">合成转台每隔 30° 验一次，首点 15°，要求各验证位置的角度误差绝对值不超过 3°。两路偏置固定为 0.1、−0.05，幅度固定为 1.1、0.9。纵路提前 3° 时，峰值 2.8526°，距离误差上限只剩约 0.1474°。结论只覆盖这十二个位置。</p>
<p data-block-id="reasoning">让纵路提前 6°，其余条件不动。第一处 15° 就高报 5.3553°，而峰值 5.8007° 出现在 165°、345°。把首个超限和并列最差位置都写进报告，便于定位从哪里开始复查。</p>
<p data-block-id="verify">将 15° 对应的两路原始值、校正参数、预期角 20.3553° 和“不通过”一起留给 C 移植测试。若 C 程序复现了这次超差，说明移植与模型一致，测量性能仍然不合格。把“程序与参考算法是否一致”和“角误差是否在 ±3° 内”分成两列，15° 这一行应为“是、否”。再拿跨零样本检查符号，避免把方向错误带到下一周测速。</p>`}
 ]
});

/* 随堂推理与迁移练习。按课号和小节定位，保留原阅读锚点。 */
window.RiverCheckpoints = Object.assign(window.RiverCheckpoints || {}, {
  "course-5-1": {
    "after": "rank-test",
    "ask": "同一台线性电压表，两点标定可选跨度 20 码或 200 码。码值没有误差，只有高端参考电压被误记高了 1 mV。哪份增益的绝对误差更小？",
    "choices": [
      [
        "跨度 20 码",
        "两点更近时，误记的 1 mV 要分摊到更少的码上。试算每码多了多少。"
      ],
      [
        "跨度 200 码",
        "同样的电压误差除以十倍的码值差，增益误差缩小到十分之一。"
      ],
      [
        "相同，两组都能唯一求解",
        "矩阵满秩说明解唯一。输入值改动一点，解会偏多少，还要看两点相距多远。"
      ]
    ],
    "answer": 1,
    "steps": [
      "增益等于两端电压差除以码值差。误记只让分子增大了 1 mV。",
      "两份增益分别偏高 1 ÷ 20 = 0.05 mV/码和 1 ÷ 200 = 0.005 mV/码。"
    ],
    "transfer": [
      "若两端参考电压都误记高了 1 mV，扩大跨度还有用吗？",
      "两端相减时误差抵消，增益不变。整条换算直线上移 1 mV，需要独立的参考来发现。"
    ]
  },
  "course-5-2": {
    "after": "table-brackets",
    "ask": "标定表中，100、140、220 码分别对应 10、14、22 mV。只把中间一项误改成 16 mV。按分段线性插值，160 码的预测会比原来高多少？",
    "choices": [
      [
        "0.5 mV",
        "160 码走过这段的四分之一。这是右端的权重，改动的却是左端。"
      ],
      [
        "1 mV",
        "只有正好在中点才各分一半。先算 140 到 220 码的中点在哪里。"
      ],
      [
        "1.5 mV",
        "左端的偏差是 2 mV，走过四分之一段后仍保留其中四分之三。"
      ]
    ],
    "answer": 2,
    "steps": [
      "160 码落在 140 到 220 码之间，段内比例为 20 ÷ 80 = 0.25。",
      "原表算得 14 + 0.25 × 8 = 16 mV。改表后得到 16 + 0.25 × 6 = 17.5 mV。"
    ],
    "transfer": [
      "改测 120 码。它与错误表项也相差 20 码，偏差会相同吗？",
      "左边区间只有 40 码，120 码正好居中。误差为 2 × 0.5 = 1 mV。要看段内比例，不能只看码值距离。"
    ]
  },
  "course-5-3": {
    "after": "undo-axes",
    "ask": "编码器横路输出余弦，纵路输出正弦。换电缆后，仅纵路极性反接，点云仍是单位圆。转台从 0° 正转到 30°，按一圈内的非负角度显示，会读到多少？",
    "choices": [
      [
        "330°",
        "横坐标仍为正，纵坐标变负，向量落在第四象限。"
      ],
      [
        "30°",
        "单位圆只说明长度正确。把 30° 时纵坐标的符号写出来，再判断方向。"
      ],
      [
        "210°",
        "转过半圈需要两个分量一起变号。这里只反接了一路。"
      ]
    ],
    "answer": 0,
    "steps": [
      "正常坐标约为 (0.866, 0.5)，反接后变成 (0.866, −0.5)。",
      "它与正横轴的有向夹角为 −30°，加一圈后显示 330°。两次向量长度均为 1。"
    ],
    "transfer": [
      "只允许在 0°、90°、180° 中选一个位置排查纵路反接，选哪里？",
      "选 90°。纵路本应为 +1，反接后为 −1。另两个位置纵路都是零，看不出极性。"
    ]
  },
  "course-5-4": {
    "after": "constant-subtraction",
    "ask": "转台在 0° 和 90° 两处的有符号角误差分别为 +2.4° 和 +0.2°。给所有读数减去同一个常数，能让这两处的绝对误差都不超过 1° 吗？",
    "choices": [
      [
        "能，减去 1.3°",
        "取中点确实能平衡两边。分别减完后，再把剩下的绝对值与 1° 比较。"
      ],
      [
        "能，减去 2.4°",
        "第一处会归零。再看第二处是否会从少量高报变成明显低报。"
      ],
      [
        "不能，最少也有一处偏差达到 1.1°",
        "固定补偿只能平移这两个误差，无法缩短两者之间的距离。"
      ]
    ],
    "answer": 2,
    "steps": [
      "允许范围从 −1° 到 +1°，总宽度是 2°。两处误差相隔 2.2°，无法同时放入。",
      "减去中点 (2.4 + 0.2) ÷ 2 = 1.3°，剩下 +1.1° 和 −1.1°。继续平移会让其中一处更差。"
    ],
    "transfer": [
      "若限值放宽到 1.2°，能据此宣布整圈合格吗？",
      "减去 1.3° 后这两处能过。其他角度的误差尚未测到，应冻结补偿量，再用未参与选择的角度验收。"
    ]
  },
  "course-5-5": {
    "after": "temperature-center",
    "ask": "同一稳定温度下，探头报 42.0 ℃，参考表报 41.3 ℃。只知道参考表示值与真值最多相差 0.4 ℃。要求探头绝对误差不超过 1 ℃，能作何判断？",
    "choices": [
      [
        "证据不足，可能通过也可能失败",
        "允许的真值范围内，既能找到通过的情况，也能找到超限的情况。"
      ],
      [
        "已通过，误差只有 0.7 ℃",
        "0.7 ℃ 是两表示值之差。若参考表本身报高了，探头与真值还会相差多少？"
      ],
      [
        "已失败，误差就是 1.1 ℃",
        "最坏情况可能出现，但没有证据说明参考表误差恰好取到了那个方向和大小。"
      ]
    ],
    "answer": 0,
    "steps": [
      "按参考表的误差界，真值可能在 40.9 到 41.7 ℃ 之间。",
      "探头误差可能从 42.0 − 41.7 = 0.3 ℃ 到 42.0 − 40.9 = 1.1 ℃，跨过了限值。"
    ],
    "transfer": [
      "若换一台同样读 41.3 ℃ 的参考表，其误差界为 0.2 ℃ 呢？",
      "最坏误差降至 0.7 + 0.2 = 0.9 ℃，这个点可以通过。结论仅覆盖本次测量条件。"
    ]
  },
  "course-5-6": {
    "after": "wrap-residual",
    "ask": "编码器有两笔留出记录。参考 358° 时显示 1°，参考 2° 时显示 359°。要求每笔最短角差的绝对值不超过 2°。验收脚本应报告什么？",
    "choices": [
      [
        "两笔都合格，平均误差为零",
        "逐笔限值要求先检查每个位置。想想正负两个大误差相加后还剩多少。"
      ],
      [
        "两笔都超限，平均有符号误差为零",
        "一笔沿正向偏 3°，另一笔沿反向偏 3°。求平均会让方向相反的偏差抵消。"
      ],
      [
        "两笔都超限，最大绝对误差为 357°",
        "直接相减跨过了零刻度。先沿经过 0° 的短弧数一遍。"
      ]
    ],
    "answer": 1,
    "steps": [
      "358° 到 1° 经过 0°，正向走 3°。2° 到 359° 则反向走 3°。",
      "两个绝对误差均为 3°。报告应保留两个并列最差位置和各自方向。"
    ],
    "transfer": [
      "若再加入 98 笔零误差，逐笔验收结论会改变吗？",
      "平均绝对误差降至 6 ÷ 100 = 0.06°，最大绝对误差仍为 3°。逐笔判据下，这两笔仍使整批不通过。"
    ]
  }
});
