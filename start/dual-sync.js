/* 双向续学。与摘要共用已登记设备，业务数据、版本和回执各自独立。
 * 本模块没有自行开户或读取本机旧档的逻辑。首次授权只能由管理页明确调用。
 * IndexedDB 中的接续区和旧待发箱在同一事务内变化，网络只在锁内运行。
 */
(()=>{
  'use strict';
  const sync=window.RiverSync;
  if(window.RiverDual||!sync?.connectDual)return;
  sync.connectDual(({current,post,edit,hex,allowed,instant,eventSignature,lock,damaged})=>{
    const R=window.RiverResume,scopes=['basic','draft','note','question'],listeners=new Set();
    const num=n=>Number.isSafeInteger(n)&&n>=0;
    const id=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
    const check=ok=>{if(!ok)throw new Error('protocol')};
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const sorted=a=>scopes.filter(k=>a.includes(k));
    const validScopes=a=>Array.isArray(a)&&a.length===sorted(a).length&&a.every(k=>scopes.includes(k));
    const grants=x=>validScopes(x?.read)&&validScopes(x.write)&&x.write.every(k=>x.read.includes(k))&&
      (!x.read.length||x.read.includes('basic'));
    const match=(a,b)=>same(sorted(a.read),sorted(b.read))&&same(sorted(a.write),sorted(b.write));
    const category=k=>k.startsWith('fact/')?'basic':R.scope(k);
    const valid=(key,value)=>typeof key==='string'&&!key.startsWith('fact/')&&scopes.includes(category(key))&&
      R.valid(key,value);
    // 扩展使用独立业务键，旧版写入 read/<id> 与 lab/filter 时不会覆盖新版本的段落和完整实验。
    const extension=key=>key.startsWith('reader/')||key==='window/filter'||/^seen\/[^/]+\/[^/]+\/\d+\/day$/.test(key);
    const sendable=(d,x)=>d.readerVersion===1||!extension(x.key);
    const pendingReader=d=>d.readerVersion===1?0:d.queue.filter(x=>extension(x.key)).length;
    const supportsReader=()=>R?.valid('reader/course-1-1',null)&&R.valid('window/filter',null);
    // 只保存必要的追溯信息，传输队列之外不保留已发送正文。active 与读/写授权独立。
    const blank=()=>({
      schema:2,stamp:0,epoch:0,read:[],write:[],tokens:{},queue:[],events:[],held:[],conflicts:new Map(),facts:new Map(),
      versions:new Map(),confirmed:new Map(),exposure:new Map(),edits:new Map(),
      cursor:null,generation:'',scopeVersion:0,blocked:false,
      attempts:0,retryAt:0,pollAt:0,privateAvailable:null,supported:null,error:''
    });
    let timer,busy=false,flight,localError='',seen='',observed=false,managing=0;
    const ready=sync.ready.then(()=>{
      observed=true;
      changed();
      // 先交还控制权，留给业务层补偿上一次“本机已存、尚未入队”的操作。
      wake();
    });
    const device=()=>sync.status().deviceId;
    const active=()=>sync.status().enabled;
    /** 管理面板的只读副本。最后发送确认、最近接收记录、未决冲突相互独立。 */
    function status(){
      const d=current()||blank(),s=sync.status();
      return structuredClone({
        enabled:d.read.includes('basic')&&!d.blocked,paused:s.paused,deviceId:s.deviceId,blocked:d.blocked,
        readerVersion:d.readerVersion||0,readerPending:pendingReader(d),
        controlPending:!!d.controlPending,snapshot:!!(d.read.length&&(d.snapshot||d.cursor===null)),
        read:d.read,write:d.write,scopes:d.write,privateAvailable:d.privateAvailable,supported:d.supported,
        purgeable:(d.ever||[]).filter(k=>k!=='basic'&&!d.read.includes(k)),pending:d.queue.length,conflicts:Array.from(d.conflicts.values()),last:d.last||null,
        received:d.received||null,cursor:d.cursor,busy,error:damaged()?'本机接续记录版本异常，请保留记录并核对版本。':localError||d.error||'',scopeVersion:d.scopeVersion
      });
    }
    function emit(){
      for(const fn of listeners)try{fn(status())}catch{/* 单个页面异常不影响队列。 */}
      document.dispatchEvent(new Event('river-dual-change'));
    }
    const issue=text=>{localError=text;emit();return false};
    const failed=()=>issue('本机同步记录写入失败，请保留原稿并检查浏览器空间。');
    function changed(){
      if(!observed)return;
      const s=sync.status(),d=current();
      if(flight&&(!s.enabled||s.deviceId!==flight.owner||flight.epoch!==d?.epoch))flight.abort();
      const key=[s.deviceId,s.enabled,s.paused,s.unbinding,d?.stamp,s.last?.revision,s.cloudPending].join('|');
      if(seen===key)return;
      const resume=s.enabled&&(!seen||seen.split('|')[1]!=='true');
      seen=key;emit();
      if(resume)wake();else plan();
    }
    const mutate=(owner,fn)=>edit(owner,(d,on,paused)=>{
      const result=fn(d,on,paused);
      if(result!==false)d.stamp++;
      return result;
    });
    /** 本机保存时取此令牌写入业务变更日志。仅同设备、同一份仍有效的写授权可补发。
     * 暂停同步仍然允许记录，撤权、目标改变、解绑后返回空串。 */
    function owner(key){
      const s=sync.status(),d=current();
      if(!d||!s.available||!s.paired||s.unbinding||!(s.enabled||s.paused)||d.blocked||
         typeof key!=='string'||key.startsWith('fact/'))return '';
      return d.tokens[category(key)]||'';
    }
    function enqueue(d,key,value,version){
      const scope=category(key),at=new Date().toISOString(),conflict=d.conflicts.get(key);
      // 同一变式“已看答案”包含“已看提示”。重复打开、离线旧副本均不能降低曝光级别。
      if(key.startsWith('seen/')){
        d.exposure??=new Map();
        if((d.exposure.get(key)||0)>=value)return true;
        const local=d.queue.find(x=>x.key===key&&!x.reserved);
        if(local&&local.value>value)return true;
      }
      if(conflict){
        conflict.local={...conflict.local,value,at};
        return true;
      }
      // 一个对象最多一条已占用请求和一条后继修改。绝不改变已经签过名的请求内容。
      const prev=d.queue.find(x=>x.key===key&&!x.reserved);
      if(prev)d.queue.splice(d.queue.indexOf(prev),1);
      const prior=d.queue.find(x=>x.key===key);
      if(prior&&(same(prior.value,value)||key.startsWith('seen/')&&prior.value>value))return true;
      const base=version??prev?.base??Math.max(d.versions.get(key)||0,d.confirmed.get(key)||0);
      d.queue.push({id:hex(),scope,key,value,base,at,reserved:false,due:Date.now()+650});
      return true;
    }
    /** 由业务层在本机提交后调用。null 表示墓碑。返回 true 才能清除相应补偿日志。
     * token 来自原保存时的授权，edit 是本次本机操作的随机标识，仅在本机用于幂等补偿。
     * 未授权时既不复制正文也不产生任何排队状态。 */
    async function put(key,value,token=owner(key),edit){
      if(!token||token!==owner(key))return false;
      try{
        if(!valid(key,value)||edit!==undefined&&(typeof edit!=='string'||!edit||edit.length>128))return false;
        const copy=structuredClone(value),who=device();
        return !!await mutate(who,(d,on,paused)=>{
          if(!(on||paused)||d.blocked||d.tokens[category(key)]!==token)return false;
          // 入队和记录最近已接手的操作必须同事务。即使中转已确认、页面刚好在清日志前退出，
          // 下一次启动也不会以新编号重复推送上一份编辑。
          d.edits??=new Map();
          if(edit!==undefined&&d.edits.get(key)===edit)return true;
          const saved=enqueue(d,key,copy);
          if(saved&&edit!==undefined)d.edits.set(key,edit);
          return saved;
        });
      }catch{return failed()}
    }
    // 变更授权时先在本机缩小范围，撤销令牌、清掉已停用的正文和比较缓存。
    // 即使网络断开或旧的慢响应刚刚到达，也不会把已关闭的范围重新加回来。
    function restrict(d,read,write){
      for(const k of scopes)if(!write.includes(k))delete d.tokens[k];
      d.read=sorted(read);d.write=sorted(write);
      d.queue=d.queue.filter(x=>write.includes(x.scope));
      if(d.edits)for(const key of d.edits.keys())if(!write.includes(category(key)))d.edits.delete(key);
      if(!write.includes('basic')&&d.events.length){
        d.held.push(...d.events);
        d.events=[];
      }
      for(const key of d.conflicts.keys())if(!write.includes(category(key)))d.conflicts.delete(key);
      for(const table of [d.versions,d.confirmed])for(const key of table.keys())
        if(!read.includes(category(key)))table.delete(key);
      if(!read.includes('basic')){d.facts.clear();d.exposure?.clear()}
      for(const k of ['last','received'])if(d[k]&&!read.includes(category(d[k].key)))delete d[k];
    }
    function capabilities(data){
      check(num(data.maxBatch)&&data.maxBatch>0&&data.maxBatch<=20&&num(data.maxPage)&&data.maxPage>0&&
        data.maxPage<=50&&typeof data.privateAvailable==='boolean');
    }
    const summaryState=x=>['off','audit','pending','live','blocked'].includes(x);
    /** 票据只限定用户可以申请的范围。握手与授权严格分开，尤其不能从旧服务认领正文权限。 */
    function handshake(data){
      capabilities(data);
      return grants(data)&&summaryState(data.summary)&&validScopes(data.ceiling)&&
        data.read.every(k=>data.ceiling.includes(k));
    }
    function paired(d,data){
      const read=d.read.filter(k=>data.read.includes(k)),write=d.write.filter(k=>data.write.includes(k));
      restrict(d,read,write);
      configure(d,data);d.epoch++;
      d.controlPending=!match(d,data);
    }
    function configure(d,data){
      d.scopeVersion=data.scopeVersion;d.generation=data.generation;d.supported=true;
      d.readerVersion=data.readerVersion===1&&supportsReader()?1:0;
      d.readerCheckAt=Date.now()+300000;
      if(summaryState(data.summary))d.summary=data.summary;
      d.maxBatch=data.maxBatch;d.limit=Math.min(20,data.maxPage);d.privateAvailable=data.privateAvailable;
      d.snapshot=true;d.reset=false;d.pollAt=0;d.blocked=false;d.retryAt=d.attempts=0;d.error='';
    }
    const live=(ctx,d=current())=>!!d&&device()===ctx.owner&&d.epoch===ctx.epoch&&active();
    const guarded=(ctx,fn)=>mutate(ctx.owner,(d,on)=>on&&ctx.epoch===d.epoch?fn(d):false);
    async function call(ctx,op,payload={},settings=current()){
      check(live(ctx));
      const request=new AbortController();
      flight=Object.assign(request,{owner:ctx.owner,epoch:ctx.epoch});
      const timeout=setTimeout(()=>request.abort(),20000);
      try{
        const extra=op==='capabilities'?{}:{generation:settings.generation,scopeVersion:settings.scopeVersion,...payload};
        // 能力位进入原始签名正文。旧事实的严格字段集合不变。服务回退时重新协商，不清未发记录。
        if(settings?.readerVersion===1&&(op==='snapshot'||op==='pull'||
           op==='push'&&payload.operations?.some(x=>extension(x.objectKey))))extra.readerVersion=1;
        const data=await post(op,extra,request.signal,d=>live(ctx,d));
        check(!request.signal.aborted&&live(ctx)&&grants(data)&&num(data.scopeVersion)&&data.scopeVersion>=1&&
          typeof data.generation==='string'&&/^[0-9a-f]{16}$/.test(data.generation));
        if(op==='capabilities'||op==='authorize')capabilities(data);
        const s=sync.status();
        if(s.cloud&&(op==='capabilities'||op==='authorize'))
          check(handshake(data)&&data.fingerprint===s.fingerprint&&same(sorted(data.ceiling),sorted(s.ceiling)));
        if(op!=='capabilities'){
          check(data.generation===settings.generation&&match(data,op==='authorize'?payload:settings));
          if(op==='authorize'||op==='purge')check(data.scopeVersion>=settings.scopeVersion);
          else check(data.scopeVersion===settings.scopeVersion);
        }
        return data;
      }catch(e){
        if(e.status===400&&settings?.readerVersion===1&&['snapshot','pull','push'].includes(op))e.reset=true;
        throw e;
      }finally{clearTimeout(timeout);if(flight===request)flight=null}
    }
    function fault(d,e){
      d.attempts=Math.min(9,d.attempts+1);d.limited=e?.status===429||!!e?.retryDelay;
      d.retryAt=Date.now()+Math.max(e?.retryDelay||0,e?.status===429&&!e?.retryDelay?60000:0,
        Math.min(900000,1400*2**d.attempts));
      if(e?.status===401||e?.status===403){
        d.blocked=true;d.error='设备授权已失效，请重新核对配对。未确认的记录仍在本机。';
      }else if(e?.status===404){
        d.supported=false;d.error='当前仅支持单向提交。已保存的接续记录等待中转升级。';
      }else if(e?.status===429)d.error='中转暂时限流，稍后自动重试。';
      else if(e?.reset){
        d.reset=true;d.error='接续版本已变化，将重新核对权限与完整进度。';
      }else d.error='未收到完整有效的接续确认。请检查网络，稍后自动重试。';
    }
    async function inLock(owner,fn){
      return lock(async()=>{
        if(!active()||device()!==owner)return false;
        const ctx={owner,epoch:current()?.epoch};
        busy=true;localError='';emit();
        try{return await fn(ctx)}
        catch(e){
          if(live(ctx))await guarded(ctx,d=>{fault(d,e);return true});
          return false;
        }finally{busy=false;emit();plan()}
      }).catch(failed);
    }
    /** 用户确认后才执行。既可传同读同写的范围数组，也可传 {read,write}。
     * mergeRows 仅接收界面预览过的基础记录。不扫描存储，不补传私人历史。
     * 返回 true 表示已确认授权，随后由调度器自动取快照，不代表接收完毕。 */
    async function authorize(scopesOrGrants,mergeRows=[]){
      await ready;
      if(!active())return issue('请先核对配对并开启或恢复原同步。');
      const requested=Array.isArray(scopesOrGrants)?{read:scopesOrGrants,write:scopesOrGrants}:scopesOrGrants;
      if(!grants(requested)||!Array.isArray(mergeRows)||mergeRows.some(r=>!requested.write.includes('basic')||
        !valid(r?.key,r.value)||category(r.key)!=='basic'))return issue('请核对接续范围和已预览的基础记录。');
      const target={read:sorted(requested.read),write:sorted(requested.write)},rows=structuredClone(mergeRows),who=device();
      const s=sync.status();
      if(s.cloud&&target.read.some(k=>!s.ceiling.includes(k)))return issue('此项超出当前设备授权上限，请先核对扩展配对码。');
      managing++;
      try{
        const epoch=await mutate(who,(d,on)=>{
          if(!on)return false;
          const read=d.read.filter(k=>target.read.includes(k)),write=d.write.filter(k=>target.write.includes(k));
          if(!match(d,{read,write})){
            restrict(d,read,write);
            d.controlPending=true;
          }
          d.error='';d.epoch++;return d.epoch;
        });
        if(!epoch)return false;
        return await inLock(who,async ctx=>{
          if(ctx.epoch!==epoch)return false;
          const caps=await call(ctx,'capabilities');
          if(!caps.privateAvailable&&target.read.some(k=>k!=='basic')){
            await guarded(ctx,d=>{d.privateAvailable=false;d.error='此中转暂不能安全保存私人正文，请只开启基础续学。'});
            return false;
          }
          const ack=await call(ctx,'authorize',target,caps);
          return !!await guarded(ctx,d=>{
            restrict(d,target.read,target.write);
            for(const k of target.write)d.tokens[k]??=hex();
            d.ever=sorted([...(d.ever||[]),...target.write]);configure(d,ack);d.controlPending=false;
            for(const r of rows)enqueue(d,r.key,r.value);
            return true;
          });
        });
      }catch{return failed()}
      finally{managing--;plan()}
    }
    /** 仅清理已经停用的私人范围，中转返回可核对的删除数。本机原稿始终由业务层持有。 */
    async function purge(scope){
      await ready;
      if(!scopes.slice(1).includes(scope)||!active()||!current())return false;
      return inLock(device(),async ctx=>{
        const d=current();
        if(d.blocked||d.controlPending||d.read.includes(scope)||!d.ever?.includes(scope)||!d.generation)return false;
        const data=await call(ctx,'purge',{scope});
        check(num(data.count));
        return guarded(ctx,t=>{t.scopeVersion=data.scopeVersion;t.ever=(t.ever||[]).filter(k=>k!==scope);t.snapshot=true;t.pollAt=0;t.error='';return {count:data.count}});
      });
    }
    /** 手动查询能力只读，不从服务器认领它所声称的任何额外权限。 */
    async function inspect(){
      await ready;
      const who=device();
      if(!active())return false;
      if(!current()&&!await mutate(who,()=>true))return false;
      return inLock(who,async ctx=>{
        const caps=await call(ctx,'capabilities');
        return guarded(ctx,d=>{
          d.supported=true;d.privateAvailable=caps.privateAvailable;
          if(summaryState(caps.summary))d.summary=caps.summary;
          if(!d.blocked&&!d.read.length)d.error='';
          return true;
        });
      });
    }
    /** 读协议每条逐个验证，未识别字段、来源、版本、越权文本均使整页作废。 */
    function decode(change,d){
      const {seq,objectKey:key,kind,version,value,deleted,source,deviceId,updatedAt,purge}=change;
      check(Object.keys(change).length===(purge===true?10:9)&&typeof key==='string'&&
        d.read.includes(category(key))&&num(seq)&&seq>0&&num(version)&&version>0&&id(deviceId)&&
        instant(updatedAt)&&['desktop','android','unknown'].includes(source)&&deleted===(value===null)&&
        (purge===undefined||purge===true&&deleted&&category(key)!=='basic'));
      check(!extension(key)||d.readerVersion===1);
      if(kind==='fact')check(version===1&&!deleted&&allowed(value)&&key==='fact/'+value.id);
      else check(valid(key,value)&&kind===R.kind(key));
      return {key,value,version,device:deviceId,at:updatedAt,local:deviceId===device(),
        label:source==='desktop'?'电脑':source==='android'?'手机':'',purge:purge===true};
    }
    function pageRows(data,d,after){
      check(num(data.cursor)&&data.cursor>=after&&typeof data.more==='boolean'&&Array.isArray(data.changes)&&
        data.count===data.changes.length&&data.count<=d.limit&&(!data.more||data.count>0));
      return data.changes.map(change=>{
        check(change.seq>after&&change.seq<=data.cursor);
        after=change.seq;
        return decode(change,d);
      });
    }
    // 保存可更正的事实引用，不另建第二条成绩流。撤回与替代记录都由业务层按原关系重算。
    function remember(d,e){
      if(e.ref||e.replaces)d.facts.delete(e.ref||e.replaces);
      if(e.kind!=='revoke')d.facts.set(e.id,{signature:eventSignature(e),at:e.at,
        practiceDate:e.practiceDate,step:e.step,kind:e.kind,lessonId:e.lessonId});
    }
    function applyRows(rows){
      if(!rows.length)return;
      const saved=R.apply(rows);
      check(saved!==false&&!saved?.then);
    }
    /** 在同一设备事务中检查待发状态，然后应用到业务存储，最后推进接收游标。
     * 中途崩溃最多重放上一页，业务层按 key/version 幂等。绝不跳过未应用的响应。 */
    async function activate(ctx,rows,cursor,snapshot){
      check(await guarded(ctx,d=>{
        check(num(cursor)&&(d.cursor===null||cursor>=d.cursor));
        if(snapshot)d.facts.clear();
        const pending=new Set(d.queue.map(x=>x.key)),deliver=[];
        for(const row of rows){
          const {key,value,version}=row,old=d.versions.get(key)||0;
          check(version>old||snapshot&&version===old);
          d.versions.set(key,version);
          if(key.startsWith('fact/'))remember(d,value);
          if(key.startsWith('seen/')){
            d.exposure??=new Map();
            check((d.exposure.get(key)||0)<=value);
            d.exposure.set(key,value);
          }
          const conflict=d.conflicts.get(key);
          // 本机未决编辑先保留。冲突比较版可随着远端继续编辑更新，不把两份拼在一起。
          if(conflict){
            if(conflict.remote.version<version)conflict.remote=row;
            continue;
          }
          if(pending.has(key)||version<(d.confirmed.get(key)||0))continue;
          if(!row.local&&(!snapshot||version!==old))d.received=summary(row);
          if(!snapshot||version!==old||key.startsWith('fact/'))deliver.push(row);
        }
        applyRows(deliver);
        d.cursor=cursor;d.snapshot=false;
        // 同源旧版有可能在降级期间推进普通游标。额外记录最后一次完整读取扩展的边界，
        // 新版再启动发现两者不一致时必须重新取快照，不能跳过被旧端过滤的序号。
        if(d.readerVersion===1)d.readerCursor=cursor;
        return true;
      }));
    }
    const summary=({key,version,label,at})=>({key,version,label,at});
    /** 固定上界和总数，先把各页校验完整再交付。断页后丢弃临时页，从最近检查点重取。 */
    async function snapshot(ctx){
      const d=current(),rows=[],keys=new Set(),tokens=new Set();
      let page=null,total,cursor,after=0;
      do{
        const data=await call(ctx,'snapshot',{page,limit:d.limit});
        const part=pageRows(data,d,after);
        if(!page){total=data.total;cursor=data.cursor}
        check(num(total)&&data.total===total&&cursor===data.cursor&&rows.length+part.length<=total);
        for(const row of part){check(!keys.has(row.key));keys.add(row.key);rows.push(row)}
        if(data.count)after=data.changes[data.count-1].seq;
        page=data.nextPage;
        if(data.more){
          check(rows.length<total&&typeof page==='string'&&page.length>0&&page.length<=256&&!tokens.has(page));
          tokens.add(page);
        }else check(page===null&&rows.length===total);
      }while(page!==null);
      await activate(ctx,rows,cursor,true);
    }
    async function pull(ctx){
      // 每次最多处理有限页，避免一个长期离线的页面长时间占用其它标签页的发送机会。
      for(let i=0;i<12;i++){
        const d=current(),{cursor,limit}=d;
        const data=await call(ctx,'pull',{cursor,limit});
        const rows=pageRows(data,d,cursor);
        check(data.nextPage===null&&(!data.more||data.cursor===data.changes.at(-1).seq));
        if(rows.length||data.cursor!==cursor)await activate(ctx,rows,data.cursor,false);
        if(!data.more)return false;
      }
      return true;
    }
    function operation(x){
      return {operationId:x.id,objectKey:x.key,kind:R.kind(x.key),baseVersion:x.base,value:x.value,deleted:x.value===null};
    }
    /** 新登记设备把原事实直接交给 D1。无 Git 接管也可继续，不触碰 v1 待发和摘要回执。
     * 校验整个有序回执后只移除对应 ID。遇到网络中断沿用事件编号，禁止重造成绩。 */
    async function pushFacts(ctx){
      const events=await guarded(ctx,d=>{
        check(d.write.includes('basic'));
        return d.events.slice(0,d.maxBatch).map(row=>{
          check(allowed(row.event));row.reserved=true;return row.event;
        });
      });
      check(events?.length);
      const ids=events.map(e=>e.id),ack=await call(ctx,'push',{events});
      check(same(ack.accepted,ids)&&summaryState(ack.summary));
      check(await guarded(ctx,d=>{
        check(same(ids,d.events.slice(0,ids.length).map(x=>x.event.id)));
        d.events.splice(0,ids.length);
        d.summary=ack.summary;
        d.submitted={count:ids.length,at:new Date().toISOString()};
        return true;
      }));
    }
    // 一次请求中同一对象只有一个版本。写入“已占用”后即便立刻崩溃，重试也不能改号、改值。
    async function reserve(ctx){
      return guarded(ctx,d=>{
        const keys=new Set(),ops=[];
        for(const x of d.queue){
          if(!sendable(d,x)||keys.has(x.key))continue;
          check(valid(x.key,x.value)&&num(x.base)&&id(x.id)&&x.scope===category(x.key)&&d.write.includes(x.scope));
          const op=operation(x);
          // 预留信封和标点的空间，按 UTF-8 字节数而非汉字数量分批。
          if(new TextEncoder().encode(JSON.stringify([...ops,op])).length>64000)break;
          x.reserved=true;keys.add(x.key);ops.push(op);
          if(ops.length===d.maxBatch)break;
        }
        check(ops.length>0);
        return ops;
      });
    }
    const localRow=(x,who)=>({key:x.key,value:x.value,version:x.base,device:who,label:'本机',at:x.at,local:true});
    async function push(ctx){
      const operations=await reserve(ctx);
      check(operations);
      const {results}=await call(ctx,'push',{operations});
      check(Array.isArray(results)&&results.length===operations.length);
      let rejected=false;
      for(const [i,r] of results.entries()){
        const op=operations[i];
        check(r.operationId===op.operationId&&num(r.version));
        if(r.status==='conflict'){
          const row=decode(r.current,current());
          check(row.key===op.objectKey&&row.version===r.version&&r.version>op.baseVersion);
        }else if(r.status==='rejected')rejected=true;
        else check(['accepted','duplicate'].includes(r.status)&&r.version===op.baseVersion+1);
      }
      check(await guarded(ctx,d=>{
        for(const [i,r] of results.entries()){
          if(r.status==='rejected')continue;
          const op=operations[i],index=d.queue.findIndex(x=>x.id===op.operationId),key=op.objectKey;
          check(index>=0&&same(operation(d.queue[index]),op));
          const [sent]=d.queue.splice(index,1);
          const next=d.queue.find(x=>x.key===key);
          if(r.status==='conflict'){
            const remote=decode(r.current,d),latest=next||sent;
            if(key.startsWith('seen/')){
              // 仅曝光级别有单调顺序。其它整组参数或私人正文不能套用此规则。
              if(latest.value>remote.value)enqueue(d,key,latest.value,r.version);
              else{
                if(next)d.queue.splice(d.queue.indexOf(next),1);
                if((d.versions.get(key)||0)>=r.version)applyRows([remote]);
              }
            }else if(!same(latest.value,remote.value)){
              d.conflicts.set(key,{key,local:localRow(latest,ctx.owner),remote});
              if(next)d.queue.splice(d.queue.indexOf(next),1);
            }else if(next)next.base=r.version;
            else if((d.versions.get(key)||0)>=r.version)applyRows([remote]);
          }else{
            // 上传确认只更新写基准，绝不把对象版本当作接收游标。
            d.confirmed.set(key,r.version);
            if(next)next.base=r.version;
            d.last={key,version:r.version,at:new Date().toISOString()};
            if(!next&&d.versions.get(key)===r.version)applyRows([localRow({...sent,base:r.version},ctx.owner)]);
          }
        }
        return true;
      }));
      return rejected;
    }
    /** 冲突的两份原稿仅在授权范围内可见。选择产生新操作，按对端最新版本重新核对。
     * copy 把本机原稿单独保存到本机副本区，然后采用另一端。 */
    function copies(){
      if(!device()||!sync.status().available)return [];
      const list=R.local('dual-copies-'+device());
      return Array.isArray(list)?structuredClone(list):[];
    }
    async function resolve(key,choice,remoteVersion,localAt){
      const who=device(),token=owner(key);
      if(!token||!['local','remote','copy'].includes(choice))return false;
      const shown=current()?.conflicts.get(key);
      if(!shown)return false;
      if(remoteVersion!==undefined&&shown.remote.version!==remoteVersion||
         localAt!==undefined&&shown.local.at!==localAt)return issue('两份修改已有变化，请重新核对。');
      try{
        return !!await mutate(who,d=>{
          const c=d.conflicts.get(key);
          if(!same(shown,c)||!c||d.tokens[category(key)]!==token||d.blocked)return false;
          if(choice==='copy'){
            const old=copies();old.push(c.local);
            R.local('dual-copies-'+who,old);check(same(copies(),old));
          }
          const chosen=choice==='local'?c.local:c.remote;
          if(choice!=='local')applyRows([chosen]);
          d.conflicts.delete(key);
          return enqueue(d,key,chosen.value,c.remote.version);
        });
      }catch{return failed()}
    }
    // 异常时只重新协商现有授权。服务器若额外给了权限，不能据此扩大本机收发范围。
    // 关闭时断网，恢复后先补交关闭决定，再开始业务请求。
    async function recover(ctx,probeOnly=false){
      const d=current();
      const closing=d.controlPending&&!d.read.length;
      let caps=await call(ctx,'capabilities');
      if(probeOnly&&caps.readerVersion!==1&&caps.generation===d.generation&&
         caps.scopeVersion===d.scopeVersion&&match(caps,d)){
        // 旧服务尚未升级，无需为探测一项新能力而重复下载全量历史。
        await guarded(ctx,t=>{t.readerCheckAt=Date.now()+300000});
        return;
      }
      if(d.controlPending){
        const wanted={read:d.read.filter(k=>caps.read.includes(k)),write:d.write.filter(k=>caps.write.includes(k))};
        if(!match(caps,wanted))caps=await call(ctx,'authorize',wanted,caps);
      }
      const excess=caps.read.some(k=>!d.read.includes(k))||caps.write.some(k=>!d.write.includes(k));
      await guarded(ctx,t=>{
        const read=t.read.filter(k=>caps.read.includes(k)),write=t.write.filter(k=>caps.write.includes(k));
        restrict(t,read,write);
        configure(t,caps);t.controlPending=false;
        if(excess||!closing&&!read.includes('basic')){
          t.blocked=true;t.error='设备授权范围已变化，请重新核对。';
        }
      });
    }
    let background=false,lastInput=Date.now();
    const eligible=d=>!!d&&active()&&!d.blocked&&!managing&&(d.controlPending||d.read.includes('basic'));
    const hidden=()=>background||document.visibilityState==='hidden';
    const due=d=>Math.max(d.retryAt,Math.min(d.pollAt,d.queue.find(x=>sendable(d,x))?.due??Infinity,d.events.length?0:Infinity));
    // 活跃时加入抖动，避免同一时刻打开的两台设备持续抢占同一个请求窗口。
    // 已经闲置的页面逐步减少空读。显式操作、切回前台仍可提前唤醒。
    const interval=()=>{
      const idle=Date.now()-lastInput;
      return idle>=300000?90000:idle>=60000?30000:5000+Math.floor(Math.random()*3000);
    };
    // 多个入口共用唯一计时器。定时任务在 Web Lock 内重读持久时间，避免每个标签都轮询。
    function plan(){
      clearTimeout(timer);
      const d=current();
      if(!observed||busy||hidden()||!eligible(d)||navigator.onLine===false)return;
      timer=setTimeout(()=>run(),Math.max(20,due(d)-Date.now()));
    }
    function wake(){
      clearTimeout(timer);
      lastInput=Date.now();
      if(!eligible(current())||hidden()||navigator.onLine===false)return;
      timer=setTimeout(()=>run('wake'),80);
    }
    async function run(reason='timer'){
      await ready;
      if(!eligible(current())||reason!=='manual'&&navigator.onLine===false)return false;
      return inLock(device(),async ctx=>{
        let d=current();
        if(!eligible(d))return false;
        if(reason==='timer'&&(hidden()||due(d)>Date.now()))return false;
        if(reason!=='manual'&&d.limited&&d.retryAt>Date.now())return false;
        if(reason==='wake'&&d.polled&&Date.now()-d.polled<120&&!d.queue.length)return true;
        // 从旧客户端升级或衔接刚升级的服务时，先补回原先过滤掉的记录。服务没有扩展能力时
        // 只暂存扩展，普通断点与成绩正常传递，不因一条未支持的记录高频重试。
        const negotiate=d.readerVersion===undefined||
          d.readerVersion===1&&(!supportsReader()||!d.snapshot&&d.readerCursor!==d.cursor);
        if(d.controlPending||d.reset||d.supported===false||negotiate)await recover(ctx);
        else if(d.readerVersion===0&&supportsReader()&&
          (Date.now()>=d.readerCheckAt||reason==='manual'&&pendingReader(d)))await recover(ctx,true);
        d=current();
        if(!eligible(d))return !d.blocked&&!d.read.length;
        if(d.snapshot||d.cursor===null)await snapshot(ctx);
        if(current().events.length)await pushFacts(ctx);
        let rejected=false;
        if(current().queue.some(x=>sendable(current(),x)))rejected=await push(ctx);
        const more=await pull(ctx);
        return guarded(ctx,t=>{
          t.polled=Date.now();t.pollAt=t.polled+(more?50:interval());
          if(rejected){
            t.error='中转未接收部分记录。原稿和待发内容仍在本机，请核对权限与版本。';
            t.retryAt=t.polled+60000;
          }else{
            t.error='';t.retryAt=t.attempts=0;t.limited=false;t.supported=true;
          }
          return true;
        }).then(ok=>!!ok&&!rejected);
      });
    }
    function suspend(){
      clearTimeout(timer);
      if(!busy&&eligible(current())&&current().queue.length)run('background');
    }
    document.addEventListener('visibilitychange',()=>hidden()?suspend():wake());
    document.addEventListener('river-native-pause',()=>{background=true;suspend()});
    document.addEventListener('river-native-resume',()=>{background=false;wake()});
    window.addEventListener('pagehide',suspend);
    for(const event of ['online','pageshow','focus'])window.addEventListener(event,wake);
    for(const event of ['pointerdown','keydown','input','scroll'])document.addEventListener(event,()=>{
      if(Date.now()-lastInput>=60000)wake();
      lastInput=Date.now();
    },{passive:true,capture:true});
    window.addEventListener('offline',()=>clearTimeout(timer));
    window.RiverDual=Object.freeze({ready,status,owner,canWrite:key=>!!owner(key),put,authorize,purge,resolve,copies,
      retry:()=>run('manual'),capabilities:inspect,
      subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
    });
    return {changed,blank,handshake,paired};
  });
})();
