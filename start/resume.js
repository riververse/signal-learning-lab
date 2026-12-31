/* 统一续学状态。课程自身仍保留原存档，本层只保存用户实际操作的对象。
 * 同一个 localStorage 项同时容纳值和待入队标识，进程退出不会留下只有标记没有原稿的窗口。
 * 队列接手后只清同一次编辑的标识；所有网络行为由 dual-sync.js 独立管理。 */
(()=>{
  'use strict';
  if(window.RiverResume)return;
  const schema=window.RiverSchema,{valid}=schema;
  const mobile=/\/pocket\.html$/i.test(location.pathname);
  const cache=new Map(),listeners=new Set(),dirty=new Set();
  const now=()=>new Date().toISOString(),label=mobile?'手机':'电脑';
  let persistent=true,error='',timer,running=false,prepared=false,attached=false;
  const channel=()=>window.RiverDual, device=()=>window.RiverSync?.status().deviceId||'';
  const clone=x=>x==null?null:JSON.parse(JSON.stringify(x));
  function warn(){
    persistent=false;error='本机存储不可用。新改动只留在当前页面，请保留原稿并检查可用空间。';
    const alert=()=>{
      if(document.getElementById('river-storage-warning'))return;
      const el=document.createElement('div');el.id='river-storage-warning';el.setAttribute('role','alert');
      el.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483646;padding:12px 16px;background:#fff0d6;color:#643500;font-size:14px;text-align:center';
      el.textContent=error;document.body?.append(el);
    };
    if(document.body)alert();else document.addEventListener('DOMContentLoaded',alert,{once:true});
  }
  const parse=s=>{try{return JSON.parse(s)}catch{return null}};
  function read(k){
    if(dirty.has(k))return cache.get(k);
    try{return parse(localStorage.getItem(k))}catch{warn();return cache.get(k)}
  }
  function store(k,v){
    cache.set(k,v);
    try{
      if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));
      dirty.delete(k);return true;
    }catch{dirty.add(k);warn();return false}
  }
  // 在读入任何远端投影之前选择分区。服务器地址或目标变化时不搬迁旧对象、
  // 不抹去旧待发，回退后同一配置仍可重读自己的分区。未配置的首次使用保留原路径。
  function partition(){
    const {target,origin}=window.RiverSyncConfig||{};
    const name='river.local.v2/binding',old=read(name);
    if(!origin||!target)return old?'local-only/':'';
    if(!old||old.target===target&&!old.origin){
      if(!store(name,{target,origin}))return 'unavailable/';
      return '';
    }
    return old.target===target&&old.origin===origin?'':encodeURIComponent(origin)+'/'+target+'/';
  }
  const space=partition(),root=space?'river.space.v2/'+space:'river.resume.v2/';
  const prefs=space?'river.prefs.v2/'+space:'river.local.v2/';
  // 机内偏好、冲突副本等使用单独前缀。永不进入 entries 和联网扫描。
  function local(k,v){return arguments.length===1?clone(read(prefs+k)):store(prefs+k,clone(v))}
  function load(key){
    const r=cache.get(root+key);
    return r&&valid(key,r.value)?r:null;
  }
  const oldTrials=new Set();
  function scan(){
    try{
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i);
        if(!space&&k?.startsWith('river.trial.v1.')){
          const match=/^river\.trial\.v1\.(course-(?:[1-9]|1[0-2])-[1-6])\.(?:queueUs|workshop)$/.exec(k);
          if(match)oldTrials.add(match[1]);
          continue;
        }
        if(!k?.startsWith(root))continue;
        const row=read(k);
        if(row&&valid(k.slice(root.length),row.value))cache.set(k,row);
      }
    }catch{warn()}
  }
  scan();
  /** 旧版实验只写过原始档位值，没有编辑时间和设备信息。仅给原分区补齐缺项，
   * 现有断点、删除标记和待发送的编辑都优先。保留旧键供旧版回退。
   * 本机历史沿用首次授权时的预览合并路径，不伪造新操作、焦点或自动补传。
   * 启动时先迁移排队和选窗数值。工坊需等相应课件加载后再按真实档位表换算序号。 */
  function importTrial(id){
    if(!oldTrials.has(id))return;
    function prior(field){
      try{
        const raw=localStorage.getItem('river.trial.v1.'+id+'.'+field);
        if(raw&&raw.length<=240)return parse(raw);
      }catch{warn()}
    }
    const exists=key=>!!load(key)||read(root+key)!=null;
    function fill(key,value){
      if(!valid(key,value)||exists(key))return;
      store(root+key,{value,version:0,at:'',label,remote:false});
      announce([{key,value,local:true,version:0,at:'',label}]);
    }
    if(id==='course-1-1'&&!exists('lab/angle')){
      const queue=prior('queueUs');
      if([0,18,19].includes(queue))fill('lab/angle',{queue});
    }
    const steps=window.RiverWorkshops?.[id]?.steps,key='lab/work-'+id.slice(7);
    if(exists(key))return;
    const value=prior('workshop');
    if(!Number.isFinite(value)&&typeof value!=='string')return;
    // 原选窗题固定每 1 ms 采样。只在逐拍实验从未设置过时借用它作为起点。
    // 两点档仅在对照题中存在，不把它强制换算为其他点数。
    if(id==='course-4-2'&&!exists('lab/filter')){
      fill('window/filter',{version:1,points:value,period:1,step:1,paused:true});
    }
    if(!Array.isArray(steps))return;
    const step=steps.indexOf(value);
    if(step>=0)fill(key,{params:[],step});
    oldTrials.delete(id);
  }
  for(const id of oldTrials)importTrial(id);
  // 桌面一次载入所有档位表，手机延迟到打开对应课件。两端均不为迁移额外下载课程。
  if(oldTrials.size)document.addEventListener('DOMContentLoaded',()=>{
    for(const id of oldTrials)importTrial(id);
  },{once:true});
  const get=key=>clone(load(key)?.value);
  function meta(key){
    const r=load(key);
    return {version:r?.version||0,at:r?.at||'',device:r?.device||'',label:r?.label||'',remote:!!r?.remote};
  }
  function entries(prefix=''){
    const list=[];
    for(const [k,r] of cache)if(k.startsWith(root+prefix)&&r?.value!=null)list.push([k.slice(root.length),clone(r.value)]);
    return list;
  }
  function pending(){return Array.from(cache).filter(([k,r])=>k.startsWith(root)&&r?.token&&!dirty.has(k))}
  const status=()=>({persistent,pending:pending().length,error});
  function announce(rows){
    if(!rows.length)return;
    const event={keys:rows.map(r=>r.key),remote:rows.some(r=>!r.local),rows:clone(rows)};
    for(const fn of listeners)try{fn(event)}catch{console.warn('续学视图刷新失败，请重新打开该页。')}
  }
  const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)};
  function schedule(delay=180){
    if(!prepared||!pending().length)return;
    clearTimeout(timer);timer=setTimeout(flush,delay);
  }
  /** 将具有原始写授权的未完成操作送入 IndexedDB。换设备、撤权后不补录任何旧数据。 */
  async function flush(){
    if(running||!prepared||!channel()||window.RiverSync?.status().available===false)return;
    running=true;
    try{
      for(const [k,r] of pending()){
        const key=k.slice(root.length);
        if(dirty.has(k)||read(k)?.edit!==r.edit)continue;
        if(r.token===channel().owner(key)&&!await channel().put(key,clone(r.value),r.token,r.edit))continue;
        if(read(k)?.edit===r.edit){
          const saved={...r};delete saved.token;
          store(k,saved);
        }
      }
    }catch{error='断点已保存到本机，稍后重试。'}finally{running=false;schedule(1000)}
  }
  /** 只由主动操作调用。客户端的正式成绩继续由原 v1 队列产生。 */
  function set(key,value){
    if(!valid(key,value)||key.startsWith('fact/'))return false;
    const old=load(key);
    if(key.startsWith('seen/')&&old?.value>=value)return true;
    const token=channel()?.owner(key)||'';
    if(old&&!old.remote&&JSON.stringify(old.value)===JSON.stringify(value)&&key!=='focus'&&!dirty.has(root+key))return true;
    const row={value:clone(value),at:now(),device:device(),label,remote:false,version:old?.version||0};
    if(token){
      row.token=token;row.edit=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    }
    const saved=store(root+key,row);
    if(saved&&token)schedule();
    announce([{key,value,local:true,...meta(key)}]);return saved;
  }
  const focus=target=>set('focus',{target});
  function current(){
    const key=get('focus')?.target;
    if(!key)return null;
    // 保留旧入口。五点旧端回写不应取代新端已保存的九点实验。
    const source=key==='lab/filter'&&get('window/filter')?'window/filter':key;
    const a=meta('focus'),b=meta(source);
    return {key,value:get(source),meta:b.at>a.at?b:a};
  }
  function go(key){return (mobile?window.RiverMobile:window.RiverDesktop)?.open(key)}

  /** 事务已校验快照/增量边界。先校验整批对象再落地，任一持久化失败则不确认游标。
   * 失败只回滚本批写入，允许崩溃后按同一版本重放。保留未提交的原稿，不回送接收内容。 */
  function apply(rows){
    if(!Array.isArray(rows)||rows.some(r=>!r||!valid(r.key,r.value)||!Number.isSafeInteger(r.version)||r.version<=0))return false;
    const old=new Map(),changes=[];
    function rollback(){
      for(const [k,v] of old)store(k,v);
      return false;
    }
    for(const r of rows){
      const k=root+r.key,prev=read(k);
      if(prev?.token&&prev.token===channel()?.owner(r.key))return rollback();
      if(prev&&prev.version>r.version)continue;
      if(prev?.version===r.version&&prev.at===r.at&&!dirty.has(k))continue;
      if(!old.has(k))old.set(k,prev);
      const keep=r.purge&&r.value===null&&schema.scope(r.key)!=='basic';
      const value=keep?prev?.value??null:r.key.startsWith('seen/')?Math.max(r.value,prev?.value||0):r.value;
      const entry={value:clone(value),version:r.version,at:r.at,device:r.device,label:r.label,remote:!r.local};
      if(!store(k,entry))return rollback();
      changes.push({...r,value});
    }
    if(rows.some(r=>r.key.startsWith('fact/'))&&
        window.RiverResumeFacts?.apply(entries('fact/').map(([,v])=>v))===false)return rollback();
    announce(changes);
    return true;
  }
  // 其他标签页已经持久化变更。只刷新视图，绝不再把远端写入当成本机行为。
  window.addEventListener('storage',e=>{
    if(!e.key?.startsWith(root)||dirty.has(e.key))return;
    const key=e.key.slice(root.length),row=read(e.key),old=load(key);
    if(!row){cache.delete(e.key);return}
    if(!valid(key,row.value))return;
    cache.set(e.key,row);
    if(key.startsWith('fact/'))window.RiverResumeFacts?.apply(entries('fact/').map(([,v])=>v));
    if(row.at!==old?.at||row.version!==old?.version||row.edit!==old?.edit)announce([{key,value:clone(row.value),...meta(key),local:!row.remote}]);
  });
  function start(){
    const dual=channel();
    if(!dual||attached)return;
    attached=true;
    dual.ready.then(()=>{
      prepared=true;
      function reconcile(){
        if(!running)schedule(10);
      }
      document.addEventListener('river-dual-change',reconcile);reconcile();
    });
  }
  window.RiverResume=Object.freeze({...schema,mobile,set,get,entries,meta,status,subscribe,local,apply,focus,current,go,flush,importTrial});
  // 手册按需加载，可能在 DOMContentLoaded 之后才拿到传输对象。
  document.addEventListener('DOMContentLoaded',start,{once:true});
  document.addEventListener('river-dual-change',start);
  window.addEventListener('load',start,{once:true});
  start();
  window.addEventListener('pagehide',flush);
  document.addEventListener('river-native-pause',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
})();
