/* 自适应日课。只写本地一个新键。周课表、勾选和实践自述仍由原模块维护。
 * 题目模板改变输入或判据时升级 VERSION，旧证据保留在档案中，不自动等同于新题通过。
 * decide 是纯决策入口，recommend 负责读取时钟、旧记录及本地快照。 */
(()=>{
  'use strict';
  const KEY='river.course.adaptive.v1', VERSION='1.0';
  const lessons=window.RiverLessons||{}, tracks=['theory','practice'];
  const ids=(window.RiverCourse||[]).flatMap((w,i)=>w.days.map((_,j)=>(i+1)+'-'+(j+1)));
  if(!ids.length)ids.push(...Object.keys(lessons));
  const valid=id=>typeof id==='string'&&ids.includes(id);
  const skill=id=>lessons[id]?.skill||id;
  const name=id=>lessons[id]?.name||'第 '+id+' 课';
  const slot=(id,track)=>id+'/'+track;
  const trackName={theory:'原理与数学',practice:'实现与工程判断'};
  const labels=['待验证','引导下完成','独立通过','换条件复验通过'];
  const levels=['识别场景','读懂现象','解释原理','独立实现','排查异常','反向设计','综合迁移'];
  // 先修是阻塞条件，只有实际暴露的这一项缺口才会触发补练。没有记录不代表必须重学。
  const rules={
    reviewDays:[2,7], minutes:{diagnose:3,repair:8,review:8,challenge:15,short:15,weekday:45,weekend:150},
    prerequisites:{
      '1-4':['1-1','practice'],'1-6':['1-4','practice'],'2-2':['2-1','theory'],'2-6':['2-4','practice'],
      '3-3':['3-2','theory'],'3-6':['3-5','practice'],'4-2':['4-1','theory'],'4-4':['3-1','theory'],
      '4-5':['4-2','practice'],'4-6':['4-4','practice'],'5-2':['5-1','theory'],'5-4':['5-3','theory'],
      '5-6':['5-3','practice'],'6-1':['5-6','theory'],'6-3':['6-1','theory'],'6-5':['6-4','theory'],
      '7-2':['7-1','practice'],'7-4':['6-4','practice'],'7-6':['7-3','practice'],'8-3':['2-3','practice'],
      '8-6':['8-4','practice'],'9-2':['9-1','theory'],'9-3':['9-1','theory'],'9-4':['9-2','theory'],
      '9-6':['9-3','practice'],'10-1':['9-3','theory'],'10-3':['10-1','practice'],'10-6':['10-3','practice'],
      '11-2':['11-1','theory'],'11-3':['11-2','practice'],'11-6':['11-4','practice'],
      '12-1':['1-1','practice'],'12-2':['12-1','practice'],'12-4':['2-3','practice'],
      '12-5':['12-4','practice'],'12-6':['12-2','practice']
    }
  };
  function date(){
    const t=new Date();
    return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');
  }
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d));
  const obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
  const array=a=>Array.isArray(a)?a:[];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const lessonMap=value=>Object.fromEntries(Object.entries(obj(value)?value:{}).filter(([id,v])=>valid(id)&&obj(v)));
  function normalize(raw){
    const a=obj(raw)?raw:{};
    const sessions=lessonMap(a.sessions);
    for(const [id,v] of Object.entries(sessions)){
      if(v.step!=null&&(!Number.isInteger(v.step)||v.step<0||v.step>5))delete sessions[id];
    }
    return {
      version:VERSION, sessions, skips:lessonMap(a.skips),
      trials:obj(a.trials)?a.trials:{}, exposed:obj(a.exposed)?a.exposed:{},
      evidence:array(a.evidence).filter(e=>obj(e)&&valid(e.lessonId)&&tracks.includes(e.track)&&
        typeof e.version==='string'&&typeof e.id==='string'&&validDate(e.date)&&Number.isSafeInteger(e.n)&&e.n>=0),
      days:[...new Set(array(a.days).filter(validDate))].sort(),
      active:valid(a.active)&&sessions[a.active]?a.active:null,
      stack:array(a.stack).filter(id=>valid(id)&&sessions[id]),
      focus:valid(a.focus?.lessonId)&&validDate(a.focus.date)?a.focus:null,
      deferred:obj(a.deferred)?a.deferred:{},
      reviews:obj(a.reviews)?a.reviews:{},
      sequence:Number.isSafeInteger(a.sequence)&&a.sequence>=0?a.sequence:0
    };
  }
  let inMemory=false, cache=normalize(null);
  function read(){
    if(!inMemory){
      let raw;
      try{raw=window.localStorage.getItem(KEY)}
      catch{inMemory=true;return clone(cache)}
      try{cache=normalize(JSON.parse(raw))}
      catch{cache=normalize(null)}
    }
    return clone(cache);
  }
  function notify(){
    if(typeof document!=='undefined')document.dispatchEvent(new Event('river-adaptive-change'));
  }
  // 每次提交前都重读，避免用旧标签页的整份快照覆盖其他课。写入失败时仍可在当前页面学习。
  function change(apply){
    const snapshot=read(),result=apply(snapshot);
    cache=normalize(snapshot);
    if(!inMemory)try{window.localStorage.setItem(KEY,JSON.stringify(cache))}catch{inMemory=true}
    notify();return result==null?result:clone(result);
  }
  function clear(){
    const previous=window.RiverFacts?read():null;
    cache=normalize(null);
    try{window.localStorage.removeItem(KEY);inMemory=false}catch{inMemory=true}
    if(previous&&!inMemory){
      // 使用每条新证据当时的本机关联键，不补传旧记录，也不关联工程、实践或勾选。
      for(const e of previous.evidence)if(e.syncRef)window.RiverFacts?.revoke(e.lessonId,e.syncRef);
      for(const id of Object.keys(previous.sessions))window.RiverFacts?.clearCursor(id);
    }
    // 交接区只是本标签页的临时副本，保留百川汇流独立保存的项目与实践。
    window.RiverDelivery?.clearHandoff?.();
    notify();
  }
  window.addEventListener?.('storage',event=>{
    if(!event.key||event.key===KEY)notify();
  });
  window.addEventListener?.('pageshow',event=>{if(event.persisted)notify()});

  /** 只在主动学习时调用。暂停课压入返回栈，跨日不清空；预览、改讲解深浅不进栈。 */
  function activate(s,id,today){
    if(!s.days.includes(today))s.days.push(today);
    if(s.active!==id){
      s.stack=s.stack.filter(x=>x!==id);
      if(s.active)s.stack.push(s.active);
      s.active=id;
    }
    delete s.deferred[id];
    s.sessions[id]={...s.sessions[id],started:true,lastDay:today};
  }
  function preview(id,patch={}){
    if(!valid(id))return;
    return change(s=>s.sessions[id]={...s.sessions[id],...patch});
  }
  function save(id,patch={}){
    if(!valid(id))return;
    if(Object.keys(patch).length===1&&'depth' in patch)return preview(id,patch);
    return change(s=>{
      activate(s,id,date());
      return s.sessions[id]={...s.sessions[id],...patch};
    });
  }
  function focus(id){
    if(!valid(id))return;
    change(s=>{s.focus={lessonId:id,date:date()};delete s.deferred[id]});
  }
  function release(s,id){
    if(s.focus?.lessonId===id)s.focus=null;
    s.stack=s.stack.filter(x=>x!==id);
    if(s.active===id)s.active=s.stack.pop()||null;
  }
  function defer(value){
    const id=typeof value==='string'?value:value?.lessonId;
    if(!valid(id))return;
    change(s=>{s.deferred[id]=date();release(s,id)});
    if(!inMemory&&cache.sessions[id]?.started)window.RiverFacts?.cursor(id,'pause');
  }
  function skip(id){
    if(valid(id))change(s=>{
      s.skips[id]={date:date(),range:'第 '+id+' 课已会部分',version:VERSION};
      release(s,id);
    });
  }
  function unskip(id){
    if(valid(id))change(s=>{delete s.skips[id];delete s.deferred[id]});
  }
  // 撤回只移除这一条证据；已经揭示过的题仍属于练习，原周次勾选和实测记录绝不随之清除。
  function revoke(evidenceId){
    let removed;
    change(s=>{
      removed=s.evidence.find(e=>e.id===evidenceId);
      s.evidence=s.evidence.filter(e=>e.id!==evidenceId);
      for(const [key,t] of Object.entries(s.trials)){
        if(t?.evidenceId===evidenceId)delete s.trials[key];
      }
    });
    if(!inMemory&&removed?.syncRef)window.RiverFacts?.revoke(removed.lessonId,removed.syncRef);
  }
  function evidenceSource(record){
    const stage=record?.proof?.stage||record?.stage;
    if(stage==='field')return '板上实测 · 本人填报';
    if(stage==='solo')return ((record.proof?.source||record.source)==='电脑独立复跑'?'电脑独立复跑':'独立完成')+' · 本人填报';
    return record?.source||'浏览器模拟';
  }

  /** 条件签名只取题干和字段，不计选项次序、随机种子和题号。重排选项不产生新证据。 */
  function instance(q){
    return JSON.stringify([q.prompt.trim().replace(/\s+/g,' '),q.fields.map(f=>[f.label,f.unit||'']).sort()]);
  }
  const identity=e=>e.signature||e.lessonId+'/'+e.n;
  function evidenceFor(s,id,track,version){
    return array(s.evidence).filter(e=>e?.version===version&&e.skillId===skill(id)&&e.track===track);
  }
  function levelState(records){
    const pass=records.filter(e=>e.passed===true);
    const count=new Set(pass.filter(e=>e.independent===true).map(identity)).size;
    return count?Math.min(count+1,3):pass.length?1:0;
  }
  function status(id,track,s=read()){
    return labels[levelState(evidenceFor(s,id,track,VERSION))];
  }
  function trial(id,track,s=read()){
    const t=s.trials?.[slot(id,track)];
    if(t?.version===VERSION&&Number.isSafeInteger(t.n)&&t.n>=0&&t.n<1000000&&Array.isArray(t.answers))return clone(t);
    const seen=array(s.exposed?.[slot(id,track)]);
    const assisted=!!(seen.length&&lessons[id]&&seen.includes(instance(lessons[id].variant(track,0))));
    return {n:0,version:VERSION,assisted,submitted:false,passed:false,wrong:-1,independent:false,
      answers:[],failures:0,message:''};
  }
  function exposed(s,id,track){
    return new Set(array(s.exposed[slot(id,track)]));
  }
  function disclose(s,id,track,q){
    const key=slot(id,track),seen=exposed(s,id,track);
    seen.add(instance(q));s.exposed[key]=[...seen];
  }
  /** 复验按“实际学习日”计算。进入复验时占用本日名额，而非每次渲染首页都新增一次。 */
  function markReview(s,id,track,today){
    if(!s.reviews[today]&&levelState(evidenceFor(s,id,track,VERSION))>=2)
      s.reviews[today]={lessonId:id,track};
  }
  function assist(id,track,level=1){
    if(!lessons[id]||!tracks.includes(track))return;
    return change(s=>{
      const t=trial(id,track,s);
      activate(s,id,date());
      disclose(s,id,track,lessons[id].variant(track,t.n));
      return s.trials[slot(id,track)]={...t,assisted:true,hint:!!t.hint||level===1,answerSeen:!!t.answerSeen||level===2};
    });
  }
  /** 题库有限时允许复习，但已看过的输入再出现只能计练习。 */
  function fresh(id,track){
    if(!lessons[id]||!tracks.includes(track))return;
    return change(s=>{
      const today=date(),previous=trial(id,track,s),seen=exposed(s,id,track);
      const signature=n=>instance(lessons[id].variant(track,n));
      const before=signature(previous.n);
      let n=previous.n+1,alternative;
      for(let offset=1;offset<=64;offset++){
        const next=previous.n+offset,key=signature(next);
        if(key===before)continue;
        alternative??=next;
        if(!seen.has(key)){alternative=next;break}
      }
      n=alternative??n;
      activate(s,id,today);
      markReview(s,id,track,today);
      return s.trials[slot(id,track)]={
        ...trial(id,track,{}), n, failures:previous.failures, assisted:seen.has(signature(n))
      };
    });
  }
  const unit=u=>String(u??'').trim().replace(/µ/g,'μ');
  function mismatch(field,input){
    const value=String(input?.value??'').trim();
    if(!value)return '还没有填写这一项。';
    const hint=field.why||'回到给定条件重新核对这一项。';
    if(typeof field.answer!=='number'){
      return value===String(field.answer).trim()?'':hint;
    }
    if(unit(input?.unit)!==unit(field.unit))return '先核对单位，题目要求用 '+field.unit+' 表示。';
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)||!Number.isFinite(Number(value)))
      return '只填有限的数值，单位在右侧单独选择。';
    const x=Number(value),tol=field.tol??0;
    // 整数门限不能通过四舍五入放行。非零容差只补偿浮点表示在闭区间端点产生的误差。
    const epsilon=tol>0?Number.EPSILON*Math.max(Math.abs(x),Math.abs(field.answer)):0;
    return Math.abs(x-field.answer)<=tol+epsilon?'':hint;
  }
  // 此处层次代表试题观察的操作，不把网页判断升级成独立编程、实机或跨行业交付。
  const diagnosis=new Set(['1-6','2-3','3-4','4-3','6-6','7-3','7-4','7-6','8-3','8-5','8-6','9-6','12-2','12-4']);
  const design=new Set(['1-1','4-2','4-5','6-5','10-6','11-5','11-6']);
  function measured(id,track,q){
    if(track==='practice'&&diagnosis.has(id))return 5;
    if(track==='practice'&&design.has(id))return 6;
    return q.fields.some(f=>typeof f.answer==='number')?3:2;
  }
  /** 同一道题的所有关键项同时成立才通过。先锁定本次使用的版本和题号，再从模板独立算预期。
   * expectedN 为页面上正在编辑的题号。另一标签已切题时不把旧输入判给新实例。 */
  function grade(id,track,answers,expectedN){
    if(!lessons[id]||!tracks.includes(track))return;
    let capture;
    const graded=change(s=>{
      const today=date(),t=trial(id,track,s),key=slot(id,track);
      if(expectedN!=null&&t.n!==expectedN)
        return {...t,stale:true,passed:false,independent:false,message:'另一页已切换题目。请保留当前输入，刷新后核对题号。'};
      const q=lessons[id].variant(track,t.n),signature=instance(q);
      const input=q.fields.map((_,i)=>({value:String(answers?.[i]?.value??'').trim(),unit:unit(answers?.[i]?.unit)}));
      const errors=q.fields.map((field,i)=>mismatch(field,input[i])),wrong=errors.findIndex(Boolean);
      const passed=wrong===-1,assisted=t.assisted||t.submitted||exposed(s,id,track).has(signature);
      if(t.submitted&&JSON.stringify(t.answers)===JSON.stringify(input)){
        return {...t,independent:false,assisted:true,message:'同一份提交已核对，未重复计入证据。'+(passed?'':t.message)};
      }
      const independent=passed&&!assisted;
      const message=passed?(independent?'每个关键项均独立通过。仅核验本次模拟。':'这次在引导下完成。换一组输入可独立验证。'):
        '首个偏差在「'+q.fields[wrong].label+'」。'+errors[wrong];
      activate(s,id,today);
      markReview(s,id,track,today);
      disclose(s,id,track,q);
      const row={
        id:VERSION+'/'+today+'/'+(++s.sequence),lessonId:id,skillId:skill(id),track,
        version:VERSION,n:t.n,seed:t.n,signature,date:today,
        source:'浏览器模拟',level:measured(id,track,q),independent,assisted,passed,wrong,
        problem:wrong<0?'':q.fields[wrong].label,message,answers:input
      };
      // 只取本次提交前已经用过的帮助。首次误答后才显示最小提示，再错才展开完整解法。
      // 原题、选项、作答、自由文本和标签均不交给队列。签名只在本地计算短变式编号。
      const syncRef=window.RiverFacts?.newRef();
      if(syncRef){
        row.syncRef=syncRef;
        const numeric=q.fields.filter(f=>typeof f.answer==='number').length;
        const number=wrong>=0&&typeof q.fields[wrong].answer==='number';
        capture={syncRef,id,track,signature,step:s.sessions[id]?.step??5,
          question:numeric===0?'choice':numeric===q.fields.length?'numeric':'mixed',
          hint:!!t.hint,answerSeen:!!t.answerSeen,
          result:independent?'independent':passed?'guided':'wrong',
          error:passed?'none':number&&unit(q.fields[wrong].unit)!==input[wrong].unit?'unit':
            id==='4-2'&&wrong===1?(track==='theory'?'time-origin':'budget'):number?'value':'condition'};
      }
      s.evidence.push(row);
      const result=s.trials[key]={...t,answers:input,submitted:true,passed,wrong,message,assisted,independent,
        hint:!!t.hint||(!passed&&t.failures===0),answerSeen:!!t.answerSeen||(!passed&&t.failures>0),
        evidenceId:row.id,failures:passed?0:t.failures+1};
      const policy=plan(s,VERSION,today);
      if(independent&&policy.complete(id)&&!policy.retesting(id))release(s,id);
      return result;
    });
    if(capture&&!inMemory)window.RiverFacts?.grade(capture);
    return graded;
  }

  /** 同一课两条轨道各记各的。一次复测错误只改变下一个动作，不改变过去的最高证据。 */
  function plan(s,version,today){
    const done=new Set(array(s.done)),deferred=id=>s.deferred?.[id]===today;
    const records=new Map();
    for(const e of array(s.evidence)){
      if(e?.version!==version||!tracks.includes(e.track))continue;
      const key=slot(e.skillId,e.track);
      if(!records.has(key))records.set(key,[]);
      records.get(key).push(e);
    }
    const log=(id,t)=>records.get(slot(skill(id),t))||[];
    const good=(id,t)=>levelState(log(id,t))>=2;
    const complete=id=>tracks.every(t=>good(id,t));
    const checked=id=>done.has(id)||!!s.skips?.[id];
    // 上次失误之后，原题照着提示答对不代表换条件复验已经通过。
    // 旧课即使已勾选，主动进入的复验也能断点续做，失误先修正，不撤回历史最佳。
    function failure(id,t){
      const attempts=log(id,t);
      for(let i=attempts.length-1;i>=0;i--){
        if(attempts[i].independent&&attempts[i].passed)return null;
        if(attempts[i].passed===false)return attempts[i];
      }
      return null;
    }
    const mistake=(id,t)=>!!failure(id,t);
    function retesting(id){
      return tracks.find(t=>{
        const current=s.trials?.[slot(id,t)];
        return good(id,t)&&(mistake(id,t)||(current?.version===version&&!current.submitted));
      });
    }
    const pending=id=>valid(id)&&!deferred(id)&&!checked(id)&&(!complete(id)||tracks.some(t=>mistake(id,t)));
    const steps=['回忆与诊断','预测','单步观察','理解原理','实现与反例','迁移'];
    function proposal(id,track,action,reason,extra={}){
      const session=s.sessions?.[id]||{},resumeAt=session.step||0;
      const full=id.endsWith('-6')?rules.minutes.weekend:rules.minutes.weekday;
      let minutes=rules.minutes[action]??full;
      if(session.short&&minutes>rules.minutes.short)minutes=rules.minutes.short;
      const depth=session.depth||(action==='challenge'?'challenge':action==='repair'||id.startsWith('9-')?'slow':'normal');
      return {lessonId:id,skillId:skill(id),track,action,reason,minutes,depth,resumeAt,
        nextCheck:lessons[id]?.goal||'使用未见的输入独立核对结果和依据。',...extra};
    }
    function forLesson(id){
      const session=s.sessions?.[id]||{},gap=tracks.find(t=>!good(id,t));
      const missed=tracks.find(t=>mistake(id,t));
      if(missed){
        const issue=failure(id,missed);
        const retained=tracks.find(t=>t!==missed&&good(id,t));
        return proposal(id,missed,'repair',(retained?'已保留'+trackName[retained]+'的独立结果。':'')+
          '上次卡在「'+(issue.problem||trackName[missed])+'」。先看首个偏差，再换条件只补这一项。');
      }
      const continuing=retesting(id);
      if(continuing)return proposal(id,continuing,'resume','换条件复验还没提交。保留原有成绩，从当前输入继续。',{minutes:rules.minutes.review});
      if(!gap)return proposal(id,'practice','challenge','两条轨道都已有独立证据。直接换约束测边界，或跳过已会部分。');
      const known=tracks.find(t=>good(id,t));
      if(known)return proposal(id,gap,'resume',trackName[known]+'已独立通过。只补'+trackName[gap]+'，用新条件核对。',{minutes:session.short?15:10});
      const guided=tracks.find(t=>levelState(log(id,t))===1);
      if(guided)return proposal(id,guided,'resume','上次借助提示完成了'+trackName[guided]+'。换一题不看提示再试。');
      if(session.started||s.active===id)
        return proposal(id,tracks.includes(session.track)?session.track:gap,'resume',
          '上次停在「'+steps[session.step||0]+'」。'+(session.short?'先完成一项小验证，剩余步骤以后继续。':'沿用已保存的输入继续验证。'));
      const old=checked(id)||array(s.study).some(r=>r?.url?.endsWith?.('#course-'+id));
      const opening=id.startsWith('9-')?'先沿速度曲线逐拍读数，再换时间尺度。':'先测原理和应用，已会的部分可以跳过。';
      return proposal(id,gap,'diagnose',(old?'原记录仍在，尚无这道题的独立验证。':'')+opening);
    }
    /** 不按日历补债。今天首次打开时只推演“若今天学习”会是第几天，不落盘。
     * 两个候选同时到期也只给一道，错过的窗口不滚存到明天。 */
    function review(){
      if(s.reviews?.[today])return null;
      const days=new Set([...array(s.days).filter(d=>d<=today),today]);
      for(const id of ids){
        if(deferred(id)||s.skips?.[id])continue;
        for(const track of tracks){
          const hits=log(id,track).filter(e=>e.passed&&e.independent),first=hits[0];
          if(!first||first.lessonId!==id||mistake(id,track))continue;
          const distance=d=>[...days].filter(day=>day>d).length;
          const n=distance(first.date);
          if(!rules.reviewDays.includes(n)||hits.some(e=>e.date===today))continue;
          return proposal(id,track,'review','这是首次独立通过后的第 '+n+' 个学习日。换条件复验'+trackName[track]+'，只做一项。');
        }
      }
      return null;
    }
    return {forLesson,pending,complete,deferred,mistake,proposal,review,checked,retesting};
  }
  /** 给定快照、题库版本、指定目标和日期，返回一条可解释的路线。只依赖传入数据及静态课程。
   * snapshot.done 是旧的手动完成编号，snapshot.study 是旧自评和阻塞疑问，二者均不产生新证据。 */
  function decide(snapshot,version=VERSION,goal=null,today){
    const s=obj(snapshot)?snapshot:{};
    today=today||s.date||array(s.days).at(-1)||'2000-01-01';
    const p=plan(s,version,today),target=typeof goal==='string'?goal:goal?.lessonId;
    const chosen=valid(target)?target:s.focus?.date===today?s.focus.lessonId:null;
    if(valid(chosen)){
      const item=p.forLesson(chosen);
      if(item.action==='diagnose')item.action='focus';
      return {...item,reason:'已设为今日方向。'+item.reason,focused:true};
    }
    for(const state of ['ask','review']){
      for(const r of array(s.study)){
        const id=/^\/signal-learning-lab\/start\/#course-(\d+-\d)$/.exec(r?.url)?.[1];
        if(r?.state!==state||!valid(id)||p.deferred(id))continue;
        return p.proposal(id,p.forLesson(id).track,state==='ask'?'question':'focus',
          state==='ask'?'这节课还有未解决的疑问。先还原当时的条件，核对后再回主线。':'你标记了再练一次。换一组条件复查边界。',{blocking:true,studyUrl:r.url});
      }
    }
    const active=[s.active,...array(s.stack).slice().reverse()].find(id=>p.pending(id)||
      (valid(id)&&!p.deferred(id)&&p.retesting(id)));
    const due=p.review();
    if(active){
      const task=p.forLesson(active);
      if(due&&active!==due.lessonId&&task.action!=='repair')task.review=due;
      return task;
    }
    if(due)return due;
    const next=ids.find(id=>p.pending(id));
    if(!next){
      const held=ids.find(id=>p.deferred(id)&&!p.complete(id)&&!p.checked(id));
      if(held)return {...p.forLesson(held),reason:'其余课程已完成安排，这一课已暂缓。准备好后再继续。'};
      return p.proposal(ids.at(-1),null,'transfer','主线已安排完。用另一种输入复跑综合案例，核对保留的失败样本。',{minutes:15});
    }
    const prerequisite=rules.prerequisites[next];
    if(prerequisite){
      const [id,track]=prerequisite;
      if(!p.deferred(id)&&p.mistake(id,track))
        return {...p.forLesson(id),track,reason:'下一课要用到「'+name(id)+'」。先复测上次出错的'+trackName[track]+'，再继续第 '+next+' 课。',returnTo:next};
    }
    const task=p.forLesson(next);
    const prior=ids[ids.indexOf(next)-1];
    if(prior&&p.complete(prior))task.reason='「'+name(prior)+'」两项已独立通过。'+task.reason;
    else if(task.action==='diagnose'&&!prior)task.reason='先确定测量的时间起点，后面判断排队延迟要用它。'+task.reason;
    return task;
  }
  function context(){
    const s=read();
    try{s.done=window.RiverPath?.done()??JSON.parse(window.localStorage.getItem('river.course.days.v2')||'[]')}catch{s.done=[]}
    try{s.study=window.RiverStudy?.load()||[]}catch{s.study=[]}
    return s;
  }
  const recommend=()=>decide(context(),VERSION,null,date());
  const suggest=id=>valid(id)?plan(context(),VERSION,date()).forLesson(id):null;
  window.RiverAdaptive={
    version:VERSION,levels,rules,read,save,preview,focus,defer,skip,unskip,clear,revoke,
    status,trial,assist,grade,fresh,recommend,suggest,decide,evidenceSource,memory:()=>inMemory
  };
})();
