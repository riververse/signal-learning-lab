/* 认知课独立于技术课程的进度。答案只写当前 WebView 的本地存储。 */
(() => {
  'use strict';
  const lessons=window.RiverCognition, charts=window.RiverFigures;
  const page=document.querySelector('#page'), nav=document.querySelector('#nav');
  const progress=document.querySelector('progress'),warning=document.querySelector('#warning');
  const prefix='river.cognition.v1.', activeKey=prefix+'last';
  let active=null, ready=false, writable=true, frame=0, edition=0, scrollTimer=0;
  const memory=new Map();
  function unavailable(){
    writable=false;warning.hidden=false;
    page.querySelectorAll('.local').forEach(n=>n.textContent='仅在当前页面临时保留');
  }
  function read(key){
    if(memory.has(key))return memory.get(key);
    try{return localStorage.getItem(key)}catch{unavailable();return null}
  }
  function put(key,value){
    memory.set(key,value);
    try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
    catch{unavailable()}
  }
  const lessonFor=id=>lessons.find(x=>x.id===id);
  const number=lesson=>String(lessons.indexOf(lesson)+1).padStart(2,'0');
  function record(lesson){
    try{
      const raw=JSON.parse(read(prefix+lesson.id));
      if(raw&&typeof raw==='object'&&!Array.isArray(raw))return raw;
    }catch{}
    return {};
  }
  function make(parent,tag,cls,txt){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    parent.append(n);return n;
  }
  function link(parent,text,hash,cls){
    const a=make(parent,'a',cls,text);a.href=hash;return a;
  }
  function button(parent,name,cls,act){
    const b=make(parent,'button',cls,name);b.type='button';b.onclick=act;return b;
  }
  function goTop(){
    const h=page.querySelector('h1');h.tabIndex=-1;h.focus({preventScroll:true});scrollTo(0,0);
  }
  function updateBar(){
    progress.value=Math.min(100,Math.max(0,100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
  }
  function capture(){
    clearTimeout(scrollTimer);
    if(!active||!ready)return;
    const y=Math.max(0,Math.round(scrollY));
    if(active.state.y!==y){active.state.y=y;active.save()}
    updateBar();
  }
  addEventListener('scroll',()=>{
    if(!ready)return;
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;updateBar()});
    clearTimeout(scrollTimer);scrollTimer=setTimeout(capture,160);
  },{passive:true});
  addEventListener('pagehide',capture);
  // 从浏览器往返缓存返回时，尊重已从目录清除的记录。
  addEventListener('pageshow',e=>{
    if(e.persisted){ready=false;active=null;memory.clear();render()}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)capture()});
  function contents(last){
    document.title='课程目录 · 每日认知课';
    nav.href='#'+last.id;nav.textContent='回到正文';progress.hidden=true;
    make(page,'div','eyebrow','江河奔涌 · 读本');
    make(page,'h1','','每日认知课');
    make(page,'p','intro','先写下你自己的判断，再看线索和研究结果。每课末尾有三道练习，可以随时回来改答案。');
    const list=make(page,'div','list');
    for(const lesson of lessons){
      const r=record(lesson);
      const row=link(list,'','#'+lesson.id,'row');
      if(read(activeKey)===lesson.id)row.setAttribute('aria-current','true');
      make(row,'span','index',number(lesson));
      const info=make(row,'span');
      make(info,'span','name',lesson.title);
      const count=lesson.exercises.filter((_,i)=>r['q'+i]?.trim()).length;
      const status=r.done?'已读':r.started?'继续阅读':'未读';
      make(info,'span','notes',lesson.field+' · '+status+' · 已答 '+count+'/'+lesson.exercises.length);
      make(row,'span','go','→');
    }
    const foot=make(page,'footer');
    make(foot,'p','','本机记录包括阅读位置、判断和练习草稿。数据保存在当前应用或浏览器中，不上传，也不会在两者之间同步。清除应用数据或卸载应用会丢失本地记录。');
    const clear=button(foot,'清除认知课记录','danger',()=>{box.hidden=false;clear.hidden=true;cancel.focus()});
    const box=make(foot,'div','confirm');box.hidden=true;
    make(box,'p','','要删除本机全部认知课的作答和进度吗？技术课程的记录会保留。删除后无法恢复。');
    const actions=make(box,'div','actions');
    const cancel=button(actions,'取消','',()=>{box.hidden=true;clear.hidden=false;clear.focus()});
    button(actions,'确认删除','danger',()=>{
      for(const lesson of lessons)put(prefix+lesson.id,null);
      put(activeKey,null);
      render();
      const msg=make(page,'p','notes',writable?'本机认知课记录已清除。':'请检查当前设备的存储权限，未能确认删除。');
      msg.setAttribute('role','status');msg.scrollIntoView({block:'nearest'});
    });
    goTop();
  }
  function lessonPage(lesson){
    const state=record(lesson), save=()=>put(prefix+lesson.id,JSON.stringify(state));
    active={state,save};
    const seq=++edition;
    put(activeKey,lesson.id);state.started=true;save();
    document.title=lesson.title+' · 每日认知课';
    nav.href='#contents';nav.textContent='课程目录';progress.hidden=false;
    const meta=make(page,'div','meta'),info=make(meta,'span');
    make(info,'b','','第 '+number(lesson)+' 课');info.append(lesson.field);
    make(meta,'span','','约 5 分钟 · 3 题');
    make(page,'h1','',lesson.title);
    make(page,'p','intro',lesson.intro);
    const prompt=make(page,'section','ask');
    make(prompt,'span','eyebrow','先做个判断');
    const ask=make(prompt,'p','',lesson.ask);ask.id='first';
    if(lesson.id==='transfer')charts.prediction(make(page,'figure'),state,save);
    function answer(holder,key,id,placeholder){
      const input=make(holder,'textarea');
      input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocorrect','off');
      input.setAttribute('aria-labelledby',id);
      input.placeholder=placeholder;input.rows=3;input.value=state[key]||'';
      const status=document.createElement('span');
      const show=()=>{
        status.className='local'+(input.value?' saved':'');
        status.textContent=!writable?'仅临时保留':input.value?'已保存在本机':'仅本机保存';
      };
      input.addEventListener('input',()=>{state[key]=input.value;save();show()});
      show();return status;
    }
    function toggle(node,target,key,opened,closed){
      node.setAttribute('aria-controls',target.id);
      function apply(){
        target.hidden=!state[key];node.setAttribute('aria-expanded',String(!target.hidden));
        node.textContent=target.hidden?closed:opened;
      }
      node.onclick=()=>{state[key]=!state[key];save();apply();updateBar()};apply();
    }
    page.append(answer(page,'prediction','first','写下你的理由，或者先在心里想一想。'));
    const actions=make(page,'div','actions');
    const hintButton=button(actions,'','',null);
    const reveal=button(actions,'看解析 ↓','primary',()=>{
      state.revealed=true;save();resume();
      body.focus({preventScroll:true});body.scrollIntoView({block:'start'});capture();
    });
    const hint=make(page,'p','hint',lesson.hint);hint.id='cue';
    toggle(hintButton,hint,'hint','收起提示','给我一点提示');
    const body=make(page,'article');body.className='result';body.tabIndex=-1;body.id='body';
    function resume(){
      body.hidden=!state.revealed;reveal.textContent=body.hidden?'看解析 ↓':'跳到解析 ↓';reveal.setAttribute('aria-expanded',String(!body.hidden));
    }
    reveal.setAttribute('aria-controls',body.id);resume();
    make(body,'div','eyebrow','对照你的判断');
    lesson.sections.forEach(({head,body:paragraphs},i)=>{
      const segment=make(body,'section',i===0?'result-first':'chapter');
      make(segment,'h2','',head);
      for(const paragraph of paragraphs)make(segment,'p','',paragraph);
      if(!i&&charts[lesson.id])charts[lesson.id](make(segment,'figure'),state);
    });
    make(body,'blockquote','',lesson.takeaway);
    make(body,'h2','','换个场景试一试');
    make(body,'p','help','题目为自拟练习。可以先写下理由，再展开参考思路。');
    let count=0;
    const subtitle=['理解','改变条件','跨领域应用'];
    for(const {q,guide} of lesson.exercises){
      const i=count++,key='q'+i;
      const sec=make(body,'section','exercise');
      make(sec,'div','eyebrow','0'+(i+1)+'  /  '+subtitle[i]);
      const label=make(sec,'label','',q);label.id='ask-'+i;label.htmlFor='answer-'+i;
      const status=answer(sec,key,label.id,'写下你的判断和依据…');sec.querySelector('textarea').id=label.htmlFor;
      const bar=make(sec,'div','actions');bar.append(status);
      const b=button(bar,'','',null);
      const note=make(sec,'p','guide',guide);note.id='guide-'+i;
      toggle(b,note,'see'+i,'收起参考思路','看参考思路 ↓');
    }
    const refs=make(body,'section','sources');make(refs,'h2','','原始资料');
    for(const item of lesson.sources){
      const a=link(refs,item.title,item.url);a.rel='noopener noreferrer';
    }
    const footer=make(body,'div','actions');
    const finish=button(footer,'','primary',()=>{
      state.done=!state.done;save();finishStatus();
    });
    function finishStatus(){
      finish.textContent=state.done?'✓ 已读完 · 撤销':'标为已读';
      finish.setAttribute('aria-pressed',String(Boolean(state.done)));
    }
    finishStatus();link(footer,'全部课程','#contents');
    const next=lessons[lessons.indexOf(lesson)+1];
    if(next){
      const a=link(body,'下一课','#'+next.id,'jump');make(a,'span','',next.title);a.append(' →');
    }else link(body,'回到随身读本 →','../pocket.html','jump');
    const foot=make(body,'footer');
    make(foot,'p','','判断和草稿只保存在本机。可以在课程目录中清除记录。');
    button(foot,'回到本课开头 ↑','text-button',goTop);
    const y=Number(state.y)||0;
    goTop();
    requestAnimationFrame(()=>{
      if(!active||seq!==edition)return;
      scrollTo(0,y);ready=true;updateBar();
    });
  }
  function render(){
    capture();ready=false;active=null;edition++;
    if(frame){cancelAnimationFrame(frame);frame=0}
    const key=location.hash.slice(1),last=lessonFor(read(activeKey))||lessons[0];
    page.replaceChildren();
    if(key==='contents')return contents(last);
    const lesson=lessonFor(key)||last;
    if(key!==lesson.id)history.replaceState(null,'','#'+lesson.id);
    lessonPage(lesson);
  }
  history.scrollRestoration='manual';
  addEventListener('hashchange',render);
  render();
})();
