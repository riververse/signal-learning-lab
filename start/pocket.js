/* 随身读本主入口。课表和模型来自正式站；这里只保留本机的浏览位置、筛选与阅读偏好。
 * 四栏共用一个滚动容器，深页各有来源。浏览历史不产生练习证据或同步事件。 */
(()=>{
  'use strict';
  const $=(s,root=document)=>root.querySelector(s), root=document.documentElement;
  const head=$('#head'), scroll=$('#scroll'), dock=$('#dock'), nav=$('#nav'), reminder=$('#remote-reminder');
  const overlay=$('#overlay'), panel=$('#panel'), surface=$('#surface');
  let sheet=$('#sheetBody');
  const rows=window.RiverPocket, reading=window.RiverReading, resume=window.RiverResume;
  if(!rows?.length||!reading||!resume)return;
  const catalog=new Map(rows.map(a=>[a.id,a])), course=rows.filter(a=>a.skill), software=rows.filter(a=>!a.skill);
  const index=items=>({items,get:id=>items.find(a=>a.id===id)});
  // 引擎闭包保留 RiverLessons 的引用。后加载周模型必须扩充这一个对象。
  window.RiverLessons=Object.fromEntries(course.map(a=>[a.id.slice(7),{name:a.name,skill:a.skill,goal:a.goal}]));
  window.RiverLessonReading=index(course);
  window.RiverReadingIndex={...index(software),resolve(hash){
    if(hash==='#cs-priority')return catalog.get('priority');
    if(hash.startsWith('#way-'))return software.find(a=>a.method===Number(hash.slice(5)));
    return this.get(hash.split('--')[0].replace(/^#read-/,''));
  }};

  // 共用的线形图标和按钮。标题、说明需要混排时由调用方转义用户文本。
  const paths={
   wave:'M2 6Q7 2 12 5T22 4M2 13Q7 9 12 12T22 11M2 20Q7 16 12 19T22 18',
   today:'M2 17h20M6 21h12M5 17a7 7 0 0 1 14 0M12 2v4M3 7l2.6 2.6M21 7l-2.6 2.6',
   explore:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M16.5 7.5 14 14l-6.5 2.5L10 10zM12 12h.02',
   lab:'M8 3h8M10 3v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M7 14q2-1 5 0t5 0M14 17h.02',
   me:'M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21a8 7 0 0 1 16 0Z',
   back:'M20 12H4m7-7-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
   bookmark:'M7 3h10a1.5 1.5 0 0 1 1.5 1.5V21L12 17l-6.5 4V4.5A1.5 1.5 0 0 1 7 3Z',
   clock:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 7v5l3 2',
   sun:'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
   moon:'M20.9 14.2A9 9 0 0 1 9.8 3.1a9.1 9.1 0 1 0 11.1 11.1Z',
   cal:'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M3 10h18M8 3v4m8-4v4M8 15l3 3 5-5',
   chat:'M5 18q-2-1-2-4V8q0-5 5-5h8q5 0 5 5v6q0 5-5 5h-6l-5 3zM8 9h8m-8 5h4',
   bulb:'M9 21h6M9 17h6c0-4 4-4 4-9a7 7 0 1 0-14 0c0 5 4 5 4 9ZM12 17v-6m-2-2 2 2 2-2',
   search:'M18 10.6a7.4 7.4 0 1 0-14.8 0 7.4 7.4 0 0 0 14.8 0m-2 5.4 5 5',
   menu:'M4 6h.1M4 12h.1M4 18h.1M9 6h12M9 12h12M9 18h12',
   share:'M12 15V3m-5 5 5-5 5 5M4 13v5q0 3 3 3h10q3 0 3-3v-5',
   enter:'M4 13v5q0 3 3 3h10q3 0 3-3v-5M12 3v12m-5-5 5 5 5-5',
   book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
   screen:'M5 4h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M12 17v4m-5 0h10',
   tune:'M4 6h5m5 0h6M4 18h4m5 0h7M14 6a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0M13 18a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0',
   code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
   pulse:'M2 12h4l3-9 5 18 3-9h5',dot:'M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0',
   return:'M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l3 2',
   gear:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
   outward:'M6 18L18 6M7 6h11v11',info:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M12 11v6m0-10v.25',
   sliders:'M3 6h7m4 0h7M3 12h2m4 0h12M3 18h12m4 0h2M10 4h4v4h-4zM5 10h4v4H5zM15 16h4v4h-4z',
   file:'M5 3h10l4 4v14H5zM9 11h6m-6 5h6',
   chip:'M6 6h12v12H6ZM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3M18 9h3m-3 6h3M10 10h4v4h-4z',
   copy:'M9 8h11v13H9ZM5 16H3V3h11v2',play:'M6 3l14 9-14 9Z',pause:'M8 5v14M16 5v14',bolt:'M13 2 4 14h7l-1 8 10-12h-7z',
   pen:'M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3M13 21h8',
   more:'M5 12h.1m6.9 0h.1m6.9 0h.1'
  }
  function icon(n,s=21){return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="'+(n==='wave'?2.2:n==='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[n]||paths.dot)+'"/></svg>'}
  const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
  const ib=(n,act,title,active=false)=>'<button class="iconbtn '+(active?'active':'')+'" data-do="'+esc(act)+'" aria-label="'+esc(title)+'" title="'+esc(title)+'">'+icon(n,22)+'</button>'
  const btn=(s,act,cl='primary',n='')=>'<button data-do="'+esc(act)+'" class="btn '+cl+'">'+s+(n?icon(n,18):'')+'</button>'
  const link=(s,act,n)=>'<button class="tlink" data-do="'+esc(act)+'">'+s+(n?icon(n,16):'')+'</button>'
  const sect=(s,r='')=>'<div class="sect"><h2>'+s+'</h2>'+r+'</div>'
  const row=(n,title,sub,act,color=0,tail='right')=>'<button class="row" data-do="'+esc(act)+'">'+(n?'<span class="sicon c-'+color+'">'+icon(n,21)+'</span>':'')+'<span class="grow"><b>'+title+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><span class="end">'+(paths[tail]?icon(tail,17):tail)+'</span></button>'
  const empty=(title,body,n='book',act='')=>'<div class="empty">'+icon(n,36)+'<h3>'+title+'</h3><p>'+body+'</p>'+act+'</div>'
  const brand='<div class="brand grow">'+icon('wave',26)+'江河奔涌</div>'
  /** 山水图只在两个次级页面打开时绘制。近岸和远山分层，夜间直接换色。
   * 横幅是装饰，不把山峰、光点或船的位置误作个人学习数据。 */
  function vista(label,subtitle,mine=false){
    const bank=mine?
      '<g class="rv-boat" transform="translate(245 104)"><path fill="var(--hull)" d="M-12 0H13L8 3H-7Z"/><path d="M0-23V0" stroke="var(--hull)"/><path d="M-1-22L-10-2H-1Z" fill="#fff3d0"/><path d="M1-18L9-2H1Z" fill="#e59755"/></g>':
      '<g fill="var(--hull)" transform="translate(300 80)"><path d="M-9 15L0-7L9 15H5L0 4L-5 15Z"/><rect x="-12" y="13" width="24" height="3"/><g class="rv-listen"><g transform="rotate(-33 0 -7)"><path d="M-23-21Q0 11 23-21Z"/><path d="M-21-21L0-36L21-21M0-36V-9" fill="none" stroke="var(--hull)" stroke-width="1.35"/><path d="M-17-19Q0-5 17-19M-9-20Q0-1 9-20" fill="none" stroke="var(--water)" stroke-width=".7"/><circle r="2.6" cy="-36"/></g></g></g>';
    return `<div class="vista${mine?' rv-mine':''}">
      <svg viewBox="0 0 350 131" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g class="rv-stars" fill="#fff4da"><circle cx="209" cy="16" r="1"/><circle cx="245" cy="30" r="1.1"/><circle cx="177" cy="43" r=".8"/><circle cx="225" cy="52" r=".7"/><circle cx="323" cy="18" r="1.1"/><circle cx="335" cy="34" r=".7"/></g>
        <g class="rv-sky"><circle fill="var(--disc)" opacity=".14" cx="270" cy="40" r="31"/><circle fill="var(--disc)" cx="270" cy="40" r="22"/>
        <path d="M184 47h78m-18 3h41m4-20h58m-52-3h31" stroke="var(--haze)" opacity=".7"/>
        <path fill="var(--far)" d="M-10 75L38 67 74 79 102 71 119 73 154 60 173 66 191 62 212 51 224 58 235 57 256 70 274 59 284 61 304 45 314 49 332 36 362 55V111H-10Z"/>
        <path fill="var(--haze)" opacity=".53" d="M173 66L212 51 224 58 211 55 208 58 205 57 197 61ZM302 50L332 36 351 49 333 41 330 43 325 42Z"/>
        <path fill="var(--mid)" d="M-10 71L22 77 42 76 80 86 128 72 147 75 173 69 195 75 226 67 250 77 287 67 317 73 355 51V102H-10Z"/></g>
        <path fill="var(--water)" d="M0 83H350V131H0Z"/>
        <g class="rv-wake" stroke="var(--glint)" stroke-linecap="round" fill="none"><path d="M254 85h29m-34 3h16m4 0h23m-44 4h28m-14 4h33m-46 3h18m9 3h9m-29 5h34m-27 5h9m-30 6h40"/><path opacity=".6" d="M106 87h92m16 0h14m-52 5h30m-9 6h28m-94 5h39m37 1h13m-24 8h27m-118 4h26m20 5h45"/></g>
        <path fill="var(--shore)" d="M-5 70L38 76 62 84 101 87 139 94H0ZM350 63L334 72 311 75 292 84 278 85 270 88H350Z"/>
        <path fill="var(--near)" d="M-4 84Q48 88 69 96T146 105L167 110 63 114 88 118 16 131H0ZM356 76L327 82 309 89 297 89 277 95 303 97 356 96Z"/>
        ${bank}
        <path fill="var(--hull)" d="M0 100L28 105 58 118 84 122 102 132H0ZM350 89L330 93 317 102 293 107 311 110 289 113 265 124 220 132H350Z"/>
        <path fill="var(--hull)" d="M320 105l5-12h-3l6-15 6 15h-3l5 12zm10-3 7-19h-4l7-19 8 19h-4l7 19zM16 113l4-15h-2l4-11 5 11h-2l6 15z"/>
        <path class="rv-birds" d="M225 31q4-2 7 2 3-5 7-4m-1-7q3-1 6 2 2-4 6-4" fill="none" stroke="var(--hull)" stroke-linecap="round"/>
      </svg><h2>${esc(label)}</h2><small>${esc(subtitle)}</small></div>`;
  }
  function title(t,actions=''){head.innerHTML='<h1 class="htitle grow">'+t+'</h1>'+actions}
  function subhead(t,actions=''){head.classList.add('bordered');head.innerHTML=ib('back','back','返回')+'<div class="subttl trunc">'+esc(t)+'</div>'+actions}

  /** 每个公开资源只装载一次。按调用顺序执行脚本，浏览器可并行下载。
   * 加载失败清退该资源，保留其余已挂载模块，便于离线重试。 */
  const loaded=new Map();
  function resource(file){
    if(!/^[a-z0-9][a-z0-9-]*\.(?:js|css)$/i.test(file))return Promise.reject(Error('无效课件名称'));
    if(loaded.has(file))return loaded.get(file);
    const task=new Promise((resolve,reject)=>{
      const css=file.endsWith('.css'), element=document.createElement(css?'link':'script');
      function fail(){
        element.remove();loaded.delete(file);reject(Error(file));
      }
      element.onload=()=>resolve();
      element.onerror=fail;
      // 课件、实验、索引与阅读视图共用资源版本，避免旧目录和新锚点混用。
      const version='p23';
      if(css){element.rel='stylesheet';element.href=file+'?v='+version}
      else{element.async=false;element.src=file+'?v='+version}
      document.head.append(element);
    });
    loaded.set(file,task);return task;
  }
  const load=(...files)=>Promise.all(files.flat().filter(Boolean).map(resource));
  const readerFiles=['pocket-reader.css','pocket-reader.js'], labFiles=['river-labs.css','river-labs.js'];
  const mineFiles=['pocket-mine.css','pocket-mine.js'];
  // 新设备由 reading-state 直接合并已收证据。已有旧自评时先走原模块的筛选和日期逻辑。
  // 用户打开「我的」后仍可完整管理旧记录；纯查阅不提前初始化整套自评表单。
  let legacyStudy=false;
  try{legacyStudy=!!localStorage.getItem('river.study.v1')}catch{}
  const engine=['adaptive-engine.js',legacyStudy&&'study.js'];
  const routes=['today','library','labs','more'];
  const lists=['recent','star','review','question','records','cognition-settings'];
  const labNames=['diff','python','angle','travel','filter','perf'];
  const map={hardware:'硬件精讲',today:'今日',library:'探索',labs:'实验室',more:'我的',week:'十二周计划',lab:'实验',read:'短读',quiz:'短测',day:'完整日课',sync:'进度与同步','cognition-settings':'认知课与隐私',records:'掌握详情',star:'我的收藏',review:'待复练',question:'我的疑问',recent:'最近阅读'};
  const tabIcons=['today','explore','lab','me'];
  const colorMedia=matchMedia('(prefers-color-scheme:dark)');
  const validObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const local=key=>{const value=resume.local(key);return validObj(value)?value:{}};
  const initial=local('mobile-ui'), state={};
  for(const page of routes)state[page]=validObj(initial.state?.[page])?initial.state[page]:{};
  const prefs={theme:'auto',size:17,line:1.87,motion:true};
  const getPrefs=()=>({...prefs});

  /** 偏好仅在本设备生效。过滤旧值，避免覆盖系统缩放或让字号越过可读范围。 */
  function setPrefs(patch={},persist=true){
    if(['auto','light','dark'].includes(patch.theme))prefs.theme=patch.theme;
    if([16,17,20,23,25.5].includes(patch.size))prefs.size=patch.size;
    if([1.6,1.87,2.1].includes(patch.line))prefs.line=patch.line;
    if(typeof patch.motion==='boolean')prefs.motion=patch.motion;
    const dark=prefs.theme==='dark'||prefs.theme==='auto'&&colorMedia.matches;
    root.classList.toggle('dark',dark);root.classList.toggle('still',!prefs.motion);
    root.style.setProperty('--reading',prefs.size+'px');root.style.setProperty('--leading',prefs.line);
    $('meta[name=theme-color]').content=dark?'#0d0f14':'#ffffff';
    if(persist)resume.local('prefs',getPrefs());
    // 只有手动切换才播放天象。系统主题变化只同步选中项和日月位置。
    window.RiverMine?.syncSettings?.(persist && !!patch.theme);
  }
  setPrefs(local('prefs'),false);
  colorMedia.addEventListener?.('change',()=>setPrefs({},false));
  function resize(){root.classList.toggle('short',$('#shell').clientHeight<773)}
  resize();addEventListener('resize',resize);
  const editing=()=>document.activeElement?.matches('input:not([type=range],[type=radio],[type=checkbox]),textarea,[contenteditable=true]');
  let keyboardFrame;
  function keyboard(){
    root.classList.toggle('typing',!!editing());
    cancelAnimationFrame(keyboardFrame);
    if(!editing())return;
    // 键盘可能在输入框获得焦点后才收缩视口。只移动最近的内容区，保留文字选择和输入法状态。
    const field=document.activeElement,area=field.closest('#scroll,#sheetBody');
    if(!area)return;
    const requestedTop=area.scrollTop;
    keyboardFrame=requestAnimationFrame(()=>{
      // 等待软键盘改变视口期间，用户可能已经主动翻到结果末尾。避免旧请求把列表拉回搜索框。
      if(field!==document.activeElement||!editing()||Math.abs(area.scrollTop-requestedTop)>1)return;
      const view=area.getBoundingClientRect(),box=(field.closest('.rq-input')||field).getBoundingClientRect();
      if(box.bottom>view.bottom-12)area.scrollTop+=box.bottom-view.bottom+12;
      else if(box.top<view.top+12)area.scrollTop+=box.top-view.top-12;
    });
  }
  document.addEventListener('focusin',keyboard);
  document.addEventListener('focusout',()=>queueMicrotask(keyboard));
  addEventListener('resize',keyboard);
  window.visualViewport?.addEventListener('resize',keyboard);

  let toastTimer, focusBefore, dismiss, swipe;
  function toast(text){
    clearTimeout(toastTimer);
    const el=$('#toast');el.textContent=text;el.classList.add('on');
    toastTimer=setTimeout(()=>el.classList.remove('on'),2400);
  }
  /** 仅在按钮点击后复制。剪贴板不可用时提供可手动选择的原文。 */
  async function copy(text){
    try{await navigator.clipboard.writeText(text);toast('已复制');return true}catch{}
    const input=document.createElement('textarea'), origin=document.activeElement;
    input.value=text;input.style.cssText='position:fixed;left:-3000px;top:0';
    let ok=false;
    try{(overlay.hidden?document.body:panel).append(input);input.select();ok=document.execCommand('copy')}
    catch{}finally{input.remove();origin?.focus({preventScroll:true})}
    if(ok)toast('已复制');
    else modal('长按选择并复制','<textarea class="textarea" rows="9" readonly>'+esc(text)+'</textarea>');
    return ok;
  }

  /** 从页面或另一个面板进入；替换正文 DOM 同时移除旧面板监听器。
   * onClose 可同步保存尚未提交的本地输入。返回新正文节点供绑定控件。 */
  function modal(titleText,html,onClose){
    resetSheet();
    if(overlay.hidden)focusBefore=document.activeElement;
    else dismiss?.();
    dismiss=onClose;
    overlay.hidden=false;surface.inert=true;surface.setAttribute('aria-hidden','true');
    $('#sheetHead').innerHTML='<h2 id="panelTitle">'+esc(titleText)+'</h2>'+ib('close','close','关闭');
    const next=sheet.cloneNode(false);
    next.innerHTML=html;sheet.replaceWith(next);sheet=next;
    $('#sheetHead button').focus({preventScroll:true});
    writeHistory();
    return sheet;
  }
  function close(){
    if(overlay.hidden)return false;
    resetSheet();
    const done=dismiss;dismiss=null;done?.();
    overlay.hidden=true;surface.inert=false;surface.removeAttribute('aria-hidden');sheet.replaceChildren();
    if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
    focusBefore=null;writeHistory();return true;
  }
  overlay.addEventListener('click',ev=>{if(ev.target===overlay)close()});
  // 手指离开或触摸被系统打断时归还抽屉。关闭前始终走原有的草稿保存回调。
  const systemStill=matchMedia('(prefers-reduced-motion: reduce)');
  function resetSheet(rebound=false){
    const moved=panel.classList.contains('pulling');
    swipe=null;
    panel.classList.toggle('settling',rebound&&moved);
    panel.classList.remove('pulling');
    panel.style.removeProperty('--pull-y');
  }
  panel.addEventListener('touchstart',ev=>{
    resetSheet();
    const p=ev.touches[0];
    swipe=ev.touches.length===1&&sheet.scrollTop<=0&&!ev.target.closest('input,textarea,select,button,pre,a,[contenteditable]')?{x:p.clientX,y:p.clientY}:null;
  },{passive:true});
  panel.addEventListener('touchmove',ev=>{
    if(!swipe)return;
    const p=ev.touches[0],dy=p.clientY-swipe.y;
    if(ev.touches.length!==1||sheet.scrollTop>0||Math.abs(p.clientX-swipe.x)>=44||dy< -5||String(getSelection()))return resetSheet(true);
    if(!prefs.motion||systemStill.matches||dy<5&&!panel.classList.contains('pulling'))return;
    // 前 82 px 跟手；超过关闭阈值后增加阻力，避免短面板整个拖出屏幕。
    panel.style.setProperty('--pull-y',Math.max(0,Math.min(dy,82)+Math.min(35,Math.max(0,dy-82)*.28))+'px');
    panel.classList.add('pulling');
  },{passive:true});
  panel.addEventListener('touchcancel',()=>resetSheet(true),{passive:true});
  panel.addEventListener('touchend',ev=>{
    const p=ev.changedTouches[0];
    if(swipe&&sheet.scrollTop<=0&&p.clientY-swipe.y>82&&Math.abs(p.clientX-swipe.x)<44&&!String(getSelection()))close();
    else resetSheet(true);
  },{passive:true});

  /** 本机历史只包含可路由的课程标识。URL 永远不带题目、正文、草稿、检索词或同步令牌。 */
  let current=null, stack=[], turn=0, cleanup=null, saveTimer, busy=false, handlingPop=false, releasing=false;
  let pendingRead=null;
  const validSection=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
  const nativeReader=/RiverReader\//.test(navigator.userAgent);
  const top=page=>routes.includes(page);
  function valid(r){
    if(!validObj(r))return false;
    if(r.page==='hardware')return ['index','clock','bandwidth','impedance','pwm'].includes(r.name);
    if(top(r.page)||lists.includes(r.page)||r.page==='sync')return true;
    if(r.page==='week')return Number.isInteger(r.week)&&r.week>=1&&r.week<=12;
    if(r.page==='lab')return labNames.includes(r.name)&&(!r.fn||r.name==='python'&&RiverSchema.valid('lab/python',{fn:r.fn,sample:0}));
    if(r.page==='day')return !!catalog.get(r.id)?.skill;
    if(['read','quiz'].includes(r.page))return catalog.has(r.id)&&(!r.section||validSection(r.section));
    return false;
  }
  function address(r){
    if(r.page==='hardware')return r.name==='index'?'hardware':'hardware-'+r.name;
    if(r.page==='read')return 'read-'+r.id+(r.section?'--'+r.section:'');
    if(['day','quiz'].includes(r.page))return r.page+'-'+r.id;
    if(r.page==='lab')return 'lab-'+r.name+(r.fn?'--'+r.fn:'');
    if(r.page==='week')return 'week-'+r.week;
    if(r.page==='sync')return 'progress-panel';
    return r.page;
  }
  function parse(hash){
    const key=String(hash).replace(/^#/,'');
    if(key==='hardware'||key.startsWith('hardware-'))return {page:'hardware',name:key.slice(9)||'index',browse:true};
    // 随包日报的徽标使用此返回锚点。正式包与网页均回到今日，避免落入站群首页。
    if(key==='radar-back')return {page:'today'};
    if(key==='window/filter')return {page:'lab',name:'filter'};
    // 从书架旧链接和新搜索链接直达同一个临时试算。函数编号交给 valid 的正式
    // 白名单校验；差分实验有自己的间隔和时间戳状态，不能退回通用函数台。
    const fn=/^(?:functions|lab-python)--([a-z0-9_-]+)$/.exec(key)?.[1];
    if(fn)return fn==='diff'?{page:'lab',name:'diff',browse:true}:{page:'lab',name:'python',fn,browse:true};
    if(['functions','python'].includes(key)){
      const focus=resume.current()?.key;
      if(focus==='lab/python'||focus==='lab/diff')return {page:'lab',name:focus.slice(4)};
      const at=name=>Date.parse(resume.meta('lab/'+name)?.at)||0;
      return {page:'lab',name:at('python')>at('diff')?'python':'diff'};
    }
    if(key==='progress-panel')return {page:'sync'};
    if(/^course-\d+-\d+$/.test(key))return {page:'day',id:key};
    if(/^week-\d+$/.test(key))return {page:'week',week:Number(key.slice(5))};
    const parts=/^(lab|day|quiz|read|reader)[/-]([a-z0-9]+(?:-[a-z0-9]+)*)(?:--([a-zA-Z0-9_-]+))?$/.exec(key);
    if(parts){
      const [,page,id,section]=parts;
      if(page==='lab')return catalog.get(id)?.skill?{page:'day',id,preview:2}:{page,name:id};
      if(page==='reader'||page==='read'&&key.includes('/')){
        const point=resume.get('reader/'+id);
        return {page:'read',id,section:section||point?.sectionId,point,browse:false};
      }
      if(page==='read')return {page,id,section,browse:true};
      return {page,id,section};
    }
    return {page:key};
  }
  function snapshot(){
    if(!current||busy)return;
    if(current.page!=='read')current.y=scroll.scrollTop;
    if(top(current.page))state[current.page].y=scroll.scrollTop;
  }
  function save(){
    clearTimeout(saveTimer);
    if(!current)return;
    snapshot();
    resume.local('mobile-ui',{state,current,stack:stack.slice(-14)});
  }
  scroll.addEventListener('scroll',()=>{clearTimeout(saveTimer);saveTimer=setTimeout(save,180)},{passive:true});
  addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  // Android 切到后台时可能先冻结计时器。正文在捕获阶段更新段落位置，此处立即把最新栈写回本机。
  document.addEventListener('river-native-pause',save);
  // 浏览器只有一个内部返回保护项。安卓由原生调用 back()，不将每次滚动或切页写入浏览历史。
  function writeHistory(){
    if(!current||handlingPop||releasing)return;
    const internal=!overlay.hidden||current.page!=='today';
    const hash='#'+address(current);
    try{
      const marker=history.state?.riverPocket;
      if(nativeReader){
        if(location.hash!==hash)history.replaceState(null,'',hash);
      }else if(internal&&marker!=='page'){
        if(marker!=='base')history.replaceState({riverPocket:'base'},'','#today');
        history.pushState({riverPocket:'page'},'',hash);
      }else if(!internal&&marker==='page'){
        // 主动点返回、关闭面板时回收保护项。回退尚未结束时再次点按，以最后一次目标为准。
        releasing=true;history.back();
      }else if(!marker||location.hash!==hash)history.replaceState({riverPocket:internal?'page':'base'},'',hash);
    }catch{releasing=false /* file: 模式限制 URL 改写时仍可使用应用内返回。 */}
  }
  function anchor(section,point){
    if(current?.page!=='read'||!validSection(section))return;
    const changed=current.section!==section;
    current.section=section;
    if(validObj(point)){
      current.point={...point};delete current.point.promote;
      if(point.session)current.session=point.session;
    }
    if(changed)writeHistory();
    clearTimeout(saveTimer);saveTimer=setTimeout(save,160);
  }
  function dispose(){
    const end=cleanup;cleanup=null;
    if(typeof end==='function')end();
    head.className='';dock.className='';scroll.className='';
    head.replaceChildren();dock.replaceChildren();scroll.replaceChildren();
    reminder.hidden=true;
  }
  /** 先关正在操作的可见层。普通正文 details 是阅读内容，不作为弹层处理。 */
  function back(){
    const dialog=Array.from(document.querySelectorAll('dialog[open]')).pop();
    if(dialog){dialog.close();return true}
    if(close())return true;
    if(pendingRead){pendingRead=null;return true}
    const menu=$('details[data-menu][open],details.function-menu[open]');
    if(menu){menu.open=false;return true}
    if(cleanup?.back?.())return true;
    if(stack.length){
      snapshot();render(stack.pop(),{reverse:true,restore:true});return true;
    }
    if(current?.page!=='today'){
      tab('today');return true;
    }
    return false;
  }
  function go(next,intent=true,replace=false){
    if(!valid(next)){toast('当前课件里没有这个位置，请检查更新');return false}
    if(top(next.page))return tab(next.page);
    close();snapshot();
    // 换函数是同一试算台的内部操作。连续挑选多个函数后，返回应直达原列表。
    const desk=r=>r?.page==='lab'&&(r.name==='diff'||r.name==='python');
    // 在查阅中的日课或实验点「从这里继续」时原地接管，避免返回刚刚退出的查阅模式。
    const adopted=current?.browse&&!next.browse&&current.page===next.page&&
      (next.page==='day'&&next.id===current.id||next.page==='lab'&&next.name===current.name);
    if(current&&!replace&&!adopted&&!(desk(current)&&desk(next)))stack.push(current);
    if(stack.length>14)stack.shift();
    return render(next,{intent});
  }
  function tab(page,force=false){
    if(!top(page))return false;
    close();
    if(!force&&current?.page===page){
      // 再点一次「今日」即可找回入口，只滚动首页，不改变正文断点。
      if(page==='today')scroll.scrollTop=0;
      return true;
    }
    const old=routes.indexOf(current?.page);
    snapshot();stack=[];
    return render({page,y:state[page].y||0},{reverse:old<0||old>routes.indexOf(page),restore:true});
  }
  /** 首页按类直达时从该分类顶部打开。保留主线折叠周和查阅历史，清掉旧搜索对分类的遮挡。 */
  function shelf(facet){
    if(facet!==1&&facet!==2)return;
    Object.assign(state.library,{facet,query:'',focus:'',y:0});
    delete state.library.anchor;
    return tab('library',true);
  }
  function refresh(){
    if(!current)return;
    snapshot();return render({...current},{restore:true,still:true});
  }
  function choose(id){
    if(!catalog.has(id)){toast('找不到这篇读本');return false}
    reading.choose(id);
    state.today.y=0;
    if(current?.page==='today')scroll.scrollTop=0;
    return tab('today',true);
  }
  function star(id){
    if(!catalog.has(id))return false;
    const key='star/'+id, checked=!resume.get(key);
    resume.set(key,checked||null);toast(checked?'已收藏':'已取消收藏');return checked;
  }
  /** 只有主线继续、正文翻课或明确提升查阅内容才写主线。
   * 预加载时保留原文，后来一次跳转、返回或切页使旧请求自动失效。 */
  async function navigateRead(next,replace=false,intent=true){
    if(!valid(next)){toast('课件里暂时找不到这篇读本，请检查更新');return false}
    if(current?.page==='read'){
      const ticket=pendingRead={};
      try{await RiverPocketReader.prepare?.(next.id)}
      catch(error){
        if(pendingRead!==ticket)return false;
        pendingRead=null;
        failure(error,()=>navigateRead(next,replace,intent),true);return false;
      }
      if(pendingRead!==ticket)return false;
      pendingRead=null;
    }
    if(replace&&!next.browse){
      // 明确将借读内容作为主线后，回退到原来的入口，避免重新打开已替换的主断点。
      while(stack.length&&stack.at(-1).page==='read')stack.pop();
    }
    return go(next,intent,replace);
  }
  function read(id,section,browse,point){
    const lookup=browse??(!!current?.browse||!['today','day','read'].includes(current?.page));
    if(!lookup&&!section&&!point)point=resume.get('reader/'+id);
    return navigateRead({page:'read',id,browse:lookup,point,section:validSection(section)?section:undefined});
  }
  function replaceRead(id,section,main,point){
    return navigateRead({page:'read',id,browse:!main,point,section:validSection(section)?section:undefined},true);
  }
  /** 同课改跳小节时由正文调用。课件请求仍可用作缓存，晚到的结果不能再覆盖当前位置。 */
  function cancelRead(){pendingRead=null}
  // 查阅页发起的短测、实验和六步日课沿用同一份本机场景。显式选择继续时才退出临时模式。
  function temporary(options){
    // 从目录或收藏进入的实验也属于查阅。即使在结果页内改参数，也不能切走原来的学习任务。
    const browse=options?.temporary??(current?.browse||current?.page==='library'||
      current?.page==='week'||lists.includes(current?.page));
    return browse?{browse:true,session:options?.session||current?.session}:{};
  }
  const day=(id,preview=null,options)=>go({page:'day',id,
    ...temporary(options??(Number.isInteger(preview)?{temporary:true}:undefined)),
    preview:Number.isInteger(preview)&&preview>=0&&preview<=5?preview:null});
  const quiz=(id,practice,source)=>go({page:'quiz',id,...temporary(source==='review'&&current?.page!=='today'?{temporary:true}:undefined),
    track:practice===true?'practice':practice===false?'theory':undefined,source:source||current?.page});
  const list=page=>lists.includes(page)&&go({page});
  const sync=()=>go({page:'sync'});
  const week=n=>go({page:'week',week:Number(n)});
  const open=key=>{
    const next=parse(key);
    return next.page==='read'?navigateRead(next,false,false):go(next,false);
  };
  async function withModule(files,fn){
    const at=turn;
    try{await load(...files);if(at===turn)return await fn()}
    catch(error){if(at===turn)failure(error,()=>withModule(files,fn))}
  }
  function lab(name,fn,options){
    // 检索命中只是预览，打开函数不能覆盖原实验或切走今日课程。实际调参才写入共享焦点。
    if(fn&&fn!=='diff')return go({page:'lab',name:'python',fn,...temporary(options)});
    if(fn==='diff')name='diff';
    return go({...parse('lab/'+name),...temporary(options)});
  }
  const ask=(id,context)=>catalog.has(id)&&withModule(readerFiles,()=>RiverPocketReader.ask(id,context));
  const receive=()=>withModule(labFiles,()=>RiverLabs.receive());
  const settings=()=>withModule(mineFiles,()=>RiverMine.settings());
  const weeks=()=>withModule(mineFiles,()=>RiverMine.weeks());
  const homeDir=id=>withModule(readerFiles,()=>RiverPocketReader.directory(id));

  /** 被动接收不触发跳转。用户确认后才打开新断点，保留当前页面作为返回来源。 */
  function remote(){
    const f=resume.current();
    if(!f?.meta?.remote||resume.get('paused'))return;
    reminder.textContent=(f.meta.label||'另一台设备')+'上有更新 · 查看';
    reminder.hidden=false;
    reminder.onclick=()=>{reminder.hidden=true;open(f.key)};
  }
  resume.subscribe(({remote:incoming,keys})=>{
    if(!incoming||!current||current.page==='today')return;
    // 同一实验的合并与编辑保护由图表就地处理，避免两个「查看」入口抢同一份草案。
    if(current.page==='lab'&&resume.current()?.key==='lab/'+current.name)return;
    if(keys.includes('focus')||keys.includes(resume.current()?.key))remote();
  });
  function failure(error,retry,retained=false){
    const offline=navigator.onLine===false, known=/^[a-z0-9-]+\.(?:js|css)$/i.test(error?.message);
    const reason=known?(offline?'设备离线，本机缺少所需课件。':'课件未能加载，请重试或检查更新。'):
      '课件暂时无法显示，请检查更新及系统 WebView 版本。';
    const full=current?.id?address(current).replace(/^day-/,''):'today';
    const body=modal('暂时没打开','<p>'+reason+'</p><div class="flow pad">'+btn('重试','retry')+
      btn('返回读本','return','secondary')+'<a href="./?full=1#'+esc(full)+'">打开完整网站</a></div>');
    body.querySelector('[data-do=retry]').onclick=()=>{close();retry()};
    body.querySelector('[data-do=return]').onclick=()=>{close();if(!retained)back()};
  }

  /** 各页只引入自己的依赖。题目须先载入对应周的完整模型，不能对轻量目录直接判题。 */
  function filesFor(r){
    switch(r.page){
      case 'today':return [...engine,...labFiles,'pocket-today.css','pocket-today.js'];
      case 'hardware':return ['hardware-reader.css','hardware-reader.js'];
      case 'week':case 'library':return [...engine,'hardware-reader.js','cognition-lessons.js',!rows[0].aliases&&'pocket-search.js','pocket-explore.css','pocket-explore.js'];
      case 'read':return [...engine,...readerFiles];
      case 'day':return [...engine,'pocket-day.css','pocket-day.js'];
      case 'lab':case 'labs':return [...engine,...labFiles,'pocket-labs.css','pocket-labs.js'];
      case 'quiz':{
        const wk=Number(r.id.split('-')[1]);
        return [...engine,...(catalog.get(r.id).skill?[
          wk===1&&'biss-model.js',wk===12&&'flow-model.js','adaptive-w'+String(wk).padStart(2,'0')+'.js'
        ]:readerFiles),'river-quiz.css','river-quiz.js'];
      }
      case 'cognition-settings':return ['pocket-cognition.css','pocket-cognition.js','cognition-lessons.js'];
      case 'sync':return ['dual-panel.css','progress-panel.css','dual-panel.js','progress-panel.js'];
      default:return [...engine,'study.js',...mineFiles];
    }
  }
  async function mount(host,r,options){
    switch(r.page){
      case 'hardware':return RiverHardware.mount(host,r.name,options);
      case 'today':return RiverToday.mount(host,options);
      case 'library':case 'week':return RiverExplore.mount(host,r.page,options);
      case 'lab':case 'labs':return RiverPocketLabs.mount(host,r.name||'labs',options);
      case 'read':return RiverPocketReader.mount(host,catalog.get(r.id),options);
      case 'day':return RiverDay.mount(host,r.id,options);
      case 'quiz':{
        const a=catalog.get(r.id);
        options.article=a.skill?a:await RiverPocketReader.article(r.id);
        if(!options.active())return;
        options.practice=r.source==='review';
        options.read=(id,section)=>read(id||r.id,section,true);
        options.day=id=>day(id||r.id);
        options.finish=()=>options.temporary?back():tab('today',true);
        return RiverQuiz.mount(host,r.id,options);
      }
      case 'sync':
        subhead('进度与同步');return RiverSyncPanel.open(host);
      case 'cognition-settings':
        subhead('认知课与隐私');return RiverCognitionPanel.mount(host,options);
      default:
        options.prefs=getPrefs();
        return RiverMine.mount(host,r.page,options);
    }
  }
  /** 每次切换递增序号，异步资源返回时确认仍是本次入口。
   * 返回时先恢复 DOM 与滚动，才播放位移动画。正文自行按小节和段内比例定位。 */
  async function render(next,{reverse=false,restore=false,intent=false,still=false}={}){
    const at=++turn, active=()=>at===turn;
    pendingRead=null;
    const first=!current;
    dispose();current=next;busy=true;
    // 不依赖浏览器清空子树时是否立即结算布局，防止上一页滚动值裁掉新页标题。
    scroll.scrollTop=0;
    const page=next.page, isTop=top(page), from=stack[stack.length-1]||null;
    surface.dataset.page=page;surface.classList.toggle('top-page',isTop);
    const point=next.point;
    if(point?.promote){next.point={...point};delete next.point.promote}
    if(next.browse&&!next.session)next.session=point?.session||'lookup-'+Date.now().toString(36);
    const tabIndex=routes.indexOf(page);
    nav.hidden=!isTop;
    if(isTop){
      nav.querySelectorAll('button').forEach((button,i)=>{
        if(i===tabIndex)button.setAttribute('aria-current','page');
        else button.removeAttribute('aria-current');
      });
      $('#tabbar').style.left=(12.5+25*tabIndex)+'%';
    }
    dock.className=isTop?'':'inner';
    scroll.setAttribute('aria-busy','true');
    const host=document.createElement('div');
    host.dataset.page=page;scroll.append(host);
    document.title=(catalog.get(next.id)?.title||map[page])+' · 江河奔涌';
    writeHistory();save();
    const wait=setTimeout(()=>{
      if(active()&&!host.childNodes.length){
        if(!isTop&&!head.childNodes.length)subhead(map[page]);
        const placeholder=document.createElement('p');
        placeholder.className='pk-loading';placeholder.setAttribute('role','status');
        placeholder.textContent='正在打开'+map[page]+'…';
        host.before(placeholder);
      }
    },240);
    const slow=setTimeout(()=>{
      if(active()&&busy&&!host.childNodes.length){
        const pending=$('.pk-loading');
        if(pending){
          pending.textContent='课件打开得比较慢。';
          pending.insertAdjacentHTML('beforeend',btn('返回读本','back','secondary')+' <a href="check-update.html">检查更新</a>');
        }
      }
    },9000);
    const restoreY=restore&&Number.isFinite(next.y)?next.y:0;
    const shared=state[page]||state[page==='week'?'library':page==='lab'?'labs':'more'];
    const fromQuiz=page==='read'&&next.browse&&(from?.page==='quiz'||from?.page==='day');
    const browse=!!next.browse||!!fromQuiz;
    const options={...next,point,head,dock,scroll,from,fromQuiz,intent,active,restoreY,
      main:!browse,browse,temporary:browse,replace:replaceRead,
      state:shared,save,back,read,lab,quiz,day,choose,ask,toast,modal,close,
      anchor:(section,position)=>{if(current===next)anchor(section,position)},prefs:settings,setPrefs,copy,star};
    try{
      await load(...filesFor(next));
      if(!active())return false;
      const end=await mount(host,next,options);
      if(!active()){if(typeof end==='function')end();return false}
      cleanup=end;
      // 图表按需下载。等待本页实际使用的模型取得高度后再复位列表，避免滚动被临时占位截断。
      // 失败时保留实验自己的重试按钮，其余入口继续可用。
      const model=host.querySelector('.river-lab[data-lab]')?.dataset.lab;
      if(model&&['today','labs','lab'].includes(page)){
        try{await window.RiverLabs?.ready?.(model)}catch{}
        if(!active())return false;
      }
      $('.pk-loading')?.remove();
      if(page!=='read'&&restore)scroll.scrollTop=restoreY;
      if(!first&&!still&&!root.classList.contains('still')){
        scroll.style.setProperty('--dir',reverse?'-15px':'15px');
        void scroll.offsetHeight;
        scroll.classList.add('entry');
      }
      return true;
    }catch(error){
      if(!active())return false;
      console.error('随身读本未能打开',page,error);
      $('.pk-loading')?.remove();
      if(!head.childNodes.length)subhead(map[page]);
      host.innerHTML='<div class="pk-fallback"><h2>'+esc(map[page])+'</h2><p>当前位置已保留。</p>'+btn('重试','retry')+'</div>';
      host.querySelector('button').onclick=refresh;
      failure(error,refresh);
      return false;
    }finally{
      clearTimeout(wait);clearTimeout(slow);
      if(active()){
        busy=false;scroll.setAttribute('aria-busy','false');
        save();
        const marker='pocket-'+page+'-ready';
        performance.clearMarks(marker);performance.mark(marker);
      }
    }
  }
  window.RiverMobile={hardware:(name='index',replace=false)=>go({page:'hardware',name,browse:true},false,replace),
    cognitionSettings:()=>go({page:'cognition-settings'}),open,back,load,read,replaceRead,cancelRead,homeDir,vista,lab,quiz,day,choose,ask,list,week,weeks,sync,star,prefs:settings,
    getPrefs,setPrefs,receive,refresh,toast,modal,close,remote,copy,icon,esc,ib,btn,link,sect,row,empty,brand,title,subhead,shelf,
    get route(){return current?{...current}:null}};
  nav.innerHTML='<div id="tabbar" aria-hidden="true"></div>'+routes.map((page,i)=>
    '<button data-do="tab|'+i+'"><i>'+icon(tabIcons[i],22)+'</i>'+map[page]+'</button>').join('');
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-do]');
    if(!button||button.disabled||event.defaultPrevented)return;
    const action=button.dataset.do;
    if(action==='back')back();
    else if(action==='close')close();
    else if(nav.contains(button)&&action.startsWith('tab|')){
      const target=routes[Number(action.slice(4))];
      // 只有主动打开今日才定位到快捷入口。系统返回、课内返回仍还原原来的滚动位置。
      if(target==='today')state.today.y=0;
      tab(target);
    }
    else return;
    event.preventDefault();
  });
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented)return;
    if(event.key==='Escape'&&back()){event.preventDefault();return}
    if(event.key==='Tab'&&!overlay.hidden){
      const controls=Array.from(panel.querySelectorAll('button,input,textarea,a[href],select,[tabindex="0"]'))
        .filter(el=>!el.disabled&&el.getClientRects().length);
      const a=controls[0],b=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===a){b.focus();event.preventDefault()}
      else if(!event.shiftKey&&document.activeElement===b){a.focus();event.preventDefault()}
    }
  });
  /** 通知不携带文章或个人断点。等到读本模块就绪，再用与今日页一致的推荐算法重新选择。
   * 热启动期间若已经切到别处，不允许晚到的加载结果抢走正在读的页面。 */
  async function openRecommendation(initialLoad){
    const ticket=turn;
    try{
      await load(...engine);
      if(ticket!==turn||location.hash!=='#daily-study')return;
      const suggestion=RiverReading.recommend(), id=suggestion.article?.id;
      if(catalog.has(id)&&!suggestion.paused){
        const target={page:'read',id,browse:false,point:resume.get('reader/'+id)};
        if(!initialLoad)return navigateRead(target);
        stack=[{page:'today'}];
        return render(target);
      }
    }catch{ /* 个别课件未就绪时，保留今日页自带的重试入口。 */ }
    if(ticket===turn&&location.hash==='#daily-study')return initialLoad?render({page:'today'}):tab('today',true);
  }
  function start(initialLoad){
    const hash=location.hash.slice(1);
    if(hash==='daily-cognition')return location.replace('cognition.html#continue');
    if(hash==='daily-study')return openRecommendation(initialLoad);
    const restored=valid(initial.current)&&Array.isArray(initial.stack)&&initial.stack.every(valid);
    // 用户打开明确的地址时优先使用该链接。同地址刷新可还原之前的来源栈和检索条件。
    if(initialLoad&&restored&&(!hash||hash===address(initial.current))){
      stack=initial.stack.slice(-14);
      return render(initial.current,{restore:true});
    }
    const target=parse(hash||'today');
    if(!valid(target)){
      if(/^(?:read-|lab-|functions--|day-|quiz-|course-)/.test(hash)){
        toast('这个位置需要更新课件后再打开');return tab('today',true);
      }
      location.replace('./?full=1#'+encodeURIComponent(hash));return;
    }
    if(!initialLoad)return go(target);
    if(!top(target.page)){
      const origin=target.page==='lab'?'labs':target.page==='sync'||lists.includes(target.page)?'more':
        target.page==='read'||target.page==='week'?'library':'today';
      stack=[{page:origin,y:state[origin].y||0}];
    }
    return render({...target,y:state[target.page]?.y||0},{restore:top(target.page)});
  }
  history.scrollRestoration='manual';
  addEventListener('popstate',event=>{
    if(releasing){releasing=false;writeHistory();return}
    if(event.state?.riverPocket!=='base')return;
    handlingPop=true;
    try{back()}finally{handlingPop=false;writeHistory()}
  });
  addEventListener('hashchange',()=>{
    if(current&&location.hash.slice(1)!==address(current))start(false);
  });
  window.pocketReady=true;
  performance.mark('pocket-start');
  start(true);
})();
