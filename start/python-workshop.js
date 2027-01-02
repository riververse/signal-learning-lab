/* 这些例子只在浏览器里演算，下载的 Python 文件才调用真实的第三方包。
   每个状态由同一个输入生成图、输出和源码，保留教学数据与实机测量的边界。 */
(() => {
  'use strict';
  const host = document.getElementById('python-workshop');
  if (!host) return;
  const samples = Array.from(document.querySelectorAll('#samples tbody tr'), row =>
    [Number(row.cells[0].textContent), Number(row.cells[1].textContent)]).slice(0, 5);
  const times = missing => samples.filter((_, i) => !missing || i !== 2).map(row => row[0]);
  const intervals = ts => ts.slice(1).map((x, i) => x - ts[i]);
  const sequence = values => '[' + values.join(', ') + ']';
  // 图表只画固定教学数据。把不等间隔映射到真实横坐标，以免连线掩盖缺行。
  function timeline(ts) {
    const gaps = intervals(ts);
    return `<svg class="pw-plot" viewBox="0 0 320 90" aria-hidden="true">
      <path d="M26 44H294" fill="none" stroke="#a0b6ad" stroke-width="2"/>
      ${gaps.map((d,i) => `<text x="${26+(ts[i]+d/2)*.268}" y="22" fill="${d>250?'#ad431b':'#126256'}">${d} μs</text>`).join('')}
      ${ts.map(t => `<circle cx="${26+t*.268}" cy="44" r="5" fill="#165e55"/><text x="${26+t*.268}" y="72">${t}</text>`).join('')}
      ${ts.includes(500)?'':'<path stroke="#ad431b" stroke-width="2" d="M155 39l10 10m0-10l-10 10"/>'}</svg>`;
  }
  function plot(xs, raw, filtered, upperBound) {
    // 删去最高点后保留同一纵轴范围，确保前后两次绘图的高度可以直接比较。
    const max = upperBound ?? Math.max(...raw, 1);
    const x = i => 32 + xs[i] * 260 / xs[xs.length-1];
    const y = n => 103 - n * 80 / max;
    const line = (values, color) => `<g stroke="${color}" fill="${color}">
      <polyline fill="none" stroke-width="2.4" points="${values.map((v,i) => x(i)+','+y(v)).join(' ')}"/>
      ${values.map((v,i) => `<circle cx="${x(i)}" cy="${y(v)}" r="2.8"/>`).join('')}</g>`;
    return `<svg class="pw-plot" viewBox="0 0 320 137" aria-hidden="true">
      <path d="M32 23H292M32 63H292M32 103H292" stroke="#ccd8cc"/>
      <text x="14" y="27">${max}</text><text x="14" y="107">0</text>
      ${xs.map((n,i)=>`<text x="${x(i)}" y="124">${n}</text>`).join('')}
      ${line(raw,filtered?'#b95b2c':'#126256')}${filtered?line(filtered,'#126256'):''}</svg>`;
  }
  const bytes = swap => swap ? '01 02' : '02 01';
  const count = swap => swap ? 513 : 258;
  const tools = [
    {
      group:'读记录、找异常', name:'NumPy', pkg:'numpy', label:'算时间差',
      title:'用相邻时间差定位采样记录的缺口',
      intro:'NumPy 是数值计算库。把一列数放在一起就得到一个数组。这里把编码器测速的前五个时间戳排成一列，单位为微秒（μs）。用后一个时刻减去前一个，得到四个间隔，再与计划周期 250 μs 比较。',
      options:['完整记录','删掉 500 μs 那一行'],
      explain:'import 把库引入当前脚本，as np 给它取个短名。np.diff 依次用后一个时间减前一个。五个点只有四个间隔，tolist() 把结果转成普通列表方便打印。',
      boundary:'发现间隔翻倍只能说明记录不连续。采样中断、传输丢帧、写文件漏行都可能导致这个现象，还需核对设备帧号。',
      example(missing) {
        const ts = times(missing);
        return {
          graphic: timeline(ts),
          result: sequence(intervals(ts)),
          note: missing ? '从 250 到 750 μs 跨过两个采样周期，第二个间隔变成了 500 μs。' : '每个间隔都是 250 μs。删掉中间的记录后，原本相邻的两段合并为一段。',
          code: `import numpy as np

t = np.array(${sequence(ts)})
dt = np.diff(t)
print(dt.tolist())`
        };
      },
      doc:'https://numpy.org/doc/stable/reference/generated/numpy.diff.html'
    },
    {
      name:'Matplotlib', pkg:'matplotlib', label:'画波形',
      title:'删除波峰后，折线仍然连续',
      intro:'Matplotlib 是绘图库。用五个时刻和对应电压画一条曲线，圆点是采样值，线段只帮眼睛追踪趋势。横轴为微秒，纵轴为伏。',
      options:['显示全部点','删掉波峰'],
      explain:'把 pyplot 绘图模块简称为 plt。plot 的前两项指定横纵坐标，"o-" 要求用圆点标样本、用直线连接。savefig 将结果写成图片。',
      boundary:'连线不能补回实测数据。发现相邻点跨度异常，先核对采样间隔，再用包含原始采样点的记录核对峰值。',
      example(missing) {
        const t = times(missing), v = missing ? [1,2,2,1] : [1,2,3,2,1];
        return {
          graphic: plot(t,v,null,3.5), result: 'wave.png',
          note: missing ? '图上最高只有 2 V。250 到 750 μs 的平线中间没有实测点，不能证明电压一直不变。' : '图上 500 μs 处有一个 3 V 的峰。删掉这个样本，观察峰值和点间距。',
          code: `import matplotlib.pyplot as plt

t = ${sequence(t)}
v = ${sequence(v)}
plt.plot(t, v, "o-")
plt.xlabel("Time (us)")
plt.ylabel("Voltage (V)")
plt.ylim(0, 3.5)
plt.savefig("wave.png")`
        };
      },
      doc:'https://matplotlib.org/stable/api/_as_gen/matplotlib.pyplot.plot.html'
    },
    {
      name:'pandas', pkg:'pandas', label:'筛选日志',
      title:'筛出日志缺口后的第一条记录',
      intro:'pandas 是表格数据分析库。它能把逗号分隔的文本（CSV）读成有行和列的表。先保留采样时刻与位置计数，再把时间差写到后一行。筛出间隔超过 250 μs 的行，就能同时读到缺口后的时刻和位置。',
      options:['完整记录','删掉 500 μs 那一行'],
      explain:'StringIO 把脚本里的文本当作文件读。read_csv 得到一张表，diff 按行求差，loc 只取符合条件的行。换成自己的文件时，可把 StringIO(log) 换成同目录下的 "encoder-samples.csv"。',
      boundary:'筛选命中的是缺口之后第一行。若日志乱序或计时器回绕，先处理时间轴，避免负间隔被悄悄跳过。',
      example(missing) {
        const rows = samples.filter((_, i) => !missing || i !== 2);
        return {
          graphic: `<table class="pw-log"><thead><tr><th>时刻 / μs</th><th>位置计数</th><th>间隔 / μs</th></tr></thead><tbody>${rows.map(([t,pos],i)=>{
            const delta = i ? t-rows[i-1][0] : 0;
            return `<tr class="${delta>250?'pw-hit':''}"><td>${t}</td><td>${pos}</td><td>${delta||'—'}</td></tr>`;
          }).join('')}</tbody></table>`,
          result: missing ? '[750]' : '[]',
          note: missing ? '筛出时间戳为 750 μs 的行。往前找，上一条记录还停在 250 μs。' : '没有超过 250 μs 的间隔，所以得到空列表。第一行没有前一条记录可比较。',
          code: `from io import StringIO
import pandas as pd

log = """time_us,position_count
${rows.map(pair=>pair.join(',')).join('\n')}
"""
df = pd.read_csv(StringIO(log))
gap = df["time_us"].diff() > 250
print(df.loc[gap, "time_us"].tolist())`
        };
      },
      doc:'https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html'
    },
    {
      name:'SciPy', pkg:'scipy', label:'比较滤波延迟',
      title:'两点与三点滑动平均的响应延迟',
      intro:'SciPy 是科学计算库。信号处理模块可以按给定的系数计算滤波输出。橙线模拟输入从 0 跳到 9，绿线是最近若干点的平均值，横轴为采样序号。',
      options:['2 点平均','3 点平均'],
      explain:'lfilter 的第一个列表给每个采样点分配权重。[1 / n] * n 表示 n 个相同的权重。第二个列表 [1] 表示这里不使用过去的输出。启动时更早的输入按零处理。',
      boundary:'这组数据展示响应延迟。还要在有噪声的静止段比较波动大小，才能判断窗口选得是否合适。',
      example(long) {
        const x = [0,0,9,9,9,9], n = long ? 3 : 2;
        const out = x.map((_,i) => x.slice(Math.max(0,i-n+1),i+1).reduce((a,b)=>a+b,0)/n);
        return {
          graphic: plot([0,1,2,3,4,5],x,out), result: '[' + out.map(v=>v.toFixed(1)).join(', ') + ']',
          note: long ? '序号 2 处，(0 + 0 + 9) ÷ 3 得到 3。直到序号 4，三个样本才都变成 9。' : '序号 2 处，(0 + 9) ÷ 2 得到 4.5。再等一个采样周期，结果达到 9。',
          code: `from scipy.signal import lfilter

x = ${sequence(x)}
n = ${n}
y = lfilter([1 / n] * n, [1], x)
print(y.tolist())`
        };
      },
      doc:'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lfilter.html'
    },
    {
      group:'收数据、解报文', name:'pySerial', pkg:'pyserial', label:'接串口',
      title:'用换行符识别完整的串口记录',
      intro:'pySerial 是串口通信库，安装名为 pyserial，代码里写 import serial。这里用软件回环，写出的字节会原样回到接收端。约定一行位置记录以换行符结束。',
      options:['发送完整行','去掉换行符'],
      explain:'b 前缀表示字节串，\\n 代表一个换行字节。read_until 一直读到换行或超时。即使收到了部分内容，也要先检查结尾再解析。',
      boundary:'回环只验证读写逻辑。接真实串口时还要核查端口名、波特率和设备帧格式。若允许分段到达，先把残留字节存起来等待下一段。',
      example(short) {
        const payload = short ? 'POS=258' : 'POS=258\\n';
        return {
          graphic: `<div class="pw-flow">发送 <code>${payload}</code> → 回环 → 收到 ${short?7:8} 字节</div>`,
          result: short ? '行未收全' : 'POS=258',
          note: short ? '0.2 秒后只拿到 7 字节。位置看似完整，程序仍不能确认记录到这里就结束。' : '第 8 个字节是换行符。收到它就能结束本次读取。',
          code: `import serial

with serial.serial_for_url("loop://", timeout=0.2) as port:
    port.write(b"${payload}")
    line = port.read_until(b"\\n")

if line.endswith(b"\\n"):
    print(line.decode("ascii").strip())
else:
    print("行未收全")`
        };
      },
      doc:'https://pyserial.readthedocs.io/en/latest/url_handlers.html'
    },
    {
      name:'python-can', pkg:'python-can', label:'收发 CAN 帧',
      title:'核对 CAN 帧的标识符与数据字节',
      intro:'python-can 是控制器局域网（CAN）的通信库。两个虚拟接口在同一进程中相互收发。固定帧标识符为十六进制 0x123，只改两个数据字节的顺序。',
      options:['发 02 01','发 01 02'],
      explain:'Bus 打开通信接口。Message 定义一帧，arbitration_id 是标识符，data 是原始数据。send 发出，recv 最多等一秒。hex 把数字或字节显示成十六进制。',
      boundary:'收到了正确的字节，还需要信号定义才能换算出位置。下面的 cantools 示例会用同样两个字节解码。虚拟接口没有模拟真实总线上的仲裁和电气故障。',
      example(swap) {
        return {
          graphic: `<div class="pw-flow">发送端 → 虚拟 CAN → 接收端 <code>${bytes(swap)}</code></div>`,
          result: '0x123 '+bytes(swap),
          note:'第一列是帧标识符，后面是两个数据字节。交换顺序只改变数据部分。',
          code: `import can

with can.Bus(interface="virtual", channel="lab", ignore_config=True) as tx, \\
     can.Bus(interface="virtual", channel="lab", ignore_config=True) as rx:
    frame = can.Message(
        arbitration_id=0x123,
        is_extended_id=False,
        data=bytes.fromhex("${bytes(swap)}"))
    tx.send(frame)
    msg = rx.recv(timeout=1)
    if msg is None:
        raise TimeoutError("未收到帧")
    print(hex(msg.arbitration_id), msg.data.hex(" "))`
        };
      },
      doc:'https://python-can.readthedocs.io/en/stable/interfaces/virtual.html'
    },
    {
      name:'cantools', pkg:'cantools', label:'解码信号',
      title:'交换小端字节后，位置计数从 258 变成 513',
      intro:'cantools 是 CAN 数据库解析库。数据库文件（DBC）规定每个信号占哪些位、字节顺序和单位。本例约定低字节在前。收到 02 01 时，计数为 2 + 1 × 256 = 258。换成 01 02 后，高字节变为 2，计数为 1 + 2 × 256 = 513。',
      options:['解码 02 01','解码 01 02'],
      explain:'BO_ 描述帧，291 就是十六进制 0x123。SG_ 定义信号，0|16@1+ 表示从第 0 位起取 16 位小端无符号数，(1,0) 表示乘 1 再加 0。decode_message 按这些约定解读两个字节。',
      boundary:'同一组字节套错定义也可能得到看似正常的数。这里是自拟的两字节格式，实际设备要使用与其固件匹配的协议说明或数据库。',
      example(swap) {
        return {
          graphic: `<div class="pw-flow"><code>${bytes(swap)}</code> → ${swap?'1 + 2':'2 + 1'} × 256 → ${count(swap)}</div>`,
          result:'位置 '+count(swap),
          note:swap?'第二个字节现在是 02，它对计数贡献了 512。':'原始字节按十六进制显示，程序输出十进制计数。第二个字节贡献了 256。',
          code: `import cantools

dbc = """
BO_ 291 Encoder: 2 MCU
 SG_ Position : 0|16@1+ (1,0) [0|65535] "count" PC
"""
db = cantools.database.load_string(dbc, database_format="dbc")
data = bytes.fromhex("${bytes(swap)}")
decoded = db.decode_message(0x123, data)
print("位置", decoded["Position"])`
        };
      },
      doc:'https://cantools.readthedocs.io/en/latest/'
    },
    {
      group:'做测试、做界面', name:'pytest', pkg:'pytest', label:'自动验收',
      title:'用自动化测试逐项检查采样间隔',
      intro:'pytest 是自动化测试框架。把“相邻两次记录都相隔 250 微秒”写成一条可以重复执行的规则。删掉 500 微秒这一条记录，下一次比较就会读到 750 − 250 = 500 微秒，触发失败。',
      options:['完整记录','制造失败'],
      explain:'pytest 会运行以 test_ 开头的测试函数。zip 把相邻两个时间配成一对。assert 后的条件为假时，测试失败，并报告导致失败的那一对。',
      boundary:'这只是固定周期的理想回放。真实日志若存在计时误差，先根据设备要求给出允许的偏差范围，再修改判定条件。',
      example(missing) {
        const ts = times(missing);
        return {
          graphic: timeline(ts), result: missing?'1 failed · 250 -> 750 us':'1 passed',
          note:missing?'预期中的失败。750 − 250 = 500，已经超过规则要求的 250 μs。恢复记录后再跑一次。':'四个间隔都通过检查。这里只有一个测试函数，所以报告一项通过。',
          code: `def test_period():
    t = ${sequence(ts)}
    for a, b in zip(t, t[1:]):
        assert b - a == 250, f"{a} -> {b} us"`
        };
      },
      doc:'https://docs.pytest.org/en/stable/getting-started.html'
    },
    {
      name:'PySide6', pkg:'PySide6', label:'做桌面窗口',
      title:'用按钮点击事件更新位置读数',
      intro:'PySide6 让 Python 调用 Qt 桌面界面框架。在上位机，也就是连接设备的电脑上，可以用它显示位置、放置按钮。这里先用两个固定读数代替真实编码器。',
      options:['刚打开窗口','点击按钮后'],
      explain:'QApplication 管理图形程序。QPushButton 创建按钮，clicked.connect 把点击事件连到一个函数。app.exec() 让窗口持续接收用户操作。下载的程序会从初始值开始，点一下就能切换。',
      boundary:'运行需要桌面环境。实际接入串口时，长时间等待数据会使界面卡住，需要让采集与界面刷新分开。',
      example(clicked) {
        return {
          graphic: `<div class="pw-window">编码器读数<span>位置 ${count(clicked)}</span></div>`,
          result: '按钮文字为「位置 '+count(clicked)+'」',
          note:clicked?'点击触发了回调，程序改写同一个按钮的文字。再点一次可以回到 258。':'窗口一开始显示 258。切到点击后的状态，观察文字变化。',
          code: `from PySide6.QtWidgets import QApplication, QPushButton

app = QApplication([])
button = QPushButton("位置 258")
button.setWindowTitle("编码器读数")

def toggle():
    if button.text() == "位置 258":
        button.setText("位置 513")
    else:
        button.setText("位置 258")

button.clicked.connect(toggle)
button.resize(240, 80)
button.show()
app.exec()`
        };
      },
      doc:'https://doc.qt.io/qtforpython-6/tutorials/basictutorial/widgets.html'
    }
  ];

  const key = item => 'py-' + item.pkg.toLowerCase();
  // 工程阶段和初学顺序分离。已有日志的读者可以直接进入分析，不必先买设备。
  // 每个工具给出一种工程方法和具体练习。周次锚点只负责跳转，进度仍由读者自评。
  const methods = {
    numpy:['参考模型与逐点比对','先在电脑上用浮点数算出一列参考结果，再把同样的输入交给单片机。找到第一个超出容差的位置，逐步核对缩放、取整和溢出。','7-2','冻结一组参考答案'],
    matplotlib:['探索性数据分析','判定原因前，先画原始数据，看分布、异常点和时间关系。下一次标定时，试着把“预测减实测”的残差对输入作图。弯曲趋势提示可能需要换模型。','5-6','用残差图检查标定'],
    pandas:['数据质量检查与追溯','先明确一行对应一次采样或一次收包，再用设备号和帧号关联两份日志。缺行、空值、重复和乱序需要分开统计，才能回到最早出现差异的一侧。','12-1','约定跨场景记录格式'],
    scipy:['离线原型与对照实验','固定采样率和输入，分别跑两种滤波器。用静止段量噪声，用跳变段量延迟。两个条件都满足后，再考虑移植和计算成本。','4-2','比较滤波的平滑度与延迟'],
    pyserial:['接口测试与故障注入','先约定报文结束标记，再分别模拟分两次送达、漏掉结束符和推迟响应。超时后再送一条完整数据，核对接收结果。回环只能验证电脑端逻辑。','8-4','让超时发生在关键时刻'],
    'python-can':['记录与回放','把原始报文连同时间和方向保存下来，让两版接收程序读取同一批输入。先比较识别到的帧，再比较解码值。虚拟总线无法证明真实总线的时序。','12-3','按事务编号核对回送'],
    cantools:['按协议做一致性测试','先用协议说明中的例子手算一个已知答案，再喂给解码器。调换高低字节，让测试证明它能发现错误。只用同一套定义自编自解，可能两边一起出错。','2-6','把参数读写变成回归用例'],
    pytest:['自动回归与边界测试','每修复一次问题，就留下能触发它的最小输入、预期输出和失败条件。以后改动程序时连旧问题一起重测，防止同样的故障再次出现。','12-4','缩减并保存失败用例'],
    PySide6:['事件驱动与职责分离','数据到达时更新记录，绘图时只读最新快照，导出时使用完整记录。故意降低界面刷新频率，核对后台采样间隔和记录总数，排查界面造成的采集阻塞。','2-5','为显示和归档选不同策略']
  };
  const route = [
    ['采集','留下原始帧',['pyserial','python-can']],
    ['解码与整理','得到带单位的表',['cantools','pandas']],
    ['数值分析','求间隔、试滤波',['numpy','scipy']],
    ['复核与验收','找异常、写断言',['matplotlib','pytest']],
    ['工具交付','给同事用的窗口',['PySide6']]
  ];
  const roadmap=document.querySelector('.pw-route');
  roadmap.innerHTML=route.map(([label,task,items],j)=>{
    const links=items.map(pkg=>{
      const item=tools.find(t=>t.pkg===pkg);
      return '<a href="#'+key(item)+'">'+item.name+'</a>';
    }).join('');
    return '<div><b>0'+(j+1)+'　'+label+'</b><span>'+task+'</span>'+links+'</div>';
  }).join('');
  // 切换时保留时间轴的比例。两个异常样本使用相同的时间戳，唯一改变的是设备帧号。
  const cases=[
    [[41,42,43,44,45], '四个间隔都是 250 μs', '每次编号也只增加 1。点「少了 43 号」，对照相邻的时间差和帧号差。'],
    [[41,42,44,45], '间隔 500 μs，帧号从 42 跳到 44', '先找第 43 帧。若发送端有、接收端没有，检查传输。若两端都有，再查写文件的环节。现在换成「帧号连续」。'],
    [[41,42,43,44], '间隔仍是 500 μs，帧号只加了 1', '先查采样任务的实际触发时间，再核对时间戳的写入位置。若帧号由电脑收包后才生成，也不能据此排除传输丢失。']
  ];
  const compare=document.getElementById('python-compare');
  function compareFrames(i){
    const [ids,result,why]=cases[i];
    const t=times(i!==0);
    compare.querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    compare.querySelector('.pw-track').innerHTML='<div class="pw-samples">'+
      t.map((v,j)=>'<span style="grid-column:'+(v/250+1)+'"><b>#'+ids[j]+'</b><i></i>'+v+'</span>').join('')+
      (i?'<em>500 μs</em>':'')+'</div><small>采样时刻（μs）</small>';
    compare.querySelector('.pw-interp').innerHTML='<strong>'+result+'</strong><p>'+why+'</p>';
  }
  compare.querySelectorAll('button').forEach((b,i)=>b.addEventListener('click',()=>compareFrames(i)));
  compareFrames(0);

  // 能力示例先给一个完整解释，按需展开其余接口，所有链接均来自随站数据。
  function guideView(item,i){
    const [method,reason,day,task]=methods[item.pkg];
    const g=window.RiverPythonGuide[item.pkg];
    const markup=g.skills.map(([name,api,why],j)=>
      '<details'+(j?'':' open')+'><summary><b>'+name+'</b><code></code></summary><p></p><div class="pw-try">离线练习　·　开始学习.cmd　→　'+(i+1)+'　→　A'+(j+1)+'</div></details>').join('');
    return '<div class="pw-method"><strong>工程方法　·　'+method+'</strong><p>'+reason+'</p><a href="#course-'+day+'">第 '+day.split('-')[0]+' 周　'+task+' →</a></div>'+
      '<div class="pw-capabilities"><h4>'+item.name+' 的常用接口与适用场景</h4><p>'+g.choice+'</p>'+
      '<div class="pw-skills">'+markup+'</div><small>点开一行看输入、结果和练习编号。下方实验可以直接切换数据。</small></div>';
  }
  function transferView(item){
    const g=window.RiverPythonGuide[item.pkg];
    return '<div class="pw-transfer"><h4>从这一步走向下一个实验</h4><dl>'+
      [['输入',g.input],['输出',g.output],['下一步',g.next],['换个场景',g.transfer]].map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl><details><summary>查阅 '+item.name+' 官方资料</summary>'+g.docs.map(([label,url])=>'<a target="_blank" rel="noopener" href="'+url+'">'+label+' ↗</a>').join('')+'</details></div>';
  }

  const groups = tools.filter(t => t.group);
  host.innerHTML = `<div class="pw-rail"><nav aria-label="按任务选 Python 工具"></nav></div>
    <label class="pw-mobile">选择要解决的问题<select></select></label>
    <div class="pw-pages"></div>`;
  const menu = host.querySelector('nav'), chooser = host.querySelector('select');
  let group;
  // 稳定容器仅创建一次。切换参数只刷新当前例子的绘图和代码，保留反馈、焦点和其他例子的状态。
  /** 给这九个短示例中的字符串、数值和关键字上色。只用文本节点，保留缩进与换行，
   * 屏幕读到的、复制的和下载的代码取自同一个示例。 */
  function illustrateCode(node,code){
    const pattern=/(?:[fb]?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|#[^\n]*|\b(?:from|import|as|def|assert|for|in|if|print|with|True|False|None|return)\b|\b(?:0x[\dA-Fa-f]+|\d+(?:\.\d+)?)\b/g;
    let start=0;
    node.replaceChildren();
    for(const match of code.matchAll(pattern)){
      const token=match[0],span=document.createElement('span');
      span.className='pw-'+(/^#/.test(token)?'comment':/^[fb]?["']/.test(token)?'string':/^\d/.test(token)?'num':'word');
      span.textContent=token;
      node.append(code.slice(start,match.index),span);
      start=match.index+token.length;
    }
    node.append(code.slice(start));
  }

  tools.forEach((item,i) => {
    if (item.group) {
      const title = document.createElement('strong');
      title.textContent = '0'+(groups.indexOf(item)+1)+'　'+item.group;
      menu.append(title);
      group = document.createElement('optgroup');
      group.label = item.group;
      chooser.append(group);
    }
    const id = key(item);
    const link = document.createElement('a');
    link.href = '#'+id;
    link.innerHTML = `<b>${item.name}</b><span>${item.label}</span>`;
    menu.append(link);
    group.append(new Option(item.label+' · '+item.name,id));
    const page = document.createElement('div');
    page.className = 'pw-page';
    page.id = id;
    page.dataset.studyTitle = item.name+' · '+item.title;
    const test = item.pkg === 'pytest';
    const filename = (test?'test_period':'demo_'+id.slice(3).replace('-','_'))+'.py';
    const g=window.RiverPythonGuide[item.pkg];
    const next = tools[i+1];
    page.innerHTML = `<div class="pw-number"><b>${item.name}　·　${g.type}</b><a href="#python-methods">工程流程　/　${g.stage} ↑</a></div>
      <p class="pw-purpose">${g.purpose}</p>
      ${guideView(item,i)}
      <h3 id="${id}-example">${item.title}</h3>
      <p>${item.intro}</p>
      <div class="pw-lab">
        <div class="pw-options" role="group" aria-label="${item.name} 示例输入">
          ${item.options.map(option=>`<button type="button">${option}</button>`).join('')}
        </div>
        <div class="pw-picture"></div>
        <div class="pw-answer" aria-live="polite" aria-atomic="true">
          <strong></strong><p></p>
        </div>
      </div>
      <div class="pw-codebar"><b>Python 示例</b><button type="button" aria-live="polite">复制代码</button><a download="${filename}" title="下载 ${filename}">下载 .py ↓</a></div>
      <pre><code></code></pre>
      <p>${item.explain}</p>
      <div class="pw-run">
        <div class="pw-run-heading"><h4>在 Windows 运行这段代码</h4><a class="pw-get" hidden href="river-python-windows-x64.zip" download>下载离线包 ↓</a></div>
        <p class="pw-run-index">完整解压后，双击 <b>开始学习.cmd</b>。输入 <b>${i+1}</b> 选择 ${item.name}，再输入 <b class="pw-state">1</b> 复现「<span class="pw-input"></span>」。<span class="pw-expect"></span></p>
        <div class="pw-from"><a href="https://pypi.org/project/${item.pkg}/" class="pw-version" target="_blank" rel="noopener">${item.name} 发布页 ↗</a><a href="#python-environment">整包出处与校验 ↑</a></div>
        <details class="pw-setup">
          <summary>已有 Python 环境，或想修改代码</summary>
          <p class="pw-run-index">用记事本编辑包内 <code class="pw-example"></code>，保存后重新从菜单运行。先备份原例，方便对照。</p>
          <p>已有安装了 ${item.name} 的 Python 3 环境时，也可只下载上方 .py 文件。在文件所在目录的命令提示符运行下方命令。这里假设你用 <code>python</code> 启动该环境。</p>
          <pre>python ${test?'-m pytest -q ':''}${filename}</pre>
          <p>自己维护环境的读者可查阅 <a href="https://packaging.python.org/en/latest/tutorials/installing-packages/" target="_blank" rel="noopener">Python 官方安装说明 ↗</a>。</p>
        </details>
      </div>
      ${transferView(item)}
      <p class="pw-limit"><b>再想一步</b>　${item.boundary}</p>
      <div class="pw-bottom">
        <a href="${item.doc}">${item.name} 官方文档 ↗</a>
        ${next?`<a href="#${key(next)}">接着学 · ${next.label} →</a>`:'<a href="#regression">接着做回归测试 →</a>'}
      </div>`;
    page.querySelectorAll('.pw-skills details').forEach((row,j)=>{
      // 保留小于号、换行符等源码字符，函数片段不作 HTML 解释。
      const [,api,why]=g.skills[j];
      row.querySelector('code').textContent=api;
      row.querySelector('p').textContent=why;
    });
    host.querySelector('.pw-pages').append(page);
    const buttons = Array.from(page.querySelectorAll('.pw-options button'));
    const snippet=page.querySelector('pre code'),copy=page.querySelector('.pw-codebar button');
    let selected=-1,notice;
    copy.onclick=async()=>{
      const current=selected;
      try{
        await navigator.clipboard.writeText(snippet.textContent);
        if(selected!==current)return;
        copy.textContent='已复制 ✓';
      }catch{
        if(selected!==current)return;
        const range=document.createRange(),selection=window.getSelection();
        range.selectNodeContents(snippet);selection.removeAllRanges();selection.addRange(range);
        copy.textContent='请手动复制';
      }
      clearTimeout(notice);
      notice=setTimeout(()=>{copy.textContent='复制代码'},2600);
    };
    function show(index) {
      if(index===selected)return;
      const changed=selected>=0;
      selected=index;
      copy.textContent='复制代码';
      const {graphic, result, note, code} = item.example(index === 1);
      buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(n===index)));
      page.querySelector('.pw-picture').innerHTML = graphic;
      page.querySelector('.pw-answer strong').textContent = result;
      page.querySelector('.pw-answer p').textContent = note;
      illustrateCode(snippet,code);
      if(changed&&matchMedia('(prefers-reduced-motion:no-preference)').matches){
        page.querySelector('.pw-picture').animate?.([{opacity:.46,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
      }
      const expected = test?(index?'这次应该看到 1 failed，断言会指出 250 → 750 μs。':'这次应该看到 1 passed。'):
        item.pkg==='matplotlib'?'打开同一目录中的 wave.png，对照波峰。':
        item.pkg==='PySide6'?(index?'窗口出现后点一次按钮，再关闭窗口。':'读出初值，再关闭窗口。'):'把打印结果和图下的输出对照。';
      page.querySelector('.pw-state').textContent=index+1;
      page.querySelector('.pw-input').textContent=item.options[index];
      page.querySelector('.pw-expect').textContent=expected;
      page.querySelector('.pw-example').textContent='examples/'+item.pkg.toLowerCase().replace('-','_')+'_'+(index+1)+'.py';
      page.querySelector('.pw-codebar a[download]').href = 'data:text/plain;charset=utf-8,'+encodeURIComponent(code+'\n');
    }
    buttons.forEach((btn,n)=>btn.addEventListener('click',()=>show(n)));
    show(0);
  });

  // 在计划书的委托导航定位前先显示目标面板，浏览器返回和收藏链接走同一路径。
  function select(hash) {
    const dest = document.getElementById(hash.slice(1))?.closest('.pw-page');
    if (!dest && hash && hash !== '#python') return;
    const id = dest?.id || key(tools[0]);
    host.querySelectorAll('.pw-page').forEach(p=>p.hidden=p.id!==id);
    menu.querySelectorAll('a').forEach(a=>{
      if (a.hash === '#'+id) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
    roadmap.querySelectorAll('a').forEach(a=>{
      if(a.hash==='#'+id)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
    chooser.value = id;
  }
  // 预览保留完整离线环境。公开站只提供原创练习和准备程序，首次准备时由用户电脑从原厂取回依赖。
  // 本页仅请求本站清单和包头，不提前获取运行环境。
  async function connectKit(){
    const area=document.getElementById('python-environment');
    const fallback=()=>{
      document.querySelectorAll('.pw-get,.pw-kit-how,.pw-verify,.pw-run-index,.pw-try').forEach(a=>a.hidden=true);
      area.querySelector('.pw-no-kit').hidden=false;
    };
    try {
      const response=await fetch('python-offline.json',{cache:'no-cache'});
      if(!response.ok)throw Error();
      const meta=await response.json();
      if(meta.file!=='river-python-windows-x64.zip'||!/^[a-f0-9]{64}$/i.test(meta.sha256))throw Error();
      const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
      const info=local?meta:meta.starter;
      if(!info||(!local&&info.file!=='river-python-starter.zip')||!/^[\da-f]{64}$/i.test(info.sha256))return fallback();
      const head=await fetch(info.file,{method:'HEAD',cache:'no-cache'});
      if(!head.ok||Number(head.headers.get('Content-Length'))!==info.size)throw Error();
      const size=info.size<1e6?Math.ceil(info.size/1000)+' KB':(info.size/1e6).toFixed(1)+' MB';
      const digest=area.querySelector('.pw-digest');
      digest.textContent=info.sha256.toUpperCase();
      area.querySelector('.pw-kit-how').hidden=area.querySelector('.pw-verify').hidden=false;
      if(local)area.querySelector('.pw-kit-main strong').textContent='Windows 离线练习包';
      area.querySelector('.pw-verify summary').textContent='展开看版本和校验方法　·　解压约 '+Math.ceil(meta.unpacked/1e6)+' MB';
      if(!local){
        const amount=Math.ceil(meta.packages.reduce((n,x)=>n+x.size,0)/1e6);
        area.querySelector('.pw-kit-main strong').textContent='Windows 练习包';
        area.querySelector('.pw-kit-how').textContent='全部解压，进入 RIVER 文件夹，双击「开始学习.cmd」。首次运行需联网，从 Python 官网和 PyPI 获取约 '+amount+' MB 的文件并核对校验值。准备好后可离线练习，输入 0 看三组记录的对照图，输入 1 从 NumPy 开始。';
        area.querySelector('.pw-verify summary').textContent='查看练习包内容、原厂版本与校验方法';
        area.querySelector('.pw-verify p').textContent='站内压缩包提供练习源码、模拟数据、启动程序和原厂清单。首次准备会在练习目录中放置 Python 和配套软件包，无需修改系统 Python。可运行 18 个基础示例、49 个功能练习和配套工程脚本。';
        digest.nextElementSibling.textContent='(Get-FileHash .\\'+info.file+' -Algorithm SHA256).Hash';
        document.querySelectorAll('.pw-run-heading + .pw-run-index').forEach(el=>el.prepend('首次需联网准备环境。'));
      }
      document.querySelectorAll('.pw-get').forEach(a=>{
        a.hidden=false;
        a.href=info.file;
        a.textContent=(!local?'下载练习包':a.closest('.pw-page')?'下载离线包':'下载完整环境')+'　'+size+' ↓';
      });
      tools.forEach(item=>{
        const info=meta.packages.find(p=>p.name.toLowerCase()===(item.pkg==='PySide6'?'pyside6-essentials':item.pkg.toLowerCase()));
        if(!info||!info.project.startsWith('https://pypi.org/project/'))return;
        const a=document.querySelector('#'+key(item)+' .pw-version');
        a.href=info.project;
        a.textContent=info.name+' '+info.version+' 原件 ↗';
      });
    }catch{fallback()}
  }
  // 首次进入这一章才检查离线包，避免其他站点的读者发起多余请求。
  let connected=false;
  function checkKit(){
    if(connected)return;
    connected=true;
    connectKit();
  }
  // 课内选做练习与工具课使用同一份来源校验，只有展开下载说明才请求包头。
  document.addEventListener('river-request-python-kit',checkKit);
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(x=>x.isIntersecting)){checkKit();observer.disconnect()}
    },{rootMargin:'500px'});
    observer.observe(document.getElementById('python'));
  }else checkKit();
  select('');
  select(location.hash);
  // 走与桌面相同的站内链接，保留进入 Python 工具课前的日任务。
  chooser.onchange = () => { menu.querySelector('a[href="#'+chooser.value+'"]').click(); };
  window.addEventListener('hashchange',()=>select(location.hash));
  document.addEventListener('click',event=>{
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) select(anchor.hash);
  },true);

  // 每周给一组独立的手算题。展开答案只影响示教，不会勾选整周，也不会覆盖用户的实验结论。
  const questions = [
    ['五个时间戳', '一组记录为 0、250、500、750、1000 μs。删掉 500 μs 这一行后，平均间隔变成多少？', '四个点只剩三个间隔，分别是 250、500、250 μs。总时长仍为 1000 μs，平均间隔约 333.3 μs。均值无法告诉你缺口在哪里，所以还要逐个看相邻差。', 'py-numpy','用 NumPy 验算'],
    ['写入越界值', '模拟对象允许写入 1～100 的整数，约定超范围就拒绝。原值 20，依次写 100 和 101。最后应该读到多少？','应读到 100。第一次写入已经生效，第二次被拒绝后要保留上一次合法值。只收到错误应答还不够，必须再读一次。最后恢复原值 20。实际范围和拒绝规则要查设备说明。','py-pytest','学会写自动检查'],
    ['位置数据的帧龄', '假设从站每毫秒采一次。位置在 0 μs 采集、250 μs 发布、800 μs 锁存，主站到 900 μs 才读完。就算校验正确，位置有多旧？','数据年龄从采集算起，等于 900 − 0 = 900 μs。锁存到读完只用 100 μs。当物体以 1 m/s 匀速前进，这 900 μs 对应 0.9 mm 位移。校验只检查位流，无法说明新旧。','biss-lab','做帧校验实验'],
    ['分离线缆影响', '两根线分别为 2 m 和 12 m，实测同一对边沿间隔为 300 ns 和 400 ns。假设设备等待时间不变，信号往返走同一长度。每米单程多耗时多久？','总增加 100 ns，往返共多走 20 m，所以单程每米约 5 ns。两次测量相减消掉了固定等待时间。若设备处理时刻也变了，这种算法就混入了其他延迟。'],
    ['频谱格号与频率', '采样率 1000 Hz，共 200 个等间隔样本。从直流的第 0 格算起，第 10 格对应多少赫兹？','相邻频点相距 1000 ÷ 200 = 5 Hz，第 10 格就是 50 Hz。把真实采样长度加到 400 点，同一频率应移到第 20 格。仅凭峰值接近 50 Hz 还无法判断干扰来源。'],
    ['跨过 90% 阈值', '每毫秒采一次，从 0 跳到 100。四点滑动平均的历史输入都是 0。从第一个 100 到达时开始计时，多久达到 90？','四次得到 25、50、75、100。第一个结果在 0 ms，第一次达到或超过 90 在 3 ms。增大窗口会把旧样本保留更久。','py-scipy','换两种窗口比较'],
    ['留一个点验证', '原始读数 10、110 分别对应参考值 0、100。用两点连成直线。另一个未参与拟合的点，读数 62、参考值 50，补偿后误差多大？','斜率为 100 ÷ 100 = 1，截距为 −10。读数 62 校成 52，比参考值高 2。两个标定点都能对上，仍需要独立样本检查区间内部。'],
    ['角度跨零', '间隔 10 ms 的两个角度是 359° 和 1°。假设其间转过不到半圈，方向与转速是多少？','直接相减是 −358°，加一圈得 +2°。转速为 2 ÷ 360 ÷ 0.01 × 60 ≈ 33.33 rpm，正转。如果两次采样间可能转过半圈，就不能只凭这两个值判方向。','practice','回放原始计数'],
    ['先算再测', '传感器给出 0.50 V，理想放大器增益为 3，没有额外偏置。12 位转换器参考电压为 3.0 V，应读到多少？','放大后是 1.50 V，刚好为满量程的一半。按理想单极性 4096 级模型约为 2048 码。若结果接近 1024，先测放大器输出和参考电压，再看软件换算。'],
    ['最坏情况', '一次触发后 8 μs 才进入处理函数，函数执行 36 μs，触发周期是 50 μs。若下一次入口延迟增加 10 μs，还来得及吗？','原来用时 44 μs，还余 6 μs。再多等 10 μs 就要 54 μs，超出周期 4 μs。若任务要求下次触发前完成，入口等待和执行时间都要算上。'],
    ['写到一半掉电', '假设采用双份参数，只有写完、校验通过且有提交标记的副本才有效。旧版 7 完整，新版 8 缺提交标记，重启读哪一份？','先按有效性筛选，再比较版本。此时只能用版本 7。模拟补完版本 8 并提交后重启，应改用版本 8。把两次启动的选择和原因都写进日志。'],
    ['故意让一次验证失败', '模拟转速基准为 100 rpm，允许绝对误差不超过 2 rpm。三次回放得到 98、102、103 rpm。报告至少要指出哪一次失败？','前两次恰好在边界，第三次超出 1 rpm，实际误差为 +3 rpm。报告应能定位到第三条输入，并记录版本和判定条件。修复后既重放原始样本，也保留故意越界的反例。','py-pytest','把判断写成测试']
  ];
  questions.forEach(([title,question,answer,anchor,label],i)=>{
    const week = document.getElementById('week-'+(i+1));
    if (!week) return;
    week.dataset.studyTitle = '原练习 '+(i+1)+' · '+week.querySelector('h3').textContent;
    const block = document.createElement('section');
    block.className = 'pw-question';
    block.innerHTML = `<b>先算一遍　·　${title}</b><p>${question}</p>
      <button type="button" aria-controls="pw-answer-${i+1}" aria-expanded="false">看推导 ↓</button>
      ${anchor?`<a href="#${anchor}">${label} ↗</a>`:''}
      <p id="pw-answer-${i+1}" hidden>${answer}</p>`;
    const reveal = block.querySelector('button'), solution = block.querySelector('p[hidden]');
    reveal.onclick = ()=>{
      solution.hidden = !solution.hidden;
      reveal.setAttribute('aria-expanded',String(!solution.hidden));
      reveal.textContent = solution.hidden ? '看推导 ↓' : '收起推导 ↑';
    };
    week.querySelector('details').prepend(block);
  });
})();
