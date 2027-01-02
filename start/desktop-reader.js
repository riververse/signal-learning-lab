/* 桌面长文仍由 RiverReader 排版。这里只处理文章级操作和跨屏定位。
 * 滚轮等主动导航产生新断点，页面加载、实验异步撑高、后台拉取均只读。
 * 一次只管理当前文章，切换小节时复用原文节点，保留实验输入和代码折叠。 */
(() => {
  'use strict';
  const reader = window.RiverReader, reading = window.RiverReading;
  const resume = window.RiverResume;
  if (!reader || !reading || !resume) return;
  let current;
  function node(tag, name, text) {
    const el = document.createElement(tag);
    el.className = name;
    if (text) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  }
  function action(text, key) {
    const el = node('button','rdrp-action',text);
    el.dataset.rdOpen = key;
    return el;
  }
  /** 首页和题目返回都可以进入本文。回读时保留题目在队列里的优先级。 */
  function tools(root, article, cleanups) {
    const id = article.id, rail = root.querySelector('.rr-rail');
    const ask = rail.querySelector('.rr-ask'), menu = rail.querySelector('.rr-menu');
    const star = node('button','rdrp-action'), review = node('button','rdrp-action');
    const entry = node('button','rdrp-action','笔记与疑问');
    const count = node('small','rdrp-count'), confirm = node('div','rdrp-status');
    star.dataset.rdStar = review.dataset.rdReview = entry.dataset.rdrEntry = id;
    confirm.setAttribute('role','status');
    const quiz = () => {
      if (!window.RiverDesktop?.lookingUp?.(id)) return action('课内短测','quiz/'+id);
      const back = node('button','rdrp-action','回到刚才的题');
      back.dataset.rdReturn = '';
      return back;
    };
    const button = quiz();
    button.classList.add('rdrp-primary');
    rail.insertBefore(count,ask || menu);
    rail.insertBefore(star,menu);
    rail.insertBefore(entry,menu);
    rail.insertBefore(button,menu);
    const end = root.querySelector('.rr-end-actions');
    end.prepend(quiz());
    end.append(review);
    end.after(confirm);
    const paint = () => {
      const starred = !!resume.get('star/'+id);
      const queued = !!reading.reviews?.().includes(id) || !!resume.get('review/'+id);
      star.textContent = starred ? '已收藏' : '收藏';
      star.setAttribute('aria-pressed',String(starred));
      review.textContent = queued ? '取消复练' : '预约复练';
      review.setAttribute('aria-pressed',String(queued));
    };
    star.onclick = () => resume.set('star/'+id,resume.get('star/'+id) ? null : true);
    review.onclick = () => {
      const add = review.getAttribute('aria-pressed') !== 'true';
      if (reading.review) reading.review(id,add);
      else resume.set('review/'+id,add ? true : null);
      confirm.textContent = add ? '已安排下次复练。' : '已取消预约。';
      if (add) confirm.append(action('现在开始','quiz/'+id));
      paint();
    };
    paint();
    cleanups.push(resume.subscribe(({keys}) => {
      if (keys.some(k => k === 'star/'+id || k === 'review/'+id)) paint();
    }));
    // 原组合案例及推演属于软件分站，保留原来可直接到达的深链接。
    if (!id.startsWith('course-')) {
      for (const link of root.querySelectorAll('a[href^="#way-"],a[href^="#proof-"],a[href^="#cs-"]'))
        link.href = reading.softwareHref(link.hash);
    }
    return count;
  }

  /** 入口图与原始实验分开。教材固定输入仅作对照，绝不覆盖正在调试的参数。 */
  function experiments(root, article, cleanups) {
    const labs = window.RiverLabs, id = article.id;
    const name = {'course-1-1':'angle','course-1-2':'diff','course-4-2':'filter'}[id];
    if (!labs || !name) return;
    const scene = root.querySelector('#rr-part-scene .rr-prose');
    const panel = root.querySelector('#rr-part-principle');
    const top = node('div','rdrp-current');
    const summary = node('strong','');
    const compare = node('details','rdrp-compare');
    compare.append(node('summary','',name === 'angle' ? '教材对照 · 600 转/分，帧龄 100 μs' :
      name === 'diff' ? '对照 · 四个时刻之间的三个间隔' : '对照 · 从 0 跳到 100 的阶跃'));
    const example = scene.querySelector('.rr-example');
    if (example) {
      compare.append(example);
      scene.append(compare);
    }
    const shortcut = node('a','rdrp-jump','看这组推导 ↓');
    shortcut.href = '#read-'+id+'--principle';
    // 首屏摘要从模型读取。在完整仪表拖动时只改读数，提交由模型统一负责。
    const update = value => {summary.textContent = labs.summary(name,value)};
    update();
    top.append(summary,shortcut);
    scene.before(top);
    const mount = (section, model, extra = {}) => {
      const box = node('div','rdrp-lab');
      const bar = node('div','rdrp-bar');
      const host = node('div','rdrp-host');
      bar.append(node('span','','页面模拟'),action(model === 'diff' ? '打开 np.diff 试算' : '打开实验室','lab/'+model));
      box.append(bar,host);
      section.querySelector('.rr-prose').before(box);
      cleanups.push(labs.mount(host,model,{open:n => window.RiverDesktop.open('lab/'+n),...extra}));
    };
    mount(panel,name,{change:update,preview:update,refresh:update});
    if (name === 'angle') {
      const travel = root.querySelector('#rr-part-travel');
      travel.querySelector('.travel')?.remove();
      mount(travel,'travel');
      const fixed = panel.querySelector('[data-rd-block="2"]');
      fixed?.prepend(node('strong','','固定算例 · 排队 18 μs　'));
      const figure = scene.querySelector('figure');
      figure?.prepend(node('strong','','固定算例 · 1200 转/分，排队 18 μs'));
      // 原工坊的初始条件恰好给出了标定余量短测的答案。显式展开才显示它。
      const frame = root.querySelector('#rr-part-workshop .rw-frame');
      if (frame) {
        const fold = node('details','rdrp-reveal');
        frame.before(fold);
        fold.append(node('summary','','展开标定残差算例（包含短测提示）'),frame);
      }
    }
  }

  /** 区分“答案已在后台生成”和“读者已看到答案”。只观察实际可见的关键句。
   * 题库的可交互实验另由模型标记。观察器退出后不能给下一篇写入曝光。 */
  function exposure(root, id, cleanups) {
    if (!window.IntersectionObserver || !['course-1-1','course-4-2'].includes(id)) return;
    const seen = new Set(), visible = new Set();
    function check() {
      if (document.hidden || !window.RiverQuiz?.expose || !root.isConnected || root.closest('[hidden]')) return;
      const hit = (n,track) => {
        if (seen.has(n+track)) return;
        seen.add(n+track);
        window.RiverQuiz.expose(id,n,track,2);
      };
      for (const el of visible) {
        const bounds = el.getBoundingClientRect();
        if (!bounds.height || bounds.bottom <= root.querySelector('.rr-rail').offsetHeight || bounds.top >= innerHeight) continue;
        if (id === 'course-1-1') {
          if (/最多排队\s*17\s*μs/.test(el.textContent)) hit(900000,'theory');
        } else {
          if (/4\s*ms/.test(el.textContent)) hit(900000,'theory');
          if (/5\s*点超过时限|两者都不满足/.test(el.textContent)) hit(900000,'practice');
        }
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting && e.intersectionRatio >= .6) visible.add(e.target);
        else visible.delete(e.target);
      }
      check();
    },{threshold:.6,rootMargin:'-50px 0px 0px'});
    const changed = new MutationObserver(check);
    const selector = id === 'course-1-1' ? '.rw-why' :
      '.rw-math,#rr-part-example .rr-prose > p,#rr-part-example blockquote';
    for (const el of root.querySelectorAll(selector)) {
      observer.observe(el);
      changed.observe(el,{childList:true,subtree:true});
    }
    document.addEventListener('visibilitychange',check);
    cleanups.push(() => {
      observer.disconnect();
      changed.disconnect();
      document.removeEventListener('visibilitychange',check);
    });
  }

  /** 原始正文每个顶层元素有一个编号。代码复制栏和表格滚动外层只算原来的一个块。
   * 新增的实验、导语和小节标题沿用所属小节的第一个锚点，不挤占原文编号。 */
  function sections(root) {
    return [...root.querySelectorAll('.rr-body > .rr-section')].map(section => {
      const blocks = [];
      for (const el of section.querySelector('.rr-prose').children) {
        // 原直线运动组件在仪表后还附带两段解说，均随实验生成，不属教材原文块。
        if (el.matches('.travel')) break;
        if (!el.matches('.rr-primer,.rr-example,.rr-scene-label')) blocks.push(el);
      }
      blocks.forEach((el,i) => {el.dataset.rdBlock = String(i)});
      return {id:section.dataset.section,section,blocks};
    });
  }
  const mark = (section,block = 0,ratio = 0) => ({section,block,ratio,version:2});
  function connect(root, article, cleanups, count, parts) {
    const rail = root.querySelector('.rr-rail'), key = 'read/'+article.id;
    const controller = new AbortController(), signal = controller.signal;
    let userUntil = 0, dirty, timer, anchor, restoring, frame, width = root.clientWidth;
    const currentPart = id => parts.find(part => part.id === id);
    const offset = () => rail.offsetHeight + 48;
    const number = part => {
      const label = (parts.indexOf(part)+1)+' / '+parts.length+' 节';
      if (count.textContent !== label) count.textContent = label;
    };
    const fold = el => el?.matches('details') ? el : el?.querySelector('details');
    function measure() {
      const top = offset();
      const part = parts.findLast(p => p.section.getBoundingClientRect().top <= top+1) || parts[0];
      number(part);
      const i = part.blocks.findLastIndex(el => el.getBoundingClientRect().top <= top+1);
      if (i < 0) return mark(part.id);
      const box = part.blocks[i].getBoundingClientRect();
      const ratio = Math.max(0,Math.min(.999, (top - box.top) / Math.max(1,box.height)));
      const result = mark(part.id,i,Math.round(1000*ratio)/1000);
      if (fold(part.blocks[i])?.open) result.expanded = true;
      return result;
    }
    // 拖动中只记录内存里的最后一处文字。切页、隐藏、退出要先保存离开前的值，
    // 不在 DOM 被隐藏后再测量，以免把最后一次阅读写成文章开头。
    function flush() {
      clearTimeout(timer);
      if (!dirty) return;
      const value = dirty;
      dirty = null;
      if (window.RiverDesktop?.lookingUp?.(article.id)) return;
      resume.set(key,value);
      resume.focus(key);
    }
    function act() { restoring = null; userUntil = performance.now()+450; }
    function scroll() {
      if (!root.offsetWidth || restoring || document.hidden) return;
      anchor = measure();
      if (performance.now() > userUntil) return;
      userUntil = performance.now()+220;
      dirty = anchor;
      clearTimeout(timer);
      timer = setTimeout(flush,230);
    }
    // 恢复分两步。原阅读器负责小节标题，本层只在确有语义断点时精确到段落。
    // 异步载入实验资源后重测原锚点，用户一旦开始操作立即停止校正。
    function locate() {
      if (!restoring || signal.aborted || !root.offsetWidth) return;
      const {point,exact} = restoring;
      const part = currentPart(point.section);
      if (!part) return;
      const block = part.blocks[point.block];
      const precise = exact && (point.block || point.ratio || point.expanded);
      if (exact && point.expanded && fold(block)) fold(block).open = true;
      const atTop = !precise && part === parts[0];
      const target = precise && block || (atTop ? root : part.section);
      const rect = target.getBoundingClientRect();
      const y = exact && precise && block ? rect.top + rect.height*point.ratio - offset() :
        rect.top - (atTop ? 0 : rail.offsetHeight+20);
      if (Math.abs(y) > .5) window.scrollTo({top:scrollY+y,behavior:'instant'});
      number(part);
      anchor = point;
    }
    function jump(section) {
      clearTimeout(timer);
      dirty = null;
      userUntil = 0;
      const point = resume.get(key);
      const ok = point?.version === 2 && currentPart(point.section)?.blocks[point.block];
      const exact = !!ok && (!section || point.section === section);
      const id = section || (ok && point.section) || reading.record(article.id)?.section;
      const part = currentPart(id) || parts[0];
      if (point && !ok && !section) {
        root.querySelector('.rr-notice').textContent = '这篇文章的段落已有调整，已定位到可用小节。';
      }
      restoring = {point:exact ? point : mark(part.id),exact};
      locate();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(locate);
    }
    const resize = new ResizeObserver(() => {
      if (!root.offsetWidth) return;
      if (width !== root.clientWidth && anchor && !restoring) restoring = {point:anchor,exact:true};
      width = root.clientWidth;
      if (restoring) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(locate);
      }
    });
    resize.observe(root);
    window.addEventListener('scroll',scroll,{signal,passive:true});
    window.addEventListener('wheel',act,{signal,passive:true});
    window.addEventListener('touchmove',act,{signal,passive:true});
    window.addEventListener('keydown',e => {
      if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
      if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)) act();
      else restoring = null;
    },{signal});
    window.addEventListener('pointerdown',e => {
      flush();
      userUntil = 0;
      restoring = null;
      if (e.clientX >= document.documentElement.clientWidth || e.button === 1) act();
    },{capture:true,signal});
    root.addEventListener('click',e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      // 点击原文折叠时保存该代码块，避免只恢复到上一段。展开状态仅传布尔值。
      const summary = e.target.closest('summary');
      const block = summary?.closest('[data-rd-block]');
      if (block && fold(block) === summary.parentElement) {
        const part = block.closest('.rr-section');
        const point = mark(part.dataset.section,Number(block.dataset.rdBlock));
        if (!summary.parentElement.open) point.expanded = true;
        dirty = point;
        flush();
      }
      const link = e.target.closest('.rr-index-link,.rr-revisit,.rdrp-jump');
      if (!link) return;
      const id = link.hash.split('--')[1];
      if (!currentPart(id)) return;
      // 回读使用同一个历史项。即使先查了几个章节，返回时仍直达原题及其未提交草稿。
      if (window.RiverDesktop?.lookingUp?.(article.id)) {
        e.preventDefault();
        if (location.hash !== link.hash) location.replace(link.hash);
        return;
      }
      dirty = mark(id);
      number(currentPart(id));
      flush();
    },{signal});
    window.addEventListener('pagehide',flush,{signal});
    document.addEventListener('visibilitychange',() => {if (document.hidden) flush()},{signal});
    cleanups.push(() => {
      flush();
      controller.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
    });
    return {jump,flush};
  }

  /** 由桌面阅读路由调用。显式章节优先，纯文章链接从有效断点开始。 */
  function mount(panel,article,options = {}) {
    const again = current?.id === article.id && panel.contains(current.root);
    if (!again) close();
    else current.flush();
    const saved = resume.get('read/'+article.id);
    reader.render(panel,article,{...options,section:options.section || saved?.section});
    if (!again) {
      const root = panel.querySelector('.rr-reader'), cleanups = [];
      const parts = sections(root);
      const count = tools(root,article,cleanups);
      experiments(root,article,cleanups);
      exposure(root,article.id,cleanups);
      current = {id:article.id,root,cleanups,...connect(root,article,cleanups,count,parts)};
    }
    current.jump(options.section);
  }
  /** 只处理本次阅读。返回首页或切换文章时销毁所有实验订阅和定位监听。 */
  function close() {
    if (current) for (const dispose of current.cleanups.reverse()) dispose?.();
    current = null;
    reader.close();
  }
  window.RiverDesktopReader = Object.freeze({mount,close,resume:() => current?.jump()});
})();
