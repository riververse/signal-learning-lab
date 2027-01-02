/* 同一组离线数据驱动实验室简图、完整试算、复制示例和续学摘要。
 * 保存对象只含公开样例号和所选区间下标。页面模拟不运行 Python，也不产生练习成绩。 */
(() => {
  'use strict';
  // 合成记录使用同一时钟，单位为微秒。采样计划保持不变，只改第 3 条记录。
  const period = 250;
  const plan = Array.from({length:5},(_,i)=>i*period);
  const late = 50;
  const thirdAt = time => plan.map((stamp,i)=>i===2?time:stamp);
  const samples = [
    { title:'正常采样', control:plan[2]+' μs', stamps:plan },
    { title:'晚 '+late+' μs', control:(plan[2]+late)+' μs', stamps:thirdAt(plan[2]+late) },
    { title:'缺一条', control:'移去一条', stamps:plan.filter((_,i)=>i!==2) },
    { title:'重复值', control:plan[1]+' μs', stamps:thirdAt(plan[1]) }
  ];
  const defaults = {sample:0, index:0};
  const purpose = '采集器计划每 '+period+' μs 采一次。正常采样时，五个时刻是 '+plan.join('、')+' μs。用后一项减去前一项，得到四个间隔。改变第 3 条记录，观察相邻两段的变化。';
  const check = '采样时间戳反映触发节拍，接收时间戳还受传输排队影响。仅凭一个长间隔不能断定丢帧。';
  const question = '为什么算出 500 μs，还不能说丢了一帧？';
  const answer = '点「移去一条」，第 3 条记录消失，750 − 250 = 500 μs。再点「250 μs」，第 3 条记录与第 2 条同刻，两个相邻间隔变成 0 和 500 μs，五条记录都在。要定位缺口，请核对采集器的触发次数、发送端的帧号和主站收到的帧号。';
  const tip = '如果输入是无符号整数，负差值可能回绕成一个很大的正数。先转成足够宽的有符号整数，再按实际计数器位宽排查回绕和乱序。';
  const arrow = '<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="m5 7.5 5 5 5-5"/></svg>';
  const forward = '<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';

  /** 用单个计划周期做比较，即使一段间隔横跨两次计划采样，也不预设原因。 */
  function deviation(interval) {
    const delta = interval-period;
    return delta===0?'与计划一致':'比计划'+(delta>0?'多 ':'少 ')+Math.abs(delta)+' μs';
  }
  const versusPlan = interval => interval+' μs '+deviation(interval);

  /**
   * 对照实验和短测共用的纯计算。输入为同一时基的有符号整数微秒、计划周期（μs）
   * 和从 0 起的间隔下标。返回原时刻副本、相邻间隔、选中段偏差及偏离计划的段数。
   * 只用于已知教学条件，不保存任意数组或推断缺帧原因。精度不可靠时返回 null。
   */
  function compare(stamps,expected=period,index=0) {
    if (!Array.isArray(stamps) || stamps.length<2 || !Number.isSafeInteger(expected) || expected<=0 ||
        !Number.isInteger(index) || index<0 || index>=stamps.length-1) return null;
    const t = Array.from(stamps);
    if (!t.every(Number.isSafeInteger)) return null;
    const dt = t.slice(1).map((stamp,k)=>stamp-t[k]);
    if (!dt.every(n=>Number.isSafeInteger(n) && Number.isSafeInteger(n-expected))) return null;
    return {t,dt,period:expected,index,delta:dt[index]-expected,changed:dt.filter(n=>n!==expected).length};
  }

  /** 从样例号和区间下标重算实验。恢复时保留合法的 0 下标，包括零长度区间。 */
  function calculate(value) {
    const sample = Number.isInteger(value?.sample) && samples[value.sample] ? value.sample : 0;
    const t = samples[sample].stamps;
    const index = Number.isInteger(value?.index) && value.index >= 0 && value.index<t.length-1 ? value.index : 0;
    return {sample,...compare(t,period,index)};
  }

  function model(value) {
    const {sample,index,t,dt} = calculate(value), example = samples[sample];
    const equation = t[index+1]+' − '+t[index]+' = '+dt[index]+' μs';
    const comparison = '第 '+(index+1)+' 段 · '+versusPlan(dt[index]);
    // 说明、答疑与指示器共用图上的间隔值，不把示例中人为移去一行的结论用于实测。
    const why = [
      '用后一个采样时刻减去前一个，5 个时间点得到 4 段间隔。先预测第 3 次采样晚 '+late+' μs 会影响几段，再点「'+samples[1].control+'」核对。',
      '第 3 次采样从 '+plan[2]+' μs 推迟到 '+t[2]+' μs。这个时刻既是第 2 段的终点，也是第 3 段的起点。第 2 段 '+versusPlan(dt[1])+'，第 3 段 '+versusPlan(dt[2])+'。四段的平均间隔仍为 '+((t[t.length-1]-t[0])/dt.length)+' μs。',
      '示例移去了 '+plan[2]+' μs 的记录。'+t[1]+' μs 与 '+t[2]+' μs 成了相邻时刻，间隔为 '+dt[1]+' μs。点「250 μs」对照同样的长间隔。',
      '第 2、3 条记录都写着 '+t[1]+' μs。两者相差 '+dt[1]+' μs，下一段却长达 '+dt[2]+' μs。五条记录都在，仍需核对时间戳。'
    ][sample];
    return {sample,index,t,dt,example,equation,comparison,why};
  }

  function summary(value) {
    const m = model(value);
    return 'np.diff · '+m.example.title+' · 第 '+(m.index+1)+' 段 '+m.dt[m.index]+' μs';
  }

  /** 简图横轴按记录顺序排布，纵轴显示采样时刻。改变输入后仅更新折线和读数。 */
  function graph({t, dt, sample}) {
    const x = j => 20 + 260*j/(t.length-1), y = j => 92 - 58*t[j]/1000;
    const dots = t.map((stamp,j) => '<circle cx="'+x(j)+'" cy="'+y(j)+'" r="4.5" fill="'+
      (j===2 && (sample===1 || sample===3) ? '#ffc075' : '#89e7ce')+'"/>'+
      '<text x="'+x(j)+'" y="'+(y(j)-10)+'" text-anchor="middle">'+stamp+'</text>').join('');
    const gaps = dt.map((n,j) => '<g transform="translate('+((j+.5)*300/dt.length)+' 143)">'+
      '<rect x="-30" y="-14" width="60" height="28" rx="6" fill="'+(n===period?'#1a505a':'#795332')+'"/>'+
      '<text y="5" font-size="14" fill="'+(n===period?'#94ecd6':'#ffdda0')+'" text-anchor="middle">'+n+'</text></g>').join('');
    return '<svg viewBox="0 0 304 160" role="img" font-size="12.5" fill="white" aria-label="采样时刻 '+
      t.join('、')+' 微秒，相邻间隔 '+dt.join('、')+' 微秒">'+
      '<g fill="#b6d4d5"><text x="3" y="17">采样时刻 / μs</text><text x="243" y="17" text-anchor="end">计划周期 '+period+' μs</text>'+
      '<text x="3" y="123">相邻间隔 / μs</text><text x="301" y="123" text-anchor="end">点间隔看两端</text></g>'+
      '<path d="M4 35H300M4 64H300M4 92H300" stroke="#547780" stroke-dasharray="2 4"/>'+
      '<polyline pathLength="1" fill="none" stroke="#89e7ce" stroke-width="2.6" points="'+
      t.map((_,j)=>x(j)+','+y(j)).join(' ')+'"/>'+dots+gaps+'</svg>';
  }

  function controls(compact) {
    return '<div class="rd-steps" role="group" aria-label="第 3 个时间戳">'+samples.map((item,j) =>
      '<button type="button" data-rd-sample="'+j+'">'+(compact?item.title:item.control)+'</button>').join('')+'</div>';
  }

  /** 详情页按真实微秒定位，重复值共用一个坐标，选择零间隔时不人为撑开两个端点。 */
  function timeline({t,index:k,sample}) {
    const stamps = t.map((n,j) => {
      if (t[j-1]===n) return '';
      const duplicate = t[j+1]===n, selected = n===t[k] || n===t[k+1];
      const cls = 'rd-stamp'+(selected?' rd-hit':'')+((sample===1 && j===2) || duplicate?' rd-changed':'');
      return '<span class="'+cls+'" style="left:'+n/10+'%">'+n+(duplicate?' ×2':'')+'</span>';
    }).join('');
    return (sample?'<span class="rd-reference"></span>':'')+
      '<span class="rd-selected" style="left:'+t[k]/10+'%;width:'+(t[k+1]-t[k])/10+'%"></span>'+stamps;
  }

  function details(title, body) {
    return '<details class="rd-more"><summary>'+title+arrow+'</summary>'+body+'</details>';
  }
  // 用同一张双通道表展示两个方向的差分。换轴只影响本题，不能改动上方的单通道断点。
  const paired = [[0,30],[250,290],[500,530]];
  function prediction() {
    return '<div class="rd-prediction" role="group" aria-label="双通道差分练习">'+
      '<strong>双通道时间戳的差分方向</strong>'+
      '<p>两路时间戳共用一只时钟。每行是一轮采样，两列分别是 A、B 通道，单位为微秒。</p>'+
      '<code>t = ['+paired.map(row=>'['+row.map(n=>String(n).padStart(3,' ')).join(', ')+']').join(',\n     ')+']</code>'+
      '<p>要查 B 通道的采样间隔稳不稳，应该沿哪个方向做差？</p>'+
      '<div class="rd-prediction-options">'+[1,0].map(axis=>'<button type="button" aria-pressed="false" data-rd-axis="'+axis+'">axis='+axis+' · '+(axis?'横向':'纵向')+'</button>').join('')+'</div>'+
      '<div role="status" aria-atomic="true"></div></div>';
  }
  function evaluateAxis(root, button) {
    const axis = Number(button.dataset.rdAxis);
    root.querySelectorAll('[data-rd-axis]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    const note = root.querySelector('.rd-prediction [role=status]');
    if (axis===1) {
      const offsets = paired.map(([a,b])=>b-a);
      note.textContent='横向算的是同一轮的 B − A，得到 '+offsets.join('、')+' μs。它描述两路相差多久。试试沿 B 列向下读，看看相邻两轮隔了多久。';
      return;
    }
    const [a,b] = [0,1].map(col=>paired.slice(1).map((row,i)=>row[col]-paired[i][col]));
    note.textContent='对。纵向逐列做差，A 的两段都是 '+a[0]+' μs。B 的两段分别为 '+b[0]+' 和 '+b[1]+' μs，平均值仍是 '+(b[0]+b[1])/2+' μs，却有一长一短。用下面的代码取出第 2 列，核对 B 的两段间隔。';
    const code = document.createElement('code');
    code.textContent='dt = np.diff(t, axis=0)\nprint(dt[:, 1])';
    note.append(code);
  }
  function template(compact) {
    if (compact) return '<div class="rd-head"><span>Python　/　NumPy</span><button type="button" data-rd-choose>换个函数 '+arrow+'</button></div>'+
      '<button type="button" class="rd-open" data-rd-drill><b>np.diff</b> 看相邻的变化量 '+forward+'</button>'+
      '<div class="rd-quick"><div class="rd-graph"></div><div class="rd-picks" role="group" aria-label="点选采样间隔">'+
      [0,1,2,3].map(i=>'<button type="button" data-rd-index="'+i+'"></button>').join('')+'</div></div>'+
      controls(true)+'<div class="rd-why" aria-live="polite"></div>';
    const bars = [0,1,2,3].map(j => '<button type="button" class="rd-bar" data-rd-index="'+j+'"><span><i></i></span><b></b></button>').join('');
    const code = '<div class="rd-code"><div class="rd-code-head"><span>需安装 NumPy</span>'+
      '<button type="button" data-rd-copy>复制代码和结果</button></div>'+
      '<pre tabindex="0" aria-label="Python 示例代码，可横向滚动"><code></code></pre>'+
      '<div class="rd-expected"><span>预期输出</span><code></code></div></div>'+
      '<div class="rd-feedback" role="status"></div><textarea hidden readonly aria-label="可手动复制的代码和预期输出"></textarea>'+
      '<p>页面用合成时间戳模拟。请在电脑上运行 Python，核对实际输出。</p>';
    return '<div class="rd-head"><span>NumPy</span><code>np.diff</code><button type="button" data-rd-choose>切换函数 '+arrow+'</button></div>'+
      '<div class="rd-purpose">'+purpose+'</div>'+
      '<div class="rd-layout"><div class="rd-plot"><div class="rd-panel">'+
      '<div class="rd-caption">采样时刻 · μs<span></span></div>'+
      '<div class="rd-axis" role="img"><div class="rd-track"></div></div>'+
      '<div class="rd-caption">相邻间隔 · μs<span></span></div>'+
      '<div class="rd-bars" role="group" aria-label="点选间隔，查看对应时间戳">'+bars+'</div>'+
      '<div class="rd-eq" aria-live="polite" aria-atomic="true"><code></code><strong></strong><span class="rd-compare"></span></div></div>'+
      '<div class="rd-legend"><b>第 3 个时间戳</b><span>页面模拟</span></div>'+controls(false)+
      '<div class="rd-why" aria-live="polite"></div><div class="rd-check">'+check+'</div></div><div class="rd-guide">'+
      details('Python 代码与预期输出',code)+
      prediction()+
      details('工程应用与注意事项','<p>采样时刻是传感器取得读数的时间，接收时刻是主站收到这条数据的时间。先按帧号配对，再分别计算两列时刻的相邻差值。</p>'+
        '<p>采样间隔偏离计划时，核对采集触发和时间戳的写入位置。如果采样间隔都符合计划，只有接收间隔一长一短，优先检查传输队列和接收调度。</p><p>'+tip+'</p>'+
        '<a href="https://numpy.org/doc/stable/reference/generated/numpy.diff.html" target="_blank" rel="noopener noreferrer">NumPy 官方文档 ↗</a>')+
      details('缺行和重复时间戳都可能产生 500 μs 间隔','<p>'+answer+'</p><button type="button" data-rd-ask>继续追问</button>')+'</div></div>';
  }

  /** 代码和预期输出直接标记同一对输入，复制时只读取本模型生成的纯文本。 */
  function renderCode(q, {t,dt,index:k}) {
    const list = (values, last) => '['+values.map((n,j) => j>=k && j<=last?'<mark>'+n+'</mark>':n).join(', ')+']';
    q('.rd-code pre code').innerHTML = 'import numpy as np\n\n# 采样时刻，单位 μs，计划周期 '+period+' μs\nt = np.array(\n    '+list(t,k+1)+
      ',\n    dtype=np.int64\n)\n# 每段间隔 = 后一个时刻 − 前一个时刻\ndt = <b>np.diff(t)</b>\nprint(dt.tolist())';
    q('.rd-expected code').innerHTML = list(dt,k);
    q('.rd-feedback').textContent = '';
    q('textarea').hidden = true;
  }

  /** 简图和详情页共用相同的区间下标与触控语义。按钮常驻，不在换段时夺走焦点。 */
  function renderIntervals(q, {t,dt,index:k}, compact) {
    for (let j=0; j<4; ++j) {
      const bar = q('[data-rd-index="'+j+'"]'), n = dt[j];
      bar.hidden = j>=dt.length;
      bar.setAttribute('aria-pressed',String(j===k));
      if (bar.hidden) continue;
      bar.classList.toggle('rd-changed', n!==period);
      bar.setAttribute('aria-label','第 '+(j+1)+' 段，'+t[j]+' 到 '+t[j+1]+' 微秒，'+versusPlan(n));
      if (compact) continue;
      bar.querySelector('i').style.height = n/5+'%';
      bar.querySelector('b').textContent = n;
    }
  }

  /** 仅更新当前图中的端点和区间描边，避免点击间隔时重播整个折线。 */
  function highlightMini(q, m) {
    const k = m.index;
    q('.rd-graph').querySelectorAll('circle').forEach((point,j) =>
      point.classList.toggle('rd-mini-hit',j===k || j===k+1));
    q('.rd-graph').querySelectorAll('rect').forEach((box,j) =>
      box.classList.toggle('rd-mini-hit',j===k));
    const hint = [
      '5 个时间点有 4 段间隔。试着让第 3 次采样晚 '+late+' μs。',
      '第 3 次采样推迟，前后两段一起变化。',
      '单看 '+m.dt[1]+' μs 不能断定丢帧，需核对帧号。',
      '第 2、3 个时刻相同，五条记录都在。'
    ][m.sample];
    q('.rd-why').textContent = m.equation+'，'+deviation(m.dt[k])+'。'+hint;
  }

  /** 切换区间或收到远端更新时保留折叠状态与滚动位置。 */
  function renderPanel(q, m) {
    const {t,dt,index:k,equation} = m;
    q('.rd-caption span').textContent = t.length+' 个时间点';
    q('.rd-axis').setAttribute('aria-label','采样时刻 '+t.join('、')+' 微秒，选中第 '+(k+1)+' 和 '+(k+2)+' 个时间戳');
    q('.rd-track').innerHTML = timeline(m);
    q('.rd-axis + .rd-caption span').textContent = '共 '+dt.length+' 段，点按看计算';
    q('.rd-eq code').innerHTML = 'dt[<em>'+k+'</em>] = t['+(k+1)+']-t['+k+']';
    q('.rd-eq strong').textContent = equation;
    q('.rd-compare').textContent = m.comparison;
    renderCode(q,m);
  }

  /** 挂载时读取 ctx.value。仅明确选样或选段才通过 ctx.save 写入，update 只重画，destroy 解绑。 */
  function mount(host,ctx) {
    const compact = Boolean(ctx.compact), root = document.createElement('div');
    root.className = 'rd-diff '+(compact?'rd-mini':'rd-full');
    root.innerHTML = template(compact);
    host.replaceChildren(root);
    const q = selector => root.querySelector(selector);
    let current, alive = true;
    if (!compact) q('[data-rd-ask]').hidden = !window.RiverAsk?.open && !window.RiverMobile?.ask;

    function update(value) {
      if (!alive) return;
      const m = model(value);
      if (current?.sample!==m.sample) {
        root.querySelectorAll('[data-rd-sample]').forEach((btn,j) => {
          // 简图默认只显示三档。若从完整试算接续重复值，额外显示当前第四档。
          btn.hidden = compact && j===3 && m.sample!==3;
          btn.setAttribute('aria-pressed',String(j===m.sample));
        });
        if (!compact) q('.rd-why').textContent = m.why;
        if (compact) {
          q('.rd-graph').classList.toggle('rd-entry', !current);
          q('.rd-graph').innerHTML = graph(m);
        }
      }
      if (current?.sample!==m.sample || current?.index!==m.index) {
        renderIntervals(q,m,compact);
        if (compact) highlightMini(q,m);
        else renderPanel(q,m);
      }
      current = m;
    }
    async function copy() {
      const source = q('.rd-code pre code').textContent+'\n\n# 预期输出 '+q('.rd-expected code').textContent;
      const m = current;
      try {
        await navigator.clipboard.writeText(source);
        if (alive && m===current) {
          q('textarea').hidden = true;
          q('.rd-feedback').textContent = '已复制代码和预期输出';
        }
      } catch {
        // 部分离线 WebView 禁用剪贴板，保留一次长按即可复制的相同文本。
        if (!alive || current!==m) return;
        const area = q('textarea');
        area.hidden = false;
        area.value = source;
        area.select();
        q('.rd-feedback').textContent = '请长按下方文本或按 Ctrl+C 复制。';
      }
    }
    function onClick(event) {
      const btn = event.target.closest('button');
      if (!btn || !root.contains(btn) || btn.hidden) return;
      const data = btn.dataset;
      if ('rdDrill' in data) return ctx.open('diff');
      if ('rdChoose' in data) return ctx.choose();
      if ('rdCopy' in data) return copy();
      if ('rdAxis' in data) return evaluateAxis(root,btn);
      if ('rdAsk' in data) {
        // 只传本模型计算的公开条件，问题正文仍由读者自行输入。
        const title = 'np.diff · 看相邻的变化量';
        const context = '页面模拟。'+purpose+'采样时刻 ['+current.t.join(', ')+'] μs，相邻间隔 ['+current.dt.join(', ')+
          '] μs。'+current.comparison+'。'+check;
        const hints = [{question,answer},
          {question:'选中的间隔怎么算？',answer:'用第 '+(current.index+2)+' 个时间戳减第 '+(current.index+1)+' 个，得到 '+current.equation+'。'+current.why},
          {question:'处理实际计数器时要注意什么？',answer:tip}];
        if (window.RiverMobile?.ask) return window.RiverMobile.ask('course-1-2',{section:title,summary:context,hints});
        return window.RiverAsk?.open({title,section:'NumPy',context,hints});
      }
      // 切换示例时先突出第 3 个样本左边的区间。重复点击当前示例不能覆盖已选区间。
      const value = 'rdSample' in data ? {sample:Number(data.rdSample),index:1}
        : {sample:current.sample,index:Number(data.rdIndex)};
      if ('rdSample' in data ? current.sample===value.sample : current.index===value.index) return;
      update(value);
      ctx.save(value);
    }
    update(ctx.value);
    root.addEventListener('click',onClick);
    return {update,destroy() {alive = false; root.removeEventListener('click',onClick); root.remove();}};
  }

  window.RiverLabModels = window.RiverLabModels || {};
  window.RiverLabModels.diff = {defaults,summary,mount,calculate,compare};
})();
