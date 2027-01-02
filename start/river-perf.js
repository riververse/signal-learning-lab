/* 百川汇流 · 固件性能回归。
 * 两端均从 flow-model.js 取教学数据，只保存版本和帧号。选择、下载和恢复
 * 都不产生学习事实。个人实践仍由 confluence.js 管理，不进入此处的导出。 */
(() => {
  'use strict';
  const models = window.RiverLabModels = window.RiverLabModels || {};
  const names = ['平均更快', '修订版', '丢一帧', '算错一帧'];
  const defaults = {version: 0, frame: 10};
  const validFrame = n => Number.isInteger(n) && n >= 1 && n <= 200;
  const valid = s => Number.isInteger(s?.version) && s.version >= 0 && s.version < names.length && validFrame(s.frame);
  const summary = s => `${names[s.version]} · 第 ${s.frame} 帧`;
  const x = n => +(36 + (n - 1) * 271 / 199).toFixed(2);
  const y = t => +(125 - (t - 50) * 1.69).toFixed(2);
  const button = (text, key, extra = '') => `<button type="button" class="rp-${key}" ${extra}>${text}</button>`;
  const controls = `<div class="rp-controls"><span>帧序号</span><div>
    ${button('−', 'prev', 'aria-label="上一帧"')}
    <input type="number" min="1" max="200" step="1" inputmode="numeric" aria-label="帧序号，1 到 200">
    ${button('＋', 'next', 'aria-label="下一帧"')}</div></div>
    <div class="rp-error" role="alert"></div>`;

  /** 常驻区仅保留读数、对照图和选帧操作。长文只在深入实验中装入。 */
  function layout(compact) {
    return `<section class="rp-lab" aria-label="固件性能回归">
      ${compact ? '' : `<h2 class="rp-question">固件优化的逐帧验收</h2>
      <p class="rp-intro">百川汇流 · 约 8 分钟。用同一批 200 帧合成输入回放两版固件。先按帧号配对，逐帧核对输出和 100 μs 时限，再比较平均耗时。缺帧、错算或超时一次，候选版就不通过。</p>`}
      <div class="rp-body"><div>
        <div class="rp-modes" role="group" aria-label="选择固件版本">${names.map((label, i) => button(label,'revision',`data-version="${i}"`)).join('')}</div>
        <div class="rp-scope">
          <div class="rp-pair rp-readings"><span>候选平均<b><span class="rp-mean"></span> <small>μs</small></b></span>
            <span>候选最大<b><span class="rp-peak"></span> <small>μs</small></b></span></div>
          <div class="rp-legend"><span>基线</span><span>候选</span><span>100 μs 时限</span></div>
          <svg class="rp-chart" viewBox="0 0 320 150" role="slider" tabindex="0" aria-label="左右滑动或用方向键选择帧号"
            aria-valuemin="1" aria-valuemax="200" fill="none"><g class="rp-curve"></g>
            <g class="rp-pin"><path d="M0 6V126" stroke="white" stroke-dasharray="3 3"/>
              <g><circle r="12" opacity=".24"/><circle r="7"/><circle r="3.5" fill="#0d3340"/>
                <path d="M-4 -4l8 8m0 -8l-8 8" stroke="#0d3340" stroke-width="2.2" fill="none" display="none"/></g>
            </g></svg>
          <div class="rp-current" role="status" aria-atomic="true">
            <div class="rp-pair"><span class="rp-timing"></span><b class="rp-status"></b></div>
            <div class="rp-values"></div>
          </div>
        </div>
        ${controls}
      </div><div>
        <div class="rp-result" role="status"><b></b><span></span></div>
        ${compact ? '' : `<p class="rp-tip"></p>
          <div class="rp-files">${button('导出 CSV', 'csv')}${button('导出验收摘要','report')}</div>
          <div class="rp-export" hidden>
            <label><span></span><textarea readonly rows="4" spellcheck="false"></textarea></label>
            ${button('复制内容','copy')}${button('收起预览','close')}<p role="status"></p>
          </div>
          <details><summary>核对耗时分布和异常编号</summary>
            <table aria-label="按帧号配对的耗时分布"><thead><tr><th scope="col">耗时 / μs</th><th scope="col">基线</th><th scope="col">候选</th></tr></thead>
              <tbody></tbody></table>
            <p class="rp-count"></p><div class="rp-markers" role="group" aria-label="定位异常帧"></div>
            <p>按编号对齐，缺帧单独判失败。计算两版耗时时，同时剔除缺失的那一对。把耗时从小到大排列，第 95 百分位数（P95）取第 ⌈0.95 × 配对数⌉ 项。</p>
          </details>
          <details><summary>复算当前帧，核对四个版本</summary>
            <p>先按输入推导应有的输出，再查候选版的交付记录。缺失用空值表示。</p>
            <pre class="rp-code"></pre>${button('复制代码','copy-code')}<span class="rp-feedback" role="status"></span>
            <p class="rp-prediction"></p>
            <p>用电脑上的 Python 3 把验收脚本和四份 CSV 放在一起。逐份替换文件名，比较失败帧清单。</p>
            <a href="perf_gate.py" download="perf_gate.py">下载 Python 验收脚本 ↓</a>
            <pre class="rp-command"></pre>
          </details>
          <details><summary>从页面模拟到板上复测</summary>
            <p class="rp-evidence"></p><p class="rp-gap"></p>
            <p>输入为同一批 200 帧。交付物包含两版配置、异常编号和耗时分布。只有每帧都交付、结果都等于 2 × 输入 + 3、耗时都不超过 100 μs，且平均耗时低于基线，才通过本组模拟。</p>
            <p>目标板上固定测试集、时钟、编译选项与负载，每次只改一处。把人工智能（AI）的建议写成待检验的假设，按相同条件重跑。分别开关日志，估算测量开销。</p>
            <p>目标内核支持数据观察点与跟踪单元（DWT）的周期计数器时，可按实际频率换算并检查计数回绕。也可选板上定时器。条件允许时，用 J-Link 调试探针与实时传输（RTT）读取内存日志。</p>
            <p>芯片、探针和引脚都支持时，再考虑经单线输出记录事件（ITM/SWO），或用嵌入式跟踪宏单元（ETM）追踪指令。样本峰值不能证明最坏执行时间。</p>
            <a href="./?full=1#confluence-perf">打开百川汇流，查看本机实践记录 →</a>
          </details>
          <details><summary>平均耗时掩盖的尖峰与缺失结果</summary>
            <p>第一个版本每十帧才走一次慢路径，平均值掩盖了尖峰。再试「丢一帧」与「算错一帧」，即使超期为零，缺失或错算也会破坏交付。</p>
            <p>比较第 116～118 帧。若直接按表格行号配对，跳过第 117 帧后，下一行就可能与错误的输入配对。用输入侧帧号作键，先查缺号和重复号，再比较结果。</p>
          </details>`}
      </div></div>
    </section>`;
  }

  /** 百分位数取最近秩。两列必须用相同的交付序号，不能把缺失当作耗时零。 */
  function distribution(rows, column) {
    const values = rows.map(r => r[column]).sort((a, b) => a - b);
    const n = values.length;
    return [values[0], (values.reduce((sum, t) => sum + t, 0) / n).toFixed(2), values[Math.ceil(n * .95) - 1], values[n - 1]];
  }

  /** 仅在换方案时生成两条轨迹。断点用叉号表示，移动游标不重建曲线。 */
  function graph({rows, markers, limit}) {
    const segments = [];
    for (const t of [50, 80, limit, 115]) {
      const guide = t === limit;
      segments.push(`<text x="29" y="${y(t)+4}" text-anchor="end" ${guide ? 'fill="#ffc075"' : ''}>${t}</text>
        <path d="M35 ${y(t)} H309" ${guide ? 'stroke="#ffc075" stroke-dasharray="5 3"' : 'stroke="#3e646e"'}/>`);
    }
    segments.push('<text x="4" y="144">帧</text>');
    for (const n of [1, 50, 100, 150, 200]) segments.push(`<text x="${x(n)}" y="144" text-anchor="middle">${n}</text>`);
    for (const k of [4,5]) {
      let path = '', next = 'M';
      for (const row of rows) {
        if (row[k] === '') { next = 'M'; continue; }
        path += next + x(row[0]) + ' ' + y(row[k]);
        next = 'L';
      }
      segments.push(`<path d="${path}" stroke="${k === 4 ? '#acd2fa' : '#85e2c9'}" stroke-width="${k === 4 ? 1.15 : 1.8}" opacity="${k === 4 ? .65 : .95}" stroke-linejoin="round"/>`);
    }
    for (const n of markers) {
      const row = rows[n-1];
      segments.push(row[5] === ''
        ? `<path d="M${x(n)} 46V123" stroke="#ffc075" stroke-dasharray="3 4"/><path d="M${x(n)-5} 118l10 10m-10 0l10 -10" stroke="#ffc075" stroke-width="2"/>`
        : `<circle cx="${x(n)}" cy="${y(row[5])}" r="${row[7] === '算错' ? 6 : 3}" fill="#ffc075"/>`);
    }
    return segments.join('');
  }

  /** 沿用百川汇流对专题的归因。只展示学习者主动填报的独立或实测记录，
   * 既不按打开次数推定能力，也不把本机笔记正文带入图表、下载或断点。 */
  function evidence(find) {
    const records = window.RiverStudy?.load?.() || [];
    const skills = window.RiverFlowRank?.rank({records}).find(p => p.id === 'perf')?.skills;
    const known = skills?.filter(s => s.level >= 3).map(s => s.name + (s.level === 4 ? '（自报实测）' : '（自报独立完成）'));
    find('.rp-evidence').textContent = known?.length ? '本机已有记录　' + known.join('、') + '。' : '本机尚无相关独立实践或实测记录。';
    const next = skills?.find(s => s.level < 3);
    find('.rp-gap').textContent = next ? '下一步补一项可复查的结果。' + next.role : '下一步保存本次结果，换一组负载复测最慢帧。';
  }

  /** 从已选版本的内存模型构造公开文件。WebView 无需跳出本页即可复制。 */
  function exportText(data, csv) {
    if (!csv) return data.report;
    return [data.columns, ...data.rows].map(row => row.map(v => '"' + String(v).replaceAll('"','""') + '"').join(',')).join('\r\n');
  }

  /** host 为活动实验面板，ctx 提供初值及暂存、提交方法。update 只重绘，
   * 不再上报。destroy 撤销拖动和监听，切换课程时不会留下隐藏图表。 */
  function mount(host, ctx) {
    const compact = Boolean(ctx.compact);
    host.innerHTML = layout(compact);
    const root = host.querySelector('.rp-lab'), find = s => root.querySelector(s);
    const plot = find('.rp-chart'), pin = find('.rp-pin'), input = find('input');
    const modes = [...root.querySelectorAll('.rp-revision')];
    let version = -1, frame = 0, data, drag, paint = 0, editing = false;
    let saved = valid(ctx.value) ? {...ctx.value} : {...defaults};
    const events = new AbortController();
    const listen = (el, type, fn) => el.addEventListener(type, fn, {signal: events.signal});
    if (!compact) evidence(find);

    function compare() {
      data = window.RiverFlowModel.run('perf', version);
      const pairs = data.rows.filter(r => r[5] !== '');
      const before = distribution(pairs, 4), after = distribution(pairs, 5);
      modes.forEach((b,i) => b.setAttribute('aria-pressed', String(i === version)));
      find('.rp-mean').textContent = after[1];
      find('.rp-peak').textContent = after[3];
      find('.rp-peak').parentElement.classList.toggle('rp-bad', after[3] > data.limit);
      find('.rp-curve').innerHTML = graph(data);
      const count = k => data.rows.filter(r => r[7] === k).length;
      find('.rp-result').classList.toggle('rp-fail', !data.pass);
      find('.rp-result b').textContent = `${data.verdict} · 超期 ${count('超期')} / 丢帧 ${count('丢帧')} / 算错 ${count('算错')}`;
      find('.rp-result span').textContent = data.summary;
      if (compact) return;
      find('.rp-tip').textContent = ['点图查看第 10 帧，再与修订版核对。','下一步，在目标板上复测同一组条件。','先核对第 116～118 帧的输入与输出序号。','先核对第 117 帧的期望值和实际值。'][version] + ' 页面模拟只使用合成数据。';
      find('tbody').innerHTML = ['最小','平均','P95','最大'].map((key,i) =>
        `<tr><th scope="row">${key}</th><td>${before[i]}</td><td>${after[i]}</td></tr>`).join('');
      find('.rp-count').textContent = `共 ${pairs.length} 对。` + (data.markers.length ? '点编号定位异常帧。' : '没有异常帧。');
      find('.rp-markers').innerHTML = data.markers.map(n => button(n,'marker',`data-frame="${n}" aria-label="第 ${n} 帧，${data.rows[n-1][7]}"`)).join('');
      find('.rp-command').textContent = `python perf_gate.py river-perf-sim-${version+1}.csv`;
      find('.rp-export').hidden = true;
    }

    function inspect(n) {
      frame = n;
      const [,source,expected,actual,base,candidate,,status] = data.rows[n-1];
      const absent = candidate === '', success = status === '正确';
      const timing = `第 ${n} 帧 · 基线 ${base} μs · ${absent ? '未交付' : '候选 ' + candidate + ' μs'}`;
      const values = `输入 ${source}，基线输出 ${expected}，候选输出 ${absent ? '—' : actual}`;
      find('.rp-timing').textContent = timing;
      find('.rp-values').textContent = values;
      find('.rp-status').textContent = status;
      find('.rp-status').classList.toggle('rp-bad', !success);
      pin.setAttribute('transform', `translate(${x(n)} 0)`);
      pin.querySelector('g').setAttribute('transform', `translate(0 ${absent ? 123 : y(candidate)})`);
      pin.querySelector('g path').setAttribute('display',absent ? 'inline' : 'none');
      pin.querySelector('g circle:last-of-type').setAttribute('display',absent ? 'none' : 'inline');
      pin.setAttribute('fill', success ? '#85e2c9' : '#ffc075');
      plot.setAttribute('aria-valuenow', n);
      plot.setAttribute('aria-valuetext', timing + '。' + values + '。' + status);
      if (!editing) input.value = n;
      find('.rp-prev').disabled = n === 1;
      find('.rp-next').disabled = n === 200;
      if (compact) return;
      for (const b of root.querySelectorAll('.rp-marker')) b.setAttribute('aria-pressed', String(Number(b.dataset.frame) === n));
      find('.rp-feedback').textContent = '';
      find('.rp-code').textContent = `# 第 ${n} 帧 · ${names[version]}\nx, result, us = ${source}, ${absent ? 'None, None' : actual + ', ' + candidate}\nexpected = 2 * x + 3\nif result is None or us is None:\n    print("丢帧")\nelif result != expected:\n    print("算错")\nelif us > ${data.limit}:\n    print("超期")\nelse:\n    print("正确")`;
      find('.rp-prediction').textContent = `页面模拟 · 预期输出「${status}」。本帧应得 2 × ${source} + 3 = ${expected}。`;
    }

    // 预览时只更新游标，松手或输入确认后一次提交完整的版本与帧号。
    function clearError() {
      find('.rp-error').textContent = '';
      input.removeAttribute('aria-invalid');
    }
    function show(s) {
      clearError();
      if (version !== s.version) { version = s.version; compare(); }
      inspect(s.frame);
    }
    function commit(n, revision = version) {
      if (!validFrame(n)) return;
      editing = false;
      const value = {version:revision, frame:n};
      show(value);
      if (saved.version === revision && saved.frame === n) { ctx.cancel?.(); return; }
      saved = value;
      ctx.save({...value});
    }
    function preview(n) {
      if (n === frame) return;
      inspect(n);
      ctx.preview?.({version,frame:n});
    }
    function invalid() {
      find('.rp-error').textContent = '帧序号应为 1 到 200 的整数。';
      input.setAttribute('aria-invalid','true');
    }
    listen(input,'input',() => {
      editing = true;
      if (!validFrame(input.valueAsNumber)) {
        preview(saved.frame);
        ctx.cancel?.();
        invalid();
        return;
      }
      clearError();
      preview(input.valueAsNumber);
    });
    listen(input,'change',() => {
      editing = false;
      if (validFrame(input.valueAsNumber)) commit(input.valueAsNumber);
      else invalid();
    });
    listen(input,'keydown',e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (validFrame(input.valueAsNumber)) { commit(input.valueAsNumber); input.blur(); }
        else invalid();
      } else if (e.key === 'Escape') { editing = false; ctx.cancel?.(); show(saved); }
    });
    listen(input,'blur',() => { editing = false; });
    listen(plot,'keydown',e => {
      const n = {ArrowLeft:frame-1,ArrowDown:frame-1,ArrowRight:frame+1,ArrowUp:frame+1,Home:1,End:200,PageUp:frame+10,PageDown:frame-10}[e.key];
      if (!Number.isInteger(n)) return;
      e.preventDefault();
      commit(Math.min(200, Math.max(1,n)));
    });
    const position = clientX => {
      const rect = plot.getBoundingClientRect();
      const u = (clientX - rect.left) * 320 / rect.width;
      return Math.min(200, Math.max(1, Math.round(1 + (u - 36) * 199 / 271)));
    };
    listen(plot,'pointerdown',e => {
      if (e.button !== 0 || !e.isPrimary || drag) return;
      drag = {id:e.pointerId, x:e.clientX};
      plot.setPointerCapture(e.pointerId);
    });
    listen(plot,'pointermove',e => {
      if (drag?.id !== e.pointerId) return;
      drag.x = e.clientX;
      if (!paint) paint = requestAnimationFrame(() => {
        paint = 0;
        if (drag) preview(position(drag.x));
      });
    });
    function stopDrag() {
      if (paint) cancelAnimationFrame(paint);
      paint = 0;
      drag = null;
    }
    listen(plot,'pointerup',e => {
      if (drag?.id !== e.pointerId) return;
      stopDrag();
      commit(position(e.clientX));
    });
    const cancel = e => {
      if (drag?.id !== e.pointerId) return;
      stopDrag();
      preview(saved.frame);
      ctx.cancel?.();
      show(saved);
    };
    listen(plot,'pointercancel',cancel);
    listen(plot,'lostpointercapture',cancel);

    function download(csv) {
      const text = exportText(data, csv);
      const file = 'river-perf-sim-' + (version + 1) + (csv ? '.csv' : '.txt');
      find('.rp-export').hidden = false;
      find('.rp-export p').textContent = '';
      find('.rp-export span').textContent = file + ' · 仅含合成数据';
      find('textarea').value = text;
      if (/; wv\)|RiverReader\//.test(navigator.userAgent)) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob(['\ufeff',text],{type:(csv?'text/csv':'text/plain')+';charset=utf-8'}));
      link.download = file;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    }
    async function copy(text, feedback) {
      try {
        await navigator.clipboard.writeText(text);
        feedback.textContent = '已复制';
      } catch {
        feedback.textContent = '请选中文字后手动复制。';
      }
    }
    listen(root,'click',e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.version !== undefined) {
        const i = Number(b.dataset.version);
        if (i !== version) commit(i === 0 ? 10 : i > 1 ? 117 : frame, i);
      } else if (b.dataset.frame) {
        commit(Number(b.dataset.frame));
        plot.scrollIntoView({block:'center',behavior:'instant'});
        plot.focus({preventScroll:true});
      } else if (b.matches('.rp-prev')) commit(frame - 1);
      else if (b.matches('.rp-next')) commit(frame + 1);
      else if (b.matches('.rp-csv,.rp-report')) download(b.matches('.rp-csv'));
      else if (b.matches('.rp-copy')) copy(find('textarea').value, find('.rp-export p'));
      else if (b.matches('.rp-copy-code')) copy(find('.rp-code').textContent, find('.rp-feedback'));
      else if (b.matches('.rp-close')) find('.rp-export').hidden = true;
    });
    show(saved);
    return {
      busy: () => Boolean(drag || editing),
      update(s) {
        if (!valid(s)) return;
        stopDrag();
        editing = false;
        saved = {...s};
        show(saved);
      },
      destroy() {
        stopDrag();
        events.abort();
        root.remove();
      }
    };
  }
  models.perf = {defaults, summary, mount};
})();
