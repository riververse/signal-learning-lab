/* 双向通道所收 v1 事实的只读视图。持久副本由 RiverResume 按事件编号保管。
 * 这里不复制私人文本、不改写旧记录，也不调用采集接口。用户下一次主动改动
 * 某一项时，才把该项的原始事件交给旧队列建立更正或撤回关系。 */
(()=>{
  'use strict';
  const home='/signal-learning-lab/start/#';
  const course=/^course-(?:[1-9]|1[012])-[1-6]$/;
  const order=(a,b)=>a.at<b.at?-1:a.at>b.at?1:
    Number(a.kind==='cursor')-Number(b.kind==='cursor')||(a.id<b.id?-1:a.id>b.id?1:0);
  const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&
    Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
  const name=(kind,id)=>kind+':'+id;
  const emit=type=>document.dispatchEvent(new Event(type));
  let history=new Map(),ordered=[],live=[],latest=new Map(),removed=new Map(),explicit=null;

  /** 按中转 schema.cjs 的顺序一次重建。重复编号只允许完全相同的事实。
   * 任意祖先被更正后永久失效，即使新版本也被撤回。引用先到时仍记住目标。
   * 保留原始 result，由自适应引擎结合本地未上传记录统一处理已见条件。 */
  function apply(facts){
    if(!Array.isArray(facts))return false;
    const next=new Map(history),changed=new Set(),added=new Set();
    for(const row of facts){
      if(!row||row.replaces===row.id||!window.RiverSchema?.valid('fact/'+row.id,row))return false;
      const old=next.get(row.id);
      if(old){if(!same(old,row))return false;continue}
      next.set(row.id,Object.freeze({...row}));added.add(row.id);changed.add(row.kind);
    }
    if(!changed.size)return true;
    const sorted=[...next.values()].sort(order),gone=new Map();
    for(const row of sorted){
      const ref=row.ref||row.replaces;
      if(!ref)continue;
      const old=next.get(ref);
      if(old&&(old.kind==='revoke'||old.lessonId!==row.lessonId||
          row.kind!=='revoke'&&(old.kind!==row.kind||old.axis!==row.axis)))return false;
      if(old&&added.has(row.id))changed.add(old.kind);
      gone.set(ref,row);
    }
    const active=sorted.filter(r=>!gone.has(r.id)&&r.kind!=='revoke');
    const fields=new Map(),deleted=new Map();
    for(const row of sorted){
      if(!['self','proof','check'].includes(row.kind))continue;
      const k=name(row.kind,row.lessonId);
      if(gone.has(row.id))deleted.set(k,gone.get(row.id));
      else fields.set(k,row);
    }
    history=next;ordered=sorted;live=active;latest=fields;removed=deleted;
    explicit=null;
    for(let i=live.length-1;i>=0;i--){
      if(live[i].kind==='cursor')explicit=live[i];
      if(explicit||live[i].kind==='grade')break;
    }
    // 只让发生变化的面板重新取值。事件不触发导航、采集、重建表单或主动学习。
    if(changed.has('check'))emit('river-fact-check');
    if(changed.has('self')||changed.has('proof'))emit('river-study-change');
    if(changed.has('grade')||changed.has('cursor')||changed.has('proof'))emit('river-adaptive-change');
    return true;
  }
  /** 仅在明确切换学习空间时调用。旧批次缺项、瞬断或空响应都不能触发清除。 */
  function reset(){
    const was=history.size;
    history=new Map();ordered=[];live=[];latest=new Map();removed=new Map();explicit=null;
    if(was){emit('river-fact-check');emit('river-study-change');emit('river-adaptive-change')}
  }
  // 记录本机主动修改时看到的版本。发送确认前本机值优先，刷新也不回滚。
  // 仅记被改的事件编号，不缓存作答、自评文字或实践内容；换版本后自动失配。
  const revisions=()=>window.RiverResume?.local?.('fact-origin')||{};
  const origin=k=>latest.get(k)?.id||removed.get(k)?.id;
  function local(kind,id){
    const k=name(kind,id),base=origin(k);
    if(!base)return null;
    window.RiverResume?.local?.('fact-origin',{...revisions(),[k]:base});
    const d=window.RiverDual?.status?.();
    return d?.write?.includes('basic')&&!d.blocked?latest.get(k)||null:null;
  }
  // undefined 为该项没有同步版本，null 则明确撤回，二者的本地兼容策略不同。
  function visible(kind,id,edits){
    const k=name(kind,id),base=origin(k);
    if(!base||edits[k]===base)return;
    return latest.get(k)||null;
  }
  /** 将旧的勾选编号映射到当前有效版本。周练习和日课分别调用，不互相换算。 */
  function checked(ids,week=false){
    const values=new Set(Array.from(ids||[],String)),edits=revisions(),prefix=week?'week-':'course-';
    for(const key of new Set([...latest.keys(),...removed.keys()])){
      if(!key.startsWith('check:'+prefix))continue;
      const full=key.slice(6),id=full.slice(prefix.length),row=visible('check',full,edits);
      if(row!==undefined){if(row?.checked)values.add(id);else values.delete(id)}
    }
    return [...values];
  }
  const practiceSource=p=>p?.stage==='field'?'field':p?.stage==='solo'?
    (p.source==='电脑独立复跑'?'desktop':'solo'):'none';
  /** 只给学习档案提供类型与来源。没有同步条件、结果或问题原文的权限，
   * 不从其他条目猜测，也不把占位文字写回本机。自评与实践可独立更正。 */
  function study(rows){
    if(!latest.size&&!removed.size)return rows;
    const byUrl=new Map(rows.map(row=>[row.url,row])),edits=revisions(),ids=new Set();
    for(const key of [...latest.keys(),...removed.keys()]){
      const [kind,id]=key.split(':');
      if(kind!=='check')ids.add(id);
    }
    for(const id of ids){
      const url=home+id,prev=byUrl.get(url),self=visible('self',id,edits),proof=visible('proof',id,edits);
      if(self===undefined&&proof===undefined)continue;
      const short=id.slice(7);
      const row=prev?{...prev}:{url,title:window.RiverLessons?.[short]?.name||'第 '+short+' 课',
        question:'',answer:'',weeks:''};
      let state=prev?.proofOnly?null:prev?.state;
      if(self!==undefined){
        state=self&&self.state!=='none'?self.state:null;
        if(state){
          row.at=self.at;row.date=self.practiceDate;
          row.remoteQuestion=state==='ask'&&!row.question;
        }
      }
      if(proof!==undefined){
        if(!proof||proof.context==='none')delete row.proof;
        else if(practiceSource(prev?.proof)!==proof.context||prev.proof.date!==proof.practiceDate||
            window.RiverResume?.meta?.('fact/'+proof.id)?.remote){
          row.proof={stage:proof.context==='field'?'field':'solo',date:proof.practiceDate,
            conditions:'条件仅保存在原设备',result:'结果仅保存在原设备',remote:true};
          if(proof.context==='desktop')row.proof.source='电脑独立复跑';
        }
      }
      if(!state&&!row.proof){byUrl.delete(url);continue}
      row.state=state||'done';row.proofOnly=!state;
      if(!state){row.date=row.proof.date;row.at=proof?.at||row.at}
      byUrl.set(url,row);
    }
    return [...byUrl.values()].sort((a,b)=>String(b.at||b.date).localeCompare(String(a.at||a.date)));
  }
  /** 返回有效的本人实践日期。grade 的去重和日期由自适应引擎另行合并。
   * 打开、恢复、勾选、自评、发送时间和跨站练习一概不算十二周的学习日。 */
  function days(){
    const dates=new Set(),edits=revisions();
    for(const row of live){
      if(row.kind!=='proof'||row.context==='none')continue;
      // 本机撤回或更正的实践仍可能离线排队，此时屏蔽该条旧值，保留其他有效练习日。
      if(edits[name('proof',row.lessonId)]!==row.id)dates.add(row.practiceDate);
    }
    // 手机懒加载档案，首页先读原来的实践来源。旧记录只在有完整填报时参与，
    // 无须打开编辑器，不写回合并结果，也不把标为「读过」的日期当作实践日。
    let rows=window.RiverStudy?.load?.();
    if(!rows)try{
      const old=JSON.parse(window.localStorage.getItem('river.study.v1')||'[]');
      if(Array.isArray(old))rows=study(old.filter(r=>r&&typeof r.url==='string'));
    }catch{/* 损坏或禁用本机存储不影响已校验的事实。 */}
    for(const row of rows||[]){
      const p=row.proof;
      if(!row.url.startsWith(home)||!course.test(row.url.slice(home.length))||!p||p.remote||
          !['solo','field'].includes(p.stage)||!['conditions','result','date'].every(k=>
            typeof p[k]==='string'&&p[k].trim()))continue;
      if(/^20\d\d-\d\d-\d\d$/.test(p.date)&&Number.isFinite(Date.parse(p.date))&&
          new Date(p.date).toISOString().slice(0,10)===p.date)dates.add(p.date);
    }
    return [...dates].sort();
  }
  window.RiverResumeFacts=Object.freeze({apply,reset,all:()=>ordered.slice(),active:()=>live.slice(),
    cursor:()=>explicit,days,study,checked,local});
  apply((window.RiverResume?.entries?.('fact/')||[]).map(([,v])=>v));
})();
