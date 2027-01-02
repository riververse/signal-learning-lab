/* 轴角实验。今日和课内只传递排队微秒数，页面负责从同一组固定条件重新计算所有读数。 */
(() => {
  'use strict';

  const rpm = 1200, link = 120, limit = 1000000, maxQueue = 24;
  // 转/分 × 360° ÷ 60 即度/秒，数值恰好也等于微度/微秒。
  const rate = rpm * 360 / 60;
  const maxAge = Math.floor(limit / rate);
  const lastPass = maxAge - link;
  const defaults = Object.freeze({ queue: 18 });
  const presets = [0, 17, 18, 19];
  const degrees = micro => (micro / 1e6).toFixed(4);
  const allowed = q => Number.isInteger(q) && q >= 0 && q <= maxQueue;

  /** 接收白名单中的整数排队时间，返回帧龄、整数微度和显示值。判定始终在舍入以前完成。 */
  function compute({ queue } = defaults) {
    if (!allowed(queue)) throw new RangeError('排队时间须为 0 到 24 之间的整数微秒。');
    const age = link + queue;
    const micro = rate * age;
    return { queue, age, micro, ok: micro <= limit, angle: degrees(micro), gap: degrees(Math.abs(limit - micro)) };
  }

  // 固定对照、操作提示与当前值使用相同的整数微度模型，固定对照不随用户的排队时间改变。
  const edge = compute({ queue: lastPass });
  const beyond = compute({ queue: lastPass + 1 });
  const atReceipt = compute({ queue: 0 });

  /** 继续实验时显示工况和结论，避免把只用于展示的精度写回断点。 */
  function summary(value) {
    const r = compute(value);
    return `排队 ${r.queue} μs · 帧龄 ${r.age} μs · 滞后 ${r.angle}° · ${r.ok ? '余量' : '超限'} ${r.gap}°`;
  }

  /** 用当前阅读会话的排队时间重算课文。由读本在首次装入、恢复或确认调档时调用。
   * 只更新标出的数值。固定对照、已展开的原课、词条按钮和段落锚点均不重建。
   * 传入值由宿主选择主线或临时试算，不能在这里另取主线覆盖临时参数。 */
  function updateNotes(book, value) {
    if (!book || !allowed(value?.queue)) return;
    const r = compute(value);
    const parts = {
      queue: r.queue + ' μs', age: r.age + ' μs', angle: r.angle + '°',
      position: degrees(30e6 + r.micro) + '°', wait: degrees(rate * r.queue) + '°',
      result: (r.ok ? '合格，还剩 ' : '超限，超出 ') + r.gap + '°',
      timeline: r.queue ? '虚线为排队时间 · 已放大' : '收齐即取用 · 两个时刻重合'
    };
    for (const el of book.querySelectorAll('[data-age-part]')) {
      const text = parts[el.dataset.agePart];
      if (typeof text === 'string' && el.textContent !== text) el.textContent = text;
    }
    // 首图把 0～24 μs 的排队段单独放大，零排队时终点与收齐点重合。
    for (const segment of book.querySelectorAll('[data-age-segment]')) {
      const x = 150 + 137 * r.queue / maxQueue;
      segment.setAttribute('d', 'M150 46H' + x);
      segment.ownerSVGElement.querySelector('[data-age-tip]').setAttribute('cx', x);
    }
    // 原课图的通信段从 16 到 277，共 261 个绘图单位。排队段按同样的比例缩放。
    for (const chart of book.querySelectorAll('[data-age-chart]')) {
      const x = 277 + 261 * r.queue / link;
      chart.querySelector('[data-age-queue]').setAttribute('d', 'M277 51 H' + x);
      chart.querySelector('[data-age-marker]').setAttribute('d', 'M' + x + ' 32 V73');
      chart.setAttribute('aria-label', `从锁存到收到用去 ${link} 微秒，再排队 ${r.queue} 微秒到控制任务使用，共 ${r.age} 微秒。`);
    }
  }

  // 固定刻度范围 0～1.2°，表盘扫过 240°。刻线和阈值独立于当前读数。
  function dial() {
    const point = (value, radius) => {
      const rad = (200 * value - 120) * Math.PI / 180;
      return `${(74 + Math.sin(rad) * radius).toFixed(2)} ${(71 - Math.cos(rad) * radius).toFixed(2)}`;
    };
    const arc = start => `M${point(start, 60)}A60 60 0 ${start === 0 ? 1 : 0} 1 ${point(1.2, 60)}`;
    const marks = Array.from({ length: 61 }, (_, i) => {
      const major = i % 5 === 0;
      return `<path d="M${point(i / 50, 54)}L${point(i / 50, major ? 46 : 51)}" stroke-width="${major ? 1.7 : 0.8}"/>`;
    });
    return `<svg class="ra-dial" viewBox="0 0 150 122" aria-hidden="true">
      <g fill="none" stroke-linecap="round">
        <path d="${arc(0)}" stroke="#164e56" stroke-width="7"/>
        <path d="${arc(1)}" stroke="#ffae68" stroke-width="6"/>
        <path class="ra-arc" d="${arc(0)}" stroke-width="6" pathLength="1" stroke-dasharray="1"/>
      </g>
      <g stroke="#a4cbcb">${marks.join('')}</g>
      <path d="M${point(1, 67)}L${point(1, 39)}" stroke="#ffc075" stroke-width="1.6" stroke-dasharray="3 2"/>
      <path class="ra-needle" d="M71 76L74 13L77 76Z" fill="#fff6d4"/>
      <circle cx="74" cy="71" r="9.5" fill="#f3e6c7" stroke="#214e55" stroke-width="4"/>
      <circle cx="74" cy="71" r="3.5" fill="#19444d"/>
      <g fill="#c8dfdf" font-size="11.5" text-anchor="middle">
        <text x="22" y="118">0</text><text x="74" y="37">0.6</text><text x="125" y="118">1.2</text>
        <text x="105" y="56" fill="#ffc075">1°</text><text x="74" y="103" fill="#b6d8d6" font-size="11">角度 / °</text>
      </g>
    </svg>`;
  }

  function instrument() {
    return `<div class="ra-instrument" role="group" aria-label="转轴角度滞后，页面模拟">
      <div class="ra-meter-head"><span>角度滞后 <span class="ra-limit">/ 上限 1°</span></span>
        <span class="ra-verdict"></span></div>
      <div class="ra-gauge">${dial()}
        <div><span class="ra-lag"></span><div class="ra-rpm">${rpm} 转/分</div><div class="ra-margin"></div></div>
      </div>
      <div class="ra-axis">
        <div class="ra-row"><span>锁存角度</span><span>收齐</span><span class="ra-end"></span></div>
        <div class="ra-track"><i></i><b></b><span class="ra-before" hidden></span></div>
        <div class="ra-row"><span>0 μs</span><span>${link} μs</span><span class="ra-used"></span></div>
        <input class="ra-drag" type="range" min="0" max="${maxQueue}" step="1" aria-label="在时间轴上拖动使用时刻，调整排队微秒数">
      </div>
      <div class="ra-presets" role="group" aria-label="排队时间">
        ${presets.map(q => `<button type="button" data-val="${q}">${q === 0 ? '排队 ' : ''}${q} μs</button>`).join('')}
      </div>
      <span class="ra-sr" role="status" aria-atomic="true"></span>
    </div>
    <div class="ra-tip">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 22h4m-2-5v-5l-2-2m2 2 2-2"/>
      </svg><div class="ra-message"></div>
    </div>`;
  }

  function lesson() {
    return `<div class="ra-theory">
      <div class="ra-field"><label>排队时间 <input type="number" min="0" max="${maxQueue}" step="1" inputmode="numeric" required class="ra-exact" aria-label="排队时间，微秒"> μs</label></div>
      <input type="range" class="ra-slider" min="0" max="${maxQueue}" step="1" aria-label="排队时间，微秒">
      <div class="ra-ends"><span>0 μs</span><span>${maxQueue} μs</span></div>
      <div class="ra-explain"></div>
      <div class="ra-compare">
        <p>编码器锁存的是采样时刻的角度。控制器不做预测补偿，等到使用这帧数据时，转轴已经向前转了一段。这段转角就是读数滞后的角度。</p>
        <p>转轴每分钟转 ${rpm} 圈，每微秒转 ${degrees(rate)}°。通信固定耗时 ${link} μs，只改变排队时间。</p>
        <div class="ra-fixed">
          <strong>固定对照 · 允许滞后不超过 1°</strong>
          <p>排队 ${edge.queue} μs，滞后 ${edge.angle}°，还剩 ${edge.gap}°。</p>
          <p>排队 ${beyond.queue} μs，滞后 ${beyond.angle}°，超出 ${beyond.gap}°。</p>
        </div>
        <p>多等 1 μs，转轴多转 ${degrees(rate)}°，超过剩余的 ${edge.gap}°。因此按整微秒排程，控制任务最多可以排队 <strong>${lastPass} μs</strong>。</p>
      </div>
      <details><summary>角速度换算与通信耗时的扣除</summary>
        <p>用同一时钟记下采样和使用两个时刻。两者相差的时间叫帧龄，包含通信和排队。选 0 μs 可以核对，控制器一收到就用，帧龄仍有 ${link} μs，角度仍滞后 ${atReceipt.angle}°。</p>
        <p>每秒转 ${rpm} ÷ 60 = ${rpm / 60} 圈。每圈 360°，所以每秒转 ${rpm / 60} × 360° = ${rate}°。1 秒有 100 万微秒，每微秒转 ${rate}° ÷ 1000000 = ${degrees(rate)}°。</p>
        <p>转过 1° 需要 1° ÷ (${degrees(rate)}°/μs) ≈ ${(limit / rate).toFixed(4)} μs。向上取到 ${beyond.age} μs 就会超限，整微秒的帧龄上限只能取 ${maxAge} μs。扣掉通信耗时，排队上限为 ${maxAge} − ${link} = <strong>${lastPass} μs</strong>。</p>
      </details>
      <details><summary>显示到小数点后两位会掩盖微小超限</summary>
        <p class="ra-round"></p>
        <p>排队 ${beyond.queue} μs 时，${beyond.angle}° 显示成 ${(beyond.micro / 1e6).toFixed(2)}°，超出的 ${beyond.gap}° 消失了。1° 等于 1000000 微度。先按整数微度判断，再把结果舍入显示，就不会误判。</p>
      </details>
      <details><summary>教材对照 · 600 转/分</summary>
        <p>这个固定例子同时改变了转速和帧龄。转轴每分钟转 600 圈，每微秒转 0.0036°。从采样到使用共 100 μs，滞后为 100 × 0.0036° = 0.3600°。上方仪表仍按 ${rpm} 转/分、通信 ${link} μs 计算。</p>
      </details>
      <details><summary>用 Python 核对当前值</summary>
        <pre class="ra-code" tabindex="0" role="region" aria-label="可横向滚动的示例代码"><code></code></pre>
        <div class="ra-copyrow"><button type="button" class="ra-copycode">复制代码</button><span role="status" class="ra-copied"></span></div>
        <p class="ra-expected"></p>
      </details>
    </div>`;
  }

  /** 在指定容器挂载仪表。临时查阅的保存范围由宿主决定，组件不直接读写本机或同步队列。
   * save 仅在使用者确认操作时调用，update 用于恢复，destroy 注销监听并取消待绘制帧。 */
  function mount(host, ctx) {
    const compact = !!ctx.compact;
    host.innerHTML = `<div class="ra-wrap ${compact ? 'ra-small' : 'ra-full'}">
      ${ctx.temporary ? '<p class="ra-local">临时试算 · 不改变主线实验的排队时间</p>' : ''}
      ${compact ? '' : `<h2 class="ra-title">从 1° 反推排队时间上限</h2>
      <p class="ra-intro">假设转轴以 ${rpm} 转/分匀速正转，暂不计其他误差。编码器锁存角度后，控制器用 ${link} μs 收齐数据。排队时间从 ${edge.queue} μs 增到 ${beyond.queue} μs，角度滞后就从 ${edge.angle}° 增到 ${beyond.angle}°，越过 1° 上限。</p>`}
      <div class="ra-layout"><div>${instrument()}</div>${compact ? '' : lesson()}</div>
    </div>`;
    const root = host.firstElementChild;
    const find = selector => root.querySelector(selector);
    const meter = find('.ra-instrument');
    const sliders = [...root.querySelectorAll('input[type="range"]')];
    const buttons = [...root.querySelectorAll('.ra-presets button')];
    const exact = find('.ra-exact');
    let stored = compute(ctx.value), displayed = stored, frame = 0, active = true;

    function explain(r) {
      if (compact) return;
      if (exact.valueAsNumber !== r.queue) exact.value = r.queue;
      const output = find('.ra-explain');
      output.classList.toggle('ra-exceeded', !r.ok);
      output.innerHTML = `<strong>页面模拟 · ${r.ok ? '合格' : '超限'}</strong><br>
        采样到使用的时间（帧龄）<br>
        通信 ${link} μs + 排队 ${r.queue} μs = ${r.age} μs<br>
        角度滞后 = ${r.age} μs × ${degrees(rate)}°/μs = ${r.angle}°<br>
        ${r.ok ? '距 1° 上限还剩' : '超过 1° 上限'} ${r.gap}°`;
      find('.ra-round').textContent = `这一帧的滞后为 ${r.angle}°，保留两位小数显示为 ${(r.micro / 1e6).toFixed(2)}°。用 ${r.micro} 微度与 1000000 微度比较，结论是${r.ok ? '合格' : '超限'}。`;
      find('.ra-code code').textContent = `# 转轴每分钟的圈数和排队微秒数
rpm = ${rpm}
queue_us = ${r.queue}
# 帧龄包括固定通信和可调排队两段。
age_us = ${link} + queue_us
# 每秒转过的度数等于每微秒转过的微度数。
# 本例转速固定，除以 60 恰好整除。
lag_udeg = age_us * rpm * 360 // 60
# 先按微度判断，等于 1° 时也合格。
passed = lag_udeg <= 1_000_000
print(age_us, lag_udeg, passed)`;
      find('.ra-copied').textContent = '';
      find('.ra-expected').textContent = `页面模拟 · 预期输出为 ${r.age} ${r.micro} ${r.ok ? 'True' : 'False'}，依次为帧龄（μs）、滞后（微度）和是否合格。`;
    }

    function paint(r, previous = null, dragging = false) {
      displayed = r;
      meter.classList.toggle('ra-over', !r.ok);
      meter.classList.toggle('ra-moving', dragging);
      meter.style.setProperty('--ra-fill', 1 - r.micro / 1200000);
      meter.style.setProperty('--ra-angle', `${r.micro / 5000 - 120}deg`);
      meter.style.setProperty('--ra-stop', `${50 + 2 * r.queue}%`);
      find('.ra-before').hidden = !dragging;
      if (dragging) meter.style.setProperty('--ra-baseline', `${50 + 2 * stored.queue}%`);
      find('.ra-lag').textContent = r.angle + '°';
      find('.ra-verdict').textContent = r.ok ? '合格' : '超限';
      find('.ra-margin').textContent = (r.ok ? '余量 ' : '超出 ') + r.gap + '°';
      find('.ra-end').textContent = r.queue ? '使用 · 排队段放大' : '收到即使用';
      find('.ra-used').textContent = r.age + ' μs';
      for (const slider of sliders) {
        slider.value = r.queue;
        slider.setAttribute('aria-valuetext', `排队 ${r.queue} 微秒，帧龄 ${r.age} 微秒`);
      }
      for (const b of buttons) b.setAttribute('aria-pressed', String(+b.dataset.val === r.queue));
      const tips = {
        0: `控制器收到就用，通信仍需 ${link} μs。转轴在通信期间转了 <b>${r.angle}°</b>。`,
        17: `排队 17 μs 还剩 ${r.gap}°。再等 1 μs，转轴多转 ${degrees(rate)}°。点 <b>18 μs</b> 核对。`,
        18: `转轴每微秒转 ${degrees(rate)}°，余量只剩 ${r.gap}°。点 <b>19 μs</b> 验证能否再等 1 μs。`,
        19: `排队从 ${edge.queue} μs 增到 ${r.queue} μs，滞后从 ${edge.angle}° 增至 ${r.angle}°，超出 <b>${r.gap}°</b>。`
      };
      const diff = previous && r.queue - previous.queue;
      find('.ra-message').innerHTML = diff
        ? `排队从 ${previous.queue} μs 改为 ${r.queue} μs，转轴${diff > 0 ? '多' : '少'}转 <b>${degrees(Math.abs(diff) * rate)}°</b>，滞后${r.ok ? '未超过' : '超过'} 1°。`
        : tips[r.queue] || `通信 ${link} μs，排队 ${r.queue} μs。采样到使用共 ${r.age} μs，转轴转过 ${r.angle}°。`;
      if (!dragging) find('.ra-sr').textContent = summary(r);
      explain(r);
    }

    // 预览只更新本图。拖动结束一次性提交整组条件，取消手势则回到原始工况。
    function preview(slider) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const queue = slider.valueAsNumber;
        paint(compute({ queue }), stored, true);
      });
    }

    function commit(queue, compare) {
      cancelAnimationFrame(frame);
      const before = stored;
      stored = compute({ queue });
      paint(stored, compare ? before : null);
      if (before.queue !== queue) ctx.save({ queue });
    }

    function update(value) {
      cancelAnimationFrame(frame);
      stored = compute(value);
      paint(stored);
    }

    function cancel() {
      cancelAnimationFrame(frame);
      paint(stored);
    }

    async function copy() {
      const node = find('.ra-code code'), code = node.textContent;
      try {
        await navigator.clipboard.writeText(code);
        if (active && code === node.textContent) find('.ra-copied').textContent = '已复制';
      } catch {
        if (!active || code !== node.textContent) return;
        const selection = window.getSelection();
        selection?.selectAllChildren(node);
        find('.ra-copied').textContent = '请长按或按 Ctrl+C 复制';
      }
    }

    for (const b of buttons) b.onclick = () => commit(+b.dataset.val, false);
    for (const slider of sliders) {
      slider.oninput = () => preview(slider);
      slider.onchange = () => commit(slider.valueAsNumber, true);
      slider.onpointercancel = cancel;
      slider.onpointerup = () => { if (slider.valueAsNumber === stored.queue) cancel(); };
    }
    if (!compact) {
      find('.ra-copycode').onclick = copy;
      exact.onchange = () => {
        if (allowed(exact.valueAsNumber)) commit(exact.valueAsNumber, true);
        else {
          exact.reportValidity();
          exact.value = displayed.queue;
          find('.ra-message').textContent = '请输入 0 到 24 之间的整数微秒，当前仍保留上次有效值。';
        }
      };
      exact.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); exact.blur(); }
        if (event.key === 'Escape') { exact.value = stored.queue; exact.blur(); }
      };
    }
    paint(stored);
    return { update, busy: () => document.activeElement === exact || meter.classList.contains('ra-moving'), destroy() {
      active = false;
      cancelAnimationFrame(frame);
      for (const b of buttons) b.onclick = null;
      for (const s of sliders) s.oninput = s.onchange = s.onpointercancel = s.onpointerup = null;
      if (exact) exact.onchange = exact.onkeydown = find('.ra-copycode').onclick = null;
      root.remove();
    } };
  }

  const models = window.RiverLabModels = window.RiverLabModels || {};
  models.angle = { defaults, compute, summary, mount };
  window.RiverAngle = Object.freeze({updateNotes});
})();
