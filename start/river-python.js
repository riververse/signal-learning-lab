/* 函数试算复用手册的合成数据、图和 Python 示例。只保存函数编号和示例下标，
 * 不保存复制内容，也不把查看、换档或复制记为执行过 Python。 */
(()=>{
  'use strict';
  const defaults={fn:'rfft',sample:0};
  // 每个迁移题都是独立合成记录，不从当前波形反推答案。练习可以反复尝试，结果仅留在当前组件。
  // how 解释数值方法与适用条件。probe 是可另存执行的对照程序，expected 由本地 Python 实际核对。
  const np='import numpy as np\n', scipy=np+'from scipy import signal\n', pd='import pandas as pd\n';
  const plot='import matplotlib\nmatplotlib.use("Agg")\nimport matplotlib.pyplot as plt\n';
  const library={
    NumPy:'数组计算 · 先辨认采样轴和单位',SciPy:'信号分析 · 从波形验证滤波与频谱',
    Matplotlib:'数据绘图 · 在波形图中保留异常点',pandas:'表格分析 · 从日志找到可疑帧',
    pySerial:'串口通信 · 识别不完整的记录','python-can':'CAN 通信 · 先按标识符筛帧',
    cantools:'报文解码 · 从原始字节恢复读数',pytest:'自动化测试 · 用边界样本验收',PySide6:'桌面界面 · 分开显示更新和采集通知'
  };
  const lessons={
    flatnonzero:{
      title:'从差分下标定位缺口后的第一行',
      detail:'空结果无法排除首尾截断',
      note:'空下标表示已有的相邻间隔都没有触发规则。开头或结尾若缺一行，数据中就没有跨缺口的两条记录可供比较。还需把起止帧号与采集计划核对。',
      how:'差分会少一项。dt[0] 代表第 1 行到第 2 行之间的时间。比较符先把每段变成真或假，flatnonzero 只返回真的位置。要追查缺口后的第一帧，用下标 k + 1 去查原表，导出时保留它前面那一帧。',
      prompt:'时刻为 0、250、500、1000 μs。筛选间隔 > 300 μs，缺口后的时刻在原数组的哪个下标？',
      choices:['下标 2','下标 3'],ok:1,
      hint:'下标 2 标的是差分段。把这段写为 t[3] − t[2]，你要报告右端还是左端？',
      proof:'筛出的段是 dt[2] = 500 μs。它横跨下标 2 和 3，右端 t[3] 才是 1000 μs。',
      probe:np+'t = np.array([0, 250, 500, 1000])\nk = np.flatnonzero(np.diff(t) > 300)\nprint(k.tolist(), t[k+1].tolist())',expected:'[2] [1000]'
    },
    unwrap:{
      title:'跨零读数对应的两种旋转方向',
      detail:'漏采一拍可能使方向反转',
      note:'假设转轴每拍正转 100°。漏掉一拍后，两次有效读数之间实际走了 200°，而反转 160° 也会落在同一刻度。按最短弧展开就会误判为反转。',
      how:'跨零时，5° − 350° = −345°。相加 360° 得到 +15°，两者指向同一刻度。展开选择较短的那条路。若相邻有效样本间的真实位移可能达到半圈，就要借助方向信息或更高采样率。',
      prompt:'每 10 ms 采一次，实际正转 3500 转/分。读数从 0° 到 210°，按 360° 周期展开后，这一步会得到多少？',
      choices:['−150°','+210°'],ok:0,
      hint:'方向已知的是你。函数只收到两个角度，并没有收到转向。试比较两条弧的长度。',
      proof:'每步 3500 × 6 × 0.01 = 210°，超过 180°。最短弧是 −150°。匀速且不丢样时，要让每步小于半圈，采样率要大于每秒转数的两倍，即 2 × 3500 ÷ 60 ≈ 116.67 Hz。',
      probe:np+'u = np.unwrap([0, 210], period=360)\nprint(np.diff(u).tolist())',expected:'[-150]'
    },
    mean:{
      title:'沿采样轴求各通道均值',
      detail:'各通道均值接近零时的标定局限',
      note:'两路信号的平均偏置都很小，幅度仍可能不同。用多个已知角度的参考值逐点比较，才能检验增益差异、相位偏差和局部非线性。',
      how:'先写下希望保留的维度。假设每行是一次采样，每列是一个通道。若要每路的零偏，就对各列向下求平均，消去第 0 轴。两行两列时两种选法碰巧都返回两个数，单看长度不够。',
      prompt:'三次采样依次为 [1, 10]、[2, 20]、[3, 30]。哪种写法能给出两路各自的平均电压？',
      choices:['axis=1','axis=0'],ok:1,
      hint:'axis=1 会沿每一行把两路加在一起。检查输出应该有三个时刻，还是两个通道。',
      proof:'A 路 (1 + 2 + 3) ÷ 3 = 2 V，B 路得到 20 V。特意让行数和列数不相等，就能用输出形状发现选错轴。',
      probe:np+'x = np.array([[1,10], [2,20], [3,30]])\nprint(x.mean(axis=0).tolist())',expected:'[2.0, 20.0]'
    },
    hanning:{
      title:'汉宁窗的权重与直流幅值校正',
      detail:'窗函数对频谱泄漏和分辨率的影响',
      use:'比较窗函数在首尾和中心的权重',
      how:'把一段数据首尾拼起来看。如果两端接不上，接缝会带来额外频率成分。汉宁窗让两端逐渐趋近零，但也会降低总权重。先拿恒定电压校准直流增益，别直接用加窗后的算术平均当原电压。',
      prompt:'5 个样本全是 2 V。乘 5 点汉宁窗后直接求平均，结果是多少？',
      choices:['0.8 V','2 V'],ok:0,
      hint:'五个权重不是五个 1。先分别乘以 0、0.5、1、0.5、0 再相加。',
      proof:'加权结果为 [0, 1, 2, 1, 0]，总和 4，除以点数得 0.8 V。对恒定输入，除以权重和 2 才恢复 2 V。这项验证只说明直流增益，不能保证任意正弦的峰值无偏。',
      probe:np+'w = np.hanning(5)\ny = 2*w\nprint(y.mean(), y.sum()/w.sum())',expected:'0.8 2.0'
    },
    rfft:{
      title:'8 点变换中 1 V 余弦对应的系数模为 4',
      detail:'从频率格换算到赫兹的必要条件',
      note:'频率格表示一段记录中包含的周期数。只有知道这段记录对应的时长，才能换算成每秒的周期数。先确认可靠的采样间隔，再给横轴标上 Hz。',
      how:'先选「1 周期」。从 0 开始数，第 1 格对应这 8 点里转一圈的余弦，柱高是复数系数的长度。8 个点的贡献累加，正负频率各分一半。图中只画出正频率这一半，所以柱高是 8 × 1 ÷ 2 = 4。\n换回峰值时乘 2 再除以点数。整周期、未加窗时，这条规则只用于直流和半采样率之间的频点。',
      prompt:'8 点记录只有一条 2 V 的恒定电平。第 0 格的模是 16，换回直流电压该怎么算？',
      choices:['2 × 16 ÷ 8','16 ÷ 8'],ok:1,
      hint:'补倍是为了找回负频率那一半。0 Hz 会有另一个独立的负频率格吗？',
      proof:'第 0 格就是所有样本相加。16 ÷ 8 = 2 V。再用峰值 2 V、恰好一周期的余弦复验，第 1 格的模只有 8，乘 2 再除以点数同样得到 2 V。',
      probe:np+'x = np.full(8, 2.0)\ny = 2*np.cos(2*np.pi*np.arange(8)/8)\na = abs(np.fft.rfft(x)[0])/8\nb = 2*abs(np.fft.rfft(y)[1])/8\nprint(round(a, 3), round(b, 3))',expected:'2.0 2.0'
    },
    rfftfreq:{
      title:'从秒、采样点和格号还原赫兹',
      detail:'补零缩小频率格距，分辨力仍受记录长度限制',
      how:'相邻样本的时间差是 d 秒。N 点变换按 N × d 秒重复一段记录。第 k 格表示这段里转了 k 圈，因此频率是 k ÷ (N × d)。最后一个样本的时刻是 (N − 1) × d，别把它当作重复周期。',
      prompt:'每隔 250 μs 采一个点，取 1000 点。第 20 格代表哪个频率？',
      choices:['80 Hz','20 Hz'],ok:0,
      hint:'格号只表示圈数。先把 250 μs 换成秒，再算 1000 个采样间隔共多少秒。',
      proof:'采样率 4000 Hz，频率间隔 4 Hz，所以第 20 格是 80 Hz。若只把变换长度补零到 2000，格子会变密，实际采集时长仍没增加。',
      probe:np+'f = np.fft.rfftfreq(1000, d=250e-6)\nprint(f[1], f[20])',expected:'4.0 80.0'
    },
    detrend:{
      title:'去直线会同时消去匀速运动的趋势',
      detail:'去均值后线性漂移仍然存在',
      legend:'基线的取法',
      how:'去均值只移动零点。去直线还会消去斜率，因为它先找出一条让残差平方和最小的直线。对于等间隔采样的匀速位置记录，斜率是每个采样间隔的位移，除以间隔时长就是速度。分段拟合还应能说明分段点的物理原因。',
      prompt:'位置每毫秒增加 2 mm，记录为 [10, 12, 14, 16]。对整段去直线后再差分，能恢复原速度吗？',
      choices:['可以，斜率仍在','不行，斜率也被减掉'],ok:1,
      hint:'尝试写出恰好经过四个点的直线。每个位置减去这条线之后还剩多少？',
      proof:'拟合线为 10 + 2n，各点残差接近 0。原差分是每毫秒 2 mm，处理后的差分近似 0。若要测速度，保留拟合斜率，残差单独用来分析振动。',
      probe:scipy+'x = [10., 12., 14., 16.]\ny = signal.detrend(x)\nprint(np.diff(x).tolist())\nprint(np.allclose(np.diff(y), 0))',expected:'[2.0, 2.0, 2.0]\nTrue'
    },
    welch:{
      title:'用同一频带的均方值比较振动强度',
      detail:'谱峰升高与频率间隔变窄的关系',
      how:'单个谱值给的是每赫兹平均分到的平方电压。每个频点的值乘上频率间隔，再把目标频带内的结果相加，就得到带内均方值的估计。本例用矩形窗且每段恰好包含整周期，能量落在一格。实际信号跨格时要覆盖整个峰，并保持频带边界一致。',
      prompt:'同样 32 Hz 采样、每段 16 点，把示例正弦峰值从 1 V 增到 2 V。全谱积分从 0.5 V² 变到多少？',
      choices:['2 V²','1 V²'],ok:0,
      hint:'电压乘 2，平方电压会乘多少？也可以直接把一周期 [0, 2, 0, −2] 逐项平方后求平均。',
      proof:'一周期的均方值为 (0 + 4 + 0 + 4) ÷ 4 = 2 V²。用时域均方值对照谱积分，可发现漏乘格宽或重复补倍。',
      probe:scipy+'x = np.tile([0., 2., 0., -2.], 8)\nf, p = signal.welch(x, fs=32,\n    nperseg=16, window="boxcar",\n    detrend=False, noverlap=0)\nprint(round(p.sum()*(f[1]-f[0]), 3))\nprint(np.mean(x**2))',expected:'2.0\n2.0'
    },
    butter:{
      title:'采样率变化会改变固定系数的截止频率',
      detail:'设计系数、计算频响与实际滤波',
      note:'butter 按指定的截止频率和阶数生成系数。把系数交给 freqz_sos 能查看各频率的复增益。要计算一段输入的输出波形，再把系数和样本交给 sosfilt。',
      how:'数字滤波器每处理一个点才推进一次。系数固定时，每个采样间隔的响应不变。若每秒采样点数翻倍，原来的截止频率也会翻倍。移植前要确认每路输入的实际采样率，特别是一次函数调用处理一整块数据时。',
      prompt:'用 32 Hz 采样设计 4 Hz 低通。系数原样放到 64 Hz 的处理循环，新截止频率是多少？',
      choices:['仍是 4 Hz','变为 8 Hz'],ok:1,
      hint:'原先每拍对应 4 ÷ 32 个周期。现在每秒处理 64 拍，保持原来的每拍周期数会怎样？',
      proof:'同一组系数在每拍 1/8 周期处衰减到约 0.707 倍。64 ÷ 8 = 8 Hz。若仍要压到 4 Hz，应按新采样率重算系数，再核对通带和阻带。',
      probe:scipy+'s = signal.butter(2, 4, fs=32, output="sos")\n_, h = signal.freqz_sos(s, worN=[4, 8], fs=64)\nprint(np.abs(h).round(3).tolist())',expected:'[0.974, 0.707]'
    },
    sosfilt:{
      title:'把前一块的滤波末态传给下一块',
      detail:'增大分块后仍需保存滤波状态',
      how:'本例递推为 y[n] = 0.5x[n] + 0.5y[n−1]。输出 1.5 V 后，对下一拍的贡献是 0.75 V。这个贡献存放在滤波器内部延迟单元。把函数返回的末态交给下一块，可避免从输出猜内部状态。',
      prompt:'只处理两个 2 V 输入，输出为 1 和 1.5 V。接下来的输入突然变成 0 V，正确接续时这一拍是多少？',
      choices:['0.75 V','0 V'],ok:0,
      hint:'当前输入虽然为零，但上一拍还留下贡献。把 0 和 1.5 分别代入递推式。',
      proof:'0.5 × 0 + 0.5 × 1.5 = 0.75 V。验证移植时，让同一组输入在多个切分点分别分块运行，与整段结果逐样本比对。',
      probe:scipy+'s = [[.5, 0, 0, 1, -.5, 0]]\na, z = signal.sosfilt(s, [2., 2.],\n    zi=np.zeros((1, 2)))\nb, _ = signal.sosfilt(s, [0.], zi=z)\nprint(a.tolist(), b.tolist())',expected:'[1.0, 1.5] [0.75]'
    },
    find_peaks:{
      title:'把最短物理间隔写成样本数',
      detail:'用峰高和突出度排除间距合格的噪声峰',
      intro:'输入一维记录，返回峰的样本下标和属性字典。distance 规定两个保留峰的最小下标差，单位为采样间隔。',
      how:'先列出左右相邻点都比它低的候选峰，再比较峰间距。若两个峰太近，间距规则会淘汰较小的峰。把机械上允许的最短周期乘以采样率，向上取整作为最少相隔点数。',
      prompt:'采样率 2 kHz，两次有效冲击须至少相隔 1.2 ms。distance 最小用多少？',
      choices:['2 点','3 点'],ok:1,
      hint:'每个间隔 0.5 ms。两点之差为 2 时，时间差还没到 1.2 ms。',
      proof:'1.2 ms 对应 2.4 个采样间隔，向上取整得 3。下标 1 和 3 仅相隔 1 ms，较矮的第一个峰被去掉。再检查两次真实冲击过近时是否会漏报。',
      probe:scipy+'d = int(np.ceil(0.0012*2000))\nk, _ = signal.find_peaks([0, 2, 0, 3, 0],\n    distance=d)\nprint(d, k.tolist())',expected:'3 [3]'
    },
    correlate:{
      title:'先用已知延时校准正负号',
      detail:'互相关峰值与归一化相似度的区别',
      how:'把参考波形向右挪，重叠到观测波形上。按这里的参数顺序，右移对应正滞后。先用一个已知迟到的脉冲确认符号，再把滞后点数除以采样率。周期信号若出现多个相似峰，还要限制可能的延迟范围。',
      prompt:'观测脉冲迟到 2 点。把参数改成 correlate(ref, x)，采样率还是 2 kHz，读到的峰滞后是多少？',
      choices:['−1 ms','+1 ms'],ok:0,
      hint:'测得的物理延时没变。交换参数后，想一想现在是把哪条波形向哪边挪。',
      proof:'现在第一个参数比第二个早 2 点，峰滞后为 −2 点。乘 0.5 ms 得 −1 ms。两次计算要求波形长度和滞后轴顺序也对应。',
      probe:scipy+'ref = [0,1,0,0,0]\nx = [0,0,0,1,0]\nc = signal.correlate(ref, x)\nk = signal.correlation_lags(5, 5)[c.argmax()]\nprint(k, k * 0.5)',expected:'-2 -1.0'
    },
    plot:{
      title:'隔点抽取可能跳过原始尖峰',
      detail:'平滑波形前先检查瞬时越限',
      how:'把传给 plot 的时间和电压逐对写出来。若切片只取偶数下标，落在奇数下标的尖峰就会从折线中消失。若要把高采样率日志缩到一屏，先在原始数据上判越限，再按每个显示区间保留最小值与最大值。',
      prompt:'尖峰只出现在下标 3。原来从下标 0 开始隔点取样，现在改用 y[1::2]，图上的最大值会是多少？',
      choices:['2 V','9 V'],ok:1,
      hint:'步长还是 2，但第一次取下标 1。继续写出后两个下标，检查它们有没有经过尖峰。',
      proof:'留下下标 1、3、5，电压为 2、9、2 V。只改起点便能改写图上结论，因此不可拿抽点后的曲线直接验收。',
      probe:plot+'x = list(range(7))\ny = [2,2,2,9,2,2,2]\nline, = plt.plot(x[1::2], y[1::2])\nprint(max(line.get_ydata()))',expected:'9'
    },
    step:{
      title:'按写入时刻向右延伸阶梯线',
      detail:'最后一个状态的保持时长需要结束时刻',
      intro:'阶梯图用水平线表示两次写入之间的状态。where 指定水平线采用左端值或右端值，函数返回折线对象列表。',
      how:'如果控制器在时刻 t 写入新状态，接下来一直沿用它，直到下一次写入。post 把这个值向右延伸。用两次写入的时间差计算保持时长，跳过时间跨度未知的尾项。',
      prompt:'0、1、4 ms 分别写入 0、1、0，用 post 作图。高电平保持了多久？',
      choices:['3 ms','1 ms'],ok:0,
      hint:'记录里只有一个 1，但两次写入之间不一定相隔 1 ms。找它生效和被改写的两个时刻。',
      proof:'高电平覆盖 [1, 4) ms，保持 3 ms。用每一段的时间差乘左端状态再求和，结果也为 3 ms。',
      probe:plot+'t, x = [0,1,4], [0,1,0]\nplt.step(t, x, where="post")\nprint(sum((b-a)*v for a,b,v in\n          zip(t, t[1:], x)))',expected:'3'
    },
    bar:{
      title:'按时限边界分组后再画柱状图',
      detail:'平均耗时与超时次数反映不同风险',
      intro:'先给耗时分档，统计每档出现的次数，再把各档名称和次数传给 bar。每个类别对应一根柱，函数返回包含柱形对象的容器。',
      how:'按允许的时限逐帧比较。超过上限记 1，其余记 0。把标记相加得到超时数，总数减去它得到按时数。bar 只接收已经分好的类别与数量，图画得再清楚也纠正不了边界定义。',
      prompt:'截止时间 50 μs，允许等于上限。合成序列为 [49, 50, 50, 51] μs，超时柱应有几次？',
      choices:['3 次','1 次'],ok:1,
      hint:'把判据写成 t > 50 和 t ≥ 50 两种形式。哪一种会把等于边界也记作失败？',
      proof:'只有 51 μs 迟到。两次 50 μs 都按时。用含重复边界的短记录验证统计脚本，可发现把 > 写成 ≥ 的错误。',
      probe:plot+'x = [49, 50, 50, 51]\nn = sum(t > 50 for t in x)\nbars = plt.bar(["OK","Late"], [len(x)-n,n])\nprint([int(b.get_height()) for b in bars])',expected:'[3, 1]'
    },
    read_csv:{
      title:'核对表头与首帧，避免导入时丢行',
      detail:'缺失值和列类型对最大值的影响',
      how:'先读几行核对列名、单位和帧号，再做全量统计。nrows 限制数据行数，不把表头算进去。对照已知的首帧和尾帧。如果列名变成了首帧序号和读数，就要检查源文件的表头设置。',
      prompt:'纯文本只有两行 “1,900” 和 “2,240”，没有表头。直接按默认参数读取，会剩几行数据？',
      choices:['1 行','2 行'],ok:0,
      hint:'看一下表头来自哪里。若显示的列名是 1 和 900，第一条记录还在数据区吗？',
      proof:'默认把首行当列名，恰好漏掉帧龄 900 μs 的异常。明确指定 header=None 与两列的名字，才能保留这条记录。',
      probe:pd+'from io import StringIO\ns = "1,900\\n2,240\\n"\na = pd.read_csv(StringIO(s))\nb = pd.read_csv(StringIO(s), header=None,\n    names=["seq", "age_us"])\nprint(len(a), len(b), b.age_us.max())',expected:'1 2 900'
    },
    rolling:{
      title:'按行数和按时长取窗口的区别',
      detail:'min_periods = 1 只改变窗口未满时的输出',
      how:'每来了一个新样本，窗口挪一行。把新样本加进来，再把窗口最旧的一行减掉。行数固定时，只有在等间隔采样下才好换算时间。若日志有空洞，先查时刻差，再决定用行数窗还是按时间筛选。',
      prompt:'时刻为 0、1、9 ms，读数为 0、0、12 V。第 3 行时，rolling(3).mean() 输出多少？',
      choices:['12 V','4 V'],ok:1,
      hint:'整数 3 指最近三行。它没有看 1 ms 到 9 ms 的长间隔，会自动抛掉前两行吗？',
      proof:'三行都参加，所以是 (0 + 0 + 12) ÷ 3 = 4 V。若限定过去 3 ms，窗口里只有 9 ms 那一行，才得到 12 V。',
      probe:pd+'t = pd.to_timedelta([0,1,9], unit="ms")\nx = pd.Series([0,0,12], index=t)\nprint(x.rolling(3).mean().iloc[-1])\nprint(x.rolling("3ms").mean().iloc[-1])',expected:'4.0\n12.0'
    },
    value_counts:{
      title:'缺失状态会改变超时率的分母',
      detail:'一帧状态未知时的超时率范围',
      legend:'统计方式',
      how:'同一批记录可以用全部接收帧作分母，也可以只用状态已知的帧。排除未知帧后，分母变小，超时帧数不变。把缺失单独列出来，比较各类总数与帧数。若根本没有收到某一行，表中也不会自动出现缺失标记，需另查序号。',
      prompt:'8 帧中 2 帧超时、3 帧正常，另 3 帧状态缺失。指定 normalize=True 求比例，沿用默认的 dropna=True 排除缺失值，超时比例是多少？',
      choices:['40%','25%'],ok:0,
      hint:'25% 对应把 8 帧全放进分母。这里省略的是空值。如果填了“未知”这两个字，它会被当作单独一类参与统计。',
      proof:'在已知帧中是 2 ÷ 5 = 40%。按全部 8 帧计，若把未知都算正常，超时率最低 25%。都算超时时最高 62.5%。',
      probe:pd+'x = pd.Series([1,1,0,0,0,None,None,None])\np = x.value_counts(normalize=True)\nprint(p.loc[1])',expected:'0.4'
    },
    read_until:{
      title:'用换行符判断串口记录的结束位置',
      detail:'二进制报文中的换行字节与分帧规则',
      how:'串口交付字节流。这里规定换行符才代表一条结束，读取上限限制单次返回的字节数。把每次返回的内容追加到暂存区，看到结束符后再解析。暂存区也要有长度限制和丢弃规则。',
      prompt:'写入一行 1234 和换行符。第一次最多取 2 字节，第二次允许取 8 字节。第二次能读到什么？',
      choices:['1234 和换行符','34 和换行符'],ok:1,
      hint:'第一次调用已经从缓冲区消费了两个字节。第二次会从流的哪个位置开始？',
      proof:'第一次取走 12，第二次遇到换行结束。把两次结果拼起来才得到整行。此处使用本机回环，和真实串口的传输抖动分开验证。',
      probe:'import serial\nwith serial.serial_for_url("loop://", timeout=1) as p:\n    p.write(b"1234\\n")\n    a = p.read_until(size=2)\n    b = p.read_until(size=8)\n    print(a, b)',expected:"b'12' b'34\\n'"
    },
    set_filters:{
      title:'CAN 标识符匹配后仍需检查载荷',
      detail:'接收过滤不会降低总线占用',
      note:'帧已经占用总线传输时间，接收端再按标识符筛选。硬件过滤可以减少交给主机处理的帧数，软件过滤需要先把帧交给主机。两种方式都不改变发送侧的流量。',
      how:'对接收标识符和目标分别做按位与，再看结果是否相同。掩码只保留要比较的位。先用边界两侧的标识符验证匹配集合，再另外查载荷长度和内容，避免把同组消息都当成一类读数。',
      prompt:'目标是标准帧 0x120，掩码 0x7F8。依次发送 0x127 和 0x128，哪一个会匹配？',
      choices:['只有 0x127','两者都匹配'],ok:0,
      hint:'最后一位十六进制数对应四个二进制位。掩码末位 8 是 1000，仍会比较这一位中的最高位。',
      proof:'低三位可以变化，从 0x120 到 0x127 共 8 个标识符。0x128 与掩码相与仍为 0x128，已超出目标组。用虚拟总线验证，不需要 CAN 设备。',
      probe:'import can\ncfg = dict(interface="virtual", channel="test",\n           ignore_config=True)\nwith can.Bus(**cfg) as tx, can.Bus(**cfg) as rx:\n    rx.set_filters([dict(can_id=0x120,\n        can_mask=0x7F8, extended=False)])\n    for n in [0x127, 0x128]:\n        tx.send(can.Message(arbitration_id=n,\n            is_extended_id=False))\n    print(hex(rx.recv(.2).arbitration_id))\n    print(rx.recv(.2))',expected:'0x127\nNone'
    },
    decode_message:{
      title:'用已知字节分别检验字节序、比例和偏置',
      detail:'全零原码经过偏置换算也能得到负值',
      how:'先把小端的高字节乘 256，再加低字节。得到原码后乘每格的物理量，再加零点偏置。用 00 00 验偏置，用 01 00 和 00 01 验两个字节的权重。只用两个字节相同的样本，顺序错误也能过关。',
      prompt:'仍按无符号小端、每格 0.5 mm、偏置 −10 mm。输入 00 01，位置应是多少？',
      choices:['−9.5 mm','118 mm'],ok:1,
      hint:'低字节在前。第一字节 00 对应个位，第二字节 01 的权重是多少？',
      proof:'原码是 1 × 256 + 0 = 256。位置为 256 × 0.5 − 10 = 118 mm。若得到 −9.5 mm，检查是否把输入解成了原码 1。',
      probe:'import cantools\ndbc = """\nBO_ 291 Demo: 2 MCU\n SG_ Position : 0|16@1+ (0.5,-10) [-10|32757.5] "mm" PC\n"""\ndb = cantools.database.load_string(dbc,\n    database_format="dbc")\nz = db.decode_message(0x123, bytes([0,1]))\nprint(z["Position"])',expected:'118.0'
    },
    approx:{
      title:'数值偏差用双向容差，截止时间按上限验收',
      detail:'接近零点时需要明确绝对容差',
      how:'近似相等会同时接受参考值左右两侧的误差。对周期抖动可以这样验收。若要求从采样到使用不得超过某个期限，应直接逐帧检查上界，过早到达和过晚到达未必同样有害。',
      prompt:'只要求帧龄 ≤ 250 μs。测得 249 μs 和 251 μs，都满足 approx(250, abs=1)。这批记录能通过期限验收吗？',
      choices:['不能，有一帧迟到','可以，都在容差内'],ok:0,
      hint:'把两帧与 250 逐个比较。近似相等允许向上偏 1 μs，期限也允许吗？',
      proof:'两帧相对参考值的绝对偏差同为 1 μs，第二帧却超过上限。用同一组数据对照两种断言，可查出测试条件是否放宽了需求。',
      probe:'import pytest\nx = [249, 251]\nprint([v == pytest.approx(250, abs=1) for v in x])\nprint([v <= 250 for v in x])',expected:'[True, True]\n[True, False]'
    },
    signalblocker:{
      title:'退出作用域时恢复原有的信号阻塞状态',
      detail:'采样记录与界面通知分开处理',
      legend:'三次发射中的阻塞区间',
      note:'阻塞期间发出的普通信号不会在解除阻塞后补发。需要保留的样本应先写入采集缓冲区，再按界面刷新节拍通知显示层。',
      how:'程序回填界面时，如果变化通知会重新触发写入，可以只在回填期间屏蔽发出信号的对象。进入作用域先记下原有阻塞状态，离开时还原。数据记录应在这条界面反馈链之外进行。',
      prompt:'对象一开始已经阻塞通知。再进入一次 QSignalBlocker 然后退出，signalsBlocked() 现在会返回什么？',
      choices:['False，自动放开','True，保留原状态'],ok:1,
      hint:'想一想嵌套调用。若内层退出时一律放开，外层原本要求的安静区还有效吗？',
      proof:'进入前状态为 True，退出后仍为 True。需要后续通知时，由最先发起阻塞的调用方恢复。不要用阻塞通知代替采样缓冲或线程同步。',
      probe:'from PySide6.QtCore import QObject, QSignalBlocker\nobj = QObject()\nobj.blockSignals(True)\nwith QSignalBlocker(obj):\n    pass\nprint(obj.signalsBlocked())',expected:'True'
    }
  };

  // 目录、图例和折叠标题使用陈述句。保留模型里的原始问题，供“继续追问”使用。
  const useLabel=model=>lessons[model.id]?.use || model.use;
  const legend=model=>lessons[model.id]?.legend || model.control;
  const get=id=>window.RiverFunctions.model(id);
  const catalog=()=>window.RiverFunctions.catalog();
  const initial=fn=>({fn,sample:get(fn).initial});
  const arrow='<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="m5 7.5 5 5 5-5"/></svg>';
  const next='<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';
  function summary(s=defaults){
    const m=window.RiverFunctions?.model?.(s.fn);
    return m?m.fn+' · '+legend(m)+' · '+m.steps[s.sample]:'Python 函数试算';
  }

  /** 在手机上复用系统返回可关闭的底部面板，在桌面显示原生模态框。
   * 只在用户点击函数后调用 callback(id)，取消、返回和浏览目录都不写实验。 */
  function choose(callback){
    const mobile=window.RiverMobile, groups=new Map();
    for(const item of catalog()){
      if(!groups.has(item.lib))groups.set(item.lib,[]);
      groups.get(item.lib).push(item);
    }
    const menu=document.createElement('div');
    menu.className='rpy-menu';
    let close;
    if(mobile?.modal){
      mobile.modal('选择 Python 函数','').append(menu);
      close=()=>mobile.close();
    }else{
      const dialog=document.createElement('dialog');
      dialog.className='rpy-dialog';
      dialog.setAttribute('aria-label','选择 Python 函数');
      dialog.innerHTML='<div class="rpy-bar"><strong>选择 Python 函数</strong><button type="button">关闭</button></div>';
      dialog.append(menu);
      close=()=>dialog.close();
      dialog.querySelector('button').onclick=close;
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      dialog.addEventListener('click',e=>{
        if(e.target!==dialog)return;
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
      });
      document.body.append(dialog);
      dialog.showModal();
    }
    for(const [lib,items] of groups){
      const heading=document.createElement('div');
      heading.className='rpy-library';
      heading.textContent=lib;
      const note=document.createElement('small');
      note.textContent=library[lib]||'';
      heading.append(note);
      menu.append(heading);
      for(const item of items){
        const b=document.createElement('button');
        b.type='button';
        b.dataset.rpyFn=item.id;
        b.innerHTML='<span><code></code><small></small></span>'+next;
        b.querySelector('code').textContent=item.fn;
        b.querySelector('small').textContent=useLabel(item);
        b.onclick=()=>{close();callback(item.id)};
        menu.append(b);
      }
    }
    return close;
  }
  function fold(title,body){
    return '<details class="rpy-more"><summary><span>'+title+'</span>'+arrow+'</summary>'+body+'</details>';
  }
  // 读数与单位作为整体换行，完整保留文案，便于复制或由读屏软件朗读。
  function explain(el,text){
    el.replaceChildren();
    for(const part of text.split(/([−+\-]?\d+(?:\.\d+)? (?:μs|ms|mV|kHz|Hz|V|mm)\b)/g).entries()){
      if(part[0]%2===0)el.append(part[1]);
      else{
        const value=document.createElement('span');
        value.className='rpy-unit';
        value.textContent=part[1];
        el.append(value);
      }
    }
  }
  function template(compact){
    const head='<div class="rpy-top"><span></span>'+(compact?'':'<code></code>')+
      '<button type="button" data-rpy-choose aria-haspopup="dialog">'+(compact?'换个函数':'切换函数')+arrow+'</button></div>';
    const steps='<div class="rpy-legend"><b></b><span>页面模拟</span></div>'+
      '<div class="rpy-steps" role="group">'+[0,1,2].map(i=>'<button type="button" data-rpy-sample="'+i+'"></button>').join('')+
      '</div><div class="rpy-why" aria-live="polite"></div>';
    const panel='<div class="rpy-panel"><span class="rpy-label">输入</span><code class="rpy-input"></code>'+
      '<code class="rpy-call"></code><div class="rpy-plots"></div>'+
      '<div class="rpy-result" role="status"><span>结果</span><code></code></div></div>';
    if(compact)return head+'<button type="button" class="rpy-open" data-rpy-open><code></code><span></span>'+next+'</button>'+panel+steps;
    const example='<div class="rpy-code"><div class="rpy-bar"><span></span><button type="button" data-rpy-copy>复制代码和结果</button></div>'+
      '<pre tabindex="0" aria-label="Python 示例代码，可横向滚动"><code></code></pre>'+
      '<div class="rpy-expected"><span>预期输出要点</span><code></code></div></div>'+
      '<div role="status" class="rpy-feedback"></div><textarea hidden readonly aria-label="可手动复制的示例代码与预期输出"></textarea>'+
      '<p>页面按合成数据模拟，省略部分打印格式。请在电脑运行代码，核对实际输出。</p>';
    const test='<section class="rpy-test" hidden aria-label="换一个条件，先判断">'+
      '<strong>换个条件，先判断</strong><p class="rpy-prompt"></p>'+
      '<div class="rpy-options" role="group" aria-label="先选一个结果">'+
      '<button type="button" data-rpy-pick="0"></button><button type="button" data-rpy-pick="1"></button></div>'+
      '<div class="rpy-verdict" role="status" aria-atomic="true"></div>'+
      '<div class="rpy-proof" hidden>'+fold('用另一组数据在电脑复验',
      '<div class="rpy-code"><div class="rpy-bar"><span>独立验证程序</span><button type="button" data-rpy-verify>复制验证代码</button></div>'+
      '<pre tabindex="0" aria-label="独立验证程序，可横向滚动"><code></code></pre>'+
      '<div class="rpy-expected"><span>预期输出</span><code></code></div></div>'+
      '<div role="status" class="rpy-feedback"></div>')+
      '</div></section>';
    return head+'<div class="rpy-purpose"></div><div class="rpy-layout"><div>'+panel+steps+
      '</div><div class="rpy-guide"><div class="rpy-method" hidden><strong></strong><p></p></div>'+
      fold('Python 代码与预期输出',example)+test+
      fold('工程应用与注意事项','<p class="rpy-apply"></p><p class="rpy-trap"></p><a target="_blank" rel="noopener noreferrer"></a>')+
      fold('','<p class="rpy-answer"></p><button type="button" data-rpy-ask>继续追问</button>')+'</div></div>';
  }
  /** 在 host 中呈现 ctx.value。update 用于远端恢复，只换内容，不触发保存。
   * 用户切档时复用控件和展开状态，图、输入与结论取同一条记录。destroy 解除委托。 */
  function mount(host,ctx){
    const compact=Boolean(ctx.compact);
    const root=document.createElement('div');
    root.className='rpy-root '+(compact?'rpy-mini':'rpy-full');
    root.innerHTML=template(compact);
    host.replaceChildren(root);
    const q=s=>root.querySelector(s);
    const buttons=[...root.querySelectorAll('[data-rpy-sample]')];
    const options=[...root.querySelectorAll('[data-rpy-pick]')];
    let m, rows, sample, alive=true, copyId=0;
    // 题目和参数试算使用不同的数据。切换同一函数的示例时保留思考结果，
    // 切换函数时清掉旧答案、验证脚本的手动复制区和展开状态。
    function resetTest(lesson){
      q('.rpy-method').hidden=q('.rpy-test').hidden=!lesson;
      if(!lesson)return;
      explain(q('.rpy-method strong'),lesson.title);
      explain(q('.rpy-method p'),lesson.how);
      explain(q('.rpy-prompt'),lesson.prompt);
      options.forEach((b,i)=>{
        b.textContent=lesson.choices[i];
        b.setAttribute('aria-pressed','false');
      });
      q('.rpy-verdict').replaceChildren();
      delete q('.rpy-test').dataset.outcome;
      q('.rpy-proof').hidden=true;
      q('.rpy-proof details').open=false;
      q('.rpy-proof code').textContent=lesson.probe;
      q('.rpy-proof pre').scrollLeft=0;
      q('.rpy-proof .rpy-expected code').textContent=lesson.expected;
      q('.rpy-proof .rpy-feedback').textContent='';
    }
    function predict(choice){
      const lesson=lessons[m.id];
      if(!lesson)return;
      const ok=choice===lesson.ok;
      options.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===choice)));
      q('.rpy-test').dataset.outcome=ok?'right':'retry';
      explain(q('.rpy-verdict'),ok?'判断正确。'+lesson.proof:'再想一步。'+lesson.hint);
      // 不设通关门槛。答错也能运行对照程序找原因，不会把尝试记为掌握。
      q('.rpy-proof').hidden=false;
    }
    function describe(model){
      m=model;
      root.dataset.function=m.id;
      rows=m.steps.map((_,i)=>m.draw(i));
      q('.rpy-top span').textContent=compact?'Python　/　'+m.lib:m.lib;
      q(compact?'.rpy-open code':'.rpy-top code').textContent=m.fn;
      q('.rpy-legend b').textContent=legend(m);
      q('.rpy-steps').setAttribute('aria-label',legend(m));
      buttons.forEach((b,j)=>b.textContent=m.steps[j]);
      if(compact){
        q('.rpy-open span').textContent=useLabel(m);
        return;
      }
      const lesson=lessons[m.id];
      q('.rpy-purpose').textContent=lesson?.intro || m.purpose;
      resetTest(lesson);
      q('.rpy-bar span').textContent='需安装 '+m.lib;
      q('.rpy-apply').textContent=m.apply;
      q('.rpy-trap').textContent=m.trap;
      q('.rpy-guide a').href=m.url;
      q('.rpy-guide a').textContent=m.lib+' 官方文档 ↗';
      q('.rpy-guide > details:last-child summary span').textContent=lesson?.detail || '计算结果的适用条件';
      q('.rpy-answer').textContent=lesson?.note || m.answer;
      q('[data-rpy-ask]').hidden=!window.RiverAsk?.open&&!window.RiverMobile?.ask;
    }
    function update(s){
      if(!alive)return;
      const model=get(s.fn);
      if(!model||s.fn==='diff'||!Number.isInteger(s.sample)||!model.steps[s.sample])return;
      if(m?.id!==s.fn)describe(model);
      else if(sample===s.sample)return;
      sample=s.sample;
      const row=rows[sample];
      q('.rpy-input').textContent=row.input;
      q('.rpy-call').textContent=row.call;
      q('.rpy-plots').replaceChildren(m.chart('from',rows,sample),m.chart('to',rows,sample));
      q('.rpy-result code').textContent=row.output;
      explain(q('.rpy-why'),row.why);
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===sample)));
      if(!compact){
        copyId++;
        q('.rpy-code pre code').textContent=row.code;
        q('.rpy-code pre').scrollLeft=0;
        q('.rpy-expected code').textContent=row.output;
        q('.rpy-feedback').textContent='';
        q('.rpy-proof .rpy-feedback').textContent='';
        q('textarea').hidden=true;
        q('textarea').value='';
      }
    }
    async function copy(verify=false){
      const id=++copyId,row=rows[sample];
      const lesson=lessons[m.id];
      const report=q(verify?'.rpy-proof .rpy-feedback':'.rpy-feedback');
      const area=q('textarea');
      q(verify?'.rpy-feedback':'.rpy-proof .rpy-feedback').textContent='';
      const source=verify?lesson.probe+'\n\n# 预期输出 '+lesson.expected.replace(/\n/g,'\n# '):
        row.code+'\n\n# 预期输出要点 '+row.output.replace(/\n/g,'\n# ');
      try{
        await navigator.clipboard.writeText(source);
        if(alive&&id===copyId){area.hidden=true;report.textContent='已复制代码和预期输出'}
      }catch{
        // 剪贴板不可用时只选中本次示例。切换函数后丢弃旧请求的异步结果。
        if(!alive||id!==copyId)return;
        report.after(area);
        area.value=source;
        area.hidden=false;
        area.focus();
        area.select();
        report.textContent='已选中代码和结果，可长按或按 Ctrl+C 复制。';
      }
    }
    function ask(){
      const r=rows[sample];
      const title=m.fn+' · '+useLabel(m);
      const context=['页面模拟',lessons[m.id]?.intro || m.purpose,r.input,r.call+' → '+r.output,r.why].join('\n');
      const hints=[{question:m.question,answer:m.answer},{question:'这组条件为什么得到这个结果？',answer:r.why},
        {question:'换成实际数据需要核对什么？',answer:m.trap}];
      if(window.RiverMobile?.ask)return window.RiverMobile.ask('course-1-2',{section:title,summary:context,hints});
      window.RiverAsk?.open?.({title,section:m.lib,context,hints});
    }
    function click(event){
      const b=event.target.closest('button');
      if(!b||!alive)return;
      if(b.hasAttribute('data-rpy-choose'))ctx.choose();
      else if(b.hasAttribute('data-rpy-open'))ctx.open('python');
      else if(b.hasAttribute('data-rpy-copy'))copy();
      else if(b.hasAttribute('data-rpy-verify'))copy(true);
      else if(b.hasAttribute('data-rpy-pick'))predict(Number(b.dataset.rpyPick));
      else if(b.hasAttribute('data-rpy-ask'))ask();
      else if(b.hasAttribute('data-rpy-sample')){
        const next={fn:m.id,sample:Number(b.dataset.rpySample)};
        if(sample===next.sample)return;
        update(next);
        ctx.save(next);
      }
    }
    root.addEventListener('click',click);
    update(ctx.value);
    return {update,destroy(){alive=false;root.removeEventListener('click',click);root.remove()}};
  }
  const models=window.RiverLabModels ||= {};
  models.python={defaults,summary,mount,choose,catalog,initial};
})();
