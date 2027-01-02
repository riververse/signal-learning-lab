/* 直线运动的帧龄预算。与第一课共用公开工况，各入口的挂载与恢复均不写学习证据。 */
(() => {
  'use strict';
  const defaults = Object.freeze({
    period: 100, decode: 20, link: 30, speed: 10, other: 0, budget: 1000, loss: false, mode: 'async'
  });
  const fields = {
    period: ['更新周期', 'μs', 1, 100000, 1],
    speed: ['速度上限', 'm/s', 0, 100, 0.1],
    decode: ['解算', 'μs', 0, 100000, 1],
    link: ['等待与传输', 'μs', 0, 100000, 1],
    budget: ['允许总误差', 'μm', 1, 1000000, 1],
    other: ['其他误差上界', 'μm', 0, 1000000, 1]
  };
  const modes = {direct:'收到就用', async:'异步读取最新帧'};
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mm = n => n / 10000; // 只在展示时将十分之一微米换算成毫米。

  /**
   * p 是经共享校验器核对过的完整工况。按 0.1 µm/µs 表示速度，返回的距离单位均为 0.1 µm。
   * 正常异步读取可能刚好赶在新帧到达前，保守计一个周期。可选反例为漏收一帧时继续复用
   * 旧值，这一项在两种方式下均只增加一个周期。丢帧时直接停机的控制器不适用该反例。
   */
  function compute(p) {
    const v = Math.round(p.speed * 10);
    const fresh = p.decode + p.link;
    const cycles = Number(p.mode === 'async') + Number(p.loss);
    const hold = cycles * p.period, age = fresh + hold;
    const lag = v * age, total = lag + 10 * p.other;
    const spare = 10 * p.budget - total;
    const limit = v ? Math.floor((p.budget - p.other) * 10 / v) : null;
    return {v, fresh, cycles, hold, age, lag, total, spare, limit, pass: spare >= 0};
  }

  /** 用于继续上次实验及冲突核对。只取公开输入和重算结果。 */
  function summary(p) {
    const r = compute(p);
    return `${modes[p.mode]}${p.loss ? '，漏一帧' : ''} · 周期 ${p.period} μs · 帧龄 ≤ ${r.age} μs · 滞后 ≤ ${mm(r.lag)} mm`;
  }

  function reason(p, r) {
    if (p.other > p.budget) return '其他误差已超过总预算。即使轴静止，也要先降低其他误差。';
    if (!r.v) return '轴静止时运动滞后为零。仍要检查帧号，避免把通信中断当成静止。';
    if (r.limit < r.fresh) return `收齐时已用 ${r.fresh} μs。先将解算和传输缩至 ${r.limit} μs 以内，或降低速度。`;
    if (!r.cycles) return `收齐即用，帧龄只算解算和传输。收齐后最多还可等 ${r.limit - r.fresh} μs。`;
    const periods = Math.floor((r.limit - r.fresh) / r.cycles);
    if (!periods) return '剩余时间不够保持旧值。需缩短链路延迟或改变读取策略。';
    const why = p.loss ? `漏收一帧仍用旧值，共按 ${r.cycles} 个周期估计保持时间。` : '异步读取可能多等近一个周期。';
    return why + `更新周期最多 ${periods} μs。`;
  }

  // 以下文字与代码都由同一个计算结果生成，切换读取方式后不残留上一组算式或预期输出。
  function lesson(p, r) {
    const direct = p.mode === 'direct';
    const alternate = compute({...p, loss: !p.loss});
    const age = `更新周期 ${p.period} μs 指相邻采样的时间间隔。帧龄从采样算到实际使用。解算 ${p.decode} μs，加上等待与传输 ${p.link} μs，收齐时已经过去 ${r.fresh} μs。` +
      (direct ? '正常时收到就用，不用再加更新周期。' : '异步读取可能在下一帧到达前仍用旧值，按一个整周期保守估算。') +
      (p.loss ? '这里再假设漏收一帧，控制端额外复用旧值一个周期。' : '') +
      `因此帧龄上界为 ${r.fresh} + ${r.hold} = ${r.age} μs。`;
    const budget = `运动预算为 ${p.budget} − ${p.other} = ${p.budget - p.other} μm。` +
      (p.other > p.budget || !r.v ? reason(p,r) :
        `速度上限 ${p.speed} m/s，即每微秒最多移动 ${p.speed} μm。允许帧龄向下取整得 ${r.limit} μs。`);
    const distance = `${p.speed} m/s × ${r.age} μs = ${r.lag/10} μm，换算为 ${mm(r.lag)} mm。再加其他误差上界 ${p.other} μm，总误差上界为 ${mm(r.total)} mm。`;
    const lost = (p.loss ? '若恢复为正常接收' : '若漏收一帧并继续使用旧值') +
      `，帧龄上界从 ${r.age} 变为 ${alternate.age} μs，运动滞后上界${p.loss?'减少':'增加'} ${mm(r.v * p.period)} mm。总误差上界为 ${mm(alternate.total)} mm，${alternate.pass?'在预算内':'超出预算'}。`;
    return {age, budget, distance, lost};
  }

  function example(p, r) {
    return `# 合成工况，时间用微秒，误差预算用微米
period, decode, link = ${p.period}, ${p.decode}, ${p.link}
budget, other = ${p.budget}, ${p.other}
speed10 = ${r.v}  # 每微秒移动多少个 0.1 微米
read_async = ${p.mode === 'async' ? 'True' : 'False'}
reuse_after_loss = ${p.loss ? 'True' : 'False'}
hold = (int(read_async) + int(reuse_after_loss)) * period
age = decode + link + hold
lag10 = speed10 * age
total10 = lag10 + other * 10
print(age, lag10 / 10000, total10 / 10000, total10 <= budget * 10)`;
  }

  function field(key) {
    const [label, unit, min, max, step] = fields[key];
    return `<input type="number" required aria-label="${label}，单位 ${unit}" data-param="${key}" min="${min}" max="${max}" step="${step}" inputmode="${step < 1 ? 'decimal' : 'numeric'}">`;
  }
  const error = key => `<span data-error="${key}" role="alert" class="rt-error"></span>`;
  const markup = `
    <h2 class="rt-title">从帧龄计算直线运动的滞后距离</h2>
    <p class="rt-intro">磁栅尺记录采样时的位置。匀速运动时，从采样到使用的时间乘以速度，就得到这段时间的位移。例如，10 m/s 相当于每微秒走 10 μm，经过 100 μs 就走了 1 mm。切换读取方式或拖动圆点，比较帧龄上界。</p>
    <div class="rt-columns">
      <div class="rt-main">
        <div class="rt-modes" role="group" aria-label="读取方式">
          ${Object.entries(modes).map(([k,v])=>`<button type="button" data-mode="${k}">${v}</button>`).join('')}
        </div>
        <div class="rt-meter">
          <div class="rt-pair"><div>帧龄上界<b class="rt-age">0 <small>μs</small></b></div><div>运动滞后上界<b class="rt-lag">0 <small>mm</small></b></div></div>
          <svg class="rt-plot" viewBox="0 0 320 108" tabindex="0" role="slider" aria-label="更新周期，单位微秒" aria-valuemin="1" aria-valuemax="100000" fill="none">
            <path d="M16 33v48M88 33v48M160 33v48M232 33v48M304 33v48" stroke="#35606b"/>
            <text class="rt-limit" y="18" fill="#ffc075"></text>
            <rect class="rt-decode" y="43" height="27" fill="#acd2fa"/>
            <rect class="rt-link" y="43" height="27" fill="#50bdb9"/>
            <rect class="rt-hold" y="43" height="27"/>
            <path class="rt-ghost" stroke="#94b0bb" stroke-dasharray="3 4"/>
            <path class="rt-loss" stroke="#0d3340" stroke-width="2" stroke-dasharray="3 2"/>
            <g class="rt-threshold"><path d="M0 23v60" stroke="#0d3340" stroke-width="2"/><path d="M0 23v60" stroke="#ffc075" stroke-width="1.5" stroke-dasharray="4 3"/></g>
            <g class="rt-previous"><path d="M0 38v39" stroke="#0d3340" stroke-width="2"/><path d="M0 38v39" stroke="#c3dde2" stroke-dasharray="3 3"/></g>
            <g class="rt-use"><path d="M0 35v47" stroke="#ebffff" stroke-width="1.5"/><circle cy="80" r="3" fill="#ebffff"/></g>
            <g class="rt-thumb"><circle cy="56" r="10" fill="#0d3340"/><circle cy="56" r="7"/><circle cy="56" r="3" fill="#0d3340"/></g>
            <text class="rt-when" y="102" fill="#effaf8"></text>
          </svg>
          <div class="rt-legend"><span></span><span></span><span></span></div>
          <div class="rt-total"><span>总误差上界 <b></b></span><span></span></div>
        </div>
        <div class="rt-controls"><span>更新周期 · μs</span><div>
          <button type="button" aria-label="减小更新周期" data-step="-1">−</button>
          ${field('period')}
          <button type="button" aria-label="增大更新周期" data-step="1">＋</button>
        </div></div>
        ${error('period')}
        <div class="rt-presets">
          ${[50,80,100].map(n=>`<button type="button" data-period="${n}">${n} μs</button>`).join('')}
          <button type="button" class="rt-reset">重置参数</button>
        </div>
        <div class="rt-result" role="status"><b></b><span></span></div>
      </div>
      <div class="rt-more">
        <details><summary>速度、链路与误差预算</summary>
          <div class="rt-grid">${Object.keys(fields).slice(1).map(k=>`<label>${fields[k][0]} · ${fields[k][1]}${field(k)}${error(k)}</label>`).join('')}</div>
          <label class="rt-toggle"><input type="checkbox" data-param="loss">漏收一帧时继续用旧值一个周期</label>
          <p class="rt-budget"></p>
        </details>
        <details><summary>更新周期、等待时间与帧龄上界</summary>
          <p class="rt-proof"></p><p class="rt-distance"></p><p class="rt-extra"></p>
          <p class="rt-note">页面模拟采用等周期采样、固定延迟、按序到达，无外推和额外滤波。上板时，在同一时钟下按帧号配对采样、解算完成、收齐和使用时刻。用使用时刻减采样时刻，结果已包含等待。</p>
        </details>
        <details class="rt-example"><summary>用 Python 复算这组条件</summary>
          <pre tabindex="0"><code></code></pre>
          <button type="button" class="rt-copy">复制代码</button><span class="rt-copied" role="status"></span>
          <p>预期输出依次是帧龄上界（μs）、运动滞后上界（mm）、总误差上界（mm）以及是否满足预算。</p>
          <p class="rt-output"></p>
        </details>
        <div class="rt-foot">页面模拟 · 合成工况<button type="button" class="rt-ask">带着这组条件提问</button></div>
      </div>
    </div>`;

  // 这些标签都只含一个文本节点。保留原节点，避免拖动时成批删除、重建 DOM 和重复触发读屏播报。
  function labelText(el,text) {
    if (!el.firstChild) el.append(document.createTextNode(text));
    else if (el.firstChild.data !== text) el.firstChild.data = text;
  }
  /** 将实际微秒映射到固定视窗。拖动期间锁定横轴，上一条虚线标示原先的周期终点。 */
  function plot(svg, part, p, r, drag, baseline) {
    const extent = r.fresh + Math.max(1, r.cycles) * p.period;
    const upper = drag?.upper || Math.max(200, Math.ceil(extent * 1.32 / 10) * 10);
    const x = t => 16 + 288 * t / upper;
    function mark(key, t, visible = true) {
      const el = part(key);
      el.style.display = visible ? '' : 'none';
      if (visible) el.setAttribute('transform', `translate(${x(t)} 0)`);
    }
    function bar(name, begin, end) {
      part(name).setAttribute('x', x(begin));
      part(name).setAttribute('width', Math.max(0, x(end) - x(begin)));
    }
    const within = r.limit !== null && r.limit >= 0 && r.limit <= upper;
    const label = part('limit');
    label.setAttribute('x', within ? clamp(x(r.limit), 88, 232) : 160);
    labelText(label,p.other > p.budget ? '其他误差已超预算' :
      r.v ? `允许帧龄 ≤ ${r.limit} μs` : '静止时无运动滞后');
    bar('decode', 0, p.decode);
    bar('link', p.decode, r.fresh);
    bar('hold', r.fresh, r.age);
    part('ghost').setAttribute('d', r.cycles ? '' : `M${x(r.fresh)} 43H${x(extent)}V70H${x(r.fresh)}`);
    part('loss').setAttribute('d', r.cycles === 2 ? `M${x(r.fresh+p.period)} 43v27` : '');
    mark('threshold', r.limit, within);
    const previous = r.fresh + Math.max(1, r.cycles) * (baseline?.period || p.period);
    mark('previous', previous, previous <= upper && previous !== extent);
    mark('use', r.age);
    mark('thumb', extent);
    part('thumb').dataset.hold = String(Boolean(r.cycles));
    const when = part('when');
    when.setAttribute('x', clamp(x(r.age), 92, 228));
    labelText(when,`${r.cycles ? '最迟使用' : '收齐即用'} ${r.age} μs`);
    svg.setAttribute('aria-valuenow', p.period);
    svg.setAttribute('aria-valuetext', `更新周期 ${p.period} 微秒，帧龄上界 ${r.age} 微秒，运动滞后上界 ${mm(r.lag)} 毫米，${r.pass?'合格':'超限'}`);
    return upper;
  }

  /**
   * 把可独立操作的实验填入专用容器。ctx.value 为恢复后的条件，ctx.save 只在用户操作后调用。
   * 返回 update 供宿主原位应用外部条件，busy 保护未完成操作，destroy 结束计时与监听。
   */
  function mount(host, ctx) {
    const root = document.createElement('div');
    root.className = 'rt-lab' + (ctx.compact ? ' rt-compact' : '');
    root.innerHTML = markup;
    host.replaceChildren(root);
    const $ = s => root.querySelector(s), all = s => root.querySelectorAll(s);
    const inputs = Object.fromEntries([...all('[data-param]')].map(el=>[el.dataset.param, el]));
    const svg = $('.rt-plot');
    // 实验存活期间这些节点不重新挂载，图表与页面的不同实例各持有一套引用。
    const parts = new Map([...svg.querySelectorAll('[class]')].map(el=>[el.getAttribute('class').slice(3),el]));
    const part = name => parts.get(name);
    const ageValue = $('.rt-age').firstChild, lagValue = $('.rt-lag').firstChild;
    const legend = all('.rt-legend span'), total = $('.rt-total b'), ceiling = $('.rt-total span:last-child');
    const result = $('.rt-result'), judgement = $('.rt-result b'), detail = $('.rt-result span');
    const modes = all('[data-mode]'), presets = all('[data-period]');
    let p = {...defaults, ...ctx.value}, committed = p;
    let scale, drag = null, baseline = null, raf = 0, timer = 0;
    const code = $('.rt-example code');

    function renderCode(r) {
      code.textContent = example(p, r);
      // Python 的 / 返回浮点数，整数毫米也会保留末尾的 .0。
      const decimal = n => Number.isInteger(n) ? n.toFixed(1) : String(n);
      $('.rt-output').textContent = `页面模拟 · 预期输出\n${r.age} ${decimal(mm(r.lag))} ${decimal(mm(r.total))} ${r.pass?'True':'False'}`;
    }
    function draw() {
      const r = compute(p);
      scale = plot(svg, part, p, r, drag, baseline);
      if (root.dataset.pass !== String(r.pass)) {
        root.dataset.pass = String(r.pass);
        result.dataset.pass = String(r.pass);
      }
      const pressed = (el,on) => {
        if (el.getAttribute('aria-pressed') !== String(on)) el.setAttribute('aria-pressed',String(on));
      };
      modes.forEach(b=>pressed(b, b.dataset.mode === p.mode));
      presets.forEach(b=>pressed(b, Number(b.dataset.period) === p.period));
      $('[data-step="-1"]').disabled = p.period <= fields.period[2];
      $('[data-step="1"]').disabled = p.period >= fields.period[3];
      if (ageValue.data !== r.age + ' ') ageValue.data = r.age + ' ';
      if (lagValue.data !== mm(r.lag) + ' ') lagValue.data = mm(r.lag) + ' ';
      labelText(legend[0],'解算 ' + p.decode);
      labelText(legend[1],'传输 ' + p.link);
      labelText(legend[2],'保持 ' + r.hold + ' μs' + (p.loss ? '（含漏帧）' : ''));
      legend[2].classList.toggle('rt-empty', !r.hold);
      labelText(total,mm(r.total)+' mm');
      labelText(ceiling,'上限 '+p.budget/1000+' mm');
      const drift = baseline && baseline.period !== p.period ? r.lag - baseline.lag : null;
      const delta = drift === null ? '' : `从 ${baseline.period} 调到 ${p.period} μs，运动滞后上界` +
        (drift ? (drift > 0 ? '增加 ' : '减少 ') + mm(Math.abs(drift)) + ' mm。' : '不变。');
      labelText(judgement,!r.spare ? '刚好达标' : (r.pass ? '还剩 ' : '超出 ') + mm(Math.abs(r.spare)) + ' mm');
      labelText(detail,delta + reason(p, r));
      const text = lesson(p, r);
      labelText($('.rt-budget'),text.budget);
      labelText($('.rt-proof'),text.age);
      labelText($('.rt-distance'),text.distance);
      labelText($('.rt-extra'),text.lost);
      $('.rt-copied').textContent = '';
      if ($('.rt-example').open) renderCode(r);
      root.dataset.readout = summary(p) + '。' + text.distance;
    }

    // 输入中只更新图表，短时连输合并为整组条件。无效内容保留在原框，图表退回已保存值。
    function validInput(key, ok) {
      const [,unit,min,max,step] = fields[key];
      inputs[key].setAttribute('aria-invalid', String(!ok));
      $(`[data-error="${key}"]`).textContent = ok ? '' :
        `请输入 ${min}–${max} ${unit}${step === 1 ? ' 的整数' : '，步长 0.1'}。暂用上次有效值 ${committed[key]}。`;
    }
    function fill(keys) {
      for (const key of keys) {
        if (key === 'loss') inputs.loss.checked = p.loss;
        else if (fields[key]) {
          inputs[key].value = p[key];
          validInput(key, true);
        }
      }
    }
    function flush() {
      clearTimeout(timer);
      timer = 0;
      if (drag || p === committed) return;
      committed = p;
      ctx.save({...p});
    }
    function choose(patch) {
      baseline = null;
      p = {...p, ...patch};
      fill(Object.keys(patch));
      draw();
      flush();
    }
    for (const key of Object.keys(fields)) {
      const el = inputs[key];
      el.oninput = () => {
        clearTimeout(timer);
        timer = 0;
        const n = el.valueAsNumber, step = fields[key][4];
        const valid = el.validity.valid && Number.isFinite(n) && Number.isInteger(n * Math.round(1 / step));
        validInput(key, valid);
        baseline = null;
        if (!valid) {
          p = committed;
          ctx.cancel?.();
          draw();
          return;
        }
        p = {...p, [key]: n};
        draw();
        ctx.preview?.({...p});
        timer = setTimeout(flush, 300);
      };
      el.onblur = flush;
      el.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) {e.preventDefault(); el.blur();}
      };
    }
    all('[data-mode]').forEach(b=>b.onclick=()=>choose({mode:b.dataset.mode}));
    all('[data-period]').forEach(b=>b.onclick=()=>choose({period:Number(b.dataset.period)}));
    all('[data-step]').forEach(b=>b.onclick=()=>choose({period:p.period + Number(b.dataset.step)}));
    inputs.loss.onchange = () => choose({loss:inputs.loss.checked});
    $('.rt-reset').onclick = () => choose(defaults);

    // 指针只接管横向拖动。手势取消、纵向滚动、页面隐藏时撤掉临时数值，不能留下半次输入。
    function move() {
      raf = 0;
      if (!drag) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const end = clamp(((drag.x - rect.left) * 320 / rect.width - 16) / 288, 0, 1) * drag.upper;
      const period = clamp(Math.round((end - drag.fresh) / drag.multiplier), 1, 100000);
      if (p.period === period) return;
      p = {...p, period};
      fill(['period']);
      draw();
      ctx.preview?.({...p});
    }
    function finish(ok) {
      if (!drag) return;
      cancelAnimationFrame(raf);
      raf = 0;
      if (ok) move();
      else {
        p = committed;
        baseline = null;
        ctx.cancel?.();
      }
      drag = null;
      fill(['period']);
      draw();
      result.removeAttribute('aria-busy');
      if (ok) flush();
    }
    svg.onpointerdown = e => {
      if (!e.isPrimary || drag || e.button !== 0) return;
      flush();
      const {fresh, lag, cycles} = compute(p);
      baseline = {period:p.period, lag};
      drag = {id:e.pointerId, origin:e.clientX, y:e.clientY, x:e.clientX, upper:scale, fresh, multiplier:Math.max(1,cycles)};
      if (svg.hasPointerCapture && !svg.hasPointerCapture(e.pointerId)) {
        try {svg.setPointerCapture(e.pointerId);} catch {finish(false);}
      }
    };
    svg.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.active) {
        const dx = Math.abs(e.clientX - drag.origin), dy = Math.abs(e.clientY - drag.y);
        if (dy > dx && dy > 6) return finish(false);
        if (dx < 4) return;
        drag.active = true;
        result.setAttribute('aria-busy','true');
      }
      drag.x = e.clientX;
      if (!raf) raf = requestAnimationFrame(move);
    };
    svg.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      drag.x = e.clientX;
      finish(true);
    };
    svg.onpointercancel = svg.onlostpointercapture = e => {
      if (e.pointerId === drag?.id) finish(false);
    };
    svg.onkeydown = e => {
      const next = {ArrowLeft:p.period-1, ArrowDown:p.period-1, ArrowRight:p.period+1, ArrowUp:p.period+1, Home:1, End:100000}[e.key];
      if (!Number.isFinite(next)) return;
      e.preventDefault();
      choose({period:clamp(next,1,100000)});
    };
    $('.rt-example').ontoggle = () => {
      if ($('.rt-example').open) renderCode(compute(p));
    };
    $('.rt-copy').onclick = async () => {
      renderCode(compute(p));
      const source = code.textContent;
      try {
        await navigator.clipboard.writeText(source);
        if (source === code.textContent) $('.rt-copied').textContent = '代码已复制';
      } catch {
        const range = document.createRange(), selection = window.getSelection();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        $('.rt-copied').textContent = '已选中，请手动复制';
      }
    };
    const ask = $('.rt-ask');
    ask.hidden = !(window.RiverMobile?.ask || window.RiverAsk?.open);
    ask.onclick = () => {
      const r = compute(p), text = lesson(p,r);
      const options = {
        title:'位置更新周期与主站读取', section:'直线运动的帧龄预算',
        question:'请核算当前更新周期能否满足误差预算。实测应记录哪些时刻？',
        context:`合成工况，匀速，固定延迟。${summary(p)}。${text.age}${text.budget}${text.distance}`,
        hints:[
          {question:'周期和帧龄有什么区别？', answer:text.age},
          {question:'最多能等多久？', answer:text.budget + reason(p,r)},
          {question:'漏收一帧会改变结论吗？', answer:text.lost}
        ]
      };
      // 首课既有轴角也有直线运动。传入当前条件，避免手机提问面板默认引用轴角案例。
      if (window.RiverMobile?.ask) {
        window.RiverMobile.ask('course-1-1',{section:options.section,summary:options.context,hints:options.hints});
      } else window.RiverAsk?.open(options);
    };
    function hide() { finish(false); flush(); }
    function visibility() { if (document.hidden) hide(); }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    fill(Object.keys(fields).concat('loss'));
    draw();
    return {
      busy: () => Boolean(drag || timer),
      update(next) {
        clearTimeout(timer);
        cancelAnimationFrame(raf);
        timer = raf = 0;
        drag = baseline = null;
        committed = p = {...defaults, ...next};
        fill(Object.keys(inputs));
        draw();
      },
      destroy() {
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('pagehide', hide);
        hide();
        root.remove();
      }
    };
  }
  window.RiverLabModels = window.RiverLabModels || {};
  window.RiverLabModels.travel = {defaults, compute, summary, mount};
})();
