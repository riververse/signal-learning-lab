/* 私有进度的持久待发箱。与课程自己的存储隔离，绝不遍历或导入旧资料。
 * 仅用户主动配对、联调、开启或解绑时操作身份。自动发送只认本机已启用的设备。
 * IndexedDB 事务串行修改状态，Web Locks 串行网络操作，跨页只广播“请重读”。
 */
(()=>{
  'use strict';
  if(window.RiverSync)return;
  const {origin,target}=window.RiverSyncConfig||{};
  const storeName='river.private.progress.v1',path='/v1/progress';
  const hex=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  const base64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const digestHex=async(bytes,length)=>{
    const sum=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(sum,0,length),b=>b.toString(16).padStart(2,'0')).join('');
  };
  const valid=(pattern,x)=>typeof x==='string'&&pattern.test(x);
  const validId=x=>valid(/^[a-f0-9]{32}$/,x);
  const instant=x=>valid(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,x)&&
    Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
  const broadcast=()=>document.dispatchEvent(new Event('river-sync-change'));
  // 扩展区损坏或版本未知时保留原始副本，禁止新协议读取和发送，旧摘要继续独立工作。
  const invalidDual=s=>s.dual!==undefined&&(
    !s.dual||s.dual.schema!==2||!Array.isArray(s.dual.read)||!Array.isArray(s.dual.write)||
    !Array.isArray(s.dual.queue)||!Array.isArray(s.dual.events)||!Array.isArray(s.dual.held)||
    !(s.dual.facts instanceof Map)||!(s.dual.conflicts instanceof Map)||
    !(s.dual.versions instanceof Map)||!(s.dual.confirmed instanceof Map)||!s.dual.tokens);
  const configured=(()=>{
    try{
      const u=new URL(origin);
      const local=['localhost','127.0.0.1','[::1]'];
      return u.origin===origin&&valid(/^[a-f0-9]{16}$/,target)&&
        (u.protocol==='https:'||u.protocol==='http:'&&local.includes(u.hostname)&&local.includes(location.hostname));
    }catch{return false}
  })();
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const isBound=s=>s.origin===origin&&s.target===target;
  const blank=()=>({origin,target,queue:[],links:new Map(),fields:[],attempts:0,retryAt:0});
  let db,channel,state=blank(),busy=false,problem='',timer,controller,inspected,dual;
  let partition='current',legacy=null,inspectedHeld;
  const readyToSend=s=>s.cloud===true||s.mode==='live'||s.mode==='probe'&&valid(/^test-[a-f0-9]{12}$/,s.probeId);
  const active=s=>s.paired===true&&s.enabled===true&&!s.paused&&!s.unbinding&&isBound(s)&&readyToSend(s);
  const oldActive=s=>active(s)&&(!s.cloud||s.oldWriter);
  const cloudWrite=s=>s.cloud&&!invalidDual(s)&&s.dual?.write.includes('basic')&&!s.dual.blocked;
  const canCapture=s=>s.paired===true&&(s.enabled||s.paused)&&!s.unbinding&&isBound(s)&&
    (!s.cloud||s.oldWriter||cloudWrite(s));
  const cloudEvents=s=>!invalidDual(s)&&s.dual?.events||[];
  const allEvents=s=>[...s.queue,...cloudEvents(s)];
  const queueFor=s=>cloudWrite(s)?s.dual.events:s.queue;
  function status(){
    const s=state,ok=configured&&!!db&&isBound(s);
    return {
      configured,available:ok,enabled:ok&&active(s),paused:!!s.paused,paired:!!s.paired,
      pending:s.queue.length+cloudEvents(s).length,deviceId:s.deviceId||'',mode:s.mode||'',unbinding:!!s.unbinding,
      cloud:!!s.cloud,captureAllowed:!!(ok&&canCapture(s)),deviceType:s.deviceType||'',fingerprint:s.fingerprint||'',
      ceiling:s.ceiling?.slice()||[],summary:s.dual?.summary||s.summary||'',legacy:legacy?{...legacy}:null,
      heldFacts:s.dual?.held?.length||0,cloudPending:cloudEvents(s).length,legacyPending:s.queue.length,
      submitted:s.dual?.submitted?{...s.dual.submitted}:null,
      registration:s.deviceId?{deviceId:s.deviceId,publicKey:s.publicKey,target:s.target}:null,
      last:s.last?{...s.last}:null,fields:s.fields.slice(),busy,probeId:s.probeId||'',
      error:!isBound(s)?'服务目标已变化。已停止发送，请恢复原配置并核对。':problem||s.error||''
    };
  }
  function notify(s){
    state=s;
    if(!active(s)){clearTimeout(timer);controller?.abort()}
    dual?.changed();
    broadcast();
  }
  // 单条状态含不可导出密钥、本地业务标识与事件队列。只在事务提交成功后通知其它页面。
  function transact(change){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('device',change?'readwrite':'readonly');
      const store=tx.objectStore('device'),key=partition,req=store.get(key);
      let next,result;
      req.onsuccess=()=>{
        try{
          next=req.result||blank();
          // 早期本机测试过的 v2 记录尚未拆分正式事实和待核事实。只补空集合，不移动旧事件。
          if(next.dual?.schema===2){next.dual.events??=[];next.dual.held??=[]}
          if(!Array.isArray(next.queue)||!Array.isArray(next.fields)||!(next.links instanceof Map)){
            tx.abort();return;
          }
          if(change&&isBound(next)){
            result=change(next);
            if(result!==false)store.put(next,key);
          }
        }catch{tx.abort()}
      };
      tx.onabort=()=>reject(new Error('storage'));
      tx.oncomplete=()=>{
        if(change&&result!==false&&isBound(next))channel?.postMessage(1);
        notify(next);
        resolve(result);
      };
    });
  }
  const issue=text=>{problem=text;broadcast();return false};
  async function init(){
    if(!configured)return;
    try{
      if(!window.isSecureContext||!crypto.subtle||!navigator.locks||!window.BroadcastChannel)
        return issue('浏览器缺少安全存储或跨页协调能力，请保留本机学习并使用手动摘要。');
      db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(storeName,1);
        req.onupgradeneeded=()=>req.result.createObjectStore('device');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=req.onblocked=reject;
      });
      await transact();
      // 地址改变后不覆写原记录。新服务拥有单独的设备身份和队列。切回旧配置仍能读原记录。
      // 同地址却错填 target 时保持停发，避免把配置错误当成迁移。
      if(state.origin!==origin){
        legacy={origin:state.origin,target:state.target,pending:allEvents(state).length+(state.dual?.queue?.length||0)};
        partition='worker/'+origin+'/'+target;
        await transact();
      }
      channel=new BroadcastChannel(storeName);
      channel.onmessage=()=>transact().then(()=>schedule(900)).catch(storageError);
      window.addEventListener('online',()=>{if(oldActive(state)&&state.queue.length)flush(!state.limited)});
      window.addEventListener('pageshow',()=>transact().then(()=>schedule(500)).catch(storageError));
      if(oldActive(state)&&state.queue.length&&!state.limited)setTimeout(()=>flush(true),550);
      else schedule(550);
    }catch{db=null;storageError()}
  }
  function storageError(){
    clearTimeout(timer);
    return issue('本机同步存储不可用，请检查浏览器权限和空间。可继续学习并使用手动摘要。');
  }
  const ready=init();
  // 仅传白名单结构。排除意外扩展字段、任意文字与类型强制转换。发送前再核对一次持久副本。
  const shapes={
    check:['checked'],self:['state'],proof:['context'],cursor:['outcome'],revoke:['ref'],
    grade:['axis','variantId','question','hint','answerSeen','result','error']
  };
  const eventSignature=e=>JSON.stringify([e.kind,e.lessonId,e.kind==='cursor'?e.step:null,...shapes[e.kind].map(k=>e[k])]);
  function allowed(e){
    if(!e||!instant(e.at)||!validId(e.id)||!valid(/^\d{4}-\d\d-\d\d$/,e.practiceDate)||
      !instant(e.practiceDate+'T00:00:00.000Z')||!valid(/^(?:course-(?:[1-9]|1[012])-[1-6]|week-(?:[1-9]|1[012]))$/,e.lessonId)||
      !Number.isInteger(e.step)||e.step<0||e.step>5||typeof e.kind!=='string'||!Object.hasOwn(shapes,e.kind))return false;
    const offset=Date.parse(e.at)-Date.parse(e.practiceDate);
    if(offset< -14*3600000||offset>=36*3600000)return false;
    if(e.lessonId.startsWith('week-')&&!['revoke','check'].includes(e.kind))return false;
    const keys=['id','at','practiceDate','lessonId','kind','step',...shapes[e.kind]];
    if(e.kind!=='revoke'&&validId(e.replaces))keys.push('replaces');
    if(!same(Object.keys(e).sort(),keys.sort()))return false;
    switch(e.kind){
      case 'check':return typeof e.checked==='boolean';
      case 'self':return ['done','review','ask','resolved','none'].includes(e.state);
      case 'proof':return ['field','desktop','solo','none'].includes(e.context);
      case 'cursor':return ['resume','pause','complete'].includes(e.outcome);
      case 'revoke':return validId(e.ref)&&e.ref!==e.id;
      case 'grade':return ['math','engineering'].includes(e.axis)&&valid(/^v1-0-[a-f0-9]{24}$/,e.variantId)&&
        ['numeric','choice','mixed'].includes(e.question)&&typeof e.hint==='boolean'&&typeof e.answerSeen==='boolean'&&
        ['wrong','guided','independent'].includes(e.result)&&!(e.result==='independent'&&(e.hint||e.answerSeen))&&
        (e.result==='wrong'?['unit','value','condition','time-origin','budget','boundary','evidence'].includes(e.error):e.error==='none');
    }
  }
  /** 采集端在本地课程保存后传入一个结构化事实。key 只在本机标识相同项目。
   * 未发出的连续改动折叠为末态。发过请求但未收到确认的记录保留原编号，后续变更指向它。
   * previousEvent 用于跨端自评、勾选、实践来源。仅接受当前空间投影过的有效原件。
   * 第五参数为业务变更日志的 32 位随机编号。传入时 true 还包括相同事件已经保存或无须写入，
   * 便于业务层安全移除已处理的日志。旧调用仍返回是否真的入队或变更队列。
   */
  async function capture(fact,key='',remove=false,previousEvent=null,eventJournalId=null){
    await ready;
    if(!db||!isBound(state)||typeof key!=='string'||key.length>180||
       eventJournalId!==null&&!validId(eventJournalId))return false;
    try{
      const item=structuredClone(fact),previousRemote=structuredClone(previousEvent),owner=state.deviceId;
      const written=await transact(s=>{
        if(!canCapture(s)||s.deviceId!==owner)return false;
        const queue=queueFor(s);
        if(eventJournalId&&s.processedFacts?.has(eventJournalId))return true;
        // 队列与已处理编号在同一事务提交。保留近期编号用于“已保存但未清日志”时的恢复。
        function recorded(changed=true){
          if(!eventJournalId)return changed;
          s.processedFacts??=new Set();
          s.processedFacts.add(eventJournalId);
          if(s.processedFacts.size>1024)s.processedFacts.delete(s.processedFacts.values().next().value);
          return true;
        }
        let old=key&&s.links.get(key);
        if(previousRemote&&!queue.some(row=>row.event.id===old?.id)){
          if(invalidDual(s))return false;
          const prior=s.dual?.facts?.get(previousRemote.id);
          if(remove&&!prior&&s.dual?.versions?.has('fact/'+previousRemote.id))return recorded(false);
          if(!prior||s.dual.blocked||!s.dual.write.includes('basic')||!allowed(previousRemote)||
             !['self','check','proof'].includes(prior.kind)||prior.lessonId!==item.lessonId||
             key!==prior.kind+':'+prior.lessonId||!remove&&prior.kind!==item.kind||
             prior.signature!==eventSignature(previousRemote)||queue.some(row=>row.event.ref===previousRemote.id))
            return false;
          old={id:previousRemote.id,signature:prior.signature};
        }
        if(remove&&!old)return recorded(false);
        const e=remove?{kind:'revoke',at:item.at,practiceDate:item.practiceDate,lessonId:item.lessonId,
          step:item.step,id:hex(),ref:old.id}:{...item,id:hex()};
        if(!allowed(e)||!remove&&('replaces' in item||item.kind==='revoke'||'id' in item))return false;
        const signature=eventSignature(e);
        if(old&&old.signature===signature)return recorded(false);
        // 仅合并尚未保留给网络发送的事件，否则响应可能已丢失而远端已有该事件。
        const pending=old&&queue.find(x=>x.event.id===old.id&&!x.reserved);
        const previous=pending?pending.previous:old;
        if(pending)queue.splice(queue.indexOf(pending),1);
        if(key)s.links.delete(key);
        if(!previous&&pending&&(remove||e.kind==='check'&&!e.checked||e.state==='none'||e.context==='none'))return recorded();
        if(previous){
          if(previous.signature===signature){s.links.set(key,previous);return recorded()}
          if(remove)e.ref=previous.id;
          else e.replaces=previous.id;
        }
        if(key&&!remove)s.links.set(key,{id:e.id,signature});
        queue.push({event:e,previous,reserved:false});
        s.fields=Object.keys(e);
        return recorded();
      });
      if(written)schedule(remove||item.kind==='grade'||item.outcome==='complete'?120:1100);
      return !!written;
    }catch{return storageError()}
  }
  /** 判题器修订本地旧证据时按已记录关联键取回原事件。已发送或非成绩一律返回 null。 */
  function pendingGrade(key){
    if(!isBound(state)||!state.paired||typeof key!=='string'||!key.startsWith('grade:'))return null;
    const id=state.links.get(key)?.id;
    const entry=allEvents(state).find(row=>row.event.id===id)?.event;
    return entry?.kind==='grade'&&allowed(entry)?structuredClone(entry):null;
  }
  /** 更正或撤回另一台设备的已接收事实。原件必须与本机已核对的投影匹配。
   * 更正沿用练习时间和方向，变更集合只接受原事实类型的白名单字段。返回是否已持久入队。
   * 已保留的请求可能在中转生效，故保留事件链，并以新编号指向原事件。 */
  async function revise(event,changes){
    await ready;
    if(!db||!allowed(event)||event.kind==='revoke')return false;
    const owner=state.deviceId,prior=structuredClone(event),remove=changes===null;
    try{
      const written=await transact(s=>{
        const subject=s.dual?.facts?.get(prior.id);
        if(!subject||!s.dual.write.includes('basic')||s.dual.blocked||s.unbinding||!s.paired||
           !(s.enabled||s.paused)||s.deviceId!==owner||subject.signature!==eventSignature(prior)||
           subject.at!==prior.at||subject.practiceDate!==prior.practiceDate||subject.step!==prior.step||
           allEvents(s).some(({event:e})=>e.replaces===prior.id||e.ref===prior.id))return false;
        const id=hex(),e={...prior,id,replaces:prior.id};
        if(remove){
          const now=new Date(),local=new Date(+now+8*3600000);
          for(const k of shapes[prior.kind])delete e[k];
          delete e.replaces;
          Object.assign(e,{kind:'revoke',at:now.toISOString(),practiceDate:local.toISOString().slice(0,10),ref:prior.id});
        }else{
          for(const k of shapes[prior.kind])if(Object.hasOwn(changes,k))e[k]=changes[k];
          if(e.axis!==prior.axis||eventSignature(e)===subject.signature)return false;
        }
        if(!allowed(e))return false;
        for(const [k,link] of s.links)if(link.id===prior.id){
          if(remove)s.links.delete(k);
          else s.links.set(k,{id,signature:eventSignature(e)});
        }
        s.fields=Object.keys(e);
        queueFor(s).push({event:e,reserved:false});
        return true;
      });
      if(written)schedule(120);
      return !!written;
    }catch{return storageError()}
  }
  /** 两版请求同用不可导出设备密钥，路径参与签名。网络重试只复用业务编号。 */
  async function sign(s,route,op,extra){
    if(!isBound(s)||!validId(s.deviceId)||s.privateKey?.extractable!==false)throw denied(403);
    const nonce=hex(),body=JSON.stringify({target,deviceId:s.deviceId,at:Date.now(),nonce,op,...extra});
    const bytes=new TextEncoder().encode('POST\n'+route+'\n'+body);
    const signature=base64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},s.privateKey,bytes));
    return {nonce,body,signature};
  }
  const send=(route,{body,signature},signal)=>fetch(origin+route,{
    method:'POST',body,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,
    headers:{'Content-Type':'application/json','X-River-Signature':signature}
  });
  // 只有中转已开放的固定路径可参与签名。配对凭据仅在本次请求内存在，不进队列、错误或网址。
  const routes=Object.freeze({
    pair:'/v2/pair',authorize:'/v2/device/scopes',unbind:'/v2/device/unbind',purge:'/v2/privacy/delete',
    capabilities:'/v2/sync/capabilities',snapshot:'/v2/sync/snapshot',pull:'/v2/sync/pull',push:'/v2/sync/push',
    cognSettings:'/v2/cognition/settings',cognSubmit:'/v2/cognition/submissions',
    cognChanges:'/v2/cognition/changes',cognWithdraw:'/v2/cognition/withdraw',cognDelete:'/v2/cognition/delete'
  });
  function retryDelay(response){
    const h=response.headers.get('Retry-After');
    if(!h)return 0;
    const delay=/^\d+$/.test(h)?Number(h)*1000:Date.parse(h)-Date.now();
    return Number.isFinite(delay)?Math.min(86400000,Math.max(0,delay)):0;
  }
  async function cloudRequest(s,op,extra,signal,guard){
    const route=routes[op],packet=await sign(s,route,op,extra);
    await transact();
    if(state.deviceId!==s.deviceId||!isBound(state)||!guard()||signal.aborted)throw denied(0);
    const response=await send(route,packet,signal);
    if(response.status!==200){
      // Chrome 可能在收到响应头前断线，随后把同一个 POST 原样发第二次。
      // 中转拒绝重复的签名信封，但首份操作可能已提交。保持原业务 ID 和待发队列，
      // 交由现有退避流程重新验权、重新签名。撤销、未知错误及旧版 401 仍立即停止。
      if(response.status===401&&(['push','pull','snapshot'].includes(op)||op.startsWith('cogn'))){
        let failure;
        try{failure=await response.json()}catch{}
        if(failure?.ok===false&&failure.code==='NONCE_REUSED'&&Object.keys(failure).length===2)throw denied(0);
      }
      const err=denied(response.status);
      err.retryDelay=retryDelay(response);
      if(response.status===409)try{err.reset=(await response.json()).code==='RESET'}catch{}
      throw err;
    }
    const data=await response.json();
    if(data?.ok!==true||data.op!==op||data.version!==2||data.nonce!==packet.nonce||
       data.deviceId!==s.deviceId||data.target!==target||signal.aborted)throw denied(0);
    return data;
  }
  async function control(s,op,extra){
    const cancel=new AbortController(),alarm=setTimeout(()=>cancel.abort(),20000);
    try{return await cloudRequest(s,op,extra,cancel.signal,()=>op==='unbind'?state.unbinding:!state.unbinding)}
    finally{clearTimeout(alarm)}
  }
  /** 旧摘要通道始终使用 v1 原报文与严格的有序回执校验。 */
  async function request(s,op,extra={}){
    if(op==='probe'&&!valid(/^test-[a-f0-9]{12}$/,extra.probeId))throw denied(403);
    const packet=await sign(s,path,op,extra);
    if(op==='live'){
      await transact();
      if(!oldActive(state)||state.deviceId!==s.deviceId)throw denied(0);
    }
    const cancel=new AbortController();
    if(op==='live')controller=cancel;
    const alarm=setTimeout(()=>cancel.abort(),25000);
    try{
      const response=await send(path,packet,cancel.signal);
      if(response.status!==200)throw Object.assign(denied(response.status),{retryDelay:retryDelay(response)});
      const data=await response.json();
      if(data?.ok!==true)throw denied(0);
      if(op==='check'){
        if(!['setup','probe','live'].includes(data.mode)||data.target!==target)throw denied(403);
        return data.mode;
      }
      if(op==='unbind'){
        if(data.unbound!==true)throw denied(0);
        return true;
      }
      if(!Number.isSafeInteger(data.revision)||data.revision<1||!instant(data.updatedAt)||!valid(/^[0-9a-f]{40}$/,data.commit)||
        data.mode!==op||!same(data.accepted,(extra.events||[]).map(x=>x.id))||
        op==='probe'&&data.probeId!==extra.probeId)throw denied(0);
      return {revision:data.revision,updatedAt:data.updatedAt,commit:data.commit,mode:op};
    }finally{clearTimeout(alarm);if(controller===cancel)controller=null}
  }
  function denied(status){return Object.assign(new Error('response'),{status})}
  const stop=err=>err?.status>=400&&err.status<500&&err.status!==429;
  function reason(err){
    if([401,403,404,409].includes(err?.status))return '请先核对授权、私有状态、设备和目标，再重新验证配对。';
    if(stop(err))return '请求未通过校验，自动发送已暂停。请核对版本后重新验证配对。';
    if(err?.status===429)return '服务暂时限流，待发内容留在本机。';
    return '未收到有效提交确认。请检查网络后重试，待发内容留在本机。';
  }
  function schedule(delay){
    clearTimeout(timer);
    if(!oldActive(state)||!state.queue.length)return;
    timer=setTimeout(()=>flush(false),Math.max(delay,state.retryAt-Date.now()));
  }
  async function exclusive(job){
    await ready;
    if(!db||!configured)return false;
    try{
      return await navigator.locks.request(storeName,async()=>{
        busy=true;problem='';
        try{
          await transact();
          if(!isBound(state))return false;
          return await job();
        }finally{busy=false;broadcast()}
      });
    }catch{return storageError()}
  }
  /** 在取出批次的同一事务中标记保留。确认后只清掉对应 ID，保留网络往返期间新增的操作。
   * 4xx 需重核设备和目标；网络故障与限流延迟重试，重新开页或主动重试不依赖旧定时器。
   */
  function flush(force=false){
    return exclusive(async()=>{
      const s=state;
      if(!oldActive(s))return false;
      if(!s.queue.length)return true;
      if(!force&&s.retryAt>Date.now()){schedule(500);return false}
      const events=await transact(t=>{
        if(!oldActive(t)||s.deviceId!==t.deviceId)return false;
        return t.queue.slice(0,20).map(row=>{row.reserved=true;return row.event});
      });
      if(!events?.length)return false;
      try{
        if(!events.every(allowed))throw denied(400);
        const ack=await request(s,'live',{events});
        const ids=new Set(events.map(e=>e.id));
        await transact(t=>{
          if(s.deviceId!==t.deviceId)return false;
          t.queue=t.queue.filter(row=>!ids.has(row.event.id));
          if(!t.last||ack.revision>=t.last.revision)t.last=ack;
          if(!t.cloud)t.mode='live';
          t.error='';t.attempts=t.retryAt=0;t.limited=false;
          delete t.probeId;delete t.probing;
        });
        schedule(220);
        return true;
      }catch(err){
        await transact(t=>{
          if(!active(t)||t.deviceId!==s.deviceId)return false;
          t.error=reason(err);
          if(stop(err)){
            if(t.cloud)t.oldWriter=false;
            else{t.enabled=false;t.paused=true;t.mode=''}
            return;
          }
          t.limited=err.status===429;
          t.attempts=Math.min(t.attempts+1,9);
          t.retryAt=Date.now()+Math.max(err.retryDelay||0,err.status===429?60000:0,Math.min(900000,2500*2**t.attempts));
        });
        schedule(500);return false;
      }
    });
  }
  // 首次注册仅生成设备密钥，不联系服务。登记页通过用户控制的独立途径传递公钥。
  async function ensureKey(){
      if(state.deviceId)return true;
      try{
        const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
        const publicKey=base64(await crypto.subtle.exportKey('spki',keys.publicKey));
        await transact(s=>Object.assign(s,{deviceId:hex(),publicKey,privateKey:keys.privateKey}));
        return true;
      }catch{return issue('设备密钥生成或存储失败。请检查浏览器设置。')}
  }
  function register(){return exclusive(ensureKey)}
  /** 输入一次性票和设备类型。只持久化随机登记种子和不可导出设备密钥，丢回执重试沿用两者。
   * 必须同时通过公钥短指纹、登记编号、签名握手与权限上限核对。成功只表示登记完成。
   * 基础或私人内容要另外调用 RiverDual.authorize，不从票据推导任何授权。 */
  function pair(code,device){
    const ticket=typeof code==='string'?code.toUpperCase().replace(/[\s-]/g,''):'';
    if(!/^[A-Z2-7]{26}$/.test(ticket)||!['pc','android'].includes(device))
      return Promise.resolve(issue('请核对配对码的分组和设备类型。'));
    return exclusive(async()=>{
      if(!dual||state.unbinding||invalidDual(state)||state.cloud&&device!==state.deviceType)
        return issue('请在原设备和正确的同步环境核对配对。');
      if(!await ensureKey())return false;
      try{
        await transact(s=>{s.registrationSeed??=hex()});
        const s=state,{registrationSeed,publicKey}=s;
        // 使用随机种子区分每次成功登记。同一票重试得到同一编号，原票遗失改用新票则自动换号。
        const registrationId=await digestHex(new TextEncoder().encode('pair/'+registrationSeed+'/'+ticket),16);
        const spki=Uint8Array.from(atob(publicKey),x=>x.charCodeAt(0));
        const fingerprint=await digestHex(spki,6);
        const proof=await control(s,'pair',{ticket,device,publicKey,registrationId});
        if(proof.registrationId!==registrationId||proof.fingerprint!==fingerprint||
           !valid(/^[a-f0-9]{16}$/,proof.generation)||!Number.isSafeInteger(proof.scopeVersion)||proof.scopeVersion<1||
           !Array.isArray(proof.ceiling)||!proof.ceiling.includes('basic')||new Set(proof.ceiling).size!==proof.ceiling.length||
           proof.ceiling.some(k=>!['basic','draft','note','question'].includes(k)))throw denied(0);
        const caps=await control(s,'capabilities',{});
        if(caps.generation!==proof.generation||caps.scopeVersion!==proof.scopeVersion||caps.fingerprint!==fingerprint||
           !same(caps.ceiling,proof.ceiling)||!dual.handshake(caps))throw denied(0);
        const done=await transact(t=>{
          if(t.deviceId!==s.deviceId||t.registrationSeed!==registrationSeed||t.unbinding)return false;
          if(!t.cloud)t.oldWriter=!!(t.paired&&(t.enabled||t.paused)&&readyToSend(t));
          t.cloud=true;t.mode='cloud';t.paired=true;t.enabled=!t.paused;t.error='';
          t.fingerprint=fingerprint;t.ceiling=caps.ceiling;t.deviceType=device;t.summary=caps.summary;
          delete t.registrationSeed;
          t.dual??=dual.blank();
          dual.paired(t.dual,caps);
          return true;
        });
        return !!done;
      }catch(err){
        if([400,401,403,409,410,422].includes(err.status))
          return issue('配对未通过，请核对目标、设备类型、票据有效期和授权上限。');
        if(err.status===429)return issue('配对请求过多，请稍后重新输入原配对码。');
        return issue('尚未核对登记回执与设备指纹。请在本机重新输入原配对码重试。');
      }
    });
  }
  function check(){
    return exclusive(async()=>{
      if(!state.deviceId||state.unbinding||state.cloud)return false;
      try{
        const mode=await request(state,'check');
        if(state.last?.mode==='live'&&mode!=='live')throw denied(409);
        await transact(s=>{
          s.paired=true;s.mode=mode;s.error='';
          if(mode==='setup'){s.probeId='';if(s.enabled){s.enabled=false;s.paused=true}}
        });
        return true;
      }catch(err){
        await transact(s=>{
          if(s.enabled){s.enabled=false;s.paused=true}
          s.mode='';s.error=stop(err)?reason(err):'未确认设备授权，请核对网络后重试。';
        });
        return false;
      }
    });
  }
  function probe(){
    return exclusive(async()=>{
      if(!state.paired||state.unbinding||state.enabled||!['setup','probe'].includes(state.mode))
        return issue('仅可在本人配对后、正式写入前发送验通编号。');
      // 请求中断或响应丢失时可以原样重发编号，不能向界面误报成已验通。
      await transact(s=>{s.probing=s.probing||'test-'+hex(6)});
      const probeId=state.probing;
      try{
        const ack=await request(state,'probe',{probeId});
        await transact(s=>{
          s.probeId=probeId;delete s.probing;
          s.last=ack;s.mode='probe';s.error='';
        });
        return true;
      }catch(err){
        await transact(s=>{s.error=reason(err);if(stop(err))s.mode=''});
        return false;
      }
    });
  }
  const previewIds=s=>({v1:allEvents(s).map(row=>row.event.id),v2:invalidDual(s)?[]:(s.dual?.queue||[]).map(row=>row.id)});
  /** 只预览已经授权过、在关闭基础发送时尚未确认的事实。绝不扫描未授权历史。 */
  async function held(){
    await ready;
    if(!db)return [];
    try{
      await transact();
      if(!isBound(state)||!state.cloud||invalidDual(state))return [];
      const rows=state.dual.held.map(x=>x.event);
      inspectedHeld=rows.map(x=>x.id);
      return structuredClone(rows);
    }catch{storageError();return []}
  }
  /** 接受刚刚核对的整组事件编号。重用原事件及编号，避免丢回执后重复记分。 */
  function release(ids){
    return exclusive(async()=>!!await transact(s=>{
      if(!cloudWrite(s)||!active(s)||!s.dual.held.length)return false;
      const now=s.dual.held.map(x=>x.event.id);
      if(!same(now,inspectedHeld)||!same(now,ids))return issue('暂存事实已变化，请重新核对。');
      s.dual.events.unshift(...s.dual.held);s.dual.held=[];s.dual.stamp++;inspectedHeld=null;
      return true;
    }));
  }
  async function preview(){
    await ready;
    if(!db)return [];
    try{
      await transact();
      inspected=previewIds(state);
      const rows=structuredClone(allEvents(state).map(row=>row.event));
      // 原界面只读取事件数组。新增元数据不暴露任何草稿、笔记或疑问正文。
      if(state.dual&&!invalidDual(state))rows.dual=state.dual.queue.map(({id,key,scope})=>({id,key,scope}));
      return rows;
    }catch{storageError();return []}
  }
  // 恢复时校验预览的事件列表。另一页新增记录，或者同一记录发生替换，均需重新确认。
  function enable(ids){
    return exclusive(async()=>{
      const ok=await transact(s=>{
        if(!s.paired||s.unbinding||!readyToSend(s))
          return issue('请先核对设备与测试编号，再开启正式同步。');
        if(s.paused||allEvents(s).length||s.dual?.queue?.length){
          const now=previewIds(s);
          if(!same(now,inspected)||ids&&!same(ids,now.v1))return issue('待发记录已变动，请重新预览后确认恢复。');
        }
        s.attempts=s.retryAt=0;s.limited=false;s.error='';s.enabled=true;s.paused=false;
        return true;
      });
      if(ok){inspected=null;schedule(30)}
      return !!ok;
    });
  }
  // 暂停不排在网络锁后。已到达服务的请求可能仍然生效，恢复后沿用事件编号确认。
  async function pause(){
    await ready;
    if(!db)return false;
    try{
      const result=await transact(s=>{
        if(!s.enabled)return false;
        s.enabled=false;s.paused=true;return true;
      });
      inspected=null;
      return !!result;
    }catch{return storageError()}
  }
  function discard(){
    return exclusive(async()=>{
      if(state.paired&&!state.unbinding)return issue('请先解绑设备。');
      await reset();
      return true;
    });
  }
  async function reset(){
    inspected=null;
    await transact(s=>{
      for(const k of Object.keys(s))delete s[k];
      Object.assign(s,blank());
    });
  }
  async function unbind(){
    await pause();
    return exclusive(async()=>{
      if(!state.deviceId)return false;
      await transact(s=>{s.unbinding=true;s.enabled=false;s.paused=true});
      try{
        if(state.cloud){
          const {generation,scopeVersion}=state.dual;
          if((await control(state,'unbind',{generation,scopeVersion})).unbound!==true)throw denied(0);
        }else await request(state,'unbind');
        await reset();return true;
      }catch{
        await transact(s=>{s.error='尚未确认解绑，已停止发送。请重试或由管理员撤销本设备。'});
        return false;
      }
    });
  }
  /** 在原数据库单记录中增加独立的接续区。仅交给双向模块一次，无私钥、无任意 URL 签名接口。
   * 预览、暂停、解绑与两版队列因此共享同一事务边界，旧版升级无需升库、重配或复制密钥。 */
  function connectDual(start){
    if(dual||typeof start!=='function')return;
    const current=()=>isBound(state)&&!invalidDual(state)?state.dual:undefined;
    async function post(op,extra,signal,guard){
      const s=state;
      if(!active(s)||!['capabilities','authorize','snapshot','pull','push','purge'].includes(op)||
         ['op','target','deviceId','at','nonce'].some(k=>Object.hasOwn(extra,k)))throw denied(403);
      return cloudRequest(s,op,extra,signal,()=>active(state)&&guard(current()));
    }
    async function edit(owner,change){
      if(!db||!validId(owner))return false;
      return transact(s=>{
        if(owner!==s.deviceId||s.unbinding||!s.paired||invalidDual(s))return false;
        if(!s.dual)s.dual=dual.blank();
        return change(s.dual,active(s),!!s.paused);
      });
    }
    dual=start({current,post,edit,hex,allowed,instant,eventSignature,damaged:()=>invalidDual(state),
      lock:fn=>navigator.locks.request(storeName+'.dual',async()=>{await transact();return fn()})});
  }
  /** 认知课仅复用已配对设备的签名和网络约束。接入函数只能注册一次。
   * current() 给出本机分区及当前是否可联网，不授予任何认知课范围。
   * post(owner,op,payload,signal,guard) 只返回本次业务回执；签名前和实际发送前均核对
   * 配对、暂停、解绑与请求所属分区，防止旧页或旧设备将待发内容送往新账户。
   */
  let cognitionConnected=false;
  function connectCognition(start){
    if(cognitionConnected||typeof start!=='function')return;
    cognitionConnected=true;
    function current(){
      const s=state,d=s.dual;
      if(!db||!isBound(s)||!s.paired||!s.cloud||invalidDual(s)||!validId(s.deviceId)||
         !valid(/^[a-f0-9]{16}$/,d?.generation)||!Number.isSafeInteger(d.scopeVersion)||d.scopeVersion<1)
        return {owner:'',active:false};
      return {owner:[origin,target,s.deviceId,d.generation].join('/'),active:!!active(s)&&!d.blocked};
    }
    async function post(owner,op,payload,signal,guard){
      const s=state;
      if(!['cognSettings','cognSubmit','cognChanges','cognWithdraw','cognDelete'].includes(op)||
         !owner||owner!==current().owner||!current().active)throw denied(403);
      const {generation,scopeVersion}=s.dual;
      const live=()=>current().active&&current().owner===owner&&state.dual.scopeVersion===scopeVersion&&guard();
      const response=await cloudRequest(s,op,{generation,scopeVersion,payload},signal,live);
      if(!live()||response.generation!==generation||response.scopeVersion!==scopeVersion)throw denied(0);
      return response.result;
    }
    start({current,post});
  }
  window.RiverSync=Object.freeze({ready,status,register,pair,held,release,check,probe,enable,pause,unbind,discard,preview,capture,pendingGrade,
    connectCognition,
    retry:()=>state.cloud&&!state.queue.length?window.RiverDual.retry():flush(true),connectDual,revoke:event=>revise(event,null),correct:revise,
    link:key=>isBound(state)&&state.paired?state.links.get(key)?.id||null:null});
})();
