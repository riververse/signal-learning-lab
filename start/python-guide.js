/**
 * 给 Python 工坊补充选型与实践说明。键沿用 python-workshop.js 的安装包名，
 * 与导入名无关，切换例题时由页面按 pkg 读取。每个实验可以独立练习。
 *
 * skills 三列依次是能力、代表性 API 或表达式、使用条件和结果。
 * 其中的短例子用于解释接口，整段可运行的代码由工坊按当前实验条件生成。
 * docs 两列是中文阅读目的与原项目网址，保留站内学习材料的查证入口。
 */
window.RiverPythonGuide = {
  numpy: {
    type: '多维数组与数值计算库',
    stage: '数值计算',
    purpose: '一台设备每秒记下 4,000 个时刻。想知道它按时采了多少次、哪里突然变慢，可以把整列数装进数组，一次算出所有相邻间隔。',
    input: '按记录顺序排列的时间戳数组 t，单位为微秒。先分开不同设备，保留原始行号。',
    output: '间隔数组 dt。删去 500 μs 那一行后，dt 变成 [250, 500, 250]，中间的间隔是预期值的两倍。',
    next: '用异常间隔找到前后两行，再用 pandas 对照帧号。帧号连续时，优先检查时间戳怎样生成和记录。',
    skills: [
      ['差分与索引', 'np.flatnonzero(dt > 250) + 1', '先用 np.diff(t) 得到 dt。删行后这条表达式返回 [2]。下标从 0 开始，t[2] 就是缺口后的 750 μs。'],
      ['批量校准', 'x - [10, 20]', '假设 x 每行是一次采样，两列各有 10、20 的零偏。广播会把这对偏置用到每一行，[13, 27] 就变为 [3, 7]。省去逐行的 Python 循环，大批数据可实测耗时比较。'],
      ['衡量波动', 'np.std(dt)', '标准差描述间隔围绕均值的分散程度。完整记录得到 0 μs，但恒定的 300 μs 也会得到 0，还要核对平均周期。'],
      ['查周期干扰', 'np.fft.rfft(v)', '对等间隔的实数电压序列 v 做快速傅里叶变换。用采样周期换算频率，观察重复干扰集中在哪些频段。先处理时间缺口。'],
      ['拟合标定线', 'np.linalg.lstsq(A, b, rcond=None)', '让 A 每行放一个原始读数和常数 1，b 存对应的标准值。用多个不同读数做最小二乘拟合，返回结果的第一项给出增益和偏置。'],
      ['避免整数溢出', 'np.diff(t.astype(np.int64))', '若 t 是 8 位无符号数，[10, 9] 直接求差会得到 255。先转为有符号大整数，结果为 −1。若计数器确实回绕，还要按计数周期修正。']
    ],
    choice: '只算一对时间，用普通减法就够了。需要整列运算、矩阵或频谱时选 NumPy。要按设备名分组、按帧号合并两张表时先用 pandas。',
    transfer: '换成编码器位置数组，同样可以求相邻位移。处理回绕后，用每段位移除以对应的实际时间差，再比较匀速段的速度波动。',
    docs: [
      ['从数组、索引到统计', 'https://numpy.org/doc/stable/user/absolute_beginners.html'],
      ['广播怎样作用到每一行', 'https://numpy.org/doc/stable/user/basics.broadcasting.html'],
      ['按主题查找频谱、线性代数等函数', 'https://numpy.org/doc/stable/reference/routines.html']
    ]
  },
  matplotlib: {
    type: '科学绘图与图表导出库',
    stage: '可视化复核',
    purpose: '一组电压记录的最高值从 3 V 降到 2 V。把每个采样点放回实际时刻，就能看出波峰附近有没有足够的样本支撑这个结论。',
    input: '长度相等的时刻 t 和电压 v，横轴用微秒，纵轴用伏。保留真实的时间间距。',
    output: '一张 wave.png 波形图。删掉波峰后，2 V 的连线横跨 500 μs，中间没有采样点。',
    next: '用 NumPy 找出过长的间隔，在图中标记这些区间。比较两次实验时固定坐标范围，并写明采样条件。',
    skills: [
      ['看采样密度', 'plt.scatter(t, v)', '只画实测点。放大 250 到 750 μs 之间的区域，检查有没有记录支撑波形。'],
      ['比较上下两路', 'plt.subplots(2, 1, sharex=True)', '上下两张图共用时间轴。上方画原始电压，下方画滤波输出，沿同一时刻比较变化。'],
      ['标出门限', 'plt.axhline(2.5)', '假设判定门限是 2.5 V，画一条水平线，直观看到哪些样本越过了它。'],
      ['检查分布', 'plt.hist(dt, bins=20)', '将大量采样间隔 dt 分到 20 个区间计数。若出现两团数据，回到原记录检查是否混入了两种采样周期。'],
      ['保存实验图', 'plt.savefig("wave.png", dpi=180)', '把当前图保存为图片。导出前补齐单位、图例和实验条件，方便隔几周再比较。']
    ],
    choice: '找变化发生的时刻用波形，比较波动分布用直方图。要自动判定是否合格，把阈值写进 pytest，图留给人复核。',
    transfer: '比较两版固件的耗时分布，在同一张图标出截止时间。即使平均耗时下降，仍能观察右侧是否有超时样本。',
    docs: [
      ['从第一张图到多张子图', 'https://matplotlib.org/stable/users/explain/quick_start.html'],
      ['坐标轴与各类图表', 'https://matplotlib.org/stable/api/axes_api.html'],
      ['保存图片与设置分辨率', 'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.savefig.html']
    ]
  },
  pandas: {
    type: '带行列标签的表格分析库',
    stage: '整理与关联记录',
    purpose: '日志里同时有时间、位置和设备编号。找到异常后还得知道它属于哪台设备、当时读数是多少。把这些列放在同一张表里，筛选时就能保留现场信息。',
    input: '以逗号分隔的记录。示例表 df 包含 time_us 和 position_count 两列，每行对应一次采样。',
    output: '删行后得到 [750]。它是缺口之后第一条仍存在的记录，可以用它回查位置计数。',
    next: '保留未经修改的日志，把异常前后的记录另存一份。用 NumPy 计算间隔，用 Matplotlib 对照原始轨迹。',
    skills: [
      ['按列读文件', 'pd.read_csv("samples.csv")', '把本地样本文件读成表。先看列名、数据类型和单位，防止把文本编号当作数字。'],
      ['找空白字段', 'df.isna().sum()', '逐列统计缺失值。整行丢失时，表里连这一行都没有，需要另外检查帧号或时间差。'],
      ['取异常整行', 'df.loc[gap]', 'gap 是示例中标记间隔过长的条件。去掉列名限制后，可以同时看到时间和位置。'],
      ['分设备计算', 'df.groupby("device")["time_us"].diff()', '多台设备混写时，增加设备列 device。按采集顺序在各自组内求差，避免拿两台设备的时钟相减。'],
      ['比对收发记录', 'tx.merge(rx, on="seq", how="outer", indicator=True)', '若发送表 tx 和接收表 rx 都有唯一帧号 seq，按帧号合并。新增的 _merge 列能指出只有一侧记录的帧。'],
      ['导出复查表', 'df.loc[gap].to_csv("gaps.csv", index=False)', '只导出异常命中的行，不写额外的表格索引。保留时间戳，方便回原文件追查。']
    ],
    choice: '记录带列名、分组和关联关系时用 pandas。只有一列数需要密集运算时，转成 NumPy 数组更直接。',
    transfer: '比较不同固件版本时，按版本和转速分组，分别统计每千帧异常数，避免把不同工况混在一起比较。',
    docs: [
      ['读取、筛选与整理表格', 'https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html'],
      ['按设备或工况分组', 'https://pandas.pydata.org/docs/user_guide/groupby.html'],
      ['合并与对照两张表', 'https://pandas.pydata.org/docs/user_guide/merging.html']
    ]
  },
  scipy: {
    type: '基于 NumPy 的科学计算与算法库',
    stage: '算法设计与验证',
    purpose: '编码器静止时读数在跳，转动时又希望尽快跟上。先在电脑上把同一段输入喂给两种滤波器，量出平滑程度和响应速度，再决定用哪一种。',
    input: '输入序列 x 从 0 跳到 9，采样间隔固定。窗口长度 n 取 2 或 3，表示每次平均最近几个样本。',
    output: '输入在序号 2 跳变。两点平均在序号 3 达到 9，三点平均要到序号 4。这里比较达到终值的时间。',
    next: '补一段静止噪声，用 NumPy 比较输出标准差。再把同一序列交给单片机（MCU），用 pytest 检查两端输出偏差。',
    skills: [
      ['模拟实时滤波', 'lfilter([1 / n] * n, [1], x)', '每次只用当前及之前的样本。分块处理连续数据时还要传递滤波状态，避免每块重新从零开始。'],
      ['设计低通滤波器', 'signal.butter(2, 40, fs=1000, output="sos")', '假设每秒采样 1,000 次，设计截止频率 40 Hz 的二阶低通。得到的是系数，后续用 signal.sosfilt 处理数据。'],
      ['检查频率响应', 'signal.freqz([0.5, 0.5], [1], fs=1000)', '以 1,000 Hz 采样为例，查看两点平均对不同频率的衰减和相位影响。'],
      ['寻找局部峰值', 'signal.find_peaks(v, distance=10)', '对振动序列 v 找峰，要求相邻入选峰至少间隔 10 个样本，减少同一波峰被重复计数的机会。'],
      ['估算频谱', 'signal.welch(v, fs=1000)', '对足够长、等间隔的振动记录 v 分段计算并平均，查看功率集中在哪些频率。这里假设采样率为 1,000 Hz。'],
      ['拟合非线性关系', 'optimize.curve_fit(model, xdata, ydata)', '给出候选曲线函数 model、标定输入 xdata 和对应读数 ydata，估算曲线参数。再用未参与拟合的数据检查误差。']
    ],
    choice: '均值和标准差可直接用 NumPy。需要现成的滤波、找峰或曲线拟合方法时用 SciPy。扩展示例中的 signal 和 optimize 分别从 scipy 导入。',
    transfer: '迁移到振动分析时，先用正常工况确定频带，再比较异常样本的频带功率。最后核算 MCU 上的计算时间和内存。',
    docs: [
      ['滤波器、找峰与频谱分析', 'https://docs.scipy.org/doc/scipy/reference/signal.html'],
      ['曲线拟合与优化方法', 'https://docs.scipy.org/doc/scipy/reference/optimize.html']
    ]
  },
  pyserial: {
    type: '串口字节收发库',
    stage: '采集串口数据',
    purpose: '设备把一条位置记录分两次送到电脑。需要区分“已经收到一些字节”和“整条记录已经到齐”，否则半条数字也可能被当成有效读数。',
    input: '一个串口或软件回环接口、等待时间和设备规定的结束符。本例每条记录以换行字节结束。',
    output: '完整行有 8 个字节。去掉换行符，即使屏幕上能看见 POS=258，超时后仍要按未收全处理。',
    next: '先按协议拼成完整记录，保留原始字节与接收时间，再提取位置。将超时、分段和连续两行做成 pytest 用例。',
    skills: [
      ['寻找端口', 'list_ports.comports()', '从 serial.tools 导入 list_ports。枚举电脑识别的端口，插拔设备前后对照，确认对应的端口名。'],
      ['软件回环', 'serial.serial_for_url("loop://", timeout=0.2)', '让写出的字节回到当前程序。没有设备时也能检查读取、超时和分段处理。'],
      ['发送字节', 'port.write(b"POS=258\\n")', 'port 是已打开的接口。返回值表示写入的字节数，确认设备执行成功还需核对设备应答。'],
      ['按结束符读取', 'port.read_until(b"\\n", size=64)', '遇到换行、长度达到 64 字节或超时就返回。收到结果后检查末尾，防止把截断行交给解析程序。'],
      ['读取定长数据', 'port.read(8)', '协议规定每帧 8 字节时可先读 8 字节。启用超时后可能只得到一部分，需要缓存后续再拼。']
    ],
    choice: '普通串口和虚拟串口可用 pySerial。设备通过 CAN 适配器收发带标识符的帧时，先确认适配器支持的 python-can 接口。',
    transfer: '做温度记录器时，用回环注入一条缺结束符的数据，确认程序标记超时，并在重新找到帧边界后恢复记录。',
    docs: [
      ['串口读写、长度与超时', 'https://pyserial.readthedocs.io/en/latest/pyserial_api.html'],
      ['端口查找工具', 'https://pyserial.readthedocs.io/en/latest/tools.html'],
      ['软件回环等接口', 'https://pyserial.readthedocs.io/en/latest/url_handlers.html']
    ]
  },
  'python-can': {
    type: '控制器局域网（CAN）报文收发库',
    stage: '采集与回放报文',
    purpose: '位置读数不对时，先核对发送与接收两端看到的标识符和原始字节。保留原始帧，才能分清数据在传输前后有没有变化。',
    input: '同一进程内的两个虚拟接口 tx 和 rx。发送帧 frame 的标准标识符为 0x123，数据是两个字节。',
    output: '接收端得到带标识符、时间戳和数据的消息。交换字节后，标识符仍是 0x123，数据从 02 01 变成 01 02。',
    next: '把标识符和原始数据连同对应版本的信号定义交给 cantools，解出位置后再检查数值。',
    skills: [
      ['建立虚拟通道', 'can.Bus(interface="virtual", channel="lab")', '在同一进程里打开两个同名通道，分别扮演设备和电脑。适合先检查读写程序。'],
      ['构造和发送', 'tx.send(frame)', '用 can.Message 构造 frame，明确标识符、是否扩展帧和数据。发送后再到接收端核对内容。'],
      ['限时等待', 'rx.recv(timeout=1)', '最多等待 1 秒。返回 None 说明本次没有收到匹配帧，应记录超时，避免沿用旧值。'],
      ['只看指定帧', 'rx.set_filters([{"can_id": 0x123, "can_mask": 0x7FF, "extended": False}])', '对标准帧逐位比较全部 11 位标识符，只接收 0x123。排查漏帧时同时检查过滤条件。'],
      ['保存与重读', 'can.Logger("run.asc")', '把收到的消息交给日志写入器，结束时关闭它。下次用 can.LogReader("run.asc") 按顺序读回，重复检查同一批帧。']
    ],
    choice: '需要收发、筛选或保存原始 CAN 帧时用 python-can。已有文件且只想解读信号时，读取原始帧后交给 cantools。虚拟通道无法验证真实总线时序。',
    transfer: '对照两版通信程序时，重读同一份日志，比较它们对超时、重复帧和未知标识符的处理结果。',
    docs: [
      ['总线的收发与过滤', 'https://python-can.readthedocs.io/en/stable/bus.html'],
      ['虚拟接口的适用范围', 'https://python-can.readthedocs.io/en/stable/interfaces/virtual.html'],
      ['保存与重读日志', 'https://python-can.readthedocs.io/en/stable/file_io.html']
    ]
  },
  cantools: {
    type: 'CAN 信号定义与编解码库',
    stage: '协议解码',
    purpose: '同一帧里可能同时装着位置、温度和状态位。把各字段的起始位、长度、字节顺序和换算规则写进数据库，采集、测试和界面就能共用一份定义。',
    input: '匹配固件的报文定义（DBC）、帧标识符和原始字节 data。示例数据库 db 规定位置占 16 位，低字节在前。',
    output: '按信号名称取值。02 01 得到位置计数 258，01 02 得到 513。若另有比例和偏移，还需按定义换算单位。',
    next: '用协议中已知的原始字节和期望读数写一组 pytest 用例。再把解码值与原始帧并排保存，便于追查定义版本。',
    skills: [
      ['载入信号定义', 'cantools.database.load_file("encoder.dbc")', '从实际文件读取定义。工坊用 load_string 直接载入内置文字，免去准备文件这一步。'],
      ['核对帧结构', 'db.get_message_by_frame_id(0x123)', '找到报文定义，查看 length 表示的字节数和 signals 中每个信号的起始位、长度及字节顺序。'],
      ['换算物理值', 'db.decode_message(0x123, data)', '按数据库拆解原始字节。若某温度字段规定乘 0.1 再减 40，原始数 650 就对应 25 ℃。'],
      ['检查原始整数', 'db.decode_message(0x123, data, scaling=False, decode_choices=False)', '关闭比例换算和枚举文字转换。先核对取出的整数，再排查比例、偏移和状态含义。'],
      ['反向生成样本', 'db.encode_message(0x123, {"Position": 258})', '按示例定义生成 02 01。再与独立的协议样本比较，防止同一份错误定义在编码和解码时互相抵消。']
    ],
    choice: '有明确数据库、字段跨字节或有单位换算时选 cantools。只读一个约定好的小端无符号整数时，Python 自带的 int.from_bytes 就够用。',
    transfer: '升级固件时，用新旧两份定义解析同一批已知帧，检查单位、字段位置和状态枚举有没有变化。',
    docs: [
      ['数据库、报文与信号接口', 'https://cantools.readthedocs.io/en/latest/'],
      ['项目源码与编码、解码示例', 'https://github.com/cantools/cantools']
    ]
  },
  pytest: {
    type: '自动发现并运行测试的框架',
    stage: '验收与回归测试',
    purpose: '修复一次漏采判断后，每次改程序都要确认老问题没有回来。把能重现问题的输入和判定条件存成测试，运行时自动指出哪条条件失效。',
    input: '一组已知记录和事先约定的判据。本例是理想模拟数据，相邻时刻 a、b 应相差 250 μs。',
    output: '完整记录通过。删去中间一行时，程序在 250 到 750 μs 之间报错，说明这条规则能发现故意制造的缺口。',
    next: '把检测逻辑单独写成函数。让正常记录预期返回“连续”，缺行记录预期返回“有缺口”。这样程序正确识别两种输入时，两项测试都通过。',
    skills: [
      ['写验收条件', 'assert b - a == 250', '比较相邻两次记录。条件不满足时，报告会列出参与比较的值。'],
      ['批量检查边界', '@pytest.mark.parametrize("dt", [249, 250, 251])', '把装饰器放在接收间隔 dt 的测试函数上方，同一条规则分别跑三次，检查上下边界是否画对。'],
      ['比较带误差的值', 'pytest.approx(2.5, abs=0.01)', '若标定要求允许 2.5 V 上下偏差 0.01 V，就把实测值与这个对象比较。误差范围应来自验收要求。'],
      ['检查错误处理', 'pytest.raises(ValueError)', '配合 with 使用，包住解析非法数据的调用。若约定应拒绝坏输入却悄悄返回结果，测试就会失败。'],
      ['准备公共数据', '@pytest.fixture', '给准备测试数据的函数加这个装饰器。需要同一份初始日志的测试按参数名取用，减少重复准备工作。']
    ],
    choice: '还在探索异常时，先用图和日志找到规律。判定条件明确后再写成测试。超时、错值和缺帧最好分开检查，失败时更容易定位。',
    transfer: '把一次编码器字节顺序错误保存为固定用例。更新解码器后自动检查 02 01 仍得到 258，同时验证长度不足时会被拒绝。',
    docs: [
      ['断言与预期异常', 'https://docs.pytest.org/en/stable/how-to/assert.html'],
      ['让同一项测试覆盖多组输入', 'https://docs.pytest.org/en/stable/how-to/parametrize.html'],
      ['复用测试准备过程', 'https://docs.pytest.org/en/stable/how-to/fixtures.html']
    ]
  },
  PySide6: {
    type: 'Qt 官方提供的 Python 图形界面库',
    stage: '桌面工具交付',
    purpose: '每次调试都要敲命令、翻日志才能看到位置。把连接、读数和异常提示放进一个窗口，操作人员就能直接观察状态并保存故障现场。',
    input: '界面上的点击事件和要显示的读数。本例用 258、513 两个固定值模拟数据源，先练习界面如何响应。',
    output: '可操作的桌面窗口。每次点击都更新原来的按钮，再点一次就回到初始读数。',
    next: '把读数来源换成已经通过测试的采集和解码函数。设备断开时显示最后更新时间和离线状态，避免把旧值当成当前读数。',
    skills: [
      ['创建控件', 'QPushButton("位置 258")', '生成一个有文字的按钮。真实监测界面可用 QLabel 单独显示读数，按钮只负责启动和停止。'],
      ['连接点击动作', 'button.clicked.connect(toggle)', 'button 是按钮，toggle 是切换读数的函数。先建立连接，用户点击时 Qt 才调用该函数。'],
      ['原地刷新', 'button.setText("位置 513")', '更新已有控件的文字，窗口和其他输入内容都可以保留。'],
      ['处理界面事件', 'app.exec()', 'app 是图形应用对象。启动事件循环后，系统持续处理点击和重绘。耗时操作占住这个循环，窗口就无法及时响应。'],
      ['限制刷新频率', 'timer.start(100)', 'timer 是连接了刷新函数的 QTimer 对象。约每 100 毫秒显示一次最新值，采集端单独保存所有样本。界面定时器不适合精确定时采样。'],
      ['分离耗时任务', 'worker.moveToThread(thread)', '将无父对象的采集对象 worker 移到工作线程 thread，启动线程后通过信号触发采集。读数用信号传回，控件留在主线程更新。']
    ],
    choice: '需要持续观察设备、切换参数和保存现场时，用 PySide6 组织操作。只需要批量出报告时，用脚本和 Matplotlib 就能完成。',
    transfer: '做一个报文回放窗口。拖动进度条选择一帧，左边显示原始字节，右边显示 cantools 解码结果，并保留帧号方便复查。',
    docs: [
      ['创建第一个桌面窗口', 'https://doc.qt.io/qtforpython-6/tutorials/basictutorial/widgets.html'],
      ['把操作信号连接到处理函数', 'https://doc.qt.io/qtforpython-6/tutorials/basictutorial/signals_and_slots.html'],
      ['使用工作线程', 'https://doc.qt.io/qtforpython-6/PySide6/QtCore/QThread.html']
    ]
  }
};
