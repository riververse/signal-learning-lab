/* 一份采样记录贯穿四步。浏览器在本机重算合成样本，只有下载后运行的脚本使用 Python。
 * 步骤、故障和窗口只保留在当前页面，演示结果不触发任何个人进度写入。 */
(() => {
  'use strict';
  const host = document.getElementById('py-signal');
  if (!host) return;
  const fs = 4000, N = 1000, dt = 1e6 / fs, tau = 2 * Math.PI;
  const rows = Array.from({length: N}, (_, n) => ({
    t: n * dt, x: 1.5 + .8 * Math.sin(tau * 80 * n / fs) + .25 * Math.sin(tau * 600 * n / fs)
  }));
  const state = {step: 0, gap: false, hz: 80, taps: 5, budget: 1};
  const windows = [5, 9, 21], titles = ['查采样', '读频谱', '试滤波', '定验收'];
  const $ = sel => host.querySelector(sel);
  const percent = v => (v * 100).toFixed(1) + '%';
  const esc = t => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const pick = () => state.gap ? rows.filter((_, i) => i !== 25) : rows;
  const series = rows.map(r => r.x);
  const options = (key, list) => list.map(([v, label]) =>
    '<button type="button" data-key="' + key + '" data-v="' + v + '" aria-pressed="' +
    (Number(state[key]) === v) + '">' + label + '</button>').join('');
  const taps = () => options('taps', windows.map(m => [m, m + ' 点']));

  /** 周期汉宁窗，按窗系数和校正峰值振幅。固定记录只求一次单边离散傅里叶变换，
   * 数学上与配套 Python 的 rfft 相同。只对具有负频率配对的频点乘二。 */
  let bins;
  function spectrum() {
    if (state.gap) return null;
    if (bins) return bins;
    const mean = series.reduce((a, x) => a + x, 0) / N;
    const w = series.map((_, n) => .5 - .5 * Math.cos(tau * n / N));
    const norm = w.reduce((a, x) => a + x, 0);
    const input = series.map((x, i) => (x - mean) * w[i]);
    bins = Array.from({length: N / 2 + 1}, (_, k) => {
      let re = 0, im = 0;
      for (let i = 0; i < N; i++) {
        const a = tau * k * i / N;
        re += input[i] * Math.cos(a);
        im -= input[i] * Math.sin(a);
      }
      return Math.hypot(re, im) * (k && k !== N / 2 ? 2 : 1) / norm;
    });
    return bins;
  }
  /** 每个输出只用当前和过去的样本。未满窗用 null 标识，不画成真实零值。 */
  function average(m) {
    let sum = 0;
    return series.map((v, i) => {
      sum += v;
      if (i >= m) sum -= series[i - m];
      return i < m - 1 ? null : sum / m;
    });
  }
  function stats(m) {
    const gain = f => Math.abs(Math.sin(Math.PI * m * f / fs) / (m * Math.sin(Math.PI * f / fs)));
    const pass = gain(80), leak = gain(600), delay = (m - 1) * 500 / fs;
    const failed = [pass < .9 && '主频衰减过多', leak > .25 && '干扰残留过多',
      delay > state.budget && '延迟超限'].filter(Boolean);
    return {pass, leak, delay, failed};
  }

  // 四步代码可顺序执行。复制时附带前置步骤，参数与当前选择同步。
  function parts() {
    return [
`import numpy as np

d = np.genfromtxt("${state.gap ? 'samples_gap' : 'samples'}.csv",
                  names=True, delimiter=",")
t, x = d["t_us"], d["value"]
dt = np.diff(t)
bad = np.flatnonzero(dt != 250)
if bad.size:
    i = bad[0]
    raise ValueError(f"第 {i+2}、{i+3} 行间隔 {dt[i]} μs")
fs = 1e6 / dt[0]
print(len(x), fs)`,
`from scipy import signal

N = len(x)
w = signal.windows.hann(N, sym=False)
X = np.fft.rfft((x - x.mean()) * w)
f = np.fft.rfftfreq(N, d=1 / fs)
a = np.abs(X) / w.sum()
a[1:(N + 1) // 2] *= 2
k = int(round(${state.hz} * N / fs))
print(f[k], round(a[k], 4))`,
`M = ${state.taps}
b = np.ones(M) / M
y = signal.lfilter(b, [1.0], x)
y[:M-1] = np.nan
delay_ms = (M - 1) * 500 / fs
print(t[M-1] / 1000, round(y[M-1], 6), delay_ms)`,
`for M in (5, 9, 21):
    b = np.ones(M) / M
    _, H = signal.freqz(b, worN=[80, 600], fs=fs)
    keep, leak = np.abs(H)
    delay_ms = (M - 1) * 500 / fs
    ok = keep >= .90 and leak <= .25 and delay_ms <= ${state.budget}
    print(M, f"{keep:.1%}", f"{leak:.1%}", delay_ms, ok)`
    ];
  }
  const docs = [
    ['相邻差分 np.diff', 'https://numpy.org/doc/stable/reference/generated/numpy.diff.html'],
    ['实数频谱 rfft', 'https://numpy.org/doc/stable/reference/generated/numpy.fft.rfft.html'],
    ['因果滤波 lfilter', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.lfilter.html'],
    ['频率响应 freqz', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.freqz.html']
  ];
  const doc = ([name, href]) => '<a href="' + href + '" target="_blank" rel="noopener">' + name + ' ↗</a>';
  const lesson = () => {
    const {step, gap, hz, taps: m, budget} = state;
    if (step === 0) return {
      title: '相邻时间戳能揭示折线掩盖的缺口',
      why: '先看原始时间戳。每秒 4000 点，理想间隔是 10⁶ ÷ 4000 = 250 μs。删掉一个点，再看缺口两边。单看折线，缺口很容易被连线掩盖。',
      controls: options('gap', [[0, gap ? '恢复原始记录' : '完整记录'], [1, '删去 6250 μs']]),
      legend: '采样时刻 · 局部放大', side: gap ? '999 点 · 暂停分析' : '1000 点 · 间隔一致',
      result: gap ? '第 26、27 行相隔 500 μs，停止频谱分析。' : '999 个间隔均为 250 μs，可以计算频谱。',
      note: gap ? '表头占一行。6000 到 6500 μs 之间缺少一条记录。删掉时间列、把剩余数据压在一起，会让后半段相位发生跳变。点「恢复原始记录」找回模拟样本。'
        : '点上方「下载当前 CSV」，把 samples.csv 和脚本放在同一目录。genfromtxt 把表头当列名，t_us 取采样时刻，value 取电压。下标 0 对应文件第 2 行。np.diff 给出相邻时间差，flatnonzero 找出不等于 250 的位置。这里使用理想采样时刻，故意做严格比较。',
      trap: '串口接收时刻还包含传输和缓存等待。真机要先分清采样时刻与到达时刻，再核对设备帧号。间隔翻倍只能证明记录有缺口。'
    };
    if (step === 1) {
      const a = spectrum(), k = hz * N / fs;
      return {
        title: '80 Hz 主波和 600 Hz 干扰在频谱中分开',
        why: '波形的平均值为 1.5 V。先去掉这部分直流量，再看不同频率的正弦分量各有多强。每格间隔为 4000 ÷ 1000 = 4 Hz。点选峰值，对照数组下标。',
        controls: options('hz', [[80, '80 Hz · 有用信号'], [600, '600 Hz · 干扰']]),
        legend: '单边峰值幅度 · V', side: '局部频谱 0–800 Hz',
        result: '第 ' + k + ' 号频点 × 4 Hz = ' + hz + ' Hz，峰值幅度 ' + a[k].toFixed(3) + ' V。',
        note: '周期汉宁窗让记录两端逐渐收小，减轻截断造成的频谱泄漏。它也会降低峰高，所以先除以窗系数总和。rfft 把实数波形拆成频率分量，rfftfreq 给它们标上频率。实信号的正负频率成对，只留单边时配对项乘二。直流和偶数长度的最高频点不翻倍。',
        trap: '这两种频率恰好落在整数格。' + hz + ' Hz 左右相邻两格各有 ' + a[k-1].toFixed(3) + ' V，是本例加窗后的主瓣。别把三根谱线当作三个独立振源。若频率偏离格点，最大一格也可能低估幅度。'
      };
    }
    if (step === 2) {
      const first = m - 1, y = average(m), z = stats(m);
      return {
        title: '平均窗口越长，群延迟越大',
        why: '每到一个新点，把它和前面 ' + (m-1) + ' 点求平均。窗口越长，越可能连有用的变化也一起抹掉。切换点数，观察第一个有效输出和波峰的水平偏移。',
        controls: taps(), legend: '原始输入与滑动平均 · V', side: '开头 25 ms',
        result: '首个有效输出在 ' + first * dt / 1000 + ' ms，为 ' + y[first].toFixed(6) + ' V。群延迟 ' + z.delay + ' ms。',
        note: '把每个系数设为 1/' + m + '，lfilter 就会用过去到现在的 ' + m + ' 个读数做等权平均。窗口要先收满，所以前 ' + first + ' 点用 NaN 标为未就绪。满窗后，权重中心落在当前点之前 ' + first/2 + ' 拍。对通带内的变化，群延迟为 (M − 1) ÷ 2 × 250 μs。运算和调度耗时另算。',
        trap: '逐块处理时要传递滤波状态。每次收到新数据块都把滤波器清零，会反复出现这段启动过程。离线双向滤波用到了未来样本，不能据此宣称在线滤波没有延迟。'
      };
    }
    const z = stats(m), passed = windows.filter(n => !stats(n).failed.length);
    return {
      title: '用幅度、干扰残余和延迟筛选系数',
      why: '这个例子约定保留至少 90% 的 80 Hz 振幅，600 Hz 干扰最多剩 25%。再为滤波分配一份时间预算。改小预算，观察原方案还能否通过。',
      controls: options('budget', [[1, '预算 1 ms'], [.75, '预算 0.75 ms']]),
      legend: '理论幅频响应 · 振幅比', side: '当前 ' + m + ' 点',
      result: passed.length ? '三个候选中，只有 ' + passed.join('、') + ' 点同时满足三个条件。' : '没有通过的窗口。需要更换滤波方案或重新分配预算。',
      note: '选中 ' + m + ' 点时，两种频率的振幅分别剩 ' + percent(z.pass) + '、' + percent(z.leak) +
        '。用第 2 步的输入峰值乘以对应增益，预测稳态输出为 ' + (spectrum()[20]*z.pass).toFixed(4) + ' V 和 ' + (spectrum()[150]*z.leak).toFixed(4) + ' V。freqz 直接从系数计算指定频率的响应，取模得到振幅比。最终是否通过使用未四舍五入的值判定，尚未测量硬件。',
      trap: '1 ms 预算下，9 点刚好用完滤波预算，系统还要容纳传输、排队和运算。若 1 ms 是端到端上限，任何额外耗时都会导致超限。移植时逐点比较有效位、输出误差与时间戳。'
    };
  };

  // 按实际容器宽度生成坐标与标记，避免手机端把桌面字号一起缩小。
  function graph() {
    const el = $('.ps-plot');
    if (!el || el.clientWidth < 1) return;
    const w = Math.max(194, el.clientWidth), h = w < 420 ? 159 : 196, L = 32, R = w - 17, T = 17, B = h - 29;
    const {step, gap, hz, taps: m} = state;
    const X = p => L + (R - L) * p, Y = p => B - (B - T) * p;
    const mint = '#8af0d3', gold = '#ffd18e', dim = '#accacb', grid = '#3b5a63';
    const line = (x, y, u, v, c, d = 1) => '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+d+'"/>';
    const text = (x, y, t, c = dim, align = 'middle') => '<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+align+'">'+t+'</text>';
    const dot = (x, y, color) => '<circle cx="'+x+'" cy="'+y+'" r="3.6" fill="'+color+'"/>';
    const curve = (points, c) => '<polyline fill="none" stroke="'+c+'" stroke-width="2" points="'+points.join(' ')+'"/>';
    let s = '';
    if (step === 0) {
      const y = Y(.48);
      for (let n = 21; n <= 29; n++) {
        const x = X((n - 21)/8);
        if (n % 2 === 0) s += text(x, y + 32, n * dt);
        if (n === 25 && gap) {
          s += line(x - 4, y - 4, x + 4, y + 4, gold, 2) + line(x - 4, y + 4, x + 4, y - 4, gold, 2);
          continue;
        }
        if (n < 29 && !(n === 24 && gap)) s += line(x, y, X((n-20)/8), y, grid, 2);
        s += dot(x, y, n >= 24 && n <= 26 ? gold : mint);
      }
      const a = X(3/8), b = X(gap ? 5/8 : .5);
      s += line(a,y-9,a,y-21,gold) + line(a,y-21,b,y-21,gold) + line(b,y-21,b,y-9,gold);
      s += text((a+b)/2, y-32, gap ? '500 μs' : '250 μs',gold) + text(X(.5),h-6,'采样时刻 (μs)');
    } else {
      const levels = step === 2 ? [.5,1,1.5,2,2.5] : step === 1 ? [0,.2,.4,.6,.8] : [0,25,50,75,100];
      levels.forEach((v,i) => {
        const y = Y(i / 4);
        s += line(L,y,R,y,grid) + text(L-6,y+4, step === 3 ? v+'%' : v,dim,'end');
      });
      const marks = step === 2 ? [0,5,10,15,20,25] : [0,200,400,600,800];
      marks.forEach((v,i) => { const x = X(i/(marks.length-1)); s += text(x,B+19,v); });
      if (step === 2) {
        const pos = y => Y((y - .5) / 2);
        const poly = (values, c) => curve(values.slice(0,101).map((v,i) => v===null?'':X(i/100)+','+pos(v)), c);
        const y = average(m);
        s += poly(series,dim) + poly(y,mint) + dot(X((m-1)/100),pos(y[m-1]),gold);
      } else if (step === 1) {
        spectrum().slice(0,201).forEach((amp,k) => {
          if (amp > 1e-8) s += line(X(k/200),B,X(k/200),Y(amp/.8), k*4===hz?gold:mint,2);
        });
        s += text(X(.1)+6,T+12,'80 Hz',hz===80?gold:mint,'start') + text(X(.75),Y(.25/.8)-8,'600 Hz',hz===600?gold:mint);
      } else {
        const z = stats(m);
        s += curve(Array.from({length:401},(_,i) => {
          const a = Math.PI * i * 2 / fs;
          return X(i/400) + ',' + Y(i ? Math.abs(Math.sin(m*a)/(m*Math.sin(a))) : 1);
        }),mint);
        s += dot(X(.1),Y(z.pass),gold) + dot(X(.75),Y(z.leak),gold);
        s += text(X(.1)+4,T+26,'80 Hz',gold,'start') + text(X(.75),Y(z.leak)-12,'600 Hz',gold);
      }
    }
    el.innerHTML = '<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+s+'</svg>';
  }
  function comparison() {
    return '<div class="ps-compare" role="group" aria-label="点选窗口，观察理论增益">' +
      '<div><span>窗口</span><span>80 Hz</span><span>600 Hz</span><span>延迟</span></div>' +
      windows.map(m => {
        const {pass, leak, delay, failed} = stats(m);
        return '<button type="button" data-key="taps" data-v="'+m+'" aria-pressed="'+(m===state.taps)+'"><b>'+m+' 点</b>' +
          '<span>'+percent(pass)+'</span><span>'+percent(leak)+'</span><span>'+delay+' ms</span><small class="'+(failed.length?'ps-bad':'')+'">'+
          (failed.length ? failed.join('、') : '通过')+'</small></button>';
      }).join('') + '</div>';
  }
  function draw() {
    const l = lesson(), i = state.step;
    const controls = $('.ps-controls'), sheet = $('.ps-sheet');
    [...$('.ps-steps').children].forEach((b,j) => {
      b.disabled = state.gap && j !== 0;
      if (j === i) b.setAttribute('aria-current','step'); else b.removeAttribute('aria-current');
    });
    $('.ps-lead').textContent = l.title;
    $('.ps-why').textContent = l.why;
    controls.innerHTML = l.controls;
    $('.ps-legend').textContent = l.legend; $('.ps-side').textContent = l.side;
    $('.ps-hint').textContent = ['每个圆点表示一条记录。','横轴为频率 (Hz)，黄色标出当前选择。','横轴为时间 (ms)，灰线为输入，青线为输出，黄点为首个有效值。','横轴为频率 (Hz)，点选下方窗口比较两处增益。'][i];
    sheet.innerHTML = i === 3 ? comparison() : '';
    $('.ps-summary').textContent = l.result;
    $('.ps-summary').classList.toggle('ps-bad', state.gap || (i===3 && state.budget<1));
    $('.ps-learn').textContent = l.note; $('.ps-trap span').textContent = l.trap;
    $('.ps-code').innerHTML = esc(parts()[i]);
    $('.ps-copy').textContent = i ? '复制到这一步' : '复制代码';
    $('.ps-source').innerHTML = '官方资料　' + doc(docs[i]) + (i === 1 ? '　'+doc(['周期汉宁窗','https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.windows.hann.html']) : '');
    $('.ps-back').disabled = i === 0;
    $('.ps-next').disabled = state.gap;
    $('.ps-next').textContent = state.gap ? '先恢复完整记录' : i < 3 ? '下一步 · '+titles[i+1]+' →' : '回看采样 ↑';
    $('.ps-file').textContent = '下载当前 CSV ↓';
    graph();
  }
  host.innerHTML = `<div class="ps-head"><strong>Python 信号分析　/　模拟采样</strong><button type="button" class="ps-file"></button></div>
    <h3>用同一段振动数据比较三种滑动平均窗口</h3>
    <p class="ps-intro">传感器输出叠着 80 Hz 的目标振动和 600 Hz 的干扰。先检查 0.25 秒记录里的时间戳，再从频谱读出两项幅度。分别试用 5、9、21 点平均，比较保留下来的主波、残余干扰和延迟。网页用浏览器演算，Python 代码可在本机复现。</p>
    <div class="ps-steps" role="group" aria-label="信号分析步骤">${titles.map((t,i)=>'<button type="button" data-step="'+i+'"><small>0'+(i+1)+'</small>'+t+'</button>').join('')}</div>
    <h4 class="ps-lead"></h4><p class="ps-why"></p>
    <div class="ps-controls" role="group" aria-label="改变实验条件"></div>
    <div class="ps-screen"><div><span class="ps-legend"></span><span class="ps-side"></span></div><div class="ps-plot"></div><div class="ps-hint"></div></div>
    <div class="ps-sheet"></div><p class="ps-summary" role="status"></p><p class="ps-learn"></p>
    <div class="ps-bar"><strong>Python 片段 · 按步骤接续</strong><button type="button" class="ps-copy"></button></div>
    <pre tabindex="0" aria-label="本步 Python 示例"><code class="ps-code"></code></pre>
    <p class="ps-trap"><b>实作边界　</b><span></span></p><p class="ps-source"></p>
    <div class="ps-nav"><button type="button" class="ps-back">← 上一步</button><button type="button" class="ps-next"></button></div>`;
  host.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.matches('.ps-copy')) {
      const code = parts().slice(0,state.step+1).join('\n\n')+'\n';
      try { await navigator.clipboard.writeText(code); b.textContent = '已复制'; }
      catch {
        const box = $('.ps-code');
        box.textContent = code;
        const range = document.createRange(), sel = getSelection();
        range.selectNodeContents(box); sel.removeAllRanges(); sel.addRange(range);
        b.textContent = '已选中，请复制';
      }
    } else if (b.matches('.ps-file')) {
      const csv = ['t_us,value',...pick().map(r => r.t+','+r.x)].join('\r\n')+'\r\n';
      const file = document.createElement('a');
      file.href = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      file.download = state.gap ? 'samples_gap.csv' : 'samples.csv';
      file.click(); setTimeout(() => URL.revokeObjectURL(file.href), 2000);
    } else if (b.dataset.key) {
      const k = b.dataset.key;
      state[k] = k === 'gap' ? !!Number(b.dataset.v) : Number(b.dataset.v);
      draw();
      $('[data-key="'+k+'"][data-v="'+b.dataset.v+'"]').focus({preventScroll:true});
    } else {
      if (state.gap) return;
      state.step = b.dataset.step !== undefined ? Number(b.dataset.step) : (state.step+(b.matches('.ps-next') ? 1 : -1)+4)%4;
      draw();
      const active = $('[aria-current="step"]');
      active.focus({preventScroll:true});
      if (!b.dataset.step) $('.ps-steps').scrollIntoView({block:'start'});
    }
  });
  draw();
  if (window.ResizeObserver) new ResizeObserver(graph).observe($('.ps-plot'));
  else window.addEventListener('resize',graph);
})();
