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
  const engine = window.RiverSearch;
  const normalize = text => text.normalize('NFKC').trim().toLowerCase();
  const valid = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{1,100}$/.test(id);
  const byDate = (a,b) => b.date.localeCompare(a.date);
  let scope = 'all', matches = [], loading = false, started = false, incomplete = false;
  let restore = null;

  // 同一地址可能同时出现在推荐、目录和更新中。合并搜索词并优先保留有日期的标题。
  function register(group, href, title, date = '', keywords = '', exercise = '', context = [], kind = '') {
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
    const words = normalize([labels[group],siteTypes.get(group),title,keywords,kind,previous?.words].join(' '));
    // 各站的发布和缓存刷新并不同步。较旧的索引只补搜索词，不覆盖较新的标题和日期。
    const newer=!!date&&date>=(previous?.date||'');
    const canonical=!!kind||(!previous?.kind&&newer);
    const row={href,exercise,group,words,kind:kind||previous?.kind||'',
      title:canonical?title:previous?.title||title,date:newer?date:previous?.date||''};
    row.record=engine?.prepare(row,context,previous?.record);
    directory.set(key,row);
  }
  // 推荐与搜索共享地址处理，尤其是直接从本机打开首页的情况。
  document.addEventListener('river-questions',e=>{
    for(const item of e.detail){
      register(item.site,item.url,item.title,'',item.keywords,'',[item.scene,item.reason,item.step]);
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

  // 只读取离线副本里的公开目录字段，避免为检索展开正文或初始化实验。
  // 同一问题既可读也能动手，按两个真实目标分别注册，旧问题继续作为检索词。
  function addReading(){
    const index=window.RiverReadingIndex,methods=window.RiverMethodPath;
    const mcu=(anchor,...args)=>register('mcu','/mcu-software-lab/'+anchor,...args);
    for(const a of index?.items||[]){
      mcu('#read-'+a.id,a.title,a.date,[a.topic,a.method,...a.aliases].join(' '),'',a.summary,
        a.kind==='专栏'?'文章':a.kind);
    }
    for(const g of index?.cases||[]){
      const number=String(g.index+1).padStart(2,'0');
      for(const id of g.ids){
        const unit=methods.units[id];
        const title=g.title.startsWith(unit.name)?g.title:unit.name+' · '+g.title;
        const first=id===g.key, type=id===111||id===507?'实验':'案例 '+number;
        mcu('#way-'+id,title,'',[id,'案例'+number,'案例 '+number,first?g.question:'',first?g.software:'',unit.name,unit.language].join(' '),
          '',[first?g.question:'',methods.practice[g.key],unit.problem],type);
      }
    }
    // 理论专题与推演仍使用各自旧地址。双击本机文件也能直接检索，无需读取跨站 JSON。
    if(window.RiverTheoryPath&&window.RiverSoftwareGuide){
      for(const row of RiverTheoryPath.order(RiverSoftwareGuide)){
        mcu('#cs-'+row.id,row.title,'',[row.subtitle,row.section,row.question,'Python'].join(' '),
          '',[row.caseText,row.hook,row.step],row.id==='priority'?'实验':'原理');
      }
    }
    for(const [id,model] of Object.entries(window.RiverDepth||{})){
      mcu('#proof-'+id,model.title,'',[model.question,id==='rta'?'RTA':'','C11'].join(' '),
        '',model.lead,'系统推演');
    }
    for(const link of $$('#mcu a[href]')){
      const id=link.hash.slice(1);
      if(!/^(arena|dma|reclaim|clock|isolate|replay|check|logical|budget|lab)$/.test(id))continue;
      mcu(link.hash,link.querySelector('span').textContent,'',id==='dma'?'DMA 双缓冲 指针 快照':'','',[],'工程实验');
    }
    for(const a of window.RiverLessonReading?.items||[]){
      const [,week,day]=a.id.split('-');
      register('plan','#read-'+a.id,a.title,'',[a.topic,'第'+week+'周',...(a.aliases||[]),RiverCourse[week-1]?.days[day-1]?.title].join(' '),
        '',a.summary,'短读');
    }
  }
  if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',addReading,{once:true});
  else addReading();
  // 补充没有独立更新时间的实验锚点，不将静态专题当作新闻。
  register('sensor','#speed-trail','五站联合排查 · 编码器匀速旋转，为什么转速周期性波动？','','匀速转 速度波动 测速抖动 速度纹波','','从机械偏心查到滤波、频谱、时间戳和日志，用同一个问题串联五站。');
  register('sensor',sensorRoot+'encoder/#ripple','明明匀速转，为什么算出的速度周期性波动？','','编码器 机械偏心 正余弦 增益失配 一次谐波 二倍频','','按转角对齐速度纹波，分辨不同误差留下的周期。');
  register('ai','/ai-fieldnotes/#workbench','AI 工程方法精选','','智能体 工作流 离线工具 嵌入式 日志 漏采');
  register('photo','/photography-learning-lab/#compose','摄影作品拆解与构图训练','','裁剪 视觉动线 光影 同场景对照');
  for(const [anchor,label,words] of [
    ['sample','信号与采样','采样频率'],['complex','复数','相位'],['fourier','傅里叶变换','频谱分析 转速周期性波动 编码器'],
    ['laplace','拉普拉斯变换','连续系统'],['z-transform','Z 变换','离散系统'],['filter','数字滤波','滤波器'],
    ['state','状态空间','状态变量'],['kalman','卡尔曼滤波','状态估计'],['pll','锁相环','相位跟踪'],
    ['measure','测量算法','传感器']
  ]) register('signal',signalRoot+'math-path.html#'+anchor,'数学路线 · '+label,'',words);
  for(const [anchor,label,words] of [
    ['teton','三座山，先看到哪一座？','视觉重心 山峰'],['lake','倒影值得留一半画面吗？','湖面 倒影 对称'],
    ['range','云占了大半幅，山还醒目吗？','留白'],['sunset','留多少黑，暮色才有纵深？','剪影 前景'],
    ['bee','一朵花里，怎样看见一只蜂？','微距']
  ]) register('photo','/photography-learning-lab/#compose/'+anchor,label,'',words+' 摄影作品拆解 构图训练','','拖动照片裁剪，观察光线和视觉动线，对比同场景的两种取景。');
  register('plan','#td-profile','能力档案 · 我能独立完成哪些实验？','','掌握程度 实践记录 复习 学习进度 待解决 自测 实测 追问','','按最近 90 天或全部时间查阅本机记录，区分看懂、独立完成与实际验证。');
  register('plan','#biss','BiSS-C · 从协议位流到 MCU 状态机','','帧结构 控制通信 SPI 桥接');
  register('plan','#biss-lab','原练习 3 · BiSS-C 帧与故障恢复实验','','CRC 校验 状态机 自动验证');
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
    register('plan','#'+week.id,'原练习 '+number+' · '+task,'','原练习'+number+' '+week.textContent);
  }
  // 只收录公开题目，不读取用户完成记录、复盘表单或本机项目笔记。
  window.RiverCourse.forEach((w,i)=>register('plan','#course-'+(i+1),'第 '+(i+1)+' 周 · '+w.title,'',
    ['第'+(i+1)+'周',w.goal,w.output,...w.days.map(d=>d.title),RiverBoard.weeks[i].task].join(' ')));
  // 搜到“Python 查缺行”等课内问题时，直接进入当天，不让读者再翻一次课表。
  document.querySelectorAll('.w1-day').forEach(a=>{
    const [,week,day]=a.hash.split('-');
    const task=RiverCourse[week-1].days[day-1];
    register('plan',a.hash,'第 '+week+' 周 · '+a.querySelector('small').textContent+' '+a.querySelector('strong').textContent,'',
      [task.title,document.querySelector(a.hash+' summary strong').textContent,week==='1'?'第一周 Python 随课脚本':''].join(' '));
  });
  // 直接落到工具页，能力检索仅使用课程数据，不从已挂载的个人复盘区取词。
  register('plan','#python-environment','Windows 离线练习包 · Python 环境与下载来源','','自动化测试 安装 便携包 版本 校验值 下载 Python');
  register('plan','#python-compare','同样相隔 500 微秒，怎么用帧号判断缺口？','','缺行 对照实验 时间戳 帧号 采样');
  register('plan','#py-signal','Python 信号分析 · 从采样检查到滤波验收','','信号处理手册 离线读本 FFT 频谱 采样日志 CSV NumPy SciPy 滑动平均 延迟 板端比对');
  for(const [pkg,g] of Object.entries(window.RiverPythonGuide)){
    const id='py-'+pkg.toLowerCase(),panel=document.getElementById(id);
    register('plan','#'+id,panel.dataset.studyTitle.split(' · ')[0]+' · '+panel.querySelector('h3').textContent,'',
      [g.type,g.stage,g.choice,panel.querySelector('.pw-method strong').textContent,...g.skills.flat()].join(' '),'',[g.purpose,g.choice,g.next,g.transfer]);
  }
  register('plan','#freshness','校验通过的位置为什么还是过期了？','','CRC 时间戳 数据年龄 转速 迟到 乱序 回放 Python');
  for(const [id,title,keys] of [
    ['timer','取消的定时器，怎么又执行了？','消息队列 重试 版本 取消 回绕'],
    ['journal','掉电重启，日志从哪一条接着写？','FatFs 去重 断写 数据恢复'],
    ['port','换一块板，驱动还值得封装吗？','桥接 预算 突发 跨平台'],
    ['wake','设备醒了，读数也更新了吗？','唤醒 旧缓存 首帧 采样'],
    ['dma','把一次错帧缩成可复现的四步','DMA 数据覆盖 双缓冲 差分调试 确定性回放'],
    ['perf','平均快了，固件就能交付吗？','DWT ITM RTT ETM J-Link AI 性能瓶颈 自动回归'],
    ['vibration','均方根相同，怎样识别异常振动？','频谱 特征提取 机器学习 分类 端侧 AI'],
    ['control','反馈晚到，原来的 PI 还合适吗？','速度 反馈延迟 控制器 整定']
  ])register('plan','#confluence-'+id,'百川汇流 · '+title,'',keys+' 工程实践');
  register('plan','#method-book','我的方法手册','','十二周 方法论 学习路线 实践记录 工程验证');
  for (const chapter of $$('.plan-chapter:not(#weeks):not(#classic):not(#method-book)')) {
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
      rows.push({id:match[1],title:field('title'),date:field('verified'),keywords:field('subtitle'),
        context:[field('question'),field('summary'),field('conditions')]});
    }
    return rows;
  }
  const sources = [
    // 练习有稳定题号，没有新闻日期。可以在全站按场景查找，不挤掉实拍课的最近更新。
    ['photo',async()=> (await read('/photography-learning-lab/field-index.json')).map(row=>({
      id:row.id,title:row.title,context:row.keywords,practice:true,base:'/photography-learning-lab/#practice/'
    }))],
    // 三个新站只发布目录字段，地址限制在对应站点，以专题 ID 作为稳定锚点。
    ...Object.entries({mcu:'mcu-software-lab',photo:'photography-learning-lab',kitchen:'culinary-learning-lab'}).map(([id,folder])=>[
      id,async()=> (await read('/'+folder+'/updates.json')).map(row=>({...row,base:'/'+folder+'/#'}))
    ]),
    ['signal',async () => (await read(signalRoot+'engineering-cases.json')).cases.map(c =>
      ({...c,date:c.last_verified,base:signalRoot+'engineering-cases.html#',keywords:c.catalog_title,
        context:[c.subtitle,c.problem,c.first_step,c.chain]}))],
    ['signal',async () => (await read(signalRoot+'exploration-catalog.json')).projects.filter(c => valid(c.category)).map(c =>
      ({...c,date:c.last_verified,base:signalRoot+'exploration.html?category='+c.category+'#',
        context:[c.application,c.first_step,c.chain]}))],
    ['sensor',async () => sensorEntries(await read(sensorRoot+'engineering-cases.js',true)).map(c =>
      ({...c,base:sensorRoot+'#case/'}))],
    ['hardware',async () => (await read('/hardware-learning-lab/updates.json')).map(c =>
      ({...c,base:'/hardware-learning-lab/#'}))],
    ['ai',async () => (await read('/ai-fieldnotes/content.json')).posts.map(c =>
      ({id:c.id,title:c.title,keywords:c.tags,date:c.verifiedAt || c.verified_date,base:'/ai-fieldnotes/#post/',
        context:[c.dek,c.summary,c.paragraphs,c.takeaways]}))]
  ];

  function showLatest(group) {
    // 软件方法组共享一个问题，更新栏只列一次。搜索仍能精确打开组内每种方法。
    const rows = [...directory.values()].filter(row => {
      if(row.group!==group||!row.date||row.href.startsWith('#daily-'))return false;
      const id=Number(row.href.match(/#way-(\d+)$/)?.[1]);
      return !id||!window.RiverMethodPath||RiverMethodPath.lookup(id)?.key===id;
    }).sort(byDate).slice(0,3);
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
    let pendingFrame;
    for(const [group] of sources)pending.set(group,(pending.get(group)||0)+1);
    const states = await Promise.allSettled(sources.map(async ([group,get]) => {
      try {
        const entries = await get();
        let count = 0;
        for (const row of entries) {
          const practice=group==='photo'&&row.practice&&row.base==='/photography-learning-lab/#practice/';
          const chain=group==='hardware'&&row.id==='chain/ripple';
          if ((!valid(row.id)&&!chain) || !row.title || (!practice&&!/^\d{4}-\d{2}-\d{2}$/.test(row.date))) continue;
          // 软件案例和选读已随首页发布。跨站旧缓存中同一案例的每个子项都带了
          // 全部方法名，直接并入会让“桥接模式”错误地指向同组的依赖注入实验。
          if(group==='mcu'&&/^(read-|way-)/.test(row.id)&&directory.get(row.base+row.id)?.kind){
            count++;
            continue;
          }
          register(group,row.base + row.id,row.title,practice?'':row.date,row.keywords,'',row.context);
          count++;
        }
        if (!count) throw new Error('目录格式有变');
      } finally {
        pending.set(group,pending.get(group)-1);
        if(!pending.get(group))showLatest(group);
        // 某个站点慢时，已返回的结果仍可点击。逐帧合并相邻的请求，避免目录乱序完成时
        // 重排已选定的链接；回退恢复仍等所有来源返回，才能还原确切的滚动和选中位置。
        if(!pendingFrame && search.open) pendingFrame=requestAnimationFrame(()=>{
          pendingFrame=0;
          if(loading && !restore && search.open && input.value.trim() && document.activeElement===input && !viewport.scrollTop) refresh();
        });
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
  // 引擎加载失败时保留原本的关键词搜索，站点过滤与键盘导航仍可使用。
  let query, outside=0, composing=false;
  function renderUntil(limit) {
    const terms = query.marks;
    const fragment = document.createDocumentFragment();
    for (const row of matches.slice(results.childElementCount,limit)) {
      const li = document.createElement('li'), a = document.createElement('a');
      const tag = document.createElement('span');
      tag.textContent = labels[row.group];
      if(row.kind){
        const type=document.createElement('small');
        type.className='matched-kind';
        type.textContent=row.kind;
        tag.append(type);
      }
      a.className = row.group; a.href = row.href;
      if (row.exercise) a.dataset.exercise = row.exercise;
      const original=row.href.startsWith('#read-')&&window.RiverDesktopBook?.handles(row.href);
      if (row.section||original) {
        // 由站内搜索自己保存返回现场。明确指定当前页，避免普通文章路由先处理链接。
        a.target = '_self';
        const [lesson,section]=original?row.href.slice(6).split('--'):[row.lesson,row.section];
        a.dataset.rbLesson = lesson;
        a.dataset.rbSection = section||'';
      }
      const title=markedTitle(row.title,terms);
      const summary=query.text&&['文章','短读'].includes(row.kind)?row.record?.excerpts[0]:'';
      const snippet=row.snippet||engine?.excerpt(row.record,query)||summary;
      if(snippet) {
        const detail=document.createElement('small');
        detail.className='matched-context';
        detail.append(markedTitle(snippet,terms));
        title.append(detail);
      }
      a.append(tag,title); li.append(a); fragment.append(li);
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
  /** 正式小节由共用目录索引，保留其对别名、术语、课号的排序。
   * 只为当前关键词增加前三个入口。空查询、方法编号和七个站点原有目录照旧。 */
  function addChapters(ranked) {
    const core=window.RiverReaderCore,word=input.value.trim();
    if(!word||!core?.search||!window.RiverDesktopBook)return;
    let count=0;
    for(const hit of core.search(word)){
      const {lessonId,sectionId,title,path,context}=hit;
      const group=core.lesson(lessonId)?.week?'plan':'mcu';
      if(scope!=='all'&&scope!==group)continue;
      const href='#book-'+lessonId+'--'+sectionId;
      if(!window.RiverDesktopBook.handles(href))continue;
      const row={group,title,href,kind:'课文小节',date:'',exercise:'',
        lesson:lessonId,section:sectionId,snippet:[path,context].filter(Boolean).join('　')};
      // 逐字命中的小节排在普通关联条目前。原有工具名和专题名仍可直接命中。
      const weight=normalize(title)===normalize(word)?154:count?56-count:121;
      ranked.push({row,weight});
      if(++count===3)break;
    }
  }
  function refresh(saved) {
    if(composing)return;
    query=engine?.parse(input.value)||{marks:normalize(input.value).split(/\s+/).filter(Boolean)};
    const ranked=[];
    // 软件目录和全站搜索共用知识名、旧问题与编号解析。按序号查第 1 组，
    // 不应串到含“01”的方法 201。其余站点仍用原来的中文分词和同义词。
    const library=window.RiverReadingIndex;
    const useLibrary=library&&(scope==='all'||scope==='mcu')&&/[a-z0-9\u3400-\u9fff]/i.test(query.text||'');
    const extra=new Map();
    const ordinal=useLibrary&&/^(?:第|案例|组合案例|方法|way)?\s*-?\s*(\d{1,4})(?:组|号)?$/.exec(query.text);
    if(useLibrary){
      const hits=library.search(query.text);
      for(const [i,item] of hits.entries())extra.set(item.href,ordinal?160:!i?80:1);
      if(ordinal){
        const method='#way-'+Number(ordinal[1]);
        if(library.resolve(method))extra.set(method,158);
        else for(const g of library.searchCases(query.text))extra.set('#way-'+g.key,162);
      }else{
        // 精确命中旧问题、方法名或缩写时，让解释和它的原实验挨在一起。
        // 仅靠宽泛上下文关联的结果不加权，以免抢走其他分站的同名专题。
        const first=hits[0];
        if(first&&[first.title,...first.aliases].some(text=>normalize(text)===query.text)){
          extra.set(first.href,142);
          if(first.lab)extra.set(first.lab,137);
        }
      }
    }
    outside=0;
    for(const row of directory.values()) {
      const hash=row.href.slice(row.href.lastIndexOf('#'));
      const boost=row.group==='mcu'?extra.get(hash):0;
      if(ordinal&&extra.size&&row.group==='mcu'&&!boost)continue;
      const weight=Math.max(boost||-1,engine?engine.score(row.record,query):(query.marks.every(term=>row.words.includes(term))?0:-1));
      if(weight<0) continue;
      if(scope!=='all'&&scope!==row.group) {outside++;continue;}
      // 精确输入库名时，先打开该工具的教学页。只在标题中提过它的旧周次仍留在结果里。
      const exactPackage=query.text && row.href==='#py-'+query.text;
      // 单独查术语时，中文全称和缩写都优先命中对应专题。复合问题仍使用完整相关性排序。
      const anchor=row.href.split('#')[1];
      const exactSubject=query.text && (anchor===query.text||
        (query.terms?.length===1&&query.terms[0].includes(anchor)));
      const reading=query.text&&row.kind==='文章'&&!ordinal;
      ranked.push({weight:weight+(exactPackage||exactSubject?100:reading?12:0),row});
    }
    if(!ordinal)addChapters(ranked);
    matches=ranked.sort((a,b)=>b.weight-a.weight||byDate(a.row,b.row)).map(item=>item.row);
    filters.forEach(button => button.setAttribute('aria-pressed',String(scope === button.dataset.filter)));
    const index = saved?.href ? matches.findIndex(row => row.href === saved.href && row.exercise === (saved.exercise || '')) : -1;
    results.replaceChildren();
    viewport.setAttribute('aria-busy',String(loading));
    $('.clear').hidden = matches.length > 0 || loading;
    $('.clear').textContent=outside?'保留搜索词，查看全部 '+outside+' 个结果':'清除筛选';
    status.textContent = (matches.length ? '共 '+matches.length+' 个结果' : loading ? '正在查找' :
        outside?labels[scope]+'暂无匹配，其他栏目有相关内容':'没有匹配的内容，试试更短的关键词')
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
      if(document.body.classList.contains('rb-reading'))return;
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !e.target.closest('input,textarea,select,[contenteditable]') && !search.open && !e.isComposing && !e.altKey) {
        e.preventDefault(); openSearch();
      }
    });
    // 只在同一标签页进入文章时记录这次检索，后退时一次性取回。
    // 浏览器已缓存整个页面时，原生对话框、焦点和滚动条本身就会保留。
    results.addEventListener('click',e => {
      const link = e.target.closest('a');
      if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if(link.dataset.rbLesson) {
        // 查阅现场只存在当前标签页的回调里。链接和主线记录都不包含检索内容。
        const saved=position(link);
        e.preventDefault();
        search.close();
        const returnTo=()=>{if(!search.open)openSearch(saved)};
        if(!window.RiverDesktopBook.open(link.dataset.rbLesson,link.dataset.rbSection,{temporary:true,returnTo}))returnTo();
        return;
      }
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
  search.addEventListener('close',() => {restore = null;composing=false;});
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
  $('.clear').addEventListener('click',() => {scope = 'all'; if(!outside)input.value = ''; refresh(); input.focus();});
  input.addEventListener('compositionstart',()=>{composing=true});
  input.addEventListener('compositionend',()=>{composing=false;restore=null;refresh()});
  input.addEventListener('input',e => {if(!e.isComposing){restore=null;refresh()}});
  filters.forEach(button => button.addEventListener('click',() => {
    if (scope === button.dataset.filter) return;
    restore = null; scope = button.dataset.filter; refresh();
  }));
})();
