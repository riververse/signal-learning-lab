/* 江河奔涌 · 第 3 周 BiSS-C 离线实验。无需安装依赖，运行 node biss-model.js。
 * 教学约定为单从站，已知边界，高位在先，初值全零。桥接层只模拟命令与结果，
 * 不包含实际芯片寄存器映射、线路或中断时序。可直接修改下方 makeFrame 参数再自测。
 * 校验参考 BiSS AN21 第 2 页、AN11 第 6 页，位宽和状态约定见 BiSS BP3。
 * https://biss-interface.com/downloads/
 */
(() => {
  'use strict';

  function bits(value, width) {
    if (!Number.isInteger(value) || value < 0 || value >= 2 ** width) throw RangeError('数值超出位宽');
    return value.toString(2).padStart(width, '0');
  }

  /** 输入受保护的比特串与校验宽度，输出已经按传输规则取反的校验值。 */
  function crc(data, width) {
    if (![4,6].includes(width) || !/^[01]+$/.test(data)) throw Error('请提供比特串和 4 或 6 位校验宽度');
    const mask = (1 << width) - 1;
    let reg = 0;
    for (const b of data) {
      const feedback = (reg >> (width - 1)) ^ Number(b);
      // x⁶+x+1 和 x⁴+x+1 去掉最高项后，剩余抽头均为 0x03。
      reg = ((reg << 1) & mask) ^ (feedback ? 3 : 0);
    }
    return reg ^ mask;
  }

  /** 从站模拟器。位置为 12 位单圈计数，nE 和 nW 均为低有效，返回 20 位数据通道。 */
  function makeFrame(position, nE = 1, nW = 1) {
    const data = bits(position, 12) + bits(nE, 1) + bits(nW, 1);
    return data + bits(crc(data, 6), 6);
  }

  /** 主站解析。保留原始字段供分析，业务层只有在 ok 为真时才可采用 position。 */
  function parseFrame(frame) {
    if (!/^[01]{20}$/.test(frame)) return {ok:false, reason:'LENGTH'};
    const check = bits(crc(frame.slice(0, 14), 6), 6);
    const reason = check !== frame.slice(14) ? 'CRC6' : frame[12] === '0' ? 'ERROR' : '';
    return {ok:!reason, reason, check, position:parseInt(frame.slice(0, 12), 2), warning:frame[13] === '0'};
  }

  /** AN11 表 3 的单字节读命令。返回逻辑 CDM 流，14 个空闲位也计入。
   * 只处理能立即应答的从站。真实设备还可能拉长等待、拒绝访问或需要重新同步。
   */
  function makeRead(id = 0, address = 0x60) {
    const head = '1' + bits(id, 3) + bits(address, 7);
    return '0'.repeat(14) + '1' + head + bits(crc(head, 4), 4) + '101' + '0'.repeat(13);
  }

  /** 已从连续位置帧的 CDS 位里提取并对齐的应答尾段，省略前面的 ID 分配。
   * 分别检查回显的读写位、起始、数据、数据校验和停止位。地址校验由从站负责。
   */
  function parseRead(reply) {
    if (!/^101[01]{12}0$/.test(reply)) return {ok:false, reason:'REPLY'};
    const data = reply.slice(3, 11), check = bits(crc(data, 4), 4);
    const ok = check === reply.slice(11, 15);
    return {ok, reason:ok ? '' : 'CRC4', check, value:parseInt(data, 2)};
  }

  function flip(s, index) {
    return s.slice(0, index) + (s[index] === '1' ? '0' : '1') + s.slice(index + 1);
  }

  /** 生成隔离的演示状态机。step() 每次处理一个桥接事件，返回处理后的快照。
   * 轮询预算是教学参数。错误时丢弃本次结果，先复位再允许新请求，不把上次读数当新样本。
   * run 负责演示同一采样请求，retry 则另发一条正常请求；现场驱动需按器件要求重新同步。
   */
  function create(mode = 'position', fault = 'normal', previous = mode === 'control' ? 1 : 1236) {
    const control = mode === 'control';
    const source = makeFrame(1237, fault === 'error' ? 0 : 1);
    const value = bits(2, 8), answer = '101' + value + bits(crc(value, 4), 4) + '0';
    const clean = control ? answer : source;
    const frame = fault === 'timeout' ? '' : fault === 'flip' ? flip(clean, control ? 8 : 9) : clean;
    let state = 'idle', last = previous, polls = 0, result = null, reason = '';
    function snapshot() {
      return {mode, fault, state, last, polls, result, reason, frame, clean,
        done:state === 'committed' || state === 'recovered'};
    }
    function step() {
      switch (state) {
        case 'idle': state = 'sent'; break;
        case 'sent': state = 'waiting'; break;
        case 'waiting':
          polls++;
          if (frame) state = 'received';
          else if (polls >= 2) {reason = 'TIMEOUT'; state = 'rejected';}
          break;
        case 'received':
          result = control ? parseRead(frame) : parseFrame(frame);
          reason = result.reason;
          state = result.ok ? 'checked' : 'rejected';
          break;
        case 'checked':
          last = control ? result.value : result.position;
          state = 'committed';
          break;
        case 'rejected': state = 'recovered'; break;
      }
      return snapshot();
    }
    function run() {
      for (let i = 0; i < 10; i++) {
        const current = step();
        if (current.done) return current;
      }
      throw Error('超出状态机推进预算');
    }
    return {snapshot, step, run, retry:() => create(mode, 'normal', last)};
  }

  /** 先对照手册给出的独立向量，再验证异常路径。返回逐项判定，供网页和命令行共用。 */
  function test() {
    const bad = create('position', 'flip'), rejected = bad.run();
    const timeout = create('position', 'timeout').run();
    return [
      ['AN21 位置校验向量', crc('010011010101', 6) === 0x1c],
      ['AN11 读地址 0x60', makeRead() === '0'.repeat(14) + '1100011000001011101' + '0'.repeat(13)],
      ['接纳正确位置', create().run().last === 1237],
      ['丢弃残缺帧', parseFrame(makeFrame(1237).slice(1)).reason === 'LENGTH'],
      ['位置或校验任一位翻转', Array.from(makeFrame(1237), (_, i) => parseFrame(flip(makeFrame(1237), i)).reason === 'CRC6').every(Boolean)],
      ['保留上次有效位置', rejected.reason === 'CRC6' && rejected.last === 1236],
      ['故障后重新采样', bad.retry().run().last === 1237],
      ['独立检查错误位', create('position', 'error').run().reason === 'ERROR'],
      ['警告随读数上报', parseFrame(makeFrame(9, 1, 0)).ok && parseFrame(makeFrame(9, 1, 0)).warning],
      ['超时退出', timeout.reason === 'TIMEOUT' && timeout.last === 1236 && timeout.state === 'recovered'],
      ['读回寄存器', create('control', 'normal', 0).run().last === 2],
      ['识别寄存器数据错误', create('control', 'flip', 0).run().reason === 'CRC4'],
      ['识别错误的应答头', parseRead('0000000000000000').reason === 'REPLY']
    ];
  }

  const api = {crc, makeFrame, parseFrame, makeRead, parseRead, create, test};
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      const checks = test();
      console.log('正常帧', makeFrame(1237), parseFrame(makeFrame(1237)));
      for (const [name, ok] of checks) console.log(ok ? '通过' : '失败', name);
      if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
    }
  } else window.RiverBiss = api;
})();
