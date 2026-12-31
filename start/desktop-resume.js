/* 桌面续学。保留原首页、宽屏读本和十二周课表，短测与实验用独立的内容区。
 * 此处只解释业务标识和操作来源，收发、判分、课程进度各自仍由原模块负责。
 * 不把浏览、返回、接收远端内容当作一次新的操作。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const resume=window.RiverResume, reading=window.RiverReading, labs=window.RiverLabs;
  if(!resume||!reading||!labs||!$('#today'))return;
  const courseId=/^course-(?:[1-9]|1[0-2])-[1-6]$/;
  const lesson=id=>window.RiverLessonReading?.get(id)||window.RiverReadingIndex?.get(id);
  const steps=['回忆','猜想','观察','理解','实现','迁移'];
  const experiments={angle:'轴角与排队时限',travel:'直线运动的帧龄预算',
    diff:'np.diff 相邻间隔',filter:'滑动平均与响应时间',python:'Python 函数试算',perf:'固件性能回归'};
  const observation={'course-1-1':'angle','course-1-2':'diff','course-4-2':'filter'};
  const idFor=(kind,id)=>kind==='lab'&&Object.hasOwn(experiments,id)?labs.course(id):id;
  const labelFor=id=>{
    if(!courseId.test(id))return lesson(id)?.title||'专题阅读';
    const [,week,day]=id.split('-');
    return '第 '+week+' 周'+(day==='6'?'周末实践':'第 '+day+' 课');
  };
  const put=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text};
  function node(tag,cls,text){
    const item=document.createElement(tag);item.className=cls;
    if(text)item.textContent=text;
    if(tag==='button')item.type='button';
    return item;
  }
  function control(text,key,action='rdOpen'){
    const b=node('button','rd-action',text);b.dataset[action]=key||'';return b;
  }
  function split(key){
    const m=/^(read|day|quiz|lab)\/([a-z][a-z0-9-]{0,79})$/.exec(key);
    if(!m)return null;
    const [,kind,id]=m,articleId=idFor(kind,id);
    if(kind==='lab'&&!Object.hasOwn(experiments,id)&&!courseId.test(id))return null;
    if(kind==='day'&&!courseId.test(id)||!lesson(articleId))return null;
    return {kind,id,articleId,key};
  }
  const address=t=>t.kind==='day'?'#'+t.id:'#'+t.kind+'-'+t.id;
  const fromMobile=m=>m?.remote&&m.label==='手机';
  const source=m=>m?.remote&&['手机','电脑'].includes(m.label)?'来自'+m.label:'';
  /** 只读取公开的断点和课程名称。私有输入、题目答案和本机偏好不进入链接或消息。 */
  function latest(){
    const item=resume.current(),t=item&&split(item.key);
    if(!t||!item.value)return null;
    const {kind,id,articleId}=t,v=t.key==='lab/filter'&&labs.filterState?.()||item.value;
    let where='',inline='';
    if(kind==='lab')where=courseId.test(id)?'观察 · 第 '+(Number(v.step)+1)+' 步':
      experiments[id]+' · '+labs.summary(id,v);
    if(kind==='day'){
      where='完整日课 · '+(steps[v.step]||'回忆');
      const name=observation[id],conditions=name==='filter'&&labs.filterState?.()||name&&resume.get('lab/'+name);
      if(v.step===2&&conditions)where+=' · '+labs.summary(name,conditions);
    }
    if(kind==='quiz')where=(v.track==='practice'?'工程判断':'数学计算')+(v.submitted?' · 回看反馈':' · 短测未完成');
    if(kind==='read'){
      const exact=resume.get('reader/'+articleId);
      const sec=window.RiverReaderCore?.lesson(articleId)?.sections.find(s=>s.id===(exact?.sectionId||v.section))
        ||lesson(articleId).sections?.find(s=>s.id===v.section);
      where=(sec?.title||'阅读')+(!exact&&v.block?' · 第 '+(v.block+1)+' 段':'');
      if(exact?.blockId==='lab'){
        inline=exact.sectionId==='travel'?'travel':observation[articleId]||'';
        if(inline)where+=' · '+labs.summary(inline);
      }
    }
    // 同一节内可能只有精确块发生变化，兼容端的旧节号与段序无须重复发送。
    const exactMeta=kind==='read'&&resume.meta('reader/'+id);
    const meta=exactMeta?.at>item.meta?.at?exactMeta:item.meta;
    return {...t,...item,meta,inline,value:v,detail:labelFor(articleId)+' · '+where,
      action:fromMobile(meta)?'继续手机上的进度':'继续上次学习'};
  }

  const stage=node('main','rd-stage'),bar=node('div','rd-tools'),dock=node('nav','rd-actions');
  const content=node('div','rd-content'),heading=node('h1','rd-title'),topic=node('p','rd-topic');
  const evidence=node('p','rd-evidence'),back=control('← 返回','', 'rdReturn');
  const sync=()=>control('进度与同步','','rdSync');
  const barSync=sync(),topActions=node('div','rd-actions');
  stage.id='rd-stage';stage.hidden=true;heading.tabIndex=-1;
  bar.append(back,topActions,barSync);
  stage.append(bar,topic,heading,evidence,content,dock);document.body.append(stage);
  const update=node('aside','rd-update');update.id='rd-update';update.hidden=true;
  const notice=node('span',''),follow=control('继续手机上的进度','','rdContinue');
  const related=control('继续','','rdContinue');
  const stay=node('button','rd-action','留在当前页');
  notice.setAttribute('role','status');stay.onclick=()=>{update.hidden=true};
  update.append(notice,follow,stay);document.body.append(update);
  const hot=node('nav','rd-actions rd-hot');hot.setAttribute('aria-label','课内练习与实验');
  const dayBtn=control('完整日课'),quizBtn=control('课内短测'),readBtn=control('回到原文');
  const inspect=control('看这组推导','','rdDerive');
  const more=node('details','rd-labs'),launcher=node('summary','','全部实验');
  const shelf=node('div','rd-actions');
  for(const [key,name] of Object.entries(experiments))shelf.append(control(name,'lab/'+key));
  const borrow=control('第 4 周第 2 课 · 从首个样本开始计时','course-4-2','rbPreview');
  borrow.onclick=()=>window.RiverDesktopBook?.open('course-4-2','first-sample',{temporary:true});
  shelf.append(borrow);
  shelf.append(control('第 4 周第 2 课 · 完整日课','day/course-4-2'),control('导入实验条件','','rdImport'));
  more.append(launcher,shelf);
  const pause=control('暂停学习','','rdPause'),status=sync(),alternative=control('继续','','rdContinue');
  hot.append(alternative,readBtn,dayBtn,quizBtn,inspect,more,pause,status);
  $('#today .rh-cover').after(hot);
  const rows=[];
  function addRow(before){
    if(!before)return;
    const row=node('div','rd-resume'),detail=node('span',''),button=control('继续','','rdContinue');
    row.hidden=true;row.append(detail,button);before.before(row);rows.push({row,detail,button});
  }
  addRow($('.path-next'));addRow($('#course-host .rc-nav'));
  addRow($('#method-book .chapter')?.nextElementSibling);
  const hero=$('#rh-open'),normalTitle=window.RiverDesktopHome?.original||document.title;
  let primary=null,plateName='',clearPlate,active='',dispose,lookup='',afterDay='',routeTitle;
  let localAngle=false,scheduled=false,returning=false,holdHome=false,protectedTask=false,offeredKey='';
  const homeVisible=()=>!location.hash||['#top','#today','#daily-method'].includes(location.hash);
  function settings(){
    const d=window.RiverDual?.status?.(),s=window.RiverSync?.status?.(),l=resume.status?.();
    const count=(d?.pending||0)+(s?.pending||0);
    const state=l?.error||l?.persistent===false?'仅当前会话':
      d?.conflicts?.length?'有 '+d.conflicts.length+' 项冲突':d?.blocked?'核对授权':
      d?.paused?'同步已暂停':!navigator.onLine?'离线'+(count?' · 待发 '+count:''):
      count?'待发 '+count+' 条':d?.error?'查看同步状态':d?.enabled&&d.last?'已获中转确认':
      d?.enabled?'已开启双向续学':'进度与同步';
    for(const el of [status,barSync]){put(el,state);el.title='查看进度与同步管理'}
  }
  function badges(){
    const item=latest(),paused=!!resume.get('paused');
    for(const {row,detail,button} of rows){
      row.hidden=!item||paused;
      if(!row.hidden){put(detail,item.detail);put(button,item.action)}
    }
    for(const el of document.querySelectorAll('#python [data-rd-continue]')){
      el.hidden=!item||paused;
      if(!el.hidden)put(el,item.action+' · '+item.detail);
    }
    const moreAt=stage.hidden?$('#rd-book .rb-scroll:not([hidden]) .rr-end-actions')||$('#reading-panel .rr-end-actions'):dock;
    if(moreAt&&item&&!paused&&item.meta.remote&&active!==item.key&&
       location.hash.split('--')[0].replace(/^#book-/,'#read-')!==address(item)){
      put(related,item.action+' · '+labelFor(item.articleId));
      if(related.parentNode!==moreAt)moreAt.append(related);
    }else related.remove();
    if(paused)update.hidden=true;
    const t=split(active);
    evidence.hidden=!t||t.kind!=='quiz'||!courseId.test(t.articleId);
    if(!evidence.hidden){
      const id=t.articleId.slice(7),engine=window.RiverAdaptive,s=engine?.read();
      if(engine)put(evidence,'数学 · '+engine.status(id,'theory',s)+'　　工程 · '+engine.status(id,'practice',s));
    }
    settings();
  }
  /** 推荐仍由共用引擎决定。这里只在确有可接续现场时展示对应封面，不回写选课。 */
  function selection(s,manual){
    primary=null;
    protectedTask=!!(s.closed||s.paused||s.reason==='review'||s.reason==='ask');
    if(manual||!s.article)return s.article;
    const item=latest(),id=s.article.id;
    const same=item?.articleId===id;
    if(item&&same&&!s.closed&&s.reason!=='review'&&s.reason!=='ask'&&
      !(item.kind==='read'&&resume.get('done/'+item.id))&&
      !(item.kind==='quiz'&&item.value.submitted)&&
      !(item.key==='lab/angle'&&localAngle)){
      primary=item;
      return lesson(item.articleId);
    }
    return s.article;
  }
  function plate(host,a){
    const name=primary?.kind==='lab'&&Object.hasOwn(experiments,primary.id)?primary.id:
      primary?.inline||observation[a.id]||'';
    if(plateName!==name){
      clearPlate?.();clearPlate=null;plateName=name;
      delete host.dataset.article;delete host.dataset.readout;
    }
    if(!name)return false;
    if(!clearPlate){
      host.dataset.article=a.id;
      host.closest('.rh-cover').classList.add('has-plate');
      clearPlate=labs.mount(host,name,{compact:true,open:n=>open('lab/'+n),
        // 面板复用时今天的优先任务可能已经变化，提交瞬间重新判断。试参可以写入实验，
        // 不会因碰到图表就把未提交的题、阅读位置和完整日课从主入口挤走。
        get focus(){return !protectedTask&&(!primary||primary.kind==='lab')},
        change(){localAngle=name==='angle'&&primary?.key!=='lab/angle';schedule()},refresh:schedule});
    }
    host.dataset.readout=labs.summary(name);
    return true;
  }
  function home(a,s,manual){
    const id=a.id,paused=!!resume.get('paused'),course=courseId.test(id);
    const changed=localAngle&&id==='course-1-1'&&resume.get('lab/angle')?.queue===19;
    const review=!manual&&s.reason==='review',read=!!resume.get('read/'+id);
    const CTA=hero.querySelector('span');
    for(const attr of ['rdContinue','rdDerive','rdOpen','rdPause'])delete hero.dataset[attr];
    const item=latest();
    alternative.hidden=paused||!item||!!primary||item.key==='lab/angle'&&localAngle;
    if(alternative.hidden)delete alternative.dataset.rdContinue;
    else{alternative.dataset.rdContinue='';put(alternative,item.action+' · '+labelFor(item.articleId))}
    dayBtn.hidden=!course;dayBtn.dataset.rdOpen='day/'+id;
    quizBtn.dataset.rdOpen='quiz/'+id;readBtn.dataset.rdOpen='read/'+id;
    readBtn.hidden=!(primary&&primary.kind!=='read'||review);
    inspect.hidden=!changed||paused||(!primary&&!review&&!read&&!protectedTask);
    pause.hidden=paused;
    if(paused&&!manual){
      put(CTA,'恢复学习');hero.dataset.rdPause='';hero.href='#today';
      put($('#rh-topic'),'学习已暂停 · 保留原任务');return;
    }
    if(primary){
      const origin=source(primary.meta);
      put($('#rh-topic'),['继续上次学习',origin].filter(Boolean).join(' · '));
      put($('#rh-times'),primary.detail);$('#rh-times').hidden=false;
      put($('#rh-lead'),a.summary);
      const action=primary.kind==='quiz'?'继续答题':primary.kind==='day'?'继续完整日课':
        primary.inline==='filter'?'继续第 '+labs.filterState().step+' 拍实验':
        primary.kind==='read'?'继续阅读':primary.id==='filter'?'继续第 '+primary.value.step+' 拍实验':'继续实验';
      put(CTA,fromMobile(primary.meta)?primary.action:action);
      hero.dataset.rdContinue='';hero.href=address(primary);
    }else if(review){
      put(CTA,'开始复练');hero.dataset.rdOpen='quiz/'+id;hero.href='#quiz-'+id;
      put($('#rh-topic'),a.topic+' · 待复练');
      put($('#rh-lead'),s.task?.reason||a.summary);
      put($('#rh-times'),s.task?.track==='practice'?'先补工程判断':'先补数学计算');$('#rh-times').hidden=false;
    }else if(changed&&!read&&!manual&&!protectedTask){
      put(CTA,'看这组推导');hero.dataset.rdDerive='';hero.href='#book-course-1-1--queue-boundary';
    }
  }
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    queueMicrotask(()=>{
      scheduled=false;
      if(homeVisible())window.RiverDesktopHome?.paint();
      badges();
    });
  }
  function showNotice(message,item){
    put(notice,message);follow.hidden=!item;
    offeredKey=item?.key||'';
    if(item)put(follow,item.action);
    update.hidden=false;
  }
  function changed({keys,remote}){
    if(remote){
      const item=latest();
      if(keys.includes('focus')||keys.includes('lab/angle'))localAngle=false;
      const editing=document.activeElement?.closest('#rh-plate,#rh-options,input,textarea,select,[contenteditable=true]');
      const relevant=item&&(keys.includes('focus')||keys.includes(item.key)||
        (item.key==='lab/filter'||item.inline==='filter')&&keys.includes('window/filter')||
        item.kind==='read'&&keys.includes('reader/'+item.id));
      if(relevant&&!resume.get('paused')&&
        (!homeVisible()||editing)){
        holdHome=!!editing&&homeVisible();
        const who=source(item.meta)?item.meta.label:'其他页面';
        showNotice(who+'上有更新 · '+item.detail,item);
      }
    }
    schedule();
  }
  function titleFor(t){
    return t.kind==='lab'?experiments[t.id]:lesson(t.id).title;
  }
  function release(){
    if(!active)return;
    dispose?.();dispose=null;active='';content.replaceChildren();stage.hidden=true;
    document.body.classList.remove('rd-active');
    if(document.title===routeTitle)document.title=normalTitle;
  }
  function backToSource(){
    if(location.hash&&history.state?.rdFrom!=null){history.back();return}
    location.hash='today';
  }
  /** 只保留当前路由所需的组件。短测回看原文时单独保留现有输入框，不重新取题。 */
  function show(t){
    const restore=returning&&active===t.key;
    if(!restore)release();
    active=t.key;stage.hidden=false;document.body.classList.add('rd-active');
    const name=titleFor(t),lab=t.kind==='lab';
    stage.classList.toggle('rd-quiz',!lab);
    document.title=routeTitle=name+' · 江河奔涌';
    put(topic,labelFor(t.articleId)+(lab?'　/　观察 · 页面模拟':'　/　课内短测'));
    put(heading,name);
    topActions.replaceChildren();dock.replaceChildren();
    if(lab){
      topActions.append(control('导入实验条件','','rdImport'),control('导出实验条件',t.id,'rdExport'));
      dock.append(control('相关课文','read/'+t.articleId),control('完整日课','day/'+t.articleId),
        control('课内短测','quiz/'+t.articleId));
      if(t.id==='perf'){
        const project=node('a','rd-action','百川汇流 · 项目验收');project.href='#confluence-perf';dock.append(project);
      }
      if(['python','diff','filter'].includes(t.id)){
        const book=node('a','rd-action','信号处理手册 ↗');book.href='signal-book.html#'+
          (t.id==='filter'?'filter':t.id==='diff'?'csv':'functions');dock.append(book);
      }
    }
    if(!restore){
      const borrowed=history.state?.rdBorrowed||(t.fn?{temporary:true}:{});
      if(lab)dispose=labs.mount(content,t.id,{...borrowed,fn:t.fn,open:n=>open('lab/'+n,borrowed)});
      else{
        const review=reading.reviews?.().includes(t.id);
        dispose=window.RiverQuiz.mount(content,t.id,{...borrowed,article:lesson(t.id),source:review?'review':'read',
          back:backToSource,read:(id,section)=>{
            lookup=t.id;
            const target=lesson(id)?.sections?.find(s=>s.id===section);
            navigate('#read-'+t.id+(target?'--'+target.id:''));
          },
          day:()=>open('day/'+t.id,borrowed),finish:()=>{if(borrowed.temporary)backToSource();else location.hash='today'}});
      }
      window.scrollTo({top:0,behavior:'instant'});heading.focus({preventScroll:true});
    }
    badges();
  }
  function route(){
    holdHome=false;
    const hash=location.hash;
    // 搜索生成可直达的函数地址。旧书架的 functions-- 也支持，只允许正式函数编号。
    // np.diff 使用独立的相邻间隔实验，其余函数交给同一张 Python 试算台。
    const fn=/^#(?:functions|lab-python)--([a-z0-9_-]+)$/.exec(hash)?.[1];
    const m=/^#(quiz|lab)-([a-z][a-z0-9-]{0,79})$/.exec(hash);
    const t=fn ? (fn==='diff'||window.RiverSchema.valid('lab/python',{fn,sample:0})) &&
      {...split(fn==='diff'?'lab/diff':'lab/python'),fn} : m&&split(m[1]+'/'+m[2]);
    if(t&&!(t.kind==='lab'&&courseId.test(t.id))){
      show(t);lookup='';returning=false;
    }else if(lookup&&hash.split('--')[0]==='#read-'+lookup){
      returning=true;stage.hidden=true;document.body.classList.remove('rd-active');
    }else{
      release();lookup='';returning=false;
      if(t){
        afterDay=t.key;
        location.replace('#'+t.id);
        return;
      }
      if(m||fn)showNotice('本机还没有这份课件。原断点已保留。',null);
      if(['#td-notebook','#td-history','#td-gpt'].includes(hash)){
        if($('#td-notebook').hidden)$('#td-history').click();
        const target=hash==='#td-gpt'?$('#td-gpt'):$('#td-notebook');
        if(hash==='#td-gpt')target.open=true;
        requestAnimationFrame(()=>{if(location.hash===hash)target.scrollIntoView({block:'start',behavior:'instant'})});
      }
      const day=split(afterDay);
      if(day&&hash==='#'+day.id){
        window.RiverTutor?.refresh(day.id.slice(7),day.kind==='lab'?{preview:2}:history.state?.rdBorrowed||{});
        // 普通书签仍从课程导读开始。点“继续”时让原课表展开完再定位到所学步骤。
        if(day.kind==='lab'||resume.get(day.key))requestAnimationFrame(()=>{
          if(location.hash===hash)document.getElementById(day.id)?.querySelector('.at-root')?.scrollIntoView({block:'start',behavior:'instant'});
        });
      }
      afterDay='';
      schedule();
    }
  }
  // 在进入深页时将本页来源绑定到浏览器历史项。页面内切换小节仍可返回原题。
  function navigate(hash,options={}){
    const from=location.hash;
    if(hash===from){
      if(window.RiverDesktopBook?.handles(hash))window.RiverDesktopBook.route();
      else if(hash.startsWith('#read-'))window.RiverDesktopReader?.resume();
      else route();
      return;
    }
    location.hash=hash;
    const rdBorrowed=options.temporary?{temporary:true,session:options.session}:null;
    history.replaceState({...history.state,rdFrom:from,rdBorrowed},'',location.href);
  }
  /**
   * 由 RiverResume.go 或用户点击调用。key 是白名单内的业务标识。
   * 返回是否能在本站定位。不会为恢复行为创建任何实验或评分记录。
   */
  function open(key,options={}){
    const t=split(key);
    if(!t){showNotice('课件版本不匹配，已保留上次位置。',null);return false}
    update.hidden=true;localAngle=false;
    if(t.kind==='read'&&window.RiverDesktopBook)return window.RiverDesktopBook.open(t.id,'',options);
    if(t.kind==='day'||t.kind==='lab'&&courseId.test(t.id)){
      afterDay=key;navigate('#'+t.id,options);
    }else if(key==='lab/python'&&options.fn&&window.RiverSchema.valid(key,{fn:options.fn,sample:0})){
      navigate(address(t)+'--'+options.fn,options);
    }else navigate(address(t),options);
    return true;
  }
  function derive(){
    const key='read/course-1-1';
    const next=!resume.get(key)&&hero.hasAttribute('data-rd-derive');
    if(next){
      resume.set('reader/course-1-1',{courseId:'river',lessonId:'course-1-1',sectionId:'queue-boundary',
        blockId:'lab',ratio:0,mode:'main',contentVersion:window.RiverReaderCore?.lesson('course-1-1')?.contentVersion||1,version:1});
      resume.set(key,{section:'principle',block:0,ratio:0,version:2});
      resume.focus(key);
    }
    localAngle=false;
    if(!window.RiverDesktopBook?.open('course-1-1','queue-boundary',{temporary:!next}))
      navigate('#read-course-1-1--principle');
  }
  function followLatest(){
    const item=latest();
    if(item)open(item.key);
    else showNotice('原位置暂时不可用，请在学习记录里查看。',null);
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const el=event.target.closest('[data-rd-open],[data-rd-return],[data-rd-continue],[data-rd-derive],[data-rd-pause],[data-rd-sync],[data-rd-import],[data-rd-export]');
    if(!el||el.hasAttribute('data-rd-return')&&el.closest('#rd-book'))return;
    event.preventDefault();
    const d=el.dataset;
    if(d.rdOpen)open(d.rdOpen,{...history.state?.rdBorrowed,
      temporary:!!history.state?.rdBorrowed?.temporary||d.rdOpen.startsWith('read/')});
    else if('rdReturn' in d){
      if(lookup){history.back()}
      else backToSource();
    }else if('rdContinue' in d){
      // 用户可能在提示出现后又输入了几个字，仍按提示里的课号继续，避免误开新本机断点。
      if(el===follow&&offeredKey)open(offeredKey);else followLatest();
    }
    else if('rdDerive' in d)derive();
    else if('rdPause' in d)resume.set('paused',resume.get('paused')?null:true);
    else if('rdSync' in d){
      if(!homeVisible())navigate('#progress-panel');
      else window.RiverSyncPanel?.open();
    }else if('rdImport' in d)labs.receive();
    else if(d.rdExport)labs.share(d.rdExport);
  },true);
  resume.subscribe(changed);
  for(const type of ['river-sync-change','river-dual-change'])document.addEventListener(type,settings);
  for(const type of ['online','offline'])window.addEventListener(type,settings);
  document.addEventListener('river-adaptive-change',schedule);
  document.addEventListener('river-book-ready',badges);
  // 原课表与读本在 hashchange 的冒泡阶段测量内容。先让目标拥有真实宽度，
  // 再由各自的路由展开、定位，避免在 display:none 的面板里恢复到错误的段落。
  window.addEventListener('hashchange',()=>{
    if(!/^#(?:lab|quiz)-/.test(location.hash)){
      document.body.classList.remove('rd-active');stage.hidden=true;
    }
  },true);
  window.addEventListener('hashchange',route);
  window.addEventListener('pageshow',schedule);
  window.RiverDesktop={open,selection,plate,home,homeBusy:()=>holdHome,lookingUp:id=>lookup===id};
  window.RiverDesktopHome?.paint();
  route();
})();
