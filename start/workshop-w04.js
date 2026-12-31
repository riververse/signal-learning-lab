/* 第 4 周。六组独立的合成对照实验，时间均从第一个新样本开始，整链预算另列等待。
 * 每次切换参数都从同一初始状态重算。图上保留原精度，仅在面向读者的数字处舍入。 */
Object.assign(window.RiverWorkshops ||= {}, {
  'course-4-1': {
    title: '秤上一直在加料，五点平均会少报多少？',
    intro: '放上砝码能测出多久稳定，却回答不了何时关阀。现在改成连续加料，每 1 ms 进 0.1 g，开始前读数为零。第 0 拍读 0 g，第 8 拍真实质量已到 0.8 g。调大最新一拍的权重 w，观察滤波读数沿斜坡爬升的过程。曲线从第 0 拍画到第 8 拍。',
    axis: '当前权重', unit: '', steps: [0.2, 0.4, 0.6, 0.8, 1], initial: 0,
    draw(w) {
      const h = (1 - w) / 4;
      const line = Array.from({length: 9}, (_, k) =>
        [w, h, h, h, h].reduce((y, a, j) => y + a * 0.1 * Math.max(0, k - j), 0));
      const lag = 10 * h;
      return {
        kind: 'wave', line, axisUnit: 'g',
        value: (0.1 * lag).toFixed(2) + ' g', label: '第 8 拍少报',
        math: `四个旧值各占 (1−${w})/4 = ${h.toFixed(2)}。第 8 拍输出 = ${w} × 0.8 + ${h.toFixed(2)} × (0.7 + 0.6 + 0.5 + 0.4) = ${line[8].toFixed(2)} g。`,
        explain: `旧值分别落后 1、2、3、4 ms，按权重平均，读数相当于落后 (1+2+3+4) × ${h.toFixed(2)} = ${lag.toFixed(1)} ms。乘上 0.1 g/ms 就得到少报量。` +
          (w === 1 ? '此时只读当前值，单点毛刺也会原样通过。' :
            '等显示到 0.8 g 再关阀就偏晚了。若把 w 调到 1，可以消掉这部分滞后，代价是失去平滑作用。')
      };
    },
    insight: '这项补偿只适用于窗口内速度恒定、历史已填满的区段。先让程序回放一条匀速斜坡，再把第 8 拍以后的输入固定在 0.8 g。等权平均时，到第 12 拍滤波值已追到 0.8 g。若继续补 0.2 g，显示就成了 1 g。验收时要分别记录加料段、停料瞬间和稳态的误差。',
    lang: 'Python 3',
    code: `w = 0.2
weights = [w] + [(1-w)/4]*4
lag_ms = sum(j*a for j, a in enumerate(weights))
for k in range(8, 13):
    # 第 8 拍后停料。对比原始值、滤波值、沿用匀速补偿的结果。
    y = sum(a*min(k-j, 8)*0.1 for j, a in enumerate(weights))
    print(k, 0.8, round(y, 3), round(y + 0.1*lag_ms, 3))`,
    quiz: {
      prompt: '仍每毫秒采一次，改成每毫秒卸掉 0.2 g。匀速段已填满窗口，当前权重 0.6，显示相对实际偏了多少？',
      choices: ['少报 0.2 g', '多报 0.2 g', '多报 0.4 g'], correct: 1,
      feedback: ['卸料时更早的读数更大，旧值会把结果往上拉。', '旧值各占 0.1，平均落后 1 ms。1 ms 前比现在重 0.2 g。', '落后 2 ms 是五点等权的结果。此处旧值各只占 0.1。'], back: 'workshop'
    }
  },

  'course-4-2': {
    title: '从两条验收线倒推窗口长度',
    intro: '位移从 100 mm 跳到 200 mm，首个新值在 0 ms，随后每 1 ms 采一次。验收分两次做。静止时输入噪声标准差为 1 mm，各拍互不相关，要求输出标准差不超过 0.5 mm。再喂无噪声阶跃，要求最迟在 3 ms 读到 190 mm。图里把两项各自的上限当成 100%，越短余量越大。',
    axis: '窗口长度', unit: '点', steps: [2, 3, 4, 5, 9], initial: 3,
    draw(n) {
      const sigma = 1 / Math.sqrt(n);
      const count = Math.ceil(9 * n / 10);
      const t = count - 1;
      return {
        kind: 'bar', lines: [['静止波动', 100 * sigma / 0.5], ['响应时间', 100 * t / 3]],
        cap: 280, threshold: 100, axisUnit: '%',
        // 柱长比较的是各自上限的百分比。另列实际单位，窄屏调档时也能直接读到两项结果。
        readouts: [`标准差 ${sigma.toFixed(3)} mm`, `九成响应 ${t} ms`],
        value: sigma > 0.5 ? '波动过大' : t > 3 ? '响应太慢' : '两项达标', label: '理论判定',
        math: `平均时每个噪声只乘 1/${n}，算方差要平方。各拍互不相关，方差可以相加，输出标准差 = √(${n} × 1²/${n}²) ≈ ${sigma.toFixed(3)} mm。至少要 ${count} 个新值才能走完 90%，首个值在 0 ms，所以耗时 (${count}−1) × 1 ms = ${t} ms。`,
        explain: (sigma > 0.5 ? '响应够快，静止波动还压不住。' : t > 3 ? '继续加长窗口只会让过线更晚。' : '两项都刚好压线，尚无余量。') +
          '要把标准差减半，需 √N ≥ 2，即 N ≥ 4。到 3 ms 最多已有 4 个新值，要求 0.9N ≤ 4，整数 N 只能取到 4。两个范围只在四点相交。'
      };
    },
    insight: '如果噪声是慢漂，四个点可能一起偏高。把四个相同的偏差相加再除以四，偏差会原样留下。用下面的对照试一次，再拿同一段实测静止数据比较相邻点与隔十点的相关性。后文用 200 点算的是一段样本的统计结果，和这里的理论值会有差别。',
    lang: 'Python 3',
    code: `from random import Random
from statistics import pstdev
rng = Random(42)
independent = [rng.gauss(0, 1) for _ in range(4000)]
# 慢漂模型每 20 拍才换一个随机值，窗口内经常共享同一偏差。
slow = [v for v in independent[:200] for _ in range(20)]
for x in (independent, slow):
    y = [sum(x[i:i+4])/4 for i in range(len(x)-3)]
    print("滤波前后标准差 mm", round(pstdev(x), 3), round(pstdev(y), 3))`,
    quiz: {
      prompt: '采样间隔改为 2 ms，仍假设噪声互不相关且为 1 mm。保持原两条验收线，有几种等权窗口能通过？',
      choices: ['四点仍然行', '改为两点就行', '没有可行点数'], correct: 2,
      feedback: ['四点需要等 3 个间隔，已用去 6 ms。', '两点能赶上期限，但输出标准差约为 0.707 mm。', '压低噪声仍需至少四点。3 ms 内只有 0 和 2 ms 两个新值，无法占满四点窗口的九成。'], back: 'workshop'
    }
  },

  'course-4-3': {
    title: '第二块清零一次，错多少拍才能追上？',
    intro: '用同一条从 0 跳到 1 g 的记录跑两次，初始输出均为 0。第一次一口气算完，第二次算完前四拍后误把状态清零。每拍向输入靠近剩余差距的 1/d。下面逐拍画出第二块的绝对误差，从该块第 1 个输出算起，目标是误差降至 0.01 g 以内。',
    axis: '递推分母 d', unit: '', steps: [1, 2, 3, 4, 6], initial: 2,
    draw(d) {
      const r = 1 - 1 / d;
      const saved = 1 - r ** 4;
      const line = Array.from({length: 24}, (_, i) => saved * r ** (i + 1));
      const firstOK = line.findIndex(x => x <= 0.01) + 1;
      return {
        kind: 'wave', line, axisUnit: 'g', value: '第 ' + firstOK + ' 拍', label: '块内首次达标',
        math: `旧状态保留比例 r = 1−1/${d} ≈ ${r.toFixed(4)}。前四拍结束时应保留 1−r⁴ ≈ ${saved.toFixed(4)} g。清零后第一拍误差约 ${line[0].toFixed(4)} g，第 ${firstOK} 拍约 ${line[firstOK - 1].toFixed(4)} g。`,
        explain: '把两次的更新式 y新 = r × y旧 + x/d 相减。这一拍的输入 x 完全相同，x/d 抵消，只剩旧误差乘 r。连续推进 m 次，误差就是清零时丢掉的状态乘 r 的 m 次方。' +
          (d === 1 ? '这里 r 为零，状态丢失根本测不出来。改用 d = 3 再验。' : `在第 ${firstOK - 1} 拍还差 ${line[firstOK - 2].toFixed(4)} g。只比较末尾，足够长的第二块会把缺陷藏起来。`)
      };
    },
    insight: '做回归测试时，在状态明显非零处切块，对齐同一输入拍号，保留第一个超差位置和最大差值。再用一段起伏数据替换第二块。只要两个版本从接缝起输入相同，浮点模型里的误差仍按同样比例衰减。若不符合，优先核对是否少喂或重复喂了一拍，再检查舍入。',
    lang: 'Python 3',
    code: `from math import isclose
d = 3
r = 1 - 1/d
a, b = 1 - r**4, 0.0
for m in range(1, 25):
    x = 0.3 if m % 2 else 1.4  # 第二块刻意不再用恒定输入
    a += (x-a)/d
    b += (x-b)/d
    assert isclose(a-b, (1-r**4)*r**m, abs_tol=1e-12)
    if abs(a-b) <= 0.01:
        print("首次达标", m, round(a-b, 5))
        break`,
    quiz: {
      prompt: '另一段记录接缝前应存 0.8 g，却误存 0.4 g。d = 2，接下来两次输入各不相同，但两版喂入相同。第二拍误差多大？',
      choices: ['0.1 g', '0.2 g', '取决于输入数值'], correct: 0,
      feedback: ['初始相差 0.4 g，每次减半，两次后差 0.1 g。', '0.2 g 是第一拍的差，还应再乘一次 0.5。', '即使输入在变，同一拍两版的输入项仍然抵消。'], back: 'workshop'
    }
  },

  'course-4-4': {
    title: '采样后只剩一根谱线，怎样知道它被抬高了还是压低了？',
    intro: '把采样率改为 1900 Hz。100 Hz 有用信号与 2000 Hz 干扰在进电阻电容低通前各有 100 mV 峰值。电阻 15.8 kΩ，电容 33 nF。先算两条正弦各剩多少，再调它们到达采样端时的相位差 φ。下图画两者相加后的 38 个采样点，参考信号从余弦峰顶开始。',
    axis: '采样端相位差', unit: '°', steps: [0, 60, 90, 120, 180], initial: 0,
    draw(degrees) {
      const peak = f => 100 / Math.hypot(1, 2 * Math.PI * f * 15800 * 33e-9);
      const a = peak(100), b = peak(2000), phi = degrees * Math.PI / 180;
      const amp = Math.hypot(a + b * Math.cos(phi), b * Math.sin(phi));
      const line = Array.from({length: 38}, (_, n) => {
        const t = n / 1900;
        return a * Math.cos(2 * Math.PI * 100 * t) + b * Math.cos(2 * Math.PI * 2000 * t + phi);
      });
      return {
        kind: 'wave', line, axisUnit: 'mV', value: amp.toFixed(2) + ' mV', label: '合成正弦峰值',
        math: `由一阶低通的幅度比得到 A ≈ ${a.toFixed(2)} mV、B ≈ ${b.toFixed(2)} mV。沿参考方向叠加 A + B cos φ，垂直方向为 B sin φ。两项平方相加再开方，合成峰值 = √(A² + B² + 2AB cos ${degrees}°) ≈ ${amp.toFixed(2)} mV。`,
        explain: '第 n 拍，2000 Hz 比 100 Hz 正好多走 (2000−100) × n/1900 = n 整圈。每次采样时，两者的相位差都回到 φ。' +
          (degrees === 0 ? '两者同相，直接相加。' : degrees === 180 ? '两者反相，干扰抵掉了一部分有用信号。' : '两者斜着相加，不能直接加峰值。') +
          `相比只保留低通后的 100 Hz 分量，合成峰值${amp > a ? '增加' : '减少'}了 ${Math.abs(amp - a).toFixed(2)} mV。采样点可能错开峰顶，图上最高点和公式结果可以略有差别。`
      };
    },
    insight: '采样后两者已经同频，给 100 Hz 加陷波会连有用分量一起削弱。保持前端不变，把采样率改为 1940 Hz 复测。此时 2000 Hz 会落在 60 Hz，而 100 Hz 留在原处。下面固定 φ 为零，各取 0.1 s 数据。将读数乘上待测频率的余弦再求平均，整周期内异频项抵消，同频同相的余弦平方均值为 1/2，所以再乘 2。结果应从一项 110.12 mV 分成 95.03 与 15.09 mV。相位未知时还需同时测正弦方向。',
    lang: 'Python 3',
    code: `from math import pi, cos, hypot
def peak(f):
    return 100 / hypot(1, 2*pi*f*15800*33e-9)
for fs in (1900, 1940):
    # 取 0.1 秒整周期记录，把同相信号投影到各自的余弦上。
    basis = lambda f, n: cos(2*pi*f*n/fs)
    x = [sum(peak(f)*basis(f,n) for f in (100, 2000))
         for n in range(fs//10)]
    for f in (60, 100):
        v = 2*sum(a*basis(f,n) for n,a in enumerate(x))/len(x)
        print(fs, f, round(abs(v), 2), "mV")`,
    quiz: {
      prompt: '改用 2100 Hz 采样，同一对模拟信号。现在可以靠数字低通分开它们吗？',
      choices: ['可以，干扰更高', '仍然重叠', '干扰变成直流'], correct: 1,
      feedback: ['模拟频率相距很远，但数字滤波器只能看到采样后的序列。', '2000−2100 = −100 Hz。实余弦的负频率等价于相位反号的正频率，仍与目标重合。', '只有频率为采样率的整数倍，才会每次采到同一相位。'], back: 'workshop'
    }
  },

  'course-4-5': {
    title: '滤波只等四拍，为什么第五次计算还排了队？',
    intro: '用五点等权平均跟踪一次阶跃，输出到九成要等第五个新值。关节反馈限时 5 ms。设首次采样等待 0.25 ms，每隔 1 ms 到一个样本，单个处理器按顺序处理，开始时空闲。第五次计算后再用 0.25 ms 送出结果。改变每拍计算耗时，比较只算最后一拍和真实排队的差别。',
    axis: '每拍耗时', unit: 'ms', steps: [0.25, 0.5, 0.75, 1, 1.25, 1.5], initial: 4,
    draw(c) {
      // 空队列起步，前一拍超过 1 ms 的部分会挤占下一拍，直到最后一次计算。
      const queued = 4 * Math.max(0, c - 1);
      const naive = 4.25 + c + 0.25;
      const total = naive + queued;
      return {
        kind: 'bar', lines: [['第五次采样', 4.25], ['忽略排队', naive], ['计入排队', total]],
        axisUnit: 'ms', cap: 8, threshold: 5, value: total.toFixed(2) + ' ms', label: '送达时刻',
        math: `第五个样本在 0.25 + 4 × 1 = 4.25 ms 到达。前四次各积压 max(0, ${c}−1) ms，共 ${queued.toFixed(2)} ms。送达 = 4.25 + ${queued.toFixed(2)} + ${c} + 0.25 = ${total.toFixed(2)} ms。`,
        explain: (queued > 0 ? `第五个样本虽然已经到达，却要等到 ${(4.25 + queued).toFixed(2)} ms 才能开工。若持续以这个速度运行，队列会一直增长。` :
          c === 1 ? '每次算完下一拍恰好到达，既没有排队，也没有消化额外抢占的空闲时间。' : '前四次计算都能在下一拍之前完成，因此没有额外的排队时间。') +
          (total > 5 ? `本次晚了 ${(total - 5).toFixed(2)} ms。` : total === 5 ? '刚好压线，任何额外延迟都可能使它超时。' : `这次还剩 ${(5 - total).toFixed(2)} ms。`) +
          '即使完全不排队，第五次计算也只能用 5−4.25−0.25 = 0.5 ms。'
      };
    },
    insight: '如果耗时每拍都在变，平均值会掩盖最后一拍附近的突发抢占。逐拍记下到达、开工、完成三个时刻。开工取本拍到达和上拍完成中较晚的那个。下面两组总耗时相同，把一次慢计算从开头移到倒数第二拍，观察最后送达时刻。',
    lang: 'Python 3',
    code: `for costs in ([2, .5, .5, .5, .5], [.5, .5, .5, 2, .5]):
    finish = 0
    for k, cost in enumerate(costs):
        arrival = .25 + k
        start = max(arrival, finish)
        finish = start + cost
        print(k, arrival, start, finish)
    print("送达 ms", finish + .25)`,
    quiz: {
      prompt: '第五次采样仍在 4.25 ms 到达。第四次计算在 4.6 ms 完成，第五次计算用 0.3 ms，再传输 0.25 ms。哪一刻送达？',
      choices: ['4.80 ms', '5.15 ms', '5.40 ms'], correct: 1,
      feedback: ['4.80 ms 忽略了处理器还在忙的 0.35 ms。', '第五次要等到 4.6 ms 才能开工，4.6 + 0.3 + 0.25 = 5.15 ms。', '4.6 ms 是从物理变化起算的绝对时刻，首样本等待无需再加。'], back: 'workshop'
    }
  },

  'course-4-6': {
    title: '三点复核全过，为什么还要倒推最大增益？',
    intro: '稳态校准只测了 0、0.5、1 V，实际要接收 0～1.5 V。放大后加 0.5 V 偏置，再送入 0～3.3 V 的 12 位模数转换器。先按理想线性放大器算，额外留 0.10 V 给正向误差。图上三项均为转换器入口电压，比较 1 V 校准点、1.5 V 峰值和加上余量后的上界。',
    axis: '放大倍数', unit: '倍', steps: [1, 1.5, 1.8, 1.85, 2], initial: 4,
    draw(g) {
      const nominal = 1.5 * g + 0.5;
      const upper = nominal + 0.1;
      const spare = 3.3 - upper;
      const step = 3300 / (4095 * g);
      return {
        kind: 'bar', lines: [['校准点', g + 0.5], ['输入峰值', nominal], ['含误差上界', upper]],
        cap: 3.6, threshold: 3.3, axisUnit: 'V',
        value: Math.abs(spare) < 1e-9 ? '刚好满足' : Math.abs(spare * 1000).toFixed(0) + ' mV',
        label: spare < -1e-9 ? '超出上限' : '剩余裕量',
        math: `在 1.5 V 输入端，${g} × 1.5 + 0.5 = ${nominal.toFixed(3)} V。再留 0.10 V，得到 ${upper.toFixed(3)} V。倒推 G ≤ (3.3−0.5−0.10)/1.5 = 1.8 倍。`,
        explain: (nominal > 3.3 ? '标称峰值已越界。1 V 校准点仍能通过，所以只测三点会漏判。' :
          spare < -1e-9 ? '标称峰值尚在量程内，但遇到最坏正向误差会越界。' :
          Math.abs(spare) < 1e-9 ? '给定误差预算下，这是刚好能用的最大增益。' : '峰值有余量，代价是表示同样输入变化时可用的码数更少。') +
          `按本课端点模型，输入端一格约为 3300/(4095 × ${g}) = ${step.toFixed(3)} mV。这是码间距，实际能否分辨还要看噪声。`
      };
    },
    insight: '把测试表扩成两端极值与误差方向的组合。若允许负输入，还要算放大后减去误差会不会低于零。下面把输入下界扩至 −0.25 V，检查原来选出的 1.8 倍是否仍然合格。削顶会把多个输入压成相同的读数，后续数字滤波无法恢复各自的峰值。',
    lang: 'Python 3',
    code: `from decimal import Decimal as D
for gain in ("1.5", "1.8", "2"):
    g = D(gain)
    low = g*D("-0.25") + D("0.5") - D("0.1")
    high = g*D("1.5") + D("0.5") + D("0.1")
    ok = low >= 0 and high <= D("3.3")
    print(g, low, high, "通过" if ok else "越界")`,
    quiz: {
      prompt: '输入改为 −0.25～1.5 V，偏置 0.5 V，正负各留 0.1 V。仍按理想模型，最大允许增益是多少？',
      choices: ['1.8 倍', '2 倍', '1.6 倍'], correct: 2,
      feedback: ['上界满足，但下界会到 −0.25 × 1.8 + 0.5−0.1 = −0.05 V。', '这时两端都越界。不能只看负端标称值恰好为零。', '下界要求 0.4−0.25G ≥ 0，得到 G ≤ 1.6。它比正端给出的 1.8 更严格。'], back: 'workshop'
    }
  }
});
