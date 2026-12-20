/* 私有进度的持久待发箱。与课程自己的存储隔离，绝不遍历或导入旧资料。
 * 仅用户主动配对、联调、开启或解绑时操作身份。自动发送只认本机已启用的设备。
 * IndexedDB 事务串行修改状态，Web Locks 串行网络操作，跨页只广播“请重读”。
 */
(()=>{
  'use strict';
  const {origin,target}=window.RiverSyncConfig||{};
  const storeName='river.private.progress.v1',path='/v1/progress';
  const hex=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  const base64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const valid=(pattern,x)=>typeof x==='string'&&pattern.test(x);
  const validId=x=>valid(/^[a-f0-9]{32}$/,x);
  const instant=x=>valid(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,x)&&
    Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
  const broadcast=()=>document.dispatchEvent(new Event('river-sync-change'));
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
  let db,channel,state=blank(),busy=false,problem='',timer,controller,inspected;
  const readyToSend=s=>s.mode==='live'||s.mode==='probe'&&valid(/^test-[a-f0-9]{12}$/,s.probeId);
  const active=s=>s.paired===true&&s.enabled===true&&!s.paused&&!s.unbinding&&isBound(s)&&readyToSend(s);
  function status(){
    const s=state,ok=configured&&!!db&&isBound(s);
    return {
      configured,available:ok,enabled:ok&&active(s),paused:!!s.paused,paired:!!s.paired,
      pending:s.queue.length,deviceId:s.deviceId||'',mode:s.mode||'',unbinding:!!s.unbinding,
      registration:s.deviceId?{deviceId:s.deviceId,publicKey:s.publicKey,target:s.target}:null,
      last:s.last?{...s.last}:null,fields:s.fields.slice(),busy,probeId:s.probeId||'',
      error:!isBound(s)?'服务目标已变化。已停止发送，请恢复原配置并核对。':problem||s.error||''
    };
  }
  function notify(s){
    state=s;
    if(!active(s)){clearTimeout(timer);controller?.abort()}
    broadcast();
  }
  // 单条状态含不可导出密钥、本地业务标识与事件队列。只在事务提交成功后通知其它页面。
  function transact(change){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('device',change?'readwrite':'readonly');
      const store=tx.objectStore('device'),req=store.get('current');
      let next,result;
      req.onsuccess=()=>{
        try{
          next=req.result||blank();
          if(!Array.isArray(next.queue)||!Array.isArray(next.fields)||!(next.links instanceof Map)){
            tx.abort();return;
          }
          if(change&&isBound(next)){
            result=change(next);
            if(result!==false)store.put(next,'current');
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
      channel=new BroadcastChannel(storeName);
      channel.onmessage=()=>transact().then(()=>schedule(900)).catch(storageError);
      await transact();
      window.addEventListener('online',()=>{if(active(state)&&state.queue.length)flush(!state.limited)});
      window.addEventListener('pageshow',()=>transact().then(()=>schedule(500)).catch(storageError));
      if(active(state)&&state.queue.length&&!state.limited)setTimeout(()=>flush(true),550);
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
   * 返回是否真的入队或变更队列，不向课程抛出网络错误。
   */
  async function capture(fact,key='',remove=false){
    await ready;
    if(!db||!isBound(state)||typeof key!=='string'||key.length>180)return false;
    try{
      const item=structuredClone(fact);
      const written=await transact(s=>{
        if(s.paired!==true||!(s.enabled===true||s.paused===true)||s.unbinding)return false;
        const old=key&&s.links.get(key);
        if(remove&&!old)return false;
        const e=remove?{kind:'revoke',at:item.at,practiceDate:item.practiceDate,lessonId:item.lessonId,
          step:item.step,id:hex(),ref:old.id}:{...item,id:hex()};
        if(!allowed(e)||!remove&&('replaces' in item||item.kind==='revoke'||'id' in item))return false;
        const signature=JSON.stringify([e.kind,e.lessonId,e.kind==='cursor'?e.step:null,...shapes[e.kind].map(k=>e[k])]);
        if(old&&old.signature===signature)return false;
        // 仅合并尚未保留给网络发送的事件，否则响应可能已丢失而远端已有该事件。
        const pending=old&&s.queue.find(x=>x.event.id===old.id&&!x.reserved);
        const previous=pending?pending.previous:old;
        if(pending)s.queue.splice(s.queue.indexOf(pending),1);
        if(key)s.links.delete(key);
        if(!previous&&pending&&(remove||e.kind==='check'&&!e.checked||e.state==='none'||e.context==='none'))return true;
        if(previous){
          if(previous.signature===signature){s.links.set(key,previous);return true}
          if(remove)e.ref=previous.id;
          else e.replaces=previous.id;
        }
        if(key&&!remove)s.links.set(key,{id:e.id,signature});
        s.queue.push({event:e,previous,reserved:false});
        s.fields=Object.keys(e);
        return true;
      });
      if(written)schedule(remove||item.kind==='grade'||item.outcome==='complete'?120:1100);
      return !!written;
    }catch{return storageError()}
  }
  /** 每次调用签名使用独立随机数；自动重发只复用事件编号。绝不跟随重定向或附带站点身份。 */
  async function request(s,op,extra={}){
    if(!isBound(s)||!validId(s.deviceId)||s.privateKey?.extractable!==false||
       op==='probe'&&!valid(/^test-[a-f0-9]{12}$/,extra.probeId))throw denied(403);
    const message={target,deviceId:s.deviceId,at:Date.now(),nonce:hex(),op,...extra};
    const body=JSON.stringify(message);
    const bytes=new TextEncoder().encode('POST\n'+path+'\n'+body);
    const signature=base64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},s.privateKey,bytes));
    if(op==='live'){
      await transact();
      if(!active(state)||state.deviceId!==s.deviceId)throw denied(0);
    }
    const cancel=new AbortController();
    if(op==='live')controller=cancel;
    const alarm=setTimeout(()=>cancel.abort(),25000);
    try{
      const response=await fetch(origin+path,{method:'POST',body,credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'no-referrer',signal:cancel.signal,
        headers:{'Content-Type':'application/json','X-River-Signature':signature}});
      if(response.status!==200)throw denied(response.status);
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
    if(!active(state)||!state.queue.length)return;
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
      if(!active(s))return false;
      if(!s.queue.length)return true;
      if(!force&&s.retryAt>Date.now()){schedule(500);return false}
      const events=await transact(t=>{
        if(!active(t)||s.deviceId!==t.deviceId)return false;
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
          t.mode='live';t.error='';t.attempts=t.retryAt=0;t.limited=false;
          delete t.probeId;delete t.probing;
        });
        schedule(220);
        return true;
      }catch(err){
        await transact(t=>{
          if(!active(t)||t.deviceId!==s.deviceId)return false;
          t.error=reason(err);
          if(stop(err)){t.enabled=false;t.paused=true;t.mode='';return}
          t.limited=err.status===429;
          t.attempts=Math.min(t.attempts+1,9);
          t.retryAt=Date.now()+Math.max(err.status===429?60000:0,Math.min(900000,2500*2**t.attempts));
        });
        schedule(500);return false;
      }
    });
  }
  // 首次注册仅生成设备密钥，不联系服务。登记页通过用户控制的独立途径传递公钥。
  function register(){
    return exclusive(async()=>{
      if(state.deviceId)return true;
      try{
        const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
        const publicKey=base64(await crypto.subtle.exportKey('spki',keys.publicKey));
        await transact(s=>Object.assign(s,{deviceId:hex(),publicKey,privateKey:keys.privateKey}));
        return true;
      }catch{return issue('设备密钥生成或存储失败。请检查浏览器设置。')}
    });
  }
  function check(){
    return exclusive(async()=>{
      if(!state.deviceId||state.unbinding)return false;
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
  async function preview(){
    await ready;
    if(!db)return [];
    try{
      await transact();
      inspected=state.queue.map(row=>row.event.id);
      return structuredClone(state.queue.map(row=>row.event));
    }catch{storageError();return []}
  }
  // 恢复时校验预览的事件列表。另一页新增记录，或者同一记录发生替换，均需重新确认。
  function enable(ids){
    return exclusive(async()=>{
      const ok=await transact(s=>{
        if(!s.paired||s.unbinding||!readyToSend(s))
          return issue('请先核对设备与测试编号，再开启正式同步。');
        if(s.paused||s.queue.length){
          const now=s.queue.map(row=>row.event.id);
          if(!same(now,inspected)||ids&&!same(ids,now))return issue('待发记录已变动，请重新预览后确认恢复。');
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
        await request(state,'unbind');
        await reset();return true;
      }catch{
        await transact(s=>{s.error='尚未确认解绑，已停止发送。请重试或由管理员撤销本设备。'});
        return false;
      }
    });
  }
  window.RiverSync=Object.freeze({ready,status,register,check,probe,enable,pause,unbind,discard,preview,capture,retry:()=>flush(true)});
})();
