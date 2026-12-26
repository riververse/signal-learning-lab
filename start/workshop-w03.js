/* 第三周 · 从两种解释相互冲突的合成记录里，找出还需要做的那一次测量。
 * 浏览器与课内 Python 使用相同的有限和。只算几个频点，让人能核对每一项的来历。 */
(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const samples = (n, f) => Array.from({length:n}, (_, i) => f(i));
  const round = (x, places = 3) => Number(x.toFixed(places));

  // 每个样本带上自己的参考相位和权重。归一化按有效权重和，补零不参与。
  // 数值是单频投影的模。离开整周期、等间隔条件后，它不再保证等于原正弦的峰值。
  function projection(rows) {
    let s = 0, c = 0, weight = 0;
    for (const [value, phase, w = 1] of rows) {
      s += w * value * Math.sin(phase);
      c += w * value * Math.cos(phase);
      weight += w;
    }
    return {s, c, amplitude:2 * Math.hypot(s, c) / weight};
  }

  Object.assign(window.RiverWorkshops ||= {}, {
    'course-3-1': {
      title:'两条波形完全重合，触发点也有功劳吗？',
      intro:'先把采样率锁在 1024 Hz。用同一个起始相角分别合成 80 Hz 和 944 Hz 的余弦，峰值都为 1 V。0° 表示从最高点开录，90° 表示从过零下降处开录。图中每一点都是高频读数减低频读数，从第 0 拍画到第 32 拍。先猜相减后会不会一直为零。',
      axis:'起始相角', unit:'°', steps:[0, 30, 45, 90], initial:0,
      draw(deg) {
        const phi = deg * tau / 360;
        const residual = samples(33, n => round(
          Math.cos(tau * 944 * n / 1024 + phi) - Math.cos(tau * 80 * n / 1024 + phi), 6));
        const peak = round(Math.max(...residual.map(Math.abs)));
        return {
          label:'最大绝对差', value:peak + ' V', kind:'wave', line:residual, axisUnit:'V',
          math:`每拍 80 Hz 前进 28.125°，944 Hz 前进 331.875°，等效于倒退 28.125°。第 16 拍正好走了 450°。两路相减为 cos(${deg}°−450°) − cos(${deg}°+450°) = 2 sin(${deg}°) ≈ ${peak} V。`,
          explain:deg === 0
            ? '从峰顶往左或往右走同样的角度，余弦高度相同。换到 30°，在第 16 拍读出两路相差多少。'
            : '起点偏离峰顶后，正走和倒走会读到不同的高度。差值波形出现了，两个单边幅度谱的峰却仍都在 80 Hz。若触发相位未知，给其中一路取相反初相，又能逐点重合。'
        };
      },
      insight:'排查现场的未知源时，先写出两个候选在第二档时钟下各会落在哪里。864 Hz 仍会让二者折到 80 Hz。选 1200 Hz 则能得到 80 和 256 Hz 两种预言。只要振源稳定，这个判别就不需要两次采集从相同相位开始。',
      lang:'Python 3',
      code:`from math import cos, radians, tau

for deg in (0, 30, 45, 90):
    def read(f, n):
        return cos(tau * f * n / 1024 + radians(deg))
    d = [read(944, n) - read(80, n) for n in range(33)]
    print(deg, round(d[16], 3), round(max(map(abs, d)), 3))`,
      quiz:{
        prompt:'同一稳定振源只有 75 Hz 或 925 Hz 两种可能。先用 1000 Hz 采样看到 75 Hz。哪一项能在初相未知时区分它们？',
        choices:['同一档时钟多录十秒','换到 850 Hz 看峰位','换到 1200 Hz 看峰位'], correct:2,
        feedback:['记录加长仍会得到相同的折回频率。','925 − 850 = 75 Hz，这一档的两个预言仍然相同。','1200 − 925 = 275 Hz，而 75 Hz 仍留在原位。留出足够分辨两个峰位的记录长度即可。'],
        back:'workshop'
      }
    },
    'course-3-2': {
      title:'为什么把一串乘积加起来，再乘 2 除以点数？',
      intro:'沿用 1024 Hz 采样的 80 Hz 信号。取 256 点，减去 2 V 直流，剩下峰值 100 mV 的正弦。把每个读数分别乘以同频的标准正弦和余弦，再各自求和。两把尺相差四分之一圈。拖动起始相角，看看一把尺读到零时，另一把尺读到了什么。',
      axis:'起始相角', unit:'°', steps:[0, 30, 45, 60, 90], initial:1,
      draw(deg) {
        const p = projection(samples(256, n => {
          const a = tau * 80 * n / 1024;
          return [100 * Math.sin(a + deg * tau / 360), a];
        }));
        const s = round(p.s / 128, 2), c = round(p.c / 128, 2);
        return {
          label:'合成峰值', value:round(p.amplitude, 2) + ' mV', kind:'bar', axisUnit:'mV', cap:100,
          lines:[['正弦', s], ['余弦', c], ['合成', round(p.amplitude, 2)]],
          math:`256 点里有 20 整圈。正弦平方与余弦平方相加恒为 1，两者平均各占一半。正弦与余弦相乘则正负抵消。正弦方向的和 ${round(p.s, 2)} mV 除以 128 得 ${s} mV。余弦方向同理得 ${c} mV。两者平方和开根约为 100 mV。`,
          explain:deg === 90
            ? '此时输入恰好是余弦。若只算正弦方向，你会报告振动消失。两路的合成长度仍是 100 mV。'
            : '把两路读数看成互相垂直的坐标，改变开录时刻只会转动这个向量。常规未归一化的傅里叶变换把两路存进同一个复数，取模再乘 2/256 就得到同一长度。'
        };
      },
      insight:'验算自己的单边谱时，同时喂入已知偏置和整周期正弦。若 2 V 偏置被报成 4 V，先查是否把直流也翻了倍。直流和偶数点变换的半采样率那一格都只有自己，不能套用中间格的双倍系数。',
      lang:'Python 3',
      code:`from math import cos, sin, hypot, radians, tau

N = 256
angles = [tau * 80 * n / 1024 for n in range(N)]
for deg in (0, 30, 45, 60, 90):
    x = [100 * sin(a + radians(deg)) for a in angles]  # mV
    s = 2 * sum(v * sin(a) for v, a in zip(x, angles)) / N
    c = 2 * sum(v * cos(a) for v, a in zip(x, angles)) / N
    print(deg, round(s, 2), round(c, 2), round(hypot(s, c), 2))`,
      quiz:{
        prompt:'换成 512 点，目标频率仍对准中间格。两路尚未归一化的乘积和分别为 7680 和 −10240 mV，振动峰值是多少？',
        choices:['25 mV','50 mV','70 mV'], correct:1,
        feedback:['两路合成是 12800 mV。除以 512 只取到了实信号对称频谱的一半。','各除以 256 得到 30 和 −40 mV。负号反映方向，合成长度为 50 mV。','把两个绝对值直接相加等于沿两轴绕行，要求的是从原点到终点的直线距离。'],
        back:'workshop'
      }
    },
    'course-3-3': {
      title:'先关掉第二个振源，量一量第一根峰有多宽',
      intro:'只输入 80.5 Hz、峰值 1 V 的正弦。每秒取 1024 点，用周期型汉宁窗让记录两端逐渐变轻，随后补零到 4096 点。所有档位都隔 0.25 Hz 读一次。观察 81 和 81.5 Hz 两处，那里没有输入，仪表会报多少？',
      axis:'真实记录', unit:'s', steps:[1, 2, 3, 4], initial:0,
      draw(seconds) {
        const n = seconds * 1024;
        const at = f => round(projection(samples(n, i => [
          Math.sin(tau * 80.5 * i / 1024), tau * f * i / 1024, (1 - Math.cos(tau * i / n)) / 2
        ])).amplitude * 1000, 1);
        const middle = at(81), right = at(81.5);
        return {
          label:'81.5 Hz 读数', value:right + ' mV', kind:'bar', axisUnit:'mV', cap:1000,
          lines:[['80.5 Hz', at(80.5)], ['81 Hz', middle], ['81.5 Hz', right]],
          math:`有效点数 ${n}，补 ${4096 - n} 个零。两端权重小，窗权之和只有 ${n / 2}，据此校正幅值。主峰到右侧首个零点约为 2 ÷ ${seconds} = ${round(2 / seconds)} Hz。相隔 1 Hz 处实际算得 ${right} mV。`,
          explain:seconds === 1
            ? '观察 81.5 Hz 这格。两频率每秒错开一整圈，原本可以互相抵消。加窗后中间半圈比两端更重，抵消不干净，单一振源就贡献了 500 mV。'
            : `81.5 Hz 正好落在该窗的一个零点，81 Hz 仍读到 ${middle} mV。注意网格一步都没变。增加真实时长，才让窗的主峰在频率轴上收窄。`
        };
      },
      insight:'假如要找 81.5 Hz、20 mV 的弱振动，先用单一强振源测出邻格残留，再加上弱源复测。把强源从 80.5 挪到 80.6 Hz 再试一次，检查结论是否依赖恰好落在零点。这个对照比单看峰顶是否尖锐更有用。',
      lang:'Python 3',
      code:`from math import sin, cos, tau, hypot

# 只算 4096 点网格上的三个位置，尾部零乘任何数都为零。
for seconds in (1, 2, 3, 4):
    N = 1024 * seconds
    w = [(1 - cos(tau * n / N)) / 2 for n in range(N)]
    y = [v * sin(tau * 80.5 * n / 1024) for n, v in enumerate(w)]
    def mv(f):
        a = [tau * f * n / 1024 for n in range(N)]
        s = sum(v * sin(t) for v, t in zip(y, a))
        c = sum(v * cos(t) for v, t in zip(y, a))
        return round(2000 * hypot(s, c) / sum(w), 1)
    print(seconds, mv(80.5), mv(81), mv(81.5))`,
      quiz:{
        prompt:'同样的窗，采样率升到 2048 Hz，实际只录 2048 点，补到 8192 点。主峰中心离右侧第一个零点约多远？',
        choices:['2 Hz','0.25 Hz','0.5 Hz'], correct:0,
        feedback:['真实时长为 1 秒，周期型汉宁窗的单侧首零距离约为 2 Hz。','2048 ÷ 8192 是显示格距。首零距离还要看真实时长和窗形。','把 8192 点全当成真实采样，才会误把时长算成 4 秒。'],
        back:'workshop'
      }
    },
    'course-3-4': {
      title:'只丢四行，为什么 1 V 的振动几乎消失？',
      intro:'原始记录是一秒钟的 128 Hz 正弦，每秒采 1024 点。第 510 号开始丢行。拿同一批剩余读数做两次计算，一次按原始采样号与 128 Hz 的正弦、余弦相乘，另一次把行号重新排紧。两次都只计算指定频率，避开频率网格变化的影响。',
      axis:'连续缺失', unit:'行', steps:[0, 1, 2, 4, 8], initial:3,
      draw(m) {
        const indices = samples(1024, i => i).filter(i => i < 510 || i >= 510 + m);
        const at = compact => round(1000 * projection(indices.map((n, i) =>
          [Math.sin(tau * n / 8), tau * (compact ? i : n) / 8])).amplitude, 2);
        const actual = at(false), compact = at(true);
        const why = {
          0:'两套行号完全相同。记住这条基线，再删四行。',
          1:'后段比参考波提前 45°，两段投影的方向开始分开。保留原时刻后仍有微小偏差，因为少掉的点也参与了原本的整周期求和。',
          2:'后段被转了四分之一圈。两段各约半伏，垂直相加约为 0.707 V。原来的正弦一直在振动。',
          4:'前后各剩 510 点，方向相反，投影几乎抵消。每段都有不完整的周期，所以还剩一点。若只看拼紧后的幅值，会误以为振源已经停了。',
          8:'恰好少了一整圈，这个频率看不出破绽。换成 64 Hz，同样的八行就差半圈。输入是否合法应由时间戳判断。'
        };
        return {
          label:'拼紧后投影', value:compact + ' mV', kind:'bar', axisUnit:'mV', cap:1000,
          lines:[['完整记录', 1000], ['原采样号', actual], ['重新编号', compact]],
          math:`每圈 1024 ÷ 128 = 8 点。原来的第 ${510 + m} 号被当成第 510 号，后半段相差 ${m} × 360° ÷ 8 = ${m * 45}°。用剩下的 ${indices.length} 点归一化，按原时刻算得 ${actual} mV。`,
          explain:why[m]
        };
      },
      insight:'保留原时刻的投影可用来排查某个已知频率，无法找回丢掉的波形。进入常规等间隔频谱分析前，先按时间戳断开，给每段重新计算时长和频率刻度。短到无法分开目标峰时，重新采集。',
      lang:'Python 3',
      code:`from math import tau, sin, cos, hypot

for missing in (0, 1, 2, 4, 8):
    keep = [n for n in range(1024) if not 510 <= n < 510 + missing]
    x = [sin(tau * n / 8) for n in keep]
    def mv(clock):
        s = sum(v * sin(tau * i / 8) for v, i in zip(x, clock))
        c = sum(v * cos(tau * i / 8) for v, i in zip(x, clock))
        return round(2000 * hypot(s, c) / len(x), 2)
    print(missing, mv(keep), mv(range(len(x))))`,
      quiz:{
        prompt:'采样率仍为 1024 Hz。记录中间少了两行，哪根谱线在重新编号后会出现前后相差半圈的风险？',
        choices:['64 Hz','256 Hz','128 Hz'], correct:1,
        feedback:['64 Hz 每圈 16 点，少两行只差 45°。','256 Hz 每圈 4 点，少两行就差 180°，前后段很可能互相抵消。','128 Hz 每圈 8 点，两行只占四分之一圈。'],
        back:'workshop'
      }
    },
    'course-3-5': {
      title:'加速段的谱峰变宽，继续延长记录会更清楚吗？',
      intro:'把两档稳速之间的升速过程也保存下来。假设转轴在 1 秒里从 600 匀加速到 900 转/分，振动每转出现两次。以中点 750 转/分为中心，左右各截一半时间。比较这段时间里振动扫过的频宽和不补零时的频率格距。',
      axis:'截取时长', unit:'ms', steps:[125, 250, 500, 1000], initial:2,
      draw(ms) {
        const span = ms / 1000, sweep = 10 * span, bin = 1 / span;
        const ratio = round(sweep / bin);
        return {
          label:'窗口内扫过', value:ratio + ' 格', kind:'bar', axisUnit:'Hz', cap:10,
          lines:[['扫频范围', sweep], ['每格间距', bin]],
          math:`每秒增加 300 转/分，二阶振动每秒升高 2 × 300 ÷ 60 = 10 Hz。窗中心为 25 Hz。${ms} ms 内从 ${25 - sweep / 2} 扫到 ${25 + sweep / 2} Hz，格距为 1 ÷ ${span} = ${bin} Hz。`,
          explain:ratio < 1
            ? '转速变化暂时小于一格，但网格也变粗了。若另有一根相距 1 Hz 的弱峰，不能靠这个短窗判定两者已经分开。'
            : '时间加倍，频率格距减半，振动扫过的范围却加倍，因此跨过的格数会变为四倍。即使振源只有一个，长窗里也可能看到一片宽峰。'
        };
      },
      insight:'这两个宽度只帮你选择初始窗长，不能直接预言谱峰宽度。可以先分段追踪峰位与同步转速，再把每段峰位除以每秒转数。若要让整个升速段的二阶振动对齐，可根据轴角把时间采样重排成等角度采样，再检查每转两次的分量。没有可靠转速参考时，先回到稳速复测。',
      lang:'Python 3',
      code:`# 每行打印窗口、首尾瞬时频率、格距、扫过格数。
def frequency(t):
    rpm = 600 + 300 * t
    return 2 * rpm / 60

for ms in (125, 250, 500, 1000):
    N = ms * 1024 // 1000
    T = N / 1024
    low = frequency(0.5 - T / 2)
    high = frequency(0.5 + T / 2)
    spacing = 1024 / N
    print(ms, low, high, spacing, round((high - low) / spacing, 3))`,
      quiz:{
        prompt:'改为每秒增加 120 转/分，追踪每转出现三次的振动。取 0.5 秒的窗，不补零。这段振动扫过多少格？',
        choices:['3 格','0.5 格','1.5 格'], correct:2,
        feedback:['3 是扫过的赫兹数，还要除以每格 2 Hz。','0.5 格对应一阶振动。目标每转重复三次。','三阶每秒升高 6 Hz，半秒扫过 3 Hz。每格 2 Hz，得到 1.5 格。'],
        back:'workshop'
      }
    },
    'course-3-6': {
      title:'把“换线后振动变大了”拆成两次公平比较',
      intro:'原来的转速和边沿记录分开采集，无法判断换线是否影响振动读数。现在另做一组合成复测。两档转速各用 1 m、5 m 线测一次，保持终端、安装、增益与窗长一致。在 600 转/分读 20 Hz，在 960 转/分读 32 Hz，比较同一个二阶分量的峰值。',
      axis:'高速长线峰值', unit:'mV', steps:[116, 120, 124, 144], initial:2,
      draw(longFast) {
        const slowDelta = 84 - 80, fastDelta = longFast - 120, diff = fastDelta - slowDelta;
        const signed = n => (n > 0 ? '+' : '') + n;
        return {
          label:'两档效应之差', value:signed(diff) + ' mV', kind:'bar', axisUnit:'mV', cap:150,
          lines:[['低速 1 m', 80], ['低速 5 m', 84], ['高速 1 m', 120], ['高速 5 m', longFast]],
          math:`直接跨档比较会多出 ${longFast} − 80 = ${longFast - 80} mV。固定转速后，低速换线相差 84 − 80 = 4 mV，高速相差 ${longFast} − 120 = ${fastDelta} mV。两次变化再相减，得到 ${diff} mV。`,
          explain:diff === 0
            ? '两次换线都增加 4 mV。跨档看到的 44 mV 中，40 mV 在短线条件下就存在。两档变化相同仍可能有共同偏移，也可能只是重复测量的波动。'
            : fastDelta < 0
              ? '低速增加，高速反而降低。把四次结果混在一起平均，正负变化会抵消。先检查接线顺序、温升和重复性，再讨论方向为何不同。'
              : fastDelta === 0
                ? '高速这次换线前后相同，低速仍相差 4 mV。每个条件只有一次读数，还不知道 4 mV 是否超出正常波动。'
                : '高速换线多了 24 mV，低速只多了 4 mV。优先复测高速条件。两次变化相差 20 mV，单凭这张表还无法定位到时钟边沿、接收错误或机械扰动。'
        };
      },
      insight:'下一轮在每档转速交替使用短线与长线，再交换先后顺序复测。每次把振动峰值、同次边沿时差、无效帧数和日志缺行数放在一行。先检查每个条件下的重复波动，再决定是否值得追到线路上。报告中分开写清本轮读数、能排除的解释和下一项对照。',
      lang:'Python 3',
      code:`# 键是转速，值按短线、长线排列，单位 mV。
for fast_long in (116, 120, 124, 144):
    trials = {600: (80, 84), 960: (120, fast_long)}
    changes = {rpm: b - a for rpm, (a, b) in trials.items()}
    print(fast_long, changes[600], changes[960],
          changes[960] - changes[600])`,
      quiz:{
        prompt:'另一轮复测，低速短线和长线分别为 70、76 mV，高速为 110、116 mV。哪句话适合写进本次报告？',
        choices:['两档换线都增加 6 mV，应复测波动','换线使读数增加 46 mV','两次变化相减为零，线长完全无影响'], correct:0,
        feedback:['先在同档转速内比较，两个差都是 6 mV。每组只有一次读数，接下来需要重复测量。','116 和 70 同时改变了转速与线长，无法单独估计换线的作用。','两次变化之差为零，说明这次观察到的变化相同。它们各自仍有 6 mV 的共同变化。'],
        back:'workshop'
      }
    }
  });
})();
