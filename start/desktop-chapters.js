/* 电脑连续读本。每层查阅保留自己的正文、折叠和实验。只将明确的主线动作
 * 转换为经过白名单校验的位置，不保存原句、检索词、像素或用户设备信息。 */
(() => {
  'use strict';
  let count = 0;
  const clamp = n => Number.isFinite(n) ? Math.max(0,Math.min(1,n)) : 0;
  function node(tag,cls,text) {
    const el = document.createElement(tag);
    el.className = cls || '';
    if (tag === 'button') el.type = 'button';
    if (text) el.textContent = text;
    return el;
  }
  /** 表格和代码的外层继承稳定语义标识，复制只在明确点击后发生。 */
  function enhance(body) {
    for (const child of body.querySelectorAll('pre,table')) {
      const code = child.localName === 'pre';
      const wrap = node('div',code ? 'rbc-code' : 'rbc-table');
      if (child.dataset.blockId) {
        wrap.dataset.blockId = child.dataset.blockId;
        delete child.dataset.blockId;
      }
      child.before(wrap);
      if (code) {
        const copy = node('button','rbc-copy','复制代码');
        copy.onclick = async () => {
          try {
            await navigator.clipboard.writeText(child.textContent);
            copy.textContent = '已复制';
          } catch {
            const range = document.createRange(), selection = getSelection();
            range.selectNodeContents(child);
            selection.removeAllRanges();
            selection.addRange(range);
            copy.textContent = '已选中，请手动复制';
          }
          setTimeout(() => {copy.textContent = '复制代码'},2000);
        };
        wrap.append(copy);
      }
      const target = code ? child : wrap;
      target.tabIndex = 0;
      target.setAttribute('role','region');
      target.setAttribute('aria-label',code ? '示例代码，可左右滚动' : '数据表，可左右滚动');
      wrap.append(child);
    }
  }

  /** 原软件实验继续使用各自的模型。只在读者主动展开时挂载，查阅返回不重复启动。 */
  function extras(content,id,signal) {
    const article = window.RiverReadingIndex?.get(id) || window.RiverLessonReading?.get(id);
    if (!article) return;
    if (!id.startsWith('course-')) {
      const optional = article.mountLab ? host => article.mountLab(host) :
        ['async','contract','bridge','inject'].includes(id) && window.RiverBridgeLab ?
          host => window.RiverBridgeLab.mount(host,true,id) :
        id === 'capacity' && window.RiverQueueLab ? host => window.RiverQueueLab.mount(host) :
        id === 'priority' && window.RiverPriorityLab ? host => window.RiverPriorityLab.mount(host) : null;
      if (optional) {
        const box = node('details','rbc-extra'), target = node('div','rr-model');
        box.append(node('summary','','动手实验'),target);
        box.addEventListener('toggle',() => {
          if (box.open && !target.childElementCount) optional(target);
        },{signal});
        content.append(box);
      }
      if (article.lab) {
        const link = node('a','rbc-resource',(article.labLabel || '查看原实验与案例')+' →');
        link.href = window.RiverReading.softwareHref(article.lab);
        content.append(link);
      }
    }
    if (article.sources?.length) {
      const box = node('details','rbc-extra');
      box.append(node('summary','','资料与出处'));
      for (const [label,url] of article.sources) {
        const link = node('a','rbc-resource',label+' ↗');
        link.href = url;
        link.rel = 'noopener noreferrer';
        link.target = '_blank';
        box.append(link);
      }
      content.append(box);
    }
  }
  /** 预加载、折叠中的答案和被遮挡的段落均不算看过。逐拍实验由自身模型判定。
   * 只登记对应变式的帮助程度，不主动判题、记分或改变学习位置。 */
  function exposure(host,id,signal) {
    if (!window.IntersectionObserver || !window.RiverQuiz?.expose ||
      !['course-1-1','course-4-2'].includes(id)) return;
    const checks = new Map(), visible = new Set(), sent = new Set();
    function watch(selector,n,track,verify) {
      for (const el of host.querySelectorAll(selector)) {
        if (!checks.has(el)) checks.set(el,[]);
        checks.get(el).push({n,track,verify});
      }
    }
    if (id === 'course-1-1') {
      watch('.rw-why,.rw-math',900000,'theory',(text,el) =>
        el.closest('.rw-frame')?.dataset.step === '2' && /最多排队\s*17|137\s*μs/.test(text));
    } else {
      const blocks = '[data-section="window-tradeoff"] .rr-prose > p,'+
        '[data-section="python-crossing"] .rr-prose > p,[data-legacy-section="example"] > :is(p,blockquote),.rw-math,.rw-readouts';
      watch(blocks,900000,'theory',(text,el) =>
        (!el.closest('.rw-frame') || el.closest('.rw-frame').dataset.step === '3') &&
        /(?:^|[^\d.])4(?:\.0+)?\s*ms/.test(text) && /五点|5\s*点|九成|90%|首次|190/.test(text));
      watch(blocks,900000,'practice',text =>
        /5\s*点超过时限|两者都不满足|两种方案仍都超时|比时限多\s*1\s*ms/.test(text));
      const answer = '[data-section="window-choice"] [data-block-id="explanation"] > p';
      watch(answer,900001,'practice',text => /4\.5\s*ms/.test(text) && /选五点/.test(text));
      watch(answer,900002,'practice',text => /3\.5\s*ms/.test(text) && /两个窗口都不合格/.test(text));
    }
    function check() {
      if (signal.aborted || document.hidden || !host.offsetWidth || document.querySelector('dialog[open]')) return;
      for (const el of visible) {
        const r = el.getBoundingClientRect(), b = host.getBoundingClientRect();
        const y = (Math.min(r.bottom,b.bottom)+Math.max(r.top,b.top))/2;
        if (!r.height || !el.contains(document.elementFromPoint(r.left+r.width/2,y))) continue;
        for (const {n,track,verify} of checks.get(el)) {
          if (sent.has(n+track) || !verify(el.innerText,el)) continue;
          sent.add(n+track);
          window.RiverQuiz.expose(id,n,track,2);
        }
      }
    }
    const observer = new IntersectionObserver(records => {
      for (const event of records) {
        if (event.isIntersecting && event.intersectionRatio >= .6) visible.add(event.target);
        else visible.delete(event.target);
      }
      check();
    },{root:host,threshold:.6});
    const changes = new MutationObserver(check);
    for (const el of checks.keys()) {
      observer.observe(el);
      if (el.matches('.rw-math,.rw-why,.rw-readouts')) changes.observe(el,{childList:true});
    }
    document.addEventListener('visibilitychange',check,{signal});
    document.addEventListener('close',check,{signal,capture:true});
    signal.addEventListener('abort',() => {observer.disconnect();changes.disconnect()},{once:true});
  }
  /** 由桌面外壳调用。host 独立滚动，sections 是本周讲义和原教材的合并结果。
   * 返回的控制器由查阅栈保存，临时视图仅在 promote 后才能更新主线断点。 */
  function mount(host,id,sections,options = {}) {
    const core = window.RiverReaderCore, state = window.RiverResume, labs = window.RiverLabs;
    if (!sections?.length || !core || !state) throw new Error('本课正文尚未加载完成');
    const lesson = core.lesson(id) || window.RiverReadingIndex?.get(id) || window.RiverLessonReading?.get(id);
    const version = lesson?.contentVersion || 1, instance = 'rb-'+(++count);
    const session = options.session || instance;
    const controller = new AbortController(), signal = controller.signal;
    const labSlots = [], workshops = [];
    let updateResidual;
    function showAngle(value) {
      updateResidual?.(value);
      window.RiverAngle?.updateNotes?.(content,value);
    }
    let temporary = !!options.temporary, suspended = false, closed = false;
    let previous = '', dirty, anchor, pending, timer, frame, activeUntil = 0, pulse;
    const content = node('div','rb-prose'), status = node('div','rbc-notice');
    status.setAttribute('role','status');
    status.hidden = true;
    const names = {angle:'旋转位置与排队时间',diff:'采样时刻的相邻差值',filter:'滑动平均的逐次更新',travel:'直线运动的帧龄预算'};
    const heading = node('header','rbc-header');
    const title = node('h1','',lesson?.title || '课内阅读');
    const course = /^course-(\d+)-(\d+)$/.exec(id);
    const label = course ? '第 '+course[1]+' 周 · '+(course[2] === '6' ? '周末实践' : '第 '+course[2]+' 课') : lesson?.topic || '软件专题';
    heading.append(node('div','rbc-kicker',label+'　/　'+sections.length+' 节'),title);
    content.append(heading);
    function slot(body,name,s) {
      const box = node('div','rbc-lab');
      const bar = node('div','rbc-lab-top'), open = node('button','rbc-open','进入实验室 →');
      const lab = node('div','rbc-lab-host');
      box.dataset.blockId = 'lab';
      open.onclick = () => {flush();options.openLab?.(name)};
      bar.append(node('span','','页面模拟 · '+names[name]),open);
      box.append(bar,lab);
      const intro = body.querySelector(':scope > p');
      if (intro) intro.after(box);
      else body.prepend(box);
      labSlots.push({name,lab,box,s});
    }
    const parts = sections.map((section,i) => {
      const sectionId = section.id, article = node('section','rr-section');
      article.dataset.section = sectionId;
      article.id = 'rr-part-'+sectionId;
      const topic = node('h2','',section.title || '从一个案例开始');
      topic.id = instance+'-s'+i;
      article.setAttribute('aria-labelledby',topic.id);
      topic.tabIndex = -1;
      const line = node('div','rbc-tag');
      line.textContent = (course ? course[1]+'.'+course[2]+'.' : '第 ')+(i+1)+(course ? '' : ' 节')+
        (section.lab ? '　·　动手观察' : i === 0 ? '　·　从这里开始' : '');
      const body = node('div','rr-prose');
      // 只有随站分发的教材使用静态 HTML。术语解释、标题和状态均用纯文本。
      body.innerHTML = section.html;
      core.decorate(body,section);
      if (section.workshop || sectionId === 'workshop') {
        const target = body.querySelector('.rw-content');
        if (target) {
          if (temporary) target.dataset.rwSession = session;
          const update = window.RiverWorkshop?.build(target,id,{signal,change() {
            if (!visible()) return;
            // 对照实验在旧版是独立小节。现在锚定对应折叠区，恢复时仍能直接看到所选档位。
            const fold = target.closest('[data-legacy-section="workshop"]') || target;
            const rect = fold.getBoundingClientRect(), panel = target.querySelector('.rw-panel');
            const ratio = rect.height ? (panel.getBoundingClientRect().top-rect.top)/rect.height : 0;
            const part = partOf(sectionId);
            anchor = point(part,fold.dataset.blockId || 'title',Math.round(ratio*10000)/10000);
            pending = null;
            tell(part);
            save(anchor,true);
          }});
          if (id === 'course-1-1') updateResidual = update;
          workshops.push(target);
        }
      }
      enhance(body);
      const name = section.lab || (sectionId === 'travel' ? 'travel' : '');
      if (Object.hasOwn(names,name) && labs) slot(body,name,section);
      window.RiverCoach?.mount(body,id,sectionId);
      article.append(line,topic,body);
      content.append(article);
      const blocks = [...body.children].filter(n => n.dataset.blockId);
      blocks.forEach((n,k) => {if (!n.dataset.legacySection) n.dataset.rdBlock = String(k)});
      for (const old of body.querySelectorAll('[data-legacy-section]')) {
        const legacy = old.dataset.legacySection;
        if (legacy && !sections.some(s => s.id === legacy)) old.id = 'rr-part-'+legacy;
        const oldBlocks = [...old.children].filter(n => !n.matches('summary'));
        oldBlocks.forEach((n,k) => {n.dataset.rdBlock = String(k)});
      }
      return {id:sectionId,article,topic,body,blocks};
    });
    extras(content,id,signal);
    if (options.footer) content.append(options.footer);
    host.replaceChildren(status,content);
    exposure(host,id,signal);
    const partOf = sectionId => parts.find(p => p.id === sectionId);
    const visible = () => !closed && !suspended && host.isConnected && host.clientHeight > 0 && !!content.offsetWidth;
    const tell = part => {
      if (!part || part.id === previous) return;
      partOf(previous)?.article.removeAttribute('aria-current');
      part.article.setAttribute('aria-current','step');
      previous = part.id;
      options.change?.(part.id);
    };
    // 迁移提示可能换行。看得见的正文上沿从提示下面算，不能用估计的栏高。
    const top = () => host.getBoundingClientRect().top+status.offsetHeight;
    const edge = () => top()+Math.min(48,host.clientHeight/5);
    const point = (part,blockId = 'title',ratio = 0) => ({
      courseId:'river',lessonId:id,sectionId:part.id,blockId,ratio:clamp(ratio),
      contentVersion:version,mode:'main',version:1
    });
    /** 从视觉位置选取相应的小节和段落，旧版的序号单独计算，绝不当作稳定标识。 */
    function measure() {
      if (!visible()) return anchor || point(parts[0]);
      const y = edge();
      const part = parts.findLast(p => p.article.getBoundingClientRect().top <= y+1) || parts[0];
      const block = part.blocks.findLast(b => b.getBoundingClientRect().top <= y+1);
      const entry = point(part,block?.dataset.blockId);
      if (block) {
        const r = block.getBoundingClientRect();
        entry.ratio = Math.round(clamp((y-r.top)/Math.max(1,r.height))*10000)/10000;
      }
      return entry;
    }
    function legacy(entry) {
      const part = partOf(entry.sectionId);
      const el = part?.blocks.find(b => b.dataset.blockId === entry.blockId);
      let block = Number(el?.dataset.rdBlock || 0), ratio = entry.ratio;
      if (el?.dataset.legacySection && el.open) {
        const y = edge();
        const active = [...el.children].findLast(n => n.hasAttribute('data-rd-block') && n.getBoundingClientRect().top <= y+1);
        if (active) {
          const box = active.getBoundingClientRect();
          block = Number(active.dataset.rdBlock);
          ratio = Math.round(clamp((y-box.top)/Math.max(1,box.height))*10000)/10000;
        }
      }
      const out = {section:el?.dataset.legacySection || entry.sectionId,block,ratio,version:2};
      if (el?.open) out.expanded = true;
      return out;
    }
    function capture() {
      const pos = anchor || measure();
      return {...pos,instance,top:host.scrollTop,width:host.clientWidth,height:content.offsetHeight};
    }
    // 仅写约定字段。查阅、调整字号、打开目录、远端送达均不会进入此分支。
    function flush() {
      clearTimeout(timer);
      const saved = dirty;
      dirty = null;
      if (!saved || temporary || closed) return;
      const part = partOf(saved.sectionId);
      if (!part) return;
      const value = point(part,saved.blockId,saved.ratio);
      const key = 'read/'+id, oldPoint = legacy(value);
      if (state.valid('reader/'+id,value) && JSON.stringify(state.get('reader/'+id)) !== JSON.stringify(value))
        state.set('reader/'+id,value);
      if (JSON.stringify(state.get(key)) !== JSON.stringify(oldPoint)) state.set(key,oldPoint);
      const active = state.current();
      if (active?.key !== key || active.meta?.remote) state.focus(key);
    }
    function save(pos,now = false) {
      if (temporary || closed || suspended) return;
      dirty = pos;
      clearTimeout(timer);
      if (now) flush();
      else timer = setTimeout(flush,260);
    }
    // 旧版位置先解析小节别名，随后在真实正文内校验块。回退到同课时保留旧断点。
    function navigate(saved,write = false,highlight = false) {
      if (closed || !saved) return;
      const old = !saved.sectionId && !!saved.section;
      const sectionId = saved.sectionId || saved.section;
      const key = saved.blockId || null;
      const first = core.resolve(id,sectionId,key);
      const part = partOf(first.sectionId) || parts[0];
      const checked = core.resolve(id,part.id,first.blockId,part.body);
      let block = part.blocks.find(n => n.dataset.blockId === checked.blockId);
      // 未换稿的专题仍沿用原小节顺序。只在原小节存在且无别名迁移时解释旧序号。
      if (old && !block && !first.notice && sectionId === part.id && checked.blockId === 'title') {
        block = part.blocks.find(n => n.dataset.rdBlock === String(saved.block));
      }
      const note = first.notice || checked.notice ||
        (saved.contentVersion && saved.contentVersion !== version ? '教材版本已更新，已按知识点恢复原位置。' : '');
      status.textContent = note;
      status.hidden = !note;
      const target = point(part,block?.dataset.blockId,block ? saved.ratio || 0 : 0);
      if (block?.matches('details') && saved.instance !== instance) {
        const original = state.get('read/'+id);
        const expanded = original?.expanded && original.section === part.id &&
          String(original.block) === block.dataset.rdBlock;
        if (block.dataset.legacySection || saved.expanded || target.ratio || expanded) block.open = true;
      }
      const sub = old && block?.dataset.legacySection ? [...block.children].find(el => el.dataset.rdBlock === String(saved.block)) : null;
      if (sub && block.offsetHeight) {
        const b = block.getBoundingClientRect(), r = sub.getBoundingClientRect();
        target.ratio = clamp((r.top-b.top+clamp(saved.ratio)*r.height)/b.height);
      }
      activeUntil = 0;
      anchor = target;
      pending = {part,block,target,exact:saved.instance === instance ? saved : null};
      tell(part);
      locate();
      if (write && visible()) part.topic.focus({preventScroll:true});
      if (highlight) {
        if (pulse) {pulse.classList.remove('rbc-pulse');pulse = null}
        const el = block || part.topic;
        pulse = el;
        el.classList.add('rbc-pulse');
        setTimeout(() => el.classList.remove('rbc-pulse'),1000);
      }
      if (write && !note) save(target,true);
    }
    function locate() {
      if (!visible() || !pending) return;
      const {part,block,target,exact} = pending;
      if (exact && exact.width === host.clientWidth && exact.height === content.offsetHeight) {
        host.scrollTop = exact.top;
      } else if (!block && part === parts[0]) host.scrollTop = 0;
      else {
        const rect = (block || part.article).getBoundingClientRect();
        const delta = rect.top+target.ratio*rect.height - (block ? edge() : top()+20);
        if (Math.abs(delta) >= .5) host.scrollTop += delta;
      }
    }
    function jump(sectionId,active = true) {
      navigate({sectionId},active,true);
    }
    function restore(saved) {
      if (!saved) return;
      navigate(saved);
    }
    function user() {
      pending = null;
      activeUntil = performance.now()+550;
    }
    function scroll() {
      if (!visible() || pending) return;
      anchor = measure();
      tell(partOf(anchor.sectionId));
      if (performance.now() < activeUntil) {
        activeUntil = performance.now()+220;
        save(anchor);
      }
    }
    // 不跟随跨设备新位置自动翻页。只在排版尺寸变化后重新对齐当前锚点。
    const observer = new ResizeObserver(() => {
      if (!visible()) return;
      if (!pending && anchor && performance.now() >= activeUntil) {
        const part = partOf(anchor.sectionId);
        if (part) pending = {part,target:anchor,block:part.blocks.find(el => el.dataset.blockId === anchor.blockId)};
      }
      if (pending) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(locate);
      }
    });
    observer.observe(content);
    observer.observe(host);
    host.addEventListener('scroll',scroll,{signal,passive:true});
    for (const name of ['wheel','touchmove']) host.addEventListener(name,user,{signal,passive:true});
    host.addEventListener('keydown',e => {
      if (e.target.closest('.rcheck') && (e.key === 'Enter' || e.key === ' ')) user();
      if (!e.target.closest('input,textarea,select,[contenteditable]') &&
        !(e.key === ' ' && e.target.closest('button,summary')) &&
        ['ArrowUp','ArrowDown','Home','End','PageDown','PageUp',' '].includes(e.key)) user();
    },{signal});
    host.addEventListener('pointerdown',e => {
      if (e.target === host || e.button === 1 || e.target.closest('.rcheck')) user();
    },{signal});
    window.addEventListener('pagehide',flush,{signal});
    document.addEventListener('visibilitychange',() => {if (document.hidden) flush()},{signal});
    function mountLab(slot) {
      slot.cleanup = labs.mount(slot.lab,slot.name,{
        inline:true,temporary,session,focus:false,open:options.openLab,
        ready:slot.name === 'angle' ? showAngle : undefined,
        refresh:slot.name === 'angle' ? showAngle : undefined,
        change(value) {
          if (slot.name === 'angle') showAngle(value);
          if (!visible()) return;
          const part = partOf(slot.s.id);
          anchor = point(part,'lab');
          tell(part);
          pending = null;
          save(anchor,true);
        }
      });
    }
    labSlots.forEach(mountLab);
    const terms = glossary(host,core,options,() => {
      if (!labSlots.some(slot => slot.name === 'filter')) return {};
      const s = labs.filterState({temporary,session});
      return {N:s.points,dt:s.period,step:s.step};
    });
    content.addEventListener('click',e => {
      const term = e.target.closest('button[data-term]');
      if (term) {
        labSlots.forEach(s => s.cleanup?.pause?.());
        flush();
        terms.show(term);
        return;
      }
      const fold = e.target.closest('summary')?.parentElement;
      if (fold?.dataset.blockId) {
        pending = null;
        requestAnimationFrame(() => {
          if (!visible()) return;
          const part = partOf(fold.closest('.rr-section')?.dataset.section);
          if (part) {
            // 原句留在当前屏幕，重新进课时则接着读刚才展开的推导。
            anchor = measure();
            save(point(part,fold.dataset.blockId),true);
          }
        });
      }
    },{signal});
    function suspend() {
      flush();
      suspended = true;
      terms.suspend();
      labSlots.forEach(s => s.cleanup?.pause?.());
    }
    function resume() {
      suspended = false;
      locate();
      terms.resume();
    }
    function promote() {
      if (closed || !temporary) return false;
      const pos = anchor || measure();
      for (const slot of labSlots) {
        slot.cleanup?.();
        labs.adopt(slot.name,{session,focus:false});
      }
      for (const target of workshops) window.RiverWorkshop?.adopt?.(target,id);
      temporary = false;
      labSlots.forEach(mountLab);
      save(pos,true);
      return true;
    }
    function close() {
      if (closed) return;
      flush();
      closed = true;
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      terms.close();
      labSlots.forEach(s => s.cleanup?.());
    }
    return {capture,restore,flush,close,jump,promote,suspend,resume,back:terms.back};
  }
  /** 原生对话框限制键盘焦点，临时打开前置课时保留触发词、滚动位置和示例。 */
  function glossary(host,core,options,parameters) {
    const dialog = node('dialog','rb-glossary');
    const titleId = 'rbc-word-'+(++count);
    dialog.setAttribute('aria-labelledby',titleId);
    host.append(dialog);
    let source, pending = false, lastFocus, y = 0;
    const hide = () => {
      if (!dialog.open) return false;
      pending = false;
      dialog.close();
      if (source?.isConnected) source.focus({preventScroll:true});
      source = null;
      return true;
    };
    function paint(term) {
      const info = core.term(term,parameters());
      if (!info) return false;
      const title = node('h2','',term);
      title.id = titleId;
      const close = node('button','rbc-close','回到原句');
      close.onclick = hide;
      const row = node('div','rbc-term-actions');
      const lesson = core.lesson(info.lessonId);
      const topic = lesson?.sections?.find(s => s.id === info.sectionId);
      if (lesson && topic) {
        const ref = node('button','rbc-link','查完整知识点 · '+topic.title+' →');
        ref.onclick = () => options.preview(lesson.id,topic.id);
        row.append(ref);
      }
      const related = node('div','rbc-related');
      for (const other of info.related || []) {
        if (!other || other === term || !core.term(other)) continue;
        const link = node('button','rbc-other',other);
        link.onclick = () => {if (paint(other)) dialog.querySelector('h2').focus({preventScroll:true})};
        related.append(link);
      }
      title.tabIndex = -1;
      dialog.replaceChildren(node('small','','随文解释'),title,node('p','rbc-definition',info.definition),
        node('p','rbc-example',info.example));
      if (info.warning) dialog.append(node('p','rbc-warning',info.warning));
      if (related.children.length) dialog.append(related);
      row.append(close);
      dialog.append(row);
      dialog.scrollTop = 0;
      return true;
    }
    dialog.addEventListener('cancel',e => {e.preventDefault();hide()});
    dialog.addEventListener('click',e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) hide();
    });
    return {
      show(button) {
        if (!paint(button.dataset.term)) return;
        source = button;
        dialog.showModal();
        dialog.querySelector('h2').focus({preventScroll:true});
      },
      suspend() {
        if (!dialog.open) return;
        lastFocus = document.activeElement;
        y = dialog.scrollTop;
        pending = true;
        dialog.close();
      },
      resume() {
        if (!pending || !dialog.isConnected || !host.offsetWidth) return;
        pending = false;
        dialog.showModal();
        if (dialog.contains(lastFocus)) lastFocus.focus({preventScroll:true});
        dialog.scrollTop = y;
      },
      back:hide,
      close() {pending = false;source = null;hide();dialog.remove()}
    };
  }
  window.RiverDesktopChapters = Object.freeze({mount});
})();
