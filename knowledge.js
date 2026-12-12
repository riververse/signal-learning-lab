(function () {
 'use strict';
 const titles = {'transforms':'三大变换','iir-fir':'IIR 与 FIR','kalman':'卡尔曼滤波','control':'自动控制','transfer':'传递函数','pll':'数字 PLL','spectrum':'频谱分析','filter-families':'巴特沃斯与切比雪夫'};
 const oldPressureIds = ['guide','guide-iir','guide-fir','guide-kalman','plot','legend','metrics','signal','sliders','noise','match','reset','download','code'];
 const file = location.pathname.split('/').pop() || 'index.html';
 function decodedHash() { try { return decodeURIComponent(location.hash.slice(1)); } catch (_) { return ''; } }
 const hash = decodedHash();
 if (file === 'index.html' && oldPressureIds.includes(hash)) {
  location.replace('pressure.html' + location.search + location.hash);
  return;
 }
 // 记录进入专题的那个链接在屏幕上的高度。期间若切换了原理和笔记、
 // 或者手机发生旋转，仍能按实际链接的位置回到目录中的同一行。
 function restoreMap(origin) {
  const links = [...document.querySelectorAll('#knowledge-map a.studio-topic')];
  const link = links.find(a => a.href === origin.href) ||
   links.find(a => new URL(a.href).searchParams.get('topic') === origin.topic);
  const node = link || document.getElementById('knowledge-map');
  if (!link) node.tabIndex = -1;
  const rect = node.getBoundingClientRect();
  const top = Math.max(12, Math.min(origin.top ?? innerHeight / 3, innerHeight - rect.height - 12));
  window.scrollTo({top:scrollY + rect.top - top, behavior:'instant'});
  node.focus({preventScroll:true});
 }
 // 同一份文档包含入门、目录和原理正文。一次只显示当前任务，原来的专题链接
 // 与实验锚点仍能直达。已有课程页指向 knowledge.html 时优先打开专题目录。
 const screens = {
  'course-title': ['.course-start', '读懂波形，学会滤波'],
  'knowledge-map': ['#knowledge-map', '专题目录'],
  'wave-lab': ['.wave-background', '信号的分解与合成'],
  'continue': ['.course-return, #continue, .river-context, .river-frontier', '复习与学习记录'],
  'references': ['.course-return, .river-field, div.wrap', '更多实验与参考资料']
 };
 const overview = document.getElementById('knowledge-overview');
 function isScreen(key) {
  return Object.hasOwn(screens,key) || /^lesson-[123]$/.test(key);
 }
 function selectScreen(key, target) {
  const fallback = location.pathname.endsWith('/knowledge.html') ? 'knowledge-map' : 'course-title';
  if (!isScreen(key)) {
   // 收藏的旧锚点（例如实验里的幅度滑杆）应展开它所属的整页。
   const match = target && Object.keys(screens).find(k => target.closest(screens[k][0]) && overview.contains(target));
   key = match || fallback;
  }
  const [selector, title] = screens[key] || ['.course-reader', '电子秤实验'];
  for (const section of overview.children) section.hidden = !section.matches(selector);
  overview.dataset.screen = key;
  return title;
 }
 function render(moveFocus, origin) {
  const params = new URLSearchParams(location.search);
  let topic = params.get('topic');
  if (topic === 'fourier') topic = 'transforms';
  const view = params.get('view') === 'notes' ? 'notes' : 'principles';
  const target = document.getElementById(decodedHash());
  if (!titles[topic] && target) topic = target.closest('[data-topic]')?.dataset.topic;
  const valid = Object.hasOwn(titles,topic);
  overview.hidden = valid;
  const page = valid ? titles[topic] + ' · ' + (view === 'notes' ? '学习笔记' : '原理')
                     : selectScreen(decodedHash(), target);
  const mapLink = document.querySelector('.studio-nav a[href^="knowledge.html"]');
  if (mapLink) {
   if (valid || overview.dataset.screen === 'knowledge-map') mapLink.setAttribute('aria-current','page');
   else mapLink.removeAttribute('aria-current');
  }
  document.querySelectorAll('.topic-panel').forEach(function (panel) {
   const active = valid && panel.dataset.topic === topic;
   panel.hidden = !active;
   panel.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== view; });
   panel.querySelectorAll('[data-topic-view]').forEach(function(a) {
    if (a.dataset.topicView === view) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
   });
  });
  document.body.dataset.learningTopic = valid ? topic : '';
  document.title = page + ' · RIVER 信号实验室';
  document.dispatchEvent(new CustomEvent('learning-topic-change',{detail:{topic:valid?topic:null}}));
  if (!valid && origin) {
   return restoreMap(origin);
  } else if (moveFocus && !valid && target?.id === 'wave-lab') {
   // 进入合成实验时，尽量让题目、图形和调节键同屏。屏幕过矮则从题目开始。
   const top = scrollY + target.getBoundingClientRect().top;
   const action = target.querySelector('.wave-step') || target;
   const bottom = scrollY + action.getBoundingClientRect().bottom;
   target.focus({preventScroll:true});
   window.scrollTo({top:Math.max(0,Math.min(top-12,bottom+28-innerHeight)),behavior:'instant'});
   return;
  } else if (moveFocus && (!target || (!valid && isScreen(decodedHash())))) {
   const heading = valid ? document.querySelector('#topic-' + topic + ' h1') :
     overview.querySelector(':scope > :not([hidden]) :is(h1,h2)') || overview;
   heading.tabIndex = -1; heading.focus({preventScroll:true});
   window.scrollTo({top:0,behavior:'instant'});
   return;
  }
  // 浏览器前进后退时使用自身保存的位置，避免二次定位到旧锚点。
  if (moveFocus && target && !target.closest('[hidden]')) {
   if (!target.matches('a,button,input,[tabindex]')) target.tabIndex = -1;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'start'});
  }
 }
 document.addEventListener('click', function(event) {
  const link = event.target.closest('a[href]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  const url = new URL(link.href,location.href);
  // 跳读链接只移动键盘焦点，不能覆盖当前实验在地址栏里的课次。
  if (link.matches('.studio-skip') && url.hash === '#main-content') {
   event.preventDefault();
   const main = document.getElementById('main-content');
   main.tabIndex = -1;
   main.focus({preventScroll:true});
   main.scrollIntoView({block:'start'});
   return;
  }
  // 只接管本目录的两个知识页。总封面 start/index.html 也叫 index.html，需让浏览器正常打开。
  if (url.origin !== location.origin || !['./','knowledge.html','index.html'].some(name => url.pathname === new URL(name, location.href).pathname)) return;
  if (url.hash && oldPressureIds.includes(url.hash.slice(1))) return;
  // 同页锚点由浏览器处理，保留原生的焦点和前进后退行为。
  if (url.hash && url.pathname===location.pathname && url.search===location.search && !isScreen(url.hash.slice(1))) return;
  event.preventDefault();
  const state = {...history.state};
  const topic = document.body.dataset.learningTopic;
  if (link.matches('#knowledge-map a.studio-topic')) {
   state.riverMap = {href:url.href, top:link.getBoundingClientRect().top};
  }
  const back = topic && link.matches('.back-to-map');
  const origin = back ? state.riverMap || {topic} : null;
  if (back || link.closest('.studio-nav')) url.hash = 'knowledge-map';
  if (!url.searchParams.has('topic')) delete state.riverMap;
  if (url.href !== location.href) history.pushState(state,'',url.href);
  render(true, origin);
 });
 window.addEventListener('popstate',() => render(false));
 render(false);
})();
