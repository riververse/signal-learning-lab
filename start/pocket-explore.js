/* 探索只读随包发布的轻目录。周次与课号取自正式课表，已读和独立通过分别取证。
 * 浏览目录、切换专题、搜索和恢复位置均不写入选课或学习记录。 */
(()=>{
  'use strict';
  const M=window.RiverMobile,R=window.RiverResume;
  const {esc,icon,ib}=M;
  const articles=window.RiverPocket,weeks=window.RiverPocketWeeks;
  const byId=new Map(articles.map(a=>[a.id,a]));
  const course=articles.filter(a=>a.skill),software=articles.filter(a=>!a.skill);
  const topics=[...new Set(software.map(a=>a.topic))];
  const sites=[
    ['信号学习实验室','从采样到控制','signal-learning-lab'],
    ['传感器工程实验室','传感器与工程实践','sensor-engineering-lab'],
    ['AI 现场','工具与工作流','ai-fieldnotes'],
    ['硬件学习实验室','电路与接口','hardware-learning-lab'],
    ['MCU 软件技术探索实验室','架构、验证与调试','mcu-software-lab'],
    ['烟火厨房','原料与做法','culinary-learning-lab'],
    ['光影实验室','构图与曝光','photography-learning-lab']
  ];
  const labs=[
    ['python','Python 函数试算','对照输入、输出和示例代码','NumPy SciPy 数据分析'],
    ['diff','np.diff 试算','计划每 250 μs 采一次，找出相邻采样间隔超过 250 μs 的位置','时间戳 缺帧 重复值'],
    ['angle','轴角与排队时限','转轴每分钟转 1200 圈，固定耗时 120 μs。比较排队 18 和 19 μs 时的角度误差','编码器 数据年龄 1°'],
    ['travel','直线运动的帧龄预算','对比收到就用和异步读取时的最坏位置误差','直线运动 数据年龄 链路预算'],
    ['filter','五点滑动平均','传感器读数从 100 变到 200 mm，算出显示值首次达到 190 mm 所需的时间','低通滤波 阶跃响应'],
    ['perf','固件性能回归','百川汇流 · 回放 200 帧合成数据，核对两个版本的耗时与输出','MCU 超时 缺帧']
  ];
  const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s.\-_·]/g,'');
  const synonyms=[
    ['数据年龄','帧龄','data age'],['频谱','FFT','傅里叶','Fourier'],
    ['NumPy','np'],['MCU','单片机','嵌入式'],['队列','queue'],['采样','sampling'],
    ['滑动平均','移动平均','moving average'],['滤波','filter'],['校验','CRC'],
    ['状态机','FSM'],['回归','性能','DWT'],['桥接','bridge'],['标定','calibration']
  ].map(g=>g.map(normalize));
  const index=(item,keys,more)=>({item,keys:keys.map(normalize),more:more.filter(Boolean).map(normalize)});
  const readings=articles.map(a=>{
    // 新课件分开加载检索字段，旧目录把摘要和别名直接放在文章元数据里。
    const extra=window.RiverPocketSearch?.[a.id]||a;
    return index(a,[a.title,a.name,a.skill,a.id,a.method],
      [a.topic,a.concept,extra.summary,a.goal,...(extra.aliases||[])]);
  });
  const models=labs.map(a=>index(a,[a[1],a[0]],[a[2],a[3]]));
  const stations=sites.map(a=>index(a,[a[0],a[2]],[a[1]]));
  let functions,core,lessons;
  const pageSize=20;
  const label=a=>lessons?.get(a.id)?.title||a.title;
  const heading=(title,info='')=>'<div class="exp-heading"><h2>'+esc(title)+'</h2><small>'+esc(info)+'</small></div>';
  const pad=n=>String(n).padStart(2,'0');
  function line(action,title,sub='',opts={}){
    const {cls='',number='',section='',expanded,here,context=''}=opts;
    return '<button type="button" class="exp-line '+cls+'" data-do="'+esc(action)+'"'+
      (opts.accessible?' aria-label="'+esc(opts.accessible)+'"':'')+
      (section?' data-section="'+esc(section)+'"':'')+
      (here?' aria-current="step"':'')+(expanded===undefined?'':' aria-expanded="'+expanded+'"')+'>'+
      (number?'<span class="exp-number">'+esc(number)+'</span>':'')+
      '<span class="exp-item">'+esc(title)+(sub?'<small>'+esc(sub)+'</small>':'')+
      (context?'<small class="exp-context">'+esc(context)+'</small>':'')+'</span>'+
      '<span class="exp-arrow" aria-hidden="true">'+(expanded===undefined?'›':expanded?'−':'+')+'</span></button>';
  }

  // 完整课号优先于普通数字。保留每个字段的边界，避免标题与导语首尾相接造成误命中。
  function search(text){
    const slot=text.normalize('NFKC').trim().match(/^(?:#?(?:read-)?course-|第\s*)?0?([1-9]|1[0-2])\s*(?:[-./]|周\s*第?)\s*0?([1-6])\s*课?$/i);
    const q=normalize(slot?'course-'+slot[1]+'-'+slot[2]:text);
    if(!q)return ()=>[];
    const terms=synonyms.find(g=>g.includes(q))||[];
    function rank({keys,more}){
      if(keys.includes(q))return 4;
      if(keys.some(s=>s.includes(q)))return 3;
      if(more.some(s=>s.includes(q)))return 2;
      if(terms.some(term=>keys.some(s=>s.includes(term))||more.some(s=>s.includes(term))))return 1;
      return 0;
    }
    return rows=>rows.map(entry=>[entry.item,rank(entry)]).filter(pair=>pair[1])
      .sort((a,b)=>b[1]-a[1]).map(pair=>pair[0]);
  }
  function siteLink(a){
    // 固定七个站点交由 WebView 按正式域名和仓库白名单导航，不替换原生外链确认流程。
    return '<a class="exp-line" href="https://riververse.github.io/'+a[2]+'/"><span class="exp-item">'+
      a[0]+'<small>'+a[1]+' · 联网</small></span><span class="exp-arrow" aria-hidden="true">↗</span></a>';
  }
  /** 与“我的”使用相同来源。旧书签、主线断点和本机临时查阅按时间合并，
   * 每篇只展示最近一节。只把已经登记的课号放进按钮，不把查阅历史写回主线。 */
  function recentSections(marks){
    const rows=Object.entries(marks).filter(([,m])=>m?.status!=='skipped')
      .map(([id,m])=>({id,section:m.section,at:m.touched||0}));
    for(const [key,v] of R.entries('reader/')){
      if(v)rows.push({id:key.slice(7),section:v.sectionId,at:Date.parse(R.meta(key).at)||0});
    }
    const local=R.local('recent-read');
    if(Array.isArray(local))rows.push(...local.filter(r=>Number.isFinite(r?.at)));
    const seen=new Set();
    return rows.sort((a,b)=>b.at-a.at).filter(r=>byId.has(r.id)&&!seen.has(r.id)&&seen.add(r.id)).slice(0,3);
  }
  /** 在独立容器挂载探索目录，或从周历进入某一周。options.state 仅保存本机视图，
   * options.scroll 由外壳持有。返回清理函数，卸载后异步加载结果不再改动当前页面。 */
  async function mount(host,kind,options){
    const {head,scroll,save}=options;
    const deep=kind==='week';
    // 探索打开后才需要小节目录，不在今日页加载正文。课件升级未完成时，原书架仍可用。
    if(!lessons){
      try{
        await Promise.all([
          M.load('reader-core.js','reader-map.js'),
          M.load('reader-terms.js').catch(()=>{}) // 独立词典缺失时仍可检索课名、节名和段落摘要。
        ]);
        const list=window.RiverReaderCore?.lessons();
        if(list?.length){
          core=window.RiverReaderCore;
          lessons=new Map(list.map(a=>[a.id,a]));
        }
      }catch{/* 旧版离线包没有小节索引，保留元数据检索与手动重试。 */}
    }
    if(options.active?.()===false)return;
    // 周历深页与常驻探索共用存储归属，但不能覆盖探索里正在查找的关键词与专题。
    let state=options.state;
    if(deep){
      const saved=options.state.weekView;
      const resume=!options.intent&&Number.isFinite(options.y)&&saved?.link===options.week;
      state=resume?saved:{};
      options.state.weekView=state;
    }
    const adaptive=window.RiverAdaptive;
    const snapshot=adaptive?.read();
    // 引擎的只读建议与今日页同源。这里直接读取快照，避免更新选课指针。
    const task=adaptive?.recommend();
    const today=task?.articleId||R.get('chosen')?.id||window.RiverReading?.current()||
      'course-'+(task?.lessonId||'1-1');
    const current=Number(today.split('-')[1]);
    const first=deep?Number(options.week):current;
    const focusWeek=first>=1&&first<=weeks.length?first-1:0;
    if(!Number.isInteger(state.fold)||state.fold< -1||state.fold>=weeks.length||
       (deep&&state.link!==options.week)){
      state.fold=focusWeek;
      if(deep)Object.assign(state,{link:options.week,facet:0,query:'',focus:''});
    }
    if(![0,1,2].includes(state.facet))state.facet=0;
    if(typeof state.query!=='string')state.query='';
    if(!Number.isSafeInteger(state.limit)||state.limit<pageSize)state.limit=pageSize;
    let active=true,composing=false,loading=false,failed=false,pending;
    const actions=ib('return','list|recent','最近浏览')+ib('bookmark','list|star','收藏');
    if(deep)M.subhead('十二周计划',actions);
    else M.title('探索',actions);
    host.innerHTML='<div class="pad explorer"><div class="exp-search">'+icon('search',18)+
      '<input type="search" id="find" data-q="exp" aria-label="搜索全部知识点" aria-controls="browse" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="160" enterkeyhint="search" placeholder="搜索课程、术语或函数">'+
      '<button type="button" data-do="clear-input" aria-label="清空关键词"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m7 7 6 6m0-6-6 6" stroke="var(--paper)" stroke-linecap="round" stroke-width="1.7"/></svg></button></div>'+
      '<div id="browse" data-discover></div></div>';
    const input=host.querySelector('#find'),results=host.querySelector('#browse');
    input.value=state.query;
    // 复用新旧书签的合并结果。输入时只查本次快照，不逐篇反复解析本地存档。
    const reading=window.RiverReading;
    const marks=reading.marks?.()||Object.fromEntries(reading.recent().map(id=>[id,reading.record(id)]));
    const readState=a=>({read:'已读',reading:'在读'})[marks[a.id]?.status]||'';
    const completed=course.filter(a=>readState(a)==='已读').length;
    const history=recentSections(marks);
    // 有精确阅读位置时直接显示小节，不用让读者猜测最近打开的是本课哪一段。
    const rail=()=>history.length?'<div class="xrail exp-recent" aria-label="最近阅读">'+history.map(({id,section})=>{
      const part=lessons?.get(id)?.sections.find(s=>s.id===section);
      return line('recent|'+id,part?.title||label(byId.get(id)),'最近阅读 · '+byId.get(id).topic,
        {section:typeof section==='string'?section:''});
    }).join('')+'</div>':'';

    function entry(a,j){
      const here=today===a.id,done=readState(a)==='已读';
      const pass=t=>a.skill&&adaptive&&['独立通过','换条件复验通过'].includes(adaptive.status(a.id.slice(7),t,snapshot));
      const theory=pass('theory'),practice=pass('practice');
      const verified=theory&&practice?'已验证':theory?'数学通过':practice?'工程通过':'';
      const size=lessons?.get(a.id)?.sections.length;
      const sub=[a.skill&&j===5&&'周末实践',here&&'主线位置',done&&'已读',verified,
        a.skill&&size&&size+' 节'].filter(Boolean).join(' · ');
      // 读屏先报屏幕上的标题，再补全书目名与状态。周课号用自然语言读出，避免把 1.2 读成小数。
      const title=label(a),number=a.skill?a.id.slice(7).replace('-','.'):'';
      const accessible=[number&&'第'+number.replace('.','周第')+'课',title,
        !title.includes(a.title)&&a.title,sub].filter(Boolean).join('，');
      return line('read|'+a.id,title,sub,{cls:'readline',here,number,accessible});
    }
    function weekLine(w,i){
      const expanded=state.fold===i;
      const days=course.slice(i*6,i*6+6);
      return '<section data-week="'+i+'" class="week '+(expanded?'expanded':'')+'">'+
        line('fold|'+i,w.title,'',{cls:'weekline',number:pad(i+1),expanded})+
        (expanded?'<div class="daylist"><p class="exp-sub">'+esc(w.goal)+'</p>'+days.map(entry).join('')+
          '<div class="exp-delivery"><strong>本周交付</strong>'+esc(w.output)+'</div></div>':'')+'</section>';
    }
    function groupLine(name,i){
      const expanded=state.group===i;
      const list=software.filter(a=>a.topic===name);
      return '<section class="week">'+line('group|'+i,name,list.length+' 篇',{cls:'weekline',number:pad(i+1),expanded})+
        (expanded?'<div class="daylist">'+list.map(entry).join('')+'</div>':'')+'</section>';
    }
    // 认知课单独收录，不归入十二周完成数。仅使用随包公开标题与导语，搜索不读个人作答。
    function cognition(query=''){
      const q=normalize(query);
      const lessons=(window.RiverCognition||[]).filter(x=>normalize('每日认知课 '+x.title+' '+x.field+' '+x.intro).includes(q));
      if(!lessons.length)return '';
      if(!q)return '<a class="exp-line exp-cognition" href="cognition.html#contents"><span class="exp-item">每日认知课</span><small>判断与迁移 · '+lessons.length+' 篇</small><span aria-hidden="true" class="exp-arrow">›</span></a>';
      return heading('每日认知课 · '+lessons.length)+lessons.map(x=>'<a class="exp-line" href="cognition.html#'+esc(x.id)+'"><span class="exp-item">'+esc(x.title)+'<small>'+esc(x.field)+'</small></span><span aria-hidden="true" class="exp-arrow">›</span></a>').join('');
    }
    // 滑动时把这一周的真实课程提到第一组，其余仍按周次可查。只换视图，不写入已读或主线位置。
    let previewWeek=Number.isInteger(state.preview)&&weeks[state.preview]?state.preview:state.fold>=0?state.fold:focusWeek;
    if(!deep&&state.fold>=0&&!Number.isInteger(state.featured))state.featured=previewWeek;
    let drag=null,ignoreTap=0;
    function weekList(){
      if(deep||!Number.isInteger(state.featured)||!weeks[state.featured])return weeks.map(weekLine).join('');
      const k=state.featured;
      return weekLine(weeks[k],k)+'<h3 class="ea-rest">其他周次</h3>'+
        weeks.map((w,i)=>i===k?'':weekLine(w,i)).join('');
    }
    const sceneStage=i=>i<2?0:i<6?1:i<10?2:3;
    /** 四段旅程共用远山和水面，近景按课程阶段更换。所有图元均为本地矢量，前景移动更快。 */
    function landscape(i){
      const stage=sceneStage(i);
      const sun=232+(i*17)%59, y=32+(i*19)%27;
      const instruments=[
        '<g transform="translate(293 76)"><path d="M-16 35L0 0 16 35M-9 21H9" stroke-width="3"/><g transform="rotate(-35)"><path d="M-28 -18 Q0 24 28 -18Z" fill="currentColor"/><path d="M-25 -18L0 -32 25 -18M0 -32V0"/><circle cy="-32" r="3" fill="currentColor"/></g></g>',
        '<g transform="translate(296 65)"><path d="M-8 38L-5 0H5L9 38" fill="#fff8e8"/><path d="M-6 11H6L7 18H-7M-6 27H7L8 34H-8" fill="#ec7549" stroke="none"/><path d="M-9 1H9M-5 0V-11H5V0" fill="#ffdf87"/><path fill="currentColor" d="M-8 -11L0 -18 8 -11Z"/><path d="M0-18V-24M-3-6H3"/></g>',
        '<path d="M170 10 Q270 71 393 0"/><g transform="translate(264 37)"><path d="M0 -3V7L-6 13H6L0 7"/><rect x="-13" y="13" width="26" height="19" rx="6" fill="#ffe2a2"/><path d="M-12 25H12M0 13V25M-7 14V25M7 14V25"/><path d="M-6 32H6" stroke-width="4"/></g>',
        '<g transform="translate(284 75)"><path d="M-31 25H27L15 33H-19Z" fill="currentColor"/><path d="M-2 25V-23L-28 20H-2M3 19V-18L23 19Z" fill="#fff6d5" stroke-width=".7"/><path d="M-2 -23V-30L13 -27L-2 -24" fill="#fb7548"/></g>'
      ];
      // 波光稀疏地落在太阳倒影上，限定绘制区域，避免每帧重算路径。
      const ripples=Array.from({length:17},(_,j)=>'M'+(sun-25+(j*17)%32)+' '+(93+j*3)+'h'+(5+(j*13)%26)).join('');
      return '<svg viewBox="0 0 360 152" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
        '<g data-plane="12"><circle cx="'+sun+'" cy="'+y+'" r="35" fill="var(--sun)" opacity=".23"/><circle cx="'+sun+'" cy="'+y+'" r="24" fill="var(--sun)"/>'+
        '<path stroke="var(--glow)" stroke-width="1.8" stroke-linecap="round" opacity=".8" d="M209 42h42m-28 4h18m51-14h30m-21-4h31m-75 27h18"/>'+
        '<path d="M0 84L138 59 161 62 194 43 222 66 259 48 297 78 350 26 394 65V121H0Z" fill="var(--ridge)" />'+
        '<path d="M146 68L194 43 178 61 182 61 168 74M259 48L238 60 247 58 240 69M350 26L316 60 333 49 319 72" fill="var(--glow)" opacity=".65"/></g>'+
        '<g data-plane="26"><path fill="var(--hill)" d="M-40 85L106 75 164 84 205 64 223 71 230 69 253 85 270 80 289 87 350 55 366 60 409 37V119H-40Z"/>'+
        '<path fill="var(--lake)" d="M-44 90H404V162H-44Z"/><path stroke="var(--glow)" stroke-linecap="round" opacity=".8" d="'+ripples+'"/>'+
        '<path d="M104 94h67m10 0h21m-18 10h32m-10 5h26m67 0h65m-170 12h47m-9 5h33" stroke="var(--hill)" opacity=".64"/>'+
        '<path d="M211 27q5-1 8 3 1-4 6-5m7 5q4-2 7 2 1-4 6-4" fill="none" stroke="var(--inkhill)" stroke-linecap="round"/></g>'+
        '<g data-plane="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" color="var(--inkhill)">'+
        instruments[stage]+(stage===3?'':'<path fill="var(--inkhill)" d="M207 117L240 113 262 102 282 104 296 96 319 100 348 76 410 49V121Z"/>')+
        '<path fill="var(--inkhill)" d="M-60 106Q70 101 119 131L172 137L209 164H-60ZM214 164L276 138 302 134 352 116 410 110V164Z"/>'+
        '<path fill="var(--inkhill)" stroke="none" d="M324 132l9-21h-4l7-14-3 0 6-15 7 15h-4l8 14h-4l9 21 M342 133l11-29h-5l9-18h-5l10-23 20 60Z"/></g></svg>';
    }
    function frame(i){
      const w=weeks[i],read=course.slice(i*6,i*6+6).filter(a=>readState(a)==='已读').length;
      return '<div class="ea-face" data-tone="'+sceneStage(i)+'">'+landscape(i)+
        '<div class="ea-caption"><small>第 '+pad(i+1)+' 周　/　'+weeks.length+' 周</small><b>'+esc(w.title)+
        '</b><span>已读 '+read+' / 6　·　查看课程 '+icon('right',14)+'</span></div></div>';
    }
    function atlas(){
      if(deep)return '';
      return '<div class="exp-atlas" role="group" aria-label="十二周主线，左右滑动预览，轻点查看课程">'+
        '<button type="button" class="ea-open" data-do="atlas-open" aria-live="polite">'+frame(previewWeek)+'</button>'+
        '<div class="ea-controls"><button aria-label="预览上一周" data-do="atlas-prev">'+icon('right',18)+'</button>'+
        '<button aria-label="预览下一周" data-do="atlas-next">'+icon('right',18)+'</button></div></div>';
    }
    const calm=()=>document.documentElement.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches;
    function flip(direction){
      const card=results.querySelector('.ea-open');
      if(!card)return;
      const prev=card.querySelector('.ea-face:last-child');
      previewWeek=(previewWeek+direction+weeks.length)%weeks.length;
      state.preview=state.fold=state.featured=previewWeek;
      const list=results.querySelector('.ea-weeks');
      // 重绘课程组，保留输入、手势目标及焦点，避免边读边切换时被送到页面开头。
      list.innerHTML=weekList();
      if(!calm()&&list.animate)list.animate([{opacity:.52},{opacity:1}],{duration:265,easing:'ease-out'});
      // 只保留一个离场图层。快速反向时以当前选中的一周为起点，按钮与焦点始终不替换。
      card.querySelector('[aria-hidden="true"].ea-face')?.remove();
      card.insertAdjacentHTML('beforeend',frame(previewWeek));
      const face=card.lastElementChild;
      prev.setAttribute('aria-hidden','true');
      if(calm()||!face.animate)prev.remove();
      else{
        const ease='cubic-bezier(.19,.78,.2,1)';
        const transition=prev.animate([{opacity:1},{opacity:0,transform:'translateX('+(-direction*14)+'%)'}],{duration:355,easing:ease,fill:'forwards'});
        transition.onfinish=transition.oncancel=()=>prev.remove();
        face.animate([{opacity:0},{opacity:1}],{duration:310,easing:'ease-out'});
        face.querySelectorAll('[data-plane],.ea-caption').forEach(el=>{
          const shift=Number(el.dataset.plane)||12;
          el.animate([{transform:'translateX('+(shift*direction)+'px)'},{transform:'none'}],{duration:370+shift*3,easing:ease});
        });
      }
      save();
    }
    function dropDrag(event){
      if(!drag||event.pointerId!==drag.id)return;
      // Android 会把隐式捕获从触到的文字层转移给整个按钮，子元素失去捕获不代表手势结束。
      if(event.type==='lostpointercapture'&&event.target!==drag.card)return;
      const {card,start,horizontal}=drag;
      const dx=event.clientX-start;
      drag=null;
      card.classList.remove('dragging');
      card.style.removeProperty('--offset');
      if(!horizontal||event.type!=='pointerup')return;
      ignoreTap=performance.now()+410;
      if(Math.abs(dx)>=Math.min(54,card.clientWidth*.14))flip(dx<0?1:-1);
    }
    results.addEventListener('pointerdown',event=>{
      const card=event.target.closest('.ea-open');
      if(!card||!event.isPrimary||event.button!==0)return;
      ignoreTap=0;
      card.setPointerCapture(event.pointerId);
      drag={card,start:event.clientX,y:event.clientY,id:event.pointerId,horizontal:false};
    });
    results.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id)return;
      const dx=event.clientX-drag.start,dy=event.clientY-drag.y;
      if(!drag.horizontal){
        if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
        if(Math.abs(dx)<=Math.abs(dy)){drag=null;return}
        drag.horizontal=true;
        drag.card.classList.add('dragging');
      }
      if(!calm())drag.card.style.setProperty('--offset',Math.max(-1,Math.min(1,dx/drag.card.clientWidth*2)));
    });
    for(const e of ['pointerup','pointercancel','lostpointercapture'])results.addEventListener(e,dropDrag);
    results.addEventListener('keydown',event=>{
      if(event.target.closest('.exp-atlas')&&['ArrowRight','ArrowLeft'].includes(event.key)){
        event.preventDefault();flip(event.key==='ArrowRight'?1:-1);
      }
    });

    function catalog(reuseTabs=false){
      const hardware=line('hardware|index','硬件精讲 · 4 篇','晶振与计时、信号带宽、输出阻抗、PWM 与 RC 滤波');
      const tabs=reuseTabs?'':'<div class="exp-tabs browsetabs" role="group" aria-label="浏览分类">'+
        ['十二周主线','软件方法','七个分站'].map((t,i)=>'<button data-do="facet|'+i+
          '" aria-pressed="'+(i===state.facet)+'">'+t+'</button>').join('')+'</div>';
      if(state.facet===2)return tabs+hardware+'<p class="exp-sub">分站需要联网，返回后可继续浏览本页。</p>'+sites.map(siteLink).join('');
      if(state.facet===1)return tabs+heading('软件工程方法',software.length+' 篇')+
        '<p class="exp-sub">按工程场景查阅软件方法与实践。</p>'+topics.map(groupLine).join('');
      return tabs+atlas()+rail()+hardware+cognition()+
        '<div class="exp-heading exp-plan"><h2>全部课程</h2><small>'+completed+' / '+course.length+' 已读</small>'+
        '<button data-do="pick-week" class="tlink">选周'+icon('down',15)+'</button></div>'+
        '<div class="ea-weeks">'+weekList()+'</div>';
    }
    // 同一读本里的多个命中保留各自的稳定小节 ID。最相关一节可直接点开，
    // 其余命中按课展开，返回时通过本机状态恢复原分组，不用下标推算位置。
    function readingResults(filter){
      const groups=new Map();
      for(const hit of core?.search(state.query)||[]){
        if(!byId.has(hit.lessonId))continue;
        if(!groups.has(hit.lessonId))groups.set(hit.lessonId,[]);
        groups.get(hit.lessonId).push(hit);
      }
      for(const a of filter(readings)){
        if(groups.has(a.id))continue;
        const first=lessons?.get(a.id)?.sections[0];
        groups.set(a.id,[{title:first?.title||a.title,sectionId:first?.id,
          path:[a.topic,first&&label(a)].filter(Boolean).join(' · '),context:a.concept}]);
      }
      if(!groups.size)return '';
      // 按课分批绘制，完整保留同一课里的其他命中。返回时先还原批次数，
      // 再由外壳设置滚动位置，避免宽泛关键词一次插入上百个按钮。
      let html=heading('课程与读本 · '+groups.size),count=0;
      for(const [id,hits] of groups){
        if(count++>=state.limit)break;
        const item=(hit,first)=>{
          const n=lessons?.get(id)?.sections.findIndex(s=>s.id===hit.sectionId);
          const path=hit.path+(n>=0?' · 第 '+(n+1)+' 节':'')+(hit.targetId?' · 原讲义':'');
          const target=hit.targetId||hit.sectionId;
          return line(first?'read|'+id:'hit|'+id+'|'+target,
            hit.title,path,{section:target,context:hit.context});
        };
        html+=item(hits[0],true);
        if(hits.length<2)continue;
        const open=state.expanded===id;
        html+='<button class="exp-more" data-do="more|'+id+'" aria-expanded="'+open+'">'+
          (open?'收起本课其他小节':'查看本课其余 '+(hits.length-1)+' 个匹配小节')+'</button>';
        if(open)html+='<div class="exp-extra">'+hits.slice(1).map(hit=>item(hit,false)).join('')+'</div>';
      }
      if(groups.size>state.limit)html+='<button type="button" class="exp-more" data-do="next-results">再看 '+
        Math.min(groups.size-state.limit,pageSize)+' 篇</button>';
      return html;
    }
    function matches(){
      const filter=search(state.query);
      function block(name,items,render){
        const list=filter(items);
        return list.length?heading(name+' · '+list.length)+list.map(render).join(''):'';
      }
      const term=core?.term?.(state.query.trim());
      const warning=core?'':'<p class="exp-sub">小节目录暂不可用，仍可按课名和摘要查找。</p>'+
        M.btn('重试加载小节目录','retry-map','secondary');
      const found=functions?functions(state.query):[];
      const result=(failed?M.btn('重试加载函数目录','retry','secondary'):loading?'<p role="status">正在打开函数目录…</p>':
          found.length?heading('函数 · '+found.length)+found.map(x=>line('py|'+x.id,x.fn,x.lib+' · '+x.use)).join(''):'')+
        (term?heading('术语 · 1')+line('term',term.name,term.definition):'')+
        block('硬件精讲',RiverHardware.items.map(a=>index(a,[a.title,a.id],[a.tags,a.intro,'硬件'])),a=>line('hardware|'+a.id,a.title,a.intro))+
        block('实验',models,x=>line('lab|'+x[0],x[1],x[2]))+readingResults(filter)+cognition(state.query)+block('分站',stations,siteLink);
      return warning+(result||'<p class="exp-empty" role="status">没有找到「'+esc(state.query)+
        '」。可以换一个关键词。</p><div class="exp-suggest">'+['滑动平均','FFT','np.diff','4.2'].map(q=>
          '<button data-do="suggest|'+q+'">'+q+'</button>').join('')+'</div>'+M.btn('清空搜索','clear','secondary'));
    }
    function showTerm(){
      const term=core?.term?.(state.query.trim());
      if(!term)return;
      const link=byId.has(term.lessonId)?M.btn('查完整知识点','consult','secondary'):'';
      const sheet=M.modal(term.name,[term.definition,term.example,term.warning].filter(Boolean)
        .map(t=>'<p>'+esc(t)+'</p>').join('')+link);
      if(link)sheet.querySelector('[data-do="consult"]').onclick=()=>{
        M.close();M.read(term.lessonId,term.sectionId,true);
      };
    }
    function restoreFocus(){
      const item=[...host.querySelectorAll('[data-do]'),...head.querySelectorAll('[data-do]')]
        .find(b=>b.dataset.do===state.focus);
      item?.focus({preventScroll:true});
      return item;
    }
    // 仅查询时加载真实函数库。同一时刻只有一个异步请求，按最新关键词展示；
    // 组合输入和离开页面时都不强行改焦点、回滚关键词或唤起键盘。
    async function loadFunctions(){
      loading=true;
      try{
        await M.load('function-desk.js');
        functions=window.RiverFunctions.search;
        if(!functions){
          // 更新途中如仍拿到旧版函数台，保留旧目录的检索能力。
          const rows=window.RiverFunctions.catalog().map(x=>index(x,[x.fn,x.id,x.lib],[x.use,'Python']));
          functions=query=>search(query)(rows);
        }
      }catch{failed=true}
      loading=false;
      if(!active||options.active?.()===false||composing||!state.query.trim())return;
      results.innerHTML=matches();
      if(state.focus)restoreFocus();
    }
    function draw(){
      const query=state.query.trim();
      if(query&&!functions&&!loading&&!failed)pending=loadFunctions();
      // 切换分类时保留原按钮和指示条。只换下方内容，读屏焦点不会在
      // 每次换栏时回到页面开头，途中反向点选也能从指示条当前位置接续。
      const tabs=!query&&results.querySelector(':scope > .exp-tabs');
      if(!tabs){results.innerHTML=query?matches():catalog();return}
      const html=catalog(true);
      tabs.querySelectorAll('button').forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(i===state.facet));
      });
      while(tabs.nextSibling)tabs.nextSibling.remove();
      tabs.insertAdjacentHTML('afterend',html);
    }
    function update(){
      if(composing||state.query===input.value)return;
      state.query=input.value;
      state.limit=pageSize;
      state.focus='';
      state.expanded='';
      delete state.anchor;
      scroll.scrollTop=0;
      draw();
      save();
    }
    // Android 上部分 WebView 不识别 oncompositionstart 属性，必须显式监听组合事件。
    input.addEventListener('compositionstart',()=>{composing=true});
    input.addEventListener('compositionend',()=>{
      composing=false;
      if(input.value===state.query)draw();
      else update();
    });
    input.oninput=e=>{if(!e.isComposing)update()};
    // 先交给输入法处理候选字。提交后下箭头或回车把焦点送到首条结果，
    // 不自动打开链接，避免键盘确认选词时误进入课程。
    input.addEventListener('keydown',e=>{
      if(composing||e.isComposing){if(e.key==='Escape')e.stopPropagation();return}
      if(e.key==='Escape'&&input.value){
        e.preventDefault();input.value='';update();
      }else if((e.key==='ArrowDown'||e.key==='Enter')&&state.query.trim()&&!loading){
        const first=results.querySelector('.exp-line');
        if(first){e.preventDefault();first.focus()}
      }
    });
    // 输入框失焦会立即恢复底栏。若在按下和松开之间恢复，末行会被底栏接管，
    // 点一下“再看”就失效。只延后按钮的鼠标默认聚焦，保留触摸滑动与键盘导航。
    results.addEventListener('mousedown',e=>{
      if(e.button===0&&document.activeElement===input&&e.target.closest('button[data-do]'))e.preventDefault();
    });
    function click(e){
      if(!active||options.active?.()===false)return;
      const button=e.target.closest('[data-do]');
      if(!button||button.dataset.do==='back')return;
      const [action,id]=button.dataset.do.split('|');
      e.stopPropagation();
      state.focus=button.dataset.do;
      delete state.anchor;
      if(action==='hardware'){save();return M.hardware(id)}
      if(action==='clear'||action==='clear-input'){composing=false;input.value='';update();input.focus();return}
      if(action==='atlas-next'||action==='atlas-prev'){
        flip(action==='atlas-next'?1:-1);return;
      }
      if(action==='atlas-open'){
        if(e.detail&&performance.now()<ignoreTap)return;
        state.fold=state.featured=previewWeek;state.focus='fold|'+previewWeek;
        draw();
        const line=restoreFocus();
        if(line)scroll.scrollTop+=line.getBoundingClientRect().top-scroll.getBoundingClientRect().top-10;
        save();return;
      }
      if(action==='pick-week'){M.weeks();return}
      if(action==='suggest'){
        composing=false;input.value=id;update();input.focus({preventScroll:true});return;
      }
      if(document.activeElement===input)button.focus({preventScroll:true});
      if(action==='retry'){failed=false;draw();return}
      if(action==='retry-map'){M.refresh();return}
      if(action==='term'){showTerm();return}
      if(action==='next-results'){
        const seen=results.querySelectorAll('[data-do^="read|"]').length;
        state.limit+=pageSize;
        draw();
        const next=results.querySelectorAll('[data-do^="read|"]')[seen];
        state.focus=next?.dataset.do||'';
        next?.focus({preventScroll:true});
        if(next&&next.getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)
          next.scrollIntoView({block:'nearest',behavior:'instant'});
        save();return;
      }
      if(action==='more'){
        state.expanded=state.expanded===id?'':id;
        const y=button.getBoundingClientRect().top;
        draw();
        const next=restoreFocus();
        if(next)scroll.scrollTop+=next.getBoundingClientRect().top-y;
        save();return;
      }
      if(action==='fold'||action==='group'){
        // 记录按下时的相对位置，先重算列表高度再纠正滚动。自动滚动锚定和动效都不参与计算。
        const y=button.getBoundingClientRect().top;
        state[action]=state[action]===Number(id)?-1:Number(id);
        if(action==='fold'&&state.fold>=0&&!deep)state.preview=state.featured=previewWeek=state.fold;
        draw();
        const next=host.querySelector('[data-do="'+action+'|'+Number(id)+'"]');
        const top=scroll.getBoundingClientRect().top;
        scroll.scrollTop+=next.getBoundingClientRect().top-(y>top+scroll.clientHeight*.45?top+12:y);
        restoreFocus();
      }else if(action==='facet'){
        state.facet=Number(id);
        scroll.scrollTop=0;
        draw();
        restoreFocus();
      }
      if(action==='read'&&!state.query.trim()){
        state.anchor={top:button.getBoundingClientRect().top-scroll.getBoundingClientRect().top,y:scroll.scrollTop};
      }
      save();
      if(action==='read'||action==='recent'||action==='hit'){
        const section=button.dataset.section||undefined;
        M.read(id,section,true,action==='recent'?reading.recentPoint?.(id,section):undefined);
      }
      else if(action==='list')M.list(id);
      else if(action==='lab')M.lab(id);
      else if(action==='py')M.lab('python',id);
    }
    host.addEventListener('click',click);
    head.addEventListener('click',click);
    draw();
    if(deep&&!options.restoreY&&!state.focus){
      const item=host.querySelector('.week.expanded');
      if(item)scroll.scrollTop+=item.getBoundingClientRect().top-scroll.getBoundingClientRect().top-12;
    }
    if(state.focus){
      const item=restoreFocus(),anchor=state.anchor;
      // 首次查阅后，“最近阅读”会插到周标题之前。只在外壳恢复旧滚动位置的那一帧校正，
      // 用户已开始滚动或改查别的关键词时，不让过期定位覆盖新操作。
      if(item&&Number.isFinite(anchor?.top)&&anchor.y>0&&anchor.y===options.restoreY){
        requestAnimationFrame(()=>{
          if(!active||options.active?.()===false||!item.isConnected||state.anchor!==anchor)return;
          if(Math.abs(scroll.scrollTop-anchor.y)>1)return;
          scroll.scrollTop+=item.getBoundingClientRect().top-scroll.getBoundingClientRect().top-anchor.top;
        });
      }
    }
    function cleanup(){
      active=false;
      host.removeEventListener('click',click);
      head.removeEventListener('click',click);
    }
    // 刷新后若恢复的是查询结果，先让真实函数行占好位置，再由外壳恢复纵向断点。
    return pending?pending.then(()=>cleanup):cleanup;
  }
  window.RiverExplore=Object.freeze({mount});
})();
