/* 十二周私有同步的唯一采集入口。只响应明确操作，不监听页面恢复或重绘。
 * 这里把业务状态压缩成少量枚举。队列只接触这些枚举、时间和不可逆的公开题型编号。
 * 需要同步的新字段必须先经过客户端与中转服务双侧白名单，禁止将记录整体展开入队。 */
(()=>{
  'use strict';
  const lesson=/^(?:[1-9]|1[0-2])-[1-6]$/;
  const day=/^course-(?:[1-9]|1[0-2])-[1-6]$/;
  const legacy=/^week-(?:[1-9]|1[0-2])$/;
  const home='/signal-learning-lab/start/#';
  const ref=/^[0-9a-f]{32}$/;
  const errors=['none','unit','value','condition','time-origin','budget','boundary','evidence'];
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const pad=n=>String(n).padStart(2,'0');
  const localDay=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const stepOf=id=>{
    const step=window.RiverAdaptive?.read()?.sessions?.[id]?.step;
    return Number.isInteger(step)&&step>=0&&step<=5?step:0;
  };

  /** 返回当前设备的同步身份。初始化、未配对、解绑中、关闭均无权限采集。
   * 暂停时允许在本机排队。恢复前必须由本人再次确认，发送权限由队列复核。 */
  function device(){
    try{
      const s=window.RiverSync?.status();
      if(s?.paired&&s.configured!==false&&s.available!==false&&!s.unbinding&&(s.enabled||s.paused))return s.deviceId;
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
  function add(key,lessonId,kind,fields,remove=false,step=null,signature=null){
    const owner=device();
    if(!owner)return;
    try{
      const when=new Date(),current=step??(kind==='check'?0:stepOf(lessonId.slice(7)));
      if(!Number.isInteger(current)||current<0||current>5)return;
      const base={at:when.toISOString(),practiceDate:localDay(when),lessonId,step:current,kind:remove?'revoke':kind};
      const fact=remove?base:Object.assign(base,fields);
      chain=chain.then(async()=>{
        if(signature){
          const sum=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));
          fact.variantId='v1-0-'+hex(new Uint8Array(sum,0,12));
        }
        if(device()===owner)await window.RiverSync.capture(fact,key,remove);
      }).catch(()=>{/* 失败隔离，不阻塞后续本机操作。 */});
    }catch{/* 仅同步本机已完整保存并可以识别的状态。 */}
  }
  /** 由判题成功落盘后调用。签名只取公开题干与单位，选项顺序、重试时间不参与变式去重。 */
  function grade({syncRef,id,track,signature,step,question,hint,answerSeen,result,error}){
    if(!ref.test(syncRef)||!lesson.test(id)||!['theory','practice'].includes(track)||
      !['numeric','choice','mixed'].includes(question)||!errors.includes(error)||
      !['wrong','guided','independent'].includes(result)||(result==='wrong')===(error==='none')||
      typeof hint!=='boolean'||typeof answerSeen!=='boolean'||(result==='independent'&&(hint||answerSeen))||
      typeof signature!=='string'||!signature)return;
    add('grade:'+syncRef,'course-'+id,'grade',{
      axis:track==='theory'?'math':'engineering',question,hint,answerSeen,result,error
    },false,step,signature);
  }
  function revoke(id,syncRef){
    if(lesson.test(id)&&ref.test(syncRef))add('grade:'+syncRef,'course-'+id,'revoke',null,true,0);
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
  window.RiverFacts=Object.freeze({newRef,grade,revoke,check,self,proof,cursor,clearCursor});
})();
