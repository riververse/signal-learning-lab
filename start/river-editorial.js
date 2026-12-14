/* 总封面仅请求公开目录，搜索在设备内完成。任一站不可用时仍能访问其静态入口。 */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  // 首页源码目录比发布路径少一级。直接打开本地文件时只修正跨站入口，
  // 在线预览与 GitHub Pages 保持相同的相对路径，不读取任何私人目录。
  const offline = location.protocol === 'file:';
  function localLink(href) {
    if (!offline || !/^(?:\.\.\/|\/(?!\/))/.test(href)) return href;
    const path = new URL(href,'https://riververse.github.io/signal-learning-lab/start/');
    if (!/^\/(signal-learning-lab|sensor-engineering-lab|hardware-learning-lab|ai-fieldnotes|mcu-software-lab|culinary-learning-lab|photography-learning-lab)\//.test(path.pathname)) return href;
    const root = new URL(decodeURIComponent(location.pathname).includes('/signal-learning-lab/start/')?'../../':'../',location.href);
    return new URL(path.pathname.slice(1)+(path.pathname.endsWith('/')?'index.html':'')+path.search+path.hash,root).href;
  }
  if(offline) for(const a of $$('a[href]')) a.setAttribute('href',localLink(a.getAttribute('href')));
  const menu = $('.hamburger');
  const mast = $('.mast');
  menu.hidden = false;
  mast.classList.add('enhanced');
  const switcher = $('.site-switch');
  const toggle = $('.site-toggle');
  const panel = $('#site-list');
  const siteTypes = new Map();
  // 卡片是站点类型、名称和入口的唯一来源。新增摄影等专栏时按其实际类型分组，
  // 同一类型只出现一次。没有内容的类型不生成导航入口。
  const groups = new Map();
  for (const card of $$('.shelf[data-site]')) {
    const kind = card.querySelector('.site-type').textContent.trim();
    const title = card.querySelector('strong').textContent.trim();
    siteTypes.set(card.dataset.site,kind);
    if (!groups.has(kind)) {
      const section = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = kind;
      section.append(name);
      panel.append(section);
      groups.set(kind,section);
    }
    const link = document.createElement('a');
    link.href = card.getAttribute('href');
    link.textContent = title;
    groups.get(kind).append(link);
  }
  $('.site-fallback').hidden = true;
  function showSites(on) {
    toggle.setAttribute('aria-expanded',String(on));
    panel.hidden = !on;
  }
  function showNav(on) {
    menu.setAttribute('aria-expanded', String(on));
    if (narrow.matches) showSites(on);
  }
  // 让窄屏的 Tab 顺序跟随实际阅读顺序。菜单在按钮之后，最后一项之后自然进入封面。
  const narrow = matchMedia('(max-width:820px)');
  const nav = $('#menu');
  function placeNav() {
    const focused = nav.contains(document.activeElement) ? document.activeElement : null;
    showNav(false);
    showSites(false);
    toggle.hidden = narrow.matches;
    if (narrow.matches) menu.after(nav);
    else $('.lookup').before(nav);
    if (focused) (narrow.matches ? menu : panel.contains(focused) ? toggle : focused).focus({preventScroll:true});
  }
  placeNav();
  narrow.addEventListener('change',placeNav);
  menu.addEventListener('click', e => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    showNav(opening);
    if (opening && !e.detail) $('#site-list a').focus();
  });
  toggle.addEventListener('click',()=>showSites(panel.hidden));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target) && (!switcher.contains(e.target) || e.target.closest('a'))) {
      showNav(false);
      showSites(false);
    }
  });
  mast.addEventListener('focusout', e => {
    if (!mast.contains(e.relatedTarget)) showNav(false);
    if (!narrow.matches && !switcher.contains(e.relatedTarget)) showSites(false);
  });
  mast.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      showNav(false); menu.focus();
    } else if (e.key === 'Escape' && !panel.hidden) {
      showSites(false); toggle.focus();
    } else if (e.key==='ArrowDown' && e.target===toggle) {
      e.preventDefault(); showSites(true); panel.querySelector('a').focus();
    }
  });

  const archive = $('#article-index');
  function navigate() {
    if (['#article-index','#sensor','#signal','#ai','#hardware','#mcu','#kitchen','#photo','#plan'].includes(location.hash)) {
      archive.open = true;
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  }
  addEventListener('hashchange',navigate);
  navigate();

  const search = $('#search');
  const input = $('#river-filter');
  const filters = $$('[data-filter]');
  const status = $('#river-filter-status');
  const viewport = $('.results');
  const results = $('.results ul');
  const more = $('.results .more');
  const labels = {signal:'信号',sensor:'传感器',ai:'AI 现场',hardware:'硬件',mcu:'MCU 软件',photo:'摄影',kitchen:'厨房',plan:'学习计划',knowledge:'天见其明'};
  const directory = new Map();
  const normalize = text => text.normalize('NFKC').trim().toLowerCase();
  const valid = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{1,100}$/.test(id);
  const byDate = (a,b) => b.date.localeCompare(a.date);
  let scope = 'all', matches = [], loading = false, started = false, incomplete = false;
  let restore = null;

  // 同一地址可能同时出现在推荐、目录和更新中。合并搜索词并优先保留有日期的标题。
  function register(group, href, title, date = '', keywords = '', exercise = '') {
    if (!title || typeof title !== 'string' || !href) return;
    href=localLink(href);
    // 目录内同一文档可能用绝对或相对路径指向，统一后再合并推荐与搜索。
    if (!href.startsWith('#') && location.protocol !== 'file:') {
      const dest = new URL(href,location.href);
      href = dest.pathname+dest.search+dest.hash;
    }
    // 同一周的基础题和分日题共用周锚点，分别索引才能直接打开命中的那一题。
    const key = exercise ? href+'@'+exercise : href;
    const previous = directory.get(key);
    const words = normalize([labels[group],siteTypes.get(group),title,keywords,previous?.words].join(' '));
    // 四站的发布和缓存刷新并不同步。较旧的索引只补搜索词，不覆盖较新的标题和日期。
    const newer=!!date&&date>=(previous?.date||'');
    directory.set(key,{href,exercise,group,words,title:newer?title:previous?.title||title,date:newer?date:previous?.date||''});
  }
  // 推荐与搜索共享地址处理，尤其是直接从本机打开首页的情况。
  document.addEventListener('river-questions',e=>{
    for(const item of e.detail){
      register(item.site,item.url,item.title,'',item.keywords);
      item.href=localLink(item.url);
    }
  });
  // 日更条目可按站点或学习计划检索，保留分站原有的三篇最近更新。
  document.addEventListener('river-daily',e=>{
    for(const {site,href,title,date,keywords,exercise} of e.detail) register(site,href,title,date,keywords,exercise);
    if(search.open)refresh(restore || position(document.activeElement));
  });
  // 新增站点时，即使还没有文章目录，也能按站名和类型搜到它的首页。
  for (const card of $$('.shelf[data-site]')) {
    const id = card.dataset.site;
    if (!Object.hasOwn(labels,id)) labels[id] = siteTypes.get(id);
    register(id,card.getAttribute('href'),card.querySelector('strong').textContent.trim());
  }
  for (const link of $$('[data-group] a, [data-feed] a')) {
    const list = link.closest('[data-group], [data-feed]');
    register(list.dataset.group || list.dataset.feed,link.getAttribute('href'),
      link.querySelector('span').textContent,link.querySelector('time')?.dateTime,link.closest('li')?.dataset.keywords);
  }
  const signalRoot = '/signal-learning-lab/';
  const sensorRoot = '/sensor-engineering-lab/';
  register('plan','#biss','BiSS-C · 从协议位流到 MCU 状态机','','帧结构 控制通信 SPI 桥接');
  register('plan','#biss-lab','第 3 周 · BiSS-C 帧与故障恢复实验','','CRC 校验 状态机 自动验证');
  register('sensor',sensorRoot+'encoder/magnetic.html#principle','多像素测磁与杂散磁场抑制','','差分 磁传感器 原理');
  register('sensor',sensorRoot+'encoder/magnetic.html#news','Melexis 多像素磁传感器的工程取舍','','MLX90396 MLX90429 行业前沿');
  for (const [topic,title] of Object.entries({
    spectrum:'频谱分析、窗与分辨率', 'filter-families':'巴特沃斯与切比雪夫',
    transfer:'传递函数',control:'自动控制与反馈',pll:'数字锁相环 PLL',
    'iir-fir':'IIR 与 FIR 的原理',kalman:'卡尔曼滤波原理与状态估计'
  })) register('signal',signalRoot+'knowledge.html?topic='+topic,title);
  register('signal',signalRoot+'hardware-filters.html','硬件与软件滤波');
  register('signal',signalRoot+'simulation.html','交互实验与统一波形模拟');
  register('signal',signalRoot+'next-learning.html','接着学与本机学习记录');
  register('signal',signalRoot+'#wave-lab','调波形 · 信号分解与合成','','慢波 抵消 周期 频率');
  register('signal',signalRoot+'#lesson-1','电子秤实验 · 分清信号和干扰','','振动 读数');
  register('signal',signalRoot+'#lesson-2','电子秤实验 · 用平均值滤波','','滑动平均 抖动');
  register('signal',signalRoot+'#lesson-3','电子秤实验 · 判断响应延迟','','滑动平均 响应时间');
  for (const [id,title] of Object.entries({
    error:'读数稳定与测量误差',driver:'信号驱动与输入负载',
    reference:'参考电压与读数',debug:'测量故障排查'
  })) register('sensor',sensorRoot+'#lesson/'+id,title);

  // 首屏不必解析数百篇正文。接近更新区或打开搜索后再请求，每个目录独立回退。
  async function read(url, asText = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(url,{signal:controller.signal,cache:'no-cache'});
      if (!response.ok) throw new Error('目录暂时不可用');
      return await (asText ? response.text() : response.json());
    } finally { clearTimeout(timer); }
  }

  // 首页源数据同时供专题、搜索与进度使用，无需再加载第二个站点。
  for (const week of $$('.weeks > li')) {
    const task = week.querySelector('h3').textContent;
    const number=week.id.split('-')[1];
    register('plan','#'+week.id,'第 '+number+' 周 · '+task,'','第'+number+'周 '+week.textContent);
  }
  for (const chapter of $$('.plan-chapter')) {
    register('plan','#'+chapter.id,chapter.querySelector('h2').textContent,'',chapter.textContent);
  }
  for (const item of window.LIBRARY.topics) {
    const address = 'note.html#topic/' + item.key;
    register('knowledge',address,item.label,'',[item.alias,item.summary,item.question].join(' '));
    item.points.forEach(([title,question,answer],i)=>{
      register('knowledge',address+'/'+i,title,'',[item.label,item.alias,question,answer].join(' '));
    });
  }

  // 传感器站早期条目为单引号对象，后续为 JSON。仅读取顶层目录字段，不执行远端脚本。
  function sensorEntries(raw) {
    const rows = [];
    const starts = [...raw.matchAll(/^ {2,4}(?:"id"|id):\s*['"]([a-z0-9-]+)['"]/gm)];
    for (const [i,match] of starts.entries()) {
      const header = raw.slice(match.index,Math.min(starts[i+1]?.index ?? raw.length, match.index+1800));
      const field = key => {
        const quoted = header.match(new RegExp('"'+key+'"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")'));
        if (quoted) return JSON.parse(quoted[1]);
        return header.match(new RegExp('\\b'+key+":\\s*'([^']*)'"))?.[1] || '';
      };
      rows.push({id:match[1],title:field('title'),date:field('verified'),keywords:field('subtitle')});
    }
    return rows;
  }
  const sources = [
    // 练习有稳定题号，没有新闻日期。可以在全站按场景查找，不挤掉实拍课的最近更新。
    ['photo',async()=> (await read('/photography-learning-lab/field-index.json')).map(row=>({
      id:row.id,title:row.title,keywords:row.keywords,practice:true,base:'/photography-learning-lab/#practice/'
    }))],
    // 三个新站只发布目录字段，地址限制在对应站点，以专题 ID 作为稳定锚点。
    ...Object.entries({mcu:'mcu-software-lab',photo:'photography-learning-lab',kitchen:'culinary-learning-lab'}).map(([id,folder])=>[
      id,async()=> (await read('/'+folder+'/updates.json')).map(row=>({...row,base:'/'+folder+'/#'}))
    ]),
    ['signal',async () => (await read(signalRoot+'engineering-cases.json')).cases.map(c =>
      ({...c,date:c.last_verified,base:signalRoot+'engineering-cases.html#',keywords:c.catalog_title}))],
    ['signal',async () => (await read(signalRoot+'exploration-catalog.json')).projects.filter(c => valid(c.category)).map(c =>
      ({...c,date:c.last_verified,base:signalRoot+'exploration.html?category='+c.category+'#'}))],
    ['sensor',async () => sensorEntries(await read(sensorRoot+'engineering-cases.js',true)).map(c =>
      ({...c,base:sensorRoot+'#case/'}))],
    ['hardware',async () => (await read('/hardware-learning-lab/updates.json')).map(c =>
      ({...c,base:'/hardware-learning-lab/#'}))],
    ['ai',async () => (await read('/ai-fieldnotes/content.json')).posts.map(c =>
      ({id:c.id,title:c.title,keywords:c.tags,date:c.verifiedAt || c.verified_date,base:'/ai-fieldnotes/#post/'}))]
  ];

  function showLatest(group) {
    const rows = [...directory.values()].filter(row => row.group===group && row.date && !row.href.startsWith('#daily-')).sort(byDate).slice(0,3);
    for (const list of $$('[data-feed="'+group+'"]')) {
      if (rows.length < 3 || list.contains(document.activeElement)) continue;
      // 数据没有变化时不重新创建链接，避免按下、抬起之间丢掉点击。
      if(rows.every((row,i)=>{
        const a=list.children[i]?.querySelector('a');
        return a?.getAttribute('href')===row.href&&a.querySelector('time')?.dateTime===row.date&&a.querySelector('span')?.textContent===row.title;
      }))continue;
      list.replaceChildren(...rows.map(row => {
        const li = document.createElement('li'), a = document.createElement('a');
        const text = document.createElement('span'), date = document.createElement('time');
        a.href = row.href;
        text.textContent = row.title;
        date.dateTime = row.date;
        date.textContent = row.date.slice(5).replace('-','/');
        a.append(text,date); li.append(a);
        return li;
      }));
    }
  }
  async function load() {
    if (started) return;
    if (offline) { started = true;return; }
    started = loading = true;
    // 每个站的一组目录到齐就更新该栏。信号站同时含案例和探索，两份都返回后只排序一次。
    const pending=new Map();
    for(const [group] of sources)pending.set(group,(pending.get(group)||0)+1);
    const states = await Promise.allSettled(sources.map(async ([group,get]) => {
      try {
        const entries = await get();
        let count = 0;
        for (const row of entries) {
          const practice=group==='photo'&&row.practice&&row.base==='/photography-learning-lab/#practice/';
          if (!valid(row.id) || !row.title || (!practice&&!/^\d{4}-\d{2}-\d{2}$/.test(row.date))) continue;
          register(group,row.base + row.id,row.title,practice?'':row.date,row.keywords);
          count++;
        }
        if (!count) throw new Error('目录格式有变');
      } finally {
        pending.set(group,pending.get(group)-1);
        if(!pending.get(group))showLatest(group);
      }
    }));
    loading = false;
    incomplete = states.some(state => state.status === 'rejected');
    // 目录慢于键盘操作时也要更新总数。保留已选文章的地址，避免排序后焦点落到别篇。
    if (search.open) refresh(restore || position(document.activeElement));
    restore = null;
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {observer.disconnect(); load();}
    }, {rootMargin:'180px'});
    observer.observe($('.latest'));
  } else load();

  const pageSize = 20;
  // 只给命中的标题片段上色。查询文本不拼入 HTML 或正则表达式，兼容代码符号与全角输入。
  function markedTitle(title,terms) {
    const label = document.createElement('span');
    const lower = title.normalize('NFKC').toLowerCase();
    if (!terms.length || lower.length !== title.length) {
      label.textContent = title;
      return label;
    }
    let cursor = 0;
    while (cursor < title.length) {
      let start = title.length, end = start;
      for (const word of terms) {
        const i = lower.indexOf(word,cursor);
        if (i !== -1 && (i < start || (i === start && i+word.length > end))) {
          start = i; end = i+word.length;
        }
      }
      label.append(title.slice(cursor,start));
      if (end > start) {
        const mark = document.createElement('mark');
        mark.textContent = title.slice(start,end);
        label.append(mark);
      }
      cursor = end;
    }
    return label;
  }
  const queryTerms = () => normalize(input.value).split(/\s+/).filter(Boolean);
  function renderUntil(limit) {
    const terms = queryTerms();
    const fragment = document.createDocumentFragment();
    for (const row of matches.slice(results.childElementCount,limit)) {
      const li = document.createElement('li'), a = document.createElement('a');
      const tag = document.createElement('span');
      tag.textContent = labels[row.group];
      a.className = row.group; a.href = row.href;
      if (row.exercise) a.dataset.exercise = row.exercise;
      a.append(tag,markedTitle(row.title,terms)); li.append(a); fragment.append(li);
    }
    results.append(fragment);
    more.hidden = results.childElementCount >= matches.length;
  }
  function focusResult(index) {
    const link = results.children[index]?.firstElementChild;
    if (!link) return;
    link.focus({preventScroll:true});
    link.scrollIntoView({behavior:'instant',block:'nearest'});
  }
  function appendPage() {
    const start = results.childElementCount;
    renderUntil(start+pageSize);
    focusResult(start);
  }
  function position(link) {
    return {scope, query:input.value, count:results.childElementCount, top:viewport.scrollTop,
      href:results.contains(link) ? link.getAttribute('href') : null,exercise:link?.dataset?.exercise};
  }
  function refresh(saved) {
    const terms = queryTerms();
    matches = [...directory.values()].filter(row => (scope === 'all' || scope === row.group)
      && terms.every(term => row.words.includes(term))).sort(byDate);
    filters.forEach(button => button.setAttribute('aria-pressed',String(scope === button.dataset.filter)));
    const index = saved?.href ? matches.findIndex(row => row.href === saved.href && row.exercise === (saved.exercise || '')) : -1;
    results.replaceChildren();
    viewport.setAttribute('aria-busy',String(loading));
    $('.clear').hidden = matches.length > 0 || loading;
    status.textContent = (matches.length ? '共 '+matches.length+' 个结果' : loading ? '正在查找' : '没有匹配的内容，试试更短的关键词')
      + (loading ? ' · 正在读取目录…' : incomplete ? ' · 部分目录暂不可用' : '');
    renderUntil(Math.max(pageSize, saved?.count || 0, Math.ceil((index+1)/pageSize)*pageSize));
    viewport.scrollTop = saved?.top || 0;
    if (index >= 0) focusResult(index);
  }
  // 软键盘出现时可视高度会小于布局高度，横屏还需把标题栏让给检索结果。
  function sizeSearch() {
    if (!search.open) return;
    const view = window.visualViewport;
    const resized = view && view.scale === 1;
    const height = resized ? view.height : innerHeight;
    search.style.setProperty('--usable',height+'px');
    search.style.setProperty('--offset',(resized ? view.offsetTop : 0)+'px');
    search.classList.toggle('short',height < 530);
  }
  window.visualViewport?.addEventListener('resize',sizeSearch);
  window.visualViewport?.addEventListener('scroll',sizeSearch);
  window.addEventListener('resize',sizeSearch);
  function openSearch(saved) {
    if (nav.contains(document.activeElement) && narrow.matches) menu.focus();
    showNav(false); load();
    if (saved) {
      scope = saved.scope; input.value = saved.query;
      if (loading) restore = saved;
    }
    search.showModal(); sizeSearch();
    refresh(saved);
    if (!saved) input.focus();
  }
  if (search.showModal) {
    $$('[data-find]').forEach(a => a.addEventListener('click',e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); scope = a.dataset.scope || 'all'; input.value=''; openSearch();
    }));
    document.addEventListener('keydown',e => {
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !e.target.closest('input,textarea,select,[contenteditable]') && !search.open && !e.isComposing && !e.altKey) {
        e.preventDefault(); openSearch();
      }
    });
    // 只在同一标签页进入文章时记录这次检索，后退时一次性取回。
    // 浏览器已缓存整个页面时，原生对话框、焦点和滚动条本身就会保留。
    results.addEventListener('click',e => {
      const link = e.target.closest('a');
      if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.getAttribute('href').startsWith('#')) {
        search.close();
        return;
      }
      history.replaceState({...history.state,riverSearch:position(link)},'');
    });
    addEventListener('pageshow',() => {
      const {riverSearch,...state} = history.state || {};
      if (!riverSearch) return;
      history.replaceState(state,'');
      if (!search.open && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') openSearch(riverSearch);
    });
  }
  search.addEventListener('close',() => {restore = null;});
  $('.close').addEventListener('click',() => search.close());
  // 浏览器会先用 Esc 清空 search 输入框。统一为关闭面板并保留检索词，中文组词期间交给输入法。
  input.addEventListener('keydown',e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      search.close();
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      // 手机点“搜索”收起键盘，选中首条结果。再次确认才进入正文。
      e.preventDefault();
      if (results.childElementCount) focusResult(0);
      else if (e.key === 'Enter') input.blur();
    }
  });
  results.addEventListener('keydown',e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const index = [...results.children].indexOf(e.target.closest('li'));
    if (index < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && !index) input.focus();
    else if (e.key === 'ArrowDown' && index+1 === results.childElementCount && !more.hidden) appendPage();
    else focusResult(index + (e.key === 'ArrowDown' ? 1 : -1));
  });
  search.addEventListener('click',e => {
    if (e.target !== search) return;
    const rect = search.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) search.close();
  });
  more.addEventListener('click',appendPage);
  $('.clear').addEventListener('click',() => {scope = 'all'; input.value = ''; refresh(); input.focus();});
  input.addEventListener('input',() => {restore = null; refresh();});
  filters.forEach(button => button.addEventListener('click',() => {
    if (scope === button.dataset.filter) return;
    restore = null; scope = button.dataset.filter; refresh();
  }));
})();
