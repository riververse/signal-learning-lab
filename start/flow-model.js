/* 百川汇流 · 两个离线工程的可重复教学数据。
 * 切换方案时从同一组输入重演。图表、验收和下载共用一次回放，不读取学习记录。
 * 事件以原子的先后顺序执行，耗时为构造值，不能当作任何芯片的性能数据。 */
(function (factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else window.RiverFlowModel = factory();
})(function () {
  'use strict';

  const strategies = ['仅保存地址', '版本守卫', '独立快照'];
  const revisions = ['平均更快', '修订版', '丢一帧', '算错一帧'];
  const notice = '教学模拟 · 数据全部由本页生成，未连接开发板。';

  /** 每个采集完成事件对应一次延后的消费。故意让第 17～19 帧连续完成，
   * 使第 17 帧的读请求排在同一槽的下一次写入之后。 */
  function trace() {
    const events = [];
    const add = (write, frame) => events.push({
      step: events.length + 1, write, frame, slot: frame % 2 ? 'A' : 'B'
    });
    for (let i = 1; i <= 32; i++) {
      add(true, i);
      if (i === 19) { add(false, 17); add(false, 18); }
      if (i !== 17 && i !== 18) add(false, i);
    }
    return events;
  }

  /** 从空队列重放指定片段。帧号同时充当数据标记和槽版本。
   * 读事件没有对应的写通知时，片段不是独立的复现用例，直接排除。
   * 窗口可以在复现瞬间停止，即使队列中仍有未消费的后续通知。 */
  function replay(events, mode) {
    const slots = { A: 0, B: 0 };
    const queue = [], rows = [], points = [], faults = [];
    for (const {step, write, frame, slot} of events) {
      let delivered = '', outcome = '入队';
      if (write) {
        slots[slot] = frame;
        // 期望帧号供独立裁判使用。仅地址方案不会依据它决定是否交付。
        queue.push({frame, slot, snapshot: mode === 2 ? slots[slot] : null});
      } else {
        const request = queue.shift();
        if (!request || request.frame !== frame || request.slot !== slot) return null;
        const current = slots[slot];
        if (mode === 1 && current !== request.frame) {
          outcome = '丢帧';
        } else {
          delivered = mode === 2 ? request.snapshot : current;
          outcome = delivered === request.frame ? '正确' : '错帧';
        }
        if (outcome !== '正确') faults.push({step, slot, frame, delivered, outcome});
      }
      points.push(queue.length);
      rows.push([step, write ? '写' : '读', slot, frame, slots.A || '', slots.B || '',
        queue.length, delivered, outcome]);
    }
    return {rows, points, faults};
  }

  /** 从短到长枚举连续窗口，按照故障种类、槽、预期帧和实际帧匹配。
   * 只有 64 个事件，穷举即可证明这里的“连续片段最短”，不声称任意子序列最短。 */
  function smallest(events) {
    const fault = replay(events, 0).faults[0];
    for (let n = 1; n <= events.length; n++) {
      for (let start = 0; start <= events.length - n; start++) {
        const part = events.slice(start, start + n);
        const hit = replay(part, 0)?.faults.some(f =>
          f.outcome === fault.outcome && f.slot === fault.slot &&
          f.frame === fault.frame && f.delivered === fault.delivered);
        if (hit) return part;
      }
    }
    throw Error('无法复现原始错帧，请检查事件顺序。');
  }

  function dma(mode) {
    const events = trace();
    const part = smallest(events);
    const {rows, points, faults} = replay(events, mode);
    const reads = events.filter(e => !e.write).length;
    const missed = faults.filter(f => f.outcome === '丢帧').length;
    const wrong = faults.length - missed;
    const correct = reads - missed - wrong;
    const pass = correct === reads;
    const verdict = pass ? '模拟通过' : wrong ? '错帧未拦截' : '交付不完整';
    const span = part[0].step + '～' + part[part.length - 1].step;
    const summary = [
      '第 36 步读取 A 时，第 19 帧已覆盖第 17 帧。只存地址会把新数据配给旧请求。',
      '第 36 步发现 A 的版本已变，拒绝交付。错帧被拦住，第 17 帧仍然丢失。',
      '第 33 步就把第 17 帧复制到独立存储。A 被覆盖后，仍能交付原来的数据。'
    ][mode];
    const peak = Math.max(...points);
    const report = [
      '百川汇流 · 双缓冲故障回放 · ' + strategies[mode], notice, '',
      '验收要求　每个读请求都应拿到对应帧，禁止错配或漏交。',
      '验收结果　' + verdict + '。' + summary,
      '正确交付 ' + correct + ' 帧，错帧 ' + wrong + ' 帧，丢帧 ' + missed + ' 帧。', '',
      '复现同一故障',
      '以仅保存地址为基线，从 ' + events.length + ' 个事件中找到最短连续片段，第 ' + span + ' 步，共 ' + part.length + ' 个事件。',
      '从空队列逐段重放，必须重新出现请求 A 的第 17 帧却交付第 19 帧。没有对应写通知的读取不算复现。',
      ...part.map(e => '第 ' + e.step + ' 步　' + (e.write ? '写入 ' : '请求读取 ') + e.slot + ' 的第 ' + e.frame + ' 帧。'),
      '同一片段的结果　' + strategies.map((name, i) =>
        name + '为' + (replay(part, i).faults[0]?.outcome || '正确')).join('，') + '。', '',
      '资源与反例',
      '待处理帧数等于入队次数减去消费次数，峰值为 ' + peak + '。双缓冲只有两个槽。版本校验能发现覆盖，无法找回原始数据。',
      '若每帧 64 字节，按峰值给快照队列预留 ' + peak * 64 + ' 字节净载荷，另计队列元数据与对齐。每帧复制一次，共复制 ' + reads * 64 + ' 字节。',
      '本例假定复制在下一次回写前完成。若快照复制期间发生覆盖，仍可能混帧。下一步要测复制的最坏耗时，并注入队满和回写重叠。'
    ].join('\n');
    return {
      pass, verdict, summary, report, points, limit: 2, markers: faults.map(f => f.step),
      metrics: [['正确交付', correct + ' / ' + reads + ' 帧'], ['错帧 / 丢帧', wrong + ' / ' + missed + ' 帧'],
        ['基线最短片段', '第 ' + span + ' 步']],
      columns: ['事件序号', '操作', '槽', '目标帧', '槽A当前帧', '槽B当前帧', '待处理帧数', '实际交付帧', '判定'], rows
    };
  }

  /** 200 个输入，给第 i 帧与第 i+100 帧加方向相反的时长扰动。
   * 各方案复用相同输入与基线。首版每十帧触发一次慢路径，修订版把工作摊到各帧。
   * 另外两版故意破坏交付与结果，检验性能判据能否正确拒绝它们。 */
  function perf(mode) {
    const count = 200, limit = 100;
    const rows = [], points = [], markers = [];
    const pairedBase = [], times = [];
    let missed = 0, wrong = 0, overdue = 0;
    for (let i = 0; i < count; i++) {
      const n = i + 1, x = (n * 17 + 13) % 256;
      const expected = 2 * x + 3;
      const jitter = (((i % 100) * 7 + 3) % 9 - 4) * (i < 100 ? 1 : -1);
      const base = 80 + jitter;
      const slow = n % 10 === 0;
      let us = (mode === 0 ? 63 : 69) + jitter;
      if (mode === 0 && slow) us += i < 120 ? 44 : 45;
      const absent = mode === 2 && n === 117;
      const output = absent ? null : expected + Number(mode === 3 && n === 117);
      if (absent) missed++;
      else {
        times.push(us);
        pairedBase.push(base);
        if (output !== expected) wrong++;
        if (us > limit) overdue++;
      }
      const outcome = absent ? '丢帧' : output !== expected ? '算错' : us > limit ? '超期' : '正确';
      if (outcome !== '正确') markers.push(n);
      // 图形留一个零占位，表格用空值表达缺失。缺帧不能计作瞬间完成。
      points.push(absent ? 0 : us);
      rows.push([n, x, expected, output ?? '', base, absent ? '' : us, limit, outcome]);
    }
    const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;
    const before = mean(pairedBase), after = mean(times);
    const gain = ((before - after) / before * 100).toFixed(1) + '%';
    const pass = !missed && !wrong && !overdue && after < before;
    const verdict = pass ? '模拟通过' : missed ? '交付不完整' : wrong ? '计算错误' : '超过时限';
    const summary = [
      '平均耗时下降 ' + gain + '，但有 ' + overdue + ' 帧超过 ' + limit + ' μs。保留基线，检查每十帧出现一次的慢路径。',
      '平均耗时下降 ' + gain + '，最慢一帧 ' + Math.max(...times) + ' μs。全部按期交付且结果正确，可以进入实机复测。',
      '第 117 帧没有交付。只比较收到的帧会漏掉这次失败，先查输入与输出序号。',
      '第 117 帧按时返回，计算结果却偏大 1。先定位偏差，再评估速度。'
    ][mode];
    const report = [
      '百川汇流 · 性能回归对照 · ' + revisions[mode], notice, '',
      '验收要求　' + count + ' 帧全部交付，逐帧结果符合 2 × 输入值 + 3，每帧耗时不超过 ' + limit + ' 微秒，平均耗时低于基线。',
      '验收结果　' + verdict + '。' + summary,
      '超期 ' + overdue + ' 帧，丢失 ' + missed + ' 帧，算错 ' + wrong + ' 帧。',
      '异常帧序号　' + (markers.join('、') || '无'), '',
      '怎样计算',
      '在相同输入序号上配对，共 ' + times.length + ' 对。缺失时保留空值，单独判失败，耗时统计中排除对应的两项。',
      '基线均值 ' + before.toFixed(2) + ' 微秒，候选均值 ' + after.toFixed(2) + ' 微秒，候选最大值 ' + Math.max(...times) + ' 微秒。',
      '平均耗时降幅等于两者均值之差除以基线均值，使用未舍入的数据计算得 ' + gain + '。', '',
      '反例与下一步',
      '平均耗时下降，依然可能有少数帧超过期限。只看已返回帧的耗时，还会漏掉丢帧或算错。',
      '若每帧保留 4 个 32 位字段，缓存全部记录需要 ' + count * 16 + ' 字节净载荷。持续输出还会占用带宽。',
      '固定输入、时钟、编译选项和负载，分别打开与关闭跟踪，测量记录开销并复跑基线和候选。这里的样本最大值不能证明最坏执行时间。'
    ].join('\n');
    return {
      pass, verdict, summary, report, points, limit, markers,
      metrics: [['平均耗时', after.toFixed(2) + ' μs'], ['超期', overdue + ' 帧'], ['算错 / 丢帧', wrong + ' / ' + missed + ' 帧']],
      columns: ['帧序号', '输入值', '期望值', '实际值', '基线耗时(微秒)', '候选耗时(微秒)', '时限(微秒)', '判定'], rows
    };
  }

  /** 切换工程或方案时调用。id 取 dma 或 perf，mode 为从零开始的方案序号。
   * 返回独立的验收、图表、表格与报告。markers 从 1 起算，和导出的行号一致。
   * DMA 曲线画每步后的队长，参考线为物理槽数。性能曲线以微秒为单位，缺帧用零标记。 */
  function run(id, mode = 0) {
    const names = id === 'dma' ? strategies : id === 'perf' ? revisions : null;
    if (!names || !Number.isInteger(mode) || mode < 0 || mode >= names.length) throw RangeError('未知工程或方案');
    return id === 'dma' ? dma(mode) : perf(mode);
  }
  return {run};
});
