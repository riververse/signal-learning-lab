/* 桌面学习记录和手机「进度与同步」共用一个面板，仅通过两条队列的公开接口操作。
 * 打开、刷新和返回不产生网络请求。不会因为获得原摘要授权而自动读取另一台设备。
 */
(()=>{
  'use strict';
  const host=document.getElementById('progress-panel');
  if(!host||window.RiverSyncPanel)return;
  const sync=window.RiverSync,config=window.RiverSyncConfig||{};
  const dual=window.RiverDual,notebook=host.closest('#td-notebook'),mobile=!notebook;
  const dstatus=()=>({enabled:false,pending:0,conflicts:[],read:[],write:[],...dual?.status?.()});
  const native=/\bRiverReader\//.test(navigator.userAgent);
  const nativeExport=/\bRiverReader\/[^\s]+ RiverDeviceExport\/1\b/.test(navigator.userAgent);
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
    status=p('','status'),main=el('div',null,'main'),overview=el('dl',null,'overview');
  summary.append(el('strong',mobile?'同步状态':'进度与同步'),badge,tally,stamp);
  status.setAttribute('role','status');
  area.append(status,overview,main);panel.append(summary,area);host.append(panel);
  const view=window.RiverDualPanel?.create({main,el,p,button,row,lead,consent,change,perform,copy});
  let ready=false,busy=false,action='',batch=null,message='',confirmed=false,lastShape='',epoch=0;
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
    if(!draft){change('manual');return}
    draft.open=true;
    draft.scrollIntoView({block:'center'});draft.querySelector('summary').focus({preventScroll:true});
  }
  function explain(cloud=false){
    const note=el('div',null,'privacy');
    note.append(
      p(cloud?'接续记录保存在「'+(config.label||'学习档案')+'」的中转数据库。每日摘要须由服务单独接管和投递。':
        '本机先保存，经 '+config.origin+' 中转，把新学习事实写入「'+(config.label||'学习档案')+'」对应的 GitHub 私有仓库。'),
      p('目标标识　'+config.target+'　·　progress/latest.json','path'),
      p('发送课次、操作时间、事件编号、学习步骤、勾选、自评与实践来源。答题还会发送能力方向、题型、变式标识、是否求助或看过答案、判定和错因类别。更正或撤回会带原事件编号。'),
      p('私库摘要不补传开通前的旧记录，不含答案原文、疑问正文、笔记或代码。跨端续学需另行授权，由中转独立保存。'),
      p('可随时暂停或解绑。Git 会保留提交历史，删除当前内容或解绑都无法抹去旧提交。','warn')
    );
    return note;
  }
  function lead(title){
    const heading=el('h4',title);heading.tabIndex=-1;
    main.append(heading);
  }
  function reset(){action='';batch=null;message='';confirmed=false;epoch++}
  function position(){
    if(!panel.open||host.closest('[hidden]'))return;
    const next=status.textContent?status:main.querySelector('h4')||summary;
    if(next!==summary)next.tabIndex=-1;
    next.focus({preventScroll:true});
    // 手机页头固定，操作后应能同时看到当前模式、待发总数和反馈，避免半截状态栏压在页头下方。
    if(mobile&&host.closest('#scroll')){host.closest('#scroll').scrollTop=0;return}
    const box=next.getBoundingClientRect();
    if(box.top<0||box.bottom>innerHeight||mobile)next.scrollIntoView({block:mobile?'start':'center'});
  }
  function change(next){
    reset();action=next;draw(true);
    position();
  }

  // 接口返回前只显示进行中。网络异常、授权失效和撤销失败均由队列提供可公开的短提示。
  async function perform(method,...args){
    if(busy)return;
    const token=epoch;
    busy=true;message='';confirmed=false;status.classList.remove('ps-confirmed');lock();
    status.textContent='正在处理，请等待确认。';
    try{
      let result;
      if(method==='summary-status')result=await dual.capabilities();
      else if(['authorize','resolve','purge','capabilities'].includes(method))result=await dual[method](...args);
      else if(method==='retry'&&dstatus().enabled){
        const results=await Promise.all([sync.retry(),dual.retry()]);
        result=results.every(v=>v!==false);
      }else result=await sync[method](...args);
      // 收起面板后不重现上次预览，也不覆盖下一轮编辑。已提交的异步结果以队列状态为准。
      if(token!==epoch)return;
      reset();
      confirmed=!!result;
      if((method==='preview'||method==='held')&&Array.isArray(result)){
        batch=result;action=method==='held'?'held':'resume';
      }else if(method==='release'&&result){
        message='已将核对过的学习事实放回待发队列。请以中转确认为准。';
      }else if(method==='pair'){
        // 只有中转核验登记结果、本机指纹和签名握手后才展示范围确认。关掉此页不会自动授权。
        const next=sync.status();
        if(result&&next.cloud&&next.paired&&next.fingerprint&&next.enabled){
          action='dual';message='已配对，请核对短指纹并确认同步范围。';
        }else{
          confirmed=false;action='pair';message='尚未确认配对。请核对设备类型与有效期。回执丢失时在这台设备重输原码。';
        }
      }else if(!result){
        if(!sync.status().error&&!dstatus().error)message='未完成操作，请核对设备状态再试。';
      }else if(method==='summary-status')message='已核对中转返回的私库摘要状态。';
      else if(method==='capabilities')action='dual';
      else if(method==='authorize'){
        message=dstatus().purgeable?.length?'已更新同步范围。已发出的请求仍可能生效，请核对是否需要删除中转副本。':
          dstatus().enabled?'已确认同步范围，接收结果请看下方记录。':
            sync.status().cloud?'已关闭跨端续学，本机原稿保留。':'已关闭跨端续学。原私库摘要仍按原授权提交。';
      }else if(method==='purge'){
        confirmed=Number.isSafeInteger(result.count)&&result.count>=0;
        message=confirmed?'中转已删除 '+result.count+' 项，本机原稿保留。':'删除结果尚未确认，请核对中转。';
      }else if(method==='resolve'){
        message='已保存你的选择，请以中转确认为准。';
        if(dstatus().conflicts.length)action='conflicts';
      }else if(method==='unbind'||method==='discard'){
        message=method==='unbind'?'已撤销本设备授权。本机课程记录仍然保留。':'已清除本机配对信息。';
      }
    }catch{if(token===epoch){reset();message='当前无法确认操作结果，请核对设备状态。本机学习仍可继续。'}}
    finally{
      busy=false;draw(true);
      if(epoch===token+1)position();
    }
  }
  function request(text,method,cls='primary'){
    return button(text,method,()=>perform(method),cls);
  }
  // 勾选仅存在本次审核面板。换设备、换编号、队列变化后必须重新查看。
  function consent(text,title,method,args=[],cls='primary',submit){
    const label=el('label'),box=el('input'),go=button(title,method,submit||(()=>perform(method,...args)),cls);
    box.dataset.action='confirm';
    box.type='checkbox';box.autocomplete='off';go.disabled=true;
    box.onchange=()=>{go.dataset.locked=String(!box.checked);go.disabled=!box.checked||busy};
    label.append(box,el('span',text));
    const cancel=button('取消','cancel',()=>{
      if(action)change('');
      else if(mobile)window.RiverMobile?.back();
      else{box.checked=false;box.onchange();panel.open=false;summary.focus({preventScroll:true})}
    });
    main.append(label,row(go,cancel));
    return box;
  }
  /** 只在点复制后写剪贴板。旧版 WebView 缺少权限时保留选中内容供系统复制。 */
  async function copy(field,tip){
    try{await navigator.clipboard.writeText(field.value);tip.textContent='已复制。'}
    catch{field.focus();field.select();tip.textContent='请长按或使用系统快捷键，手动复制已选文字。'}
  }
  function publicData({deviceId,publicKey,target}){
    return JSON.stringify({deviceId,publicKey,target});
  }
  function download(registration){
    // App 由同一 WebView 的原生文件选择器处理，不携带参数，不把配对交给外部浏览器。
    if(nativeExport){location.href='https://riververse.github.io/signal-learning-lab/start/river-device.json';return}
    if(native)return;
    // 只导出登记所需的设备编号、公钥与目标，后续新增的本机字段不会进入文件。
    const url=URL.createObjectURL(new Blob([publicData(registration)],{type:'application/json'}));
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
  function deviceType(s){
    return ['pc','android'].includes(s.deviceType)?s.deviceType:(mobile||native?'android':'pc');
  }
  function deviceLine(s){
    const tag=deviceType(s)==='pc'?'电脑浏览器':native?'安卓应用':'手机浏览器';
    const box=el('div',null,'target');
    box.append(el('strong',(config.label||'学习档案')+' · '+tag),p(config.origin+' · 目标尾号 '+config.target.slice(-6),'path'));
    if(s.fingerprint)box.append(p('设备短指纹　'+s.fingerprint,'fingerprint'));
    return box;
  }
  /** 一次性配对卡。票据仅存在于当前输入框及本次签名请求，不建表单、不读剪贴板，
   * 不把配对码拼到地址、提示、预览或本机偏好。失败时保留原登记身份，由用户重输原码。
   * 原目标分区仅显示待发数，不用新票代替旧端用户的确认。 */
  function pairCard(s){
    const type=deviceType(s);
    lead(s.cloud?'扩展本设备的授权上限':'配对这台设备');
    main.append(deviceLine(s));
    if(mobile&&!native)main.append(p('当前在手机浏览器中。若要配对安卓应用，请回到应用内输入专用配对码。','warn'));
    main.append(p('在自己的管理终端核对目标和设备类型。一次性配对码有效期 10 分钟，只可用于一台设备。'),
      p(s.cloud?'使用为本设备另行签发的新码，保留原身份和记录。提高上限后仍需单独确认范围。':
        '仅提交登记所需的公钥、设备标识、配对码和签名。私钥留在本机，核对短指纹后再选择接收和发送范围。'));
    if(s.legacy)main.append(p('原目标的身份和待发队列将保留在原处，配对不会转发旧批次。','warn'));
    const input=el('input',null,'ticket'),hint=p('可分组输入，空格与短横线会自动忽略。','fields');
    input.type='password';input.dataset.action='ticket';input.autocomplete='off';input.maxLength=64;
    input.setAttribute('autocapitalize','characters');input.setAttribute('autocorrect','off');input.spellcheck=false;
    input.setAttribute('aria-label','一次性配对码');input.placeholder='输入 26 位配对码';
    hint.setAttribute('role','status');
    const normalized=()=>input.value.replace(/[\s-]/g,'').toUpperCase();
    const valid=code=>/^[A-Z2-7]{26}$/.test(code);
    const submit=button('确认配对','pair',()=>{
      const code=normalized();
      if(!valid(code)||busy)return;
      input.value='';
      perform('pair',code,type);
    },'primary');
    submit.disabled=true;
    input.oninput=()=>{
      const code=normalized();
      submit.dataset.locked=String(!valid(code));submit.disabled=!valid(code)||busy;
      hint.textContent=/[^A-Z2-7]/.test(code)?'只能输入字母 A–Z 和数字 2–7。':
        '已输入 '+code.length+' / 26 位。请核对后再确认配对。';
    };
    main.append(input,hint,row(submit,button('取消','cancel',()=>change(''),'line')));
  }
  function setup(s){
    if(!s.registration){
      const info=el('details',null,'more');
      info.append(el('summary','旧版公钥登记与单向提交说明'),explain());
      main.append(p('旧版单向服务可用公钥登记。Git 会保留提交历史。','fields'),info,row(request('生成设备登记信息','register','line')));
    }else{
      lead('登记这台设备');
      const field=el('textarea'),tip=p('','fields');
      field.dataset.action='public-key';field.value=publicData(s.registration);field.readOnly=true;
      field.rows=4;field.spellcheck=false;field.setAttribute('aria-label','设备登记公钥文本');
      tip.setAttribute('role','status');
      const controls=row(button('复制登记信息','copy-key',()=>copy(field,tip),'line'));
      if(!native||nativeExport)controls.append(button('下载公钥文件','download',()=>download(s.registration),'line'));
      main.append(p('把下面的文本保存为 river-device.json，交给你管理的中转服务登记。只包含设备编号、公钥和目标。私钥始终留在本机。'),
        field,controls,tip,p('设备编号　'+s.deviceId,'path'),
        p('旧版独立服务的登记命令','fields'),el('code','node server.cjs register river-device.json'),
        p('检查时会向 '+config.origin+' 发送签名和设备编号，核对授权与目标，不提交学习记录。'),
        row(request('已登记，检查配对','check'),button('取消登记','cancel-register',()=>change('discard'))));
    }
  }
  function connect(s){
    const pairedLive=s.mode==='live',hasProbe=s.mode==='probe'&&s.probeId;
    if(s.paused&&(s.cloud||pairedLive||hasProbe)){
      lead('暂停期间只保存在本机');
      main.append(p('暂停同步不影响学习。恢复前请查看待发内容，已发出的请求仍可能提交。'),row(request('预览并恢复','preview')));
    }else if(s.cloud){
      lead('重新核对设备授权');
      main.append(p('本机记录仍在。先在管理终端核对本设备短指纹和授权。'));
    }else if(!pairedLive&&!hasProbe){
      lead('先确认读取端已就绪');
      main.append(p('请先在原「每日学习路线」任务中核对能否读取私库空白文件。联调只提交一个测试编号，不计入学习。'));
      if(s.mode==='probe')main.append(p('这个目标已经做过联调。重新联调会替换测试编号。','warn'));
      consent('已核实原任务能读取该私库的初始化或测试文件','发送联调编号','probe');
    }else{
      lead('确认后开始单向同步');
      if(hasProbe)main.append(p('请先核对网页、私库文件和原每日任务私下反馈的联调编号，三处都要与 '+s.probeId+' 相同。','warn'));
      else main.append(p('目标中已有正式记录，这台设备不会覆盖它们做联调。请核对目标和授权。'));
      main.append(explain());
      consent((hasProbe?'我已核对三处联调编号':'我已核对目标')+'，同意中转处理上述字段并写入私库','开启自动同步','enable');
    }
  }
  function revokeHelp(s){
    if(s.cloud)return row(deviceLine(s),p('在管理终端通过短指纹确认设备，撤销后重新核对设备状态。已下载到失联设备的内容无法远程擦除。'));
    return row(p('旧版独立服务的撤销命令','fields'),el('code','node server.cjs revoke '+s.deviceId));
  }
  function content(s,d){
    if(action==='manual'&&view){view.manual();return}
    if(s.legacy&&!action){
      const old=s.legacy;
      main.append(el('strong','原服务 → Cloudflare'),p(old.origin+' · 原目标尾号 '+old.target.slice(-6),'path'),
        p('原服务待发 '+old.pending+' 条，原身份和队列只读保留。请先恢复并核对原地址，按原路排空或保留待核。新地址单独配对，不转发原批次。','warn'));
    }
    if(!s.configured||!s.available){
      main.append(p(!s.configured?'本站尚未配置私有中转。你可以在本机继续学习，或先预览并复制摘要。':
        '当前浏览器无法使用设备密钥或本机队列。请检查安全连接及存储权限，也可以手动整理摘要。'));
      return;
    }
    if(action==='unbind'||action==='discard'){
      const local=action==='discard';
      lead(local?'移除本机登记信息':'解除这台设备的授权');
      main.append(p('本机课程记录不变。设备配对信息和 '+(s.pending+d.pending)+' 条待发记录将被删除。'+
        (s.heldFacts?'另有 '+s.heldFacts+' 条待核学习事实也将丢弃。':'')+
        '请先处理冲突并保存需要的副本。私库历史和中转已有记录仍会保留。','warn'));
      if(local)main.append(p('此操作只清理本机。如果已经在中转端登记过，请先由管理员撤销本设备。'),
        revokeHelp(s));
      consent(local?'我已确认中转端没有有效授权':'我确认要撤销授权并放弃待发记录',
        local?'清除本机登记':'确认解绑',action,[],'danger');
      return;
    }
    if(s.unbinding){
      lead('尚未确认设备已撤销');
      main.append(p('同步已暂停。可重试解绑，或在中转端运行撤销命令，核实后清除本机登记。'),
        revokeHelp(s),row(request('重试解绑','unbind'),
          button('已在中转端撤销','local-only',()=>change('discard'))));
      return;
    }
    const canPair=typeof sync.pair==='function'&&dual&&view&&!s.paused&&!d.blocked;
    if(canPair&&action==='pair'){pairCard(s);return}
    if(s.cloud&&action==='held'&&batch&&s.enabled&&d.write.includes('basic')){
      lead('核对待补发的学习事实');
      main.append(p('以下记录曾获发送权限，关闭基础发送后暂存于本机。仅确认后才会补发。'),deviceLine(s),previewRows(batch));
      if(batch.length)consent('我已核对上述记录，确认按原编号补发','确认补发','release',[batch.map(e=>e.id)]);
      else main.append(p('没有待核记录。'),button('返回','cancel',()=>change(''),'line'));
      return;
    }
    if(action==='resume'&&s.paused&&batch){
      const total=batch.length+(batch.dual?.length||0);
      lead('准备发送 '+total+' 条进度');
      if(batch.length)main.append(previewRows(batch),p('涉及字段　'+fieldList([...new Set(batch.flatMap(Object.keys))])));
      if(batch.dual?.length)main.append(view.list(batch.dual),p('续学记录按条目列出，私人正文不在这里展开。'));
      if(!total)main.append(p('本机没有待发记录，恢复后按授权范围继续同步。'));
      main.append(p('目标　'+(config.label||'学习档案')+'　·　'+config.target,'path'));
      if(s.mode==='probe')main.append(p('恢复前请再次核对私库和每日任务中的联调编号 '+s.probeId+'。','warn'));
      consent('已核对待发范围'+(s.mode==='probe'?'和联调编号':'')+'，同意继续同步','确认恢复','enable',[batch.map(e=>e.id)]);
      return;
    }
    if(!s.paired){
      if(canPair)main.append(deviceLine(s),row(button('配对这台设备','pair-device',()=>change('pair'),'primary')));
      if(!s.legacy)setup(s);
      return;
    }
    if(s.enabled){
      if(view&&dual){
        if(action==='dual'){if(s.cloud)main.append(deviceLine(s));view.authorization(d,s);return}
        if(action==='conflicts'){view.conflicts(d);return}
        if(action==='copies'){view.copies();return}
        if(action.startsWith('purge-')&&d.purgeable?.includes(action.slice(6))){view.purge(action.slice(6));return}
        view.controls(d,s);
      }
      if(s.heldFacts){
        main.append(p('待核学习事实 '+s.heldFacts+' 条，未计入待发送。重新允许基础发送后，需逐批核对并确认补发。','warn'));
        if(d.write.includes('basic'))main.append(request('预览待核记录','held','line'));
      }
      main.append(row(request('暂停同步','pause','line'),request('重试待发','retry','line')),
        p('离线时先存本机，联网或下次打开后自动重试。另一端未提交时，只能恢复已确认的位置。在掌握详情里可更正或撤回单条证据。','fields'));
      main.querySelector('[data-action="retry"]').disabled=!s.pending&&!d.enabled;
    }else if(!s.mode&&!s.cloud){
      lead('重新核对设备与目标');
      main.append(p('核对授权之前停止发送。待发进度保留在本机。'),row(request('重新检查配对','check')));
    }else connect(s);
    if(canPair)main.append(row(button(s.cloud?'扩展授权上限':'使用一次性配对码','pair-device',()=>change('pair'),'line')));
    const more=el('details',null,'more');
    more.append(el('summary','设备管理 · 存储位置与发送范围'),deviceLine(s),explain(s.cloud),
      p('手机应用和浏览器分别登记。设备遗失时，管理员可在终端核实短指纹后撤销。无法远程擦除已下载的内容。'));
    if(!s.cloud)more.append(p('本机设备编号　'+s.deviceId,'path'));
    if(s.mode&&!s.paused&&!s.cloud)more.append(p('核对本设备授权会发送设备编号和签名，不上传学习内容。'),request('核对设备授权','check','line'));
    const fields=fieldList(s.fields);
    if(fields)more.append(p('最近反馈的字段　'+fields,'fields'));
    if(receipt(s.last))more.append(p('提交标识　'+s.last.commit.slice(0,10)+'　·　每日任务是否已读需另行核对。','path'));
    if(s.cloud||s.enabled||s.paused||!s.mode||s.mode==='setup'||s.mode==='probe'&&!s.probeId)main.append(more);
    main.append(button('解绑设备','ask-unbind',()=>change('unbind'),'quiet'));
  }
  // 忙碌提示与范围确认分开更新。后台轮询不能勾选同意、重置编辑框或禁用暂停按钮。
  function lock(s=sync?.status?.()||{}){
    for(const b of main.querySelectorAll('button')){
      if(b.dataset.locked==null)b.dataset.locked=String(b.disabled);
      b.disabled=busy||b.dataset.locked==='true'||!!s.busy&&b.dataset.action!=='pause';
    }
    if(busy)for(const field of main.querySelectorAll('input,textarea'))field.disabled=true;
  }
  function draw(force=false){
    if(!ready)return;
    const s=sync?.status?.()||{available:false,configured:!!config.origin,pending:0},d=dstatus();
    const state=!s.configured?'未开启 · 未配置':!s.available?'暂不可用':s.unbinding?'解绑待确认':
      s.paused?'已暂停':d.blocked?'续学授权待核对':s.cloud&&s.paired&&s.enabled?
        !d.enabled?'已配对 · 待授权':d.write.includes('basic')?'已配对 · 双向已开启':'已配对 · 基础仅接收':
      s.enabled?d.enabled?(d.write.length?'已开启 · 跨端续学':'已开启 · 续学仅接收'):'已开启 · 仅单向提交':
      s.paired?'已配对 · 未开启':s.registration?'待登记':'未开启';
    host.dataset.state=s.error||d.error||s.unbinding?'error':s.paused?'paused':s.enabled?'on':'off';
    badge.textContent=state+((s.error||d.error)&&s.enabled?' · 待重试':'');
    tally.textContent='待发 '+(s.pending+d.pending)+' 条';
    stamp.textContent=d.enabled?'待解决冲突 '+d.conflicts.length+' 项':receipt(s.last)||'暂无成功提交';
    if(!panel.open){main.replaceChildren();overview.replaceChildren();lastShape='';return}
    const notice=()=>{
      status.classList.toggle('ps-confirmed',confirmed&&!!message&&!s.error&&!d.error&&!busy&&!s.busy);
      status.textContent=[message,s.error,d.error,busy||s.busy?'正在处理，请等待确认。':''].filter(Boolean).join(' ');
    };
    notice();
    if(action!=='manual'){
      overview.hidden=!!action;
      if(view&&!action)view.overview(overview,s,d,receipt(s.last));
    }else overview.hidden=true;
    // 同一设备的待发数量或回执变化不应打断范围选择和手动摘要。暂停预览、解绑则须重新确认。
    const shape=JSON.stringify(action==='manual'?['manual']:[state,s.deviceId,s.mode,s.probeId,s.fingerprint,s.ceiling,s.cloud,s.deviceType,s.legacy?.pending,s.heldFacts,d.read,d.write,d.privateAvailable,d.purgeable,d.controlPending,
      !action||['resume','unbind','discard'].includes(action)?[s.pending,d.pending]:null,
      !action?[s.last,s.fields,s.summary,d.conflicts.length,dual?.copies?.().length]:null,
      action==='conflicts'?d.conflicts.map(({key,local,remote})=>[key,local?.at,remote?.version]):null]);
    if(!force&&shape===lastShape){lock(s);return}
    if(!force&&lastShape&&shape!==lastShape){
      const expired=action==='resume'&&s.paused;
      reset();if(expired)message='待发记录已变动，请重新预览后确认恢复。';
      notice();
      return draw(true);
    }
    lastShape=shape;
    main.replaceChildren();
    if(s.probeId&&s.mode==='probe')main.append(p('联调编号　'+s.probeId,'path'));
    content(s,d);
    if(!action){
      const separate=document.createElement('a');
      separate.href=mobile?'#cognition-settings':'pocket.html#cognition-settings';
      separate.textContent='认知课答案与个性化教学 · 单独设置 ›';
      if(mobile)separate.onclick=event=>{event.preventDefault();window.RiverMobile.cognitionSettings()};
      main.append(separate);
    }
    if(!action)main.append(button('手动整理学习摘要 →','manual',manual,'manual'));
    lock(s);
  }
  // 收起管理界面时撤销尚未提交的同意，避免下次打开误用先前勾选。
  panel.addEventListener('toggle',()=>{
    if(!panel.open)reset();
    draw(!panel.open);
  });
  // 公开锚点只展开说明，不能通过 URL 携带配对信息、自动同意或执行上传。
  function showPanel(){
    if(location.hash!=='#progress-panel'||!notebook)return;
    open();
  }
  /** 桌面展开原学习记录。手机传入可滚容器，退出时将唯一锚点放回 body，清除未提交选择。
   * 返回的清理函数附带 back()，系统返回先退出授权、冲突或摘要子页。 */
  function open(target){
    if(mobile&&!target)return window.RiverMobile?.sync();
    if(notebook?.hidden)document.querySelector('#td-history')?.click();
    if(mobile){target.append(host);host.hidden=false;host.classList.add('ps-mobile')}
    panel.open=true;draw();
    if(notebook)requestAnimationFrame(()=>host.scrollIntoView({block:'start',behavior:'instant'}));
    function cleanup(){
      if(mobile&&host.parentNode!==target)return;
      reset();panel.open=false;draw(true);
      if(mobile){host.hidden=true;document.body.append(host)}
    }
    cleanup.back=()=>{if(!action||busy)return false;change('');return true};
    return cleanup;
  }
  if(notebook){
    window.addEventListener('hashchange',showPanel);
    window.addEventListener('load',showPanel,{once:true});
    new MutationObserver(()=>{if(notebook.hidden)panel.open=false}).observe(notebook,{attributeFilter:['hidden']});
  }
  const refresh=()=>{if(!busy)draw()};
  document.addEventListener('river-sync-change',refresh);
  document.addEventListener('river-dual-change',refresh);
  window.addEventListener('online',refresh);window.addEventListener('offline',refresh);
  window.RiverSyncPanel=Object.freeze({open});
  Promise.all([sync?.ready,dual?.ready]).catch(()=>{message='本机队列读取失败，可以先用手动摘要。'}).finally(()=>{ready=true;draw()});
})();
