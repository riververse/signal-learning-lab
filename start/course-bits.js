/* 第一周周三随堂练习。和完整实验共用 BiSS-C 模型，只展示读位置、读寄存器
 * 两条路径。没有定时器，每次点击推进一个处理步骤，留出时间核对候选值。 */
(() => {
  'use strict';

  const steps = {idle:0, sent:1, waiting:2, received:3, checked:4, rejected:4, committed:5, recovered:5};
  const position = [['位置',12], ['状态',2], ['CRC6',6]];
  const control = [['回显与起始',3], ['数据',8], ['CRC4',4], ['停',1]];
  const format = (value, read) => read ? '0x' + value.toString(16).toUpperCase().padStart(2,'0') : String(value);

  /** 周三正文创建后调用。container 为操作题下的容器，重复挂载保留进度。
   * 每个容器拥有独立的模型，不写课程完成记录。无返回值。 */
  function mount(container) {
    if (container.querySelector('.cb-lab')) return;
    const model = window.RiverBiss;
    if (!model) {
      container.textContent = '读帧模型未加载，请刷新后重试。';
      return;
    }
    const lab = document.createElement('div');
    lab.className = 'cb-lab';
    lab.innerHTML = `
      <div class="cb-modes" role="group" aria-label="读取方式">
        <button type="button" data-mode="position">单帧读位置</button>
        <button type="button" data-mode="control">跨帧读寄存器</button>
      </div>
      <div class="cb-path" aria-label="处理进度"><span>发送</span><span>等待</span><span>取回</span><span>校验</span><span>提交</span></div>
      <div class="cb-bits"></div>
      <div role="status" aria-atomic="true">
        <div class="cb-values">
          <span>候选值 <b class="cb-candidate"></b></span>
          <span>有效值 <b class="cb-last"></b></span>
        </div>
        <div class="cb-note"></div>
      </div>
      <div class="cb-actions">
        <button type="button" class="cb-next">下一步</button>
        <button type="button" class="cb-flip">翻转一位</button>
      </div>`;
    const get = selector => lab.querySelector(selector);
    const modes = lab.querySelectorAll('[data-mode]');
    const next = get('.cb-next'), flip = get('.cb-flip');
    let machine;

    // waiting 时拆开演示跨帧应答的前 11 位。模型只在取回整段后才进入解析，
    // 此处用圆点表示尚未展示的位，不能用 0 填充或提前提交假设的结果。
    function showBits(d, read, count) {
      let i = 0;
      get('.cb-bits').innerHTML = (read ? control : position).map(([name, width]) => {
        let bits = '';
        for (let n = 0; n < width; n++, i++) {
          if (i >= count) bits += '·';
          else if (d.frame[i] !== d.clean[i]) bits += '<mark>' + d.frame[i] + '</mark>';
          else bits += d.frame[i];
        }
        return '<span>' + name + '<b>' + bits + '</b></span>';
      }).join('');
    }

    function paint(d) {
      const read = d.mode === 'control', step = steps[d.state], bad = Boolean(d.reason);
      const count = step >= 3 ? d.frame.length : read && step === 2 ? 11 : 0;
      showBits(d, read, count);
      modes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === d.mode)));
      flip.setAttribute('aria-pressed', String(d.fault === 'flip'));
      next.textContent = !d.done ? '下一步' : bad ? '恢复正常帧' : '重新开始';
      lab.dataset.state = d.state;
      const path = get('.cb-path').children;
      path[3].textContent = bad ? '丢弃' : '校验';
      path[4].textContent = bad ? '恢复' : '提交';
      for (const [i, el] of [...path].entries()) {
        el.classList.toggle('cb-past', i + 1 < step);
        if (i + 1 === step) el.setAttribute('aria-current','step');
        else el.removeAttribute('aria-current');
      }

      // 读出数值不等于协议校验通过。候选值允许从已显示的字段换算，
      // 右栏始终绑定模型的 last，只有模型提交后才会改变。
      const field = read ? d.frame.slice(3,11) : d.frame.slice(0,12);
      const candidate = count ? format(parseInt(field,2), read) : '—';
      const last = format(d.last, read);
      get('.cb-candidate').textContent = candidate;
      get('.cb-last').textContent = last;
      const received = read ? d.frame.slice(11,15) : d.frame.slice(14);
      const mismatch = '复算 ' + d.result?.check + '，与收到的 ' + received + ' 不符。';
      const notes = {
        idle: (d.fault === 'flip' ? '本轮翻转一位。' : '') + (read ? '读地址 0x60。' : '读一次位置。') + '先猜一猜，第几步会改写有效值？',
        sent: '串行外设接口（SPI）已把命令交给协议桥。还没取回数据。',
        waiting: read ? '每帧回一位。先看前 11 位，虽能读出 ' + candidate + '，还缺 4 位校验和 1 位停止位。'
          : '协议桥正在等编码器锁存位置并传回数据。圆点代表还没收到的位。',
        received: read ? '已拼齐 16 位应答尾段。接下来核对回显、起止位和数据的 CRC4。'
          : '取回 20 位，前 12 位读作 ' + candidate + '。把两个状态位也算进 CRC6。',
        checked: '复算 ' + d.result?.check + '，与收到的一致。' + (read ? '回显和起止位正确。' : '设备没有报错。') + '还差提交。',
        committed: '已提交 ' + last + '。' + (read ? '单帧的位置校验无法替代整段应答的检查。' : '到这一步，有效值才更新。试试翻转一位。'),
        rejected: mismatch + '丢弃 ' + candidate + '，保留 ' + last + '。',
        recovered: mismatch + '已恢复待命。保留 ' + last + '，下一次要重新读取。'
      };
      get('.cb-note').textContent = (step ? '第 ' + step + ' 步 · ' + path[step-1].textContent + '　' : '') + notes[d.state];
    }

    // 换题时从同一起点做对照。故障后的恢复沿用刚才的有效值，另发正常请求，
    // 不能直接修改被拒收的位流，也不能把保留值当作一次成功的新采样。
    function start(mode, fault) {
      machine = model.create(mode, fault);
      paint(machine.snapshot());
    }
    modes.forEach(b => b.onclick = () => start(b.dataset.mode, 'normal'));
    flip.onclick = () => {
      const d = machine.snapshot();
      start(d.mode, d.fault === 'flip' ? 'normal' : 'flip');
    };
    next.onclick = () => {
      const d = machine.snapshot();
      if (!d.done) paint(machine.step());
      else if (d.reason) {
        machine = machine.retry();
        paint(machine.run());
      } else start(d.mode, 'normal');
    };
    start('position', 'normal');
    container.append(lab);
  }
  window.RiverCourseBits = {mount};
})();
