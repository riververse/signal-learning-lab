/* 百川汇流 · 四个由旧知识组合出的工程。数据全为教学构造值。
 * 每次切换方案都用相同输入从头计算，不读取学习进度，也不写入任何存储。 */
(function (create) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = create();
  else window.RiverFlowKits = create();
})(function () {
  'use strict';

  /** 取消后同槽复用。队列满时保留原消息，再次投递时不能改成新版本。
   * 8 位时钟从 255 回到 0。只有本例中相隔不到半圈的时刻才能这样比较。 */
  function timer(mode) {
    const slot = 'A';
    const old = {slot, version:7};
    const active = {slot, version:8, due:(255 + 2) & 255};
    const rows = [[254, '第 7 版', '到期', '队满待发'], [255, '第 8 版', '取消重建', '到期值 1']];
    const executed = [];
    const pending = [old];
    for (const tick of [0, 1]) {
      if (tick === active.due) pending.push({slot, version:active.version});
      // 每一拍只处理当前批次。延后的消息留给下一拍，不阻塞新消息。
      for (const item of pending.splice(0)) {
        let outcome;
        if (item.slot !== active.slot || (mode === 2 && item.version !== active.version)) {
          outcome = '丢弃旧版';
        } else if (mode !== 0 && ((tick - active.due) & 255) >= 128) {
          pending.push(item);
          outcome = '等到期';
        } else {
          executed.push(item.version);
          outcome = item.version === active.version ? '正常执行' : '误执行';
        }
        rows.push([tick, '第 8 版', '第 ' + item.version + ' 版', outcome]);
      }
    }
    const pass = executed.length === 1 && executed[0] === active.version;
    return {
      columns:['时钟', '槽内版本', '事件', '处理'], rows, pass,
      verdict:pass ? '只执行新版' : '旧消息误执行',
      summary:[
        '时钟从 255 回到 0，旧消息终于能入队。只看槽号，已取消的第 7 版也会执行，新旧共执行 2 次。',
        '等到时钟为 1 再处理旧消息，仍会执行 2 次。仅检查是否到期，无法分辨两条消息属于哪次预约。',
        '重试时仍带着第 7 版的编号，与槽内的第 8 版不符，所以丢弃。本次只有新版执行了 1 次。'
      ][mode],
      rule:'时钟只有 8 位。第 7 版在 254 到期时队列已满，255 时取消并复用原槽，新版定在两拍后执行。只允许新版执行一次。若编号在旧消息消失前重复，还需扩大编号范围或清理旧消息。'
    };
  }

  /** 模拟文件尾被截断。每条占 8 字节，序号只用于示例中这三条固定内容的记录。
   * 读者从文件头开始验证，遇到第一条不完整或校验不符的记录就停止。 */
  function journal(mode) {
    const sum = bytes => bytes.reduce((total, byte) => (total + byte) & 255, 0);
    const record = seq => {
      const head = [0xa5, seq, 12, 34, 56, 78];
      return [...head, sum(head), 0x5a];
    };
    const file = [...record(41), ...record(42), ...record(43).slice(0, 3)];
    function scan() {
      const ids = [];
      for (let i = 0; i + 8 <= file.length; i += 8) {
        const part = file.slice(i, i + 8);
        if (part[0] !== 0xa5 || part[7] !== 0x5a || part[6] !== sum(part.slice(0, 6))) break;
        ids.push(part[1]);
      }
      return ids;
    }
    const rows = [];
    function snapshot(action) {
      const ids = scan();
      rows.push([action, file.length, ids.at(-1), ids.length]);
    }
    snapshot('断写');
    if (mode > 0) file.length = scan().length * 8;
    snapshot(mode > 0 ? '截尾' : '保留尾部');
    for (const seq of [42, 43]) {
      const skip = mode === 2 && scan().includes(seq);
      if (!skip) file.push(...record(seq));
      snapshot((skip ? '跳过 ' : '追加 ') + seq);
    }
    const ids = scan();
    const pass = ids.join(',') === '41,42,43' && file.length === 8 * ids.length;
    return {
      columns:['动作', '总字节', '末条号', '可读条数'], rows, pass,
      verdict:pass ? '完整且无重复' : mode === 0 ? '记录错位' : '重复写入',
      summary:[
        '第 43 条只写完了 3 个字节。直接在后面追加，后续记录全部错位。文件有 35 字节，按原格式却只能读到第 42 条。',
        '先退回到第 16 字节末尾，记录重新对齐。但第 42 条的确认丢了，重发后读到 41、42、42、43。',
        '先去掉末尾 3 个字节，再跳过已写好的第 42 条。恢复后共 24 字节，41、42、43 各读到一次。'
      ][mode],
      rule:'每条 8 字节，逐条检查长度、首尾标识和校验和。重启后重发 42、43，要求两条都能完整读回且各出现一次。只模拟末尾断写，未验证真实文件系统掉电后的行为。'
    };
  }

  /** 一秒拆成 1 000 个独立的毫秒窗口，十个窗口各有 200 次突发调用。
   * 每次开销统一取完整调用的增量。局部直调仍执行同样的功能，只减少封装次数。 */
  function port(mode) {
    const mhz = mode === 1 ? 120 : 80;
    const extra = mode === 1 ? 24 : 40;
    const calls = Array.from({length:1000}, (_, i) => i % 100 === 0 ? 200 : i % 100 <= 18 ? 19 : 18);
    const wrapped = calls.map(n => mode === 2 && n === 200 ? n - 120 : n);
    const total = wrapped.reduce((sum, n) => sum + n, 0);
    const peak = Math.max(...wrapped);
    const share = n => 100 * n * extra / (mhz * 1000);
    const percent = x => Number(x.toFixed(2)) + '%';
    const average = share(total / 1000), worst = share(peak);
    const pass = average <= 2 && worst <= 5;
    const rows = [
      ['整秒', total, total * extra, percent(average)],
      ['普通 1 ms', 18, 18 * extra, percent(share(18))],
      ['最忙 1 ms', peak, peak * extra, percent(worst)]
    ];
    return {
      columns:['范围', '封装次数', '新增周期', '占比'], rows, pass,
      verdict:pass ? (mode === 1 ? '可保留封装' : '局部直调达标') : '突发超预算',
      summary:[
        '平台甲每秒平均只多用 1%，但最忙的 1 毫秒要多用 10%。这个窗口只留了 5%，不能仅凭平均值保留整层封装。',
        '平台乙每次多用 24 个周期，最忙时占 4%，平均占 0.4%。按本例这两项预算，可在平台乙保留封装。',
        '平台甲在 10 个突发窗口里各改用 120 次直接调用，其余仍走封装。最忙时降到 4%，平均降到 0.94%。'
      ][mode],
      rule:'每秒调用 2 万次。用封装次数乘完整调用新增的 ' + extra + ' 个周期，再除以同期可用周期。主频 ' + mhz + ' MHz，整秒平均上限 2%，最忙 1 毫秒上限 5%。此估算不能代替中断延迟实测。'
    };
  }

  /** 唤醒后逐次检查缓存、外设及采样完成状态。就绪只代表可以开始采样。
   * 以采样所属轮次判定时效，即使新旧读数相同也不能把旧缓存当成新结果。 */
  function wake(mode) {
    const round = 9;
    const rows = [];
    let accepted = null;
    for (const ms of [0, 2, 4, 6]) {
      const ready = ms >= 4;
      const sample = ms < 6 ? {round:8, value:18} : {round:9, value:23};
      const eligible = mode === 0 || (ready && (mode === 1 || sample.round === round));
      let result = '等待';
      if (accepted) result = '已交付';
      else if (eligible) {
        accepted = sample;
        result = sample.round === round ? '接收' : '误收';
      }
      rows.push([ms, ready ? '已就绪' : '未就绪', sample.value + (sample.round === round ? ' · 本轮' : ' · 旧值'), result]);
    }
    const pass = accepted?.round === round;
    return {
      columns:['毫秒', '外设', '缓存', '首帧'], rows, pass,
      verdict:pass ? '首帧来自本轮' : '交付了旧值',
      summary:[
        '唤醒时缓存里还有上一轮的 18，立即读出会把它当成本轮首帧。此时外设还没准备好。',
        '等到第 4 毫秒，外设已能工作，但缓存里仍是 18。只看就绪标志，仍会交付旧值。',
        '第 6 毫秒采样完成，缓存更新为本轮的 23，才允许交付。即使新旧数值相同，也能用轮次区分。'
      ][mode],
      rule:'每 2 毫秒检查一次。采样完成时才一起更新数值和轮次，首帧必须来自本轮。实际应用还要设等待期限，超时应报告失败，不能用旧值冒充新数据。'
    };
  }

  const kinds = {
    timer:[timer, ['只认槽位', '再等到期', '核对版本']],
    journal:[journal, ['直接续写', '截掉残尾', '再按号去重']],
    port:[port, ['平台甲全封装', '平台乙全封装', '平台甲局部直调']],
    wake:[wake, ['读旧缓存', '等就绪', '等本轮采样']]
  };
  function project(id) {
    if (typeof id !== 'string' || !Object.hasOwn(kinds, id)) throw RangeError('没有这项组合工程');
    return kinds[id];
  }
  /** 首次展示或切换工程时，按方案顺序返回按钮名称的独立副本。 */
  function labels(id) {
    return project(id)[1].slice();
  }
  /** 按工程标识和从 0 起算的方案号回放。表格和判据均为本次独立计算的结果。 */
  function run(id, mode = 0) {
    const [model, names] = project(id);
    if (!Number.isInteger(mode) || mode < 0 || mode >= names.length) throw RangeError('方案号应为 0、1 或 2');
    return {label:names[mode], ...model(mode)};
  }
  return {labels, run};
});
