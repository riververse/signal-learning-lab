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
  'encoder-speed': ['#encoder-speed', '编码器测速与相位解绕'],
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
 // 先完成路由和焦点恢复，再沿点击入口衔接内容。旧页面只提供几何起点，
 // 不复制交互控件，快速前后切换时取消上一轮的动画与临时图层。
 const calm=window.matchMedia('(prefers-reduced-motion: reduce)');
 let flights=[];
 let waveMoving=false;
 function stopFlights(){
  flights.forEach(a=>a.cancel());
  flights=[];
  waveMoving=false;
  document.querySelector('.course-trace-transition')?.remove();
 }
 function play(node,keys,duration,delay=0){
  if(!node)return;
  const a=node.animate(keys,{duration,delay,easing:'cubic-bezier(.25,.78,.29,1)',fill:'backwards'});
  flights.push(a);
  return a;
 }
 // 首页和整页实验共享一条真实的合成线。只在两者之间采集绘图区边界，
 // 排除两侧的文字、刻度与留白，否则手机上 125 ms 的光标会错开一截。
 function waveOrigin(from,to){
  if(calm.matches || document.hidden || overview.hidden ||
     !((from==='course-title' && to==='wave-lab') || (from==='wave-lab' && to==='course-title')))return null;
  const line=overview.querySelector('.mix-sum');
  if(!line)return null;
  const rect=line.getBoundingClientRect();
  if(!rect.width || !rect.height || rect.bottom<0 || rect.top>innerHeight)return null;
  const plate=overview.querySelector('.wave-engraving');
  return {rect,plate:plate && getComputedStyle(plate).opacity==='1'?plate.getBoundingClientRect():null};
 }
 /** 路由已就位、图表已按新尺寸重画后执行。临时层只带合成线和选中点，坐标来自
  * 新图的绘图区，起止两端映射到同一采样范围。控件、焦点和数据始终归真实页面所有。
  */
 function carryWave(origin,screen){
  const sum=overview.querySelector('.mix-sum');
  const to=sum?.getBoundingClientRect();
  if(!to?.width || !to.height || to.top>=innerHeight || to.bottom<=0)return false;
  const svg=sum.ownerSVGElement, bounds=sum.getBBox();
  const layer=document.createElementNS(svg.namespaceURI,'svg');
  layer.classList.add('course-trace-transition');
  layer.setAttribute('aria-hidden','true');
  layer.setAttribute('viewBox',[bounds.x,bounds.y,bounds.width,bounds.height].join(' '));
  layer.setAttribute('preserveAspectRatio','none');
  Object.assign(layer.style,{position:'fixed',pointerEvents:'none',zIndex:8,overflow:'visible',
    transformOrigin:'0 0',left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
  const trace=sum.cloneNode(false);
  trace.setAttribute('vector-effect','non-scaling-stroke');
  const dot=svg.querySelector('.mix-marker circle:last-child').cloneNode(false);
  dot.setAttribute('transform',svg.querySelector('.mix-marker').getAttribute('transform'));
  layer.append(svg.querySelector('.mix-fill').cloneNode(false),trace,dot);
  document.body.append(layer);
  waveMoving=true;
  const shift=(a,b)=>'translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')';
  const moving=layer.animate([{transform:shift(origin.rect,to)},{transform:'none'}],
    {duration:550,easing:'cubic-bezier(.32,.06,.2,1)'});
  moving.onfinish=()=>{layer.remove();waveMoving=false};
  flights.push(moving);
  const entering=screen==='wave-lab';
  const sourceColor=entering?'#a64a28':'#182947', finalColor=sum.getAttribute('stroke');
  play(trace,[{stroke:sourceColor},{stroke:finalColor}],500);
  play(dot,[{fill:sourceColor},{fill:finalColor}],500);
  // 图线落稳时补齐网格、分量和读数。上方曲面沿自己的边界移动，文字不参与缩放。
  play(svg,[{opacity:0},{opacity:1}],235,350);
  const plate=overview.querySelector('.wave-engraving');
  const frame=plate?.getBoundingClientRect();
  if(origin.plate?.width && frame?.width && getComputedStyle(plate).opacity==='1'){
   play(plate,[{transformOrigin:'0 0',transform:shift(origin.plate,frame)},{transformOrigin:'0 0',transform:'none'}],530);
  }else if(entering)play(plate,[{opacity:0},{opacity:1}],350,90);
  // 窄屏用 display:contents 把练习控件排进同一网格，需逐个处理，避免曲面经过时盖住题干。
  const parts=entering?['.wave-copy','.mix-bar','.mix-bottom > *','.wave-readings']:['.course-copy','.course-wave-actions','.course-choices','.course-wave .mix-control','.course-wave .mix-caption'];
  parts.forEach((selector,i)=>overview.querySelectorAll(selector).forEach(node=>play(node,
    [{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],280,(innerWidth<900?280:170)+i*28)));
  return true;
 }
 function enter(screen,oldScreen,anchor){
  if (calm.matches || !overview.animate || document.hidden || !screen) return;
  if(anchor?.wave && carryWave(anchor.wave,screen))return;
  const lesson=screen.startsWith('lesson-');
  const sameDesk=lesson && oldScreen?.startsWith('lesson-');
  const step=sameDesk && screen<oldScreen?-1:1;
  const visible=overview.querySelector(':scope > :not([hidden])');
  const parts=lesson?['.lesson-title','.lesson-scene','.lesson-panel','.lesson-foot'].map(s=>overview.querySelector(s)):[visible];
  parts.forEach((node,i)=>play(node,[{opacity:.4,transform:'translate('+(sameDesk?step*14:0)+'px,'+(sameDesk?0:9)+'px)'},{opacity:1,transform:'none'}],285,i*34));
  if(!lesson)return;
  const figure=overview.querySelector('.lesson-chart');
  if(sameDesk){
   // 课与课之间保留仪表位置，只让当前课目的下划线从上次的位置移过来。
   const active=overview.querySelector('.lesson-position [aria-current]');
   const previous=overview.querySelector('.lesson-position a[href="#'+oldScreen+'"]');
   if(!previous||!active)return;
   const bar=document.createElement('span');
   bar.className='course-trace-transition lesson-underline';
   active.append(bar);
   const dx=previous.getBoundingClientRect().x-active.getBoundingClientRect().x;
   const slide=play(bar,[{transform:'translateX('+dx+'px)'},{transform:'none'}],340);
   slide.onfinish=()=>bar.remove();
  }else if(anchor && anchor.rect.width>0 && anchor.rect.bottom>0 && anchor.rect.top<innerHeight){
   const from=anchor.rect, to=figure.getBoundingClientRect();
   if(!to.width || !to.height || to.top>innerHeight)return;
   const copy=anchor.clone;
   copy.classList.add('course-trace-transition','lesson-ghost');
   copy.setAttribute('preserveAspectRatio','none');
   Object.assign(copy.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
   document.body.append(copy);
   const shift='translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+(from.width/to.width)+','+(from.height/to.height)+')';
   const approach=play(copy,[{transform:shift,opacity:.83},{transform:'none',opacity:.56,offset:.78},{transform:'none',opacity:0}],455);
   approach.onfinish=()=>copy.remove();
   play(figure,[{opacity:.13},{opacity:1}],300,115);
  }
 }
 function render(moveFocus, origin, anchor) {
  stopFlights();
  const previous=overview.hidden?'':overview.dataset.screen;
  const wave=moveFocus && waveOrigin(previous,decodedHash());
  if(wave)anchor={wave};
  const previousTopic=document.body.dataset.learningTopic;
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
  if(moveFocus && valid && !target && !calm.matches && overview.animate && !document.hidden){
   // 从目录首次进入时先呈现题图，原理与笔记互切时题图、标题和导航都留在原位。
   const panel=document.getElementById('topic-'+topic);
   const first=previousTopic!==topic;
   if(first)play(panel.querySelector('.topic-heading-diagram'),[{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],290);
   play(panel.querySelector('.knowledge-body:not([hidden])'),[{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'none'}],245,first?55:0);
  }
  if(moveFocus && !origin && !valid && previous!==overview.dataset.screen && isScreen(decodedHash())){
   const next=overview.dataset.screen;
   requestAnimationFrame(()=>{if(!overview.hidden&&next===overview.dataset.screen)enter(next,previous,anchor)});
  }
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
  const preview=link.closest('.course-route') ? link.querySelector('svg') :
   link.matches('.course-doors .course-primary') && document.querySelector('.course-route a[href="'+url.hash+'"] svg');
  render(true, origin,preview?{rect:preview.getBoundingClientRect(),clone:preview.cloneNode(true)}:null);
 });
 window.addEventListener('popstate',() => render(false));
 window.addEventListener('pagehide',stopFlights);
 // 拖动、滚动和旋屏都让出临时层，不等转场结束，也不拦截用户的原始事件。
 for(const type of ['pointerdown','keydown','resize','scroll','visibilitychange']){
  window.addEventListener(type,()=>{if(waveMoving)stopFlights()},{capture:true,passive:true});
 }
 calm.addEventListener?.('change',stopFlights);
 render(false);
})();
