/* 每日学习规划 → 学习记录。面板只读取本机队列公开的状态，不访问答案、笔记或仓库。
 * 检查配对、发送联调编号、正式开启各自需要本人操作。打开折页不产生网络请求。
 */
(()=>{
  'use strict';
  const host=document.getElementById('progress-panel');
  if(!host)return;
  const sync=window.RiverSync,config=window.RiverSyncConfig||{};
  const labels={
    id:'事件编号',at:'操作时间',practiceDate:'练习日期',lessonId:'课次',kind:'操作类型',step:'步骤',
    axis:'能力方向',variantId:'变式标识',question:'题型',hint:'用过提示',answerSeen:'看过答案',
    result:'判定',error:'错因类别',checked:'手动勾选',state:'自评状态',context:'实践来源',
    outcome:'继续意愿',ref:'被撤回编号',replaces:'被更正编号'
  };
  const kinds={grade:'作答',self:'自评',proof:'实践',cursor:'学习断点',check:'勾选',revoke:'撤回'};
  const steps=['回忆','猜想','观察','理解','实现','迁移'];
  const stateWords={done:'已看懂',review:'再练',ask:'有疑问',resolved:'已解决',none:'取消',
    field:'本人填报实测',solo:'本人填报独立实践',desktop:'本人填报电脑复跑',
    resume:'继续',pause:'暂停学习',complete:'完成',guided:'引导完成',independent:'独立通过',wrong:'待改正'};
  const el=(tag,txt,cls)=>{
    const n=document.createElement(tag);
    if(txt!=null)n.textContent=txt;
    if(cls)n.className='ps-'+cls;
    return n;
  };
  const p=(text,cls)=>el('p',text,cls);
  function button(label,act,fn,cls){
    const b=el('button',label,cls);
    b.type='button';b.dataset.action=act;b.onclick=fn;
    return b;
  }
  function row(...children){
    const line=el('div',null,'row');
    line.append(...children);return line;
  }
  const panel=el('details'),summary=el('summary'),badge=el('span','读取中','state'),
    tally=el('span','','tally'),stamp=el('span','','stamp'),area=el('div',null,'area'),
    status=p('','status'),main=el('div',null,'main');
  summary.append(el('strong','私有进度同步'),badge,tally,stamp);
  status.setAttribute('role','status');
  area.append(status,main);panel.append(summary,area);host.append(panel);
  let ready=false,busy=false,action='',batch=null,message='',lastShape='';
  // 只显示服务确认的版本和时间。联调编号不会伪装成已提交的学习进度。
  function receipt(last){
    if(!last||!['live','probe'].includes(last.mode)||!Number.isSafeInteger(last.revision)||
       last.revision<1||!/^[a-f0-9]{40}$/.test(last.commit)||!Number.isFinite(Date.parse(last.updatedAt)))return '';
    const local=new Date(last.updatedAt).toLocaleString('zh-CN',{hour12:false});
    return (last.mode==='probe'?'上次联调':'最近提交')+'　'+local+'　版本 '+last.revision;
  }
  const fieldList=fields=>Array.isArray(fields)?fields.filter(k=>Object.hasOwn(labels,k)).map(k=>labels[k]).join('、'):'';
  function manual(){
    const draft=document.getElementById('td-gpt');
    if(!draft)return;
    draft.open=true;
    draft.scrollIntoView({block:'center'});draft.querySelector('summary').focus({preventScroll:true});
  }
  function explain(){
    const note=el('div',null,'privacy');
    note.append(
      p('本机先保存，经 '+config.origin+' 中转，把新进度单向写入「'+(config.label||'学习档案')+'」对应的 GitHub 私有仓库。'),
      p('目标标识　'+config.target+'　·　progress/latest.json','path'),
      p('发送课次、操作时间、事件编号、学习步骤、勾选、自评与实践来源。答题还会发送能力方向、题型、变式标识、是否求助或看过答案、判定和错因类别。更正或撤回会带原事件编号。'),
      p('不补传开启前的旧记录。答案原文、疑问、笔记、代码和设备资料都留在本机。中转服务保存设备授权及合并所需记录。'),
      p('可随时暂停或解绑。Git 会保留提交历史，删除当前内容或解绑都无法抹去旧提交。','warn')
    );
    return note;
  }
  function lead(title){
    const heading=el('h4',title);heading.tabIndex=-1;
    main.append(heading);
  }
  function reset(){action='';batch=null;message=''}
  function change(next){
    reset();action=next;draw(true);
    main.querySelector('input,button')?.focus({preventScroll:true});
  }

  // 接口返回前只显示进行中。网络异常、授权失效和撤销失败均由队列提供可公开的短提示。
  async function perform(method,...args){
    if(busy)return;
    busy=true;message='';draw(true);
    try{
      const result=await sync[method](...args);
      reset();
      if(method==='preview'&&Array.isArray(result)){
        batch=result;action='resume';
      }else if(!result){
        if(!sync.status().error)message='未完成操作，请核对设备状态再试。';
      }else if(method==='unbind'||method==='discard'){
        message=method==='unbind'?'已撤销本设备授权。本机课程记录仍然保留。':'已清除本机配对信息。';
      }
    }catch{reset();message='当前无法确认操作结果，请核对设备状态。本机学习仍可继续。'}
    finally{
      busy=false;draw(true);
      if(panel.open&&!host.closest('[hidden]')){
        // 每次进入下一步都先回到说明，尤其在窄屏上，避免直接滚到同意框而略过发送范围。
        const next=main.querySelector('h4')||summary;
        next.focus({preventScroll:true});
        const box=next.getBoundingClientRect();
        if(box.top<0||box.bottom>innerHeight)next.scrollIntoView({block:'center'});
      }
    }
  }
  function request(text,method,cls='primary'){
    return button(text,method,()=>perform(method),cls);
  }
  // 勾选仅存在本次审核面板。换设备、换编号、队列变化后必须重新查看。
  function consent(text,title,method,args=[],cls='primary'){
    const label=el('label'),box=el('input'),go=button(title,method,()=>perform(method,...args),cls);
    box.type='checkbox';box.autocomplete='off';go.disabled=true;
    box.onchange=()=>{go.disabled=!box.checked;go.dataset.locked=String(go.disabled)};
    label.append(box,el('span',text));
    const cancel=button('取消','cancel',()=>{
      if(action)change('');
      else{box.checked=false;box.onchange();panel.open=false;summary.focus({preventScroll:true})}
    });
    main.append(label,row(go,cancel));
  }
  function download(registration){
    // 只导出登记所需的设备编号、公钥与目标，后续新增的本机字段不会进入文件。
    const {deviceId,publicKey,target}=registration;
    const url=URL.createObjectURL(new Blob([JSON.stringify({deviceId,publicKey,target})],{type:'application/json'}));
    const link=el('a');link.href=url;link.download='river-device.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function previewRows(events){
    const list=el('ul',null,'preview');
    list.tabIndex=0;list.setAttribute('aria-label','准备发送的学习进度');
    for(const e of events){
      const [,week,part]=e.lessonId.split('-');
      const item=el('li');
      const itemName=part?'第 '+week+' 周第 '+part+' 课':'旧练习第 '+week+' 周';
      const detail=e.kind==='grade'?[(e.axis==='math'?'原理':'应用'),stateWords[e.result],
        e.hint?'用过提示':'',e.answerSeen?'看过答案':''].filter(Boolean).join(' · '):
        e.kind==='check'?(e.checked?'已勾选':'取消勾选'):stateWords[e.context||e.state||e.outcome];
      item.append(el('b',e.practiceDate+'　'+itemName),
        el('span',[kinds[e.kind],part?steps[e.step]:'',detail].filter(Boolean).join(' · ')));
      list.append(item);
    }
    return list;
  }
  function setup(s){
    if(!s.registration){
      lead('只在本机生成登记文件');
      main.append(p('配对需要本人在受控服务器登记公钥。私钥只保留在当前浏览器。请先核对中转地址和目标标识。'),
        explain(),row(request('生成设备登记信息','register')));
    }else{
      lead('登记这台设备');
      main.append(p('把公钥文件传到你管理的中转服务器，在 progress-relay 目录执行下方命令。网站不会索要 GitHub 令牌。'),
        el('code','node server.cjs register river-device.json'),
        p('设备编号　'+s.deviceId,'path'),
        p('检查时会向 '+config.origin+' 发送签名和设备编号，核对授权与目标，不提交学习记录。'),
        row(button('下载公钥文件','download',()=>download(s.registration),'primary'),request('已登记，检查配对','check','line'),
          button('取消登记','cancel-register',()=>change('discard'))));
    }
  }
  function connect(s){
    const pairedLive=s.mode==='live',hasProbe=s.mode==='probe'&&s.probeId;
    if(!pairedLive&&!hasProbe){
      lead('先确认读取端已就绪');
      main.append(p('请先在原「每日学习路线」任务中核对能否读取私库空白文件。联调只提交一个测试编号，不计入学习。'));
      if(s.mode==='probe')main.append(p('这个目标已经做过联调。重新联调会替换测试编号。','warn'));
      consent('已核实原任务能读取该私库的初始化或测试文件','发送联调编号','probe');
    }else if(s.paused){
      lead('暂停期间只保存在本机');
      main.append(p('恢复前请先查看这段时间的待发进度。已发出的请求仍可能提交。'),row(request('预览并恢复','preview')));
    }else{
      lead('确认后开始单向同步');
      if(hasProbe)main.append(p('请先核对网页、私库文件和原每日任务私下反馈的联调编号，三处都要与 '+s.probeId+' 相同。','warn'));
      else main.append(p('目标中已有正式记录，这台设备不会覆盖它们做联调。请核对目标和授权。'));
      main.append(explain());
      consent((hasProbe?'我已核对三处联调编号':'我已核对目标')+'，同意中转处理上述字段并写入私库','开启自动同步','enable');
    }
  }
  function content(s){
    if(!s.configured||!s.available){
      main.append(p(!s.configured?'本站尚未配置私有中转。你可以在本机继续学习，或先预览并复制摘要。':
        '当前浏览器无法使用设备密钥或本机队列。请检查安全连接及存储权限，也可以手动整理摘要。'));
      return;
    }
    if(action==='unbind'||action==='discard'){
      const local=action==='discard';
      lead(local?'移除本机登记信息':'解除这台设备的授权');
      main.append(p('本机课程记录不变。设备配对信息和 '+s.pending+' 条待发记录将被删除。私库中的提交历史仍会保留。','warn'));
      if(local)main.append(p('此操作只清理本机。如果已经在中转端登记过，请先由管理员撤销本设备。'),
        el('code','node server.cjs revoke '+s.deviceId));
      consent(local?'我已确认中转端没有有效授权':'我确认要撤销授权并放弃待发记录',
        local?'清除本机登记':'确认解绑',action,[],'danger');
      return;
    }
    if(s.unbinding){
      lead('尚未确认设备已撤销');
      main.append(p('同步已暂停。可重试解绑，或在中转端运行撤销命令，核实后清除本机登记。'),
        el('code','node server.cjs revoke '+s.deviceId),row(request('重试解绑','unbind'),
          button('已在中转端撤销','local-only',()=>change('discard'))));
      return;
    }
    if(action==='resume'&&s.paused&&batch){
      lead('准备发送 '+batch.length+' 条进度');
      if(batch.length)main.append(previewRows(batch),p('涉及字段　'+fieldList([...new Set(batch.flatMap(Object.keys))])));
      else main.append(p('本机没有待发记录，恢复后仅同步新进度。'));
      main.append(p('目标　'+(config.label||'学习档案')+'　·　'+config.target,'path'));
      if(s.mode==='probe')main.append(p('恢复前请再次核对私库和每日任务中的联调编号 '+s.probeId+'。','warn'));
      consent('已核对待发范围'+(s.mode==='probe'?'和联调编号':'')+'，同意继续同步','确认恢复','enable',[batch.map(e=>e.id)]);
      return;
    }
    if(!s.paired){setup(s);return}
    if(s.enabled){
      main.append(p('仅上传开启后产生的进度。离线时先存本机，联网或下次打开后重试。关闭网页可能中断发送。'),
        row(request('暂停同步','pause','line'),request('重试待发','retry')));
      main.querySelector('[data-action="retry"]').disabled=!s.pending;
    }else if(!s.mode){
      lead('重新核对设备与目标');
      main.append(p('核对授权之前停止发送。待发进度保留在本机。'),row(request('重新检查配对','check')));
    }else connect(s);
    const more=el('details',null,'more');
    more.append(el('summary','存储位置与发送范围'),explain(),p('本机设备编号　'+s.deviceId,'path'));
    if(s.enabled||s.paused||!s.mode||s.mode==='setup'||s.mode==='probe'&&!s.probeId)main.append(more);
    main.append(button('解绑设备','ask-unbind',()=>change('unbind'),'quiet'));
  }
  function draw(force=false){
    if(!ready)return;
    const s=sync?.status?.()||{available:false,configured:!!config.origin,pending:0};
    const state=!s.configured?'未开启 · 未配置':!s.available?'暂不可用':s.unbinding?'解绑待确认':
      s.paused?'已暂停':s.enabled?'已开启':s.paired?'已配对 · 未开启':s.registration?'待登记':'未开启';
    host.dataset.state=s.error||s.unbinding?'error':s.paused?'paused':s.enabled?'on':'off';
    badge.textContent=s.error&&s.enabled?'已开启 · 待重试':state;
    tally.textContent='待发 '+s.pending+' 条';
    stamp.textContent=receipt(s.last)||'暂无成功提交';
    status.textContent=busy||s.busy?'正在处理，请等待确认。':message||s.error||'';
    const shape=JSON.stringify([state,s.deviceId,s.mode,s.probeId,s.pending,s.last,s.fields,s.error]);
    if(!force&&shape===lastShape){
      for(const b of main.querySelectorAll('button'))if(b.dataset.action!=='pause')b.disabled=!!s.busy||b.dataset.locked==='true';
      return;
    }
    if(!force&&lastShape&&shape!==lastShape)reset();
    lastShape=shape;
    main.replaceChildren();
    const fields=fieldList(s.fields);
    if(fields&&!batch)main.append(p('最近反馈的字段　'+fields,'fields'));
    if(receipt(s.last))main.append(p('提交标识　'+s.last.commit.slice(0,10)+'　·　每日任务是否已读需另行核对。','path'));
    if(s.probeId&&s.mode==='probe')main.append(p('联调编号　'+s.probeId,'path'));
    content(s);
    main.append(button('手动整理学习摘要 →','manual',manual,'manual'));
    for(const b of main.querySelectorAll('button')){
      b.dataset.locked=String(b.disabled);
      if(busy||s.busy&&b.dataset.action!=='pause')b.disabled=true;
    }
  }
  // 收起管理界面时撤销尚未提交的同意，避免下次打开误用先前勾选。
  panel.addEventListener('toggle',()=>{
    if(!panel.open){reset();draw(true)}
  });
  const notebook=host.closest('#td-notebook');
  // 公开锚点只展开说明，不能通过 URL 携带配对信息、自动同意或执行上传。
  function showPanel(){
    if(location.hash!=='#progress-panel'||!notebook)return;
    if(notebook.hidden)document.querySelector('#td-history')?.click();
    panel.open=true;
    requestAnimationFrame(()=>host.scrollIntoView({block:'center',behavior:'instant'}));
  }
  window.addEventListener('hashchange',showPanel);
  window.addEventListener('load',showPanel,{once:true});
  if(notebook)new MutationObserver(()=>{
    if(notebook.hidden)panel.open=false;
  }).observe(notebook,{attributeFilter:['hidden']});
  document.addEventListener('river-sync-change',()=>{if(!busy)draw()});
  Promise.resolve(sync?.ready).catch(()=>{message='本机队列读取失败，可以先用手动摘要。'}).finally(()=>{ready=true;draw()});
})();
