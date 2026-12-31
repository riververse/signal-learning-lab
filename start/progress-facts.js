/* 十二周私有同步的唯一采集入口。只响应明确操作，不监听页面恢复或重绘。
 * 这里把业务状态压缩成少量枚举。队列只接触这些枚举、时间和不可逆的公开题型编号。
 * 需要同步的新字段必须先经过客户端与中转服务双侧白名单，禁止将记录整体展开入队。 */
(()=>{
  'use strict';
  /**
   * 同步判断当前公开题目是否已在另一端曝光。参数为判题器生成的条件签名，
   * 返回 v1 变式编号，取 UTF-8 的 SHA-256 前 12 字节。判题和换题在同一
   * 调用内完成，不能在等异步摘要时让新的输入占用原题。该编号只作题目去重。
   */
  function variant(signature){
    const k=[
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const state=new Uint32Array([
      0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
    ]);
    // 每块 64 字节。尾部的长度采用大端位数，和原协议的 TextEncoder 输入一致。
    const bytes=new TextEncoder().encode(signature),length=Math.ceil((bytes.length+9)/64)*64;
    const padded=new Uint8Array(length),view=new DataView(padded.buffer);
    padded.set(bytes);padded[bytes.length]=0x80;
    view.setUint32(length-8,Math.floor(bytes.length/0x20000000));
    view.setUint32(length-4,bytes.length*8);
    const rotate=(x,n)=>(x>>>n)|(x<<(32-n)),words=new Uint32Array(64);
    for(let offset=0;offset<length;offset+=64){
      for(let i=0;i<16;i++)words[i]=view.getUint32(offset+i*4);
      for(let i=16;i<64;i++){
        const x=words[i-15],y=words[i-2];
        words[i]=words[i-16]+(rotate(x,7)^rotate(x,18)^(x>>>3))+
          words[i-7]+(rotate(y,17)^rotate(y,19)^(y>>>10));
      }
      let [a,b,c,d,e,f,g,h]=state;
      for(let i=0;i<64;i++){
        const first=h+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+k[i]+words[i];
        const second=(rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c));
        h=g;g=f;f=e;e=(d+first)>>>0;d=c;c=b;b=a;a=(first+second)>>>0;
      }
      const block=[a,b,c,d,e,f,g,h];
      for(let i=0;i<8;i++)state[i]+=block[i];
    }
    return 'v1-0-'+[state[0],state[1],state[2]].map(x=>x.toString(16).padStart(8,'0')).join('');
  }
  const lesson=/^(?:[1-9]|1[0-2])-[1-6]$/;
  const day=/^course-(?:[1-9]|1[0-2])-[1-6]$/;
  const legacy=/^week-(?:[1-9]|1[0-2])$/;
  const home='/signal-learning-lab/start/#';
  const ref=/^[0-9a-f]{32}$/;
  const errors=['none','unit','value','condition','time-origin','budget','boundary','evidence'];
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const localDay=d=>new Date(+d+28800000).toISOString().slice(0,10);
  const stepOf=id=>{
    const step=window.RiverAdaptive?.read()?.sessions?.[id]?.step;
    return Number.isInteger(step)&&step>=0&&step<=5?step:0;
  };

  /** 返回当前设备的同步身份。初始化、未配对、解绑中、关闭均无权限采集。
   * 暂停时允许在本机排队。恢复前必须由本人再次确认，发送权限由队列复核。 */
  function device(){
    try{
      const s=window.RiverSync?.status();
      if(s?.paired&&s.configured!==false&&s.available!==false&&!s.unbinding&&(s.enabled||s.paused)&&
        (!s.cloud||s.captureAllowed===true))
        return variant('device/'+s.deviceId);
    }catch{/* 同步服务不可用时，课程仍按原路径保存。 */}
    return null;
  }
  /** 先生成随机的本机撤回关联键，不将内部 evidenceId、条件、标签或答案写入队列。 */
  function newRef(){
    if(!device())return null;
    try{return hex(window.crypto.getRandomValues(new Uint8Array(16)))}catch{return null}
  }
  // 同步生成时间并固定动作顺序，避免刚提交后立即撤回时，异步计算编号晚于撤回入队。
  // 异步任务中再次检查设备，防止解绑后把旧事件交给新设备。写入故障由队列状态区报告。
  let chain=Promise.resolve();
  // 业务记录和 IndexedDB 之间无法同事务写入。仅暂存已获准的枚举操作，接收进正式
  // 队列后立即移走。每次操作单独一键，关闭期间的多条判题、撤回不会互相覆盖。
  // 日志只按本机授权身份恢复，不迁移旧历史，不存题干、答案、设备凭据或私人文字。
  const prefix=owner=>'river.progress.intent.v1.'+owner+'.';
  const pending=new Set();
  let sequence=0;
  function queue(storageKey,row){
    const token=row.journal||storageKey;
    if(pending.has(token))return;
    pending.add(token);
    chain=chain.then(async()=>{
      const {key,fact,remove,previous,owner}=row;
      if(device()!==owner)return;
      const ok=await window.RiverSync.capture(fact,key,remove,previous,row.journal);
      // 崩溃也可能发生在队列已经落盘、日志尚未清理时。队列用原关联键识别重复。
      // 身份或存储不可用时留待下次恢复，切勿换另一台新身份补发。
      if(device()===owner&&ok)
        window.localStorage?.removeItem(storageKey);
      return !!ok;
    }).catch(()=>false).finally(()=>pending.delete(token));
    return chain;
  }
  function recover(){
    const owner=device();
    if(!owner)return;
    try{
      const store=window.localStorage,keys=[];
      for(let i=0;i<store.length;i++){
        const k=store.key(i);
        if(k?.startsWith(prefix(owner)))keys.push(k);
      }
      for(const k of keys.sort()){
        try{
          const row=JSON.parse(store.getItem(k));
          if(row?.owner!==owner||typeof row.remove!=='boolean'||typeof row.key!=='string'||
            !/^(?:grade:[a-f0-9]{32}|(?:self|proof|check|cursor):(?:course-\d+-\d|week-\d+))$/.test(row.key))continue;
          queue(k,row);
        }catch{/* 单条损坏不影响其后的独立事件。 */}
      }
    }catch{/* 只读或禁止本机存储的页面仍可自行学习。 */}
  }
  window.RiverSync?.ready?.then?.(recover);
  function add(key,lessonId,kind,fields,remove=false,step=null,signature=null,at=null,journal=newRef(),practiceDate=null){
    // 只在保存本机值之后记下这次修改的基准。旧设备或没有双向写权限时不附带
    // 跨端编号。队列会再次核对范围、事件归属、类型、课程和在途更正关系。
    const previous=['self','proof','check'].includes(kind)?
      window.RiverResumeFacts?.local(kind,lessonId):null;
    const owner=device();
    if(!owner)return;
    try{
      const when=at?new Date(at):new Date(),current=step??(kind==='check'?0:stepOf(lessonId.slice(7)));
      if(!Number.isInteger(current)||current<0||current>5)return;
      const base={at:when.toISOString(),practiceDate:practiceDate||localDay(when),lessonId,step:current,kind:remove?'revoke':kind};
      const fact=remove?base:Object.assign(base,fields);
      if(signature)fact.variantId=variant(signature);
      if(journal&&pending.has(journal))return;
      const row={key,fact,remove,previous,owner,journal};
      const storageKey=prefix(owner)+new Date().toISOString()+'.'+String(++sequence).padStart(8,'0')+'.'+journal;
      try{window.localStorage?.setItem(storageKey,JSON.stringify(row))}catch{/* 正式队列仍可能可写。 */}
      return queue(storageKey,row);
    }catch{/* 仅同步本机已完整保存并可以识别的状态。 */}
  }
  /** 由判题成功落盘后调用。签名只取公开题干与单位，选项顺序、重试时间不参与变式去重。 */
  function grade({syncRef,id,track,signature,step,question,hint,answerSeen,result,error,at,journal}){
    if(!ref.test(syncRef)||!lesson.test(id)||!['theory','practice'].includes(track)||
      !['numeric','choice','mixed'].includes(question)||!errors.includes(error)||
      !['wrong','guided','independent'].includes(result)||(result==='wrong')===(error==='none')||
      typeof hint!=='boolean'||typeof answerSeen!=='boolean'||(result==='independent'&&(hint||answerSeen))||
      typeof signature!=='string'||!signature)return;
    return add('grade:'+syncRef,'course-'+id,'grade',{
      axis:track==='theory'?'math':'engineering',question,hint,answerSeen,result,error
    },false,step,signature,at,journal);
  }
  function revoke(id,syncRef){
    if(lesson.test(id)&&ref.test(syncRef))add('grade:'+syncRef,'course-'+id,'revoke',null,true,0);
  }
  /** 旧档的同步关联键只指向本机。原始待发仍在时，照抄白名单里的题型、练习日和提交时刻，
   * 只下调独立性。不要把用户今天点更正的时间当作当时的练习时间，也不要猜测旧题号。
   * 无原件或关联已变化时返回 false，阻止在错误时间创建一条新成绩。
   */
  function guidePending(syncRef,eventId){
    if(!ref.test(syncRef)||!device())return false;
    const key='grade:'+syncRef,original=window.RiverSync.pendingGrade?.(key);
    if(!original||original.id!==eventId||original.kind!=='grade'||original.result!=='independent')return false;
    const {lessonId,axis,question,variantId,hint,answerSeen,step,at,practiceDate}=original;
    return add(key,lessonId,'grade',{axis,question,variantId,hint,answerSeen,result:'guided',error:'none'},
      false,step,null,at,newRef(),practiceDate);
  }
  /** 旧周练习和新版日课都是手动勾选，与独立判题分开。 */
  function check(id,checked){
    if(typeof id==='string'&&(day.test(id)||legacy.test(id))&&typeof checked==='boolean')
      add('check:'+id,id,'check',{checked});
  }
  // 同源的其他站、非课程笔记、附带路径或查询参数的标识都不能参与同步。
  function studyId(url){
    if(typeof url!=='string'||!url.startsWith(home))return;
    const id=url.slice(home.length);
    if(day.test(id))return id;
  }
  function self(url,state){
    const id=studyId(url);
    if(id&&['done','review','ask','resolved','none'].includes(state))
      add('self:'+id,id,'self',{state},state==='none');
  }
  function proof(url,context){
    const id=studyId(url);
    if(id&&['field','desktop','solo','none'].includes(context))
      add('proof:'+id,id,'proof',{context},context==='none');
  }
  /** 断点只表达继续或暂停意愿。是否两项都已独立通过由中转端按仍有效的判题重算。 */
  function cursor(id,outcome){
    if(lesson.test(id)&&['resume','pause'].includes(outcome))
      add('cursor:course-'+id,'course-'+id,'cursor',{outcome});
  }
  function clearCursor(id){
    if(lesson.test(id))add('cursor:course-'+id,'course-'+id,'revoke',null,true,0);
  }
  // 今日卡的“预览本课”、课表链接、历史前进后退和首次打开均无同步副作用。
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?.('#td-go,#resume');
    if(!link||!device())return;
    const id=link.hash?.match(/^#course-((?:[1-9]|1[0-2])-[1-6])$/)?.[1];
    const A=window.RiverAdaptive;
    if(!id||!A||A.memory()||!A.read().sessions[id]?.started)return;
    const pick=A.recommend();
    if(pick.lessonId===id&&pick.action==='resume')cursor(id,'resume');
  });
  window.RiverFacts=Object.freeze({newRef,grade,revoke,check,self,proof,cursor,clearCursor,variant,device,guidePending});
})();
