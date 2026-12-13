/* 第 3 周实验。位流、校验和结论全部来自同一份可下载模型。 */
(() => {
  'use strict';
  const lab = document.getElementById('biss-lab'), model = window.RiverBiss;
  if (!lab) return;
  if (!model) {
    lab.textContent = '实验模型未加载，请刷新重试。原练习步骤仍可阅读。';
    return;
  }
  const $ = selector => lab.querySelector(selector);
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const states = {idle:0, sent:1, waiting:2, received:3, checked:4, rejected:4, recovered:5, committed:5};
  const titles = ['待命', '发命令', '等就绪', '取回', '校验', '提交'];
  // 不占用计划复选框或周次选择器。原计划按 .task input 统计完成数。
  lab.innerHTML = `
    <h4>这次读数能提交吗？</h4>
    <nav aria-label="模拟任务">
      <button type="button" data-mode="position">单帧读位置</button>
      <button type="button" data-mode="control">跨帧读寄存器</button>
    </nav>
    <p class="bl-guide"></p>
    <div class="bl-trace">
      <div class="bl-head"><span></span><b></b></div>
      <svg viewBox="0 0 480 93" role="img" aria-label="模拟比特序列"></svg>
      <div class="bl-fields"></div>
    </div>
    <div class="bl-scenarios" role="group" aria-label="故障注入">
      <button type="button" data-fault="normal">正常</button>
      <button type="button" data-fault="flip">翻转一位</button>
      <button type="button" data-fault="error">设备报错</button>
      <button type="button" data-fault="timeout">桥接超时</button>
    </div>
    <div class="bl-path" aria-label="单片机处理步骤">${titles.map(t=>'<span>'+t+'</span>').join('')}</div>
    <div class="bl-result" role="status" aria-atomic="true"><b></b><span></span></div>
    <div class="bl-buttons">
      <button type="button" data-act="step">下一步</button>
      <button type="button" data-act="run">运行到底</button>
      <button type="button" data-act="reset">重置</button>
    </div>
    <details class="bl-notes">
      <summary>读懂位流、桥接与校验</summary>
      <p><b>沿一帧看。</b>锁存后，主站等到应答、起始位和从站控制位（CDS）。这里从后面的数据通道开始画，省略前导、停止位和超时段。图中每格一位，高位在前。</p>
      <p><b>把状态位算进去。</b>本例把 12 位位置和 2 位状态一起送入循环冗余校验（CRC）。错误位 nE、警告位 nW 都是 0 有效。CRC6 初值为 0，多项式为 0x43，发送前取反。校验通过仍要看状态与采样时间。</p>
      <p><b>沿多帧看。</b>每个周期主站可送 1 个控制位（CDM），从站返回 1 个 CDS。示例读从站 0 的寄存器 0x60，命令按 AN11 表 3 编排，含开头 14 个空闲位。下方是逻辑位序，尚未转换成线电平。</p>
      <code>CDM　${model.makeRead().match(/.{1,8}/g).join(' ')}</code>
      <p>命令头中的选择位、从站号和地址一起算 CRC4，结果为 1011。读应答的 CRC4 只覆盖 8 位数据。两处均用多项式 0x13、零初值、发送前取反。实验只解析已对齐的应答尾段，略去地址分配和起始位延迟。</p>
      <p><b>分清两次完成。</b>单片机通过串行外设接口（SPI）下发请求。SPI 写完时，协议桥可能仍在等传感器。这里假设桥接层能给出原始字段，轮询上限设为两次。实机应按芯片手册核对缓冲格式、超时和清错流程。</p>
      <div class="bl-refs">
        <a href="https://biss-interface.com/wp-content/uploads/2025/07/BiSS_BP3_profile_A3en-19.pdf#page=2">BP3 帧字段 ↗</a>
        <a href="https://biss-interface.com/wp-content/uploads/2025/07/BiSS_AN21_appnote_A1en.pdf#page=2">AN21 校验样例 ↗</a>
        <a href="https://biss-interface.com/wp-content/uploads/2025/07/BiSS_AN11_appnote_BiSS_C_REGISTER_ACCESS_DETAILS_A3en.pdf#page=6">AN11 读命令 ↗</a>
        <a href="https://www.ichaus.de/product/ic-mbe/">iC-MBE 主站芯片 ↗</a>
      </div>
    </details>
    <div class="bl-test">
      <button type="button" data-act="test">运行自动验证</button>
      <a download="biss-model.js" href="biss-model.js">下载解析程序与测试 ↓</a>
    </div>
    <p class="bl-check" role="status"></p>
    <small>下载后用 Node.js 离线运行 <code>node biss-model.js</code></small>`;
  let machine, mode = 'position', fault = 'normal', timer = 0;
  const trace = $('.bl-trace'), fields = $('.bl-fields'), svg = $('svg');
  const run = $('[data-act="run"]'), step = $('[data-act="step"]');

  /** 把逻辑位映射到等宽格，变动位用圈标出。桥接超时只显示空轨迹，避免将旧值当成新帧。 */
  function draw(data) {
    const read = mode === 'control', length = data.clean.length;
    const parts = read ? [['读写 / 起始',3],['数据',8],['CRC4',4],['停',1]]
      : [['位置',12],['状态',2],['CRC6',6]];
    $('.bl-head span').textContent = read ? '模拟应答尾段 · CDS' : '模拟位置通道 · 20 位';
    $('.bl-guide').textContent = read
      ? '从连续帧中每次取一位，拼出读应答。切换到翻转一位，检查寄存器值能否更新。'
      : '先运行一帧，再翻转一位试试。观察收到的新位置何时能替换上次的有效值。';
    if (!data.frame) {
      svg.innerHTML = '<path stroke="#99c4ba" stroke-dasharray="5 7" d="M5 61H475"/><text x="240" y="40">等待桥接完成</text>';
      svg.setAttribute('aria-label', '未收到新数据');
      fields.textContent = '模拟超时，尚无可用数据。';
      return;
    }
    const w = 480 / length, groups = [], labels = [], path = [];
    let i = 0;
    for (const [j,[label, count]] of parts.entries()) {
      groups.push('<rect x="'+(w*i)+'" width="'+(w*count)+'" height="93" fill="'+(j%2?'#ffffff0d':'#0000')+'"/>');
      labels.push('<span>'+label+' <b>'+data.frame.slice(i,i+count)+'</b></span>');
      for (let n = 0; n < count; n++, i++) {
        const mid = (i + .5) * w, y = data.frame[i] === '1' ? 15 : 49;
        path.push((i?'L':'M') + i*w + ' ' + y + 'H' + (i+1)*w);
        groups.push('<path d="M'+(w*i)+' 8v48" stroke="#ffffff24" />');
        if (data.frame[i] !== data.clean[i]) groups.push('<circle cx="'+mid+'" cy="75" r="11" fill="#a83c19" stroke="#ffc397"/>');
        groups.push('<text x="'+mid+'" y="81">'+data.frame[i]+'</text>');
      }
    }
    svg.innerHTML = groups.join('') + '<path class="bl-signal" d="'+path.join('')+'"/>';
    svg.setAttribute('aria-label', '模拟位流，高位在前，'+data.frame.split('').join(' '));
    fields.innerHTML = labels.join('');
  }

  /** 每个事件只改变一步。状态和读数一起更新，让“已收到”与“可使用”可分别观察。 */
  function paint(d) {
    const read = mode === 'control', stage = states[d.state];
    const value = x => read ? '0x'+x.toString(16).toUpperCase().padStart(2,'0') : String(x);
    const parsed = d.result;
    const failed = Boolean(d.reason);
    $('.bl-head b').textContent = '有效值 '+value(d.last);
    for (const [i, n] of [...$('.bl-path').children].entries()) {
      n.textContent = failed && i >= 4 ? (i===4?'丢弃':'恢复') : titles[i];
      n.classList.toggle('bl-active', i === stage);
      n.classList.toggle('bl-past', i < stage);
      n.classList.toggle('bl-skipped', d.reason === 'TIMEOUT' && i === 3);
    }
    const rejected = {
      TIMEOUT:'两次轮询都未就绪，取消请求，丢弃迟到结果。',
      ERROR:'CRC6 一致，但 nE 为 0。设备报告错误，本次读数作废。',
      CRC6:'收到位置 '+parsed?.position+'。复算 '+parsed?.check+'，与收到的 '+d.frame.slice(14)+' 不符。',
      CRC4:'复算 '+parsed?.check+'，与应答中的 '+d.frame.slice(11,15)+' 不符。'
    };
    const notes = {
      idle:['待命',read?'试读地址 0x60，模拟设备应返回 0x02。':'上次有效位置为 '+d.last+'。本次模拟位置为 1237。'],
      sent:['SPI 写入完成','协议桥已收到命令。此时还不能更新控制任务的输入。'],
      waiting:['等待协议桥', d.polls?'第一次轮询未就绪，剩一次机会。':read?'桥接层逐帧发送控制位，等待读应答。':'等待主站完成锁存、收数，再读缓冲区。'],
      received:['已取回',read?'对齐读写回显和起始位，再取 8 位数据、4 位校验和停止位。':'拆出 12 位位置、2 位状态、6 位校验，暂不采用新值。'],
      checked:['校验通过',read?'读写回显、起止位与数据 CRC4 一致，可提交 0x02。':'复算 CRC6 得 '+parsed?.check+'，与接收值一致。nE 和 nW 都为 1。'],
      committed:['已提交','本次有效值更新为 '+value(d.last)+'。试试翻转一位，比较结果。'],
      rejected:['已丢弃',rejected[d.reason]],
      recovered:['已恢复',rejected[d.reason]+' 保留 '+value(d.last)+'，等待新请求。']
    };
    lab.dataset.outcome = failed ? 'bad' : d.state === 'committed' ? 'good' : '';
    $('.bl-result b').textContent = notes[d.state][0];
    $('.bl-result span').textContent = notes[d.state][1];
    trace.classList.toggle('bl-read', d.state === 'received');
    step.textContent = d.done ? failed ? '恢复正常帧' : '重新开始' : '下一步';
    step.disabled = Boolean(timer);
    run.disabled = d.done;
    run.textContent = timer ? '暂停' : '运行到底';
  }

  function stop() { clearInterval(timer); timer = 0; }
  function reset(previous) {
    stop();
    machine = model.create(mode, fault, previous);
    for (const button of lab.querySelectorAll('[data-mode],[data-fault]')) {
      button.hidden = mode === 'control' && button.dataset.fault === 'error';
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode || button.dataset.fault === fault));
    }
    draw(machine.snapshot()); paint(machine.snapshot());
  }
  function advance() {
    const next = machine.step();
    if (next.done) stop();
    paint(next);
  }
  lab.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) {mode = b.dataset.mode; fault = 'normal'; reset(); return;}
    // 故障只作用于下一次传输。保留上次确认的值，让读者能核对坏帧是否覆盖了它。
    if (b.dataset.fault) {fault = b.dataset.fault; reset(machine.snapshot().last); return;}
    switch (b.dataset.act) {
      case 'reset': reset(); break;
      case 'step':
        if (!machine.snapshot().done) {advance(); break;}
        if (machine.snapshot().reason) {fault = 'normal'; reset(machine.snapshot().last); paint(machine.run());}
        else reset();
        break;
      case 'run':
        if (timer) {stop(); paint(machine.snapshot()); break;}
        if (calm.matches) {paint(machine.run()); break;}
        timer = setInterval(advance, 790); advance(); break;
      case 'test': {
        const checks = model.test(), failed = checks.filter(([, ok])=>!ok);
        $('.bl-check').textContent = failed.length ? '未通过 · '+failed.map(([n])=>n).join('、')
          : checks.length+' 项验证通过，含两组官方向量、单比特翻转、报错与超时恢复。';
        if (!failed.length) window.dispatchEvent(new CustomEvent('river:biss-verified',{detail:{passed:checks.length}}));
        break;
      }
    }
  });
  function pause() { if (timer) {stop(); paint(machine.snapshot());} }
  lab.closest('details')?.addEventListener('toggle',e=>{if (!e.target.open) pause();});
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause();});
  reset();
})();
