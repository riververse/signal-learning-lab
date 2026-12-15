/* 百川汇流 · 两个可重复的电脑端对照实验。
 * 所有输入均为合成数据。界面、下载文件与测试共用同一条计算路径。
 * 直接加载脚本使用 RiverFlowCompare.run，在 Node 中可直接 require 本文件。 */
(function (root, create) {
  'use strict';
  const api = create();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RiverFlowCompare = api;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  // CSV 和 JSON 均把 -0 显示为 0，舍入时一并归一，保证导出复算值可逐项比较。
  const round = (x, digits = 4) => Number(x.toFixed(digits)) + 0;
  const mean = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const rms = xs => Math.sqrt(mean(xs.map(x => x * x)));
  const TAU = 2 * Math.PI, FS = 1024, N = 128;

  /** 生成一窗加速度。每一对正常与异常信号有相同的有效值，只有频谱结构不同。
   * seed 决定相位、谐波比例和微小背景扰动。迁移时保持种子与标签，仅变基频。 */
  function wave(seed, abnormal, frequency) {
    let state = seed + 893;
    const rand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const amplitude = 0.47 + 0.02 * ((seed * 5) % 24);
    const phase = TAU * rand(), harmonic = (abnormal ? 0.65 : 0.10) + 0.14 * rand();
    const signal = Array.from({length: N}, (_, i) => {
      const t = TAU * frequency * i / FS;
      return Math.sin(t + phase) + harmonic * Math.cos(2 * t - phase) + 0.08 * (rand() - 0.5);
    });
    const scale = amplitude / rms(signal);
    return signal.map(x => round(x * scale, 8));
  }

  /** 对整周期采样窗做基二快速傅里叶变换。计算单边谱能量时，
   * 正负频率成对合并，直流和奈奎斯特频点没有另一个对应点，只计一次。 */
  function bandShare(samples) {
    const re = samples.slice(), im = Array(N).fill(0);
    for (let i = 1, j = 0; i < N; i++) {
      let bit = N >> 1;
      while (j & bit) { j ^= bit; bit >>= 1; }
      j |= bit;
      if (i < j) [re[i], re[j]] = [re[j], re[i]];
    }
    for (let size = 2; size <= N; size *= 2) {
      const half = size / 2;
      for (let j = 0; j < half; j++) {
        const angle = -TAU * j / size;
        const c = Math.cos(angle), s = Math.sin(angle);
        for (let k = j; k < N; k += size) {
          const h = k + half;
          const x = re[h] * c - im[h] * s, y = re[h] * s + im[h] * c;
          re[h] = re[k] - x; im[h] = im[k] - y;
          re[k] += x; im[k] += y;
        }
      }
    }
    let total = 0, band = 0;
    for (let k = 0; k <= N / 2; k++) {
      const hz = k * FS / N;
      const power = (re[k] ** 2 + im[k] ** 2) * (k === 0 || k === N / 2 ? 1 : 2);
      total += power;
      if (hz >= 152 && hz <= 168) band += power;
    }
    return 100 * band / total;
  }

  /** 合成训练窗和独立测试窗。每个 seed 只属于一组，配对样本不会跨组。
   * 保留原时序用于独立复算。CSV 最后一列各点用空格分隔，避免产生 128 个额外表头。 */
  function windows(start, count, frequency) {
    const result = [];
    for (let seed = start; seed < start + count; seed++) {
      for (const abnormal of [false, true]) {
        const samples = wave(seed, abnormal, frequency);
        result.push({seed, abnormal, frequency, samples, level:rms(samples), share:bandShare(samples)});
      }
    }
    return result;
  }

  function vibration(mode) {
    const label = ['幅值阈值', '频谱分类', '换个转速'][mode];
    const train = windows(0, 12, 80), test = windows(12, 24, mode === 2 ? 96 : 80);
    // 一维最近类中心分类器。两类中心由训练集确定，测试标签只用于评分。
    const center = flag => mean(train.filter(w => w.abnormal === flag).map(w => w.share));
    const normal = center(false), abnormal = center(true);
    const limit = mode === 0 ? 0.70 : (normal + abnormal) / 2;
    const feature = w => mode === 0 ? w.level : w.share;
    const points = test.map(feature);
    let fp = 0, fn = 0;
    const rows = [];
    for (const group of [train, test]) {
      for (const w of group) {
        const predicted = feature(w) > limit, heldOut = group === test;
        const error = predicted === w.abnormal ? '正确' : predicted ? '误报' : '漏报';
        if (heldOut && error === '误报') fp++;
        if (heldOut && error === '漏报') fn++;
        rows.push([heldOut ? '测试' : '训练', w.seed, w.frequency, w.abnormal ? '异常' : '正常',
          round(w.level, 8), round(w.share, 8), round(limit, 8), predicted ? '异常' : '正常',
          heldOut ? error : '不计分', w.samples.join(' ')]);
      }
    }
    const pass = fp <= 1 && fn === 0;
    const accuracy = round(100 * (test.length - fp - fn) / test.length, 1);
    const verdict = pass ? '通过本组测试' : mode === 0 ? '幅值无法区分' : '换速后漏报';
    const summary = [
      '每对波形的均方根相同。只按 0.70 g 报警，会把大幅正常振动和小幅异常振动都判错。',
      '基频为 80 Hz，异常样本的二次谐波更强。用训练窗学到的门限分开两类，还要换个转速复测。',
      '基频升到 96 Hz，二次谐波移到了 192 Hz。固定频带漏掉了它。试着让分析频带跟随转速。'
    ][mode];
    const axis = mode === 0 ? '每窗均方根（g）' : '152–168 Hz 能量占比（%）';
    const metrics = [['误报', fp + ' 窗'], ['漏报', fn + ' 窗'], ['正确率', accuracy + '%']];
    const report = [
      '振动异常识别 · ' + label + ' · 教学模拟',
      '目标　区分振动幅值相同、二次谐波占比不同的两类信号。标签来自合成规则，不代表实际设备故障。',
      '输入　每窗采集 128 点，采样率 1 024 Hz，窗长 125 ms。训练集 24 窗，测试集 48 窗，各组正常与异常各半。两组配对编号不交叉。',
      '取特征　均方根等于各点平方均值的平方根。频带占比用矩形窗快速傅里叶变换（FFT），将 152、160、168 Hz 三处能量之和除以全谱总能量。负频率计入对应频点。',
      '判定　' + (mode === 0 ? '均方根高于 0.70 g 报异常。此对照方案不使用训练集。' :
        '训练集基频 80 Hz。正常和异常类的平均能量占比分别为 ' + normal.toFixed(2) + '% 和 ' +
        abnormal.toFixed(2) + '%，取中点 ' + limit.toFixed(2) + '% 为分类门限。高于门限报异常。测试集基频 ' + test[0].frequency + ' Hz。'),
      '测试　24 个正常窗中误报 ' + fp + ' 个，24 个异常窗中漏报 ' + fn + ' 个。正确率 ' + accuracy + '%。',
      '验收　误报至多 1 窗且零漏报。' + verdict + '。' + summary,
      '资源　当前变换使用两个 128 点工作数组。若移植时每点占 4 字节，两数组共 1 024 字节，另计采集、栈与模型。实机仍要测每窗处理时间和内存峰值。',
      '复测　保留相同的测试样本，切换基频，比较固定频带和随转速移动的频带。实测时按设备与工况独立留出测试集。'
    ].join('\n');
    return {label, pass, verdict, metrics, points, limit, axis, summary, report, rows,
      columns:['样本集','配对编号','基频_Hz','真值','均方根_g','频带占比_pct',
        mode === 0 ? '门限_g' : '门限_pct','预测','测试结果','加速度序列_g_空格分隔']};
  }

  /** 一阶速度对象，零阶保持下按解析式更新。反馈延迟只影响本次读到的速度，
   * 判据始终使用对象的当前速度。末尾样本只用于读数，不再施加下一次控制。 */
  function control(mode) {
    const label = ['无延迟', '反馈延迟', '重新整定'][mode];
    const target = 1000, limit = 1100, dt = 0.005, delay = mode === 0 ? 0 : 4;
    const kp = 2, ki = mode === 2 ? 40 : 90, a = Math.exp(-dt / 0.075);
    const points = [0], rows = [];
    let integral = 0, lastOutside = -1;
    for (let k = 0; k <= 200; k++) {
      const speed = points[k], feedback = points[Math.max(0, k - delay)], error = target - feedback;
      if (Math.abs(speed - target) > target * 0.02) lastOutside = k;
      const row = [k * 5, target, round(speed, 6), round(feedback, 6), round(error, 6), round(integral, 6)];
      if (k === 200) { rows.push([...row, '', '终点']); break; }
      // 条件积分抗饱和。误差继续将控制量推向饱和区时，保留旧积分，避免累积欠账。
      const candidate = integral + ki * dt * error;
      const raw = kp * error + candidate, drive = Math.max(0, Math.min(1800, raw));
      const hold = (raw - drive) * error > 0;
      if (!hold) integral = candidate;
      rows.push([...row, round(drive, 6), hold ? '冻结' : '更新']);
      points.push(a * speed + (1 - a) * drive);
    }
    const peak = Math.max(...points), settled = lastOutside === 200 ? null : (lastOutside + 1) * 5;
    const settledText = settled === null ? '未稳定' : settled + ' ms';
    const pass = peak <= limit && settled !== null && settled <= 250;
    const verdict = pass ? '两项都达标' : peak > limit ? '峰值越限' : '稳定过慢';
    const axis = '实际转速（转/分）';
    const metrics = [['峰值', Math.round(peak) + ' 转/分'], ['稳定用时', settledText], ['反馈延迟', delay * 5 + ' ms']];
    const summary = [
      '控制器立即读到转速。记下最高转速，再切到「反馈延迟」，比较晚读 20 毫秒时的结果。',
      '电机超过目标后，控制器还以为速度不够。中途转速超过了 1 100 转/分。再选「重新整定」，看能否压低峰值。',
      '反馈仍然晚到。减弱积分作用后，最高转速和稳定用时都符合这次模拟的要求。'
    ][mode];
    const report = [
      '速度反馈 · ' + label + ' · 教学模拟',
      '目标　从静止阶跃到 1 000 转/分。每 5 ms 更新一次，共观察 1 秒。初始速度、过去速度和积分均为零。',
      '对象　一阶模型的时间常数为 75 ms，令 a = exp(−5/75)，下一拍速度 = a × 当前速度 + (1 − a) × 本拍指令。',
      '控制　比例积分（PI）控制器。比例增益 2，积分增益 ' + ki + ' /秒，读取' + (delay ? '四拍前的速度' : '当前速度') + '。误差 = 目标 − 读数。',
      '限幅　预估积分 = 拍初积分 + 积分增益 × 0.005 × 误差。指令 = 2 × 误差 + 预估积分，限制在 0 到 1 800 转/分。若越界且误差会继续推向该边界，下一拍沿用拍初积分。',
      '验收　实际峰值不超过 1 100 转/分，且 250 ms 内进入 980–1 020 转/分并保持到观察结束。稳定用时取最后一次越出该区间后的首个采样时刻。',
      '结果　峰值 ' + peak.toFixed(2) + ' 转/分，稳定用时 ' + settledText + '。' + verdict + '。' + summary,
      '复测　改变对象的时间常数或加入负载扰动，再检查峰值与稳定时间。一次阶跃不能证明全工况稳定，示例增益不可直接作为实机参数。'
    ].join('\n');
    return {label, pass, verdict, metrics, points, limit, axis, summary, report, rows,
      columns:['时间_ms','目标_rpm','实际_rpm','反馈_rpm','误差_rpm','拍初积分_rpm','指令_rpm','积分动作']};
  }

  /** 页面切换案例时调用。id 选择振动或速度闭环，mode 是从 0 开始的方案号。
   * 每次独立计算并返回图形、判定、CSV 表格和报告，避免前一次修改污染对照组。 */
  function run(id, mode = 0) {
    if (!Number.isInteger(mode) || mode < 0 || mode > 2) throw RangeError('实验方案号应为 0、1 或 2');
    if (id === 'vibration') return vibration(mode);
    if (id === 'control') return control(mode);
    throw RangeError('没有对应的工程实验');
  }
  return {run};
});
