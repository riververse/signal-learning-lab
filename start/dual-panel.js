/* 双向续学的管理视图。复用原配对面板的返回栈、操作锁和状态提示。
 * 只有用户主动查看时才从本地取出草稿冲突或旧记录预览。任何文字都按纯文本显示。
 */
(()=>{
  'use strict';
  const scopes={basic:'基础进度',draft:'答题草稿',note:'个人笔记',question:'疑问正文'};
  const privateScopes=['draft','note','question'];
  const kinds={read:'阅读位置',reader:'段落位置',window:'滑动平均',done:'已读',day:'日课',quiz:'短测',lab:'实验',star:'收藏',
    review:'复练',chosen:'今日选读',paused:'学习暂停',question:'疑问状态',focus:'续学位置',
    seen:'提示与解答',closed:'结束今日学习',skip:'跳过',defer:'暂缓',
    fact:'学习事实',draft:'答题草稿',note:'个人笔记',qtext:'疑问正文'};
  const labs={filter:'五点滑动平均',angle:'角度误差',travel:'直线帧龄',diff:'采样间隔',
    perf:'固件回放',python:'函数试算'};
  const steps=['回忆','猜想','观察','理解','实现','迁移'];
  const clock=at=>Number.isFinite(Date.parse(at))?new Date(at).toLocaleString('zh-CN',{hour12:false}):'';
  const title=id=>{
    const m=/^course-(\d+)-(\d+)$/.exec(id);
    if(m)return '第 '+m[1]+' 周'+(m[2]==='6'?'实践':'第 '+m[2]+' 课');
    return window.RiverReadingIndex?.get?.(id)?.title||window.RiverPocket?.find?.(o=>o.id===id)?.title||id;
  };
  // 只从结构化标识提取可读位置，避免把问题随机编号、设备号或私人内容带到状态行。
  function name(key=''){
    const [kind,id]=key.split('/');
    if(!Object.hasOwn(kinds,kind))return '学习记录';
    if(!id||['fact','qtext','question','window'].includes(kind))return kinds[kind];
    return kinds[kind]+' · '+(kind==='lab'&&Object.hasOwn(labs,id)?labs[id]:title(id));
  }
  function describe(key,v){
    if(v==null)return '已删除';
    const [kind,id]=key.split('/');
    if(kind==='draft'){
      // 短测按题保存多个输入框，预览时分行展示。兼容早期只有纯文本的草稿。
      let draft=v;
      if(typeof v.text==='string')try{draft=JSON.parse(v.text)}catch{/* 普通草稿保留原样。 */}
      if(Array.isArray(draft?.values)&&draft.values.every(value=>typeof value==='string'))
        return draft.values.map(value=>value||'空白').join('\n');
    }
    if(['qtext','note','draft'].includes(kind))return v.text||'空白';
    if(kind==='focus')return name(v.target);
    if(kind==='chosen'||kind==='closed')return [title(v.id),v.date].filter(Boolean).join(' · ');
    if(kind==='seen')return v===2?'看过解答':'看过提示';
    if(kind==='defer')return v;
    if(kind==='quiz')return [v.track==='theory'?'数学原理':'工程判断','变式 '+v.n,v.submitted?'已提交':'未提交',
      ['未看提示','用过提示','看过答案'][v.hint]].join(' · ');
    if(kind==='day')return steps[v.step];
    if(kind==='read')return v.section+' · 第 '+(v.block+1)+' 段';
    if(kind==='reader')return [v.sectionId,v.blockId,'段内 '+Math.round(v.ratio*100)+'%',steps[v.step]].filter(Boolean).join(' · ');
    if(kind==='question')return title(v.id)+' · '+(v.solved?'已解决':'待解答');
    if(v===true)return '已设置';
    if(kind==='lab'||kind==='window'){
      if(id==='filter')return [(v.points||5)+' 点平均','采样周期 '+v.period+' ms','第 '+v.step+' 次采样',
        v.budget!=null?'时限 '+v.budget+' ms':'',v.cost!=null?'其他耗时 '+v.cost+' ms':'',
        v.noise!=null?'噪声 '+v.noise+' mm':''].filter(Boolean).join(' · ');
      if(id==='angle')return '排队 '+v.queue+' μs';
      if(id==='diff')return ['正常','晚 50 μs','缺一条','重复值'][v.sample]+' · 间隔 '+(v.index+1);
      if(id==='travel')return [v.mode==='direct'?'直接读取':'异步读取','周期 '+v.period+' μs',
        '解码 '+v.decode+' μs','传输 '+v.link+' μs','速度 '+v.speed+' m/s','其他 '+v.other+' μm',
        '预算 '+v.budget+' μm',v.loss?'丢帧':'无丢帧'].join(' · ');
      if(id==='perf')return '版本 '+v.version+' · 帧 '+v.frame;
      if(id==='python')return v.fn+' · 示例 '+(v.sample+1);
      if(Array.isArray(v.params))return '参数 '+v.params.join('、')+' · 步骤 '+v.step;
    }
    return '结构化记录';
  }
  /** 仅在首次授权的迁移步骤中调用。过滤服务已确认的记录、事实、私人正文和删除标记。
   * 无须读取旧私库，正式成绩仍由原协议提交。返回值与授权说明中逐条展示的内容一致。 */
  function migration(){
    const r=window.RiverResume,schema=window.RiverSchema;
    if(!r||!schema)return [];
    return r.entries().filter(([key,value])=>{
      const kind=key.split('/')[0];
      if(!Object.hasOwn(kinds,kind)||['draft','qtext','note','fact'].includes(kind)||value==null)return false;
      const meta=r.meta(key);
      return meta&&!meta.remote&&meta.version===0&&schema.valid(key,value);
    }).map(([key,value])=>({key,value}));
  }
  /** 只展示本机已核对的版本。远端发来 focus 指针时，目标内容需要另一次同来源的落盘，
   * 不能把本机后来改过的参数拼到旧回执。仅从公开的实验字段概述恢复位置。
   */
  function moment(entry,received=false){
    if(!entry||!clock(entry.at)||!Number.isSafeInteger(entry.version)||entry.version<1)return '';
    const r=window.RiverResume,key=entry.key;
    const meta=r?.meta(key),same=meta?.remote&&meta.version===entry.version&&meta.at===entry.at;
    let what=name(key);
    if(received&&same){
      const item=r.get(key);
      if(key==='focus'&&item?.target)what=item.target==='lab/filter'?'滑动平均实验位置':name(item.target);
      else if(key==='window/filter'&&item)what=item.points+' 点平均 · 第 '+item.step+' 次采样';
      else if(key.startsWith('day/')&&item)what+=' · '+steps[item.step];
      else if(key.startsWith('fact/')&&item?.lessonId)what+=' · '+title(item.lessonId);
    }
    return [entry.label?'来自'+entry.label:'',what,clock(entry.at),'版本 '+entry.version].filter(Boolean).join(' · ');
  }
  function summaryState(s,d){
    switch(s.summary){
      case 'off':return d.enabled&&d.write.includes('basic')?'双向可用 · 每日摘要待接入':'每日摘要待接入';
      case 'audit':return '只读核验中，未开启写入';
      case 'pending':return '上次核对时，已提交到中转 · 私库待更新';
      case 'live':return '上次核对时，私库已接管，没有待投递的摘要';
      case 'blocked':return '上次核对时，投递已停止。请在管理终端核对私库授权和接管状态';
      default:return '每日摘要待核对';
    }
  }
  // 本地落盘、中转确认和对端应用是三个独立动作。网络中断时，仍可查阅上次真实回执。
  function localState(state,s,d,device){
    if(state?.error)return state.error;
    if(state?.persistent===false)return '存储不可用，离开前请保留副本';
    if(!state?.persistent)return '可在本机继续学习';
    const text='已保存到这台'+device;
    if(s.paused)return text+'，恢复同步前不会发送';
    if(d.blocked||s.unbinding)return text+'，请先核对授权';
    if(navigator.onLine===false){
      const wait=s.pending+d.pending-(d.readerPending||0)>0||state.pending>0;
      return text+(wait&&s.enabled?'，联网后自动上传':'，目前离线');
    }
    if(state.pending)return text+'，正在加入待发队列';
    if((d.error||s.error)&&s.pending+d.pending)return text+'，请保留未确认的记录';
    return text;
  }

  /** 创建手机和桌面共用的视图。控件工厂、异步操作和返回动作由 progress-panel 注入。
   * 除界面刷新外没有后台任务，不创建队列或轮询。 */
  function create({main,el,p,button,row,lead,consent,change,perform,copy}){
    const cancel=()=>button('返回','cancel',()=>change(''),'line');
    function overview(block,s,d,receipt){
      const state=window.RiverResume?.status?.(),count=s.pending+d.pending;
      const device=s.deviceType==='android'||window.RiverResume?.mobile?'手机':'电脑';
      const add=(key,title,text,cls='')=>{
        const group=el('div',null,cls);
        group.dataset.receipt=key;
        const detail=el('dd'),parts=text.split(/(版本 \d+)/g);
        for(const part of parts)detail.append(/^版本 \d+$/.test(part)?el('span',part,'version'):part);
        group.append(el('dt',title),detail);block.append(group);
      };
      block.replaceChildren();
      add('local','本机保存',localState(state,s,d,device),state?.error||state?.persistent===false?'warn':'');
      add('pending','待发送',count?'待发送 '+count+' 条 · 学习事实 '+s.pending+'，续学 '+d.pending:'暂无待发记录');
      if(d.readerPending>0)add('reader','版本待更新','待发中有 '+d.readerPending+
        ' 条新版阅读、滑动平均或提示记录。中转尚未支持，已留在本机。中转升级后会自动补发。','warn');
      const sent=moment(d.last),received=moment(d.received,true);
      add('remote','中转确认',sent?(device+'已提交，'+(s.cloud?'中转数据库（D1）':'中转')+'已保存 · '+sent):'中转尚未确认任何续学断点');
      add('received','已接收并应用',received?(device+'已应用 · '+received):'这台'+device+'尚未接收其他设备的记录');
      // 续学指针和滤波参数分开提交。只展示已落盘的参数，独立标记来源与版本，避免误用指针的回执。
      const filterMeta=window.RiverResume?.meta('window/filter');
      if(d.read.includes('basic')&&filterMeta?.remote&&filterMeta.version>0){
        const sample=window.RiverResume.get('window/filter');
        if(sample)add('filter','滑动平均','已恢复'+(filterMeta.label||'另一端')+'上第 '+sample.step+
          ' 次采样的结果 · '+sample.points+' 点平均 · 周期 '+sample.period+' ms · 版本 '+filterMeta.version);
      }
      if(d.enabled&&(sent||s.submitted?.count))add('peer','另一端','本机无法确认另一端是否已应用。请在另一端核对「已接收并应用」。');
      add('conflicts','待解决冲突',d.conflicts.length+' 项',d.conflicts.length?'warn':'');
      if(s.cloud){
        if(s.submitted?.count&&clock(s.submitted.at))add('facts','学习事实','D1 已保存最近一批 '+s.submitted.count+' 条 · '+clock(s.submitted.at));
        add('summary','私库摘要',summaryState(s,d),s.summary==='blocked'||s.summary==='pending'?'warn':'');
        if(receipt)add('legacy','原私库回执',receipt);
        if(d.enabled)add('snapshot','初次接收',d.snapshot||d.cursor==null?'等待完整快照，尚未应用':'完整快照已应用');
      }else add('summary','私库摘要',receipt||'暂无成功提交');
    }
    function controls(d,s){
      const actions=row(button(d.blocked?'重新核对续学授权':d.enabled?'管理同步范围':'开启跨端续学','dual',()=>perform('capabilities'),'primary'));
      if(d.conflicts.length)actions.append(button('查看冲突 · '+d.conflicts.length,'conflicts',()=>change('conflicts'),'line'));
      if(window.RiverDual.copies?.().length)actions.append(button('本机保留的副本','copies',()=>change('copies'),'line'));
      main.append(actions);
      if(d.blocked)main.append(p('跨端续学已停止。请在管理终端核对短指纹。若设备已撤销，请先解绑，再用新码重新配对。','warn'));
      else if(d.enabled){
        const mode=scope=>!d.read.includes(scope)?'关闭':d.write.includes(scope)?'收发':'仅接收';
        const summary=p('','fields');
        summary.classList.add('ps-permissions');
        for(const k of Object.keys(scopes))summary.append(el('span',scopes[k]+' '+mode(k)));
        main.append(summary);
      }else main.append(p(s.cloud?'已配对，尚未开启跨端续学。请核对设备短指纹和权限。':
        '仅单向提交 · 开启跨端续学前会先核对中转能力，再由你选择接收和发送范围。'));
      if(d.controlPending)main.append(p('本机已缩小范围，中转尚未确认。恢复连接后请核对授权和已有副本。','warn'));
      if(s.cloud&&!d.blocked&&['pending','live','blocked','audit'].includes(s.summary)){
        main.append(row(button('核对摘要状态','summary-status',()=>perform('summary-status'),'line')),
          p('上方显示中转最近一次返回的投递状态。每日任务是否已读取摘要，需要单独核对。','fields'));
      }
      for(const scope of privateScopes)if(!d.blocked&&!d.controlPending&&d.purgeable?.includes(scope)){
        main.append(button('删除中转中的'+scopes[scope],'purge-'+scope,()=>change('purge-'+scope),'quiet'));
      }
    }
    function authorization(d,s){
      const first=!d.read.includes('basic');
      const allowed=scope=>!s.cloud||s.ceiling?.includes(scope);
      lead(first?'基础进度双向同步':'管理同步范围');
      if(s.cloud)main.append(p('本设备获准范围 · '+(Object.keys(scopes).filter(allowed).map(k=>scopes[k]).join('、')||'等待核对')),
        p('请用管理终端的设备列表核对短指纹。若需更多权限，请使用新配对码扩展上限，再分别确认两端范围。','fields'));
      main.append(p('只与同一私人学习空间内已授权的设备同步。接收用于恢复已有记录，发送只上传之后的变化。'+
        (s.cloud?'学习事实会送达中转，私库摘要另行接管。':'原有学习事实与待发批次仍按原授权提交。')),
        p('基础进度包括日课、阅读位置、练习状态、实验参数、收藏和疑问状态。正文另选。解绑可撤销本设备的授权。'));
      const grid=el('div',null,'scope'),boxes={};
      grid.append(el('strong','本设备'),el('b','接收'),el('b','发送'));
      for(const [scope,label] of Object.entries(scopes)){
        grid.append(el('span',label));
        for(const direction of ['read','write']){
          const b=el('input'),cell=el('label');
          b.type='checkbox';b.autocomplete='off';
          b.dataset.direction=direction;b.dataset.scope=scope;
          b.setAttribute('aria-label',(direction==='read'?'接收':'发送')+label);
          b.checked=first?scope==='basic':d[direction].includes(scope);
          if(scope!=='basic'&&!d.privateAvailable)b.checked=false;
          boxes[scope+direction]=b;cell.append(b);grid.append(cell);
        }
      }
      main.append(grid,p('发送需允许接收同一项。关闭基础接收会同时关闭所有续学范围。'+
        (s.cloud?'关闭发送时，未提交的学习事实暂存待核。':'原私库提交可用「暂停同步」停发。'),'fields'));
      if(!d.privateAvailable)main.append(p('中转尚未确认私人内容保护能力，三项正文均不可开启。','warn'));
      main.append(p('私人正文仅在获准设备和中转间传递。中转可读，加密保存每项最新版本至删除，不进入每日摘要。关闭发送会移除该项待发内容，保留本机原稿。已发出的请求可能仍生效。曾获发送权的设备关闭该项收发后，可单独删除中转副本。','privacy'));

      // 默认只取回本空间的已有状态。必须单独选择预览后，才读取允许合并的本机历史。
      const merge=el('input'),choice=el('label'),preview=el('div');
      let rows=[];
      merge.type='checkbox';merge.autocomplete='off';merge.dataset.action='merge';
      choice.append(merge,el('span','预览并合并本机已有记录'));
      if(first)main.append(p('历史处理 · 默认仅接收已有进度，不上传本机旧记录。此选择不影响今后新记录的发送权限。'),choice,preview);
      const selected=direction=>Object.keys(scopes).filter(k=>boxes[k+direction].checked);
      const guard=consent('已核对'+(s.cloud?'设备短指纹':'设备')+'和历史处理，确认以上同步范围',first?'确认开启':'保存范围','authorize',[],'primary',()=>{
        if(merge.checked&&JSON.stringify(rows)!==JSON.stringify(migration())){
          update();
          preview.prepend(p('本机历史已变化，请重新核对并确认。','warn'));return;
        }
        perform('authorize',{read:selected('read'),write:selected('write')},rows);
      });
      function update(e){
        const b=e?.target;
        if(b?.dataset.direction==='write'&&b.checked)boxes[b.dataset.scope+'read'].checked=true;
        for(const scope of Object.keys(scopes)){
          const lock=!allowed(scope)||(scope!=='basic'&&(!d.privateAvailable||!boxes.basicread.checked));
          const r=boxes[scope+'read'],w=boxes[scope+'write'];
          if(lock)r.checked=false;
          if(!r.checked)w.checked=false;
          r.disabled=lock;w.disabled=lock;
        }
        merge.disabled=!boxes.basicwrite.checked;
        if(merge.disabled)merge.checked=false;
        preview.replaceChildren();rows=merge.checked?migration():[];
        if(merge.checked){
          preview.append(p('可合并 '+rows.length+' 项，不含成绩和私人正文。'),
            p('当前待发 '+(s.pending+d.pending)+' 条，冲突 '+d.conflicts.length+' 项。成绩与撤回关系保留原编号，均不从历史补录。'+
              (s.legacy?'原服务另有 '+s.legacy.pending+' 条待发，不随本次迁移。':''),'fields'));
          if(rows.length)preview.append(list(rows,true));
        }
        guard.checked=false;
        guard.disabled=first&&!boxes.basicread.checked;
        guard.onchange();
      }
      grid.onchange=merge.onchange=update;update();
    }
    function list(rows,showValues=false){
      const ul=el('ul',null,'preview');
      ul.tabIndex=0;ul.setAttribute('aria-label',showValues?'准备合并的本机记录':'准备发送的续学记录');
      for(const {key,value} of rows){
        const li=el('li');li.append(el('b',name(key)));
        if(showValues)li.append(el('span',describe(key,value)));
        ul.append(li);
      }
      return ul;
    }
    function purge(scope){
      lead('删除中转中的'+scopes[scope]);
      main.append(p('将删除此学习空间内所有设备已提交的这类正文，保留删除标记。此操作无法撤回。本机原稿、其他设备的本地存档及离线备份不在删除范围内。其他设备仍有写权限时可能再次发送。','warn'));
      consent('确认删除该空间的全部'+scopes[scope]+'中转副本','确认删除','purge',[scope],'danger');
    }
    function variant(label,key,entry){
      const box=el('div',null,'variant');
      box.append(el('b',label),p([entry.label,clock(entry.at),entry.version?'版本 '+entry.version:'待确认'].filter(Boolean).join(' · '),'fields'),
        el('pre',describe(key,entry.value)));
      return box;
    }
    function conflicts(d){
      lead('选择要继续的版本');
      main.append(p('每次选取一份完整记录，不会自动判分。选「保留副本」会使用另一端版本，并把本机内容另存到这台设备。'));
      for(const {key,local,remote} of d.conflicts){
        const versions=el('div',null,'compare');
        versions.append(variant('本机',key,local),variant('另一端',key,remote));
        // 选择只针对眼前这两份。若比较时另一页继续编辑，由队列拒绝过期选择。
        const pick=(title,choice)=>button(title,choice,()=>perform('resolve',key,choice,remote.version,local.at),'line');
        main.append(el('strong',name(key)),versions,row(pick('保留本机','local'),pick('使用另一端','remote'),pick('保留副本','copy')));
      }
      if(!d.conflicts.length)main.append(p('暂无待处理的冲突。'));
      main.append(cancel());
    }
    function copies(){
      lead('本机保留的副本');
      for(const v of window.RiverDual.copies())main.append(variant(name(v.key),v.key,v));
      main.append(cancel());
    }
    // 手机编辑框只生成从结构化状态得到的摘要，不读原始自评文字、答题输入、疑问或笔记。
    function manual(){
      lead('手动整理学习摘要');
      const field=el('textarea'),tip=p('','fields');
      field.rows=9;field.autocomplete='off';field.spellcheck=false;field.setAttribute('aria-label','可编辑的学习摘要');
      tip.setAttribute('role','status');
      const refresh=()=>{
        const r=window.RiverResume,current=r?.current(),rows=prefix=>r?.entries(prefix)||[];
        const reviews=rows('review/').map(([key])=>title(key.slice(7)));
        field.value=['请按下面的学习记录安排一个今日任务，给出可复现的例子和验证标准。区分已读、做过和实际验证，不代为勾选。',
          '整理日期 '+new Date().toLocaleDateString('zh-CN'),
          '继续位置 '+(current?name(current.key):'暂无'),
          '已读 '+rows('done/').length+' 篇，待复练 '+reviews.length+' 项，未解决疑问 '+rows('question/').filter(([,v])=>!v.solved).length+' 条。',
          reviews.length?'待复练（前五项） '+reviews.slice(0,5).join('、'):''].filter(Boolean).join('\n');
        tip.textContent='';
      };
      refresh();
      const editor=el('div');editor.id='td-gpt';
      editor.append(p('只整理本机可见的位置和数量。可先编辑，再复制给每日学习路线。离开此页会丢弃这里的编辑。'),field,
        row(button('复制摘要','copy-summary',()=>copy(field,tip),'primary'),button('重新生成','redo',refresh,'line'),cancel()),tip);
      main.append(editor);
    }
    return {overview,controls,authorization,conflicts,copies,manual,list,purge};
  }
  window.RiverDualPanel=Object.freeze({create});
})();
