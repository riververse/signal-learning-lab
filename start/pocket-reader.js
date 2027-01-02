/* 手机连续阅读。只在本课正文内滚动，按需加载下一课；答题和阅读保持独立。 */
(() => {
  'use strict';
  const M = window.RiverMobile, R = window.RiverResume, legacy = window.RiverReading;
  const byId = id => window.RiverPocket.find(row => row.id === id);
  const esc = M.esc;
  const angle = 'course-1-1', diff = 'course-1-2', filter = 'course-4-2';
  const courseLab = {[angle]: 'angle', [diff]: 'diff', [filter]: 'filter'};
  const memo = new Map();

  /** 从正式目录解析稳定 ID 并加载对应课件，返回含 sections、quiz 的文章。
   * 正文和短测共用入口。只装入当前周模型，不提前运行其他周或挂载桌面首页。
   * 课件分片由目录决定，不能根据外部传入的路径加载脚本。 */
  async function article(id) {
    const meta = byId(id);
    if (!meta) throw Error('当前课件没有这篇读本，请检查更新');
    if (memo.has(id)) return memo.get(id);
    const week = Number(id.split('-')[1]);
    const files = ['workshops.js'];
    if (meta.part) files.push('workshop-' + meta.part + '.js');
    if (meta.skill) {
      if (week === 1) files.push('biss-model.js');
      if (week === 12) files.push('flow-model.js');
      files.push('adaptive-w' + String(week).padStart(2, '0') + '.js', 'reading-lessons.js');
    } else {
      files.push('methods-data.js', 'method-path.js', 'method-answers.js',
        'read-ab.js', 'read-cd.js', 'read-ef.js', 'reading-index.js');
    }
    await M.load(...files);
    const full = meta.skill ? RiverMakeLesson(id.slice(7)) : RiverReadingIndex.get(id);
    if (!full) throw Error('未找到对应的正文');
    // 软件目录只构建一次，晚于目录到达的分片仍须补回原文的实验节。
    if (meta.part && full.version < 2) RiverWorkshop.extend(full);
    if (!full.sections?.length) throw Error('正文缺少章节，请重试');
    if (memo.size >= 8) memo.delete(memo.keys().next().value);
    memo.set(id, full);
    return full;
  }

  // 所有读本按钮在所在页委托，避免同时触发手机外壳的全局操作。
  const own = markup => markup.replace('data-do=', 'data-reader=');
  const tool = (name, action, title) => own(M.ib(name, action, title));
  const row = (icon, title, detail, action) => own(M.row(icon, esc(title), esc(detail), action));
  const button = (label, action, style = 'primary grow', icon = '') =>
    '<button type="button" class="btn ' + style + '" data-reader="' + action + '">' + esc(label) +
    (icon ? M.icon(icon,18) : '') + '</button>';
  const link = (label, action, icon = '') =>
    '<button type="button" class="tlink" data-reader="' + action + '">' + esc(label) +
    (icon ? M.icon(icon,16) : '') + '</button>';
  const titleFor = s => s.title || '概念与案例';
  const topic = a => {
    if (!a.skill) return a.topic;
    const [,week,day] = a.id.split('-');
    return '第 ' + week + ' 周　/　' + (day === '6' ? '周末实践' : '第 ' + day + ' 课');
  };
  /** 源课件可能有长程序或横向表格，单独滚动和复制，不压缩整页。
   * 为保留桌面原文块编号，将包裹前的编号移到整体容器。 */
  function prepareSnippets(body) {
    function wrap(node, tag, name) {
      const frame = document.createElement(tag);
      frame.className = name;
      if (node.dataset.blockId) { frame.dataset.blockId = node.dataset.blockId; delete node.dataset.blockId; }
      if (node.hasAttribute('data-block')) {
        frame.dataset.block = node.dataset.block;
        delete node.dataset.block;
      }
      node.replaceWith(frame);
      frame.append(node);
      return frame;
    }
    for (const pre of body.querySelectorAll('pre')) {
      const frame = wrap(pre,'div','pr-snippet');
      frame.insertAdjacentHTML('afterbegin','<div class="codehead spread"><span>示例代码</span>' +
        link('复制','copy','copy') + '</div>');
      pre.tabIndex = 0;
    }
    for (const table of body.querySelectorAll('table')) {
      const scroll = table.closest('.rr-scroll') || wrap(table,'div','rr-scroll');
      scroll.tabIndex = 0;
      scroll.setAttribute('aria-label','表格可横向滚动');
    }
  }

  /** 六篇软件专栏的封面图只在本机续用；其余工作坊的参数由共享组件接管。 */
  function bindPlot(plate,meta,signal) {
    const local = 'work-' + meta.id;
    const buttons = [...plate.querySelectorAll('.rp-options button')];
    const index = R.local(local)?.step;
    if (Number.isInteger(index)) buttons[index]?.click();
    const save = () => {
      const step = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      if (step < 0) return;
      R.local(local,{step});
    };
    plate.addEventListener('click',e => { if (e.target.closest('button')) save(); },{signal});
    plate.addEventListener('keydown',e => {
      if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) save();
    },{signal});
  }

  /** 首次滚到可见的关键答案时才通知短测。不以进入章节、未展开的代码或插图加载判为已看。 */
  function watchAnswers(body,scroll,id,section,signal) {
    if (![angle,filter].includes(id) || !window.IntersectionObserver) return;
    const targets = new Map(), visible = new Set(), sent = new Set();
    function visibleAnswer(node) {
      if (signal.aborted || document.hidden || !visible.has(node)) return;
      const text = node.innerText || '';
      const tags = targets.get(node)?.(text) || [];
      for (const track of tags) {
        if (sent.has(track)) continue;
        sent.add(track);
        // 只在内容确实可见时加载判题器。快速切走也保留本次有效曝光。
        M.load('adaptive-engine.js','river-quiz.js').then(() => RiverQuiz.expose(id,900000,track,2))
          .catch(() => { sent.delete(track); });
      }
    }
    if (id === angle && section === 'workshop') {
      for (const node of body.querySelectorAll('.rw-why,.rw-math')) {
        targets.set(node,t => node.closest('.rw-frame')?.dataset.step === '2' &&
          /最多排队\s*17|137\s*μs/.test(t) ? ['theory'] : []);
      }
    }
    if (id === filter) {
      // 逐拍实验自行观察可见结果；这里只处理正文示例，避免同处重复登记。
      for (const node of body.querySelectorAll('.rw-math,.rw-readouts,:scope > p,:scope > blockquote')) {
        targets.set(node,t => {
          if (node.closest('.rw-frame') && node.closest('.rw-frame').dataset.step !== '3') return [];
          const tracks = [];
          if (/4(?:\.0+)?\s*ms/.test(t) && /九成|90%|达到|首达|门槛|首次|跨过/.test(t)) tracks.push('theory');
          if (/5\s*点超过时限|两者都不满足/.test(t)) tracks.push('practice');
          return tracks;
        });
      }
    }
    if (!targets.size) return;
    const observer = new IntersectionObserver(rows => {
      for (const item of rows) {
        if (item.isIntersecting && item.intersectionRatio >= 0.6) {
          visible.add(item.target);
          visibleAnswer(item.target);
        } else visible.delete(item.target);
      }
    },{root:scroll,threshold:[0.6]});
    const recheck = () => visible.forEach(visibleAnswer);
    for (const node of targets.keys()) observer.observe(node);
    body.addEventListener('click',recheck,{signal});
    body.addEventListener('keydown',recheck,{signal});
    document.addEventListener('visibilitychange',recheck,{signal});
    signal.addEventListener('abort',() => observer.disconnect(),{once:true});
  }
  /** 固定课件之外的专栏实验只在读者展开后加载；返回上一节即放弃未完成的挂载。 */
  function optionalLab(root,a,signal) {
    const fold = root.querySelector('.pr-optional');
    if (!fold) return;
    const panel = fold.querySelector('div');
    let pending = false;
    fold.addEventListener('toggle',async () => {
      if (!fold.open || pending || panel.children.length) return;
      pending = true;
      try {
        if (a.mountLab) a.mountLab(panel);
        else {
          const base = a.id === 'capacity' ? 'queue-lab' : 'bridge-lab';
          await M.load(base + '.css',base + '.js');
          if (signal.aborted || !fold.open) return;
          if (a.id === 'capacity') RiverQueueLab.mount(panel);
          else RiverBridgeLab.mount(panel,true,a.id);
        }
      } catch {
        panel.textContent = '未能载入实验。收起后再展开即可重试，仍可继续阅读。';
      } finally { pending = false; }
    },{signal});
  }

  function finishLinks(id) {
    return '<div class="spread endlinks">' +
      link(R.get('done/' + id) ? '已经读过' : '仅标已读','finish','check') +
      link(R.get('review/' + id) ? '已安排复练' : '稍后复练','review','return') + '</div>';
  }

  /** 除短测预览外，保留日课、实验、原始资料、旧组合案例与下一篇阅读入口。 */
  function tail(a,meta) {
    const {id} = meta, next = byId(a.next);
    let html = '<div class="endquiz"><div class="sect"><h2>换个条件试试</h2></div>' +
      '<p class="pr-prompt" aria-live="polite"></p>' +
      button('开始短测','quiz','secondary full','arrow') + finishLinks(id) + '</div>';
    if (meta.skill) html += row('cal','进入完整日课',meta.name || meta.title,'day');
    else {
      if (a.mountLab || ['async','contract','bridge','inject','capacity'].includes(id)) {
        html += '<details class="pr-optional"><summary>动手实验' +
          (a.labMins ? ' · 约 ' + a.labMins + ' 分钟' : '') + '</summary><div></div></details>';
      }
      if (a.lab?.startsWith('#')) html +=
        '<a class="row" href="' + esc(legacy.softwareHref(a.lab)) + '">' +
        esc(a.labLabel || '查看原实验与案例') + ' · 联网打开 ↗</a>';
    }
    if (a.sources?.length) html += '<details class="localhelp"><summary>参考资料 · 联网打开</summary>' +
      a.sources.filter(([,url]) => /^https?:\/\//.test(url)).map(([label,url]) =>
        '<a class="row" target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' +
        esc(label) + ' ↗</a>').join('') + '</details>';
    if (next) html += row('book','下一篇',next.title,'nextBook');
    else if (a.next?.startsWith('#')) html += '<a class="row" href="' + esc(legacy.softwareHref(a.next)) + '">' +
      esc(a.nextTitle || '下一项推演') + ' · 联网打开 ↗</a>';
    return html;
  }
  /**
   * 打开手机知识目录，返回当前抽屉正文。id、current 和 sections 指向屏幕上的课与小节。
   * 本课内跳转交还阅读器处理。搜索和跨篇只借读，第四个参数让返回键重新打开来源目录。
   * 目录只读取公开索引，不加载其他周正文。关键词、展开项、列表位置和焦点只保存在本机。
   */
  function readerDirectory(options) {
    const {id,current,sections,jump,active,openTerm,lookup,adopt,tools,action} = options;
    const core = window.RiverReaderCore;
    const lessons = core.lessons(), index = new Map(lessons.map(lesson => [lesson.id,lesson]));
    const lesson = index.get(id) || byId(id);
    const weeks = new Map();
    for (const item of lessons) {
      if (!item.week) continue;
      if (!weeks.has(item.week)) weeks.set(item.week,[]);
      weeks.get(item.week).push(item);
    }
    const localKey = 'reader-directory/' + id;
    const prior = R.local(localKey);
    const saved = prior?.section === current && prior.mode === options.mode ? prior : null;
    let mode = [0,1,2].includes(options.mode) ? options.mode : 0;
    let week = saved?.week ?? lesson.week, expanded = saved?.expanded ?? id;
    let count = saved?.count || 30, composing = false, lastQuery = null;
    let returnKey = '', restore = false, loadingFunctions = false, failedFunctions = false;
    const controller = new AbortController(), signal = controller.signal;
    const two = n => String(n).padStart(2,'0');
    const location = a => a.week ? '第 ' + a.week + ' 周 · ' +
      (a.day === 6 ? '周末实践' : '第 ' + a.day + ' 课') : a.topic || '软件方法';
    const labels = ['本课','全部课程','相关知识'];
    const body = M.modal('知识目录',
      '<div class="prd-nav"><div class="prd-search">' + M.icon('search',17) +
      '<input type="search" data-q="dir" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120"' +
      ' aria-label="搜索全部知识点" enterkeyhint="search" placeholder="搜索课程、术语或函数" aria-controls="prd-list">' +
      '<button data-clear-dir aria-label="清空关键词"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m7 7 6 6m0-6-6 6" stroke="var(--paper)" stroke-linecap="round" stroke-width="1.7"/></svg></button></div>' +
      '<div class="prd-modes" role="group" aria-label="目录范围">' +
      labels.map((label,i) => '<button data-mode="' + i + '">' + label + '</button>').join('') +
      '<button class="prd-here" data-here>回到当前</button></div></div>' +
      '<div id="prd-list" class="prd-list"></div>',() => {
        // 只在去往查阅页时记住来源。普通关闭交还给手机壳恢复触发按钮。
        controller.abort();
        if (restore) {
          R.local(localKey,{section:current,mode,week,expanded,count,
            query:input.value,scroll:body.scrollTop,focus:returnKey});
        } else if (prior) R.local(localKey,null);
        // 先读取原布局的滚动位置。撤掉目录内边距会提前截短靠近列表末端的偏移。
        panel?.classList.remove('prd-panel');
      });
    const panel = body.closest('#panel');
    panel?.classList.add('prd-panel');
    const input = body.querySelector('[data-q="dir"]');
    const list = body.querySelector('#prd-list');
    const nav = body.querySelector('.prd-nav');
    const tabs = [...nav.querySelectorAll('[data-mode]')];
    if (typeof saved?.query === 'string') input.value = saved.query.slice(0,120);

    function item(attrs,title,description = '',number = '',selected = false,arrow = '›',extra = '') {
      return '<button type="button" class="prd-item ' + extra + (selected ? ' prd-active' : '') +
        '" ' + attrs + '>' + (number ? '<span class="prd-number">' + esc(number) + '</span>' : '') +
        '<span class="grow">' + esc(title) + (description ? '<small>' + esc(description) + '</small>' : '') +
        '</span><span class="prd-arrow" aria-hidden="true">' + arrow + '</span></button>';
    }
    function route(a,s) {
      return 'data-jump="' + esc(a) + '" data-section="' + esc(s) + '"';
    }
    function parts(a,entries) {
      const saved = R.local('star-sections')?.[a];
      return entries.map((s,i) => {
        const picked = a === id && s.id === current;
        const note = [picked && '当前小节',Array.isArray(saved) && saved.includes(s.id) && '本机已收藏'].filter(Boolean).join(' · ');
        return item(route(a,s.id) + (picked ? ' aria-current="location"' : ''),s.title || '概念与案例',
          note,two(i+1),picked,picked ? '●' : '›',mode === 1 ? 'prd-sub' : '');
      }).join('');
    }
    function thisLesson() {
      const next = lessons[lessons.indexOf(lesson)+1];
      return '<p class="prd-location">' + esc(location(lesson)) + '</p><h3>' + esc(lesson.title) + '</h3>' +
        parts(id,sections) +
        (lookup && lesson.week && adopt ? '<button class="btn secondary full prd-adopt" data-adopt>从这里继续</button>' : '') +
        (next && next.id !== id && next.sections?.length && !!next.week === !!lesson.week ?
          item(route(next.id,next.sections[0].id),'下一课 · ' + next.title,location(next)) : '') +
        (tools || '');
    }
    function allLessons() {
      return [...weeks].map(([n,days]) => {
        const open = week === n;
        const name = window.RiverPocketWeeks?.[n-1]?.title || window.RiverCourse?.[n-1]?.title;
        let html = item('data-week="' + n + '" aria-expanded="' + open + '" aria-label="' +
          esc('第 ' + n + ' 周 ' + (name || '')) + '"',name || '第 ' + n + ' 周','',two(n),open,open ? '−' : '+');
        if (open) for (const day of days) {
          const chosen = day.id === expanded;
          const entries = day.id === id ? sections : day.sections;
          const detail = [day.day === 6 ? '周末实践' : '',day.id === id ? '正在阅读' : '',entries.length + ' 节'];
          html += item('data-lesson="' + esc(day.id) + '" aria-expanded="' + chosen + '"',
            day.title,detail.filter(Boolean).join(' · '),n + '.' + day.day,day.id === id,chosen ? '−' : '+','prd-day');
          if (chosen) html += parts(day.id,entries);
        }
        return html;
      }).join('');
    }
    function termButton(key,term) {
      return item('data-dict="' + esc(key) + '"',key,term.definition);
    }
    function related() {
      const words = new Set(), refs = new Map();
      const add = (a,s) => {
        if (a && a.id !== id && s && !refs.has(a.id)) refs.set(a.id,item(route(a.id,s.id),s.title,location(a) + ' · ' + a.title));
      };
      const first = sections.find(s => s.id === current);
      for (const s of [first,...sections]) for (const key of s?.terms || []) words.add(key);
      const dictionary = [];
      for (const key of words) {
        const term = core.term(key);
        if (!term) continue;
        const a = index.get(term.lessonId);
        add(a,a?.sections.find(s => s.id === term.sectionId));
        if (openTerm) dictionary.push(termButton(key,term));
      }
      const i = lessons.indexOf(lesson);
      for (const a of [lessons[i-1],lessons[i+1]]) {
        if (a && !!a.week === !!lesson.week) add(a,a.sections[0]);
      }
      return '<p class="prd-location">打开相关小节后可以返回原文，主线位置保持不变。</p>' +
        (refs.size ? '<h3>可以接着查</h3>' + [...refs.values()].join('') : '') +
        (dictionary.length ? '<h3>随文词典</h3>' + dictionary.join('') : '') +
        '<a class="prd-radar" href="radar/">工程日报 · 查看行业案例 ' + M.icon('right',16) + '</a>';
    }

    // 函数入口和探索共用试算数据。打开普通目录不加载函数脚本；真正查询时再取，
    // 等待期间仍能查阅章节，输入法组词或离开弹层后不重画过时的结果。
    async function loadFunctions() {
      loadingFunctions = true;
      try {
        await M.load('function-desk.js');
        failedFunctions = !window.RiverFunctions?.search;
      } catch { failedFunctions = true; }
      loadingFunctions = false;
      if (signal.aborted || !active() || !input.value.trim()) return;
      // 取消本轮组词时，输入框可能重新显示同一个关键词。让 compositionend
      // 仍刷新一次列表，避免已加载完毕的函数目录一直显示为“正在查找”。
      if (composing) { lastQuery = null; return; }
      paint();
      if (saved?.query === input.value && saved.focus?.startsWith('fn/') && !body.contains(document.activeElement))
        restoreList();
    }
    // 相同术语命中的多节按课分组，保持索引相关度顺序。长列表按需展开，不一次挂载整本书。
    function results(q) {
      const entries = core.search(q);
      const term = openTerm && core.term(q);
      if (!window.RiverFunctions?.search && !loadingFunctions && !failedFunctions) loadFunctions();
      const functions = window.RiverFunctions?.search?.(q) || [];
      let html = functions.length ? '<h3>函数试算 · ' + functions.length + '</h3>' +
        functions.map(x => item('data-fn="' + esc(x.id) + '"',x.fn,x.lib + ' · ' + x.use)).join('') :
        loadingFunctions ? '<p role="status">正在查找函数…</p>' :
        failedFunctions ? '<button class="tlink" data-retry-functions>重试加载函数目录</button>' : '';
      if (term) html += '<h3>术语</h3>' + termButton(q,term);
      if (!entries.length) return html || '<div class="empty" role="status">没有找到「' + esc(q) +
        '」。试试滑动平均、FFT、np.diff 或 4.2。</div><button class="tlink" data-clear-dir>清空搜索</button>';
      const groups = new Map();
      for (const record of entries.slice(0,count)) {
        if (!groups.has(record.lessonId)) groups.set(record.lessonId,[]);
        groups.get(record.lessonId).push(record);
      }
      html += '<p class="prd-location" role="status">找到 ' + entries.length + ' 个小节</p>';
      for (const [key,rows] of groups) {
        const a = index.get(key);
        html += '<h3>' + esc(a ? location(a) + ' · ' + a.title : key) + '</h3>';
        for (const r of rows) {
          const path = Array.isArray(r.path) ? r.path.join(' · ') : r.path;
          const info = [path,r.context].filter(Boolean).join('　');
          html += item(route(key,r.targetId || r.sectionId),r.title,(r.targetId ? '原讲义 · ' : '') + info);
        }
      }
      if (entries.length > count) html += '<button class="tlink" data-more>再看 ' + Math.min(30,entries.length-count) + ' 个结果</button>';
      return html;
    }

    function paint() {
      const q = input.value.trim();
      lastQuery = q;
      tabs.forEach((tab,i) => tab.setAttribute('aria-pressed',String(!q && i === mode)));
      list.innerHTML = q ? results(q) : [thisLesson,allLessons,related][mode]();
    }
    function reveal(node,focus) {
      if (!node) return;
      const top = nav.getBoundingClientRect().bottom;
      const available = body.getBoundingClientRect().bottom - top;
      if (available > 0) body.scrollTop += node.getBoundingClientRect().top - top - available * .3;
      if (focus) node.focus({preventScroll:true});
    }
    function changeMode(i,focus = false) {
      mode = i;
      input.value = '';
      week = lesson.week;
      expanded = id;
      paint();
      body.scrollTop = 0;
      reveal(list.querySelector('[aria-current="location"]'),focus);
    }
    const search = () => {
      if (composing || lastQuery === input.value.trim()) return;
      count = 30;
      paint();
      body.scrollTop = 0;
    };
    input.addEventListener('compositionstart',() => { composing = true; },{signal});
    input.addEventListener('compositionend',() => { composing = false; search(); },{signal});
    input.addEventListener('input',e => { if (!e.isComposing) search(); },{signal});
    input.addEventListener('keydown',e => {
      if ((composing || e.isComposing) && e.key === 'Escape') { e.stopPropagation(); return; }
      if (!composing && !e.isComposing && ['ArrowDown','Enter'].includes(e.key)) {
        const first = list.querySelector('button');
        if (first) { e.preventDefault(); first.focus(); }
      }
    },{signal});
    body.addEventListener('click',e => {
      const button = e.target.closest('button');
      if (!button || !active() || signal.aborted) return;
      const d = button.dataset;
      if (button.matches('[data-clear-dir]')) {
        input.value = '';
        composing = false;
        search();
        input.focus({preventScroll:true});
      } else if (button.matches('[data-here]')) {
        changeMode(0,true);
      } else if (d.mode !== undefined) {
        changeMode(Number(d.mode));
      } else if (d.week || d.lesson) {
        const oldTop = button.getBoundingClientRect().top;
        if (d.week) {
          week = week === Number(d.week) ? 0 : Number(d.week);
          expanded = '';
        } else expanded = expanded === d.lesson ? '' : d.lesson;
        paint();
        const next = [...list.querySelectorAll(d.week ? '[data-week]' : '[data-lesson]')]
          .find(b => d.week ? b.dataset.week === d.week : b.dataset.lesson === d.lesson);
        if (next) {
          next.focus({preventScroll:true});
          body.scrollTop += next.getBoundingClientRect().top - oldTop;
          if (next.getBoundingClientRect().top < nav.getBoundingClientRect().bottom) reveal(next,false);
        }
      } else if (button.matches('[data-more]')) {
        const before = list.querySelectorAll('[data-jump]').length;
        count += 30;
        paint();
        list.querySelectorAll('[data-jump]')[before]?.focus();
      } else if (button.matches('[data-retry-functions]')) {
        failedFunctions = false;
        paint();
      } else if (d.fn) {
        restore = true;
        returnKey = 'fn/' + d.fn;
        M.close();
        if (options.openFunction) options.openFunction(d.fn,mode);
        else M.lab('python',d.fn,{temporary:true});
      } else if (d.jump) {
        const searchHit = !!input.value.trim();
        const consult = searchHit || d.jump !== id || mode === 2;
        restore = consult;
        returnKey = d.jump + '/' + d.section;
        M.close();
        jump(d.jump,d.section,consult,searchHit ? {directory:mode} : undefined);
      } else if (d.dict && openTerm) {
        restore = true;
        returnKey = 'term/' + d.dict;
        M.close();
        openTerm(d.dict,button,() => {
          if (active()) readerDirectory({...options,mode});
        });
      } else if (button.matches('[data-adopt]') && adopt) {
        M.close();
        adopt();
      } else if (button.closest('[data-reader]') && action) {
        const target = button.closest('[data-reader]');
        M.close();
        action(target);
      }
    },{signal});
    function restoreList() {
      body.scrollTop = saved.scroll || 0;
      const match = [...list.querySelectorAll('[data-jump],[data-dict],[data-fn]')].find(button => {
        const d = button.dataset;
        return (d.fn ? 'fn/' + d.fn : d.dict ? 'term/' + d.dict : d.jump + '/' + d.section) === saved.focus;
      });
      match?.focus({preventScroll:true});
    }
    paint();
    if (saved) restoreList();
    else reveal(list.querySelector('[aria-current="location"]'),false);
    return body;
  }

  /**
   * 给本课已排版的首次术语绑定随文解释。只读取公开词典和当前教学条件，不记录选区。
   * body 是正文容器，signal 由阅读页释放。jump 的第三个参数 true 指明临时查阅，
   * 第四个参数保留原词，供跨课返回时找回原句。返回的 openTerm 也可从目录调用。
   */
  function readerTerms({id,body,sections,jump,active,signal,labOptions}) {
    const core = window.RiverReaderCore;
    const hasFilter = sections.some(s => s.lab === 'filter');
    const alive = () => !signal.aborted && active();

    // 在点击时读取正在看的实验。查阅与主线使用不同场景，不能拿另一份实验的数值补空。
    function condition() {
      if (!hasFilter) return;
      const value = window.RiverLabs?.filterState?.(labOptions);
      if (!value || !Number.isInteger(value.points) || value.points < 1 ||
          !Number.isFinite(value.period) || value.period <= 0 ||
          !Number.isInteger(value.step) || value.step < 1) return;
      return {N:value.points,dt:value.period,step:value.step};
    }

    /** key 是公开词名。传入原词按钮时，关闭面板后恢复它的焦点。目录可选传入重开回调。 */
    function openTerm(key,sourceTerm,returnDirectory) {
      if (!alive() || !core.term(key)) return;
      const source = body.contains(sourceTerm) ? sourceTerm : null;
      const origin = source?.closest('[data-section]')?.dataset.section;
      const trail = [];
      // 某些触屏浏览器不会在按下按钮时转移焦点，显式设置才能让外壳找回原词。
      if (source) source.focus({preventScroll:true});

      function resume() {
        if (!alive()) return;
        if (typeof returnDirectory === 'function') return returnDirectory();
        if (!source?.isConnected) return;
        source.focus({preventScroll:true});
        // 只有字号或视口改变使原词离开可视区时才纠正，普通关闭不触碰正文滚动位置。
        const bounds = body.closest('#scroll')?.getBoundingClientRect();
        const rect = source.getBoundingClientRect();
        if (bounds && (rect.bottom <= bounds.top || rect.top >= bounds.bottom)) {
          source.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
        }
      }
      function show(name,previous) {
        if (!alive()) return;
        const params = condition(), fixed = core.term(name);
        if (!fixed) return;
        const entry = params ? core.term(name,params) : fixed;
        const applied = params && entry.example !== fixed.example;
        const course = entry.lessonId && core.lesson(entry.lessonId);
        const part = course?.sections.find(s => s.id === entry.sectionId);
        const prior = part && (entry.lessonId !== id || part.id !== origin);
        const related = [...new Set(entry.related || [])].filter(k =>
          k !== name && !trail.some(v => v.name === k) && core.term(k)).slice(0,4);
        const example = String(entry.example || '');
        const caption = applied ? '当前实验' : '固定例子';
        const html = '<div class="rc-gloss"><p class="rc-meaning">' + esc(entry.definition) + '</p>' +
          (example ? '<div class="rc-example">' + (/^(固定例子|当前实验)/.test(example) ? '' :
            '<strong>' + caption + '</strong>') + esc(example) + '</div>' : '') +
          (entry.warning ? '<p class="rc-boundary">' + esc(entry.warning) + '</p>' : '') +
          (prior ? '<button type="button" class="rc-prior" data-rc-prior><span>查完整知识点 · ' +
            esc(part.title) + '</span>' + M.icon('outward',18) + '</button>' : '') +
          (related.length ? '<div class="rc-relations"><span>相关术语</span>' +
            related.map(k => '<button type="button" data-rc-related="' + esc(k) + '">' + esc(k) +
              '</button>').join('') + '</div>' : '') +
          (trail.length ? '<button type="button" class="tlink" data-rc-parent>返回「' +
            esc(trail.at(-1).name) + '」</button>' : '') +
          '<button type="button" class="btn primary full" data-rc-return>回到原句</button></div>';
        // 系统返回、点遮罩和关闭按钮共用外壳关闭流程。切换词条和跳转前置课时显式交接，
        // 不让上一个面板的关闭回调把新页面拉回原词。
        let handedOff = false;
        const pane = M.modal(name,html,() => {
          if (handedOff) return;
          queueMicrotask(() => {
            if (!alive() || document.querySelector('#overlay:not([hidden])')) return;
            const last = trail.pop();
            if (last) show(last.name,last);
            else resume();
          });
        });
        if (previous) {
          pane.scrollTop = previous.y;
          const focus = [...pane.querySelectorAll('[data-rc-related]')].find(b => b.dataset.rcRelated === previous.focus);
          focus?.focus({preventScroll:true});
        }
        pane.onclick = event => {
          const choice = event.target.closest('.rc-gloss button');
          if (!choice || !alive() || handedOff) return;
          if (choice.hasAttribute('data-rc-prior') && prior) {
            handedOff = true;
            M.close();
            jump(entry.lessonId,part.id,true,source);
          } else if (choice.hasAttribute('data-rc-related')) {
            const next = choice.dataset.rcRelated;
            handedOff = true;
            trail.push({name,y:pane.scrollTop,focus:next});
            show(next);
          } else {
            if (choice.hasAttribute('data-rc-return')) trail.length = 0;
            M.close();
          }
        };
      }
      show(key);
    }
    body.addEventListener('click',event => {
      const word = event.target.closest('button.rc-term[data-term]');
      if (word && !event.defaultPrevented) openTerm(word.dataset.term,word);
    },{signal});
    return openTerm;
  }

  /** 只准备索引和这一篇依赖。跨课时让原文保持可用，直到目标周和模型完整到齐。 */
  const catalogFiles = ['reader-core.js','reader-map.js','reader-terms.js','reader-coach.css'];
  async function prepare(id) {
    const meta = byId(id);
    if (!meta) throw Error('找不到这篇课文，请检查课件更新');
    const files = [...catalogFiles,'reading-notes.js','adaptive-engine.js','river-quiz.js'];
    if (meta.skill) files.push('reader-coach.js','reader-w' + id.split('-')[1].padStart(2,'0') + '.js');
    if (meta.part) files.push('workshops.css');
    if (!meta.part && !meta.skill) files.push('lead-plate.css','lead-plate.js');
    if (courseLab[id]) files.push('river-labs.css','river-labs.js');
    const [a] = await Promise.all([article(id),M.load(...files)]);
    if (meta.skill && !window.RiverChapters?.[id]?.length) throw Error('当前版本缺少这篇课文');
    const sections = RiverReaderCore.sections(id,a.sections);
    if (!sections?.length || sections.some(s => !s.html)) throw Error('这篇课文缺少正文，请检查更新');
    const models = new Set(sections.map(s => s.id === 'travel' ? 'travel' : s.lab).filter(Boolean));
    await Promise.all([...models].map(name => RiverLabs.ready(name)));
    return {a,sections};
  }

  /** 今日目录只使用轻量索引。预览选节不把原有断点改成选中的查阅位置。 */
  async function directory(id) {
    const origin = M.route;
    await M.load(...catalogFiles);
    const lesson = RiverReaderCore.lesson(id);
    if (!lesson) return M.toast('请更新对应的课件');
    const active = () => M.route?.page === origin?.page;
    if (!active()) return;
    const current = R.get('reader/' + id)?.sectionId || lesson.sections[0]?.id;
    return readerDirectory({id,current,sections:lesson.sections,active,mode:0,
      jump:(lessonId,sectionId) => M.read(lessonId,sectionId,true)});
  }

  /** 只允许白名单内的语义字段进入云端对象。展开状态、搜索词、调用者与像素始终留在设备。 */
  function readingPoint(id,sectionId,blockId,ratio = 0) {
    return {courseId:'river',lessonId:id,sectionId,blockId,
      ratio:Math.round(Math.max(0,Math.min(1,ratio))*1000)/1000,
      contentVersion:RiverReaderCore.lesson(id)?.contentVersion || 1,mode:'main',version:1};
  }
  const visibleBlock = node => !node.closest('details:not([open]) > :not(summary),[hidden]');
  function localRecent(id,section,point,session) {
    const older = R.local('recent-read');
    const rest = Array.isArray(older) ? older.filter(item => item.id !== id).slice(0,35) : [];
    // 查阅断点和会话仅在本机配套使用。“最近阅读”重进时才能取回那次试算与折叠区。
    const local=session?{point,session}:{};
    R.local('recent-read',[{id,section,at:Date.now(),...local},...rest]);
  }

  /** 单课连续排版。每节内的可变图紧跟解释，课末短测、旧材料和原实验不参与自然滚动判分。
   * 返回完整 DOM 和各节索引，后续翻节只改变滚动位置，不重建课文。 */
  function compose(meta,a,sections,lesson) {
    const id = a.id, page = document.createElement('div');
    page.className = 'reader rc-book';
    page.dataset.article = id;
    page.innerHTML = '<article class="text" data-article-id="' + id + '"></article>' +
      '<div class="rc-end">' + tail(a,meta) +
      row('chat','记下本节疑问','保留小节位置，稍后回看','ask') +
      row('book','相关知识','查阅时保留当前阅读位置','related') + '</div>';
    const body = page.querySelector('article');
    const paths = sections.map((s,i) => {
      const part = document.createElement('section');
      part.className = 'sec';
      part.dataset.section = s.id;
      const number = lesson.week ? lesson.week + '.' + lesson.day + '.' + (i+1) : '读本 ' + String(i+1).padStart(2,'0');
      const label = id === filter ? ['从这里开始','理解原理','动手观察','推导','对比实验','Python','MCU 实现','换条件复验'][i] :
        !i ? '从这里开始' : s.lab || s.id === 'travel' ? '动手观察' : i === sections.length - 1 ? '换条件复验' : '';
      part.innerHTML = (!i ? '<div class="rc-kicker"><i></i>' + esc(topic(meta).replace('　/　',' · ')) + '　/　' +
        sections.length + ' 节</div><h1>' + esc(lesson.title || a.title) + '</h1>' : '') +
        '<div class="numhead">' + esc(number) + (label ? '　·　' + label : '') + '</div>' +
        '<h2 tabindex="-1">' + esc(titleFor(s)) + '</h2><div class="rc-body"></div>';
      const copy = part.querySelector('.rc-body');
      // 最后一节保留跨课导航，同时给愿意先回忆的人一个不用翻到底的入口。
      if (i === sections.length - 1 && i > 0) {
        const test = document.createElement('button');
        test.type='button';
        test.dataset.reader='checkHere';
        test.textContent='课末自测';
        part.querySelector('.numhead').append(test);
      }
      // 原文是受控的随包课件。先标稳定块，再包装表格与代码栏，用户输入不会进入这里。
      copy.innerHTML = s.html;
      RiverReaderCore.decorate(copy,s);
      for (const old of copy.querySelectorAll('details[data-legacy-section]')) {
        [...old.children].filter(el => el.tagName !== 'SUMMARY').forEach((el,n) => { el.dataset.block = n; });
      }
      const model = s.id === 'travel' ? 'travel' : s.lab;
      if (model) {
        const lab = document.createElement('div');
        lab.className = 'rc-live';
        lab.dataset.blockId = 'lab';
        lab.innerHTML = '<div class="rc-mount"></div>' + link({
          angle:'打开轴角与排队实验',diff:'打开 np.diff 函数试算',
          travel:'打开直线运动的帧龄预算',filter:'在实验室里继续试算'
        }[model],'lab:' + model,'arrow');
        const paragraph = copy.querySelector(':scope > p');
        if (paragraph) paragraph.after(lab);
        else copy.prepend(lab);
      }
      if (!i && !meta.part && !meta.skill) {
        const plate = document.createElement('div');
        plate.dataset.blockId = 'plate';
        if (RiverLeadPlate(plate,meta)) copy.prepend(plate);
      }
      prepareSnippets(copy);
      window.RiverCoach?.mount(copy,id,s.id);
      body.append(part);
      const blocks = [...copy.children].filter(el => el.dataset.blockId);
      return {s,part,heading:part.querySelector('h2'),copy,model,blocks};
    });
    return {page,paths,body};
  }

  /** 主线和查阅复用一份渲染器。主线写稳定断点与 v2 兼容位置；查阅只记录本机栈。
   * @param {HTMLElement} host 手机壳滚动区内的挂载点。
   * @param {object} meta 轻量目录中的原课条目。
   * @param {object} options 来源、跳转与头尾操作栏。返回清理函数，离开前落下未提交的主动滚动。 */
  async function mount(host,meta,options) {
    const {id} = meta, {head,scroll,dock,fromQuiz,point} = options;
    const temporary = !!(options.browse || options.preview || fromQuiz);
    const key = 'read/' + id, detailKey = 'reader/' + id;
    const {a,sections} = await prepare(id);
    if (!options.active()) return;
    const core = window.RiverReaderCore;
    const lesson = core.lesson(id) || meta;
    const route = core.lessons().filter(item => !!item.week === !!lesson.week);
    const offset = route.findIndex(item => item.id === id);
    const before = route[offset-1], after = route[offset+1];
    const {page,paths,body} = compose(meta,a,sections,lesson);
    const controller = new AbortController(), {signal} = controller;
    const active = () => !signal.aborted && options.active();
    const labOptions = {temporary,session:options.session || point?.session || ''};
    const disposers = [];
    const pathById = name => paths.find(path => path.s.id === name);
    let index = -1, anchor, stamp = 0, frame = 0, pending = false, locked = 0, chosen;
    let width = 0, height = 0, typography = '', didOpen = false, lastLocalPoint = '';
    let modalOrigin, highlighted, expireHighlight, riding = false;
    const at = () => paths[Math.max(0,index)];
    const bar = head;
    const titlePoint = section => readingPoint(id,section,'title');
    // 旧版第一周只有补充资料带折叠。保留旧数组的原顺序，课内新推导另按小节和段落名存储，
    // 避免新增一个反例让已有读者上次展开的资料错位，或旧客户端把反例当成旧资料。
    const extraFold = el => /^course-1-/.test(id) && el.dataset.blockId && !el.closest('.rc-source,.rc-live');
    const rememberFolds = () => [...body.querySelectorAll('details')].filter(el => !el.closest('.rc-live') && !extraFold(el));
    const foldId = el => el.closest('[data-section]').dataset.section + '/' + el.dataset.blockId;
    const foldKey = 'book-fold/' + (temporary ? labOptions.session + '/' : '') + id;
    function restoreFolds() {
      const extra = R.local(foldKey + '/named');
      if(extra) for(const el of body.querySelectorAll('details')) {
        if(extraFold(el) && typeof extra[foldId(el)] === 'boolean') el.open = extra[foldId(el)];
      }
      const values = R.local(foldKey);
      if (Array.isArray(values)) rememberFolds().forEach((fold,i) => {
        if (typeof values[i] === 'boolean') fold.open = values[i];
      });
    }
    function currentBlock(path,value) {
      return path.blocks.find(node => node.dataset.blockId === value.blockId);
    }
    // 本机栈带回当前读句的焦点及原查阅面板。只在操作结束、切节或打开引用前写入。
    function keepLocal() {
      if (!anchor) return;
      options.anchor?.(anchor.sectionId,{...anchor,session:labOptions.session,...modalOrigin});
      const signature = temporary ? [anchor.sectionId,anchor.blockId,anchor.ratio].join('/') : anchor.sectionId;
      if (lastLocalPoint !== signature) {
        lastLocalPoint = signature;
        localRecent(id,anchor.sectionId,anchor,temporary && labOptions.session);
      }
    }
    function legacyPoint(value) {
      const path = pathById(value.sectionId);
      const el = currentBlock(path,value);
      const old = el?.dataset.legacySection;
      const section = old || value.sectionId;
      let block = 0, ratio = value.ratio;
      if (old && el.open) {
        const rect = el.getBoundingClientRect(), y = rect.top + value.ratio*rect.height;
        for (const child of el.querySelectorAll('[data-block]')) {
          const box = child.getBoundingClientRect();
          if (!box.height || box.top > y || !visibleBlock(child)) continue;
          block = Number(child.dataset.block);
          ratio = Math.round(Math.min(1,(y-box.top)/box.height)*1000)/1000;
        }
      }
      return {section,block,ratio,version:2,...(el?.open ? {expanded:true} : {})};
    }
    function flush() {
      clearTimeout(stamp);
      if (!pending || !anchor) return;
      pending = false;
      keepLocal();
      if (temporary) return;
      const oldPoint = legacyPoint(anchor);
      if (!didOpen) { legacy.open(a); didOpen = true; }
      legacy.save(a,oldPoint.section);
      // 恢复时从不调用本函数提交新值；用户重看原段时也不重复发送未变的语义块。
      if (JSON.stringify(R.get(detailKey)) !== JSON.stringify(anchor)) R.set(detailKey,anchor);
      if (JSON.stringify(R.get(key)) !== JSON.stringify(oldPoint)) R.set(key,oldPoint);
      if (R.current()?.key !== key) R.focus(key);
    }
    function commit(value,now = false) {
      anchor = value;
      pending = true;
      clearTimeout(stamp);
      if (now) flush();
      else stamp = setTimeout(flush,240);
    }

    function paintStar() {
      const el = head.querySelector('[data-reader="star"]');
      if (!el) return;
      const saved = R.local('star-sections')?.[id];
      // 跨端只同步整课。远端的整课星标不能让本机每节都显示为已收藏。
      const marked = new Set(Array.isArray(saved) ? saved : []);
      const hit = marked.has(at().s.id);
      // 在换节或收藏变化时才刷新各段标记。滚动时只改变原进度层的 transform。
      paths.forEach((path,i) => {
        ticks[i].classList.toggle('rc-saved',marked.has(path.s.id));
      });
      el.classList.toggle('active',hit);
      el.setAttribute('aria-pressed',String(hit));
      el.setAttribute('aria-label',hit ? '取消本节收藏' : '收藏本节');
      el.title = '按同步设置收藏课程，小节位置仅保存在这台设备';
    }
    function toggleStar() {
      const map = R.local('star-sections') || {}, name = at().s.id, k = 'star/' + id;
      const list = Array.isArray(map[id]) ? map[id] : [];
      const selected = list.includes(name);
      map[id] = selected ? list.filter(x => x !== name) : [...new Set([...list,name])];
      R.local('star-sections',map);
      // 延续首次收藏时关联整课的行为。撤回一个本机位置不发出整课删除事件。
      const linked = !selected && !list.length && !R.get(k);
      if (linked) R.set(k,true);
      paintStar();
      // 仅主动按下时给反馈。恢复断点、滑到已收藏节或同步到整课星标都不播放。
      const icon = head.querySelector('[data-reader="star"] .ico');
      pulse?.cancel();
      if (icon?.animate && !document.documentElement.classList.contains('still') &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        pulse = icon.animate([
          {transform:'scale(.86)'},
          {transform:selected ? 'scale(1.04)' : 'translateY(-2px) scale(1.16)',offset:.52},
          {transform:'none'}
        ],{duration:selected ? 180 : 280,easing:'ease-out'});
      }
      M.toast(selected ? '已移除本机小节书签' : linked ? '已收藏课程，小节位置仅保存在本机' : '本节已收藏在本机');
    }
    function displaySection(next) {
      if (index === next) return;
      paths[index]?.part.removeAttribute('aria-current');
      ticks[index]?.classList.remove('rc-here');
      index = next;
      ticks[index].classList.add('rc-here');
      const path = at(), first = next === 0, last = next === paths.length-1;
      path.part.setAttribute('aria-current','step');
      const location = lesson.week ? '第 ' + lesson.week + ' 周 · 第 ' + lesson.day + ' 课' : meta.topic;
      bar.querySelector('.crumb small').textContent = location + '　' + (index+1) + '/' + paths.length;
      bar.querySelector('.crumb b').textContent = titleFor(path.s);
      bar.querySelector('.crumb').setAttribute('aria-label',location+'，第 '+(next+1)+' 节，共 '+paths.length+' 节，'+titleFor(path.s)+'，打开目录');
      const prev = dock.querySelector('[data-reader="prev"]'), forward = dock.querySelector('[data-reader="next"]');
      prev.disabled = first && !before;
      prev.textContent = first && before ? '‹　上一课' : '‹　上一节';
      forward.textContent = last ? after ? '下一课　›' : '读完了' : '下一节　›';
      for (const [btn,item,label] of [[prev,first && before,'上一课'],[forward,last && after,'下一课']]) {
        const neighbor = btn === prev ? paths[index-1] : paths[index+1];
        const name = item ? label + ' · ' + item.title : neighbor ?
          (btn === prev ? '上一节' : '下一节')+' · '+titleFor(neighbor.s) : btn.textContent;
        if (item) {
          const subtitle = document.createElement('small');
          subtitle.textContent = item.title;
          btn.append(subtitle);
        }
        btn.setAttribute('aria-label',name);
        btn.title = name;
      }
      paintStar();
    }
    // 进度条始终占满可用宽度，仅沿横轴缩放。原来每帧改宽度，再读段落高度，会触发同步布局。
    // 读完本帧的几何量再更新标题、按钮和进度条。避免缓存文章高度，字号、折叠和图表仍可随时改变。
    function progress(area,top,end) {
      const fraction = Math.max(0,Math.min(1,(top - area.top)/Math.max(1,area.height)));
      progressFill.style.transform = 'scaleX(' + (end ? 1 : (index+fraction)/paths.length) + ')';
    }
    function measure() {
      const top = scroll.getBoundingClientRect().top, line = top + 20;
      const end = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 2;
      let n = 0;
      for (let i = 1; i < paths.length; ++i) {
        if (paths[i].part.getBoundingClientRect().top > line) break;
        n = i;
      }
      if (scroll.scrollTop && end) n = paths.length-1;
      const path = paths[n], area = path.part.getBoundingClientRect();
      let block = 'title', ratio = 0;
      for (const el of path.blocks) {
        if (!visibleBlock(el)) continue;
        const rect = el.getBoundingClientRect();
        if (!rect.height) continue;
        if (rect.top > line + 1) break;
        block = el.dataset.blockId;
        ratio = (line-rect.top)/rect.height;
      }
      displaySection(n);
      progress(area,top,end);
      return readingPoint(id,path.s.id,block,ratio);
    }
    function measuredScroll() {
      frame = 0;
      if (!active() || Math.abs(scroll.scrollTop-locked) < .5) return;
      locked = scroll.scrollTop;
      riding = true;
      commit(measure());
    }
    function capture() {
      // Android 暂停时 scroll 甚至可能尚未派发。同步取最后的位置，再将语义点交给外壳保存。
      if (frame) cancelAnimationFrame(frame);
      measuredScroll();
      flush();
    }
    // 精确定位基于滚动区实际上沿，避免顶部状态栏、系统安全区或字号导致的偏移。
    function locate(value,blink = false,old) {
      const path = pathById(value.sectionId);
      if (!path) return;
      const block = currentBlock(path,value);
      if (block?.tagName === 'DETAILS' && (old?.expanded || !riding && (block.dataset.legacySection || value.ratio))) block.open = true;
      let node = block || path.part, ratio = value.ratio;
      if (old && block?.dataset.legacySection && Number.isInteger(old.block)) {
        node = block.querySelector('[data-block="' + old.block + '"]') || node;
        ratio = old.ratio || 0;
      }
      displaySection(paths.indexOf(path));
      const rect = node.getBoundingClientRect();
      if (node !== block && block && old) {
        // 旧版按原文段落编号保存。首次命中后转成合并材料块的相对高度，防止尺寸回调退回摘要。
        const whole = block.getBoundingClientRect();
        if (whole.height) value = readingPoint(id,path.s.id,value.blockId,(rect.top+ratio*rect.height-whole.top)/whole.height);
      }
      const line = scroll.getBoundingClientRect().top;
      const delta = rect.top - line + (block ? Math.min(ratio*rect.height,Math.max(0,rect.height-32)) - 20 : 0);
      if (Math.abs(delta) >= .5) scroll.scrollTop += delta;
      locked = scroll.scrollTop;
      anchor = value;
      riding = false;
      progress(path.part.getBoundingClientRect(),line,scroll.scrollHeight-locked-scroll.clientHeight < 2);
      if (blink) {
        highlighted?.classList.remove('rc-highlight');
        clearTimeout(expireHighlight);
        highlighted = path.heading;
        highlighted.classList.add('rc-highlight');
        highlighted.focus({preventScroll:true});
        expireHighlight = setTimeout(() => highlighted.classList.remove('rc-highlight'),760);
      }
    }
    function layout() {
      if (!active() || !anchor) return;
      const style = getComputedStyle(body);
      const font = style.fontSize + '/' + style.lineHeight;
      const changed = scroll.clientWidth !== width || scroll.clientHeight !== height || font !== typography;
      width = scroll.clientWidth; height = scroll.clientHeight; typography = font;
      // 尺寸改变后用语义块重算。用户已经滚动、编辑时，不允许迟到的图表再次抢走当前位置。
      if ((!riding || changed) && !frame && !body.contains(document.activeElement?.closest('input,textarea,select'))) {
        locate(anchor);
      }
    }
    function resolve(section,block,ratio) {
      const first = core.resolve(id,section,block);
      const path = pathById(first.sectionId) || paths[0];
      const valid = core.resolve(id,path.s.id,first.blockId,path.copy);
      const notice = first.notice || valid.notice;
      return {notice,value:readingPoint(id,path.s.id,valid.blockId || 'title',notice ? 0 : ratio || 0)};
    }
    function jump(target,section,consult = false,source) {
      if (!active()) return;
      capture();
      if (consult) {
        modalOrigin = source?.dataset?.term ? {term:source.dataset.term,origin:source.closest('[data-section]')?.dataset.section} :
          Number.isInteger(source?.directory) ? {directory:source.directory} : undefined;
        keepLocal();
        return M.read(target,section,true);
      }
      if (target !== id) {
        keepLocal();
        return M.replaceRead(target,section,!temporary,{session:labOptions.session});
      }
      M.cancelRead?.();
      const hit = resolve(section,'title');
      if (hit.notice) M.toast(hit.notice);
      locate(hit.value,true);
      if (!hit.notice) commit(hit.value,true);
    }
    function adopt() {
      capture();
      return M.replaceRead(id,anchor.sectionId,true,{...anchor,session:labOptions.session,promote:true});
    }
    function toc(mode = 0) {
      return readerDirectory({id,current:at().s.id,sections,jump,active,openTerm,lookup:temporary,adopt,mode,
        openFunction(fn,sourceMode) {
          capture();
          modalOrigin = {directory:sourceMode};
          keepLocal();
          M.lab('python',fn,{temporary:true,session:labOptions.session});
        },
        tools:row('pen','随堂测','可以先继续阅读','quiz') +
          (meta.skill ? row('cal','完整日课','六步学习与双轨验证','day') : '') +
          row('today','设为今日','保留其他课程的断点','choose') +
          row('chat','随文提问','查看课内解释或引用原文','ask') +
          row('file','我的笔记','记录推导或反例','note') + finishLinks(id),action:perform});
    }
    // 同屏可能有两个小节。即使从后往前拖选，也以原文顺序中选区的起点作为提问来源。
    function selection() {
      const sel = window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !body.contains(sel.anchorNode) || !body.contains(sel.focusNode)) return;
      const text = sel.toString().trim().slice(0,500);
      if (!text) return;
      const start = sel.getRangeAt(0).startContainer;
      return {text,sectionId:paths.find(path => path.part.contains(start))?.s.id};
    }
    function askHere() {
      const quote = chosen || selection();
      chosen = null;
      const path = pathById(quote?.sectionId) || at(), lab = path.model;
      const block = path === at() ? currentBlock(path,anchor) : null;
      const graph = path.copy.querySelector('[data-readout]');
      const summary = lab ? RiverLabs.summary(lab,RiverLabs.state(lab,labOptions)) :
        graph?.dataset.readout || path.copy.querySelector('.rp-caption')?.textContent;
      const hints = [graph?.querySelector('.rw-why')?.textContent,
        path.copy.querySelector('blockquote')?.innerText || path.copy.querySelector('p')?.innerText].filter(Boolean);
      if (path.copy.querySelector('.river-plate')) {
        for (const [question,answer] of window.RiverPlateHints?.(path.copy,a) || []) hints.push({question,answer});
      }
      ask(id,{sectionId:path.s.id,section:titleFor(path.s),selection:quote?.text,summary,hints,
        excerpt:(block || path.copy).innerText.slice(0,320)});
    }
    function finish() {
      if (!R.get('done/' + id)) {
        legacy.finish(a);
        R.set('done/' + id,true);
      }
      M.toast('已标记读过，练习和日课进度保持不变');
      return M.back() || M.open('today');
    }
    // 专注只改变本次阅读可见的工具栏。不切换路由、改写主线、重新装载实验或标读。
    // 只变更滚动视口的高度，沿用原位置，避免把第一屏标题段强行重算成整节开头。
    function focusMode(on) {
      capture();
      const oldY = scroll.scrollTop;
      head.classList.toggle('rc-quiet',on);
      dock.classList.toggle('rc-quiet',on);
      const key = dock.querySelector('[data-reader="focus"]');
      key.setAttribute('aria-pressed',String(on));
      key.textContent = on ? '退出专注' : '专注';
      scroll.scrollTop = oldY;
      height = scroll.clientHeight;
      locked = scroll.scrollTop;
      riding = true;
      measure();
    }
    function perform(target) {
      if (!active()) return;
      capture();
      const [action,arg] = target.dataset.reader.split(':');
      switch (action) {
        case 'focus': return focusMode(!head.classList.contains('rc-quiet'));
        case 'checkHere': {
          const card=page.querySelector('.endquiz');
          card.scrollIntoView({block:'start',behavior:'instant'});
          card.querySelector('[data-reader="quiz"]')?.focus({preventScroll:true});
          return;
        }
        case 'toc': return toc();
        case 'related': return toc(2);
        case 'ask': return askHere();
        case 'star': return toggleStar();
        case 'adopt': return adopt();
        case 'back': return M.back();
        case 'prev': return index ? jump(id,sections[index-1].id) : before && jump(before.id,before.sections.at(-1).id);
        case 'next':
          if (index+1 < sections.length) return jump(id,sections[index+1].id);
          if (after) return jump(after.id,after.sections[0].id);
          return ending();
        case 'nextBook': return jump(a.next,core.lesson(a.next)?.sections[0]?.id);
        case 'quiz': return fromQuiz ? M.back() : M.quiz(id);
        case 'lab': return M.lab(arg);
        case 'day': return M.day(id);
        case 'prefs': return M.prefs();
        case 'choose': return M.choose(id);
        case 'copy': return M.copy(target.closest('.pr-snippet').querySelector('pre').textContent);
        case 'note': return M.load('pocket-mine.js').then(() => {
          if (active()) window.RiverMine.note(id);
        }).catch(() => M.toast('暂时无法打开笔记，请重试'));
        case 'finish': return finish();
        case 'review':
          if (!R.get('review/' + id)) R.set('review/' + id,true);
          M.toast('已安排下次复练');
          for (const el of page.querySelectorAll('[data-reader="review"]')) el.textContent = '已安排复练';
          return;
      }
    }
    function ending() {
      const pane = M.modal(lesson.week ? '已到第十二周末尾' : '已到最后一篇',
        '<p>可以保留当前位置，或只标记本课已读。日课和实践仍需独立验证。</p>' +
        button('仅标已读','finish','primary full') + button('返回来源','back','outline full'));
      pane.onclick = e => {
        const target = e.target.closest('[data-reader]');
        if (!target) return;
        M.close();
        perform(target);
      };
    }

    // 返回目标取真实栈顶。临时借读期间可能再次查阅其他课件，不能一直显示最早的来源。
    const backLabel = ({
      library:'返回探索', week:'返回周计划', more:'返回我的', today:'返回今日',
      lab:'返回实验', labs:'返回实验室', day:'返回日课', quiz:'回到刚才的题',
      question:'返回我的疑问', star:'返回我的收藏', recent:'返回最近阅读',
      review:'返回待复练', records:'返回掌握详情'
    })[options.from?.page] || (fromQuiz ? '回到刚才的题' : '返回原文');
    // 外壳掌管返回栈，课内只装一套顶栏和底栏。换节仅更新文本，键盘焦点不会随重绘丢失。
    head.classList.add('rc-head');
    head.innerHTML = M.ib('back','back','返回上一位置') +
      '<button class="crumb" data-reader="toc" aria-label="当前位置与目录"><small></small><b></b></button>' +
      tool('chat','ask','随文提问') + tool('bookmark','star','收藏本节') +
      '<button class="iconbtn" data-reader="prefs" aria-label="阅读设置">Aa</button>' +
      '<div class="rc-progress" aria-hidden="true"><span data-progress></span>' +
      '<div class="rc-ticks">' + '<i></i>'.repeat(paths.length) + '</div></div>';
    const progressFill = head.querySelector('[data-progress]');
    const ticks = head.querySelectorAll('.rc-ticks i');
    let pulse;
    dock.classList.add('rc-foot');
    dock.innerHTML = (temporary ? '<div class="rc-return">' +
      link(backLabel,'back','return') + link('从这里继续','adopt','arrow') + '</div>' : '') +
      '<nav class="rnav" aria-label="章节导航"><button data-reader="prev"></button>' +
      '<button data-reader="toc" class="central">' + M.icon('menu',17) + '目录</button>' +
      '<button data-reader="focus" aria-pressed="false">专注</button>' +
      '<button data-reader="next"></button></nav>';
    host.replaceChildren(page);
    page.querySelector('.pr-prompt').textContent = RiverQuiz.preview(id,a) || a.quiz?.prompt || '先预测结果，再核对判断依据。';
    let updateResidual;
    function showAngle(value) {
      updateResidual?.(value);
      window.RiverAngle?.updateNotes?.(page,value);
    }
    for (const path of paths) {
      const {copy,s,model} = path;
      const box = copy.querySelector('.rw-content');
      if (box && (s.workshop || s.id === 'workshop')) {
        if (temporary || point?.promote) box.dataset.rwSession = labOptions.session || 'reader';
        const update = RiverWorkshop.build(box,id,{signal,change() {
          if (!active()) return;
          // 调档后即使尚未发生滚动，也要保存对照实验和控制区位置，不能仅保存节标题。
          const fold = box.closest('[data-legacy-section="workshop"]') || box;
          const rect = fold.getBoundingClientRect(), panel = box.querySelector('.rw-panel');
          const ratio = rect.height ? (panel.getBoundingClientRect().top-rect.top)/rect.height : 0;
          riding = true;
          displaySection(paths.indexOf(path));
          commit(readingPoint(id,s.id,fold.dataset.blockId || 'title',ratio),true);
        }});
        if (id === angle) updateResidual = update;
        if (point?.promote) RiverWorkshop.adopt?.(box,id);
        prepareSnippets(box);
      }
      if (copy.querySelector('.river-plate')) bindPlot(copy,meta,signal);
      if (model) {
        if (point?.promote) RiverLabs.adopt(model,{session:labOptions.session,focus:false});
        const destroy = RiverLabs.mount(copy.querySelector('.rc-mount'),model,{
          ...labOptions,inline:true,focus:false,open:M.lab,refresh:model==='angle'?showAngle:undefined,change:value => {
            if (!active()) return;
            if (model==='angle') showAngle(value);
            riding = true;
            const lab = currentBlock(path,{blockId:'lab'}), rect = lab.getBoundingClientRect();
            commit(readingPoint(id,s.id,'lab',(scroll.getBoundingClientRect().top+20-rect.top)/rect.height),true);
          }
        });
        if (typeof destroy === 'function') disposers.push(destroy);
      }
      watchAnswers(copy,scroll,id,box ? 'workshop' : s.id,signal);
    }
    optionalLab(page,a,signal);
    if (id === angle) showAngle(RiverLabs.state('angle',labOptions));
    restoreFolds();
    const openTerm = readerTerms({id,body,sections,jump,active,signal,labOptions});
    const fromOld = R.get(key) || legacy.record(id);
    const saved = point?.sectionId ? point : !temporary && !options.section ? R.get(detailKey) : null;
    const wanted = point?.lab ? paths.find(path => path.model === point.lab)?.s.id :
      options.section || saved?.sectionId || (!temporary && fromOld.section) || sections[0].id;
    const exact = saved?.sectionId === wanted;
    const old = !temporary && !exact && wanted === fromOld.section ? fromOld : undefined;
    const destination = resolve(wanted,point?.lab ? 'lab' : exact ? saved.blockId : null,exact ? saved.ratio : 0);
    const stale = exact && saved.contentVersion !== destination.value.contentVersion;
    if (destination.notice || stale) M.toast(destination.notice || '课程已更新，已定位到可用段落并保留原断点');
    locate(destination.value,false,old);
    const observer = new ResizeObserver(layout);
    observer.observe(body);
    observer.observe(scroll);
    if (options.intent && !temporary && !destination.notice && !stale &&
        (point?.promote || !exact || R.current()?.key !== key)) commit(anchor,true);
    else keepLocal();
    scroll.addEventListener('scroll',() => {
      if (!frame && Math.abs(scroll.scrollTop-locked) > .5) frame = requestAnimationFrame(measuredScroll);
    },{passive:true,signal});
    head.addEventListener('pointerdown',e => { chosen = e.target.closest('[data-reader="ask"]') ? selection() : null; },{signal});
    head.addEventListener('pointercancel',() => { chosen = null; },{signal});
    function clicked(event) {
      if (event.target.closest('summary,.rcheck')) riding = true;
      const button = event.target.closest('[data-reader]');
      if (button) perform(button);
    }
    for (const parent of [head,dock,page]) parent.addEventListener('click',clicked,{signal});
    body.addEventListener('toggle',event => {
      if (event.target.closest('details') && !event.target.closest('.rc-live')) {
        if(extraFold(event.target)) {
          const pairs=[...body.querySelectorAll('details')].filter(extraFold).map(el=>[foldId(el),el.open]);
          R.local(foldKey + '/named', Object.fromEntries(pairs));
        } else R.local(foldKey,rememberFolds().map(el => el.open));
      }
    },{capture:true,signal});
    const unsubscribe = R.subscribe(({keys}) => {
      if (keys.includes('star/' + id) && active()) paintStar();
    });
    document.addEventListener('visibilitychange',() => { if (document.hidden) capture(); },{signal});
    document.addEventListener('river-native-pause',capture,{capture:true,signal});
    window.addEventListener('pagehide',capture,{signal});
    if (point?.term || Number.isInteger(point?.directory)) {
      const restorePanel = () => {
        if (!active()) return;
        if (point.term) {
          const term = [...(pathById(point.origin)?.copy || body).querySelectorAll('[data-term]')].find(el => el.dataset.term === point.term);
          if (term) openTerm(point.term,term);
        } else toc(point.directory);
      };
      requestAnimationFrame(restorePanel);
    }
    const disposeReader = () => {
      clearTimeout(expireHighlight);
      pulse?.cancel();
      cancelAnimationFrame(frame);
      observer.disconnect();
      controller.abort();
      unsubscribe();
      for (const dispose of disposers) dispose();
      flush();
    };
    // 先退出专注，再由外壳返回来处，避免按一次系统返回就丢失阅读现场。
    disposeReader.back = () => {
      if (!head.classList.contains('rc-quiet')) return false;
      focusMode(false);
      return true;
    };
    return disposeReader;
  }

  /**
   * 从「今日」或短读打开提问面板，返回面板正文节点。只接收调用方挑选的公开教学条件
   * 和正文选区，不遍历整页。只有读者点保存，才会产生一条疑问及对应的私人正文。
   * @param {string} id 读本的完整编号。
   * @param {object} context 小节稳定标识 sectionId、显示标题 section、公开摘要和可选的选区。
   */
  function ask(id, context = {}) {
    const lesson = window.RiverPocket.find(a => a.id === id);
    if (!lesson) return M.toast('请先更新这篇读本。');
    const composeKey = 'qcompose/' + id, saved = R.local(composeKey);
    const trim = value => typeof value === 'string' ? value.trim() : '';
    const quote = trim(context.selection).slice(0, 500);
    let ref = quote ? {text: quote, section: trim(context.section)} : saved?.ref;
    // 草稿可能从别的小节重新打开。没有新选区时保留首次提问的位置，不用中文标题代替路由 ID。
    const prior = !quote && (saved?.sectionId || saved?.ref?.section) ? saved : null;
    const section = trim(prior?.section) || trim(ref?.section) || trim(context.section) || '今日选读';
    // 旧草稿只有节名。重名或课件未载入时保留原名，不误绑到此刻正读的小节。
    const legacyMatches = prior && !prior.sectionId
      ? window.RiverReaderCore?.lesson(id)?.sections.filter(s => s.id === section || titleFor(s) === section) : null;
    const sectionId = prior ? trim(prior.sectionId) || (legacyMatches?.length === 1 ? legacyMatches[0].id : '')
      : trim(context.sectionId);
    const currentSource = !prior || !!sectionId && sectionId === context.sectionId;
    const subject = [lesson.title, section].filter(Boolean).join(' · ');
    const topic = trim(lesson.concept) || trim(lesson.summary);
    const lab = {'course-1-1':'angle', 'course-1-2':'diff', 'course-4-2':'filter'}[id];
    let summary = currentSource ? trim(context.summary) : '';
    if (currentSource && !summary && lab) summary = trim(window.RiverLabs?.summary(lab));
    // 首课的轻量入口可能还没有挂载实验室。此时也按本次排队值计算，避免引用固定算例。
    if (currentSource && !summary && lab === 'angle') {
      const queue = R.get('lab/angle')?.queue ?? 18, age = 120 + queue;
      const error = age * 7200;
      summary = '1200 转/分时每微秒转过 0.0072°。通信 120 μs，排队 ' + queue +
        ' μs，帧龄为 ' + age + ' μs，角度滞后 ' + (error / 1e6).toFixed(4) +
        '°，' + (error > 1e6 ? '超过' : '未超过') + ' 1° 上限。';
    }
    const hints = (currentSource && Array.isArray(context.hints) ? context.hints : []).map(h =>
      typeof h === 'string' ? trim(h) : [trim(h?.question), trim(h?.answer)].filter(Boolean).join('\n'));
    const help = [...new Set([summary, ...hints, topic].filter(Boolean))];
    const root = M.modal('随文提问', [
      '<div class="pr-question"><p class="dim" data-subject></p>',
      '<details class="localhelp" data-help><summary>查看课内解答 ' + M.icon('down', 15) + '</summary></details>',
      '<aside data-ref hidden><blockquote></blockquote><div class="spread"><small class="dim">引用原句仅保存在本机</small>',
      '<button type="button" class="tlink" data-drop>移除引用</button></div></aside>',
      '<label for="question">你的疑问</label>',
      '<textarea id="question" class="textarea" rows="4" maxlength="4000" autocomplete="off" spellcheck="false" placeholder="例如，这个结论在哪些条件下失效？"></textarea>',
      '<button type="button" class="btn primary full" data-save>保存到我的疑问</button>',
      '<h3>继续追问</h3><p class="dim">只在本机整理问题。请预览后自行复制、粘贴并发送。</p>',
      '<button type="button" class="btn outline full" data-prepare>预览提问内容</button>',
      '<section data-inspect hidden><label for="asktxt">核对后复制，可直接修改</label>',
      '<textarea id="asktxt" class="textarea" rows="7" autocomplete="off" spellcheck="false"></textarea>',
      '<p role="status" data-notice></p><a class="tlink" rel="noopener noreferrer" data-open hidden>仅打开 ChatGPT ↗</a>',
      '<button type="button" class="btn primary full" data-copy>复制问题</button>',
      '<a class="btn outline full" rel="noopener noreferrer" data-chat>复制并打开 ChatGPT ↗</a></section>',
      '<details class="localhelp" data-settings><summary>对话与回答方式 ' + M.icon('down', 15) + '</summary>',
      '<label for="pr-response">回答方式</label><select class="inputbox" id="pr-response">',
      '<option>讲清原理</option><option>检查推理</option><option>设计实验</option></select>',
      '<label class="pr-include"><input type="checkbox" checked> 带上课题、原句和当前条件</label>',
      '<label for="pr-chat-url">指定已有对话（选填）</label>',
      '<input type="url" id="pr-chat-url" class="inputbox" autocomplete="off" spellcheck="false" placeholder="https://chatgpt.com/c/…">',
      '<div class="spread"><button type="button" class="tlink" data-bind>保存在本机</button>',
      '<button type="button" class="tlink" data-unbind>移除地址</button></div><p role="status" data-config></p></details></div>'
    ].join(''));
    const find = selector => root.querySelector(selector);
    const input = find('#question'), out = find('#asktxt'), preview = find('[data-inspect]');
    const notice = find('[data-notice]'), mode = find('#pr-response'), include = find('[type=checkbox]');
    const prepare = find('[data-prepare]'), openOnly = find('[data-open]');
    find('[data-subject]').textContent = subject;
    find('[data-help]').hidden = !help.length;
    for (const line of help) {
      const p = document.createElement('p');
      p.textContent = line;
      find('[data-help]').append(p);
    }
    input.value = typeof saved?.text === 'string' ? saved.text.slice(0, 4000) : '';
    if (trim(ref?.text)) {
      find('[data-ref]').hidden = false;
      find('blockquote').textContent = ref.text;
      input.placeholder = '想问这句原文里的哪一步？';
    }
    // 问题草稿独立于答题草稿。选区、预览副本、已有对话网址都不能进入同步对象。
    function draft() {
      R.local(composeKey, input.value || ref ? {text: input.value, ref, sectionId, section} : null);
    }
    function invalidate() {
      preview.hidden = true;
      openOnly.hidden = true;
      prepare.hidden = false;
      out.value = '';
      notice.textContent = '';
    }
    input.oninput = () => { draft(); invalidate(); };
    mode.onchange = include.onchange = invalidate;
    find('[data-drop]').onclick = () => {
      ref = null;
      find('[data-ref]').hidden = true;
      input.placeholder = '写下你的疑问…';
      draft();
      invalidate();
    };
    let key = '';
    find('[data-save]').onclick = event => {
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return M.toast('请先写下你的疑问');
      }
      const button = event.currentTarget;
      if (button.disabled) return;
      button.disabled = true;
      try {
        // 重试复用同一编号，避免局部写入遇到存储异常后重复登记。状态只含课号和解决标志。
        if (!key) key = Array.from(crypto.getRandomValues(new Uint8Array(16)),
          byte => byte.toString(16).padStart(2, '0')).join('');
        // 定位与选区只进本机 qref，未引用也能回到本节。重试时清掉已主动移除的引用。
        R.local('qref/' + key, sectionId || ref?.text ? {
          section, ...(sectionId ? {sectionId} : {}), ...(ref?.text ? {text: ref.text} : {})
        } : null);
        R.set('qtext/' + key, {text});
        if (R.get('qtext/' + key)?.text !== text) throw Error();
        R.set('question/' + key, {id, solved: false});
        if (R.get('question/' + key)?.id !== id) throw Error();
        R.local(composeKey, null);
        M.close();
        M.toast('已保存在「我的疑问」');
      } catch {
        button.disabled = false;
        M.toast('未能保存，请保留输入并重试。');
      }
    };

    // 延续旧站的本机对话设置。只允许原对话链接，不把任何文字带进网址或请求参数。
    const linkKey = 'river.question.chat-url.v1';
    const url = find('#pr-chat-url'), link = find('[data-chat]'), config = find('[data-config]');
    function validChat(value) {
      return /^https:\/\/chatgpt\.com\/c\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/?$/i.test(value)
        && value.includes('/c/') ? value.replace(/\/$/, '') : '';
    }
    function target(value) {
      url.value = validChat(value);
      link.href = url.value || 'https://chatgpt.com/';
      link.target = /RiverReader\//.test(navigator.userAgent) ? '_self' : '_blank';
      openOnly.href = link.href;
      openOnly.target = link.target;
      link.textContent = url.value ? '复制并打开原对话 ↗' : '复制并打开 ChatGPT ↗';
      find('[data-unbind]').disabled = !url.value;
    }
    try { target(localStorage.getItem(linkKey) || ''); } catch { target(''); }
    find('[data-bind]').onclick = () => {
      const dest = validChat(url.value.trim());
      if (!dest) {
        config.textContent = '请粘贴 ChatGPT 原对话地址，去掉分享链接和附加参数。';
        url.focus();
        return;
      }
      try {
        localStorage.setItem(linkKey, dest);
        target(dest);
        config.textContent = '已关联，仅本机有效。';
      } catch { config.textContent = '本机无法保存地址。'; }
    };
    find('[data-unbind]').onclick = () => {
      try {
        localStorage.removeItem(linkKey);
        target('');
        config.textContent = '已取消关联。';
      } catch { config.textContent = '暂时无法移除，请重试。'; }
    };
    // 只处理预览副本，不改问题原稿。自动识别有限，复制前仍需读者核对。
    function redact(value) {
      return value.replace(/\b(?:Authorization\s*:\s*)?Bearer\s+[a-z0-9_\-./+=]+/gi, '[凭据已隐藏]')
        .replace(/(?:\b(?:api[_-]?key|access[_-]?token|password|passwd|secret|token)\b|密钥|密码)["']?\s*[:=：]\s*(?:["'][^"'\n]+["']|[^\s,;，；]+)/gi, '[凭据已隐藏]')
        .replace(/\b(?:sk-|gh[pousr]_|github_pat_)[a-z0-9_-]{12,}\b/gi, '[凭据已隐藏]')
        .replace(/\bhttps?:\/\/[^\s，。！？；）]+/gi, '[网址已隐藏]')
        .replace(/(?:\b[a-z]:[\\/]|\/(?:Users|home)\/)[^\s，。！？；）]+/gi, '[本机路径已隐藏]')
        .replace(/\b(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/g, '[内网地址已隐藏]')
        .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[邮箱已隐藏]')
        .replace(/\b1[3-9]\d{9}\b/g, '[手机已隐藏]');
    }
    prepare.onclick = () => {
      const lines = [];
      if (include.checked) {
        lines.push('我在学习《' + subject + '》。', ref?.text ? '原文“' + ref.text + '”' : currentSource ? trim(context.excerpt).slice(0, 320) : '',
          topic, summary);
      }
      lines.push(input.value.trim() || '请用一个具体例子说明这个结论的适用条件，再举一个反例。', [
        '请逐步解释原理、单位和判断边界。', '请检查我的推理，指出第一处偏差和修正方法。',
        '请设计一个最小对照实验，列出固定量、改变量、预期结果和验收条件。'
      ][mode.selectedIndex]);
      const raw = [...new Set(lines.filter(Boolean))].join('\n\n');
      out.value = redact(raw);
      notice.textContent = out.value === raw ? '请核对隐私后再复制。' : '副本已隐藏疑似私人信息，请再次核对。';
      prepare.hidden = true;
      preview.hidden = false;
      preview.scrollIntoView({block: 'nearest'});
    };
    out.oninput = () => {
      openOnly.hidden = true;
      notice.textContent = '复制时使用编辑后的内容。';
    };
    // 同步复制成功才让当前点击进入外部对话。异步 API 不保证保留 Android 的点击手势，
    // 因而异步成功后由本人再次打开，失败则保留选中的可编辑副本供长按复制。
    function copy(event) {
      const value = out.value;
      if (!value.trim()) {
        event.preventDefault();
        notice.textContent = '请先填入需要复制的问题。';
        return;
      }
      const copied = () => {
        if (!out.isConnected || out.value !== value) return;
        openOnly.hidden = false;
        notice.textContent = '已复制，请在 ChatGPT 里粘贴并发送。';
      };
      const manual = () => {
        if (!out.isConnected || out.value !== value) return;
        out.focus();
        out.select();
        notice.textContent = '未能自动复制，请长按已选文字复制。';
      };
      out.select();
      try {
        if (document.execCommand('copy')) {
          copied();
          return;
        }
      } catch { /* 使用浏览器剪贴板接口重试。 */ }
      event.preventDefault();
      try { navigator.clipboard.writeText(value).then(copied, manual); } catch { manual(); }
    }
    find('[data-copy]').onclick = link.onclick = copy;
    return root;
  }


  window.RiverPocketReader = Object.freeze({article,prepare,mount,ask,directory});
})();
