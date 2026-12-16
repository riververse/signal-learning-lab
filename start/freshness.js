/* 第 1 周的时效实验。五个合成事件与 feedback_lab.py 一致，改变条件后从第一帧重新回放。 */
(() => {
  'use strict';
  const root = document.getElementById('freshness');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const frames = [
    // 场景、发送序号、采样时刻、传输耗时（均为微秒）、是否翻转位置最低位。
    ['正常', 100, 10000, 200, false],
    ['乱序', 99, 9000, 2000, false],
    ['位翻转', 101, 11000, 200, true],
    ['试验', 102, 12000, 1100, false],
    ['恢复', 103, 14000, 200, false]
  ];
  const columns = ['场景','转速_rpm','时限_us','发送序号','采样_us','到达_us','传输耗时_us','CRC',
    '仅查CRC时滞后_度','综合判定','最近接收序号','最近接收帧年龄_us','最近接收帧状态','最近接收位置_度','未超龄位置_度'];

  /** 字节串的教学校验，初值 0，高位先行。此处不使用任何特定器件的协议。 */
  function checksum(bytes) {
    let crc = 0;
    for (const n of bytes) {
      crc ^= n;
      for (let i=0; i<8; i++) crc = ((crc << 1) ^ ((crc & 128) ? 7 : 0)) & 255;
    }
    return crc;
  }

  /** 返回按到达顺序排列的五帧和各自判定后的状态快照。拒收不刷新已接收帧的时钟。 */
  function replay(rpm, limit, testDelay) {
    let last = null;
    return frames.map(([name,seq,sampled,delay,corrupt]) => {
      if (seq===102) delay = testDelay;
      const arrival = sampled + delay;
      const bytes = new Uint8Array(12), packet = new DataView(bytes.buffer);
      // 三个大端无符号整数分别表示序号、时间戳和转角（毫度）。
      packet.setUint32(0,seq);
      packet.setUint32(4,sampled);
      packet.setUint32(8,Math.floor(rpm*6*sampled/1000)%360000);
      const crc = checksum(bytes);
      if (corrupt) bytes[11] ^= 1;
      const valid = checksum(bytes) === crc;
      const lag = valid ? (rpm*6*delay/1e6).toFixed(2) : '';
      let reason;
      if (!valid) reason = '拒绝 · 校验失败';
      else {
        const n = packet.getUint32(0), stamp = packet.getUint32(4), age = arrival - stamp;
        if (last && n <= last.seq) reason = '拒绝 · 乱序';
        else if (age < 0 || age > limit) reason = '拒绝 · 超时';
        else {
          reason = '接收';
          last = {seq:n, stamp, angle:(packet.getUint32(8)/1000).toFixed(3)};
        }
      }
      const age = last ? arrival - last.stamp : null;
      const state = !last ? '无记录' : age > limit ? '已过期' : '未超龄';
      const fields = [name,rpm,limit,seq,sampled,arrival,delay,valid?'通过':'失败',
        lag,reason,last?.seq??'',age??'',state,last?.angle??'',state==='未超龄'?last.angle:''];
      return {seq,valid,lag,reason,age,state,last,fields,delay};
    });
  }

  // 以原生选择器保留键盘和触摸操作，也避免把实验参数当作学习计划的完成勾选。
  const options = (values,selected,unit) => values.map(n =>
    '<option value="'+n+'"'+(n===selected?' selected':'')+'>'+n+' '+unit+'</option>').join('');
  root.innerHTML = [
    '<h4>五帧回放 · 校验通过，位置就能用吗？</h4>',
    '<p class="fr-guide">按到达顺序读表。点一行，上方会显示当时的决定和手里还剩哪一帧。</p>',
    '<button class="fr-preset" type="button" hidden></button>',
    '<div class="fr-controls">',
    '<label>轴转速<select id="fr-rpm">'+options([0,60,300,600,1200,3000],600,'转/分')+'</select></label>',
    '<label>年龄上限<select id="fr-limit">'+options([100,200,500,1000,1100,1500,2000,3000],1000,'μs')+'</select></label>',
    '<label>第 102 帧耗时<select id="fr-delay">'+options([200,499,500,501,1100,2000],1100,'μs')+'</select></label>',
    '</div>',
    '<div class="fr-panel" aria-live="polite" aria-atomic="true">',
    '<div class="fr-meter">',
    '<svg viewBox="0 0 180 106" aria-hidden="true">',
    '<path class="fr-base" d="M13 90a77 77 0 0 1 154 0"/>',
    '<path class="fr-scale" d="M5 90a85 85 0 0 1 170 0" pathLength="180" stroke-dasharray="0.8 4.2"/>',
    '<path class="fr-arc" d="M13 90a77 77 0 0 1 154 0" pathLength="180" stroke-dasharray="180"/>',
    '<g class="fr-needle"><circle cx="13" cy="90" r="5"/></g>',
    '<text x="9" y="105">0°</text><text x="179" y="105" text-anchor="end">36°</text>',
    '<text class="fr-angle" x="90" y="78" text-anchor="middle"></text></svg>',
    '<span>只看 CRC 时的位置滞后</span></div>',
    '<div class="fr-result"><strong></strong><p></p><small></small></div></div>',
    '<div class="fr-list" role="group" aria-label="按到达顺序选帧查看判断">',
    '<div class="fr-row fr-heading"><span>依次到达</span><span>耗时 μs</span><span>CRC</span><span>综合判断</span></div>',
    ...frames.map(([name,seq],i)=>'<button class="fr-row" type="button" data-event="'+i+'"><span>'+name+' · '+seq+'</span><span></span><span></span><span></span></button>'),
    '</div>',
    '<p class="fr-explain">这里收到就用。帧龄 = 使用时刻 − 采样时刻，允许等于上限。匀速时，滞后角 = 转速（转/分）× 6 × 帧龄（秒）。</p>',
    '<p class="fr-challenge" aria-live="polite"></p>',
    '<div class="fr-files"><a download="replay.csv">导出五帧 CSV ↓</a><a download="feedback_lab.py" href="feedback_lab.py">下载 Python 实验 ↓</a><a href="#python-environment">Windows 环境和示例包 →</a></div>',
    '<small>已有 Python 3 可直接运行。使用离线包时在 RIVER 目录打开命令提示符，将命令开头的 python 改为 runtime\\python.exe</small><code class="fr-command"></code>',
    '<small>合成教学帧，非 BiSS-C 实测。假定收发共用时钟、序号不回绕。表中序号和耗时来自发送与回放记录，校验失败时不采信包内字段。</small>'
  ].join('');
  const rpm = $('#fr-rpm'), limit = $('#fr-limit'), delay = $('#fr-delay');
  const entries = [...root.querySelectorAll('[data-event]')];
  const hints = [
    '先记住第 100 帧的采样时刻是 10000 μs。把上限设为 1000 μs，再点第 99 帧，看序号能否倒退。',
    '第 99 帧先采样却晚到。把上限改成 3000 μs，它仍会因乱序被拒。再把上限调回 1000 μs，点第 101 帧看旧位置还能不能用。',
    '这帧坏了。第 100 帧从 10000 μs 等到现在的 11200 μs，已等了 1200 μs。试把上限从 1000 改为 1500，对比旧值的状态。',
    '把上限设为 500 μs，只改第 102 帧耗时，依次试 499、500、501 μs。找到第一次拒收后，再点恢复帧。',
    '看最后一次接收的序号。把上限改成 100 μs，再判断第 103 帧的 200 μs 是否还算恢复。'
  ];
  let active = 1, results;

  /** 选帧只查看历史快照，避免反复点击改变接收顺序或制造新样本。 */
  function inspect(index) {
    active = index;
    entries.forEach((el,i)=>el.setAttribute('aria-pressed',String(index === i)));
    const row = results[index];
    $('.fr-challenge').textContent=hints[index];
    const degrees = Number(row.lag) * 5; // 0～36° 的读数放到 180° 的表盘。
    $('.fr-needle').style.transform = 'rotate('+degrees+'deg)';
    $('.fr-needle').style.opacity = row.valid?'1':'0';
    $('.fr-arc').style.strokeDashoffset = String(180 - degrees);
    $('.fr-angle').textContent = row.valid ? row.lag+'°' : '未知';
    $('.fr-result strong').textContent = '第 '+row.seq+' 帧 · '+row.reason;
    const explanation = !row.valid ? '位置字段有一位被翻转，校验值不符，不能用这帧估计位置。'
      : row.reason==='拒绝 · 乱序' ? '已收到第 '+row.last.seq+' 帧。即使放宽时限，也不能用更小的序号覆盖新位置。'
      : row.reason==='拒绝 · 超时' ? '序号可以更新，但到达时已有 '+row.delay+' μs，超过 '+limit.value+' μs 的上限。'
      : '校验、序号和时限都满足条件。还要核对 '+row.lag+'° 的滞后能否满足精度要求。';
    $('.fr-result p').textContent = row.valid ?
      rpm.value+' × 6 × '+(row.delay/1e6).toFixed(6)+' = '+row.lag+'°。'+explanation : explanation;
    $('.fr-result small').textContent = !row.last ? '尚无可用的历史帧。'
      : '最近接收的第 '+row.last.seq+' 帧 · '+row.last.angle+'° · '+row.age+' μs · '+row.state+
        (row.state==='已过期'?'，不能直接沿用。':'。');
  }

  /** 参数变化后一次性更新所有行和下载数据，导出的列与脚本保持同一顺序。 */
  function update() {
    results = replay(Number(rpm.value), Number(limit.value), Number(delay.value));
    results.forEach((row,i)=>{
      const cells = entries[i].children;
      cells[1].textContent = row.delay;
      cells[2].textContent = row.valid?'通过':'失败';
      cells[3].textContent = row.reason === '接收' ? '接收' : row.valid ? row.reason.slice(5) : '拒绝';
      entries[i].dataset.received = String(row.reason==='接收');
    });
    const lines = [columns,...results.map(r=>r.fields)].map(r=>r.join(',')).join('\r\n')+'\r\n';
    $('.fr-files a').href = 'data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+lines);
    $('.fr-command').textContent = 'python feedback_lab.py --rpm '+rpm.value+' --max-age-us '+limit.value+' --delay-us '+delay.value+' --csv replay.csv';
    inspect(active);
  }
  entries.forEach((el,i)=>el.addEventListener('click',()=>inspect(i)));
  rpm.addEventListener('change',update);
  limit.addEventListener('change',update);
  delay.addEventListener('change',()=>{ active = 3; update(); });
  // 两处随课小实验共用这套判定。预览只读快照，不改综合实验中的选择和下载内容。
  function offerLesson(day){
    // 只有主动点“代入”才会覆盖用户参数。离开实验查环境、后退或重访均保留现场。
    const preset=$('.fr-preset');
    const sample={
      1:['周一 · 第 100 帧的 200 μs',0,1100],
      4:['周四 · 第 99 帧与过期缓存',1,1100],
      6:['周末 · 第 102 帧耗时 2000 μs',3,2000]
    }[day];
    preset.hidden=!sample;
    if(!sample)return;
    preset.textContent='代入'+sample[0];
    preset.onclick=()=>{
      rpm.value='600';limit.value='1000';delay.value=String(sample[2]);
      active=sample[1];update();
    };
  }
  window.RiverFreshness={replay,offerLesson,columns};
  update();
})();
