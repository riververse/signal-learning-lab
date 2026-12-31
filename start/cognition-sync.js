/* 认知课的本机提交与私密同步。只接受用户确认提交的题目，不读取草稿、阅读位置或旧技术摘要。
 * 每台已配对设备拥有单独的 IndexedDB 分区。快照、待发操作和增量游标都由同一个事务提交。
 * 未配对时仍可本机学习。配对、技术课授权和教学授权均不会扫描或补交历史草稿。
 */
(()=>{
  'use strict';
  if(window.RiverCognitionSync)return;
  const sync=window.RiverSync,store='river.private.cognition.v1',listeners=new Set();
  let bridge,db,channel,key='',busy=false,background=false,alarm,flight,problem='',observed='';
  sync?.connectCognition?.(gateway=>{bridge=gateway});
  const current=()=>bridge?.current()||{owner:'',active:false};
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  const copy=x=>structuredClone(x);
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const integer=x=>Number.isSafeInteger(x)&&x>=0;
  const version=x=>integer(x)&&x>0&&x<=2147483647;
  const token=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x);
  const text=(x,n=2000)=>typeof x==='string'&&x.length<=n*2&&!!x.trim()&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(x)&&[...x].length<=n;
  const instant=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
  const fields=(obj,names)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>names.includes(k));
  const closed=r=>['withdrawn','withdrawing','deleting','deleted','cancelled'].includes(r.status);
  const blank=()=>({schema:1,rows:[],queue:[],cursor:0,epoch:0,allowed:false,enabled:false,teaching:false,
    paused:false,closing:false,personal:false,blocked:false,mode:'off',feedbackMode:'off',retryAt:0,attempts:0,error:''});
  let state=blank();
  const local=()=>key===current().owner?state:blank();
  const pending=(s,r)=>s.queue.find(q=>q.payload.operationId===r.operationId&&q.op==='cognSubmit');
  const labels={
    local:'已存本机，未加入同步',pending:'本机待发',saved:'已私密保存，等待点评',
    delivered:'教学材料已送达',feedback:'反馈已返回',conflict:'版本冲突，已保留本机副本',
    withdrawing:'待确认撤回',withdrawn:'已撤回',deleting:'待确认删除',deleted:'云端原文已删除',
    cancelled:'已取消待发'
  };
  function view(s,r){
    if(!r)return null;
    const q=pending(s,r);
    let label=labels[r.status];
    if(r.status==='saved'&&(!r.teaching||!s.teaching||s.mode!=='live'))label='已私密保存，教学读取未接通';
    if(r.status==='saved'&&r.deliveryCount>0&&r.deliveryCount<r.questionCount)
      label='已私密保存，教学材料已送达 '+r.deliveryCount+'/'+r.questionCount+' 题';
    return {...copy(r),label,canCancel:!!q&&!q.reserved};
  }
  /** 初始化完成后同步读取。list、latest 和返回的历史均是副本，修改它们不影响已冻结的证据。 */
  function list(){const s=local();return s.rows.map(r=>view(s,r))}
  function latest(lessonId){const s=local();return view(s,s.rows.find(r=>r.lessonId===lessonId))}
  function status(){
    const s=local(),a=current(),p=sync?.status()||{};
    return {available:!!db,configured:!!p.configured,paired:!!a.owner,allowed:s.allowed,enabled:s.enabled,
      paused:s.paused||!!p.paused,blocked:s.blocked,closing:s.closing,teaching:s.teaching,mode:s.mode,
      feedbackMode:s.feedbackMode,pending:s.queue.length,conflicts:s.rows.filter(r=>r.status==='conflict').length,
      busy,retryAt:s.retryAt,error:problem||s.error||(a.owner&&!a.active?'配对已暂停或失效，请核对设备授权。':'')};
  }
  function emit(){
    for(const fn of listeners)try{fn(status())}catch{/* 一个页面异常不阻塞队列。 */}
    document.dispatchEvent(new Event('river-cognition-change'));
  }
  function issue(message){problem=message;emit();return false}
  const storageError=()=>issue('本机提交记录读写失败，请保留原稿并核对可用空间。');
  // 事务始终重新读盘，避免另一标签页刚保存的更正被内存副本覆盖。不同设备之间不复用分区。
  function transact(change,owner=current().owner){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('boxes',change?'readwrite':'readonly');
      const table=tx.objectStore('boxes'),name=owner||'local',read=table.get(name);
      let next,result;
      read.onsuccess=()=>{
        try{
          next=read.result||blank();
          if(next.schema!==1||!Array.isArray(next.rows)||!Array.isArray(next.queue)||!integer(next.cursor))
            return tx.abort();
          if(owner!==current().owner){result=false;return}
          if(change){
            result=change(next);
            if(result!==false)table.put(next,name);
          }
        }catch{tx.abort()}
      };
      tx.onabort=()=>reject(new Error('storage'));
      tx.oncomplete=()=>{
        if(owner!==current().owner)return resolve(false);
        key=owner;state=next;
        if(flight&&!live(flight))flight.controller?.abort();
        if(change&&result!==false){channel?.postMessage(1);emit()}
        resolve(result);
      };
    });
  }
  async function init(){
    try{
      await sync?.ready;
      db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(store,1);
        req.onupgradeneeded=()=>req.result.createObjectStore('boxes');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=req.onblocked=reject;
      });
      await transact();
      if(window.BroadcastChannel){
        channel=new BroadcastChannel(store);
        channel.onmessage=()=>transact().then(()=>{emit();plan()}).catch(storageError);
      }
      document.addEventListener('river-sync-change',identityChanged);
      identityChanged();wake();emit();return true;
    }catch{db=null;return storageError()}
  }
  const ready=init();
  function identityChanged(){
    const a=current(),stamp=a.owner+'|'+a.active;
    if(observed===stamp)return;
    observed=stamp;
    if(flight&&!live(flight))flight.controller?.abort();
    if(key!==a.owner){
      state=blank();problem='';emit();
      transact().then(()=>{emit();wake()}).catch(storageError);
    }else{emit();wake()}
  }
  /** 本地先排除越界字段及非法顺序。题号和课程版本最终由受控题库校验。
   * 禁止将草稿、整页状态、评分字段或客户端自报的权限夹带进重试报文。 */
  function validAnswers(answers){
    if(!Array.isArray(answers)||!answers.length||answers.length>5)return false;
    const ids=new Set();
    for(const a of answers){
      if(!fields(a,['questionId','questionVersion','events','submittedText','referenceSeenBeforeSubmit'])||
         !token(a.questionId)||ids.has(a.questionId)||!version(a.questionVersion)||!text(a.submittedText)||
         !Array.isArray(a.events)||!a.events.length||a.events.length>32)return false;
      ids.add(a.questionId);
      const opening=['prediction','guess'].includes(a.questionId),help=new Set();
      let last;
      for(const [i,e] of a.events.entries()){
        if(!e||e.seq!==i+1)return false;
        if(e.kind==='first_answer'||e.kind==='revision'){
          if(!fields(e,['seq','kind','text'])||!text(e.text)||(e.kind==='first_answer')!==(last===undefined))return false;
          if(a.questionId==='guess'&&!/^(?:[0-9]|1[0-7])$/.test(e.text))return false;
          last=e.text;
        }else{
          const kinds=opening?['lesson_hint_opened','analysis_opened']:['hint_opened','reference_opened'];
          if(!fields(e,['seq','kind'])||help.has(e.kind)||
             !(e.kind==='history_unknown'&&i===0||kinds.includes(e.kind)))return false;
          help.add(e.kind);
        }
      }
      if(last!==a.submittedText||help.has('reference_opened')!==a.referenceSeenBeforeSubmit)return false;
    }
    return true;
  }
  const difficulty=x=>x===undefined||['easy','just_right','hard'].includes(x);
  function validPayload(op,p){
    if(!p||!token(p.operationId)||!token(p.submissionId)||!version(p.revision))return false;
    const common=['operationId','submissionId','revision'];
    if(op!=='cognSubmit')return ['cognWithdraw','cognDelete'].includes(op)&&fields(p,common);
    return fields(p,[...common,'schemaVersion','baseRevision','answers','lessonId','lessonVersion','difficulty'])&&
      p.schemaVersion===1&&token(p.lessonId)&&version(p.lessonVersion)&&p.baseRevision===p.revision-1&&
      validAnswers(p.answers)&&difficulty(p.difficulty);
  }
  async function change(fn){
    await ready;
    if(!db)return storageError();
    try{
      problem='';
      const result=await transact(fn);
      if(result===false)emit();
      plan();return result;
    }catch{return storageError()}
  }
  /** 仅由明确的“提交”调用。接受课程标识、版本、所选答案和可选难度、前置版本。
   * 返回本机已持久化的快照或 false。重复按键复用同一操作；更正沿用提交号并按序发送。
   * 仅本机保存的作答以后需本人重新选中提交，不能因为配对或开启了范围就自动补发。
   */
  async function submit(input){
    const {lessonId,lessonVersion,answers,difficulty:level,baseRevision}=copy(input||{});
    if(!token(lessonId)||!version(lessonVersion)||!validAnswers(answers)||!difficulty(level))
      return issue('请至少选择一道有效作答，并核对题目版本、文字长度和提示顺序。');
    return change(s=>{
      const prev=s.rows.find(r=>r.lessonId===lessonId&&r.lessonVersion===lessonVersion);
      const queue=!!current().owner&&s.enabled&&!s.closing&&!s.blocked;
      if(prev&&!closed(prev)&&equal(answers,prev.answers)&&level===prev.difficulty&&!(prev.status==='local'&&queue))
        return view(s,prev);
      if(prev?.status==='conflict'||baseRevision!==undefined&&baseRevision!==(prev?.revision||0)){
        problem='作答版本已变化，请先核对两份记录。';return false;
      }
      // 关闭期间的作答只留本机。再次确认提交时，沿用之前的云端提交号，防止为同一课重复计分。
      const prior=queue?s.rows.find(r=>r.lessonId===lessonId&&r.lessonVersion===lessonVersion&&r.status!=='local'):prev;
      if(prior?.status==='conflict'){problem='云端版本已变化，请先核对两份记录。';return false}
      const revise=prior&&!closed(prior)&&(prior.status==='local')===!queue;
      const payload={schemaVersion:1,operationId:id(),submissionId:revise?prior.submissionId:id(),
        lessonId,lessonVersion,revision:revise?prior.revision+1:1,baseRevision:revise?prior.revision:0,
        ...(level===undefined?{}:{difficulty:level}),answers};
      // v2 整封最多 64 KiB。为固定的签名信封字段预留空间，按 UTF-8 字节数计，绝不截断证据。
      if(queue&&new TextEncoder().encode(JSON.stringify(payload)).byteLength>65536-384){
        problem='本次作答和历史快照已超过同步长度上限，请减少所选题目或精简作答。原稿仍在本机。';
        return false;
      }
      let history=[];
      if(revise){
        const {history:before,...snapshot}=prior;
        history=[snapshot,...before];
        s.rows.splice(s.rows.indexOf(prior),1);
      }
      const row={...payload,status:queue?'pending':'local',feedback:[],confirmedAt:null,history};
      s.rows.unshift(row);
      if(queue)s.queue.push({op:'cognSubmit',payload,reserved:false});
      return view(s,row);
    });
  }
  /** 只取消从未交给网络的最新版，保留上一次有效版本。发出后可能仅仅是丢了回执，必须改用撤回。 */
  function cancel(submissionId){
    return change(s=>{
      const r=s.rows.find(x=>x.submissionId===submissionId),q=r&&pending(s,r);
      if(!q||q.reserved){problem='该请求可能已送达，请使用撤回。';return false}
      s.queue.splice(s.queue.indexOf(q),1);
      if(r.history.length){
        const [prior,...history]=r.history;
        s.rows[s.rows.indexOf(r)]={...prior,history};
      }else r.status='cancelled';
      return true;
    });
  }
  /** 先将旧请求从待发箱移除，再把撤回或删除放到队首；同一事务失效旧反馈。
   * 操作只含标识和版本，不重发原文。离线和回执丢失时，服务端墓碑拦截迟到的提交。 */
  function retire(submissionId,remove){
    return change(s=>{
      const r=s.rows.find(x=>x.submissionId===submissionId);
      if(!r||!current().owner||['cancelled','local','deleting','deleted'].includes(r.status)||
         !remove&&closed(r))return false;
      const payload={operationId:id(),submissionId,revision:r.revision};
      s.queue=s.queue.filter(q=>q.payload.submissionId!==submissionId);
      s.queue.unshift({op:remove?'cognDelete':'cognWithdraw',payload,reserved:false});
      r.status=remove?'deleting':'withdrawing';r.feedback=[];r.confirmedAt=null;
      for(const h of r.history)h.feedback=[];
      s.epoch++;return true;
    });
  }
  /** 清除本机提交原文、反馈和未发作答，保留云端记录、权限、已读游标以及正在办理的无正文撤回/删除。 */
  function clear(){
    return change(s=>{
      s.epoch++;s.rows=[];s.queue=s.queue.filter(q=>q.op!=='cognSubmit');
      if(!s.blocked&&!s.closing&&!s.personal&&!s.queue.length)s.error='';
      return true;
    });
  }
  /** 暂停只影响本机调度。关闭范围还要拿到服务回执，离线则优先补发关闭请求。 */
  function pause(){return change(s=>{s.epoch++;s.paused=true;return true})}
  async function disable(){
    if(!await change(s=>{
      if(!current().owner)return false;
      s.epoch++;s.paused=true;s.enabled=false;s.teaching=false;s.closing=true;s.personal=false;s.blocked=false;
      s.error='本机已停发，等待服务确认关闭。';return true;
    }))return false;
    return run('close');
  }
  const assert=ok=>{if(!ok)throw new Error('protocol')};
  const live=ctx=>ctx.owner===current().owner&&current().active&&ctx.epoch===local().epoch;
  const save=(ctx,fn)=>transact(s=>live(ctx)&&ctx.epoch===s.epoch?fn(s):false,ctx.owner);
  async function request(ctx,op,payload){
    assert(live(ctx));
    const ctrl=ctx.controller=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);
    try{return await bridge.post(ctx.owner,op,payload,ctrl.signal,()=>live(ctx))}
    finally{clearTimeout(timer);ctx.controller=null}
  }
  // 每次设置写入均先读版本。仅用户按下开启时才扩大权限，读到旧授权不会自动打开本机开关。
  async function settings(ctx,desired){
    async function call(body){
      const data=await request(ctx,'cognSettings',body);
      assert(data&&integer(data.version)&&['allowed','enabled','teaching'].every(k=>typeof data[k]==='boolean')&&
        (!data.enabled||data.allowed)&&(!data.teaching||data.enabled)&&
        ['off','audit','live'].includes(data.mode)&&['off','live'].includes(data.feedbackMode));
      return data;
    }
    let info=await call({});
    // 关闭教学时若服务侧已关闭整个认知范围，不能因补交旧的“只保存”决定而重新开启它。
    if(state.personal&&!info.enabled)desired={enabled:false,teaching:false};
    if(desired&&info.allowed&&(desired.enabled!==info.enabled||desired.teaching!==info.teaching)){
      info=await call({...desired,version:info.version});
      assert(info.enabled===desired.enabled&&info.teaching===desired.teaching);
    }
    const accepted=!!desired&&info.allowed&&desired.enabled;
    await save(ctx,s=>{
      s.allowed=info.allowed;s.mode=info.mode;s.feedbackMode=info.feedbackMode;
      if(!info.allowed||!info.enabled||accepted){
        s.enabled=accepted;s.teaching=accepted&&info.teaching;
      }else s.teaching=s.teaching&&info.teaching;
      if(desired){
        s.closing=false;s.personal=false;s.paused=false;s.blocked=false;
        s.retryAt=s.attempts=0;s.limited=false;s.error='';
      }
      if(!info.allowed)s.error='本设备尚无认知课权限，请先由本人单独授权。';
      else if(!desired&&!info.enabled)s.error='认知课授权已关闭，请重新确认。';
      else if(!desired&&info.teaching&&!s.teaching){
        s.blocked=true;s.error='服务端教学授权与本机选择不同，已停发，请重新确认范围。';
      }
      return true;
    });
    return !state.blocked&&info.allowed&&(!desired||!desired.enabled||accepted);
  }
  function validFeedback(f,r){
    const n=f?.next,d=f?.dimensions,axes=['conclusion','reasoning','observation','independent'];
    if(d!==undefined&&(!fields(d,axes)||!axes.every(k=>d[k]===null||typeof d[k]==='boolean')||
       (f.evidence==='independent'?d.independent===false:d.independent===true)))return false;
    return fields(f,['submissionId','revision','lessonId','lessonVersion','questionId','questionVersion',
      'evidence','supported','missing','next','dimensions'])&&
      f.submissionId===r.submissionId&&f.lessonId===r.lessonId&&f.lessonVersion===r.lessonVersion&&
      f.revision===r.revision&&r.answers.some(a=>a.questionId===f.questionId&&a.questionVersion===f.questionVersion)&&
      ['unverified','hypothesis','with_hint','with_reference','independent'].includes(f.evidence)&&
      text(f.supported,500)&&text(f.missing,500)&&text(n?.reason,500)&&text(n?.retest,500)&&
      (fields(n,['reason','retest','prompt'])&&text(n.prompt,500)||
       fields(n,['reason','retest','lessonId'])&&token(n.lessonId));
  }
  function conflict(s,r,remote){
    r.status='conflict';r.feedback=[];
    r.remote=remote?{revision:remote.revision,status:remote.status,confirmedAt:remote.confirmedAt}:null;
    s.queue=s.queue.filter(q=>q.payload.submissionId!==r.submissionId);
    s.error='版本冲突，已保留本机副本和云端版本，请分别核对。';
  }
  /** 只接收与本机原题、版本严格匹配的点评。其他设备和清理前的记录不在本机重建。
   * 更正、撤回、删除都优先于旧响应，部分点评不能覆盖已经确认的其他题目。 */
  function applyChange(s,c){
    const r=s.rows.find(row=>row.submissionId===c.submissionId);
    if(!r||r.status==='local'||c.revision<r.revision||r.status==='deleted')return;
    if(c.status==='deleted'||c.status==='withdrawn'){
      if(c.status==='withdrawn'&&r.status==='deleting')return;
      r.status=c.status;r.confirmedAt=c.confirmedAt;r.feedback=[];
      for(const h of r.history)h.feedback=[];
      s.queue=s.queue.filter(q=>q.payload.submissionId!==r.submissionId);
      return;
    }
    if(closed(r))return;
    if(r.status==='conflict'||c.revision!==r.revision)return conflict(s,r,c);
    if(c.lessonId!==r.lessonId||c.lessonVersion!==r.lessonVersion||r.status==='pending')return;
    if(integer(c.questionCount)&&c.questionCount<=r.answers.length&&integer(c.deliveryCount)&&c.deliveryCount<=c.questionCount){
      r.teaching=c.questionCount>0;r.questionCount=c.questionCount;r.deliveryCount=c.deliveryCount;
    }
    if(c.status==='feedback'){
      const matches=(c.feedback||[]).filter(f=>validFeedback(f,r));
      if(!matches.length)return;
      for(const f of matches)if(!r.feedback.some(old=>old.questionId===f.questionId))r.feedback.push(f);
    }else if(r.status==='feedback'||r.status==='delivered'&&c.status==='saved')return;
    r.status=c.status;r.confirmedAt=c.confirmedAt;
  }
  async function pull(ctx){
    const cursor=state.cursor,page=await request(ctx,'cognChanges',{cursor,limit:20});
    assert(page&&typeof page.more==='boolean'&&Array.isArray(page.changes)&&page.changes.length<=20);
    let seq=cursor;
    for(const row of page.changes){
      assert(row&&integer(row.seq)&&row.seq>seq&&token(row.submissionId)&&version(row.revision)&&
        ['saved','delivered','feedback','withdrawn','deleted'].includes(row.status)&&
        instant(row.confirmedAt)&&(row.status!=='feedback'||Array.isArray(row.feedback)));
      seq=row.seq;
    }
    assert(page.cursor===seq&&(!page.more||seq>cursor));
    // 同一笔写事务先合并反馈再推进游标。落盘失败、切换设备和清理时，整页下次重读。
    const saved=await save(ctx,s=>{
      if(s.cursor!==cursor)return false;
      for(const row of page.changes)applyChange(s,row);
      s.cursor=seq;return true;
    });
    return saved&&page.more;
  }
  const receipt={cognSubmit:'saved',cognWithdraw:'withdrawn',cognDelete:'deleted'};
  // 本机暂停禁止发送答案。用户明确确认的撤回、删除不含正文，仍优先办理。
  const eligible=(s,q)=>q.op!=='cognSubmit'||s.enabled&&!s.paused;
  async function sendOne(ctx){
    // 在写事务内标为可能已发，随后不允许直接取消。重试只刷新签名和时效，业务编号始终不变。
    const entry=await save(ctx,s=>{
      const q=s.queue.find(x=>eligible(s,x));
      if(!q)return false;
      if(!q.reserved)q.teaching=s.teaching;
      q.reserved=true;return q;
    });
    if(!entry)return false;
    const {op,payload:p}=entry;
    if(!validPayload(op,p))throw Object.assign(new Error('invalid'),{status:422});
    let ack;
    try{ack=await request(ctx,op,p)}
    catch(err){
      if(err.status!==409||err.reset)throw err;
      await save(ctx,s=>{
        const r=s.rows.find(row=>row.submissionId===p.submissionId);
        if(!r)return false;
        conflict(s,r);return true;
      });
      return true;
    }
    assert(ack&&ack.operationId===p.operationId&&ack.submissionId===p.submissionId&&
      ack.revision===p.revision&&ack.status===receipt[op]&&instant(ack.confirmedAt));
    return save(ctx,s=>{
      const pos=s.queue.findIndex(x=>x.payload.operationId===p.operationId);
      if(pos<0)return false;
      s.queue.splice(pos,1);
      const r=s.rows.find(x=>x.submissionId===p.submissionId);
      const row=r&&[r,...r.history].find(x=>x.revision===p.revision);
      if(row){row.status=ack.status;row.confirmedAt=ack.confirmedAt;row.teaching=entry.teaching}
      return true;
    });
  }
  function available(s){
    return !!db&&current().active&&!s.blocked&&
      (s.closing||s.personal||s.enabled&&!s.paused||s.queue.some(q=>eligible(s,q)));
  }
  let pollAt=0;
  function plan(waking=false){
    clearTimeout(alarm);
    if(busy||background||document.hidden||!available(local())||navigator.onLine===false)return;
    const now=Date.now(),s=state;
    const due=waking||s.closing||s.personal||s.queue.some(q=>eligible(s,q))?now+100:pollAt;
    const wait=Math.max(50,due-now,waking&&!s.limited?0:Math.min(86400000,s.retryAt-now));
    alarm=setTimeout(()=>run(waking?'wake':'auto'),wait);
  }
  function wake(){plan(true)}
  async function failed(ctx,err){
    if(!live(ctx))return false;
    await save(ctx,s=>{
      const code=err?.status;
      if(code>=400&&code<500&&![408,429].includes(code)){
        s.blocked=true;
        s.error=code===401?'设备认证失效，请核对系统时间和配对状态。':
          code===403?'设备已撤销或授权不足，请核对配对和认知课权限。':
          code===409?'授权版本已变化，请重新核对设备及服务设置。':'请求未通过校验，已停发并保留本机副本。';
      }else{
        s.limited=code===429;s.attempts=Math.min(9,s.attempts+1);
        s.retryAt=Date.now()+Math.max(err?.retryDelay||0,s.limited?60000:0,Math.min(900000,2000*2**s.attempts));
        s.error=s.closing||s.personal?'尚未确认关闭，联网后将优先重试。':s.limited?'服务限流，稍后自动重试。':'未收到有效回执，已保留本机记录并等待重试。';
      }
      return true;
    });
    return false;
  }
  /** 所有网络往返由浏览器跨页锁串行化，锁内重新读盘。写入响应只处理命中的操作，
   * 网络期间发生暂停、清理或撤回时旧 epoch 的结果自动失效。手动刷新也遵守服务限流。 */
  async function run(reason='manual',desired){
    await ready;
    if(!db)return storageError();
    if(!current().active||!navigator.locks)return reason==='auto'?false:issue('请先完成设备配对并恢复设备同步。');
    if(navigator.onLine===false)return reason==='manual'||desired?issue('当前离线，待发记录已保留。'):false;
    const owner=current().owner;
    try{
      return await navigator.locks.request(store,async()=>{
        if(owner!==current().owner||!current().active)return false;
        await transact();
        if(owner!==key||state.retryAt>Date.now()&&(state.limited||reason==='auto'))return false;
        if(!desired&&!available(state))return false;
        if(desired&&state.closing)return issue('请先等待关闭操作完成，再重新开启。');
        const ctx=flight={owner,epoch:state.epoch};
        busy=true;problem='';emit();
        try{
          if(state.closing)return await settings(ctx,{enabled:false,teaching:false});
          if(state.personal)desired={enabled:true,teaching:false};
          if(desired&&!(await settings(ctx,desired)))return false;
          if(!live(ctx))return false;
          if(!desired&&state.enabled&&!state.paused&&!await settings(ctx))return false;
          for(let n=0;n<20&&live(ctx)&&state.queue.length;n++)if(!await sendOne(ctx))break;
          let more=false;
          if(live(ctx)&&state.enabled&&!state.paused)more=await pull(ctx);
          pollAt=Date.now()+(more?80:120000);
          return !!await save(ctx,s=>{
            s.retryAt=s.attempts=0;s.limited=false;
            if(!s.rows.some(r=>r.status==='conflict')&&(s.enabled||!s.queue.length&&!s.error))s.error='';
            return true;
          });
        }catch(err){return await failed(ctx,err)}
        finally{flight=null;busy=false;emit();plan()}
      });
    }catch{return storageError()}
  }
  /** 仅设置页经用户确认后调用。teaching 必须明确为 true 才允许私库教学投递。 */
  async function enable(options={}){
    await ready;
    const teaching=options?.teaching===true;
    // 从教学缩小到只保存时先在本机冻结旧授权。断网重连必须先拿到关闭教学的回执，才可补发答案。
    if(!teaching&&local().teaching&&!await change(s=>{
      if(!s.enabled||s.closing)return false;
      s.epoch++;s.personal=true;s.teaching=false;s.error='等待服务确认关闭教学投递。';return true;
    }))return false;
    if(teaching&&local().personal)return issue('请先等待关闭教学投递的回执。');
    return run('enable',{enabled:true,teaching});
  }
  document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(alarm):wake());
  document.addEventListener('river-native-pause',()=>{background=true;clearTimeout(alarm)});
  document.addEventListener('river-native-resume',()=>{background=false;wake()});
  for(const event of ['online','pageshow','focus'])window.addEventListener(event,wake);
  for(const event of ['offline','pagehide'])window.addEventListener(event,()=>clearTimeout(alarm));
  window.RiverCognitionSync=Object.freeze({ready,status,submit,list,latest,cancel,clear,pause,disable,enable,
    withdraw:submissionId=>retire(submissionId,false),remove:submissionId=>retire(submissionId,true),
    refresh:()=>run(),subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}});
})();
