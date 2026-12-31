/* 两个站点共用的书签和阅读意图。同步只交给 RiverResume，恢复及换页不调用采集接口。
 * 阅读结论、暂停、预约复练、当前文章分别保存，任何一项都不能代替正式判题。 */
(()=>{
  'use strict';
  const key='river.reading.v1';
  const valid=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(id);
  const software=id=>valid(id)&&window.RiverReadingIndex?.get(id);
  const find=id=>valid(id)&&(software(id)||window.RiverLessonReading?.get(id));
  const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const today=()=>new Date(+new Date()+28800000).toISOString().slice(0,10);
  const shared=()=>window.RiverResume;
  const signal=()=>document.dispatchEvent(new Event('river-reading-change'));
  // 记录被取消时保留墓碑的优先级。否则旧版的自评、书签可能在重新启动后复活。
  const has=key=>!!shared()?.meta?.(key)?.at||shared()?.get(key)!=null;
  function publish(key,value){
    const R=shared();
    if(R&&JSON.stringify(R.get(key))!==JSON.stringify(value))R.set(key,value);
  }
  // 每次写入先合并其他标签页的最新结果。无法判断版本或文件损坏时只用内存，保留原始内容。
  let memory={v:1,marks:{},history:[]},locked=false;
  function read(){
    if(!locked)try{
      const raw=localStorage.getItem(key);
      if(raw==null)return {v:1,marks:{},history:[]};
      const data=JSON.parse(raw);
      if(data?.v===1&&dict(data.marks)&&Array.isArray(data.history)&&data.history.every(valid)&&
        (data.current==null||valid(data.current))&&(data.software==null||valid(data.software))&&
        Object.entries(data.marks).every(([id,v])=>valid(id)&&dict(v)&&
          ['reading','read','skipped'].includes(v.status)&&(!v.section||valid(v.section)))){
        memory=data;
      }else locked=true;
    }catch{locked=true}
    return memory;
  }
  function write(s,notify=true){
    memory=s;
    if(!locked)try{localStorage.setItem(key,JSON.stringify(s))}catch{locked=true}
    if(notify)signal();
  }
  /** 仅供本机两个“最近阅读”入口按文章号、小节号恢复查阅。
   * 同一节若已有更近的正式断点，舍弃旧试算。只带回合法段落和会话，不转交导航指令。 */
  function recentPoint(id,section){
    const R=shared(),key='reader/'+id;
    if(!valid(id)||!section||!R?.valid)return;
    const list=R.local('recent-read');
    const row=Array.isArray(list)&&list.find(x=>x?.id===id);
    if(!row||row.section!==section||!Number.isFinite(row.at)||typeof row.session!=='string'||
      !/^[\w./:-]{1,120}$/.test(row.session)||row.point?.sectionId!==section||!R.valid(key,row.point))return;
    const latest=Math.max(marks(read())[id]?.touched||0,Date.parse(R.meta(key).at)||0,Date.parse(R.meta('read/'+id).at)||0);
    if(row.at<latest)return;
    return {...row.point,session:row.session};
  }
  /** 只读合并新旧书签。位置由文章内小节定位；浏览、恢复既不催学也不提交已读。 */
  function marks(s){
    const rows={...s.marks},R=shared();
    for(const prefix of ['read/','done/','skip/']){
      for(const [key,value] of R?.entries?.(prefix)||[]){
        const id=key.slice(prefix.length);
        if(!value||!valid(id))continue;
        const meta=R.meta?.(key),at=Date.parse(meta?.at)||0,old=rows[id]||{};
        const row=rows[id]={...old,touched:Math.max(old.touched||0,at)};
        if(prefix==='read/'){
          row.status=old.status||'reading';
          row.section=value.section;
        }else if(prefix==='done/'){
          row.status='read';
          row.finished=old.finished||new Date(at+28800000).toISOString().slice(0,10);
        }else if(row.status!=='read')row.status='skipped';
      }
    }
    for(const [id,row] of Object.entries(rows)){
      if(row.status==='skipped'&&has('skip/'+id)&&!R.get('skip/'+id)){
        if(row.section)rows[id]={...row,status:'reading'};
        else delete rows[id];
      }
    }
    return rows;
  }
  // 章节断点与阅读结论分开。再次浏览已读文章只更新断点，不能撤销读完记录。
  function mark(article,kind,section){
    if(!article||!valid(article.id))return;
    const s=read(),id=article.id,prev=s.marks[id]||{};
    if(kind==='position'&&(!prev.status||prev.section===section||!valid(section)))return;
    const status=kind==='open'?(prev.status==='read'?'read':'reading'):kind==='position'?prev.status:kind;
    const row={...prev,status,version:article.version||1};
    if(kind==='position')row.section=section;
    else row.touched=Date.now();
    if(kind==='open'&&software(id))s.software=id;
    if(status==='read'&&kind==='read'){
      row.finished=today();
      row.finishedAt=new Date().toISOString();
      s.closed=row.finished;s.closedId=id;s.pin=false;
    }
    s.marks[id]=row;
    write(s,false);
    if(kind==='read'){
      publish('done/'+id,true);
      close(id);
    }else if(kind!=='position')signal();
  }
  /** 只收尾当天任务，不创建已读、通过或复练记录。下个北京日原待办自动恢复。 */
  function close(id){
    if(!valid(id))return;
    const s=read();
    s.closed=today();s.closedId=id;s.pin=false;
    write(s,false);
    if(shared()?.get('chosen')?.id===id)publish('chosen',null);
    publish('closed',{id,date:s.closed});
    signal();
  }
  // 主动换题才置顶。被换走的条目进入回看栈，不用勾选课程也能找回。
  function select(s,id,reason){
    if(!find(id))return;
    if(s.current!==id&&valid(s.current))s.history=[s.current,...s.history.filter(x=>x!==s.current)].slice(0,20);
    s.current=id;s.reason=reason;s.pin=reason==='chosen';s.closed='';
    if(s.pin&&software(id))s.software=id;
    // 从回看栈找回跳过的推荐时，只撤销跳过，打开文章才记为在读。
    if(s.pin&&s.marks[id]?.status==='skipped'){
      if(s.marks[id].section)s.marks[id].status='reading';
      else delete s.marks[id];
    }
    write(s,false);
  }
  function choose(id){
    if(!find(id))return;
    select(read(),id,'chosen');
    if(id.startsWith('course-')){
      const A=window.RiverAdaptive,s=A?.read?.(),no=id.slice(7);
      if(s?.deferred?.[no]||s?.skips?.[no])A?.unskip?.(no);
    }
    for(const key of ['skip/'+id,'defer/'+id,'closed'])if(shared()?.get(key))publish(key,null);
    publish('chosen',{id});
    signal();
  }
  // 只接受明确的单课/方法反馈。组合题、行业资料、其他站点不会被拆成个人能力。
  function feedbackId(url){
    if(typeof url!=='string')return '';
    const match=url.match(/^\/signal-learning-lab\/start\/#(course-(?:[1-9]|1[0-2])-[1-6])$/);
    if(match)return match[1];
    const hit=url.match(/^\/mcu-software-lab\/(#(?:way-\d+|cs-priority|read-[a-z0-9-]+))$/);
    if(!hit)return '';
    return window.RiverReadingIndex?.resolve(hit[1])?.id||'';
  }
  /** 延迟加载学习档案时仍能读取旧的课程意图。只使用课号和自评类别，不处理疑问正文。 */
  function feedback(){
    try{
      const rows=window.RiverStudy?.load?.()??JSON.parse(localStorage.getItem('river.study.v1')||'[]');
      if(!Array.isArray(rows))return [];
      return window.RiverStudy?rows:window.RiverResumeFacts?.study?.(rows)??rows;
    }catch{return []}
  }
  /** 仅在明确预约、取消、验证过预约轨道时修改。取消墓碑压住旧版 review 自评，
   * 不删除自评、实践、旧问题和已读状态。没有远端授权时仍按原书签本地持久化。
   */
  function review(id,enabled=true){
    if(!valid(id)||typeof enabled!=='boolean')return false;
    const s=read();
    s.reviews={...s.reviews,[id]:{enabled,at:new Date().toISOString()}};
    write(s,false);
    if(enabled||!has('review/'+id))shared()?.set('review/'+id,enabled||null);
    else publish('review/'+id,null);
    signal();return true;
  }
  function studyChanged(url,before,after){
    const id=feedbackId(url);
    if(id&&before!==after&&(after==='review'||before==='review'))review(id,after==='review');
  }
  /** 对同一学习对象取最新明确意图。早期只有日期的记录保守保留，已读从不抵消复练。
   * 返回值交给自适应模型作唯一课程决策。这里不写当前课，更不回传已拉取的事实。
   */
  function intent(records=feedback()){
    const s=read(),R=shared(),rows=marks(s),day=today(),ask=[],todo=new Map();
    const stamp=value=>Date.parse(value)||0;
    const add=(id,at)=>{if(valid(id))todo.set(id,Math.max(stamp(at),todo.get(id)||0))};
    for(const [key,q] of R?.entries?.('question/')||[])if(q&&!q.solved&&valid(q.id))ask.push(q.id);
    for(const [key,v] of R?.entries?.('review/')||[])if(v)add(key.slice(7),R.meta?.(key)?.at);
    for(const [id,v] of Object.entries(s.reviews||{}))if(v?.enabled&&!has('review/'+id))add(id,v.at);
    for(const r of records){
      const id=feedbackId(r?.url);
      if(!id)continue;
      if(r.state==='ask')ask.push(id);
      if(r.state!=='review')continue;
      const key='review/'+id,at=R?.meta?.(key)?.at||s.reviews?.[id]?.at;
      if(has(key)&&!R.get(key)||!has(key)&&s.reviews?.[id]?.enabled===false){
        if(!r.at||stamp(r.at)<=stamp(at))continue;
      }
      add(id,r.at||r.date);
    }
    const reviews=[...todo.keys()].sort((a,b)=>todo.get(b)-todo.get(a)||a.localeCompare(b));
    const chosen=has('chosen')?R.get('chosen')?.id:s.pin?s.current:null;
    const end=has('closed')?R.get('closed'):{id:s.closedId||s.current,date:s.closed};
    const closed=end?.date===day?end.id:null;
    const now=R?.current?.(),target=now?.key||'';
    const [kind,name]=target.split('/');
    // 仅操作后保存的实验焦点能成为续学入口。浏览列表和仅打开文章不会改变它。
    const linked={filter:'course-4-2',angle:'course-1-1',travel:'course-1-1',diff:'course-1-2',python:'course-1-2',perf:'course-12-4'};
    let resume=kind==='lab'?linked[name]||(/^course-/.test(name)?name:null):
      ['day','read','quiz'].includes(kind)?name:null;
    // 在探索页查阅另一篇时也会留下独立书签。书签允许直接续读，但只有当前日课或
    // 显式设为今日的文章能进入课程推荐；不能靠打开资料替换已经选定的主线。
    // 新设备尚未选课时，本机 s.current 可能还在首课。以已确认的主线段落与焦点
    // 两者相符为准。旧书签仍须匹配本地选课，临时查阅不会生成主线段落。
    const anchor=kind==='read'&&R?.get?.('reader/'+name);
    const main=anchor?.mode==='main'&&anchor.lessonId===name;
    if(kind==='quiz'&&now?.value?.submitted||
      kind==='read'&&(rows[name]?.status==='read'||!main&&name!==chosen&&name!==s.current))resume=null;
    if(!resume&&!now)resume=[s.current,...s.history].find(x=>rows[x]?.status==='reading');
    return {chosen,chosenSet:has('chosen'),closed,paused:R?.get('paused')===true,ask:[...new Set(ask)],
      reviews,resume,kind,quiz:kind==='quiz'?now?.value:null,
      read:Object.keys(rows).filter(id=>rows[id].status==='read'),
      skipped:Object.keys(rows).filter(id=>rows[id].status==='skipped')};
  }
  /** 午后收尾保留当天回顾，新预约仍可立即进入。课程顺序、复验、缺口只由引擎计算；
   * 无引擎的独立软件站和旧版入口保留纯读本的本地回退。
   */
  function recommend(){
    const s=read(),all=window.RiverLessonReading?.items||[],A=window.RiverAdaptive;
    const a=A?.recommend(),i=intent(),course=a?.lessonId?'course-'+a.lessonId:'';
    const snap=a?.unified?{}:A?.read?.()||{};
    const held=id=>i.skipped.includes(id)||snap.deferred?.[id?.slice(7)]===today()||snap.skips?.[id?.slice(7)];
    const free=id=>find(id)&&!held(id)&&!i.read.includes(id);
    let id=a?.articleId,reason=a?.readingReason,closed=!!(a?.closed||i.closed);
    if(!a?.unified){
      if(find(i.closed)){id=i.closed;reason='resume'}
      else if(find(i.chosen)&&!held(i.chosen)){id=i.chosen;reason='chosen'}
      else if(i.ask.some(find)){id=i.ask.find(find);reason='ask'}
      else if(i.reviews.some(find)){id=i.reviews.find(find);reason='review'}
      else if(free(i.resume)){id=i.resume;reason='resume'}
      else{
        const start=Math.max(0,all.findIndex(x=>x.id===course));
        id=all.slice(start).concat(all.slice(0,start)).find(x=>free(x.id))?.id;
      }
    }
    if(!find(id)&&a?.action!=='transfer'&&find(course))id=course;
    if(!find(id))id=window.RiverReadingIndex?.items?.find(x=>free(x.id))?.id;
    if(!find(id))return {article:find(s.current)||all[0]||software('async'),closed:true,paused:i.paused,task:a};
    reason=reason||'route';
    // 仅沿用原站的本机选读指针。被其他课程临时打断的阅读通过回看栈找回。
    if(!closed&&!i.paused&&(id!==s.current||reason!==s.reason||s.closed))select(s,id,reason);
    return {article:find(id),reason,closed,paused:i.paused,task:a,scheduled:closed&&i.reviews.includes(id)};
  }
  function skip(){
    const s=read(),art=find(s.current);
    if(!art)return;
    if(s.marks[art.id]?.status!=='read')s.marks[art.id]={...s.marks[art.id],version:art.version||1,status:'skipped',touched:Date.now()};
    s.pin=false;s.closed='';write(s,false);
    if(shared()?.get('chosen')?.id===art.id)publish('chosen',null);
    publish('skip/'+art.id,true);signal();
  }
  // 在源码目录和发布副本中都可双击阅读。跨文件存储能力取决于浏览器，不能以此暗示已同步。
  function address(isHome,hash){
    const inHome=!!document.getElementById('today');
    const tail=/^#[\w/-]*$/.test(hash)?hash:'';
    if(inHome===isHome)return tail||'#';
    if(location.protocol!=='file:')return (isHome?'/signal-learning-lab/start/':'/mcu-software-lab/')+tail;
    if(isHome)return '../首页/index.html'+tail;
    return (location.pathname.includes('/signal-learning-lab/start/')?'../../':'../')+'mcu-software-lab/index.html'+tail;
  }
  window.RiverReading=Object.freeze({
    marks:()=>marks(read()),record:id=>valid(id)?{...marks(read())[id]}:{}, local:()=>{read();return !locked},
    current:()=>read().current||'',software:()=>software(read().software)?.id||'',
    isDaily:id=>read().current===id, history:()=>read().history.filter(x=>find(x)),
    recentPoint,recent:()=>Object.entries(marks(read())).filter(([id])=>find(id)).sort((a,b)=>b[1].touched-a[1].touched).map(([id])=>id),
    open:article=>mark(article,'open'),save:(article,section)=>mark(article,'position',section),
    finish:article=>mark(article,'read'),choose,skip,recommend,intent,feedback,close,review,studyChanged,reviews:()=>intent().reviews,
    homeHref:hash=>address(true,hash),softwareHref:hash=>address(false,hash)
  });
  addEventListener('storage',e=>{if(e.key===key)document.dispatchEvent(new Event('river-reading-change'))});
})();
