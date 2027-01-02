/* 随身读本「今日」。课号与先后次序交给推荐器，页面仅按当前时间选择同一课的入口。
 * 这里不创建试题、记录成绩或写入学习日，恢复图表也不会触发一次新的用户操作。 */
(()=>{
  'use strict';
  const first='course-1-1',filterId='course-4-2';
  const graphs={'course-1-1':'angle','course-1-2':'diff','course-4-2':'filter'};
  const steps=['回忆与诊断','预测','观察','理解原理','实现与反例','迁移'];
  const labels={scene:'概念与案例',principle:'原理',workshop:'动手观察',example:'算例',practice:'练习',code:'代码实现',travel:'直线运动'};
  const numberOf=id=>id.slice(7);
  const topic=a=>a.skill?'第 '+a.id.split('-')[1]+' 周 · 第 '+a.id.split('-')[2]+' 课':a.topic;
  const filterState=()=>RiverLabs.filterState?.()||RiverResume.get('window/filter')||
    {...RiverLabs.defaults('filter'),points:5,...RiverResume.get('lab/filter')};

  /** 四个高频入口共用本地图形，不取远端封面，也不为显示目录预加载课程。 */
  function shortcuts(){
    const tile=(name,body)=>'<svg aria-hidden="true" class="quick-'+name+'" width="40" height="40" viewBox="0 0 40 40" fill="none">'+body+'</svg>';
    const book=tile('book',
      '<path fill="#9272fa" d="M3 10Q11 7 20 13Q29 7 37 10V33Q29 30 20 36Q11 30 3 33Z"/>'+
      '<path fill="#c7b7ff" d="M6 6Q14 6 20 12V32Q14 27 6 28Z"/><path fill="#7453dc" d="M20 12Q26 6 34 6V28Q26 27 20 32Z"/>'+
      '<path d="M10 13l6 2m-6 4 6 2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'+
      '<path fill="#ffbe35" stroke="var(--paper)" stroke-width="1.5" d="M30 1Q31 9 38 10Q31 11 30 19Q29 11 22 10Q29 9 30 1Z"/>');
    const news=tile('news',
      '<rect x="9" y="11" width="29" height="24" rx="5" fill="#dd5724"/>'+
      '<path fill="#ff8745" d="M3 9Q3 5 7 5H28Q32 5 32 9V30Q32 34 35 35H9Q3 35 3 29Z"/>'+
      '<path fill="#fff" d="M8 10H27V13H8Z"/><rect x="8" y="17" width="9" height="11" rx="1.5" fill="#ffdfa2"/>'+
      '<path d="M21 18H27M21 23H27M21 28H25" stroke="white" stroke-width="2" stroke-linecap="round"/>');
    const plan=tile('plan',
      '<rect x="4" y="6" width="32" height="30" rx="7" fill="#a1e9da"/>'+
      '<path fill="#15aa94" d="M4 13Q4 6 11 6H29Q36 6 36 13V15H4Z"/>'+
      '<path stroke="#136e69" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" d="M13 4V9M27 4V9M11 22L15 19V30M21 22C21 17 31 18 28 24L21 30H29"/>');
    const more=tile('more',
      '<rect x="5" y="5" width="13" height="13" rx="4" fill="#4284ff"/><circle cx="29" cy="11.5" r="7" fill="#93c5ff"/>'+
      '<rect x="5" y="22" width="13" height="13" rx="4" fill="#93c5ff"/><path d="M23 28.5H34M28.5 23V34" stroke="#377af8" stroke-width="3.7" stroke-linecap="round"/>');
    return '<nav data-today-shortcuts aria-label="今日快捷入口">'+
      '<a class="today-cognition" href="cognition.html#continue" aria-label="认知课，继续每日认知课">'+book+'认知课</a>'+
      '<a class="today-radar" href="radar/" aria-label="新闻资讯，工程日报">'+news+'新闻资讯</a>'+
      '<button data-do="quickWeeks" aria-haspopup="dialog">'+plan+'十二周计划</button>'+
      '<button data-do="quickMore" aria-haspopup="dialog">'+more+'更多</button></nav>';
  }

  /** 每课直接给出一段可读的解释和三步示意。三点只表示阅读顺序，不表达时间比例或掌握程度。
   * 目录随壳加载，图解无需初始化实验，也不发出阅读或答题事件。旧目录仍可显示概念原文。 */
  function lessonGuide(a,M){
    const {esc,icon}=M;
    const guide=a.guide;
    const text=a.id===first?
      '从采样到取用的时间叫数据年龄。轴每分钟转 1200 圈，等得越久，读数就越落后。':a.concept;
    const diagram=guide?'<ol class="river-path" aria-label="本课示意图">'+
      [1,3,5].map(i=>'<li><b>'+esc(guide[i])+'</b><i aria-hidden="true"></i><span>'+esc(guide[i+1])+'</span></li>').join('')+
      '</ol>':'';
    return '<section data-today-guide aria-label="本课导读"><div class="river-guide-head">'+
      '<h2>'+esc(guide?.[0]||'本课导读')+'</h2>'+
      '<button class="today-outline" data-do="homeDir" aria-haspopup="dialog">本课目录'+icon('right',15)+'</button></div>'+
      '<p>'+esc(text).replace(/(\d) (?=μs|ms|mm|转\/分|m\/s|Hz)/g,'$1\u00a0')+'</p>'+diagram+
      '<p class="river-example">'+esc(a.example)+'</p></section>';
  }

  /** 联网沿用日报的固定地址。无网时打开包内带刊期的副本，不改写原链接或生成虚假更新。 */
  function openIssue(event){
    if(navigator.onLine!==false||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    location.assign(event.currentTarget.dataset.archive?'radar-archive.html':'radar-index.html');
  }

  /** 更多面板只列目的地。通过原路由打开，临时试算不会改写主线课程、完成度或实验断点。 */
  function moreChoices(M){
    const actions={
      software:()=>M.shelf(1),sites:()=>M.shelf(2),
      python:()=>M.lab('python',null,{temporary:true}),filter:()=>M.lab('filter',null,{temporary:true}),
      perf:()=>M.lab('perf',null,{temporary:true}),
      recent:()=>M.list('recent'),star:()=>M.list('star'),question:()=>M.list('question'),review:()=>M.list('review')
    };
    const section=(label,items)=>'<section><h3>'+label+'</h3><div>'+items.map(([key,symbol,title,hint])=>{
      const inside=M.icon(symbol,20)+'<span><b>'+title+'</b><small>'+hint+'</small></span>';
      return actions[key]?'<button data-do="quick|'+key+'">'+inside+'</button>':
        '<a href="'+key+'"'+(key==='radar/archive.html'?' data-archive="true"':'')+'>'+inside+'</a>';
    }).join('')+'</div></section>';
    const sheet=M.modal('更多内容','<div class="quick-sheet">'+
      section('专题与资讯',[
        ['cognition.html#contents','book','认知课目录','按主题选读'],
        ['radar/archive.html','file','往期日报',navigator.onLine===false?'随包存档':'按日期回看'],
        ['https://riververse.github.io/ai-fieldnotes/','outward','AI 现场','新闻与实践 · 联网'],
        ['sites','explore','七个分站','工程与生活 · 联网']])+
      section('方法与实验',[
        ['software','code','软件方法','架构、并发与测试'],['python','lab','Python 试算','换输入看函数输出'],
        ['filter','wave','滑动平均','对照滤波与延迟'],['perf','chip','固件性能回归','比较耗时与超时']])+
      section('我的学习',[
        ['recent','clock','最近阅读','回到读过的小节'],['star','bookmark','我的收藏','重读标记的内容'],
        ['question','chat','我的疑问','接着上次的问题'],['review','return','待复练','换个条件再验证']])+'</div>');
    sheet.querySelector('[data-archive]').addEventListener('click',openIssue);
    sheet.querySelector('.quick-sheet').addEventListener('click',event=>{
      const button=event.target.closest('button[data-do]');
      if(!button)return;
      const act=actions[button.dataset.do.slice(6)];
      if(act){M.close();act()}
    });
  }

  /** 课程封面沿用江河、远山与一叶帆。山水只占下半幅，标题增长时让天空往上延展。
   * 太阳位置对应学习阶段，不代表钟点或学习进度。所有图元本地绘制，首屏不请求图片。 */
  function riverCover(id){
    const week=Number(id.split('-')[1])||0;
    const x=week?286-(week-1)*5:252;
    const glints=Array.from({length:22},(_,i)=>{
      const half=4+(i*17%23)*(1-i/34);
      return 'M'+(x-half+(i*5%11)-6)+' '+(121+i*3)+'h'+(half*2);
    }).join('');
    // 树影只沿右岸生长。小船和倒影共用一个坐标系，缩放时不会错位。
    const grove=Array.from({length:24},(_,i)=>{
      const size=.19+(i*11%13)*.026+i*.015;
      return '<path transform="translate('+(282+i*4)+' '+(122-i*1.54)+') scale('+size+')" d="M0 1v-36l-6 17h3l-6 12h4l-5 7h20L5-6h4L3-18h3L0-35Z"/>';
    }).join('');
    return '<svg class="river-print" viewBox="0 0 368 206" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
      '<defs><linearGradient id="rp-haze" x2="0" y2="1"><stop stop-color="var(--sky-top)"/><stop offset=".58" stop-color="var(--sky-low)"/></linearGradient>'+
      '<linearGradient id="rp-lake" x2=".16" y2="1"><stop stop-color="var(--lake-top)"/><stop offset="1" stop-color="var(--lake-bottom)"/></linearGradient></defs>'+
      '<path fill="url(#rp-haze)" d="M0 0H368V150H0Z"/>'+
      '<circle class="river-sun" cx="'+x+'" cy="65" r="23" fill="var(--sun-disc)"/>'+
      '<path stroke="var(--mist)" stroke-linecap="round" opacity=".7" d="M230 66h46m-22 3h34m18-21h27m-16 4h42M90 82h52"/>'+
      '<path fill="var(--far)" d="M0 83 26 73 41 76 72 64 88 70 103 68 155 94 191 79 206 82 237 68 258 80 265 77 299 96 343 69 368 60V125H0Z"/>'+
      '<path fill="var(--mist)" opacity=".64" d="M23 84 72 64 88 70 103 68 143 89 97 74 90 75 70 69 61 74 54 73ZM177 88 237 68 258 80 265 77 281 88 253 82 233 73 222 79 219 77 200 86Z"/>'+
      '<path fill="var(--mid)" d="M0 57 25 66 38 64 60 75 68 74 86 84 100 88 112 96 146 101 165 108 200 112 225 119H0ZM174 120 236 99 264 96 287 83 302 83 311 76 328 72 355 45 368 47V124Z"/>'+
      '<path fill="var(--near)" d="M0 73Q34 79 61 95T114 108L165 119H0ZM226 120 269 109 285 99 300 100 317 93 341 83 368 60V121Z"/>'+
      '<path fill="url(#rp-lake)" d="M0 118H368V206H0Z"/>'+
      '<path fill="var(--mid)" opacity=".55" d="M0 117H173L89 127 100 130 0 154ZM234 118H368V150L291 128 320 126Z"/>'+
      '<g fill="var(--shore)">'+grove+'<path d="M233 119 298 114 321 104 341 100 368 76V133L325 123Z M0 94L40 109 95 117 107 121 0 125Z"/></g>'+
      '<path fill="var(--shore)" opacity=".48" d="M0 124 70 122 26 129 45 131 0 136ZM343 123 368 124V160L337 148 354 144 318 137 348 134 289 127Z"/>'+
      '<g stroke-linecap="round" stroke-width="1.2"><path d="'+glints+'" stroke="var(--sun-disc)" opacity=".73"/>'+
      '<path d="M40 128h107m-36 4h78m-24 9h37m-130 14h36m57 18h56m-11 12h18m78-44h26m-14 42h33m-137-57h33" stroke="var(--mist)" opacity=".58"/></g>'+
      '<g class="river-sail" transform="translate(272 160)"><path d="M-13 0H14L9 4H-8Z" fill="#102f48"/>'+
      '<path d="M0-38V0" stroke="#294558"/><path d="M-2-33Q-5-17-12-3H-2Z" fill="#ff7845"/>'+
      '<path d="M2-35 2-3H16Q12-18 2-35Z" fill="#fffdf0"/><path fill="#ffe1a8" opacity=".68" d="M-8 7H12L-6 9H9L0 12H7L-4 15H3L-1 24Z"/>'+
      '<path stroke="#fffef6" opacity=".8" d="M-32 4H-7M4 5H22M-16 7H-9"/></g>'+
      '<path stroke="var(--shore)" stroke-width="1.4" stroke-linecap="round" fill="none" d="M183 53q5 0 7 4 2-5 8-6m8-10q4 0 6 3 1-3 5-4m-44 21q3 0 4 2 1-2 4-3"/>'+
    '</svg>';
  }

  /** 实验内的插图只表达课程类别。读数和验收以交互实验为准。 */
  function chapterArt(id){
    const week=Number(id.split('-')[1])||0;
    const signal=week>=3&&week<=6;
    const chip=()=>'<g transform="translate(58 53) rotate(-29) scale(1 .8)" stroke="currentColor">'+
      [0,90,180,270].map(n=>'<g transform="rotate('+n+')">'+Array.from({length:8},(_,j)=>
        '<path stroke-width="2.4" d="M'+(j*6-21)+' -42v11"/>').join('')+'</g>').join('')+
      '<rect x="-32" y="-32" width="64" height="64" rx="7" fill="url(#ed-metal)" stroke-width="2"/>'+
      '<rect x="-22" y="-22" width="44" height="44" rx="4" fill="var(--ed-core)"/>'+
      '<path d="M-12-8L-19 0 -12 8M12-8L19 0 12 8M5-12L-5 12" stroke-width="3"/><circle cx="-26" cy="-26" r="2.4" stroke="none" fill="#fa813c"/></g>';
    const control=()=>'<path d="M6 75H28V29H110" stroke="#ed8345" stroke-width="2" stroke-dasharray="4 3"/>'+
      Array.from({length:8},(_,j)=>'<path stroke="url(#ed-stroke)" stroke-width="1.7" d="M6 '+(75+j*1.6)+' H28 C34 '+(10+j*4)+' 43 '+(-13+j*6)+' 61 '+(31+j*1.1)+' S86 27 109 29"/>').join('')+
      '<circle cx="28" cy="75" r="4" fill="#ff8a42"/>';
    const constellation=()=>'<path stroke="var(--ed-rim)" d="M20 31L53 17 94 23 100 69 52 92 18 75ZM53 17L52 92M20 31L100 69M18 75L94 23"/>'+
      [[20,31],[53,17],[94,23],[100,69],[52,92],[18,75],[55,48]].map(([x,y],n)=>
        '<circle cx="'+x+'" cy="'+y+'" r="'+(n===6?12:8)+'" stroke="currentColor" fill="'+(n===6?'#fdb358':'url(#ed-metal)')+'"/>').join('');
    const drawing=(!id.startsWith('course-')||week===2||week===7||week===8)?chip():week>10?constellation():week>=9?control():signal?Array.from({length:16},(_,n)=>{
      const y=35+n*2;
      return '<path d="M4 '+y+'Q24 '+(y-53+n*2)+' 50 '+y+'T108 '+(y-7)+'" stroke-width="1.15" stroke="url(#ed-stroke)"/>';
    }).join(''):'<g transform="translate(57 48) rotate(-32) scale(1 .65)">'+
      '<g stroke="url(#ed-stroke)" stroke-width="1.3">'+[17,14,11,8,5,2].map(y=>'<circle cy="'+y+'" r="40"/>').join('')+'</g>'+
      '<circle r="40" stroke="var(--ed-rim)" fill="url(#ed-metal)"/><circle r="34" stroke-width="7" stroke="currentColor" stroke-dasharray="1.2 2.14"/>'+
      '<circle r="24" stroke-width="2" stroke="var(--ed-rim)"/><circle r="19" fill="var(--ed-core)" stroke="currentColor"/>'+
      '<circle r="13" stroke="url(#ed-stroke)" stroke-width="5"/><path d="M0-41V-22" stroke="#fa813c" stroke-width="4"/>'+
      '<circle cy="-34" r="4" fill="#ff8746"/></g>';
    return '<svg class="ed-art" viewBox="0 0 116 104" fill="none" focusable="false" aria-hidden="true">'+
      '<defs><linearGradient id="ed-stroke" x2="1" y2=".35"><stop stop-color="#79c9ff"/><stop offset=".5" stop-color="#1358ee"/><stop offset="1" stop-color="#54aeff"/></linearGradient>'+
      '<linearGradient id="ed-metal" x2=".8" y2=".6"><stop stop-color="var(--ed-rim)"/><stop offset=".6" stop-color="var(--ed-core)"/><stop offset="1" stop-color="var(--ed-rim)"/></linearGradient></defs>'+
      '<g class="ed-mark">'+drawing+'</g></svg>';
  }

  /** 首屏的问题始终以图上当前预算为准。单题独立工况留在短测，不写回观察图。 */
  function filterIntro(){
    const {budget=3,cost=0}=filterState();
    const duration=cost?'总时限为 '+budget+' ms，其他环节占 '+cost+' ms。平均结果需要在 '+Number((budget-cost).toFixed(4))+' ms':'要求从第一次采到 200 mm 起，'+budget+' ms';
    return '原始位置从 100 mm 变为 200 mm 后保持不变。屏幕显示最近几次读数的平均值。'+duration+' 内显示值至少达到 190 mm。';
  }

  /** 只展示与当前课程相符的续学位置。点击图表调整参数仅影响图中结果，
   * 不用本地的图表操作替换原定的阅读、答题或日课。不同设备的时刻来自确认记录。 */
  function remoteFor(id){
    const point=RiverResume.current();
    if(!point?.meta?.remote||!point.value)return null;
    const [kind,ref]=point.key.split('/');
    if((kind==='lab'||kind==='window'?RiverLabs.course(ref)||ref:ref)!==id)return null;
    if(kind==='quiz'&&point.value.submitted)return null;
    const at=new Date(point.meta.at),label=point.meta.label;
    const from=label?' · 来自'+label:'';
    const time=Number.isFinite(+at)?at.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
    // 日课的观察步骤与独立实验共用图表条件。继续仍回原入口，不能因展示拍次改写焦点。
    const filter=ref==='filter'||kind==='day'&&id===filterId&&point.value.step===2?filterState():null;
    const stage=filter?'观察 · 第 '+filter.step+' 拍':kind==='day'?steps[point.value.step]:
      kind==='quiz'?'短测':['reader','read'].includes(kind)?labels[point.value.sectionId||point.value.section]||'阅读':RiverLabs.summary(ref)||'观察';
    const title=filter?'继续第 '+filter.step+' 拍实验':
      kind==='lab'?'继续上次实验':kind==='day'?'继续完整日课':kind==='quiz'?'继续答题':'继续阅读';
    return {key:point.key,cue:'继续上次学习'+from,stage,title,time,filter:!!filter};
  }

  /** 使用原课件图解。课程工作坊的 step 为零起档号，与长课实验分开保存。
   * 软件专题的课前观察只存在本机，恢复时先选档、再挂事件。 */
  async function workshop(host,a,active){
    const M=RiverMobile,R=RiverResume,local='work-'+a.id;
    if(a.part)await M.load('workshops.css','workshops.js','workshop-'+a.part+'.js');
    else await M.load('lead-plate.css','lead-plate.js');
    if(!active())return;
    // 标准工作坊自行管理 lab/work-*，在本页重复监听会重复入队。
    if(a.part)return RiverWorkshop.mount(host,a.id,true);
    RiverLeadPlate(host,a);
    const list=[...host.querySelectorAll('.rp-options button')];
    const saved=R.local(local)?.step;
    if(Number.isInteger(saved)&&list[saved])list[saved].click();
    function save(event){
      if(!list.includes(event.target.closest('button')))return;
      const step=list.findIndex(b=>b.getAttribute('aria-pressed')==='true');
      if(step<0)return;
      R.local(local,{step});
    }
    host.addEventListener('click',save);
    return ()=>host.removeEventListener('click',save);
  }

  /** 挂载唯一今日页。host 为独立正文，options 由随身壳传入。
   * 返回清理函数，在换页前注销断点订阅和实验；异步图解只写入本次挂载。 */
  function mount(host,{head,scroll,active,state,save}){
    const M=RiverMobile,R=RiverResume,B=RiverReading,A=RiverAdaptive;
    const {esc,icon,row,link,sect}=M;
    const rec=B.recommend();
    const a=RiverPocket.find(x=>x.id===rec.article?.id)||RiverPocket[0];
    const id=a.id,short=numberOf(id),articleTime=id===filterId?8:a.mins||7;
    // 选读软件专题时，推荐器仍会给出主线的下一课。不可把主线的错因和轨道套给软件文章。
    const task=a.skill&&rec.task?.lessonId===short?rec.task:{};
    const done=!!rec.closed,paused=!!(rec.paused||R.get('paused'));
    const ask=rec.reason==='ask',review=rec.scheduled||rec.reason==='review'||task.action==='review';
    const day=R.get('day/'+id),quiz=R.get('quiz/'+id),book=B.record(id);
    const reader=R.get('reader/'+id);
    const read=(reader?.mode==='main'&&reader)||R.get('read/'+id)||(book.status==='reading'?book:null);
    const practice=task.track==='practice',weekend=id.endsWith('-6');
    const completed=book.status==='read'||R.get('done/'+id);
    const continueDay=day&&R.current()?.key==='day/'+id;
    const times=[[3,'短测','先检验一个判断'],[articleTime,'选读','跟着算例读懂一个知识点']];
    if(articleTime===3)times.shift();
    if(a.skill)times.push([15,'针对练习','只验证一个薄弱点'],
      [weekend?150:45,weekend?'周末实践':'完整日课',weekend?'分段完成本周的工程任务':'走完六个步骤，另有 15 分钟选做']);
    const savedTime=state.minutes?.[id];
    let minutes=times.some(x=>x[0]===savedTime)?savedTime:articleTime;
    let remote=paused||review||ask||done?null:remoteFor(id);
    let queue=R.get('lab/angle')?.queue??18,cleanGraph,dead=false,busy=false,edited=false,timer;
    const live=()=>!dead&&active();
    const goQuiz=(engineer=practice,source='today')=>M.quiz(id,engineer,source);
    const goRead=()=>M.read(id);
    // 第一课的 scene 是折叠原稿锚点。进入当前教材首节，保留查阅时的主线位置。
    const preview=()=>M.read(id,id===first?'sample-age':'scene',!!read);
    const over=()=>id===first&&queue===19;
    const unfinished=quiz&&!quiz.submitted&&(!R.get('done/'+id)||
      (R.meta('quiz/'+id)?.at||'')>(R.meta('done/'+id)?.at||''));
    // 只对“新课短读”改成推导入口，避免一次调档覆盖复练、续题、暂停或选择的时长。
    function primary(){
      if(paused)return ['恢复学习',()=>{R.set('paused',null);M.toast('已恢复学习');M.refresh()}];
      if(ask)return ['查看我的疑问',()=>M.list('question')];
      if(review)return ['开始复练',()=>goQuiz(practice,'review')];
      if(done)return ['回顾今天的内容',goRead];
      if(remote)return [remote.title,()=>/^(?:reader|read)\//.test(remote.key)?goRead():R.go(remote.key)];
      if(unfinished)return ['继续答题',()=>goQuiz(quiz.track==='practice',quiz.source)];
      if(minutes>=45)return [day?'继续 · '+(steps[day.step]||'日课'):weekend?'开始周末实践':'进入完整日课',()=>M.day(id)];
      if(minutes===15)return ['开始针对练习',()=>goQuiz()];
      if(minutes===3&&articleTime!==3)return ['试一道短测',()=>goQuiz()];
      if(!state.minutes?.[id]&&continueDay)return ['继续 · '+steps[day.step],()=>M.day(id)];
      if(read)return ['继续阅读',goRead];
      if(over())return ['看这组推导',preview];
      return ['开始阅读',goRead];
    }
    function bind(parent,action,fn){
      const button=parent.querySelector('[data-do="'+action+'"]');
      if(button)button.onclick=()=>{if(live())fn()};
    }
    function timePanel(){
      const panel=M.modal('本次学习时长',times.map(([n,title,text])=>
        row('clock',n+' 分钟 · '+title,text,'minutes|'+n,0,minutes===n?'check':'right')).join('')+
        row('sliders','阅读设置','字号、行距、夜间与动效','todayPrefs')+
        '<p class="dim">切换时间只会改变学习入口，保留已完成的练习和阅读位置。</p>');
      bind(panel,'todayPrefs',()=>{M.close();M.prefs()});
      for(const [n] of times)bind(panel,'minutes|'+n,()=>{
        minutes=n;remote=null;(state.minutes||={})[id]=n;save();M.close();paint();
      });
    }
    function reasonPanel(){
      const evidence=paused?'当前已暂停，原有记录仍然保留。':review?task.reason||'已安排下次复练。':
        ask?'这篇还有疑问，解决后可回到原定任务。':rec.reason==='chosen'?'这是你亲自选定的课程。':
        task.reason||(read?'从上次的阅读位置继续。':'按主线顺序接续，先用一道题检验判断。');
      const gap=task.nextCheck||a.goal||a.concept;
      const panel=M.modal('今日推荐依据','<div class="notice">'+esc(evidence)+'</div>'+sect(esc(a.title))+
        '<p class="dim">'+esc(gap)+'</p>'+(a.skill?
          row('pulse','原理与数学',esc(A.status(short,'theory')),'axis|theory')+
          row('chip','实现与工程判断',esc(A.status(short,'practice')),'axis|practice',1):'')+
        row('clock','调整时间',minutes+' 分钟','duration')+row('book','回到读本',esc(topic(a)),'returnBook'));
      bind(panel,'duration',timePanel);
      bind(panel,'returnBook',()=>{M.close();goRead()});
      for(const t of ['theory','practice'])bind(panel,'axis|'+t,()=>{M.close();goQuiz(t==='practice')});
    }
    host.dataset.article=id;
    const week=a.skill&&window.RiverPocketWeeks?.[Number(id.split('-')[1])-1];
    const title=esc(a.title);
    const intro=paused?'主线已暂停。恢复后从上次的学习位置继续。':rec.scheduled?'已安排下次复练。也可以现在开始，换一组条件验证。':
      review?a.skill?'换一组条件验证'+(practice?'工程判断':'原理与数学')+'，保留已通过的记录。':'先回顾例子，再核对上次的判断。':
      done?(completed?'这篇已经读完。':'今天先到这里。')+'可以回看实验，或在下次学习时换个条件再验证。':
      id===first?'转轴以 1200 转/分匀速转动，采样到收齐数据用时 120 μs。只考虑数据延迟，位置误差要控制在 1° 内，收齐后最多还能等 18 个整微秒。':
      id==='course-1-2'?'计划每 250 μs 采一次。第 3 次采样晚了 50 μs，第 4 次仍按原计划采样。第 3 次之前的间隔拉长到 300 μs，之后的间隔缩短到 200 μs。':
      id===filterId?filterIntro():'';
    head.innerHTML=M.brand+'<button class="today-time" data-do="duration" aria-label="阅读时间与设置"></button>';
    const labTitle=graphs[id]?'动手试算':a.part?'动手验证':'实例对照';
    const labHint=({angle:'比较 18 和 19 μs',diff:'找出采样间隔的变化',filter:'改变平均窗口'})[graphs[id]]||'';
    // 只在封面提供一次主操作。概念直接读，实验展开后只补充工况，不再重复导读。
    host.innerHTML='<div class="todayPage pad">'+
      '<article class="river-feature">'+riverCover(id)+
        '<div class="river-byline"><button data-do="whyToday" class="whyToday kicker"></button>'+
        '<button class="river-mark" data-do="bookmarkToday"></button></div>'+
        '<h1 class="big">'+title+'</h1>'+
        '<button class="today-point" data-do="resumeHere" hidden></button>'+
        '<div class="river-play"><button id="pk-open"></button>'+
        '<button id="pk-ask" aria-label="有疑问" title="有疑问">'+icon('chat',21)+'</button></div>'+
      '</article>'+shortcuts()+
      '<div class="river-rows">'+lessonGuide(a,M)+
      '<details data-today-lab><summary>'+icon('lab')+'<b>'+labTitle+'</b><small>'+labHint+'</small>'+icon('down',17)+'</summary>'+
        '<div class="river-experiment"><div class="ed-cover"'+(intro?'':' hidden')+'>'+(intro?chapterArt(id):'')+'<p class="lead"></p></div>'+
        '<div id="hero"></div><div data-lab-note></div></div></details>'+
      (week&&a.goal?'<details class="today-goal"><summary>'+icon('cal')+'<b>学习目标</b>'+icon('down',17)+'</summary><div>'+
          '<p>'+esc(a.goal)+'</p><small>本周要交付</small><p>'+esc(week.output)+'</p></div></details>':'')+
      '<button class="river-field" data-do="hardware"><span>硬件精讲<small>晶振、带宽、输出阻抗与 PWM 滤波</small></span>'+icon('right',18)+'</button>'+
      '<div data-today-tail></div></div></div>';
    // 按下时再判断联网状态，避免用户打开首页后切换网络仍被送到错误的版本。
    bind(host,'hardware',()=>M.hardware());
    bind(host,'quickWeeks',M.weeks);
    bind(host,'quickMore',()=>moreChoices(M));
    host.querySelector('.today-radar').addEventListener('click',openIssue);
    const hero=host.querySelector('#hero'),tail=host.querySelector('[data-today-tail]');
    const lab=host.querySelector('[data-today-lab]'),note=host.querySelector('[data-lab-note]');
    bind(host,'whyToday',reasonPanel);bind(head,'duration',timePanel);
    bind(host,'resumeHere',goRead);
    const main=host.querySelector('#pk-open');
    host.querySelector('#pk-ask').onclick=()=>M.ask(id);
    bind(host,'homeDir',()=>M.homeDir(id));
    // 目标靠近底部时，把展开内容移到导航上方。只滚动本页容器，不影响封面或其他页面的断点。
    const goal=host.querySelector('.today-goal');
    goal?.addEventListener('toggle',()=>{
      if(!goal.open||!live())return;
      const box=scroll.getBoundingClientRect(), target=goal.getBoundingClientRect();
      const delta=Math.min(target.top-box.top-8,target.bottom-box.bottom+16);
      if(delta>0)scroll.scrollBy({top:delta,behavior:scrollBehavior()});
    });
    bind(host,'bookmarkToday',()=>{M.star(id);bookmark()});
    // 只有正文续读需要小节索引。缓存命中时直接渲染，冷启动先显示首图；
    // 索引加载后只更新这个入口，不重建正在操作的实验或改变用户选定的时长。
    const spot=host.querySelector('.today-point');
    const readingKey=read?.sectionId||read?.section;
    function showPoint(){
      if(!live())return;
      const show=readingKey&&primary()[1]===goRead&&!paused&&!done&&!review&&!ask&&!remote;
      const sections=show&&window.RiverReaderCore?.lesson(id)?.sections;
      const i=sections?sections.findIndex(s=>s.id===readingKey):-1;
      const savedTitle=show&&(sections?.[i]?.title||labels[readingKey]);
      spot.hidden=!savedTitle;
      if(!savedTitle)return;
      spot.innerHTML='<span>'+icon('book',19)+'</span><span><small>上次读到'+
        (i>=0?'　'+(i+1)+' / '+sections.length:'')+'</small><b>'+esc(savedTitle)+'</b></span>'+icon('right',16);
    }
    function bookmark(){
      const saved=!!R.get('star/'+id);
      const item=host.querySelector('[data-do="bookmarkToday"]');
      item.setAttribute('aria-pressed',String(saved));
      item.title=saved?'取消收藏':'收藏本篇';
      item.setAttribute('aria-label',item.title);
      if(!item.firstChild)item.innerHTML=icon('bookmark',21);
    }
    function paint(){
      if(!live())return;
      const status=paused?'已暂停':ask?'有疑问':review?'待复练':done?(completed?'今天已读':'今天已收尾'):
        unfinished?'继续短测':weekend?'周末实践':'今日选读';
      const cue=host.querySelector('.whyToday');
      cue.innerHTML=(remote?esc(remote.cue):esc(topic(a))+'<span>·</span>'+status)+icon('right',14);
      cue.setAttribute('aria-label',cue.textContent+'，查看今天的安排与推荐依据');
      head.querySelector('[data-do="duration"]').innerHTML=icon('clock',15)+'约 '+minutes+' 分钟'+icon('down',13);
      const lead=host.querySelector('.lead');
      lead.textContent=(id===filterId&&!done&&!paused&&!review?filterIntro():intro)
        .replace(/(\d) (?=μs|ms|mm|转\/分|m\/s|Hz)/g,'$1\u00a0');
      showPoint();
      const [label,action]=primary();
      main.innerHTML=esc(label)+icon('arrow',16);
      main.dataset.track=unfinished&&!review?quiz.track:practice?'practice':'theory';
      main.onclick=action;
      const tips=id===filterId?'用「上一拍」和「下一拍」比较输出。正文第 3 节可以调整窗口长度和采样周期。':
        id==='course-1-2'?'选「晚 50 μs」，观察前后两个间隔。单个间隔变长还不能证明丢帧。':'';
      const f=id===filterId&&read?filterState():null;
      note.innerHTML=(tips?'<div class="today-tips">'+icon('bulb',18)+'<span>'+tips+'</span></div>':'')+
        (f?'<small data-homebeat>实验保留在第 '+f.step+' 拍 · '+f.points+' 点平均</small>':'')+
        link(over()&&!paused?'看这组推导':label,'afterLab','arrow');
      bind(note,'afterLab',over()&&!paused?preview:action);
      tail.innerHTML=(remote?'<p class="dim">'+esc([remote.stage,remote.time].filter(Boolean).join(' · '))+'</p>':'')+
        (review&&!paused?link('先回顾这篇读本','returnBook','book'):'')+
        (done&&!review&&!paused?'<div class="spread">'+link('安排下次复练','reserve','return')+link('看看下一篇','nextLesson','right')+'</div>':'');
      bookmark();
      bind(tail,'returnBook',goRead);
      bind(tail,'reserve',()=>{B.review(id,true);M.toast('已安排下次复练');M.refresh()});
      bind(tail,'nextLesson',()=>RiverPocket.some(b=>b.id===a.next)?M.read(a.next):M.open('library'));
    }
    paint();
    function changed(value){
      if(!live())return;
      edited=true;
      if(id===first)queue=value.queue;
      // 仅给图标一个有限的回弹。主仪表不参与动画，快速改档时以最后输入为准。
      const mark=host.querySelector('.ed-mark');
      if(mark?.animate&&!document.documentElement.classList.contains('still')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
        mark.getAnimations().forEach(motion=>motion.cancel());
        mark.animate([{transform:'rotate(0)'},{transform:'rotate(16deg)',offset:.42},{transform:'rotate(-3deg)',offset:.76},{transform:'rotate(0)'}],
          {duration:480,easing:'ease-out'});
      }
      if(remote?.filter)remote={...remote,stage:'观察 · 第 '+value.step+' 拍',title:'继续第 '+value.step+' 拍实验',cue:topic(a),time:''};
      else remote=null;
      paint();
    }
    function graphReady(){
      if(live())hero.removeAttribute('data-reserve');
    }
    function openGraph(){
      const name=graphs[id];
      hero.setAttribute('data-reserve','');
      if(name)cleanGraph=RiverLabs.mount(hero,name,{compact:true,open:M.lab,change:changed,
        ready:graphReady,
        refresh(value){if(id===first)queue=value.queue;paint()}});
      else workshop(hero,a,live).then(fn=>{if(live())cleanGraph=fn;else fn?.()}).catch(()=>{
        if(!live())return;
        hero.innerHTML='<p class="notice">暂时打不开图解，已保留阅读位置。</p>'+link('重新加载图解','retryGraph','return');
        bind(hero,'retryGraph',openGraph);
      }).finally(graphReady);
    }
    // 首次展开才挂载。再开时保持输入、图中游标和焦点，不用打开面板这个动作写学习进度。
    // 存在随身界面状态内，换到其他课时不继承展开状态。恢复时由外壳负责原滚动位置。
    let mounted=false,restoreLab=state.openLab===id;
    function scrollBehavior(){
      return document.documentElement.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
    }
    function ensureGraph(){
      if(mounted||!live())return;
      mounted=true;
      openGraph();
    }
    if(restoreLab){
      lab.open=true;
      ensureGraph();
    }
    lab.addEventListener('toggle',()=>{
      if(!live())return;
      const restoring=restoreLab&&lab.open;
      restoreLab=false;
      if(restoring)return;
      state.openLab=lab.open?id:null;
      if(lab.open){
        ensureGraph();
        // 只在主动展开时让题干和仪表一起进入视野，不在异步加载或调参后抢滚动。
        const top=lab.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
        if(top>scroll.clientHeight*.23){
          scroll.scrollTo({top:scroll.scrollTop+top-8,behavior:scrollBehavior()});
        }
      }else cleanGraph?.pause?.();
      save();
    });
    if(readingKey&&!window.RiverReaderCore?.lesson(id)){
      M.load('reader-core.js','reader-map.js').then(showPoint).catch(()=>{
        // 目录暂时不可用时保留原来的「继续阅读」，不重置任何断点。
      });
    }
    // 仅空闲时重取推荐。正在操作的图表由共享实验组件自己合并，保留播放和输入现场。
    hero.onpointerdown=()=>{busy=true};
    hero.onpointerup=hero.onpointercancel=()=>{busy=false};
    const unsubscribe=R.subscribe(event=>{
      if(!live()||!event.remote)return;
      if(event.keys.includes('star/'+id))bookmark();
      if(!event.keys.some(k=>/^(?:focus|paused|chosen|closed|day\/|quiz\/|reader\/|read\/|window\/|lab\/|review\/|question\/|done\/|fact\/)/.test(k)))return;
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if(!live())return;
        if(busy||edited||hero.contains(document.activeElement)||!document.querySelector('#overlay')?.hidden){
          if(!R.get('paused')&&R.current()?.meta?.remote)M.remote();
        }else M.refresh();
      },70);
    });
    return ()=>{dead=true;clearTimeout(timer);unsubscribe();cleanGraph?.()};
  }
  window.RiverToday={mount};
})();
