/* 学习页的渐进增强。原内容、路由、进度与模型仍由各自脚本管理。 */
(() => {
  'use strict';
  function start() {
    if (!document.body.classList.contains('river-v2')) return;
    setupScopes();
    if (window !== window.top) return;
    const main = document.querySelector('main');
    if (!main) return;
    if (main.matches('.simulation-main')) prepareLab(main);
    improveCatalogs(main);
    setupFinder(main);
    let current, dispose;

    // 知识图谱在原文档内切换专题，每次只为当前阅读视图挂一个目录。
    function updatePage() {
      const root = main.matches('.knowledge-main')
        ? main.querySelector('.topic-panel:not([hidden]) .knowledge-body:not([hidden])')
        : main;
      if (current === root) return;
      dispose?.();
      current = root;
      dispose = root ? createContents(root) : null;
    }
    document.addEventListener('learning-topic-change', updatePage);
    updatePage();
  }

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function action(text, label, callback) {
    const btn = element('button', '', text);
    btn.type = 'button';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.addEventListener('click', callback);
    return btn;
  }

  // 保留原案例说明与资料边界。折叠超长的题目清单，让手机首屏能直接进入目录。
  function improveCatalogs(main) {
    const extra = main.querySelector('.cases-intro .cases-lede + p');
    if (extra) {
      const details = element('details', 'rs-overview');
      details.append(element('summary', '', '收录范围与验证说明'));
      extra.before(details);
      details.append(extra);
    }
    // 工程案例篇幅较长。通过原有小节生成可折叠的篇内目录，
    // 不复制正文，也不设定每篇必须具有相同的小节数量或顺序。
    for (const article of main.querySelectorAll('.case-study[id]')) {
      const headings = [...article.querySelectorAll(':scope > :is(section,aside) > h3')];
      if (!headings.length) continue;
      const details = element('details', 'rs-case-map');
      const links = element('nav');
      links.setAttribute('aria-label', '本篇小节');
      details.append(element('summary', '', '本篇目录 · ' + headings.length + ' 节'), links);
      headings.forEach((h, i) => {
        if (!h.id) h.id = article.id + '-part-' + (i + 1);
        const link = element('a', '', h.textContent);
        link.href = '#' + h.id;
        links.append(link);
      });
      article.querySelector('.case-heading')?.after(details);
    }
    const search = main.querySelector('#exploration-search');
    if (search) {
      const jump = action('按算法筛选项目 ↓', '跳到项目筛选', () => {
        search.focus({preventScroll: true});
        document.querySelector('#exploration-toolbar').scrollIntoView();
      });
      jump.className = 'rs-filter-jump';
      main.querySelector('.exploration-intro > div')?.append(jump);
    }
  }

  // 只索引有学习意义的主标题。列表内的小标题、脚注与图例不参与章节定位。
  const sections = [
    ['.knowledge-body', 'h2, :scope > h3, :scope > article > h3, .control-entry h3, .control-lesson > summary h3, .future-module > h3, .future-example > h3, .ff-comparison > h3, .practical-case > h3, .notebook-entry > h3', '专题目录'],
    ['.reading-main', '.notebook > section > h2', '笔记目录'],
    ['.cases-main', '.case-study', '案例检索'],
    ['.exploration-main', '.radar-case, #exploration-toolbar, .project-card, #radar-guide', '探索目录'],
    ['.nl-main', '.nl-recommend, .nl-route-controls, .nl-evidence, .nl-plan, .nl-cases', '学习目录'],
    ['.hw-main', '.hw-section, .hw-sources', '实验目录'],
    ['.page--index > main', '.plotpanel, #sliders, .guide > article, .lesson, .explain', '压力实验目录'],
    ['.page--frequency > main', ':scope > .lab', '频率实验目录'],
    ['#future-content', '.future-route, .future-module, .control-lesson', '课程目录'],
    ['.page--engineering > main, .page--kalman > main', ':scope > .lab', '章节目录']
  ];
  const normalize = s => s.normalize('NFKC').toLowerCase().trim();
  const number = i => String(i + 1).padStart(2, '0');

  /** 根据学习问题、常见别名与当前目录原文检索。不复制专题、改写网址，也不登记学习进度。
   * 在本页切换原理和笔记时沿用筛选，点顶栏“知识图谱”则恢复全部目录。
   */
  function setupFinder(main) {
    const map = main.querySelector('#knowledge-map');
    if (!map) return;
    const aliases = {
      transforms:'傅里叶 FFT DFT 拉普拉斯 Z 变换 时域 频域',
      spectrum:'傅里叶 FFT DFT 窗函数 采样 泄漏 功率谱',
      'iir-fir':'滑动平均 移动平均 平滑 去噪 低通 延迟',
      'filter-families':'低通 高通 截止频率 纹波 选型 Butterworth Chebyshev',
      kalman:'Kalman KF 状态估计 噪声 协方差 融合',
      transfer:'极点 零点 阶跃 响应 拉普拉斯',
      control:'PID 反馈 闭环 稳定性 超调',
      pll:'锁相环 频率 跟踪',
      'hardware-filters.html':'硬件 滤波 模拟 抗混叠 ADC 运放 低通',
      'engineering-cases.html':'案例 ADC 传感器 雷达 采集 校准'
    };
    const groups = [...map.querySelectorAll('.river-knowledge-row')].map(group=>{
      const context = group.querySelector('h3').textContent+' '+group.querySelector('.river-question').textContent;
      const items = [...group.querySelectorAll('.river-topic-link')].map(link=>{
        const addr = new URL(link.href);
        const key = addr.searchParams.get('topic') || addr.pathname.split('/').pop();
        return {link, terms:normalize([context,link.textContent,aliases[key]].join(' '))};
      });
      return {group,items};
    });
    const box = element('div','rs-finder');
    const input = element('input');
    input.type='search';
    input.maxLength=60;
    input.placeholder='输入关键词，如滑动平均、FFT、锁相环';
    input.setAttribute('aria-label','按问题或算法名称查找专题');
    const count=element('span');
    count.setAttribute('role','status');
    const clear=action('清空','清空筛选条件',()=>{reset();input.focus()});
    box.append(input,count,clear);
    map.querySelector('.river-section-heading').after(box);
    const finderMotion=matchMedia('(prefers-reduced-motion: reduce)');
    const paths=groups.flatMap(({items})=>items.map(item=>item.link));
    const shifts=new Map();
    function filter() {
      const words=normalize(input.value).split(/\s+/).filter(Boolean);
      // 保留每个入口的身份。连续输入时从上一帧可见位置接管，避免重排后焦点跳动。
      const animate=!finderMotion.matches && !document.hidden && input===document.activeElement;
      const from=new Map();
      if(animate)for(const link of paths)if(!link.hidden)from.set(link,link.getBoundingClientRect().top);
      for(const motion of shifts.values())motion.cancel();
      shifts.clear();
      let n=0;
      for (const {group,items} of groups) {
        for (const {link,terms} of items) {
          link.hidden=!words.every(w=>terms.includes(w));
          if (!link.hidden) n++;
        }
        group.hidden=items.every(item=>item.link.hidden);
      }
      count.textContent=n ? '共 '+n+' 个专题' : '没有找到，试试更短的关键词';
      clear.hidden=!input.value;
      if(!animate)return;
      for(const link of paths){
        if(link.hidden || !link.animate)continue;
        const rect=link.getBoundingClientRect();
        if(rect.bottom<0 || rect.top>innerHeight)continue;
        const offset=from.has(link)?Math.min(28,Math.max(-28,from.get(link)-rect.top)):14;
        if(Math.abs(offset)<1)continue;
        const motion=link.animate([
          {transform:'translateY('+offset+'px)',opacity:from.has(link) ? .72 : .2},
          {transform:'translateY(0)',opacity:1}
        ],{duration:290,easing:'cubic-bezier(.22,.8,.25,1)'});
        shifts.set(link,motion);
        motion.onfinish=()=>{if(shifts.get(link)===motion)shifts.delete(link)};
      }
    }
    function reset() {input.value='';filter();}
    input.addEventListener('input',filter);
    input.addEventListener('keydown',event=>{
      if (event.isComposing) return;
      if (event.key==='Escape') reset();
      if (event.key==='Enter') map.querySelector('.river-topic-link:not([hidden])')?.click();
    });
    document.querySelector('.studio-nav a[href="knowledge.html"]')?.addEventListener('click',reset);
    filter();
  }

  /**
   * 在 root 内建立阅读导航，返回切换专题时用的清理函数。
   * 仅根据滚动位置标记当前章节，不写入学习记录。复用原节点，
   * 以便个人推荐、探索筛选和折叠状态改变后，仍指向当前真实内容。
   */
  function createContents(root) {
    const section = sections.find(([selector]) => root.matches(selector));
    if (!section || !window.HTMLDialogElement?.prototype.showModal) return;
    const [, selector, label] = section;
    const topic = root.matches('.knowledge-body');
    const targets = [...root.querySelectorAll(selector)].filter(el => {
      const parent = el.closest('details');
      return !parent || el.parentElement.matches('summary') || el === parent;
    });
    if (targets.length < 2) return;
    const host = topic ? root.parentElement : root;
    const nav = element('nav', 'rs-contents');
    nav.setAttribute('aria-label', label);
    const counter = element('span', 'rs-count');
    const title = element('span', 'rs-heading');
    const menu = action(root.matches('.cases-main') ? '找案例' : '目录', label, open);
    menu.className = 'rs-menu';
    menu.setAttribute('aria-haspopup', 'dialog');
    const previous = action('←', '上一节', () => jump(index - 1));
    const next = action('→', '下一节', () => jump(index + 1));
    const top = action('↑', '返回页首', () => {
      const first = host.querySelector('h1');
      if (first) focus(first);
      window.scrollTo(0, 0);
    });
    const rail = element('div', 'rs-rail');
    const bar = element('div', 'rs-bar');
    bar.append(menu, counter, title, previous, next, top);
    nav.append(bar, rail);
    const firstBlock = root.querySelector('.case-index') || targets[0].closest('main > *');
    if (topic) root.before(nav);
    else firstBlock.before(nav);

    const modal = element('dialog', 'rs-picker');
    modal.setAttribute('aria-label', label);
    const head = element('div', 'rs-picker-head');
    head.append(element('strong', '', label), action('×', '关闭目录', () => modal.close()));
    const search = element('input');
    search.type = 'search';
    search.autocomplete = 'off';
    search.maxLength = 100;
    search.placeholder = root.matches('.cases-main') ? '搜索案例，例如 FFT、校准、ADI' : '搜索标题或正文关键词';
    search.setAttribute('aria-label', search.placeholder);
    const list = element('div', 'rs-list');
    const status = element('div', 'rs-search-status');
    status.setAttribute('role', 'status');
    modal.append(head, search, status, list);
    document.body.append(modal);
    host.classList.add('rs-indexed');

    function heading(el) {
      if (el.id === 'exploration-toolbar') return '按分类和算法筛选项目';
      if (el.id === 'sliders') return '调整噪声与滤波参数';
      if (el.matches('.page--frequency .lab')) {
        const step = el.querySelector('.step')?.textContent;
        if (step) return step.replace(/^\d+\s*\/\s*/, '');
      }
      if (el.matches('.nl-recommend')) return '当前学习任务';
      return (el.querySelector('h2,h3,h4') || el).textContent.trim().replace(/^\d+[.．]\s*/, '');
    }
    function focus(el) {
      if (!el.matches('button,a,input,select,summary,[tabindex]')) el.tabIndex = -1;
      el.focus({preventScroll: true});
    }
    function jump(i) {
      const target = visible[i];
      if (!target) return;
      if (modal.open) modal.close();
      const details = target.closest('details');
      if (details) details.open = true;
      preferred = i;
      if (target.matches('.case-study[id],.project-card[id],.radar-case[id]') && location.hash !== '#' + target.id) {
        // 沿用原有永久地址，检索到文章后仍可分享、刷新和后退。
        location.hash = target.id;
      } else target.scrollIntoView({block: 'start'});
      const heading = target.querySelector('h2,h3,h4');
      focus(target.closest('summary') || heading?.closest('summary') || heading || target);
      schedule();
    }
    function row(el, i) {
      const btn = action('', heading(el), () => jump(i));
      btn.append(element('span', '', number(i)), element('span', '', heading(el)));
      if (index === i) btn.setAttribute('aria-current', 'location');
      return btn;
    }
    function filter() {
      const words = normalize(search.value).split(/\s+/).filter(Boolean);
      let count = 0;
      [...list.children].forEach((button, i) => {
        const {meta,body} = keys[i];
        button.hidden = !words.every(word => meta.includes(word) || body.includes(word));
        button.querySelector('small')?.remove();
        if (button.hidden) return;
        count++;
        // 标题没有出现搜索词时，显示原文中的短句，方便判断应读哪一节。
        const word=words.find(w=>!meta.includes(w));
        if (word) {
          const at=body.indexOf(word);
          const fragment=body.slice(Math.max(0,at-18),at+word.length+30);
          button.append(element('small','rs-fragment',(at>18?'…':'')+fragment+(at+word.length+30<body.length?'…':'')));
        }
      });
      status.textContent = count ? '共 ' + count + ' 项' : '没有匹配的章节，试试更短的关键词。';
      list.scrollTop = 0;
    }
    function open() {
      // 检索只在打开时读取文字。案例还收录厂商、型号和简短索引中的别称。
      keys = visible.map((el, i) => {
        const card = el.matches('.case-study') && root.querySelector('.case-index-card[href="#' + el.id + '"]');
        const meta = el.querySelector('.case-heading, .project-name, .radar-architecture');
        const devices = el.querySelector('.case-meta');
        // 目录中有些条目仅是标题。只扫描到同级或更高标题，避免把后一节计算在内。
        const parts=[el.textContent];
        if (/^H[2-4]$/.test(el.tagName)) {
          for (let node=el.nextElementSibling; node; node=node.nextElementSibling) {
            if (/^H[2-4]$/.test(node.tagName) && node.tagName<=el.tagName) break;
            if (targets.includes(node)) break;
            parts.push(node.textContent);
          }
        }
        return {meta:normalize([number(i),heading(el),card?.textContent,meta?.textContent,devices?.textContent].join(' ')),
          body:normalize(parts.join(' ').replace(/\s+/g,' '))};
      });
      list.replaceChildren(...visible.map(row));
      search.value = '';
      search.hidden = false;
      filter();
      modal.showModal();
      if (matchMedia('(pointer:fine)').matches) search.focus({preventScroll:true});
      list.children[index]?.scrollIntoView({block: 'nearest'});
    }
    search.addEventListener('input', filter);
    search.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) list.querySelector('button:not([hidden])')?.click();
    });
    modal.addEventListener('click', e => {
      const rect = modal.getBoundingClientRect();
      if (e.target === modal && (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top || e.clientY > rect.bottom)) modal.close();
    });

    let visible, keys, frame, index, preferred, offset = 0;
    function refresh() {
      visible = targets.filter(el => !el.hidden);
      index = null;
      preferred = -1;
      if (topic) rail.replaceChildren(...visible.map(row));
      schedule();
    }
    // 读写分离，滚动时每帧至多定位一次，仅在跨节时更新标题。
    function measure() {
      const header = document.querySelector('.lab-site-header');
      const sticky = header && ['fixed','sticky'].includes(getComputedStyle(header).position);
      const height = sticky ? Math.ceil(header.getBoundingClientRect().height) : 0;
      host.style.setProperty('--rs-top', height + 'px');
      // 旧移动阅读页已给根节点预留了滚动内边距。用浏览器最终计算的
      // 两段偏移来定位，避免点击第 4 节后指示条仍停在第 3 节。
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(visible[0]).scrollMarginTop) || 0;
      offset = Math.max(height + bar.offsetHeight, margin) + padding + 10;
      schedule();
    }
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const page = document.documentElement;
        const range = page.scrollHeight - innerHeight;
        const pos = Math.min(1, Math.max(0, scrollY / Math.max(1, range)));
        const ends = visible.map(el => el.getBoundingClientRect().top);
        let active = root.matches('.cases-main') ? -1 : 0;
        for (let i = 0; i < ends.length; i++) {
          if (ends[i] <= offset && (i === 0 || Math.abs(ends[i] - ends[i - 1]) > 2)) active = i;
        }
        if (pos >= .99999 && range > 0) active = visible.length - 1;
        // 同一横排会有两篇文章，滚动位置相同时优先高亮读者主动选中的那篇。
        if (preferred >= 0 && (Math.abs(ends[preferred] - ends[active]) < 3 ||
            (pos >= .99999 && ends[preferred] >= 0 && ends[preferred] < innerHeight))) active = preferred;
        bar.style.setProperty('--rs-read', pos);
        if (index === active) return;
        rail.children[index]?.removeAttribute('aria-current');
        index = active;
        rail.children[index]?.setAttribute('aria-current', 'location');
        counter.textContent = index < 0 ? '共 ' + visible.length + ' 篇' : number(index) + ' / ' + visible.length;
        title.textContent = index < 0 ? '按标题、厂商或型号查找' : heading(visible[index]);
        previous.disabled = index <= 0;
        next.disabled = index === visible.length - 1;
      });
    }
    const observer = new MutationObserver(refresh);
    targets.filter(el => el.matches('.project-card')).forEach(el =>
      observer.observe(el, {attributes: true, attributeFilter: ['hidden']}));
    refresh();
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', schedule, {passive: true});
    document.addEventListener('toggle', schedule, true);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', schedule);
      document.removeEventListener('toggle', schedule, true);
      host.classList.remove('rs-indexed');
      host.style.removeProperty('--rs-top');
      nav.remove();
      modal.remove();
    };
  }

  // 三种场景使用对应的阶跃、跟踪和频率图标，不影响真实波形图。
  function prepareLab(main) {
    const paths = {
      pressure:'M2 24H19V5H50 M19 24C24 9 30 6 48 5',
      motion:'M2 17Q13 -10 25 15T50 12 M2 22Q13 1 25 17T50 16',
      frequency:'M2 15Q8 2 14 15T26 15T38 15T50 15 M2 15Q14 -7 26 15T50 15'
    };
    for (const e of main.querySelectorAll('[data-scenario] .scenario-glyph')) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox','0 0 52 30');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d',paths[e.parentElement.dataset.scenario]);
      svg.append(path);
      e.replaceChildren(svg);
    }
    const classics = main.querySelector('.simulation-classics');
    const more = element('details', 'rs-classics');
    more.append(element('summary', '', '经典算法快捷入口'));
    classics.before(more);
    more.append(classics);
    const compact = matchMedia('(max-width: 760px)');
    const adapt = () => {more.open = !compact.matches};
    adapt();
    if (compact.addEventListener) compact.addEventListener('change', adapt);
    else compact.addListener(adapt);
  }

  /** 在窄屏调节实验参数时，若原曲线已经滚出画面，短暂显示原画布的同步缩略图。
   * 嵌入实验只在本站同源外层挂载预览。禁止重新计算样本、生成新噪声或写入学习进度。
   */
  function setupScopes() {
    const chart = document.querySelector('#plot, #timeplot, #wave-chart');
    if (!(chart instanceof HTMLCanvasElement)) return;
    const embedded = document.documentElement.classList.contains('lab-embedded');
    if (!embedded && window !== window.top) return;
    const host = embedded ? window.parent : window;
    const mini = element('div', 'rs-mini');
    const canvas = element('canvas');
    mini.setAttribute('aria-hidden', 'true');
    mini.hidden = true;
    const caption = element('span', 'rs-mini-caption', '波形预览');
    mini.append(caption, canvas);
    host.document.body.append(mini);
    let timeout, frame;
    const hide = () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      mini.hidden = true;
    };
    document.addEventListener('input', event => {
      const input = event.target;
      if (!event.isTrusted || !input.matches('input[type=range]') || host.innerWidth > 900) return;
      const shift = embedded ? window.frameElement.getBoundingClientRect().top : 0;
      const rect = chart.getBoundingClientRect();
      if (rect.top + shift < host.innerHeight * .75 && rect.bottom + shift > host.innerHeight * .25) return hide();
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      // 选择远离手指的一侧。等现有引擎画完本次输入，再复制最终波形。
      mini.classList.toggle('rs-bottom', input.getBoundingClientRect().top + shift < host.innerHeight / 2);
      frame = requestAnimationFrame(() => {
        if (!chart.clientWidth || !chart.width || !chart.height) return;
        if (canvas.width !== chart.width) canvas.width = chart.width;
        if (canvas.height !== chart.height) canvas.height = chart.height;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(chart, 0, 0);
        // 复用实际控件旁的读数，保留 Hz、百分比等单位，避免重新推算实验参数。
        const label=input.labels?.[0];
        const sample=label?.querySelector('output') || input.closest('.field')?.querySelector('output');
        const name=label?.textContent.replace(sample?.textContent || '', '').trim();
        caption.textContent=name ? name+' · '+(sample?.textContent || input.value) : '波形预览';
        mini.hidden = false;
        timeout = setTimeout(hide, 1400);
      });
    });
    host.addEventListener('scroll', hide, {passive: true});
    window.addEventListener('pagehide', () => {
      hide();
      host.removeEventListener('scroll', hide);
      mini.remove();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        host.document.body.append(mini);
        host.addEventListener('scroll', hide, {passive: true});
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
