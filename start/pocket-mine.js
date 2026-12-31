/* 随身读本的个人页。这里只呈现正式教材、学习档案和设备队列的快照。
 * 查看记录、换周和调整阅读偏好不改变推荐方向，也不产生练习日或答题证据。 */
(()=>{
  'use strict';
  const M=window.RiverMobile, R=window.RiverResume, reading=window.RiverReading;
  const {esc,icon,btn,row,sect,empty,link}=M;
  const articles=new Map(RiverPocket.map(a=>[a.id,a]));
  const courses=RiverPocket.filter(a=>a.skill), weekOf=id=>Number(id?.split('-')[1])||0;
  const shortId=a=>a.id.slice(7);
  const tracks={theory:'原理与数学',practice:'实现与工程判断'};
  const independent=s=>s==='独立通过'||s==='换条件复验通过';
  const version=/RiverReader\/([\d.]+(?:-isolated)?)/.exec(navigator.userAgent)?.[1];
  const isolated=version?.endsWith('-isolated');
  const split=(left,right)=>'<div class="spread">'+left+right+'</div>';
  const dim=s=>'<p class="dim">'+esc(s)+'</p>';
  const box=html=>'<div class="box">'+html+'</div>';
  // 图标只辅助扫读，标题仍是按钮可访问名称。与底栏共用同一套矢量路径。
  const entryGlyph={weeks:'cal',resume:'book',recent:'clock',star:'bookmark',question:'chat',
    review:'return',prefs:'sliders',pause:'pause',sync:'pulse',cognition:'book',guide:'info',import:'enter'};
  const entry=(title,detail,action)=>'<button class="mine-row" data-do="mine|'+action+'">'+
    '<span class="mine-glyph" aria-hidden="true">'+icon(entryGlyph[action],19)+'</span><span class="grow">'+
    esc(title)+'<small>'+esc(detail)+'</small></span><span class="arrow" aria-hidden="true">›</span></button>';
  const isDone=(a,marks)=>marks[a.id]?.status==='read';
  const readLabel=(a,marks)=>isDone(a,marks)?'已读':marks[a.id]?.status==='reading'?'在读':'未读';
  const stamp=key=>Date.parse(R.meta(key)?.at)||0;
  const ordered=prefix=>R.entries(prefix).filter(([,value])=>value).sort(([a],[b])=>stamp(b)-stamp(a));
  const savedIds=prefix=>ordered(prefix).map(([key])=>key.slice(prefix.length)).filter(id=>articles.has(id));
  const reviews=()=>[...new Set(reading.reviews?.()||savedIds('review/'))].filter(id=>articles.has(id));
  // 阅读模块已合并历史书签与新断点。一次渲染只取一次合并结果，避免在排序比较器里反复解析全部记录。
  const history=marks=>Object.keys(marks).filter(id=>articles.has(id)&&marks[id].status!=='skipped')
    .sort((a,b)=>(marks[b].touched||0)-(marks[a].touched||0));
  const sectionTitle=(id,section)=>{
    const lesson=window.RiverReaderCore?.lesson(id);
    if(!lesson)return articles.get(id)?.title||'请更新课件';
    const spot=section&&RiverReaderCore.resolve(id,section,null);
    if(spot?.notice)return lesson.title;
    return (section?lesson.sections.find(s=>s.id===spot?.sectionId):lesson.sections[0])?.title||lesson.title;
  };
  // 先按正式主断点定位，临时查阅记录仅用于「最近阅读」。没有主断点时使用已选课程或真实路线起点。
  function resumeTarget(marks){
    const intent=reading.intent(),focus=R.current(),[kind,name]=(focus?.key||'').split('/');
    const pointed=kind==='reader'||kind==='read'?name:intent.resume;
    const id=[intent.chosen,pointed,reading.current()].find(key=>articles.has(key))||
      (courses.find(a=>!isDone(a,marks))||courses[0]).id;
    const reader=R.get('reader/'+id),section=reader?.sectionId||marks[id]?.section;
    const other=pointed===id&&['lab','quiz','day'].includes(kind)&&focus?.value?focus.key:null;
    const place=other?({lab:'实验',quiz:'短测',day:'完整日课'}[kind]+' · '+articles.get(id).title):sectionTitle(id,section);
    return {id,other,place,started:!!(reader||marks[id]||other)};
  }
  // 主线和查阅都保留最后一次小节位置，同一篇在列表中只出现一次。查阅不写入主线对象。
  function recentArticles(marks){
    const items=history(marks).map(id=>({id,section:marks[id]?.section,at:marks[id]?.touched||0}));
    for(const [key,value] of R.entries('reader/')){
      if(value)items.push({id:key.slice(7),section:value.sectionId,at:stamp(key)});
    }
    const local=R.local('recent-read');
    if(Array.isArray(local))items.push(...local.filter(item=>Number.isFinite(item?.at)));
    const seen=new Set();
    return items.sort((a,b)=>b.at-a.at).filter(({id})=>articles.has(id)&&!seen.has(id)&&seen.add(id));
  }
  const validSection=s=>typeof s==='string'&&/^[a-z0-9_-]{1,80}$/.test(s);
  function bookmarks(){
    const stored=R.local('star-sections')||{};
    // 整课与本机小节是两个粒度。远端取消整课后，仍应能通过本机书签回到原文。
    const courses=new Set(savedIds('star/'));
    return [...new Set([...courses,...Object.keys(stored).filter(id=>articles.has(id))])].flatMap(id=>{
      const slugs=Array.isArray(stored[id])?[...new Set(stored[id].filter(validSection))]:[];
      return [...slugs.map(section=>({id,section})),...(courses.has(id)?[{id}]:[])];
    });
  }
  function bookmarkCount(items){
    const n=items.filter(item=>item.section).length,full=items.length-n;
    return [!full||n?n+' 个小节':'',full?full+' 篇全文':''].filter(Boolean).join(' · ');
  }
  const legacy=()=>window.RiverStudy?.load()||[];
  const legacyId=url=>/^\/signal-learning-lab\/start\/#(course-\d+-\d)$/.exec(url)?.[1]||
    (/^\/mcu-software-lab\/#/.test(url)?window.RiverReadingIndex?.resolve(url.slice(url.indexOf('#')))?.id:'');
  const displayDate=key=>{
    const when=stamp(key), origin=R.meta(key);
    return [origin?.remote&&origin.label?'来自'+origin.label:'',when?new Date(when).toLocaleString('zh-CN',{hour12:false}):''].filter(Boolean).join(' · ');
  };

  // 所有面板都在自己的子树内委托事件。关闭后节点被移除，不在共用容器上累积旧操作。
  function openPanel(title,html,handle,onClose){
    const sheet=M.modal(title,'<div class="mine-panel">'+html+'</div>',onClose);
    const panel=sheet.querySelector('.mine-panel');
    panel.addEventListener('click',event=>{
      const action=event.target.closest('[data-do]')?.dataset.do;
      if(!action?.startsWith('mine|'))return;
      event.stopPropagation();
      handle(...action.split('|').slice(1));
    });
    return panel;
  }

  /** 显示十二周的逐周已读比例。顶部短条可直达，整行选择器为小屏提供完整触控区。 */
  function weekRows(marks=reading.marks(),active=resumeTarget(marks).id){
    const selected=articles.get(active);
    const current=weekOf(selected?.skill?active:(courses.find(a=>!isDone(a,marks))||courses.at(-1))?.id);
    return (window.RiverPocketWeeks||window.RiverCourse||[]).map((week,index)=>{
      const num=index+1, group=courses.filter(a=>weekOf(a.id)===num);
      const read=group.filter(a=>isDone(a,marks)).length, count=group.length;
      return {num,title:week.title,read,count,current:current===num,pct:count?100*read/count:0};
    });
  }
  function weeks(){
    openPanel('十二周学习记录',weekRows().map(w=>
      row('',esc('第 '+w.num+' 周 · '+w.title),(w.current?'当前周 · ':'')+'已读 '+w.read+' / '+w.count,'mine|week|'+w.num)
    ).join(''),(_,num)=>{M.close();M.week(Number(num))});
  }

  /** 从两条现有通道取值。未配置或网络中断时依然保留排队条数，绝不推断已上传或已应用。 */
  function syncText(){
    const s=window.RiverSync?.status(),d=window.RiverDual?.status()||{};
    if(!s)return '同步服务暂不可用';
    const count=(s.pending||0)+(d.pending||0);
    const conflicts=Array.isArray(d.conflicts)?d.conflicts.length:d.conflicts||0;
    const text=s.unbinding?'解绑待确认':s.paused?'同步已暂停':s.legacy&&!s.paired?'原服务保留 · 待配对':
      !s.configured?'未配置 · 仅本机':s.error||d.error||d.blocked?'同步异常，待核对':
      !s.available?'同步暂不可用':!s.paired?'未配对':!s.enabled?'已配对，未开启':
      s.cloud&&!d.enabled?'已配对 · 待授权':!navigator.onLine?'离线，已保存到本机':d.enabled?'双向续学':'仅单向提交';
    return text+' · 待发 '+count+' 条'+(conflicts?' · '+conflicts+' 项冲突':'');
  }

  // 主线统计按技能去重，等级判定由同一个引擎完成。已读、自评、本人实践不参与独立通过计数。
  function statistics(s){
    const count=track=>new Set(courses.filter(a=>independent(RiverAdaptive.status(shortId(a),track,s))).map(a=>a.skill)).size;
    return [[new Set(s.days).size,'练习天数'],[count('theory'),'数学独立通过'],[count('practice'),'工程独立通过']];
  }
  function anchor(href,symbol,title,subtitle){
    return '<a class="row" href="'+esc(href)+'"><span class="sicon">'+icon(symbol)+'</span><span class="grow"><b>'+
      esc(title)+'</b><small>'+esc(subtitle)+'</small></span><span class="end">'+icon('right',17)+'</span></a>';
  }
  // 应用升级与课件刷新是两个入口。仅真实客户端可展示本机版本，普通浏览器不推断安装状态。
  // 保留普通链接和用户手势，交给 Android 的主框架导航回调处理，网页没有安装权限。
  function updateEntry(){
    if(!version)return '';
    const name=isolated?version.replace(/-isolated$/,'')+' · 隔离版':version;
    const label=isolated?'（仅演示）':'';
    return '<a class="mine-update" href="check-update.html"><span class="mine-glyph">'+icon('enter',19)+
      '</span><span class="grow"><b>检查应用更新</b><small>当前版本 '+esc(name)+label+'</small></span>'+
      '<span aria-hidden="true">'+icon('right',16)+'</span></a>';
  }
  function mine(){
    const marks=reading.marks(),target=resumeTarget(marks),weeks=weekRows(marks,target.id),current=weeks.find(w=>w.current)?.num||1;
    const dates=recentArticles(marks),paused=R.get('paused')===true;
    const qs=questions(),open=qs.filter(q=>!q.solved).length;
    const stars=bookmarks(),count=bookmarkCount(stars),pending=reviews();
    const map=weeks.map(w=>'<button data-do="mine|week|'+w.num+'" aria-label="'+
      esc('第 '+w.num+' 周 · '+w.title+' · 已读 '+w.read+' / '+w.count)+'"'+(w.current?' aria-current="step"':'')+
      '><span>'+String(w.num).padStart(2,'0')+'</span><span aria-hidden="true" class="week-bars">'+
      courses.filter(a=>weekOf(a.id)===w.num).map(a=>'<i class="'+(isDone(a,marks)?'read':marks[a.id]?.status==='reading'?'reading':'')+'"></i>').join('')+
      '</span></button>').join('');
    const stats=statistics(RiverAdaptive.read()).map(([n,t])=>'<button data-do="mine|records"><b>'+n+'</b>'+t+'</button>').join('');
    const banner='已读 '+weeks.reduce((total,w)=>total+w.read,0)+' / '+courses.length+'　收藏 '+count.replace(' 个小节',' 节');
    return '<div class="pad mine-home"><div class="mine-logbook">'+M.vista('第 '+current+' 周 · 学习记录',banner,true)+
      entry(target.started?'继续上次学习':'开始学习',target.place,'resume')+'</div>'+
      '<div class="mine-week-title"><h3>按周查阅</h3>'+link('十二周学习记录','mine|weeks','right')+'</div>'+
      '<div class="mine-weeks" role="group" aria-label="选择学习周">'+map+'</div>'+
      entry('我的疑问',qs.length+' 条'+(open?' · '+open+' 待解':''),'question')+
      entry('待复练',pending.length?pending.length+' 项 · '+articles.get(pending[0]).title:'暂无待复练的题','review')+
      entry('我的收藏',count,'star')+
      entry('最近阅读',dates.length+' 篇','recent')+
      '<h3>偏好与数据</h3>'+
      entry('阅读设置','字号、行距、夜间与动效','prefs')+
      (version?'<a class="mine-row" href="river-reminders.html"><span class="mine-glyph">'+icon('clock',19)+'</span><span class="grow"><b>消息与提醒</b><small>选择要接收的内容和时间</small></span><span class="arrow" aria-hidden="true">›</span></a>':'')+
      entry(paused?'恢复学习':'暂停学习','保留主线断点','pause')+
      entry('进度与同步',syncText(),'sync')+
      entry('认知课与隐私','管理作答、反馈与独立授权','cognition')+
      entry('使用说明','目录、随文解释与临时查阅','guide')+
      entry('导入实验条件','从其他设备接续','import')+
      sect('学习记录',link('掌握详情','mine|records','right'))+
      '<div class="statline">'+stats+'</div>'+
      '<h3>记录与网站</h3>'+
      updateEntry()+
      box(row('book','我的笔记','查看文章旁的个人记录','mine|notes')+
        anchor('./?full=1#td-profile','book','我的实践记录','查看自评、实践、追问和验证结果')+
        row('chat','手动整理摘要','先预览，再决定是否复制','mine|summary')+
        (version?'':anchor('check-update.html','enter','下载安卓版',
          '版本说明与安装包'))+
        anchor('./?full=1#today','wave','完整网站','打开完整首页和学习记录'))+'</div>';
  }

  /** 每一条疑问都有独立编号。原有自评里的疑问仍用原地址管理，不按篇目合并两种来源。 */
  function questions(){
    const all=ordered('question/').map(([key,q])=>{
      const hex=key.slice(9);
      return {...q,key,hex,text:R.get('qtext/'+hex)?.text||'',ref:R.local('qref/'+hex),title:articles.get(q.id)?.title};
    });
    for(const item of legacy()){
      if(!item.question||!['ask','resolved'].includes(item.state))continue;
      all.push({key:item.url,id:legacyId(item.url),title:item.title,text:item.question,solved:item.state==='resolved',item});
    }
    return all.sort((a,b)=>Number(a.solved)-Number(b.solved));
  }
  function viewQuestion(q){
    if(!q)return M.toast('这条疑问已有变化，请重新打开');
    const original=q.ref?.text?'<blockquote class="notice" style="white-space:pre-wrap">'+esc(q.ref.text)+'</blockquote>':'';
    const canRead=articles.has(q.id),available=!!q.text,privateKey='qtext/'+q.hex;
    const editKey='question-edit/'+q.key,draft=R.local(editKey);
    const editor=available?(draft&&draft.base!==q.text?'<details><summary>原疑问已变更，核对当前记录</summary>'+dim(q.text)+'</details>':'')+
      '<label for="mine-question">我的疑问</label><textarea id="mine-question" rows="4" maxlength="'+(q.item?1600:4000)+'" class="textarea">'+esc(draft?.text??q.text)+'</textarea>':
      '<p class="notice">此设备只保留了解决状态。疑问正文需要在原设备查看，或单独授权同步。</p>';
    const panel=openPanel(q.solved?'已解决的疑问':'待解决的疑问',
      dim(q.title||'当前课件中没有这篇文章')+original+editor+
      (q.item?.answer?dim('已存解答 · '+q.item.answer):'')+
      (available?btn('保存修改','mine|save','outline full'):'')+
      split(canRead?link('回到读本','mine|read','book'):'',link(q.solved?'重新打开':'标为已解决','mine|solve'))+
      (q.item?anchor('./?full=1#td-profile','chat','管理原学习记录','查看解答、实践或继续追问'):
        link('删除这条疑问','mine|remove')),action=>{
      if(action==='read'){
        // 旧版只保存显示标题。只接受本课中唯一匹配的小节，不把中文标题当路由，也不猜相似章节。
        const jump=section=>{
          if(!panel.isConnected||panel.closest('[hidden]')||!panel.querySelector('[data-do="mine|read"]'))return;
          M.close();M.read(q.id,section,true);
        };
        const ref=q.ref;
        if(validSection(ref?.sectionId))return jump(ref.sectionId);
        if(validSection(ref?.section))return jump(ref.section);
        if(!ref?.section)return jump();
        M.load('reader-core.js','reader-map.js').then(()=>{
          const matches=window.RiverReaderCore?.lesson(q.id)?.sections.filter(s=>s.title===ref.section)||[];
          jump(matches.length===1?matches[0].id:undefined);
        },()=>jump());
        return;
      }
      // 输入期间可能收到同一问题的新版本。先核对仍为打开时的原稿，避免一键覆盖新内容。
      function unchanged(){
        if(q.item){
          const latest=RiverStudy.get(q.key);
          return latest?.state===q.item.state&&latest.question===q.text;
        }
        const latest=R.get(q.key);
        return latest?.id===q.id&&latest.solved===q.solved&&(R.get(privateKey)?.text||'')===q.text;
      }
      if(!unchanged())return M.toast('记录已变动，请保留原稿并重新核对');
      if(action==='remove'){
        openPanel('删除这条疑问？',dim('将删除本条疑问、已保存的原句和解决状态。如已授权同步，删除也会传到相应设备。')+
          split(btn('取消','mine|cancel','secondary grow'),btn('确认删除','mine|confirm','primary grow')),answer=>{
          if(answer!=='confirm')return viewQuestion(q);
          if(!unchanged())return M.toast('记录已变动，请重新核对');
          if(available)R.set(privateKey,null);
          R.set(q.key,null);R.local('qref/'+q.hex,null);R.local(editKey,null);
          M.close();M.refresh();M.toast('已删除这条疑问');
        });
        return;
      }
      const text=panel.querySelector('textarea')?.value.trim()||'';
      if(action==='save'&&!text)return M.toast('请先填写疑问');
      if(action==='solve'&&available&&text!==q.text.trim())return M.toast('请先保存正文修改');
      if(q.item){
        const state=action==='solve'?(q.solved?'ask':'resolved'):q.item.state;
        const error=RiverStudy.save(q.item,state,{question:text});
        if(error)return M.toast(error);
      }else if(action==='solve')R.set(q.key,{id:q.id,solved:!q.solved});
      else if(text!==q.text){
        if(!RiverSchema.valid(privateKey,{text}))return M.toast('请缩短疑问后再保存');
        R.set(privateKey,{text});
      }
      R.local(editKey,null);
      M.close();M.refresh();M.toast(action==='save'?'已保存疑问':q.solved?'已重新打开':'已标为解决');
    });
    // 退出面板或应用时保留未提交的输入，跨端收到正文更新时仍允许核对后再保存。
    panel.querySelector('textarea')?.addEventListener('input',event=>{
      const text=event.target.value;
      R.local(editKey,text===q.text?null:{base:q.text,text});
    });
  }

  const lists={
    review:['待复练','还没有待复练的题','在短测中选「稍后复练」，就能从这里找回。'],
    question:['我的疑问','还没有记录疑问','读到困惑的地方，点右上角的对话气泡。'],
    star:['我的收藏','收藏夹还是空的','点读本右上角的书签，将它放在这里。'],
    recent:['最近阅读','还没开始阅读','选一篇感兴趣的内容试试。']
  };
  function listPage(kind,qs){
    const [,title,description]=lists[kind];
    const marks=reading.marks();
    const ids=kind==='review'?reviews():kind==='star'?bookmarks():kind==='question'?qs:recentArticles(marks);
    return '<div class="pad">'+(ids.length?ids.map((item,i)=>{
      if(kind==='question')return row('chat',esc(item.text||'疑问正文未在此设备保存'),
        esc((item.solved?'已解决':'待解决')+' · '+(item.title||'缺少对应课件')),'mine|view|'+i);
      const id=kind==='review'?item:item.id;
      const a=articles.get(id);
      if(kind==='review')return '<div class="reviewItem">'+row('return',esc(a.title),esc(a.topic),'mine|again|'+id,1)+
        split(link('取消复练','mine|cancel|'+id),link('开始复练','mine|again|'+id,'arrow'))+'</div>';
      const section=validSection(item.section)?item.section:'',target=id+(section?'|'+section:'');
      const date=kind==='star'?(section?'':displayDate('star/'+id)):item.at?new Date(item.at).toLocaleString('zh-CN',{hour12:false}):'';
      const label=[kind==='star'&&(section?'本机小节':'整课'),readLabel(a,marks),a.topic,section?a.title:'',date].filter(Boolean).join(' · ');
      return row(a.skill?'book':'code',esc(section?sectionTitle(id,section):a.title),esc(label),'mine|read|'+target)+
        (kind==='star'?link(section?'移除小节书签':'取消整课收藏','mine|unstar|'+target):'');
    }).join(''):empty(title,description,'book',btn('去探索','mine|explore','secondary')))+'</div>';
  }

  /** 随文笔记与疑问分别保存。文章只传稳定编号，未确认前仅在本设备保存编辑草稿。 */
  const noteKinds={recall:'课前回忆',recap:'课后复盘'};
  function note(id,kind){
    const article=articles.get(id);
    if(!article)return M.toast('当前课件里没有这篇文章');
    if(kind&&!Object.hasOwn(noteKinds,kind))return M.toast('暂不支持这一类笔记');
    const suffix=id+(kind?'/'+kind:''),key='note/'+suffix,localKey='note-edit/'+suffix,prior=R.get(key)?.text||'';
    const draft=R.local(localKey);
    const panel=openPanel(noteKinds[kind]||'个人笔记',dim(article.title)+
      (draft&&draft.base!==prior?'<p class="notice">原笔记在编辑期间有变化。请先核对下方草稿与当前记录。</p><details><summary>查看当前记录</summary>'+dim(prior||'暂无笔记')+'</details>':'')+
      '<textarea class="textarea" rows="6" maxlength="4000" aria-label="笔记正文" placeholder="写下推理过程、反例或下一步要验证的想法">'+
      esc(draft?.text??prior)+'</textarea>'+dim('草稿只留在这台设备。保存后，笔记正文仅在单独获准时同步。')+
      btn('保存笔记','mine|save','primary full')+
      split(link('回到读本','mine|read','book'),prior?link('删除笔记','mine|delete'):''),
      action=>{
        if(action==='read'){
          M.close();
          if(M.route?.id===id&&M.route?.page==='read')return;
          M.read(id,undefined,true);return;
        }
        const changed=()=>(R.get(key)?.text||'')!==prior;
        if(changed())return M.toast('笔记已有新版本。请重新打开并核对草稿');
        if(action==='delete'){
          openPanel('删除这篇笔记？',dim('本机的正文与编辑草稿将被删除。如已授权同步，删除也会传到相应设备。')+
            split(btn('取消','mine|cancel','secondary grow'),btn('确认删除','mine|confirm','primary grow')),answer=>{
            if(answer!=='confirm')return note(id,kind);
            if(changed())return M.toast('笔记已有新版本，请重新核对');
            R.set(key,null);R.local(localKey,null);M.close();M.toast('笔记已删除');
          });
          return;
        }
        const text=editor.value.trim();
        if(!text)return M.toast('请先填写笔记');
        if(!RiverSchema.valid(key,{text}))return M.toast('笔记过长，请缩短后再保存');
        if(text!==prior)R.set(key,{text});
        R.local(localKey,null);M.close();M.toast('笔记已保存');
      });
    const editor=panel.querySelector('textarea');
    editor.addEventListener('input',()=>R.local(localKey,editor.value===prior?null:{base:prior,text:editor.value}));
  }
  function notes(){
    // 同篇文章的普通笔记、课前回忆和课后复盘是三个独立对象，点进哪一项就只编辑该项。
    const list=ordered('note/').map(([key,value])=>{
      const [,id,kind]=key.split('/');
      return {id,kind,text:value.text};
    }).filter(item=>articles.has(item.id)&&item.text&&(!item.kind||Object.hasOwn(noteKinds,item.kind)));
    openPanel('我的笔记',list.length?list.map(({id,kind,text})=>row('book',esc(articles.get(id).title),
      esc((noteKinds[kind]||'个人笔记')+' · '+text.slice(0,75)),'mine|edit|'+id+(kind?'|'+kind:''))).join(''):
      empty('还没有笔记','打开读本，可以在阅读时记录自己的推导或反例。','book',btn('去探索','mine|explore','secondary')),
      (action,id,kind)=>{if(action==='edit')note(id,kind);else{M.close();M.open('library')}});
  }

  // 以当前题库版本、技能、轨道取证。上次失败后照提示完成仍保留待验证点，独立复验通过后才移除。
  function evidence(a,track,s){
    const entries=s.evidence.filter(e=>e.version===RiverAdaptive.version&&e.skillId===a.skill&&e.track===track).reverse();
    let issue;
    for(const e of entries){
      if(e.passed&&e.independent)break;
      if(!e.passed){issue=e;break}
    }
    return {entries,issue,level:RiverAdaptive.status(shortId(a),track,s)};
  }
  function records(){
    const s=RiverAdaptive.read(),profile=legacy(),marks=reading.marks();
    const skills=new Set(s.evidence.map(e=>e.skillId));
    const active=reading.current()||R.get('chosen')?.id;
    const ids=new Set([active,...history(marks),...savedIds('day/'),...profile.map(r=>legacyId(r.url))]);
    const shown=courses.filter(a=>skills.has(a.skill)||ids.has(a.id)||s.sessions[shortId(a)]);
    if(!shown.length)shown.push(courses[0]);
    const content=shown.map(a=>{
      const item=profile.find(r=>legacyId(r.url)===a.id);
      const practice=item?.proof?RiverAdaptive.evidenceSource(item):'暂无实践记录';
      const self=item&&!item.proofOnly?' · 自评 '+RiverStudy.states[item.state]:'';
      const rows=Object.entries(tracks).map(([track,label],i)=>{
        const {entries,issue,level}=evidence(a,track,s),latest=entries[0];
        const desc=[level,issue?'待补 '+(issue.problem||issue.message||'首个错误'):latest?.date].filter(Boolean).join(' · ');
        return row(i?'chip':'pulse',label,esc(desc),'mine|track|'+a.id+'|'+track,i);
      }).join('');
      return '<div class="record" data-article="'+a.id+'">'+sect(esc(a.title))+
        dim(a.topic+' · '+readLabel(a,marks)+self+' · '+practice)+rows+
        split(link('查看本课','mine|read|'+a.id,'book'),link('完整日课','mine|day|'+a.id,'right'))+'</div>';
    }).join('');
    return '<div class="pad"><p class="notice">独立通过按技能分别统计。点开数学或工程可核对每次作答。阅读、自评、本人填报的实践单独保留。</p>'+
      content+anchor('./?full=1#td-profile','book','我的实践记录','查看本人填报的条件与结果')+'</div>';
  }

  /** 只操作用户点选的单次证据。确认前再次按证据编号定位，防止跨设备变化后误改同位置的另一条。 */
  function confirmChange(e,op){
    const remove=op==='revoke',action=remove?'确认撤回':'确认更正';
    const panel=openPanel(remove?'撤回这条作答证据？':'改为引导下完成？',
      dim(e.date+' · 第 '+e.lessonId+' 课 · '+tracks[e.track])+
      dim(remove?'仅撤回这一次作答。其他题目、阅读断点和实践记录会保留。':'这次作答将不再计入独立通过。其他题目和另一项技能的证据会保留。')+
      split(btn('取消','mine|cancel','secondary grow'),btn(action,'mine|confirm','primary grow')),
      async answer=>{
        if(answer==='cancel')return M.close();
        const command=panel.querySelector('[data-do="mine|confirm"]');
        if(command.disabled)return;
        const current=RiverAdaptive.read().evidence.find(x=>x.id===e.id);
        if(!current||current.track!==e.track||current.lessonId!==e.lessonId||current.independent!==e.independent||
            current.version!==e.version||current.signature!==e.signature){
          M.toast('记录已变动，请重新打开核对');return;
        }
        command.disabled=true;
        try{
          const ok=await RiverAdaptive[op](e.id);
          if(!panel.isConnected)return;
          if(!ok){M.toast((!remove&&RiverAdaptive.correctionIssue?.(e.id))||'未能修改，记录可能已变化');return}
          M.close();M.refresh();M.toast(remove?'已提交撤回请求':'已提交更正请求');
        }catch{M.toast('未能修改，请核对同步状态后重试')}
        finally{command.disabled=false}
      });
  }
  function trackPanel(id,track){
    const a=articles.get(id),s=RiverAdaptive.read();
    const {entries,issue,level}=evidence(a,track,s);
    const task=RiverAdaptive.suggest(shortId(a));
    const next=task?.nextCheck||a.name||a.title;
    const items=entries.map((e,i)=>{
      const title=e.passed?e.independent?'独立通过':'引导下完成':'本次未通过';
      const details=[e.date,RiverAdaptive.evidenceSource(e),'第 '+e.lessonId+' 课'].filter(Boolean).join(' · ');
      return '<div class="record">'+sect(title)+dim(details)+(e.message?dim(e.message):'')+
        split(e.passed&&e.independent?link('改为引导','mine|correct|'+i):'',link('撤回证据','mine|revoke|'+i))+'</div>';
    }).join('');
    openPanel(tracks[track]+' · '+level,dim(a.title)+
      (issue?'<div class="notice">'+esc(issue.message||'待补 '+(issue.problem||'本次误差来源'))+'</div>':'')+
      sect('下一次验证')+dim(next)+btn(entries.length?'换一组条件复练':'开始诊断','mine|again','primary full')+
      sect('作答依据')+(items||dim('还没有可核对的作答。可先做一道诊断题。')),
      (action,index)=>{
        if(action==='again'){M.close();M.quiz(id,track==='practice','review');return}
        if(['correct','revoke'].includes(action)&&entries[index])confirmChange(entries[index],action);
      });
  }

  // 仅当前抽屉持有绘图和预览函数。切换系统外观时不重新生成按钮或改变滚动位置。
  let refreshSettings;
  function syncSettings(manual){refreshSettings?.(manual)}
  /** 偏好即时生效。手机单列，关闭入口固定在标题栏，字号和行距使用实际正文预览。 */
  function settings(){
    const fields=[
      ['主题','theme',[['auto','跟随系统'],['light','日间'],['dark','夜间']]],
      ['正文字号','size',[[16,'16'],[17,'17'],[20,'20'],[23,'23'],[25.5,'150%']]],
      ['行间距','line',[[1.6,'紧凑'],[1.87,'舒适'],[2.1,'宽松']]],
      ['页面动效','motion',[[true,'开启'],[false,'减少']]]
    ];
    const groups=fields.map(([title,key,choices])=>
      '<div class="pref-row pref-'+key+'">'+(key==='theme'?'':'<h3>'+title+'</h3>')+
      '<div class="seg" data-pref="'+key+'" role="group" aria-label="'+title+'">'+
      choices.map(([,label],i)=>'<button type="button" data-do="mine|'+key+'|'+i+'">'+label+'</button>').join('')+'</div></div>');
    const shell=document.getElementById('panel');
    let sky;
    const panel=openPanel('阅读设置','<div class="mine-settings"><button type="button" class="pref-sky" hidden></button>'+
      groups[0]+'<div class="pref-type"><p class="prefview">把第一拍记为零，第四拍到来时，只经过了三个采样间隔。</p>'+
      groups[1]+groups[2]+'</div>'+groups[3]+'</div>',(key,index)=>{
        const value=fields.find(f=>f[1]===key)?.[2]?.[index]?.[0];
        if(value!==undefined)M.setPrefs({[key]:value});
      },()=>{
        refreshSettings=null;sky?.destroy();shell.classList.remove('reading-prefs');
      });
    shell.classList.add('reading-prefs');
    const done=shell.querySelector('#sheetHead button');
    done.dataset.do='mine|done';done.textContent='完成';done.setAttribute('aria-label','完成');
    done.onclick=ev=>{ev.stopPropagation();M.close()};
    const scene=panel.querySelector('.pref-sky');
    sky=window.RiverEclipse?.attach(scene,document.documentElement,
      dark=>M.setPrefs({theme:dark?'dark':'light'}));
    scene.hidden=!sky;
    refreshSettings=manual=>{
      const selected=M.getPrefs();
      sky?.sync(document.documentElement.classList.contains('dark'),!selected.motion,manual);
      for(const [,key,choices] of fields){
        const group=panel.querySelector('[data-pref="'+key+'"]');
        const at=choices.findIndex(([value])=>selected[key]===value);
        group.style.setProperty('--at',at);
        Array.from(group.children).forEach((item,i)=>{
          item.classList.toggle('on',at===i);item.setAttribute('aria-pressed',String(at===i));
        });
      }
    };
    syncSettings(false);
  }
  function guide(){
    openPanel('江河奔涌 · 使用说明',
      '<div class="journey"><b>随身读本</b><p>试一个条件，做一次判断，再读推导。</p></div>'+
      dim('读正文时，点底部「目录」切换小节。点带下划线的术语可查看解释和例子。从收藏、搜索或相关课进入时只临时查阅，点「从这里继续」才会改变主线。')+
      row('today','今日','从主任务继续。点时钟可换用时。','mine|today')+
      row('explore','探索','查找课程、软件方法和七个分站。','mine|library',2)+
      row('lab','实验室','试算函数、逐拍滤波或回放固件表现。','mine|labs',1)+
      row('me','我的','复练、查疑问、核验证据、管理同步。','mine|more',3)+
      dim('读本可以离线使用，分站和外部资料需要联网。实验中的模拟结果只适用于给定条件。配对后，请在「进度与同步」选择允许接续的范围。')+
      anchor('./?full=1#today','wave','完整网站','完整首页、计划与学习记录'),tab=>{M.close();M.open(tab)});
  }

  /** 仅在当前路由挂载事件。同步状态变化只替换这一行的文本，避免重建页面使位置或输入丢失。 */
  async function mount(host,kind,{head,scroll,active}){
    // 只加载轻量的正式目录。离线缺失目录时仍能按文章名访问记录、设置和同步管理。
    if(['more','recent','star'].includes(kind)){
      try{await M.load('reader-core.js','reader-map.js')}
      catch{if(active())M.toast('小节目录暂不可用，先显示文章标题')}
      if(!active())return;
    }
    let qs=kind==='question'?questions():[];
    if(kind==='more'){
      M.title('我的','<button class="mine-tool" data-do="mine|guide" aria-label="操作说明">'+icon('info',20)+'</button>'+
        '<button class="mine-tool" data-do="mine|prefs" aria-label="阅读设置">Aa</button>');
      host.innerHTML=mine();
    }else{
      M.subhead(kind==='records'?'掌握详情':lists[kind][0]);
      host.innerHTML=kind==='records'?records():listPage(kind,qs);
    }
    function click(event){
      const command=event.target.closest('[data-do]')?.dataset.do;
      if(!command?.startsWith('mine|'))return;
      event.stopPropagation();
      const [,action,arg,track]=command.split('|');
      if(action==='guide')return guide();
      if(action==='prefs')return settings();
      if(action==='weeks')return weeks();
      if(action==='week')return M.week(Number(arg));
      if(action==='resume'){
        const target=resumeTarget(reading.marks());
        return target.other?R.go(target.other):M.read(target.id,undefined,false);
      }
      if(action==='read')return M.read(arg,track,true,kind==='recent'?reading.recentPoint?.(arg,track):undefined);
      if(action==='day')return M.day(arg);
      if(action==='view')return viewQuestion(qs[arg]);
      if(action==='notes')return notes();
      if(action==='track')return trackPanel(arg,track);
      if(action==='again')return M.quiz(arg,undefined,'review');
      if(action==='import')return M.receive();
      if(action==='sync')return M.sync();
      if(action==='cognition')return M.cognitionSettings();
      if(action==='summary')return Promise.resolve(M.sync()).then(()=>document.querySelector('#scroll [data-action=manual]')?.click());
      if(action==='explore')return M.open('library');
      if(action==='records'||Object.hasOwn(lists,action))return M.list(action);
      if(action==='cancel'){
        reading.review(arg,false);M.refresh();M.toast('已取消复练');return;
      }
      if(action==='unstar'){
        if(track){
          const map=R.local('star-sections')||{};
          if(!Array.isArray(map[arg]))return;
          map[arg]=map[arg].filter(s=>s!==track);
          if(!map[arg].length)delete map[arg];
          R.local('star-sections',map);
        }else R.set('star/'+arg,null);
        M.refresh();M.toast(track?'已移除本机小节书签':'已取消整课收藏');return;
      }
      if(action==='pause'){
        const paused=!R.get('paused');
        R.set('paused',paused?true:null);M.refresh();M.toast(paused?'学习已暂停，保留当前进度':'已恢复学习');
      }
    }
    function sync(){
      const line=host.querySelector('[data-do="mine|sync"] small');
      if(line)line.textContent=syncText();
    }
    // 远端成绩、收藏和待办仅刷新相关页面，保留滚动与焦点。编辑问题或查看证据时等面板退出，
    // 保存动作另按稳定编号比较旧快照，避免新版本在手指落下前替换了用户看到的对象。
    let frame=0;
    const overlay=document.getElementById('overlay');
    const observer=new MutationObserver(schedule);
    function schedule(){
      if(!host.isConnected||frame)return;
      if(!overlay.hidden){
        observer.observe(overlay,{attributes:true,attributeFilter:['hidden']});
        return;
      }
      observer.disconnect();
      frame=requestAnimationFrame(()=>{
        frame=0;
        if(!host.isConnected)return;
        if(!overlay.hidden){schedule();return}
        const top=scroll.scrollTop;
        const focused=host.contains(document.activeElement)?document.activeElement.dataset.do:null;
        if(kind==='question')qs=questions();
        host.innerHTML=kind==='more'?mine():kind==='records'?records():listPage(kind,qs);
        if(focused)host.querySelector('[data-do="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
        scroll.scrollTop=top;
      });
    }
    const stop=R.subscribe(({keys,remote})=>{
      if(!remote)return;
      const relevant={more:['fact','read','reader','focus','done','star','review','question','chosen','paused'],
        records:['fact','read','done','day','chosen'],question:['question','qtext','fact'],
        star:['star','done'],review:['review','fact'],recent:['read','reader','done']};
      if(keys.some(key=>relevant[kind].includes(key.split('/')[0])))schedule();
    });
    host.addEventListener('click',click);
    head.addEventListener('click',click);
    const events=['river-sync-change','river-dual-change'];
    if(kind==='more'){
      events.forEach(name=>document.addEventListener(name,sync));
      window.addEventListener('online',sync);window.addEventListener('offline',sync);
    }
    return ()=>{
      stop();observer.disconnect();cancelAnimationFrame(frame);
      host.removeEventListener('click',click);
      head.removeEventListener('click',click);
      events.forEach(name=>document.removeEventListener(name,sync));
      window.removeEventListener('online',sync);window.removeEventListener('offline',sync);
    };
  }
  window.RiverMine=Object.freeze({mount,settings,syncSettings,guide,weeks,note});
})();
