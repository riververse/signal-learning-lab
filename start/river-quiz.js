/* 桌面与随身读本共用的随堂短测。题目由正式周模型还原，只有用户主动提交时调用
 * RiverAdaptive.grade。选读题只在本页解释选项，不写技能记录，也不向进度摘要另报一次。 */
(()=>{
  'use strict';
  const VERSION=1, tracks=['theory','practice'];
  const lessonKey=id=>/^course-((?:[1-9]|1[0-2])-[1-6])$/.exec(id)?.[1]||'';
  const firstN=lesson=>['1-1','1-2','4-2'].includes(lesson)?900000:0;
  const validN=n=>Number.isInteger(n)&&n>=0&&n<1000000;
  const browsing=options=>options?.temporary===true||options?.browse===true;
  // 查阅题目保留本机输入；不经同步队列，也不挪动当前主线。真实提交仍走同一个判题器。
  const checkpoint=(id,temporary)=>temporary?window.RiverResume.local('browse-quiz/'+id):window.RiverResume.get('quiz/'+id);
  const same=(a,b)=>!!a&&!!b&&a.version===b.version&&a.track===b.track&&a.n===b.n;
  // 每课分别标出数学依据与工程判据所在的正文小节。使用稳定 ID，排版调整不影响回读。
  // 点击时还会和当前课件目录逐项核对。这里不复制标题、答案、分数或学员状态。
  const reviewSections={
    '1-1':['queue-boundary','integer-budget'], '1-2':['index-gap','manifest'],
    '1-3':['frame-check','read-tail'], '1-4':['read-deadline','commit-order'],
    '1-5':['clock-difference-sign','three-verdicts'], '1-6':['cached-age','replay-script'],
    '2-1':['response-timeline','arrival-order'], '2-2':['backlog-slope','count-slots'],
    '2-3':['owner-window','copy-deadline'], '2-4':['callback-order','latch-config'],
    '2-5':['display-age','archive-policy'], '2-6':['reference-value','first-deviation'],
    '3-1':['fold-frequency','repeat-acquisition'], '3-2':['frequency-grid','fft-peaks'],
    '3-3':['pad-or-record','compare-windows'], '3-4':['gap-distance','gap-check'],
    '3-5':['cycles-per-turn','false-order'], '3-6':['edge-difference','report-verdict'],
    '4-1':['impulse-shape','step-from-pulse'], '4-2':['threshold','window-choice'],
    '4-3':['block-seam','split-test'], '4-4':['alias-location','inject-location'],
    '4-5':['deadline-start','select-under-budget'], '4-6':['chain-range','calibration-codes'],
    '5-1':['midpoint-check','rank-test'], '5-2':['table-brackets','fit-against-table'],
    '5-3':['undo-axes','ellipse-origin'], '5-4':['phase-only','phase-coupling'],
    '5-5':['extrapolation-gap','probe-status'], '5-6':['wrap-residual','plot-residuals'],
    '6-1':['signed-counts','bound-from-speed'], '6-2':['span-endpoints','resolution-time'],
    '6-3':['quadrant-and-turn','ambiguity-after-drop'], '6-4':['capture-vs-arrival','time-state'],
    '6-5':['first-mixed-window','window-limit'], '6-6':['negative-threshold','score-and-handoff'],
    '7-1':['signed-edge','widen-in-time'], '7-2':['paper-oracle','tolerance'],
    '7-3':['interleave','axis-contract'], '7-4':['clock-wrap','commit-history'],
    '7-5':['time-segments','timing-attribution'], '7-6':['port-python','port-failure'],
    '8-1':['preemption-windows','release-cliff'], '8-2':['tail','missing-evidence'],
    '8-3':['deadline-order','admission'], '8-4':['heartbeat','streak'],
    '8-5':['event-order','match-pair'], '8-6':['restart-grid','commit-point'],
    '9-1':['gap-decay','identify-load'], '9-2':['euler-slope','same-instant'],
    '9-3':['exact-weight','pulse-log'], '9-4':['stable-range','load-margin'],
    '9-5':['restore-temperature','relative-progress'], '9-6':['tick-versus-step','alignment-test'],
    '10-1':['old-integral','trace-order'], '10-2':['balance-speed','tail-and-peak'],
    '10-3':['last-outside','delay-failure'], '10-4':['direction-test','exit-limit'],
    '10-5':['variance-minimum','missing-source'], '10-6':['criteria','six-tests'],
    '11-1':['strength-alarm','separate-amplitude'], '11-2':['energy-fraction','valid-zero'],
    '11-3':['midpoint','degenerate-centers'], '11-4':['overlap','shift-peaks'],
    '11-5':['loss-ledger','weighted-score'], '11-6':['fresh-window','queue-growth'],
    '12-1':['end-of-window','clock-evidence'], '12-2':['manifest-check','boundary-errors'],
    '12-3':['one-way-limits','pending-deadline'], '12-4':['slot-history','delivery-ledger'],
    '12-5':['exclusive-window','review-contract'], '12-6':['independent-replay','evidence-handoff']
  };
  /** 优先按首个出错字段细分。题库的自定义落点、软件题和旧版目录仍沿用原约定。 */
  function reviewTarget(lesson,track,field){
    if(lesson==='1-1'){
      if(field==='角速度'||field==='通信')return 'sample-age';
      if(field==='位置精度')return 'queue-boundary';
    }
    if(lesson==='1-2'&&field==='证据范围')return 'manifest';
    if(lesson==='3-4'&&field==='累计错相')return 'phase-cost';
    if(lesson==='4-2'&&['滤波可用时间','五点方案'].includes(field))return 'window-tradeoff';
    if(lesson==='5-3'&&field==='方向角')return 'angle-quadrant';
    if(lesson==='7-2'&&field?.includes('应报什么'))return 'zero-or-missing';
    if(lesson==='10-3'&&field==='反馈年龄')return 'delay-sign';
    if(lesson==='11-6'&&field==='板上最慢耗时')return 'device-report';
    if(lesson==='12-5'&&field==='快照净空间需求')return 'peak-memory';
    return reviewSections[lesson]?.[track==='practice'?1:0];
  }
  const tag=(name,cls,text)=>{
    const el=document.createElement(name);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  function lookup(id,provided){
    return provided||window.RiverLessonReading?.get(id)||window.RiverReadingIndex?.get(id)||
      window.RiverPocket?.find(a=>a.id===id)||{id,title:window.RiverLessons?.[lessonKey(id)]?.name||'随堂练习'};
  }
  function validPoint(p){
    return p?.version===VERSION&&tracks.includes(p.track)&&validN(p.n)&&[0,1,2].includes(p.hint)&&
      typeof p.submitted==='boolean'&&['read','day','today','review'].includes(p.source);
  }
  function question(id,article,p){
    const lesson=lessonKey(id);
    if(lesson)return window.RiverLessons?.[lesson]?.variant?.(p.track,p.n,'quiz');
    const local=window.RiverWorkshops?.[id]?.quiz||article.quiz;
    if(!Array.isArray(local?.choices)||!local.choices[local.correct]||!Array.isArray(local.feedback))return;
    return {
      prompt:local.prompt,back:local.back,correct:local.correct,feedback:local.feedback,
      fields:[{label:'选出最符合条件的一项',options:local.choices,answer:local.choices[local.correct],ordered:local.ordered}],
      hint:'先找出题干里发生变化的条件。原先不受影响的结果，现在是否仍应保持不变？',
      steps:[local.feedback[local.correct]]
    };
  }
  // 快照只含公开的题号和曝光状态。即使未授权传递草稿，另一端也能重建同一题。
  function point(id,options={}){
    const R=window.RiverResume,A=window.RiverAdaptive,lesson=lessonKey(id);
    const saved=checkpoint(id,browsing(options)),prior=validPoint(saved)?saved:null;
    const review=options.practice===true||options.source==='review';
    const preferred=lesson&&A?.suggest?.(lesson)?.track;
    const track=tracks.includes(options.track)?options.track:
      (review&&preferred?preferred:prior?.track||preferred||'theory');
    const source=review?'review':['day','today'].includes(options.source)?options.source:'read';
    if(prior?.track===track&&(!review||!prior.submitted))return {...prior};
    const t=lesson&&A?.read().trials?.[lesson+'/'+track+(browsing(options)?'/browse':'/quiz')];
    const n=prior?.track===track?prior.n:t?.version===A?.version&&validN(t?.n)?t.n:firstN(lesson);
    const p={track,n,version:VERSION,hint:0,submitted:false,source};
    // 明确预约的下一次练习采用同一轨道的新条件。单纯恢复不能换题或写入练习日。
    if(review&&lesson&&(prior?.track===track&&prior.submitted||t?.submitted)){
      p.n=nextNumber(lesson,track,n);
    }else if(t?.n===n&&t?.version===A?.version){
      p.hint=t.answerSeen?2:t.hint?1:0;
      p.submitted=!!t.submitted;
    }
    return p;
  }
  function nextNumber(lesson,track,n){
    const A=window.RiverAdaptive,m=window.RiverLessons[lesson],seen=A.quizHistory(lesson,track);
    const signature=i=>A.instance(m.variant(track,i,'quiz')),before=signature(n);
    let next;
    for(let i=n+1;i<=n+64&&validN(i);i++){
      const value=signature(i);
      if(before===value)continue;
      next??=i;
      if(!seen(value))return i;
    }
    return next??n;
  }
  /** 在课尾预览当前题干，返回纯文本。未加载的模型不猜题，也不记录提示曝光。 */
  function preview(id,article,options={}){
    return question(id,lookup(id,article),point(id,options))?.prompt||'';
  }
  /** 由正文或实验在关键结论实际进入视口后调用，参数为文章、变式、轨道、帮助程度。 */
  function expose(id,n,track='theory',level=2){
    const lesson=lessonKey(id);
    if(!lesson||!tracks.includes(track)||!validN(n)||![1,2].includes(level))return;
    if(window.RiverAdaptive?.exposeQuiz)window.RiverAdaptive.exposeQuiz(lesson,track,n,level);
    else{
      const R=window.RiverResume,key='seen/'+id+'/'+track+'/'+n;
      if(R&&(R.get(key)||0)<level)R.set(key,level);
    }
  }
  // 草稿是独立的私密对象。选择题只存题库原序号，恢复后按同一序号映射文字和解析。
  // 不兼容的旧稿保留在原存储中，不能把另一题的数字当作这道题的输入。
  function restoreDraft(record,p,q){
    if(typeof record?.text!=='string'||record.text.length>4096)return;
    try{
      const draft=JSON.parse(record.text);
      if(!same(draft,p)||!Array.isArray(draft.values)||draft.values.length!==q.fields.length)return;
      return q.fields.map((f,i)=>{
        const v=draft.values[i];
        if(typeof v!=='string'||v.length>80)return '';
        return f.options&&!f.options.some((_,j)=>String(j)===v)?'':v;
      });
    }catch{return}
  }
  /**
   * 在 host 挂载文章 id 对应的试题。options 可指定 track、复练 practice、来源 source、
   * 读本 article、导航回调和手机的 head/dock/scroll。返回卸载函数，路由切换时调用。
   * 所有 DOM 输入都当作文本，绝不从断点读取题面、正确答案或拼接可执行内容。
   */
  function mount(host,id,options={}){
    const R=window.RiverResume,A=window.RiverAdaptive,M=window.RiverMobile;
    const lesson=lessonKey(id),article=lookup(id,options.article),mobile=!!(M&&options.head&&options.dock);
    const root=tag('div','river-quiz'+(mobile?' pad':' rq-desktop'));
    const form=tag('div','rq-body'),dock=options.dock||tag('div','rq-dock');
    const key='quiz/'+id,draftKey='draft/'+id;
    const temporary=browsing(options),scope=temporary?'browse':'quiz';
    const ownDraft=()=>temporary?R.local('browse-'+draftKey):R.get(draftKey);
    const writeDraft=value=>temporary?R.local('browse-'+draftKey,value):R.set(draftKey,value);
    const icon=(el,name,size=16)=>{
      if(mobile&&name)el.insertAdjacentHTML('beforeend',M.icon(name,size));
      return el;
    };
    function button(label,action,symbol,cls='tlink rq-action'){
      const b=tag('button',cls,label);
      b.type='button';b.dataset.rq=action;
      return icon(b,symbol,cls.includes('btn')?18:16);
    }
    const pair=(...children)=>{
      const el=tag('div','rq-spread');el.append(...children);return el;
    };
    let p=point(id,options),q,values,result,showHint=false,revealed=false,reviewOnly=false,disposed=false;
    let original=checkpoint(id,temporary),dirty=false,loadedDraft,oldVersion=false,lastSubmission,remoteDraft;
    const controls=[];
    const isActive=()=>!disposed&&(!options.active||options.active());
    const selected=(f,i)=>f.options?f.options[Number(values[i])]||'':values[i];
    const back=()=>options.back?.();
    const heading=()=>p.track==='practice'?'工程判断':'随堂短测';
    host.replaceChildren(root);root.append(form);
    if(!options.dock)root.append(dock);
    function header(){
      if(!mobile)return;
      const star=!!R.get('star/'+id);
      M.subhead(heading(),M.ib('chat','rq-ask','随文提问')+
        M.ib('bookmark','rq-star',star?'取消收藏':'收藏本篇',star));
    }
    function load(){
      q=question(id,article,p);
      original=checkpoint(id,temporary);oldVersion=!!original&&!validPoint(original);
      loadedDraft=ownDraft();dirty=false;remoteDraft=null;
      showHint=false;revealed=false;result=null;
      header();
      if(!q||!q.fields?.length||lesson&&!A?.prepareQuiz){
        form.replaceChildren(tag('p','notice','本课题目尚未载入，原有进度已保留。'),
          button('重试','retry'),button('回看原文','read'));
        dock.replaceChildren(button('返回','back',null,'btn outline'));
        return;
      }
      const draft=restoreDraft(loadedDraft,p,q);
      values=draft||q.fields.map(()=>'');
      const seen=lesson&&A.quizHistory(lesson,p.track)(A.instance(q));
      reviewOnly=!!(seen&&!p.submitted&&!p.hint)||(!lesson&&p.submitted);
      draw();
    }
    // 订阅来的新题不会覆盖正在填写的旧题。切题后再提交前核对变式，避免交错写入。
    function current(){
      const saved=checkpoint(id,temporary);
      if(!validPoint(saved))return !saved&&!original;
      if(same(saved,p)){
        p.hint=Math.max(p.hint,saved.hint);
        p.submitted ||= saved.submitted;
        return true;
      }
      return same(saved,original)&&saved.submitted===original.submitted&&saved.hint===original.hint;
    }
    function persist(){
      if(temporary){R.local('browse-'+key,{...p});original={...p};return}
      const prior=R.get(key);
      if(!same(prior,p)||prior.hint!==p.hint||prior.source!==p.source||prior.submitted!==p.submitted){
        R.set(key,{...p});original={...p};
      }
      const active=R.current();
      if(active?.key!==key||active?.meta?.remote)R.focus(key);
    }
    function flush(){
      if(!dirty)return;
      dirty=false;
      const text=JSON.stringify({track:p.track,n:p.n,version:p.version,values});
      if(values.some(Boolean)){
        if(text!==loadedDraft?.text)writeDraft({text});
        loadedDraft={text};
      }else if(loadedDraft){
        writeDraft(null);loadedDraft=null;
      }
    }
    function edit(i,value){
      if(disposed||result?.passed)return;
      values[i]=value;dirty=true;lastSubmission=null;
      if(current())persist();
      // 先落到本机。RiverResume 按对象合并连续编辑并在输入停顿后入队；
      // 这样刚输入就切后台或进程意外退出时，也能在同一题恢复最后一个字符。
      flush();
      const c=controls[i];
      if(c.field.classList.contains('rq-mistake')){
        c.field.classList.remove('rq-mistake');c.issue.replaceChildren();
        c.input?.removeAttribute('aria-invalid');
      }
      if(c.opts)for(const b of c.opts)b.setAttribute('aria-pressed',String(b.dataset.option===value));
    }
    // 双端并发的两份草稿由同步面板统一处理。已确认的单向接续只更新同题的可编辑项，
    // 不抢当前输入法的焦点，也不能因为收到选项编号就触发本地判题或反向写回。
    function restoreRemote(){
      if(!remoteDraft)return;
      loadedDraft=remoteDraft.record;
      values=remoteDraft.values;remoteDraft=null;
      form.querySelector('.rq-remote')?.remove();
      controls.forEach(({field,issue,input,opts},i)=>{
        issue.replaceChildren();field.classList.remove('rq-mistake');
        if(input){input.value=values[i];input.removeAttribute('aria-invalid')}
        if(opts)for(const opt of opts)opt.setAttribute('aria-pressed',String(opt.dataset.option===values[i]));
      });
    }
    function receive({keys,remote}){
      if(lesson==='1-1'&&keys.includes('lab/angle')&&isActive())refreshAngle();
      if(temporary||!remote||!keys.includes(draftKey)||!isActive()||!q||result?.passed||!same(R.get(key),p))return;
      const record=R.get(draftKey);
      const incoming=record?restoreDraft(record,p,q):q.fields.map(()=>'');
      if(!incoming||record?.text===loadedDraft?.text)return;
      remoteDraft={record,values:incoming};
      if(!root.contains(document.activeElement)&&!dirty)return restoreRemote();
      form.querySelector('.rq-remote')?.remove();
      const box=tag('div','notice rq-remote',(R.meta(draftKey)?.label||'另一端')+'的草稿已更新');
      box.append(pair(button('使用新草稿','restore'),button('保留当前输入','keep')));
      form.append(box);
    }
    function prepare(){
      if(!current()){
        form.querySelector('.rq-warning')?.remove();
        const warning=tag('p','notice rq-warning','另一端的题目已更新。已保留输入，请先核对条件再提交。');
        warning.setAttribute('role','alert');form.prepend(warning);warning.scrollIntoView({block:'nearest'});
        return false;
      }
      flush();
      if(lesson)A.prepareQuiz(lesson,p.track,p.n,p,scope);
      return true;
    }
    function help(level){
      if(!prepare())return;
      if(lesson)A.assist(lesson,p.track,level,scope);
      p.hint=Math.max(p.hint,level);persist();
      showHint=level===1;revealed=level===2;draw();
      form.querySelector('.rq-help')?.scrollIntoView({block:'nearest'});
    }
    function drawField(f,i){
      const field=tag('div','rq-field'),title=tag('strong','',f.label+(result?.passed?'　✓':''));
      const issue=tag('div'),c={field,issue};controls.push(c);
      issue.id='rq-issue-'+i;
      field.append(title);
      if(f.options){
        field.setAttribute('role','group');field.setAttribute('aria-label',f.label);
        const seed=lesson?[lesson,p.track,p.n,i,VERSION].join('/'):id+'/reading/0/0/1';
        const order=A?.optionIds?.(f.options,seed,f.ordered)||f.options.map((_,j)=>j);
        c.opts=order.map((j,k)=>{
          const option=button('','pick',null,'rq-choice');
          option.dataset.field=i;option.dataset.option=j;
          option.setAttribute('aria-pressed',String(values[i]===String(j)));
          option.disabled=!!result?.passed;
          option.append(tag('i','',String.fromCharCode(65+k)),tag('span','',f.options[j]));
          field.append(option);return option;
        });
      }else{
        const box=tag('label','rq-input'),input=tag('input');
        c.input=input;input.type='text';input.inputMode='decimal';input.autocomplete='off';
        input.maxLength=80;input.placeholder='填入数值';input.value=values[i];input.dataset.field=i;
        input.readOnly=!!result?.passed;
        input.setAttribute('aria-label',f.label+(f.unit?'，单位 '+f.unit:''));
        input.setAttribute('aria-describedby',issue.id);
        input.addEventListener('input',()=>edit(i,input.value));
        input.addEventListener('blur',flush);
        input.addEventListener('keydown',e=>{
          if(e.key!=='Enter'||e.isComposing||input.readOnly)return;
          e.preventDefault();
          if(controls[i+1]?.input)controls[i+1].input.focus();
          else{input.blur();submit()}
        });
        box.append(input,tag('b','',f.unit));field.append(box);
        if(f.tol)field.append(tag('small','dim','允许偏差 ±'+f.tol+' '+(f.unit||'')));
      }
      field.append(issue);form.append(field);
    }
    /** 仅在判题器已经确认首错后显示一条可选的微型练习。
     * 缺项、版本冲突及普通阅读题不走此分支。这里只读教学稿，展开不产生第二条作答证据。 */
    function firstRepair(index){
      const field=q.fields[index];
      // 首个五点题的原始 remedial 专指误把拍数当间隔数，不能套给填错单位或群延迟的人。
      if(lesson==='4-2'&&q.axis){
        const given=Number(values[index]);
        if(given===190||given===200)return '给同一个样本写两个标签，一个标位置，一个标采样时刻。问题要的是哪一个标签？';
        if(given===q.period*(q.axis.length-1)/2)return '若窗口里已有三个新读数，另外两个仍是旧值，先估计这时走完了变化量的几成。窗口中心与九成门槛重合吗？';
        return '先换成三点平均。首拍记作 0 ms，之后每隔 2 ms 换入一个新读数。旧读数全部移出时，过去了几个间隔？';
      }
      if(lesson==='4-2'&&field.label==='滤波可用时间')return '把总时限画成一条线，先划去采样和发送占用的部分。滤波能使用哪一段？如果发送耗时增加，剩余时间怎样变？';
      if(lesson==='1-1'&&field.label==='通信')return '先遮住收齐数据以后的时间。只移动控制任务的取数时刻，收齐数据的时间会改变吗？';
      if(lesson==='1-1'&&field.label.startsWith('最长排队'))return '先换一组数。假设位置从采样到使用最多能等 10.6 μs，通信已用 8 μs。排队只能取整数微秒，试把 2 μs 和 3 μs 分别加回去，哪一个会越界？';
      return q.remedial;
    }
    function issueAt(index,text,repair=false){
      const c=controls[index],box=tag('div','rq-error');
      const f=q.fields[index];
      if(f.range&&f.caption){
        const interval=tag('div','rq-axis');
        interval.append(tag('b','',f.caption),tag('span','',f.range.join(' → ')+' μs'));
        box.append(interval);
      }
      if(q.axis&&Number(values[index])===q.period*q.axis.length){
        const axis=tag('div','rq-axis');
        // 首次把拍次当成间隔数时，让读者自己补出最后一个时刻。
        // 仅改显示用副本，第二次核对和完整解析仍使用题目原来的时间轴。
        const ticks=q.axis.slice(1);
        if(repair&&lesson==='4-2'&&ticks.length)ticks[ticks.length-1]='？';
        axis.append(tag('b','','首拍 0'),tag('span','',' → '+ticks.join(' → ')+' ms'));
        box.append(axis);
      }
      box.append(document.createTextNode(text));box.setAttribute('role','alert');
      c.field.classList.add('rq-mistake');c.issue.replaceChildren(box);
      const task=repair&&firstRepair(index);
      if(task&&task!==text){
        const fold=tag('details','rq-repair');
        fold.append(tag('summary','','先拆一步'),tag('p','',task));
        fold.ontoggle=()=>{if(fold.open&&fold.isConnected&&isActive())fold.scrollIntoView({block:'nearest'})};
        c.issue.append(fold);
      }
      c.input?.setAttribute('aria-invalid','true');
      c.field.scrollIntoView({block:'nearest'});
    }
    // 实验是可回看的运动条件。短测有自己的通信时间、残差和排队约束，题号及草稿不可随调档改变。
    // 直接从通知或恢复入口打开短测时，仪表脚本可能尚未加载。复用本周已加载的课程模型即可。
    let angleOpen=false;
    function refreshAngle(){
      const note=form.querySelector('.rq-angle');
      if(!note)return;
      const state=window.RiverLabs?.state?.('angle',{temporary,session:options.session})||R.get('lab/angle');
      const queue=state?.queue??18;
      const report=window.RiverLessons['1-1'].run({rpm:1200,comm:120,queue,budget:1});
      const [age,,lag]=report.rows[2];
      const left=1e6-Math.round(lag*1e6);
      note.querySelector('summary').textContent='课内对照 · 排队 '+queue+' μs';
      const detail=note.querySelector('p');
      const text='仪表只算运动。1200 转/分，通信 120 μs，帧龄 '+age+' μs，滞后 '+
        lag.toFixed(4)+'°，'+(left<0?'超出 ':'还剩 ')+(Math.abs(left)/1e6).toFixed(4)+
        '°。标定残差指校正后仍留下的偏差。若题中给出残差，按题中条件另算。';
      detail.replaceChildren();
      if(window.RiverReaderCore?.units)window.RiverReaderCore.units(detail,text);
      else detail.textContent=text;
    }
    function draw(){
      controls.length=0;form.replaceChildren();
      root.dataset.track=p.track;root.dataset.n=p.n;root.dataset.version=VERSION;
      const byline=lesson?'第 '+lesson.split('-')[0]+' 周　/　第 '+lesson.split('-')[1]+' 课':article.topic||'软件方法';
      const mode=reviewOnly?'原题回顾':p.n!==firstN(lesson)?'再练一次':'独立试一试';
      form.append(tag('div','rq-byline',byline+'　·　'+(temporary?'临时查阅':mode)),tag('h1','big',article.title),
        tag('p','rq-stem',q.prompt));
      if(lesson==='1-1'&&window.RiverLessons?.[lesson]?.run){
        const note=tag('details','rq-angle dim');
        note.open=angleOpen;
        note.append(tag('summary'),tag('p'));
        note.ontoggle=()=>{if(note.isConnected)angleOpen=note.open};
        form.querySelector('.rq-stem').before(note);
        refreshAngle();
      }
      if(oldVersion)form.append(tag('p','notice','已有题目版本无法识别。已保留原记录，请先更新读本。'));
      if(!result&&!showHint&&!revealed){
        if(p.submitted||p.hint||reviewOnly)form.append(tag('p','dim',
          (p.submitted?'本题已提交。':p.hint===2?'本题已看过解析。':p.hint?'本题已用过提示。':'这组条件已经见过。')+
          (lesson?'再次提交只作引导练习。':'仅回顾原题。')));
        if(!temporary&&same(original,p)&&R.meta?.(key)?.remote&&!restoreDraft(loadedDraft,p,q)){
          form.append(tag('p','dim','此处没有已授权的答题草稿。若已填写，原稿仍在原设备。'));
        }
      }
      q.fields.forEach(drawField);
      if(showHint&&!result?.passed)form.append(tag('div','notice rq-help',q.hint));
      if(revealed||result?.passed){
        const status=tag('div','notice rq-help');status.setAttribute('role','status');
        const label=revealed?'已查看解析 · 待独立验证':!lesson?'答对了 · 随堂练习':
          result.repeated?'原题回顾 · 未重复计分':result.independent?'独立通过 · 页面模拟':'答对了 · 引导下完成';
        status.append(tag('b','',label));
        if(revealed)for(const f of q.fields)status.append(tag('p','',f.label+'　'+f.answer+' '+(f.unit||'')));
        for(const s of q.steps||[])status.append(tag('p','',s));
        form.append(status);
      }
      if(result?.passed||revealed){
        if(lesson){
          const swap=button('','switch',null,'row rq-switch');
          const ico=icon(tag('span','sicon'),p.track==='practice'?'pulse':'chip',21);
          const caption=tag('span','grow');
          caption.append(tag('b','',p.track==='practice'?'检查数学原理':'换成工程判断'),
            tag('small','','单独验证另一项能力'));
          swap.append(ico,caption,icon(tag('span','end'),'right',17));form.append(swap);
        }
        form.append(pair(button('安排下次复练','later','return'),button('现在再练','next','arrow')));
      }else{
        form.append(pair(button(showHint?'收起提示':'给点提示','hint','bulb'),button('回看原文','read','book')));
        if(p.submitted||p.hint||reviewOnly)form.append(button('查看完整解析','reveal'));
        if(p.submitted&&!result||reviewOnly||result?.failures>=2)form.append(pair(button(lesson?'换一组条件':'原题回顾','next','arrow')));
      }
      if(!result?.passed)form.append(pair(temporary?button('返回原文','back','return'):button('跳过短测，仅标已读','finish','check')));
      if(R.get('review/'+id))form.append(tag('div','notice rq-later','已安排下次复练'));
      form.append(tag('p','dim',lesson?'只记录本题的模拟验证。看提示后答对记为引导完成。':
        '这道阅读检查不计入数学或工程达标。'));
      if(lesson)form.append(button('查看六步日课','day','cal'));
      if(result?.passed)dock.replaceChildren(button('返回','back',null,'btn outline'),
        button(temporary?'返回原文':'已读，今天到这里',temporary?'back':'finish',null,'btn primary grow'));
      else dock.replaceChildren(button('稍后复练','later',null,'btn outline'),
        button(p.submitted?'重新核对':'提交判断','submit','check','btn primary grow'));
    }
    function submit(){
      if(result?.passed)return;
      const missing=values.findIndex(v=>!v.trim());
      if(missing>=0){issueAt(missing,'请先完成这一项。未填写的内容不记为答错。');return}
      if(!prepare())return;
      if(lesson){
        const answers=q.fields.map((f,i)=>({value:selected(f,i),unit:f.unit||''}));
        result=A.grade(lesson,p.track,answers,p.n,scope);
        if(!result||result.stale){issueAt(0,result?.message||'题目版本已变化。请核对后再试。');return}
      }else{
        const passed=Number(values[0])===q.correct;
        result={passed,wrong:passed?-1:0,message:q.feedback[Number(values[0])],failures:passed?0:(result?.failures||0)+1};
      }
      p.submitted=true;
      if(!result.passed){
        p.hint=Math.max(p.hint,result.failures>=2?2:1);
        if(result.failures>=2)revealed=true;
      }else revealed=false;
      persist();showHint=false;draw();
      if(!result.passed){
        issueAt(result.wrong,result.message.replace(/^首个偏差在「.*?」。/,''),!!lesson&&result.failures===1);
      }else form.querySelector('[role=status]')?.scrollIntoView({block:'nearest'});
    }
    function changeQuestion(switchTrack){
      if(!prepare())return;
      if(switchTrack){
        const track=p.track==='theory'?'practice':'theory';
        p=point(id,{track,source:'read',temporary});
      }else if(lesson){
        const n=nextNumber(lesson,p.track,p.n);
        p={...p,n,hint:0,submitted:false,source:'review'};
      }else{
        p={...p,hint:0,submitted:true,source:'review'};
      }
      if(lesson)A.prepareQuiz(lesson,p.track,p.n,p,scope);
      persist();load();
      if(!lesson){values=q.fields.map(()=>'');draw()}
      (options.scroll||root).scrollTop=0;
    }
    /** 在实际点击回读时才装载索引。即使从短测冷启动，也不提前加载整周课文。
     * 等待目录期间切题、退出或提交时抛弃过期导航。老课件缺少目标时退回原有兼容入口。 */
    async function reviewReading(){
      const prior=q,attempt=result;
      const candidate=q?.back||reviewTarget(lesson,p.track,q?.fields?.[result?.wrong]?.label);
      if(!options.read)return R.go('read/'+id);
      if(!lesson||!candidate)return options.read(id,q?.back||'principle');
      if(mobile&&!window.RiverReaderCore?.lesson?.(id)){
        try{await M.load('reader-core.js','reader-map.js')}catch{/* 阅读页会独立重试并保留原题输入。 */}
      }
      if(!isActive()||prior!==q||attempt!==result)return;
      const sections=mobile?window.RiverReaderCore?.lesson?.(id)?.sections:article.sections;
      const fallback=lesson==='1-1'?'queue-boundary':'principle';
      const target=sections?.find(s=>s.id===candidate)||sections?.find(s=>s.id===fallback||s.legacy?.includes(fallback));
      return options.read(id,target?.id||fallback);
    }
    function click(e){
      const b=e.target.closest('button[data-rq]');
      if(!b||!isActive())return;
      // 判对后主按钮在原位变为“已读”。过滤同一位置的第二击，不误关题目或再判一次。
      if(lastSubmission&&e.detail>0&&performance.now()-lastSubmission.at<320&&
        Math.abs(e.clientX-lastSubmission.x)<5&&Math.abs(e.clientY-lastSubmission.y)<5&&
        (b.dataset.rq==='finish'||b.dataset.rq==='submit'))return;
      switch(b.dataset.rq){
        case 'restore':restoreRemote();break;
        case 'keep':
          if(remoteDraft){
            loadedDraft=remoteDraft.record;remoteDraft=null;
            dirty=true;flush();form.querySelector('.rq-remote')?.remove();
          }
          break;
        case 'pick':edit(Number(b.dataset.field),b.dataset.option);break;
        case 'submit':lastSubmission={at:performance.now(),x:e.clientX,y:e.clientY};submit();break;
        case 'hint':if(showHint){showHint=false;draw()}else help(1);break;
        case 'reveal':help(2);break;
        case 'next':changeQuestion(false);break;
        case 'switch':changeQuestion(true);break;
        case 'read':
          flush();if(q&&current()&&temporary)persist();
          reviewReading();
          break;
        case 'back':flush();back();break;
        case 'retry':R.go(key);break;
        case 'day':flush();if(options.day)options.day(id);else R.go('day/'+id);break;
        case 'finish':
          flush();
          if(window.RiverReading?.finish)window.RiverReading.finish(article);else R.set('done/'+id,true);
          if(options.finish)options.finish();else back();
          break;
        case 'later':
          flush();if(current()){p.source='review';persist()}
          if(window.RiverReading?.review)window.RiverReading.review(id,true);else R.set('review/'+id,true);
          options.toast?.('已安排下次复练');
          if(result?.passed||revealed){draw();form.querySelector('.rq-later')?.scrollIntoView({block:'nearest'})}
          else back();
          break;
      }
    }
    function headAction(e){
      const action=e.target.closest('[data-do]')?.dataset.do;
      if(action==='rq-ask')M.ask(id);
      if(action==='rq-star'){M.star(id);header()}
    }
    function visibility(){if(document.hidden)flush()}
    root.addEventListener('click',click);
    const unsubscribe=R.subscribe(receive);
    if(options.dock)dock.addEventListener('click',click);
    if(mobile)options.head.addEventListener('click',headAction);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',flush);
    load();
    return ()=>{
      disposed=true;flush();unsubscribe();
      root.removeEventListener('click',click);
      if(options.dock)dock.removeEventListener('click',click);
      if(mobile)options.head.removeEventListener('click',headAction);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',flush);
    };
  }
  window.RiverQuiz=Object.freeze({mount,preview,expose});
})();
