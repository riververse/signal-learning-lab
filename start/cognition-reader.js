/* 认知课阅读、迁移和作答。页面只写本机草稿，只有点击提交才把选中的题交给同步客户端。
 * 所有回答和反馈都按纯文本呈现。正文、插图、出处来自随包课程，私人内容不会写入题库。 */
(()=>{
  'use strict';
  const lessons=window.RiverCognition,charts=window.RiverFigures,sync=window.RiverCognitionSync;
  const page=document.querySelector('#page'),nav=document.querySelector('#nav');
  const progress=document.querySelector('progress'),warning=document.querySelector('#warning');
  const old='river.cognition.v1.',prefix='river.cognition.v2.reader.',settings='pocket.html#cognition-settings';
  // 旧版题目顺序冻结在这里。只按题号和版本取存档，不能从当前排版推断旧 q0 的含义。
  const oldQuestions={transfer:['coach','classes','museum'],weave:['laundry','street','water'],
    birds:['route','flock','display-price'],network:['hub','complete','restaurant']};
  const opening=['prediction','guess'],names={prediction:'开场判断',guess:'人数估计'};
  const stages={lesson_hint_opened:'本课提示',analysis_opened:'正文解析',hint_opened:'本题提示',reference_opened:'静态参考思路'};
  const practiceTitles=['理解','改变条件','跨领域应用'];
  const closed=new Set(['withdrawn','withdrawing','deleted','deleting','cancelled']);
  const cache=new Map(),media=matchMedia('(prefers-color-scheme:dark)');
  const lessonFor=id=>lessons.find(x=>x.id===id);
  const number=l=>String(lessons.indexOf(l)+1).padStart(2,'0');
  const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const text=v=>typeof v==='string'?v:'';
  const has=q=>q.text.trim().length>0;
  const past=q=>q.events[0]?.kind==='history_unknown';
  const seen=(q,kind)=>q.events.some(e=>e.kind===kind);
  const lastText=q=>q.events.filter(e=>typeof e.text==='string').slice(-1)[0]?.text;
  const latest=l=>sync?.latest(l.id);
  const version=l=>l.lessonVersion||1;
  const questionSet=l=>[
    {questionId:'prediction',questionVersion:1,title:names.prediction},
    ...(l.id==='transfer'?[{questionId:'guess',questionVersion:1,title:names.guess}]:[]),
    ...l.exercises.map((x,i)=>({...x,title:'练习 '+(i+1)}))
  ];
  let active=null,ready=false,scrollTimer,frame,edition=0,writable=true,connected=false;
  let refresh=()=>{};
  function make(parent,tag,cls,value){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(value!==undefined)n.textContent=value;
    parent.append(n);return n;
  }
  function link(parent,value,href,cls){
    const a=make(parent,'a',cls,value);a.href=href;return a;
  }
  function button(parent,label,action,cls,id){
    const b=make(parent,'button',cls,label);b.type='button';b.onclick=action;if(id)b.id=id;
    return b;
  }
  function details(parent,label,cls){
    const box=make(parent,'details',cls);
    make(box,'summary','',label);return box;
  }
  function choice(parent,label,checked,change){
    const row=make(parent,'label','choice'),input=make(row,'input');
    input.type='checkbox';input.checked=checked;input.onchange=()=>change(input.checked);
    make(row,'span','',label);return input;
  }
  function unavailable(){writable=false;warning.hidden=false}
  function read(key){
    if(cache.has(key))return cache.get(key);
    try{return localStorage.getItem(key)}catch{unavailable();return null}
  }
  function put(key,value){
    cache.set(key,value);
    try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
    catch{unavailable()}
  }
  function object(key){
    try{const raw=JSON.parse(read(key));if(plain(raw))return raw}catch{}
    return {};
  }
  /** 仅读取与读本相同分区的显示偏好，绝不启动技术课的续学及联网流程。 */
  function theme(){
    const {origin,target}=window.RiverSyncConfig||{},binding=object('river.local.v2/binding');
    const partition=!origin||!target?(binding.target?'local-only/':''):
      !binding.target||binding.target===target&&(!binding.origin||binding.origin===origin)?'':encodeURIComponent(origin)+'/'+target+'/';
    const prefs=object((partition?'river.prefs.v2/'+partition:'river.local.v2/')+'prefs');
    const dark=prefs.theme==='dark'||prefs.theme!=='light'&&media.matches;
    const root=document.documentElement;
    root.classList.toggle('dark',dark);
    root.dataset.size=String(prefs.size);root.dataset.line=String(prefs.line);
    document.querySelector('meta[name=theme-color]').content=dark?'#0d0f14':'#ffffff';
  }
  media.addEventListener?.('change',theme);
  function save(l,r){put(prefix+l.id,JSON.stringify(r))}
  /** 首次升级只读 v1，按旧版写入依据恢复判断。未知时序永远不能改判为独立完成。
   * 只有 v1 滑块的 input 事件会写入数字，0 是有效估计。默认 8 未写入时留空。
   * 旧版收起过的帮助也可能已看过，因此旧题没有明确时序时一律保守处理。 */
  function record(l){
    const previous=object(prefix+l.id);
    const same=previous.schema===2&&previous.lessonVersion===version(l);
    const legacy=!same&&!previous.schema&&version(l)===1&&read(old+l.id)!==null;
    const raw=same?previous:legacy?object(old+l.id):{};
    const r={schema:2,lessonVersion:version(l),started:!!raw.started,done:!!raw.done,y:Math.max(0,Number(raw.y)||0),
      hint:!!raw.hint,revealed:!!raw.revealed,questions:{},difficulty:same?raw.difficulty:undefined};
    for(const spec of questionSet(l)){
      const id=spec.questionId,q=raw.questions?.[id];
      if(same&&q?.questionVersion===spec.questionVersion&&Array.isArray(q.events)&&typeof q.text==='string'){
        r.questions[id]=q;continue;
      }
      const item=r.questions[id]={questionVersion:spec.questionVersion,text:'',events:[],checked:false};
      if(!legacy||spec.questionVersion!==1)continue;
      const index=oldQuestions[l.id].indexOf(id);
      if(index>=0){
        item.text=text(raw['q'+index]);item.reference=!!raw['see'+index];
      }else if(id==='prediction')item.text=text(raw.prediction);
      else if(id==='guess'&&Number.isInteger(raw.guess)&&raw.guess>=0&&raw.guess<=17)item.text=String(raw.guess);
      if(has(item)||opening.includes(id)||raw.revealed||index>=0&&('see'+index) in raw){
        item.events.push({seq:1,kind:'history_unknown'});
        item.legacy=has(item);
      }
    }
    if(legacy)save(l,r);
    return r;
  }
  function migrate(){
    if(!read(prefix+'last')&&lessonFor(read(old+'last')))put(prefix+'last',read(old+'last'));
    for(const l of lessons)record(l);
  }
  // 只清理明确列出的阅读键。与同步副本、设备配对和技术主线分开，保留其他命名空间。
  function clearDrafts(){
    for(const l of lessons){put(prefix+l.id,null);put(old+l.id,null)}
    put(prefix+'last',null);put(old+'last',null);put(prefix+'practice',null);
  }
  function nextLesson(){
    const last=lessonFor(read(prefix+'last')),ordered=last?[last,...lessons.filter(l=>l!==last)]:lessons;
    const resume=ordered.find(l=>{const r=record(l);return r.started&&!r.done});
    return resume||lessons.find(l=>!record(l).done)||lessons[(lessons.indexOf(last)+1)%lessons.length];
  }
  /** 提示前、解析前、记录判断或确认提交时才冻结原文。反复开关不覆盖第一次条件。
   * 用户主动清空某个输入时也丢弃本题未提交的旧文本，保留已经看过哪些帮助。 */
  function freeze(q){
    const last=lastText(q);
    if(has(q)&&last!==q.text)q.events.push({seq:q.events.length+1,kind:last===undefined?'first_answer':'revision',text:q.text});
  }
  function help(q,kind){
    if(seen(q,kind))return;
    freeze(q);q.events.push({seq:q.events.length+1,kind});
  }
  function edit(q,value){
    const blank=!has(q);q.text=value;
    if(!has(q)){
      q.events=q.events.filter(e=>e.text===undefined).map((e,i)=>({...e,seq:i+1}));
      q.checked=false;q.legacy=false;
    }else if(blank)q.checked=true;
    if(value!==lastText(q))q.legacy=false;
  }
  function snapshot(id,q){
    const copy={...q,events:q.events.slice()};freeze(copy);
    return {questionId:id,questionVersion:q.questionVersion,events:copy.events,submittedText:q.text,
      referenceSeenBeforeSubmit:seen(q,'reference_opened')};
  }
  function sequence(q){
    if(past(q))return '历史作答，提示时间未知';
    const flags=q.events.filter(e=>stages[e.kind]);
    if(!flags.length)return '尚未使用帮助';
    const first=q.events.find(e=>e.kind==='first_answer');
    return (first&&first.seq<flags[0].seq?'先作答，后看':'作答前已看')+flags.map(e=>stages[e.kind]).join('、');
  }
  /** 默认折叠原文，预览时按事件顺序明确列出提示前后版本。 */
  function timeline(parent,a,name){
    const box=details(parent,name+' · '+sequence(a),'timeline');
    for(const e of a.events){
      if(e.text!==undefined){
        make(box,'b','',e.kind==='first_answer'?'首次记录':'修改后');
        make(box,'p','original',e.text);
      }else make(box,'div','notes',stages[e.kind]||'旧版未记录帮助时间');
    }
  }
  function capture(){
    clearTimeout(scrollTimer);
    if(!active||!ready)return;
    const y=Math.max(0,Math.round(scrollY));
    if(active.r.y!==y){active.r.y=y;active.save()}
    updateBar();
  }
  function updateBar(){
    progress.value=Math.min(100,Math.max(0,100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
  }
  function goTop(){
    const h=page.querySelector('h1');h.tabIndex=-1;h.focus({preventScroll:true});scrollTo(0,0);
  }
  addEventListener('scroll',()=>{
    if(!ready)return;
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;updateBar()});
    clearTimeout(scrollTimer);scrollTimer=setTimeout(capture,160);
  },{passive:true});
  addEventListener('pagehide',capture);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)capture()});
  addEventListener('pageshow',e=>{if(e.persisted){ready=false;active=null;cache.clear();theme();render()}});
  // 软键盘出现后等待可视高度变化，只在输入框被挡住时移动阅读位置。
  function revealInput(){
    const n=document.activeElement;if(!n?.matches('textarea'))return;
    requestAnimationFrame(()=>{
      if(n!==document.activeElement)return;
      const box=n.getBoundingClientRect(),view=window.visualViewport;
      if(box.bottom>(view?.height||innerHeight)+(view?.offsetTop||0)-14||box.top<(view?.offsetTop||0)+60)n.scrollIntoView({block:'center'});
    });
  }
  window.visualViewport?.addEventListener('resize',revealInput);
  document.addEventListener('focusin',revealInput);
  function syncLine(){
    const s=sync?.status();
    if(!connected)return sync?'正在读取本机提交记录…':'同步组件未载入，仍可保存本机草稿。';
    if(!s.available)return '本机提交存储不可用。请保留原稿后检查存储权限。';
    if(!s.configured||!s.paired||!s.allowed||!s.enabled)return '仅保存在本机。启用认知课权限后，需再次确认提交才会同步。';
    if(s.blocked||s.closing)return '已停发，新的提交暂存本机。请在同步设置中核对授权。';
    if(s.paused)return '同步已暂停。只在本机保留，恢复同步后按待发状态处理。';
    return s.teaching&&s.mode==='live'?'勾选的原文和提示前后版本将私密同步，用于个人教学。':'勾选内容将私密同步。教学读取未接通。';
  }
  /** 本地历史和即时草稿共用同一个显式提交出口。只传选中题、版本、必要快照和可选自评。
   * 提交途中继续输入不会改写已取出的快照，也不会误清用户刚输入的新草稿。 */
  async function submit(l,r,ids,baseRevision){
    if(!connected||!sync?.status().available)return {error:syncLine()};
    if(!ids.length)return {error:'先写下并勾选至少一道题。'};
    const answers=ids.map(id=>snapshot(id,r.questions[id]));
    if(answers.some(a=>a.events.length>32||a.events.some(e=>e.text?.length>2000))){
      return {error:'作答或修改记录较长，本机原稿已保留。每个版本最多 2,000 字符，每题最多 32 条记录。'};
    }
    const data={lessonId:l.id,lessonVersion:version(l),answers,baseRevision};
    if(r.difficulty)data.difficulty=r.difficulty;
    try{
      const item=await sync.submit(data);
      if(!item)return {error:sync.status().error||'提交尚未成功，请检查同步状态。'};
      return {item};
    }catch{return {error:'未能确认本机提交，请检查存储权限。'}}
  }
  function historical(){
    const rows=[];
    for(const l of lessons){
      const r=record(l),prev=latest(l);
      const fields=questionSet(l).filter(s=>{const q=r.questions[s.questionId];return q.legacy&&has(q)});
      if(fields.length&&!prev)rows.push({l,r,fields});
    }
    return rows;
  }
  /** 默认所有历史作答不勾选。已有提交时不允许用旧存档在后台覆盖新版本。 */
  function historyPanel(parent){
    const rows=historical();if(!rows.length)return;
    const panel=details(parent,'发现旧作答 · 选择补交','legacy');
    make(panel,'p','notes','历史作答，提示时间未知。只补交勾选的原文，未选内容留在本机。');
    for(const row of rows){
      const {l,r,fields}=row;
      const block=make(panel,'section'),title=choice(block,l.title,false,flag=>{
        row.checks.forEach(c=>c.checked=flag);
      });
      row.checks=fields.map(s=>{
        const c=choice(block,s.title,false,()=>{
          title.checked=row.checks.every(n=>n.checked);
          title.indeterminate=!title.checked&&row.checks.some(n=>n.checked);
        });
        c.value=s.questionId;make(block,'p','original',r.questions[s.questionId].text);return c;
      });
    }
    const privacy=make(panel,'p','notes',syncLine());
    const result=make(panel,'p','notes');result.setAttribute('role','status');
    const send=button(panel,'补交选中作答',async()=>{
      send.disabled=true;let count=0;const errors=[];
      for(const row of rows){
        const ids=row.checks.filter(n=>n.checked&&!n.disabled).map(n=>n.value);if(!ids.length)continue;
        const {l,r}=row;
        if(latest(l)||read(prefix+l.id)!==JSON.stringify(r)){
          errors.push('本课记录已变化，请回到原题核对。');continue;
        }
        const {item,error}=await submit(l,r,ids,0);
        if(error){errors.push(error);continue}
        count+=ids.length;
        for(const id of ids){const q=r.questions[id];freeze(q);q.checked=true;q.legacy=false}
        save(l,r);
        row.checks.forEach(c=>{c.disabled=true});
        make(row.checks[0].closest('section'),'p','notes',item.label);
      }
      send.disabled=rows.every(row=>row.checks.every(c=>c.disabled));
      result.textContent=(count?'已记录 '+count+' 题，其他作答保留在本机。':errors.length?'':'请勾选要补交的课程或题目。')+errors.join(' ');
      privacy.textContent=syncLine();
    },'primary','submit-history');
    send.disabled=!connected;
    return ()=>{privacy.textContent=syncLine();send.disabled=!connected||rows.every(row=>row.checks.every(c=>c.disabled))};
  }
  /** 只展示当前题、当前提交和版本完全相符的回执。服务端内容视作数据，不能变成链接或脚本。 */
  function matched(l,item){
    if(!item||closed.has(item.status)||item.status==='conflict'||item.lessonVersion!==version(l))return [];
    const specs=questionSet(l);
    return (item.feedback||[]).filter(f=>f.lessonId===l.id&&f.lessonVersion===version(l)&&
      f.submissionId===item.submissionId&&f.revision===item.revision&&
      specs.some(q=>q.questionId===f.questionId&&q.questionVersion===f.questionVersion)&&
      item.answers?.some(q=>q.questionId===f.questionId&&q.questionVersion===f.questionVersion)&&
      text(f.supported)&&text(f.missing)&&text(f.next?.reason)&&text(f.next?.retest)&&
      (text(f.next.prompt)||lessonFor(f.next.lessonId)));
  }
  function personal(l,item,f,holder){
    const answer=item.answers.find(a=>a.questionId===f.questionId);
    make(holder,'h3','','本题点评 · 第 '+item.revision+' 版');
    for(const [label,content] of [['你推对了哪一步',f.supported],['还差什么证据',f.missing],['下一步试什么',f.next.reason]]){
      make(holder,'b','',label);make(holder,'p','original',content);
    }
    timeline(holder,answer,'查看提交原文与提示记录');
    const more=details(holder,'为什么这样练');
    make(more,'p','',f.next.retest);
  }
  /** 只取每课最新版，避免已更正、已撤回或换题后的反馈继续改变下一步。 */
  function nextFeedback(){
    for(const row of sync?.list()||[]){
      const l=lessonFor(row.lessonId);if(!l)continue;
      const top=latest(l);
      if(row.submissionId!==top?.submissionId||row.revision!==top.revision)continue;
      const f=matched(l,row)[0];if(f)return {l,f};
    }
    return {};
  }
  // 只推荐一个后续练习。教学端下发的私人题不冒用公开课题号，只在本机保存独立作答。
  function recommendation(parent,l,f){
    const wrap=make(parent,'section','practice');wrap.id='next-practice';
    const spec=questionSet(l).find(q=>q.questionId===f.questionId);
    make(wrap,'div','eyebrow',l.field+' · '+spec.title+' 的下一步');
    make(wrap,'h2','','换个场景，独立试一次');
    make(wrap,'p','',f.next.reason);
    if(f.next.prompt){
      const prompt=make(wrap,'label','',f.next.prompt);prompt.htmlFor='practice-answer';
      const key=prefix+'practice',draft=object(key);
      const id=[f.submissionId,f.revision,f.lessonVersion,f.questionId,f.questionVersion].join('/');
      const field=make(wrap,'textarea');field.id=prompt.htmlFor;field.rows=3;field.autocomplete='off';field.spellcheck=false;
      field.placeholder='这次先不用提示，写下你会怎样检验。';
      field.value=text(draft[id]);
      field.oninput=()=>{
        const next=object(key);if(field.value)next[id]=field.value;else delete next[id];
        put(key,JSON.stringify(next));
      };
      make(wrap,'p','notes','私人练习仅作本机草稿，不随本课提交。');
    }else{
      const next=lessonFor(f.next.lessonId);link(wrap,next.title+' →','#'+next.id,'jump');
    }
    const box=details(wrap,'回看这次的推理与复测条件');
    make(box,'p','',f.missing);make(box,'p','',f.next.retest);
  }
  function contents(){
    document.title='课程目录 · 每日认知课';
    nav.href='#continue';nav.textContent='继续阅读';progress.hidden=true;
    make(page,'div','eyebrow','江河奔涌 · 读本');
    make(page,'h1','','每日认知课');
    make(page,'p','intro','先做个判断，再对照研究结果。读完以后，换个场景试一试。');
    const personalBox=make(page,'div'),legacy=make(page,'div');
    let review,previousReady,privateKey='';
    const list=make(page,'div','list'),statuses=[];
    for(const l of lessons){
      const r=record(l);
      const row=link(list,'','#'+l.id,'row');
      if(read(prefix+'last')===l.id)row.setAttribute('aria-current','true');
      make(row,'span','index',number(l));
      const info=make(row,'span');make(info,'span','name',l.title);
      const count=l.exercises.filter(q=>has(r.questions[q.questionId])).length;
      const status=r.done?'已读':r.started?'继续阅读':'未读';
      make(info,'span','notes',l.field+' · '+status+' · 已答 '+count+'/'+l.exercises.length);
      const tag=make(info,'span','notes');
      statuses.push(()=>{tag.textContent=latest(l)?.label||''});
      make(row,'span','go','→');
    }
    const foot=make(page,'footer');
    link(foot,'认知课答案与个性化教学 ›',settings);
    make(foot,'p','','阅读位置、未提交的草稿和自拟练习留在本机。已读只表示读过，未答题仍待验证。');
    const clear=button(foot,'清除本机草稿和阅读记录',()=>{box.hidden=false;clear.hidden=true;cancel.focus()},'danger');
    const box=make(foot,'div','confirm');box.hidden=true;
    make(box,'p','','将清除本机四课的草稿、私人练习、旧版记录和阅读位置，无法恢复。已提交副本、待发队列、云端和技术课均保留。');
    const actions=make(box,'div','actions');
    const cancel=button(actions,'取消',()=>{box.hidden=true;clear.hidden=false;clear.focus()});
    button(actions,'确认清除',()=>{
      clearDrafts();render();
      const msg=make(page,'p','notes',writable?'本机草稿和阅读记录已清除。':'请检查当前设备的存储权限，未能确认清除。');
      msg.setAttribute('role','status');msg.scrollIntoView({block:'nearest'});
    },'danger');
    refresh=()=>{
      for(const update of statuses)update();
      if(previousReady!==connected){
        previousReady=connected;legacy.replaceChildren();review=historyPanel(legacy);
      }
      review?.();
      const {l,f}=nextFeedback(),key=JSON.stringify(f||null);
      if(privateKey!==key){privateKey=key;personalBox.replaceChildren();if(f)recommendation(personalBox,l,f)}
    };
    refresh();goTop();
  }
  function lessonPage(l){
    const r=record(l),persist=()=>save(l,r),specs=questionSet(l),questions=r.questions;
    const open=specs.filter(s=>opening.includes(s.questionId)).map(s=>questions[s.questionId]);
    const seq=++edition,marks=[],holders=new Map();
    const current=()=>{const row=latest(l);return row?.lessonVersion===version(l)?row:null};
    let baseRevision=null,submitting=false,feedbackKey,receiptKey;
    active={r,save:persist};put(prefix+'last',l.id);r.started=true;persist();
    document.title=l.title+' · 每日认知课';nav.href='#contents';nav.textContent='课程目录';progress.hidden=false;
    const meta=make(page,'div','meta'),info=make(meta,'span');
    make(info,'b','','第 '+number(l)+' 课');info.append(l.field);
    make(meta,'span','','约 5 分钟 · 3 道练习');
    make(page,'h1','',l.title);
    const legacy=make(page,'div');
    if(historical().length)link(legacy,'发现旧作答 · 选择补交 ›','#contents','history-link');
    const shortcut=make(page,'div');
    make(page,'p','intro',l.intro);
    const prompt=make(page,'section','ask');
    make(prompt,'div','eyebrow','先做个判断');
    const ask=make(prompt,'p','',l.ask);ask.id='first';
    const selected=()=>specs.filter(s=>{const q=questions[s.questionId];return has(q)&&q.checked}).map(s=>s.questionId);
    const title=id=>specs.find(s=>s.questionId===id)?.title||'旧版练习';
    function feedback(parent,id){
      const holder=make(parent,'aside','feedback');holder.id='feedback-'+id;holder.hidden=true;holders.set(id,holder);
    }
    function input(parent,id,label,inputId,placeholder){
      const q=questions[id];
      const field=make(parent,'textarea');field.id=inputId;field.autocomplete='off';field.spellcheck=false;
      field.setAttribute('autocorrect','off');field.setAttribute('aria-labelledby',label);
      field.placeholder=placeholder;field.rows=3;field.value=q.text;field.maxLength=2000;
      field.oninput=()=>{edit(q,field.value);persist();updateSelection()};
      const local=make(parent,'p','local');
      marks.push(()=>{local.textContent=!writable?'仅临时保留':q.legacy?'历史作答，提示时间未知':
        has(q)?'草稿已存本机':'草稿仅存本机'});
    }
    /** 把展开状态和看过帮助的事实分开。展开前先落盘，收起不会撤回证据。 */
    function toggle(node,target,state,key,qs,kind,opened,closedText){
      node.setAttribute('aria-controls',target.id);
      function apply(){
        target.hidden=!state[key];node.setAttribute('aria-expanded',String(!target.hidden));
        node.textContent=target.hidden?closedText:opened;
      }
      node.onclick=()=>{
        if(!state[key])for(const q of qs)help(q,kind);
        state[key]=!state[key];persist();apply();updateSelection();updateBar();
      };apply();
    }
    const slider={};
    let chart;
    if(l.id==='transfer'){
      const q=questions.guess;
      if(has(q))slider.guess=Number(q.text);
      charts.prediction(make(page,'figure'),slider,()=>{
        edit(q,String(slider.guess));persist();updateSelection();
        if(chart){chart.replaceChildren();charts.transfer(chart,slider)}
      });
      feedback(page,'guess');
    }
    input(page,'prediction','first','prediction','写下你的判断和理由，也可以先想一想。');
    feedback(page,'prediction');
    const actions=make(page,'div','actions');
    const recordButton=button(actions,'记录判断',()=>{
      for(const q of open)freeze(q);
      persist();updateSelection();notice.textContent='已在本机记录此刻的判断。';
    },'','record');
    const hintButton=button(actions,'',null,'','lesson-hint');
    const reveal=button(actions,'',()=>{
      if(!r.revealed){
        for(const q of open)help(q,'analysis_opened');
        r.revealed=true;persist();resume();updateSelection();
      }
      body.focus({preventScroll:true});body.scrollIntoView({block:'start'});capture();
    },'soft','reveal');
    const notice=make(page,'div','notes');notice.setAttribute('role','status');
    const hint=make(page,'p','hint',l.hint);hint.id='cue';
    toggle(hintButton,hint,r,'hint',open,'lesson_hint_opened','收起提示','给一点提示');
    const body=make(page,'article','result');body.tabIndex=-1;body.id='body';
    function resume(){
      body.hidden=!r.revealed;reveal.textContent=body.hidden?'看解析 ↓':'跳到解析 ↓';reveal.setAttribute('aria-expanded',String(!body.hidden));
    }
    reveal.setAttribute('aria-controls',body.id);resume();
    make(body,'div','eyebrow','对照你的判断');
    l.sections.forEach(({head,body:paragraphs},i)=>{
      const segment=make(body,'section',i===0?'result-first':'chapter');
      make(segment,'h2','',head);
      for(const p of paragraphs)make(segment,'p','',p);
      if(!i&&charts[l.id]){chart=make(segment,'figure');charts[l.id](chart,slider)}
    });
    make(body,'blockquote','',l.takeaway);
    make(body,'h2','','换个场景试一试');
    make(body,'p','help','以下是自拟练习。每题都可以独立试一次。参考思路由课程提供，与个人点评分开。');
    l.exercises.forEach((s,i)=>{
      const id=s.questionId,q=questions[id];
      const sec=make(body,'section','exercise');sec.id='question-'+id;
      make(sec,'div','eyebrow','0'+(i+1)+'  /  '+practiceTitles[i]);
      const label=make(sec,'label','',s.q);label.id='ask-'+i;label.htmlFor='answer-'+i;
      input(sec,id,label.id,label.htmlFor,'写下你的判断和依据…');
      const bar=make(sec,'div','actions');
      const tip=button(bar,'',null,'','hint-'+i),b=button(bar,'',null,'','reference-'+i);
      const clue=make(sec,'p','hint',s.hint);clue.id='cue-'+i;
      const note=make(sec,'p','guide','静态参考思路 · '+s.guide);note.id='guide-'+i;
      toggle(tip,clue,q,'hint',[q],'hint_opened','收起提示','本题提示');
      toggle(b,note,q,'reference',[q],'reference_opened','收起参考思路','看参考思路 ↓');
      feedback(sec,id);
    });
    const submitBox=make(page,'section','submit');submitBox.id='submission';
    make(submitBox,'h2','','本课作答');
    const summary=make(submitBox,'p','notes');
    const checks=make(submitBox,'div','checks');
    for(const s of specs){
      const id=s.questionId,q=questions[id];
      const row=make(checks,'div');
      const c=choice(row,s.title,q.checked,flag=>{q.checked=flag;persist();updateSelection()});
      c.value=id;
      const info=make(row,'div');
      let key='';
      marks.push(()=>{
        row.hidden=!has(q);c.checked=q.checked;
        if(row.hidden){key='';info.replaceChildren();return}
        const a=snapshot(id,q),next=JSON.stringify(a);
        if(key===next)return;
        key=next;
        const opened=info.firstChild?.open;
        info.replaceChildren();timeline(info,a,'预览');
        if(opened)info.firstChild.open=true;
      });
    }
    const difficulty=make(submitBox,'fieldset','difficulty');
    make(difficulty,'legend','','这课对你来说（选填）');
    const levels=[['easy','太简单'],['just_right','刚好'],['hard','有点难']];
    const levelButtons=levels.map(([key,label])=>button(difficulty,label,()=>{
      r.difficulty=r.difficulty===key?undefined:key;persist();updateSelection();
    }));
    const privacy=make(submitBox,'p','notes'),correction=make(submitBox,'p','caution');
    const send=button(submitBox,'提交本课作答',async()=>{
      if(submitting)return;
      const ids=selected();if(!ids.length)return;
      submitting=true;send.disabled=true;
      for(const id of ids)freeze(questions[id]);
      persist();
      const {item,error}=await submit(l,r,ids,baseRevision);
      if(seq!==edition)return;
      submitting=false;
      if(error)result.textContent=error;
      else{
        baseRevision=item.revision;
        for(const id of ids)questions[id].legacy=false;
        persist();
        result.textContent='已记录第 '+item.revision+' 版 · '+ids.map(title).join('、')+'。未提交的题仍待验证。';
      }
      refresh();
    },'primary','submit');
    const result=make(submitBox,'p','notes');result.setAttribute('role','status');
    const receipt=details(submitBox,'查看提交状态','receipt');receipt.id='receipt';
    const status=make(receipt,'div');
    link(submitBox,'认知课答案与个性化教学 ›',settings,'settings');
    const after=make(page,'div');
    const refs=make(page,'section','sources');make(refs,'h2','','原始资料');
    for(const item of l.sources){
      const a=link(refs,item.title,item.url);a.rel='noopener noreferrer';
    }
    const footer=make(page,'div','actions');
    const finish=button(footer,'',()=>{r.done=!r.done;persist();finishStatus()},'','mark-read');
    function finishStatus(){
      finish.textContent=r.done?'✓ 已读完 · 撤销':'标为已读';
      finish.setAttribute('aria-pressed',String(Boolean(r.done)));
    }
    finishStatus();link(footer,'全部课程','#contents');
    const foot=make(page,'footer');
    make(foot,'p','','标为已读只记录阅读状态。返回或离开本页不会提交。');
    button(foot,'回到本课开头 ↑',goTop,'text-button');
    function updateSelection(){
      for(const mark of marks)mark();
      recordButton.disabled=!open.some(has);
      const ids=selected(),row=current(),last=row&&!closed.has(row.status)?row:null;
      summary.textContent=ids.length?'已选 '+ids.length+' 项，只提交勾选的作答。未答题保留为待验证。':
        '写下一项就能提交，未答题保留为待验证。';
      levelButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(r.difficulty===levels[i][0])));
      privacy.textContent=syncLine();
      send.disabled=!connected||submitting||!ids.length||!sync?.status().available||row?.status==='conflict';
      const upload=last?.status==='local'&&sync?.status().enabled;
      send.textContent=submitting?'正在保存…':upload?'提交所选本机作答':last?'提交更正':'提交本课作答';
      correction.hidden=!last||upload;
      if(last&&!upload){
        const excluded=last.answers.filter(a=>!ids.includes(a.questionId)).map(a=>title(a.questionId));
        correction.textContent=excluded.length?'更正后，'+excluded.join('、')+' 将退出本次评估。旧版保留在提交记录中。':
          '更正后仅评估新版，旧版可在提交记录中回看。';
      }
    }
    function showStatus(row){
      const state=sync?.status()||{};
      const key=JSON.stringify([row,state.error,state.paused]);
      if(receiptKey===key)return;
      receiptKey=key;status.replaceChildren();
      receipt.firstChild.textContent=row?row.label+' · 查看记录':'查看提交状态';
      if(state.error)make(status,'p','caution',state.error);
      if(!row){make(status,'p','notes','尚未提交本课。');return}
      make(status,'p','',row.label+' · 第 '+row.revision+' 版');
      if(row.confirmedAt)make(status,'p','notes','服务确认时间 '+new Date(row.confirmedAt).toLocaleString('zh-CN'));
      if(row.status==='feedback')make(status,'p','notes','本次已收到 '+matched(l,row).length+' 道题的点评。');
      if(row.remote)make(status,'p','notes','云端另有第 '+row.remote.revision+' 版，请在设置中核对。');
      for(const a of row.answers||[])timeline(status,a,title(a.questionId));
      for(const h of row.history||[]){
        const old=details(status,'第 '+h.revision+' 版 · 已退出当前评估');
        for(const a of h.answers||[])timeline(old,a,title(a.questionId));
      }
      link(status,'管理同步、待发和撤回 ›',settings,'settings');
    }
    function showFeedback(row){
      const results=matched(l,row),prior=results.length?{}:nextFeedback();
      const key=JSON.stringify([results,prior.f]);if(key===feedbackKey)return;
      feedbackKey=key;shortcut.replaceChildren();after.replaceChildren();
      for(const holder of holders.values()){holder.hidden=true;holder.replaceChildren()}
      for(const f of results){
        const holder=holders.get(f.questionId);holder.hidden=false;personal(l,row,f,holder);
      }
      if(results.length){
        button(shortcut,'反馈已返回 · 到原题查看 ↓',()=>{
          const id=results[0].questionId;
          if(!opening.includes(id)&&!r.revealed)reveal.click();
          holders.get(id).scrollIntoView({block:'start'});
        },'text-button');
        recommendation(after,l,results[0]);
      }else if(prior.f&&prior.f.next.lessonId!==l.id){
        button(shortcut,'上次的点评 · 看下一道练习 ↓',()=>{
          after.firstChild.scrollIntoView({block:'start'});
        },'text-button');
        recommendation(after,prior.l,prior.f);
        link(after,'回到原题查看点评 ›','#'+prior.l.id,'settings');
      }else{
        const next=lessons[lessons.indexOf(l)+1];
        if(next)link(after,'下一课 · '+next.title+' →','#'+next.id,'jump');
      }
    }
    refresh=()=>{
      const row=current();
      if(connected&&baseRevision===null){
        baseRevision=row?.revision||0;
        // 本机阅读稿被单独清过时不自动恢复原文，但不能因此抹掉已提交的帮助史。
        if(row&&!closed.has(row.status))for(const id of Object.keys(questions)){
          const q=questions[id];
          const a=[row,...(row.history||[])].flatMap(item=>item.answers||[])
            .find(a=>a.questionId===id&&q.questionVersion===a.questionVersion);
          if(!a)continue;
          const helps=a.events.filter(e=>e.text===undefined),existing=q.events.filter(e=>e.text===undefined);
          if(helps.some((e,i)=>existing[i]?.kind!==e.kind)){
            const rest=q.events.filter(e=>!helps.some(h=>h.kind===e.kind));
            q.events=[...helps,...rest].map((e,i)=>({...e,seq:i+1}));
          }
        }
        persist();
      }
      updateSelection();showStatus(row);showFeedback(row);updateBar();
    };
    refresh();
    const y=r.y;goTop();
    requestAnimationFrame(()=>{
      if(!active||seq!==edition)return;
      scrollTo(0,y);ready=true;updateBar();
    });
  }
  function render(){
    capture();ready=false;active=null;edition++;refresh=()=>{};
    if(frame){cancelAnimationFrame(frame);frame=0}
    const key=location.hash.slice(1),last=lessonFor(read(prefix+'last'))||lessons[0];
    page.replaceChildren();
    if(key==='contents')return contents();
    const l=key==='continue'?nextLesson():lessonFor(key)||last;
    if(key!==l.id)history.replaceState(null,'','#'+l.id);
    lessonPage(l);
  }
  history.scrollRestoration='manual';
  addEventListener('hashchange',render);
  theme();migrate();render();
  if(sync){
    sync.subscribe(()=>refresh());
    sync.ready.then(()=>{connected=true;refresh()});
  }
})();
