/* 日课核验档案。只在展开时读取有效记录，不走日课保存、计时或推荐锁定路径。
 * 旧自评与实践按课次关联展示；学习记录、个人规则和手动勾选仍由原功能管理。 */
(()=>{
  'use strict';
  const tracks=[['theory','原理与数学'],['practice','实现与工程判断']];
  const phases=['回忆与诊断','猜想','观察','理解','实现与反例','迁移'];
  const levels=[
    ['识别场景','指出具体约束，说明方法能解决什么问题。'],
    ['读懂现象','读出曲线的时间、单位和变化趋势。'],
    ['解释原理','说清成立条件，手算一个关键步骤。'],
    ['独立实现','自行实现或完成实验，用参考输入核对。'],
    ['排查异常','定位首处偏差，复现并验证修复。'],
    ['反向设计','从精度、时限和成本反推参数与验收办法。'],
    ['综合迁移','组合多种方法，换场景交付可复跑的工具。']
  ];
  function el(tag,text,cls){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,action,cls){
    const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
  }
  function fold(title,cls){
    const d=el('details',null,cls);d.append(el('summary',title));return d;
  }
  function checkbox(text,change){
    const label=el('label'),box=el('input');
    box.type='checkbox';box.autocomplete='off';box.onchange=change;
    label.append(box,el('span',text));return label;
  }
  const level=n=>levels[n-1]?'L'+n+' '+levels[n-1][0]:'';
  const trackName=t=>tracks.find(([key])=>key===t)?.[1]||'练习';
  const stepName=s=>phases[s?.step]||'回忆与诊断';
  const oldProof=p=>p.stage==='field'?'板上实测（本人填报）':
    p.source==='电脑独立复跑'?'电脑独立复跑（本人填报）':'独立练习（本人填报）';
  const proofText=p=>oldProof(p)+(p.remote?'　实践正文仅在原设备':'　'+p.conditions+'\n结果　'+p.result);
  const url=id=>'#course-'+id;
  const stateClass=s=>s==='待验证'?'pending':s==='引导下完成'?'assisted':'passed';
  const outcome=e=>!e.passed?'未通过':e.independent?'独立通过':'引导下完成';
  // 旧协议只有公开变式标识，没有本机题号。缺失的题号不能按零处理。
  const variant=e=>Number.isSafeInteger(e.n)&&e.n>=0?'题 '+(e.n+1):
    e.variantId?'变式 '+e.variantId:'题号未记录';
  const evidenceText=(a,e)=>[
    e.date,a.evidenceSource?.(e)||e.source||'来源待复核',trackName(e.track),outcome(e),level(e.level)&&'考查 '+level(e.level),
    (e.version===a.version?'题库 ':'旧题库 ')+(e.version||'版本未知')+' · '+variant(e)
  ].filter(Boolean).join('　');

  /** 在当前条目内二次确认，避免误触后撤回整批记录。重复点击不重复执行。 */
  function confirmAction(label,warning,accept,run){
    const area=el('div',null,'ap-confirm');
    const ask=button(label,()=>{
      const yes=button(accept,()=>{area.replaceChildren(ask);run()},'ap-danger');
      const cancel=button('取消',()=>{area.replaceChildren(ask);ask.focus()});
      area.replaceChildren(el('span',warning),cancel,yes);cancel.focus();
    });
    area.append(ask);return area;
  }

  /** 获取用于本次列表或摘要的只读快照。同一技能可能在多课出现，
   * 证据行保留原课编号；个人文字只按原课关联，不跨技能推断实践。 */
  function snapshot(a,catalog){
    const data=a.read(),memo=new Map(),done=new Set(window.RiverPath?.done()||[]);
    const study=window.RiverStudy;
    for(const item of study?.load()||[])memo.set(item.url,item);
    const rows=catalog.map(l=>{
      const entries=data.evidence.filter(e=>e.lessonId===l.id||(l.skill&&e.skillId===l.skill)).reverse();
      const record=memo.get(study?.home+url(l.id));
      // 切换讲解深浅或选短课预览时也有 session，但没有正式开始，不把偏好写成断点。
      const saved=data.sessions[l.id],session=saved?.started?saved:null,skip=data.skips[l.id];
      const manual=done.has(l.id);
      const progress=[manual?'已勾选':'未勾选',skip?'已快进':'',session&&!skip?'记录到'+stepName(session):''].filter(Boolean).join(' · ');
      return {...l,session,skip,manual,record,entries,progress,states:tracks.map(([track])=>a.status(l.id,track,data))};
    });
    return {rows,active:data.active,route:a.recommend()};
  }

  /** 编辑区与档案列表分离。更新记录只提示预览已过时；
   * 只有主动创建预览才读取勾选范围，复制时严格使用当前可见的编辑稿。 */
  function summaryEditor(a,catalog,getWeek){
    const dialog=fold('整理给 ChatGPT 的日课摘要','ap-share');
    const scope=el('p'),choices=el('div',null,'ap-choices'),form=el('div',null,'ap-preview');
    const preview=el('textarea'),feedback=el('div',null,'ap-feedback');
    feedback.setAttribute('role','status');
    preview.rows=8;preview.autocomplete='off';preview.spellcheck=false;
    preview.setAttribute('aria-label','可编辑的日课摘要');
    const items=[
      ['today','今日任务与返回点'],['status','本周验证状态'],['weak','本周最近错因'],
      ['proof','个人实践条件与结果'],['ask','个人疑问原文']
    ];
    const checked=new Set();
    let scopeDirty=false;
    function scopeChanged(){
      scope.textContent='当前第 '+getWeek()+' 周，按整周选取。搜索不会缩小范围。建议只分享必要内容，先删除项目、设备和个人信息。';
      create.disabled=!checked.size;
      if(!form.hidden){
        scopeDirty=true;copy.disabled=true;
        feedback.textContent='范围已变，编辑稿仍在。重新预览会替换当前草稿。';
      }
    }
    for(const [key,label] of items){
      choices.append(checkbox(label,event=>{
        if(event.target.checked)checked.add(key);else checked.delete(key);
        scopeChanged();
      }));
    }
    function generate(){
      if(!checked.size)return;
      const {rows,route,active}=snapshot(a,catalog),week=getWeek();
      const lines=['请依据以下记录，只推荐一个可验证的下一步。把模拟、自报和实机结果分开，未提供的能力仍待验证。'];
      if(checked.has('today')){
        const next=rows.find(l=>l.id===route.lessonId),returnTo=rows.find(l=>l.id===active);
        // 理由可能来自私人疑问，默认只引用题目和预计用时。
        if(next)lines.push('今日建议　'+next.id+' '+next.name+'，预计 '+route.minutes+' 分钟。');
        if(returnTo?.session)lines.push('返回点　'+returnTo.id+' '+returnTo.name+' · '+stepName(returnTo.session));
      }
      const selected=rows.filter(l=>l.week===week);
      if(checked.has('status')){
        lines.push('第 '+week+' 周 · 浏览器模拟核验，题库 '+a.version+'。勾选是个人进度。');
        for(const l of selected)lines.push(l.id+' '+l.name+'　'+l.progress+'。'+tracks.map(([,label],i)=>label+' '+l.states[i]).join('，')+'。');
      }
      if(checked.has('weak')){
        const recent=selected.flatMap(l=>l.entries.filter(e=>e.lessonId===l.id&&!e.passed)).sort((x,y)=>String(y.date).localeCompare(String(x.date))).slice(0,3);
        lines.push('第 '+week+' 周 · 最近未通过的记录，后续可能已复验。');
        for(const e of recent)lines.push(e.lessonId+'　'+evidenceText(a,e)+'。'+(e.message||'原因待复核'));
        if(!recent.length)lines.push('暂无失败记录。');
      }
      if(checked.has('proof')||checked.has('ask')){
        let count=0;
        lines.push('第 '+week+' 周 · 本人填报，内容只供参考。');
        for(const {id,record} of selected){
          const proof=record?.proof;
          if(checked.has('proof')&&proof){
            lines.push(id+' '+proofText(proof));count++;
          }
          if(checked.has('ask')&&record?.question){lines.push(id+' 疑问　'+record.question);count++}
        }
        if(!count)lines.push('暂无对应记录。');
      }
      preview.value=lines.join('\n');form.hidden=false;
      feedback.textContent='仅在本机预览。请检查或编辑后再复制。';
      scopeDirty=false;copy.disabled=false;create.textContent='重新预览';preview.focus();
    }
    const create=button('生成预览',generate,'ap-solid');
    const copy=button('复制编辑稿',async()=>{
      if(copy.disabled||!preview.value.trim())return;
      try{
        await navigator.clipboard.writeText(preview.value);
        feedback.textContent='已复制，尚未发送。';
      }catch{
        preview.focus();preview.select();
        feedback.textContent='无法自动复制，请手动复制选中的文字。';
      }
    },'ap-solid');
    function discard(){
      preview.value='';form.hidden=true;feedback.textContent='';create.textContent='生成预览';scopeDirty=false;
      checked.clear();for(const b of choices.querySelectorAll('input'))b.checked=false;
      scopeChanged();
    }
    preview.oninput=()=>{
      if(create.disabled||scopeDirty)return;
      copy.disabled=!preview.value.trim();feedback.textContent='只复制上方编辑稿。';
    };
    const actions=el('div',null,'ap-line');
    actions.append(copy,button('丢弃草稿',discard));
    form.append(preview,actions);
    dialog.append(scope,choices,create,form,feedback);
    discard();
    return {dialog,scopeChanged,discard,stale(){
      if(!form.hidden&&!scopeDirty)feedback.textContent='本机记录已更新，预览仍是原稿。可继续编辑，或重新生成。';
    }};
  }

  // 同一证据可出现在共享技能的多门课中。按证据编号防重复提交，异步入队期间不允许交叉更正与撤回。
  const pendingEdits=new Set();
  /** 用户二次确认后才请求引擎修改该条证据。布尔结果仅表示本地受理，远端进度由同步面板展示。 */
  function editControls(a,row,e,report){
    const actions=el('div',null,'ap-line');
    async function submit(correct){
      if(pendingEdits.has(e.id))return;
      pendingEdits.add(e.id);
      for(const b of actions.querySelectorAll('button'))b.disabled=true;
      const verb=correct?'更正':'撤回';
      let ok=false;
      try{ok=await (correct?a.correct(e.id):a.revoke(e.id))}
      catch{/* 失败时保留原条目与重试入口，不将设备或网络错误原文写入档案。 */}
      finally{
        pendingEdits.delete(e.id);
        for(const b of actions.querySelectorAll('button'))b.disabled=false;
      }
      report(ok?'已提交'+verb+'请求。':(correct&&a.correctionIssue?.(e.id))||
        '未能'+verb+'这条记录。请核对最新记录和同步权限后再试。',row.id);
    }
    if(e.passed&&e.independent&&typeof a.correct==='function')
      actions.append(confirmAction('更正为引导完成','仅更正这次作答，将重新计算对应能力。','确认更正',()=>submit(true)));
    actions.append(confirmAction('撤回这条','将重新计算对应能力与建议。','确认撤回',()=>submit(false)));
    return actions;
  }

  /** 只在展开条目时构建详细记录，避免首屏装载全部历史及用户填报文字。 */
  function describe(a,row,report){
    const detail=el('div',null,'ap-details'),line=el('div',null,'ap-line');
    const back=el('a','返回第 '+row.id+' 课 →');back.href=url(row.id);
    line.append(back,el('span',row.progress));
    if(row.skip){
      if(typeof row.skip.range==='string')line.append(el('span','跳过范围　'+row.skip.range));
      line.append(button('撤销快进',()=>{a.unskip(row.id);report('已撤销快进。课程勾选保持原样。',row.id)}));
    }
    detail.append(line);
    const record=row.record,p=record?.proof;
    if(record){
      const note=el('div',null,'ap-note');
      if(!record.proofOnly)note.append(el('p','自评　'+(window.RiverStudy?.states[record.state]||'待确认')));
      if(record.remoteQuestion)note.append(el('p','疑问正文仅在原设备。'));
      if(p)note.append(el('p',p.date+'　'+proofText(p)));
      detail.append(note);
    }
    if(!row.entries.length)detail.append(el('p','尚无核验记录。可以直接进课做短测。'));
    for(const e of row.entries){
      const entry=el('div',null,'ap-evidence');
      entry.dataset.evidenceId=e.id;entry.dataset.lesson=e.lessonId;entry.dataset.track=e.track;
      const note=el('div');
      note.append(el('span',evidenceText(a,e)));
      if(e.lessonId!==row.id)note.append(el('small','同一能力，原题在第 '+e.lessonId+' 课。'));
      if(!e.passed&&e.message)note.append(el('p',e.message));
      if(e.passed&&!e.independent)note.append(el('small','引导或重复作答仅作练习，换新输入可独立验证。'));
      if(e.version!==a.version)note.append(el('small','保留历史结果。当前状态按新版题库核对。'));
      entry.append(note,editControls(a,row,e,report));
      detail.append(entry);
    }
    return detail;
  }

  /** 挂到能力档案的独立区域。反复展开、返回及重复调用都不会登记学习日。 */
  function mount(host){
    const a=window.RiverAdaptive;
    if(!host||!a||host.dataset.bound||!window.RiverCourse)return;
    host.dataset.bound='true';
    const panel=host.closest('details');
    const catalog=window.RiverCourse.flatMap((week,i)=>week.days.map((day,j)=>{
      const id=(i+1)+'-'+(j+1),model=window.RiverLessons?.[id]||{};
      return {id,week:i+1,name:model.name||day.title,skill:model.skill,
        search:[id,model.name,model.question,day.title,week.title,...(model.terms||[]).map(t=>t[0])].join(' ').toLowerCase()};
    }));
    const title=el('div',null,'ap-head'),cap=el('strong'),query=el('input');
    const weekBar=el('div',null,'ap-weeks'),weekButtons=[],columns=el('div',null,'ap-columns');
    const list=el('div',null,'ap-list'),notify=el('div',null,'ap-feedback'),memory=el('p',null,'ap-memory');
    const controls=el('div',null,'ap-controls'),note=el('span');
    const opened=new Set();
    let week=0,onlyRecords=false;
    const share=summaryEditor(a,catalog,()=>week||1);
    notify.setAttribute('role','status');
    title.append(el('strong','十二周 · 能力核验'),el('span','原理和应用分开记录。勾选、浏览和自评都不会升级。'));
    query.type='search';query.placeholder='跨周查能力或问题';query.autocomplete='off';
    query.setAttribute('aria-label',query.placeholder);
    controls.append(cap,query,checkbox('只看有记录的课',e=>{onlyRecords=e.target.checked;render()}),note);
    weekBar.setAttribute('role','group');weekBar.setAttribute('aria-label','选择核验周次');
    for(const [i,w] of window.RiverCourse.entries()){
      const b=button(String(i+1).padStart(2,'0'),()=>{
        if(week!==i+1){week=i+1;share.scopeChanged()}
        query.value='';render();list.scrollTop=0;
      });
      b.setAttribute('aria-label','第 '+(i+1)+' 周 '+w.title);
      b.title=w.title;weekBar.append(b);weekButtons.push(b);
    }
    columns.append(el('span','能力与课次'),...tracks.map(([,label])=>el('span',label)));
    const guide=fold('如何读核验记录','ap-guide');
    guide.append(el('p','首次无提示通过计为独立通过。再用实质不同的输入独立通过，才计换条件复验通过。历史通过记录保留，答错一次只提示相应薄弱点。'));
    guide.append(el('p','层次只描述每道题考什么。模拟通过不能证明实机指标或外部代码正确。电脑复跑和板上实测可在课内点「记实践」，写下平台、条件和结果。'));
    for(const [i,[,text]] of levels.entries()){
      const point=el('p');point.append(el('b',level(i+1)),el('span',text));guide.append(point);
    }
    const end=el('div',null,'ap-foot');
    end.append(guide,share.dialog,confirmAction('清除日课核验记录',
      '将清除全部十二周的核验、快进、学习断点和当前摘要草稿，无法恢复。原勾选、自评、实践与工程记录保留。'+
      (window.RiverSync?.status?.().paired?'已同步的本设备日课核验和断点会申请撤回。暂停期间保留待发，Git 历史仍会保留。':''),'确认清除',()=>{
        a.clear();share.discard();opened.clear();render();report('日课核验记录已清除。');
      }));
    host.append(title,memory,weekBar,controls,columns,list,notify,end);

    function report(message,id){
      notify.textContent=message;
      // 保存时产生的 change 事件会重建列表，待本轮刷新完成再还原焦点。
      queueMicrotask(()=>{
        // 异步提交期间用户可能已经转去编辑摘要，只有焦点随旧按钮移除时才归还到原课。
        if(document.activeElement!==document.body&&!list.contains(document.activeElement))return;
        const target=(id&&list.querySelector('[data-course-id="'+id+'"] summary'))||notify;
        if(target===notify)notify.tabIndex=-1;
        target.focus({preventScroll:true});
      });
    }
    function render(){
      if(panel&&!panel.open)return;
      const snap=snapshot(a,catalog);
      if(!week){
        week=snap.rows.find(l=>l.id===snap.route.lessonId)?.week||1;
        share.scopeChanged();
      }
      const term=query.value.trim().toLowerCase();
      const selected=snap.rows.filter(l=>(term?l.search.includes(term):l.week===week)
        &&(!onlyRecords||l.entries.length||l.manual||l.session||l.record||l.skip));
      cap.textContent=term?'全部周次':'第 '+week+' 周 · '+window.RiverCourse[week-1].title;
      note.textContent=selected.length+' 课';
      weekButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!term&&i+1===week)));
      memory.hidden=!a.memory();
      memory.textContent=memory.hidden?'':'浏览器未能保存记录。本页可继续练习，关闭后本次变化可能丢失。';
      const y=list.scrollTop,fragment=document.createDocumentFragment();
      for(const l of selected){
        const item=fold('','ap-row'),summary=item.firstChild,title=el('span',null,'ap-title');
        item.dataset.courseId=l.id;
        title.append(el('small',l.id),el('b',l.name));
        summary.append(title);
        l.states.forEach((state,index)=>{
          const mark=el('span',null,'ap-track is-'+stateClass(state));
          mark.append(el('small',tracks[index][1]),el('span',state));
          summary.append(mark);
        });
        function expand(){
          if(!item.isConnected)return;
          if(item.open){opened.add(l.id);if(!item.children[1])item.append(describe(a,l,report))}
          else opened.delete(l.id);
        }
        item.ontoggle=expand;
        if(opened.has(l.id)){item.open=true;item.append(describe(a,l,report))}
        fragment.append(item);
      }
      if(!selected.length)fragment.append(el('p','没有匹配的课。试试清空关键词或取消「只看有记录的课」。'));
      list.replaceChildren(fragment);list.scrollTop=y;
    }
    query.oninput=()=>{render();list.scrollTop=0};
    panel?.addEventListener('toggle',render);
    let pending=false;
    function sync(){
      share.stale();
      if(pending||(panel&&!panel.open))return;
      pending=true;queueMicrotask(()=>{pending=false;render()});
    }
    for(const evt of ['river-adaptive-change','river-study-change','river-course-change'])document.addEventListener(evt,sync);
    addEventListener('pageshow',e=>{if(e.persisted)sync()});
    render();
  }
  window.RiverAdaptiveProfile={mount};
  document.addEventListener('DOMContentLoaded',()=>mount(document.getElementById('td-adaptive-profile')),{once:true});
})();
