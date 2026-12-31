/* 自适应日课。只写本地一个新键。周课表、勾选和实践自述仍由原模块维护。
 * 题目模板改变输入或判据时升级 VERSION，旧证据保留在档案中，不自动等同于新题通过。
 * decide 是纯决策入口，recommend 负责读取时钟、旧记录及本地快照。 */
(()=>{
  'use strict';
  const KEY='river.course.adaptive.v1', VERSION='1.0';
  // 手机先装轻量目录，周模型可能原位补全，也可能替换整个对象。每次取题都查当前版本。
  const lessons=new Proxy({},{get:(_,id)=>window.RiverLessons?.[id]}), tracks=['theory','practice'];
  const ids=(window.RiverCourse||[]).flatMap((w,i)=>w.days.map((_,j)=>(i+1)+'-'+(j+1)));
  if(!ids.length)ids.push(...Object.keys(window.RiverLessons||{}));
  if(!ids.length)ids.push(...(window.RiverPocket||[]).filter(a=>a.skill).map(a=>a.id.slice(7)));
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
  // 原自评采用北京时间。离线补发及系统时区切换都沿用动作发生时的学习日。
  const date=(at=new Date())=>new Date(+at+28800000).toISOString().slice(0,10);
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
      // 旧档没有区分日课操作日和作答日，保守保留。新档按有效证据重建纯作答日。
      activity:[...new Set(array(a.activity??a.days).filter(validDate))].sort(),
      active:valid(a.active)&&sessions[a.active]?a.active:null,
      stack:array(a.stack).filter(id=>valid(id)&&sessions[id]),
      focus:valid(a.focus?.lessonId)&&validDate(a.focus.date)?a.focus:null,
      deferred:obj(a.deferred)?a.deferred:{},
      reviews:obj(a.reviews)?a.reviews:{},
      sequence:Number.isSafeInteger(a.sequence)&&a.sequence>=0?a.sequence:0
    };
  }
  let inMemory=false, cache=normalize(null);
  function readLocal(){
    if(!inMemory){
      let raw;
      try{raw=window.localStorage.getItem(KEY)}
      catch{inMemory=true;return clone(cache)}
      try{cache=normalize(JSON.parse(raw))}
      catch{cache=normalize(null)}
    }
    return clone(cache);
  }
  const sync=()=>window.RiverResume;
  const source=()=>window.RiverResumeFacts;
  const linked=e=>e.factId||(e.syncRef&&window.RiverSync?.link?.('grade:'+e.syncRef))||null;
  const variant=text=>text&&window.RiverFacts?.variant?.(text);
  const faults={unit:'单位',value:'计算结果',condition:'适用条件','time-origin':'计时起点',
    budget:'可用窗口与时限',boundary:'边界条件',evidence:'验证依据'};
  /** 将完整事件表投影成判题器的只读视图。在此合并，不把另一端的观察结果写成一次本机作答。
   * 同一编号优先保留本地答案及标签。更正或撤回时既剔除失效结果，又保留原题曝光。
   * 本地旧题若从未关联队列，仍按旧版保留，不能从相似题型推断为同一条提交。
   */
  function project(s){
    const F=source(),R=sync();
    const all=F?.all?.()||[],live=F?.active?.()||[];
    if(all.length){
      const originals=new Map(),active=new Set(live.map(e=>e.id)),known=new Set(),seen=new Set();
      const rows=[],days=new Set(s.activity);
      for(const row of s.evidence){
        const id=linked(row);
        if(id)originals.set(id,row);
      }
      for(const fact of all){
        if(fact.kind!=='grade')continue;
        const id=fact.lessonId.slice(7),track=fact.axis==='math'?'theory':'practice';
        if(!valid(id))continue;
        const key=slot(skill(id),track)+'/'+fact.variantId;
        const independent=fact.result==='independent'&&!seen.has(key);
        seen.add(key);known.add(fact.id);
        if(!active.has(fact.id))continue;
        const local=originals.get(fact.id),passed=fact.result!=='wrong';
        const problem=passed?'':local?.problem||faults[fact.error]||trackName[track];
        const message=passed?(independent?'每个关键项均独立通过。仅核验本次模拟。':'在引导下完成。换一题再独立验证。'):
          '首个偏差在「'+problem+'」。请换条件核对这一项。';
        rows.push({...local,id:local?.id||'fact/'+fact.id,factId:fact.id,lessonId:id,skillId:skill(id),track,
          version:VERSION,n:local?.n??null,variantId:fact.variantId,date:fact.practiceDate,at:fact.at,
          source:local?.source||'跨端记录 · 浏览器模拟',passed,independent,assisted:fact.hint||fact.answerSeen||(passed&&!independent),
          wrong:passed?-1:local?.wrong??null,problem,message:local?.independent===independent&&local.passed===passed?local.message:message});
        days.add(fact.practiceDate);
      }
      for(const row of s.evidence){
        if(!known.has(linked(row)))rows.push(row);
      }
      // 同一毫秒的多次操作使用服务端同样的稳定编号顺序；旧记录未提供时刻时保持原序。
      s.evidence=rows.sort((a,b)=>a.date.localeCompare(b.date)||(a.at||'').localeCompare(b.at||'')||
        (a.factId&&b.factId?a.factId.localeCompare(b.factId):0));
      for(const [key,t] of Object.entries(s.trials)){
        if(t?.evidenceId&&!s.evidence.some(e=>e.id===t.evidenceId))delete s.trials[key];
      }
      for(const e of rows)days.add(e.date);
      s.days=[...days].sort();
    }
    const proofs=F?.days?.()||[];
    if(proofs.length)s.days=[...new Set([...s.days,...proofs.filter(validDate)])].sort();
    const cursor=F?.cursor?.();
    if(cursor){
      const id=cursor.lessonId.slice(7);
      if(valid(id)&&!R?.get('day/'+cursor.lessonId)&&(!s.sessions[id]?.at||s.sessions[id].at<cursor.at)){
        if(cursor.outcome==='pause')s.deferred[id]=cursor.practiceDate;
        else if(cursor.outcome==='resume'){
          s.sessions[id]={...s.sessions[id],step:cursor.step,started:true,lastDay:cursor.practiceDate,at:cursor.at};
          if(!s.active||s.sessions[s.active]?.at<=cursor.at)s.active=id;
        }
      }
    }
    for(const [key,value] of R?.entries?.('day/course-')||[]){
      const id=key.slice('day/course-'.length);
      if(valid(id)&&value)s.sessions[id]={...s.sessions[id],...value,started:true};
    }
    for(const [key,map] of [['defer/',s.deferred],['skip/',s.skips]]){
      for(const id of Object.keys(map)){
        const k=key+'course-'+id;
        if(R?.meta?.(k)?.at&&!R.get(k))delete map[id];
      }
      for(const [k,v] of R?.entries?.(key+'course-')||[]){
        const id=k.slice(key.length+7);
        if(valid(id)&&v)map[id]=key==='defer/'?v:{...map[id],version:VERSION};
      }
    }
    return s;
  }
  const read=()=>project(readLocal());
  function notify(){
    if(typeof document!=='undefined')document.dispatchEvent(new Event('river-adaptive-change'));
  }
  // 每次提交前都重读，避免用旧标签页的整份快照覆盖其他课。写入失败时仍可在当前页面学习。
  function change(apply){
    const snapshot=readLocal(),result=apply(snapshot);
    cache=normalize(snapshot);
    if(!inMemory)try{window.localStorage.setItem(KEY,JSON.stringify(cache))}catch{inMemory=true}
    notify();return result==null?result:clone(result);
  }
  function clear(){
    const previous=window.RiverFacts?readLocal():null;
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
  /** 将本机业务记录同首次持久化的事件编号绑定。即使以后 links 被更正或撤回，
   * 旧的独立通过也不能再以未同步的本机记录出现。只有创建时带同一本机授权和
   * 原始时间的正式作答才能补发；升级前没有此标记的数据只读取已有链接。 */
  function bindFacts(recover=false){
    const Q=window.RiverSync,F=window.RiverFacts;
    if(!Q?.link||!F||inMemory)return;
    const s=readLocal(),owner=F.device?.();
    let changed=false;
    for(const e of s.evidence){
      if(!e.syncRef||e.factId||e.owner&&e.owner!==owner)continue;
      const id=Q.link('grade:'+e.syncRef);
      if(id){e.factId=id;changed=true}
      else if(recover&&owner&&e.owner===owner&&e.report?.at&&e.signature){
        F.grade({...e.report,syncRef:e.syncRef,signature:e.signature});
      }
    }
    if(changed&&!inMemory){
      try{window.localStorage.setItem(KEY,JSON.stringify(s));cache=s}catch{/* 队列的关联仍然可读。 */}
    }
  }
  if(typeof document!=='undefined')document.addEventListener?.('river-sync-change',()=>bindFacts());
  window.RiverSync?.ready?.then?.(()=>bindFacts(true));

  /** 只在主动学习时调用。暂停课压入返回栈，跨日不清空；预览、改讲解深浅不进栈。 */
  function activate(s,id,today,gradeOnly=false){
    if(!s.days.includes(today))s.days.push(today);
    if(!gradeOnly&&!s.activity.includes(today))s.activity.push(today);
    if(s.active!==id){
      s.stack=s.stack.filter(x=>x!==id);
      if(s.active)s.stack.push(s.active);
      s.active=id;
    }
    delete s.deferred[id];
    s.sessions[id]={...s.sessions[id],started:true,lastDay:today,at:new Date().toISOString()};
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
    if(window.RiverReading)window.RiverReading.choose('course-'+id);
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
    hold(id,'defer/',date());
    if(!inMemory&&cache.sessions[id]?.started)window.RiverFacts?.cursor(id,'pause');
  }
  function skip(id){
    if(valid(id))change(s=>{
      s.skips[id]={date:date(),range:'第 '+id+' 课已会部分',version:VERSION};
      release(s,id);
    });
    if(valid(id))hold(id,'skip/',true);
  }
  // 暂缓和跳过属于用户选课。撤掉同一课的置顶，原疑问、已读和复练均保留。
  function hold(id,key,value){
    const R=sync(),article='course-'+id;
    if(R?.get(key+article)!==value)R?.set(key+article,value);
    if(R?.get('chosen')?.id===article)R.set('chosen',null);
  }
  function unskip(id){
    if(!valid(id))return;
    change(s=>{delete s.skips[id];delete s.deferred[id]});
    const R=sync();
    for(const key of ['skip/course-'+id,'defer/course-'+id])if(R?.get(key))R.set(key,null);
  }
  // 撤回只移除这一条证据；已经揭示过的题仍属于练习，原周次勾选和实测记录绝不随之清除。
  // 原单向设备可能只剩关联编号。已确认且未拉回的旧题缺少时刻和变式等字段，
  // 此时不能重新编造一份提交，也不能只改本机并告诉用户已经成功。
  function pendingOriginal(e){
    const row=window.RiverSync?.pendingGrade?.('grade:'+e.syncRef);
    return row?.id===linked(e)&&row?.lessonId==='course-'+e.lessonId&&row?.result==='independent'&&
      row.axis===(e.track==='theory'?'math':'engineering')?row:null;
  }
  function correctionIssue(evidenceId){
    const e=read().evidence.find(r=>r.id===evidenceId);
    if(!e?.syncRef||source()?.active?.().some(f=>f.id===linked(e)))return '';
    const owner=window.RiverFacts?.device?.();
    if(!owner||e.owner&&owner!==e.owner)return '当前设备没有这条成绩的同步权限，请先核对设备和授权。';
    if(!e.report&&!pendingOriginal(e))return '旧档缺少原提交时刻。请先接收原始记录再更正，或单独撤回这条成绩。';
    return '';
  }
  /** 只改当前指定证据。已拉取的记录必须等到本机队列确认接收更正，再从完整事件历史重算。
   * 单向设备依旧使用自己创建的同步关联键；无授权的旧证据只能在本机修改，不能借更正补传。
   * 返回 true 或 Promise<boolean> 表示是否接受本次操作；错误由档案保留重试入口。
   */
  function revise(evidenceId,remove){
    const e=read().evidence.find(r=>r.id===evidenceId);
    if(!e||(!remove&&!e.independent))return false;
    const fact=source()?.active?.().find(x=>x.id===linked(e)&&x.kind==='grade');
    if(fact&&window.RiverSync){
      const updated=remove?window.RiverSync.revoke(fact):window.RiverSync.correct(fact,{result:'guided'});
      return Promise.resolve(updated).then(accepted=>{
        if(accepted)notify();
        return !!accepted;
      });
    }
    if(!remove&&correctionIssue(evidenceId))return false;
    if(!remove&&e.syncRef&&!e.report){
      const pending=pendingOriginal(e);
      if(!pending)return false;
      return Promise.resolve(window.RiverFacts.guidePending(e.syncRef,pending.id)).then(ok=>{
        if(!ok)return false;
        return editLocal(e,false,true);
      });
    }
    return editLocal(e,remove,false);
  }
  function editLocal(e,remove,queued){
    const evidenceId=e.id;
    const changed=change(s=>{
      const row=s.evidence.find(r=>r.id===evidenceId);
      if(!row||row.syncRef!==e.syncRef||row.independent!==e.independent)return false;
      if(remove){
        s.evidence=s.evidence.filter(r=>r.id!==evidenceId);
        s.days=[...new Set([...s.activity,...s.evidence.map(r=>r.date)])].sort();
      }
      else {
        Object.assign(row,{independent:false,assisted:true,message:'本人更正为引导下完成。换一组条件再独立核验。'});
        if(queued)row.factId=window.RiverSync?.link?.('grade:'+e.syncRef)||null;
        else if(row.report)delete row.factId;
        if(row.report){
          row.report.result='guided';
          row.report.journal=window.RiverFacts?.newRef?.();
          e.report=row.report;
        }
      }
      for(const [key,t] of Object.entries(s.trials)){
        if(t?.evidenceId!==evidenceId)continue;
        if(remove)delete s.trials[key];
        else Object.assign(t,{independent:false,assisted:true,message:row.message});
      }
      return true;
    });
    if(changed&&!queued&&!inMemory&&e.syncRef&&(!e.owner||window.RiverFacts?.device?.()===e.owner)){
      if(remove)window.RiverFacts?.revoke(e.lessonId,e.syncRef);
      else if(e.report)window.RiverFacts?.grade({...e.report,signature:e.signature,syncRef:e.syncRef,result:'guided'});
    }
    return changed;
  }
  const revoke=id=>revise(id,true),correct=id=>revise(id,false);
  function evidenceSource(record){
    const stage=record?.proof?.stage||record?.stage;
    if(stage==='field')return '板上实测 · 本人填报';
    if(stage==='solo')return ((record.proof?.source||record.source)==='电脑独立复跑'?'电脑独立复跑':'独立完成')+' · 本人填报';
    return record?.source||'浏览器模拟';
  }

  /** 按公开题号重建显示位置到原选项编号的映射。选择、反馈和草稿都用原编号，
   * 不能用显示字母查答案。key 由课号、轨道、变式、字段和模型版组成，两端完全相同。
   * 过程题可用 ordered 明确锁定顺序。旧题中另保留时间轴、数值序列和位置引用。 */
  function optionIds(values,key,ordered=false){
    const ids=values.map((_,i)=>i);
    if(ordered||ids.length<2)return ids;
    const labels=values.map(v=>String(v).trim());
    if(labels.some(s=>/以上|以下各项|上述|前两项|前两者|上一个选项|下一个选项|第[一二三四五六七八九十\d]+[步项]|^[A-Z甲乙丙丁](?:\s*类)?$/.test(s)))return ids;
    // 允许有一个“均不合格”之类的兜底选项，时间轴同刻的指令和读数也不能交换。
    const numeric=labels.map(s=>/^(?:第\s*|版本\s*)?([+−-]?\d+(?:\.\d+)?)(?:\s*[a-zA-Zμ°℃%/\u4e00-\u9fff]+)?(?:\s+(?:指令|速度))?$/.exec(s))
      .filter(Boolean).map(m=>Number(m[1].replace('−','-')));
    if(numeric.length>=Math.max(2,ids.length-1)&&
      (numeric.every((x,i)=>!i||x>=numeric[i-1])||numeric.every((x,i)=>!i||x<=numeric[i-1])))return ids;
    if(labels.some(s=>/^(?:首[帧拍步]|第[一二三四五六七八九十]+[帧拍步])/.test(s)))return ids;
    // 用全部种子位决定交换位置，避免直接取低位时相邻题号出现固定循环。
    let seed=2166136261;
    for(const c of String(key))seed=Math.imul(seed^c.charCodeAt(0),16777619);
    for(let i=ids.length-1;i>0;i--){
      seed=(seed+0x9e3779b9)>>>0;
      let bits=Math.imul(seed^(seed>>>16),0x21f0aaad);
      bits=Math.imul(bits^(bits>>>15),0x735a2d97);
      const j=Math.floor(((bits^(bits>>>15))>>>0)/4294967296*(i+1));
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
    return ids;
  }
  /** 条件签名只取题干和字段，不计选项次序、随机种子和题号。重排选项不产生新证据。 */
  function instance(q){
    // 仅措辞修订时沿用原始问题身份。改变工况、阈值、求解目标时必须使用新的条件签名。
    return JSON.stringify([(q.signaturePrompt||q.prompt).trim().replace(/\s+/g,' '),q.fields.map(f=>[f.label,f.unit||'']).sort()]);
  }
  const identity=e=>e.variantId||variant(e.signature)||e.signature||e.lessonId+'/'+e.n;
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
  // 两种页面可以停在不同题目。仅将输入现场分开，技能、条件签名、帮助手记和证据共用。
  // 临时查阅与主线使用同一套短测题，但独立保留作答位置和提示。切回主线不会被查阅题号覆盖。
  const examScope=scope=>scope==='browse'?'quiz':scope==='browse-day'?'day':scope;
  const temporary=scope=>scope==='browse'||scope==='browse-day';
  const trialSlot=(id,track,scope)=>slot(id,track)+(scope==='quiz'||temporary(scope)?'/'+scope:'');
  function trial(id,track,s=read(),scope='day'){
    const t=s.trials?.[trialSlot(id,track,scope)];
    if(t?.version===VERSION&&Number.isSafeInteger(t.n)&&t.n>=0&&t.n<1000000&&Array.isArray(t.answers))return clone(t);
    const assisted=!!(lessons[id]?.variant&&exposed(s,id,track).has(instance(lessons[id].variant(track,0,examScope(scope)))));
    return {n:0,version:VERSION,assisted,submitted:false,passed:false,wrong:-1,independent:false,
      answers:[],failures:0,message:''};
  }
  function exposed(s,id,track){
    const stored=new Set(array(s.exposed?.[slot(id,track)]));
    const prefix='seen/course-'+id+'/'+track+'/';
    // 帮助历史独立于当前断点。另一端换题后，曾显示的答案仍不能当作新条件。
    const shared=new Set();
    if(lessons[id]?.variant)for(const [key,level] of sync()?.entries?.(prefix)||[]){
      const [number,kind]=key.slice(prefix.length).split('/'),n=Number(number);
      if((level===1||level===2)&&Number.isInteger(n)&&n>=0&&n<1000000)
        shared.add(instance(lessons[id].variant(track,n,kind==='day'?'day':'quiz')));
    }
    const axis=track==='theory'?'math':'engineering';
    const remote=new Set((source()?.all?.()||[]).filter(e=>e.kind==='grade'&&e.axis===axis&&
      skill(e.lessonId.slice(7))===skill(id)).map(e=>e.variantId));
    // 已撤回项仍算曝光。只将本地已看过的题干留在书签，不从远程变式号还原或上传答案。
    return {has:text=>stored.has(text)||shared.has(text)||!!remote.size&&remote.has(variant(text)),stored};
  }
  // 高位题号在旧日课中一直有效。只有三个含专用短测的模型可能在同一编号生成不同题目。
  // 原短测曝光键保持稳定，重号日课另加 /day。相同题干仍会按条件签名共享曝光和去重。
  const separate=(id,n)=>n>=900000&&['1-1','1-2','4-2'].includes(id);
  const seenKey=(id,track,n,scope)=>'seen/course-'+id+'/'+track+'/'+n+(examScope(scope)==='day'&&separate(id,n)?'/day':'');
  const seenLevel=(id,track,n,scope)=>sync()?.get?.(seenKey(id,track,n,scope))||0;
  function saveSeen(id,track,n,level,scope){
    if(seenLevel(id,track,n,scope)<level)sync()?.set?.(seenKey(id,track,n,scope),level);
  }
  // 该只读函数供题干预览和“换一组条件”筛选使用，不把远端记录重新写入本地事实。
  const quizHistory=(id,track)=>exposed(read(),id,track).has;
  function disclose(s,id,track,q){
    const key=slot(id,track),seen=exposed(s,id,track);
    seen.stored.add(instance(q));s.exposed[key]=[...seen.stored];
  }
  /**
   * 重建短测或日课的作答现场。仅在用户实际编辑、取提示、切题或提交前调用。
   * n 为正式变式编号。hint=1 表示提示，2 表示完整解析，submitted 只表示另一端已经提交过。
   * 不能把远端提交标志当成本地通过，也不能经由恢复增加学习日、发布成绩或抹去已曝光的记录。
   * 返回该题本地快照；不支持的轨道、题号或尚未载入的模型返回 undefined。
   */
  function prepareQuiz(id,track,n,{hint=0,submitted=false}={},scope='quiz'){
    if(!lessons[id]?.variant||!tracks.includes(track)||!Number.isInteger(n)||n<0||n>=1000000)return;
    return change(s=>{
      const key=trialSlot(id,track,scope),q=lessons[id].variant(track,n,examScope(scope));
      const current=trial(id,track,s,scope);
      const t=current.n===n?current:{...trial(id,track,{},scope),n,assisted:false};
      if(hint===1||hint===2||submitted===true)disclose(s,id,track,q);
      const assisted=t.assisted||exposed(s,id,track).has(instance(q));
      return s.trials[key]={...t,assisted,hint:!!t.hint||hint===1,answerSeen:!!t.answerSeen||hint===2};
    });
  }
  // 正文或实验实际显示了完全相同条件的关键提示才登记，既不切换当前题，也不计分。
  function exposeQuiz(id,track,n,level=2){
    if(!valid(id)||!tracks.includes(track)||!Number.isInteger(n)||n<0||n>=1000000||![1,2].includes(level))return;
    if(lessons[id]?.variant){
      const q=lessons[id].variant(track,n,'quiz');
      if(!exposed(read(),id,track).has(instance(q)))change(s=>disclose(s,id,track,q));
    }
    saveSeen(id,track,n,level,'quiz');
  }
  /** 复验按“实际学习日”计算。进入复验时占用本日名额，而非每次渲染首页都新增一次。 */
  function markReview(s,id,track,today){
    if(!s.reviews[today]&&levelState(evidenceFor(s,id,track,VERSION))>=2)
      s.reviews[today]={lessonId:id,track};
  }
  function assist(id,track,level=1,scope='day'){
    if(!lessons[id]?.variant||!tracks.includes(track))return;
    const state=change(s=>{
      const t=trial(id,track,s,scope);
      if(scope==='day')activate(s,id,date());
      disclose(s,id,track,lessons[id].variant(track,t.n,examScope(scope)));
      return s.trials[trialSlot(id,track,scope)]={...t,assisted:true,hint:!!t.hint||level===1,answerSeen:!!t.answerSeen||level===2};
    });
    if(!temporary(scope))saveSeen(id,track,state.n,level,scope);
    return state;
  }
  /** 题库有限时允许复习，但已看过的输入再出现只能计练习。 */
  function fresh(id,track,scope='day'){
    if(!lessons[id]?.variant||!tracks.includes(track))return;
    return change(s=>{
      const today=date(),previous=trial(id,track,s,scope),seen=exposed(s,id,track);
      const signature=n=>instance(lessons[id].variant(track,n,examScope(scope)));
      const before=signature(previous.n);
      let n=previous.n,alternative;
      for(let offset=1;offset<=64;offset++){
        const next=previous.n+offset;
        if(next>=1000000)break;
        const key=signature(next);
        if(key===before)continue;
        alternative??=next;
        if(!seen.has(key)){alternative=next;break}
      }
      n=alternative??n;
      if(scope==='day'){
        activate(s,id,today);
        markReview(s,id,track,today);
      }
      return s.trials[trialSlot(id,track,scope)]={
        ...trial(id,track,{},scope), n, failures:scope==='day'?previous.failures:0, assisted:seen.has(signature(n))
      };
    });
  }
  const unit=u=>String(u??'').trim().replace(/µ/g,'μ');
  function mismatch(field,input){
    const value=String(input?.value??'').trim();
    if(!value)return '还没有填写这一项。';
    const hint=field.hintFor?.(value)||field.why||'回到给定条件重新核对这一项。';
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
  function grade(id,track,answers,expectedN,scope='day'){
    if(!lessons[id]?.variant||!tracks.includes(track))return;
    const reading=window.RiverReading,article='course-'+id;
    const addressing=reading?.reviews?.().includes(article)&&suggest(id)?.track===track;
    let capture;
    const graded=change(s=>{
      const instant=new Date(),today=date(instant),t=trial(id,track,s,scope),key=trialSlot(id,track,scope);
      if(expectedN!=null&&t.n!==expectedN)
        return {...t,stale:true,passed:false,independent:false,message:'另一页已切换题目。请保留当前输入，刷新后核对题号。'};
      const q=lessons[id].variant(track,t.n,examScope(scope)),signature=instance(q);
      const input=q.fields.map((_,i)=>({value:String(answers?.[i]?.value??'').trim(),unit:unit(answers?.[i]?.unit)}));
      const errors=q.fields.map((field,i)=>mismatch(field,input[i])),wrong=errors.findIndex(Boolean);
      const help=seenLevel(id,track,t.n,scope);
      const passed=wrong===-1,assisted=t.assisted||t.submitted||help>0||exposed(s,id,track).has(signature);
      if(t.submitted&&JSON.stringify(t.answers)===JSON.stringify(input)){
        return {...t,independent:false,assisted:true,message:'同一份提交已核对，未重复计入证据。'+(passed?'':t.message)};
      }
      // 跨长课和短测回看同一个已通过的变式时，允许再算一次，但不能再写一条相同成绩。
      // 用户在不同设备断网期间各自完成的真实尝试，仍按各自原事实编号保留。
      if((scope!=='day'||['quiz','browse','browse-day'].some(mode=>s.trials?.[trialSlot(id,track,mode)]))&&passed&&
        evidenceFor(s,id,track,VERSION).some(e=>e.passed&&e.signature===signature)){
        return {...t,submitted:true,passed,wrong,answers:input,assisted:true,independent:false,
          repeated:true,message:'这组条件已经通过。原题回顾不重复计分。'};
      }
      const independent=passed&&!assisted;
      const message=passed?(independent?'每个关键项均独立通过。仅核验本次模拟。':'这次在引导下完成。换一组输入可独立验证。'):
        '首个偏差在「'+q.fields[wrong].label+'」。'+errors[wrong];
      // 短测也是一次主动练习，但不能因此凭空多出一个六步日课会话或替换其断点。
      if(scope!=='day'){if(!s.days.includes(today))s.days.push(today)}
      else activate(s,id,today,true);
      markReview(s,id,track,today);
      disclose(s,id,track,q);
      const row={
        id:VERSION+'/'+today+'/'+(++s.sequence),lessonId:id,skillId:skill(id),track,
        version:VERSION,n:t.n,seed:t.n,signature,date:today,at:instant.toISOString(),scope:examScope(scope),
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
        row.report={id,track,at:row.at,journal:window.RiverFacts.newRef(),step:s.sessions[id]?.step??5,
          question:numeric===0?'choice':numeric===q.fields.length?'numeric':'mixed',
          hint:!!t.hint||help===1,answerSeen:!!t.answerSeen||help===2,
          result:independent?'independent':passed?'guided':'wrong',
          error:passed?'none':number&&unit(q.fields[wrong].unit)!==input[wrong].unit?'unit':
            id==='4-2'&&(wrong===1||examScope(scope)==='quiz'&&t.n>=900000)?(track==='theory'?'time-origin':'budget'):number?'value':'condition'};
      }
      if(syncRef){
        row.owner=window.RiverFacts?.device?.();
        capture={...row.report,syncRef,signature};
      }
      s.evidence.push(row);
      const result=s.trials[key]={...t,answers:input,submitted:true,passed,wrong,message,assisted,independent,
        hint:!!t.hint||(!passed&&t.failures===0),answerSeen:!!t.answerSeen||(!passed&&t.failures>0),
        evidenceId:row.id,failures:passed?0:t.failures+1};
      const policy=plan(project(clone(s)),VERSION,today);
      if(scope==='day'&&independent&&policy.complete(id)&&!policy.retesting(id))release(s,id);
      return result;
    });
    if(capture&&!inMemory)window.RiverFacts?.grade(capture);
    if(graded?.independent&&addressing)reading.review(article,false);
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
  function courseDecision(snapshot,version=VERSION,goal=null,today){
    const s=obj(snapshot)?snapshot:{};
    today=today||s.date||array(s.days).at(-1)||'2000-01-01';
    const p=plan(s,version,today),target=typeof goal==='string'?goal:goal?.lessonId;
    const i=s.intent||{},short=id=>id?.startsWith('course-')?id.slice(7):null;
    const held=id=>p.deferred(id)||!!s.skips?.[id]||array(i.skipped).includes('course-'+id);
    const chosen=valid(target)?target:short(i.chosen)||(!i.chosenSet&&s.focus?.date===today?s.focus.lessonId:null);
    if(valid(chosen)&&!held(chosen)){
      const item=p.forLesson(chosen);
      if(item.action==='diagnose')item.action='focus';
      return {...item,reason:'已设为今日方向。'+item.reason,focused:true};
    }
    if(valid(short(i.closed)))return {...p.forLesson(short(i.closed)),closed:true,
      reason:array(i.reviews).includes(i.closed)?'今天已收尾，已安排下次复练。也可以现在开始。':'今天已收尾。需要时可以回顾原来的内容。'};
    // 旧版只有自评数组，新版另有逐条疑问及可取消的预约。两者先在 intent 内去重。
    for(const state of ['ask','review']){
      const requests=s.intent?array(state==='ask'?i.ask:i.reviews).map(id=>({state,url:'/signal-learning-lab/start/#'+id})):array(s.study);
      for(const r of requests){
        const id=/^\/signal-learning-lab\/start\/#course-(\d+-\d)$/.exec(r?.url)?.[1];
        if(r?.state!==state||!valid(id)||held(id))continue;
        const work=p.forLesson(id);
        return p.proposal(id,work.track,state==='ask'?'question':'review',
          state==='ask'?'这节课还有未解决的疑问。先还原当时的条件，核对后再回主线。':
            '你标记了再练一次。'+(work.action==='repair'?work.reason:'换一组条件复查'+trackName[work.track]+'。'),
          {blocking:true,studyUrl:r.url,requested:state});
      }
    }
    const last=short(i.resume);
    if(valid(last)&&!held(last)&&(i.kind==='quiz'||i.kind==='lab'||p.pending(last)||p.retesting(last))){
      const task=p.forLesson(last);
      if(i.kind==='quiz'&&tracks.includes(i.quiz?.track))task.track=i.quiz.track;
      if(task.action==='diagnose'){
        task.action='resume';
        task.reason=i.kind==='quiz'?'上次的题还没有提交，沿用原条件继续。':
          i.kind==='lab'?'已保留实验条件，从上次停下的位置继续。':'上次的阅读还没结束，从原来的段落继续。';
      }
      return task;
    }
    const active=[s.active,...array(s.stack).slice().reverse()].find(id=>!held(id)&&
      (p.pending(id)||(valid(id)&&p.retesting(id))));
    const due=p.review();
    if(active){
      const task=p.forLesson(active);
      if(due&&active!==due.lessonId&&task.action!=='repair')task.review=due;
      return task;
    }
    // 已读只收尾阅读。主线短测若仍有可核对的错项，在下一课前换条件单练这一项。
    // 请求、未交卷的目标和进行中的长课优先。错题不添加预约，不改学习日或历史成绩。
    for(const {id,track} of array(i.retest)){
      if(!valid(id)||held(id)||!p.mistake(id,track))continue;
      const work=p.forLesson(id);
      if(work.track!==track)continue;
      return p.proposal(id,track,'review',work.reason,{blocking:true});
    }
    // 已读只推进短读顺序。主动开始的长课、到期复验以及未纠正的先修缺口仍可返回。
    const next=ids.find(id=>!held(id)&&p.pending(id)&&!array(i.read).includes('course-'+id));
    if(!next){
      if(due)return due;
      const held=ids.find(id=>p.deferred(id)&&!p.complete(id)&&!p.checked(id));
      if(held)return {...p.forLesson(held),reason:'其余课程已完成安排，这一课已暂缓。准备好后再继续。'};
      const unverified=ids.find(id=>!p.deferred(id)&&p.pending(id)&&array(i.read).includes('course-'+id));
      if(unverified)return {...p.forLesson(unverified),reason:'短读已结束，尚未核对独立结果。用一道题验证即可。'};
      return p.proposal(ids.at(-1),null,'transfer','主线已安排完。用另一种输入复跑综合案例，核对保留的失败样本。',{minutes:15});
    }
    const prerequisite=rules.prerequisites[next];
    if(prerequisite){
      const [id,track]=prerequisite;
      if(!held(id)&&p.mistake(id,track))
        return {...p.forLesson(id),track,reason:'下一课要用到「'+name(id)+'」。先复测上次出错的'+trackName[track]+'，再继续第 '+next+' 课。',returnTo:next};
    }
    if(due)return due;
    const task=p.forLesson(next);
    const prior=ids[ids.indexOf(next)-1];
    if(prior&&p.complete(prior))task.reason='「'+name(prior)+'」两项已独立通过。'+task.reason;
    else if(task.action==='diagnose'&&!prior)task.reason='先确定测量的时间起点，后面判断排队延迟要用它。'+task.reason;
    return task;
  }
  /** 软件专题没有十二周技能映射。允许它作为本次阅读意图，但不修改底层课程编号或证据。 */
  function decide(snapshot,version=VERSION,goal=null,today){
    const task=courseDecision(snapshot,version,goal,today),i=snapshot?.intent||{};
    let articleId='course-'+task.lessonId;
    let readingReason=task.focused?'chosen':task.requested||(task.action==='review'?'review':
      task.action==='question'?'ask':task.returnTo?'prerequisite':task.action==='resume'?'resume':'route');
    const software=id=>typeof id==='string'&&!id.startsWith('course-')&&!array(i.skipped).includes(id);
    if(!goal){
      if(software(i.chosen)){articleId=i.chosen;readingReason='chosen'}
      else if(software(i.closed)){articleId=i.closed;readingReason='resume'}
      else if(!task.focused&&!task.closed){
        if(software(i.ask?.[0])){articleId=i.ask[0];readingReason='ask'}
        else if(task.requested!=='ask'&&software(i.reviews?.[0])){articleId=i.reviews[0];readingReason='review'}
        else if(!task.requested&&software(i.resume)){articleId=i.resume;readingReason='resume'}
      }
    }
    const paused=i.paused===true;
    return {...task,unified:true,articleId,readingReason,paused,closed:!!i.closed,
      reason:paused?'学习已暂停，恢复后继续原任务。':task.reason};
  }
  function context(){
    const s=read();
    try{s.done=window.RiverPath?.done()??JSON.parse(window.localStorage.getItem('river.course.days.v2')||'[]')}catch{s.done=[]}
    s.done=source()?.checked?.(s.done)??s.done;
    try{s.study=window.RiverReading?.feedback?.()??window.RiverStudy?.load()??[]}catch{s.study=[]}
    s.intent=window.RiverReading?.intent?.(s.study);
    if(s.intent){
      // 临时查阅的答题现场只在 browse-quiz 下。要求有同一正式短测的提交与错误证据，
      // 避免把在另一课顺手试答的内容升级为主线。同步恢复时按正式断点的轨道和时间核对。
      const R=sync(),readIds=new Set(s.intent.read),retest=[],errors=new Map();
      // 按投影后的有效证据遍历一次。提示下完成保留复练，只有新一次独立通过才消除错项。
      for(const row of s.evidence){
        if(row.version!==VERSION)continue;
        const key=slot(row.lessonId,row.track);
        if(row.passed&&row.independent)errors.delete(key);
        else if(row.passed===false)errors.set(key,row);
      }
      for(const [key,q] of R?.entries?.('quiz/course-')||[]){
        const article=key.slice(5),id=article.slice(7),track=q?.track;
        if(!readIds.has(article)||!valid(id)||!tracks.includes(track)||!q.submitted)continue;
        const meta=R.meta?.(key),at=meta?.at;
        if(!at||(R.meta?.('review/'+article)?.at||'')>=at)continue;
        const row=s.trials?.[trialSlot(id,track,'quiz')];
        const missed=errors.get(slot(id,track));
        if(!missed)continue;
        if(!row?.submitted||row.n!==q.n||row.evidenceId!==missed.id&&!(row.assisted&&row.passed&&missed.n===q.n)){
          if(!meta.remote||!missed.factId||!missed.at||missed.at>at)continue;
        }
        retest.push({id,track,at});
      }
      s.intent={...s.intent,retest:retest.sort((a,b)=>b.at.localeCompare(a.at))};
    }
    return s;
  }
  const recommend=()=>decide(context(),VERSION,null,date());
  const suggest=id=>valid(id)?plan(context(),VERSION,date()).forLesson(id):null;
  window.RiverAdaptive={
    version:VERSION,levels,rules,read,save,preview,focus,defer,skip,unskip,clear,revoke,correct,correctionIssue,optionIds,
    status,trial,assist,grade,fresh,prepareQuiz,exposeQuiz,quizHistory,instance,recommend,suggest,decide,evidenceSource,memory:()=>inMemory
  };
})();
