/* 一篇日课、一份本地书签。课表和实验仍由原模块管理，本层只做选读和导航。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),state=window.RiverReading,index=window.RiverReadingIndex;
  const lessons=window.RiverLessonReading,viewer=window.RiverReader,panel=$('#reading-panel');
  if(!state||!viewer||!index||!lessons)return;
  const original=document.title,owner=$('#today'),options=$('#rh-options');
  const resolve=id=>index.get(id)||lessons.get(id);
  const manual=()=>location.hash==='#daily-method';
  const entry=()=>manual()||location.hash==='#today';
  const set=(q,t)=>{$(q).textContent=t};
  let current,routeId='',lastDay;
  function linkFor(a){
    // 两类文章共用本站阅读器，避免跨站跳转后丢失刚才的题目和来源。
    // 软件专栏的组合案例和目录仍由原分站打开。
    return '#read-'+a.id;
  }
  function make(tag,text){
    const node=document.createElement(tag);node.textContent=text;return node;
  }
  function bookmarks(){
    const list=$('#rh-history');list.replaceChildren();
    const labels={reading:'在读',read:'已读',skipped:'已跳过'};
    for(const id of state.recent()){
      const item=resolve(id),r=state.record(id);
      if(!item)continue;
      const link=make('a',item.title);link.href=linkFor(item);
      const row=make('div','');
      row.append(make('small',labels[r.status]),link);list.append(row);
    }
    if(!list.children.length)list.textContent='打开文章后，可以在这里找回阅读位置。';
  }
  function selection(show){
    options.hidden=!show;
    $('#rh-change').setAttribute('aria-expanded',String(show));
    if(!show)return;
    $('#rh-back').hidden=!manual();$('#rh-software').hidden=manual();
    $('#rh-skip').hidden=manual()||state.record(current.id).status==='read';
    const host=$('#rh-choices'),seen=new Set();
    host.replaceChildren();
    function add(item,tag){
      if(!item||seen.has(item.id))return;
      seen.add(item.id);
      const row=make('div',''),link=make('a',item.title);
      link.href=linkFor(item);row.append(make('small',tag),link);
      if(item.id!==state.current()&&state.record(item.id).status!=='read'){
        const b=make('button','选为今日阅读');b.type='button';
        b.setAttribute('aria-label','选为今日阅读 · '+item.title);
        b.onclick=()=>{
          state.choose(item.id);selection(false);
          if(location.hash!=='#today')location.hash='today';
          else{paint();align()}
        };
        row.append(b);
      }
      host.append(row);
    }
    if(manual())add(current,'当前文章');
    state.history().slice(0,3).forEach(id=>add(resolve(id),'找回原文'));
    const id=window.RiverAdaptive?.recommend()?.lessonId;
    if(id){
      const w=id.split('-')[0];
      lessons.items.filter(a=>a.id.startsWith('course-'+w+'-')).forEach(a=>add(a,'第 '+w+' 周'));
    }
    index.items.filter(a=>a.kind==='专栏').forEach(a=>add(a,'软件专栏'));
    const more=make('a','浏览软件知识目录 ↗');more.href=state.softwareHref('#home');
    host.append(more);
  }
  // 只有 #today 和首页本身计算推荐。手动书签与搜索结果永远不抢日课。
  function paint(){
    lastDay=new Date().toDateString();
    if(!panel.hidden||window.RiverDesktop?.homeBusy())return;
    const isManual=manual();
    let selected;
    if(isManual)selected={article:index.get(state.software())||index.get(state.current())||index.get('async')};
    else if(!location.hash||location.hash==='#top'||location.hash==='#today'||!current)selected=state.recommend();
    else selected={article:resolve(state.current())||current};
    // 首页可以接续一个独立实验或题目。保留课表自己的推荐，只有主动选篇才更改它。
    const desk=window.RiverDesktop;
    const a=current=desk?.selection(selected,isManual)||selected.article;
    if(!a)return;
    if(!desk?.plate($('#rh-plate'),a))window.RiverWorkshop?.preview($('#rh-plate'),a);
    const r=state.record(a.id),section=r.section&&a.sections.find(s=>s.id===r.section);
    const done=selected.closed||r.status==='read',reading=r.status==='reading',ask=selected.reason==='ask';
    let status=done?(isManual?'已读':'今天读完了'):ask?'回看疑问':reading?'接着上次':
      selected.reason==='review'?'再练一次':selected.reason==='prerequisite'?'先补这一节':
      isManual?'软件选读':selected.reason==='chosen'?'已选定':'今日选读';
    if(reading&&section?.title)status+=' · '+section.title;
    set('#today-title',isManual?'软件专栏':'今日阅读');
    set('#rh-topic',a.topic+'  /  '+status);
    // 保留标题原文，让中文技术词和量值在窄屏上成组换行。
    const title=$('#rh-title');
    if(title.textContent!==a.title){
      const words=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'word'}):null;
      const parts=a.title.split(/(数据年龄|与角度误差|读取接口|返回值|缓冲区归属|提交、|完成与发布|优先级反转|优先级继承|驱动超时|依赖注入|时间戳|队列容量)/);
      title.replaceChildren(...parts.flatMap((t,i)=>i%2?[make('span',t)]:
        words?Array.from(words.segment(t),w=>w.isWordLike?make('span',w.segment):w.segment):[t]));
    }
    set('#rh-lead',done&&!isManual?'今天就到这里。文章已保存在阅读足迹里，想动手时，可从文末进入实践。':a.summary.replace(/(\d) (℃|μs|ms|KiB)/g,'$1\u00a0$2'));
    set('#rh-times',done?'':'阅读约 '+a.mins+' 分钟'+(a.labMins?'　·　'+(a.labLabel||'可选实验')+'约 '+a.labMins+' 分钟':''));
    $('#rh-times').hidden=done;
    set('#rh-open span',done?'重读这篇':ask?(section?'回到疑问所在段落':'回看原文'):reading?'继续阅读':'开始阅读');
    $('#rh-open').href=linkFor(a);
    desk?.home(a,selected,isManual);
    $('#rh-directory').href=state.softwareHref('#home');
    const msg=!state.local()?'浏览器存储不可用，本次阅读位置只能暂存在当前页面。':
      location.protocol==='file:'?'本地文件可能各自保存书签。在同一个预览网址打开两站，可以共用阅读位置。':'';
    set('#rh-info',msg);$('#rh-info').hidden=!msg;
    if(!options.hidden)selection(true);
    if($('#rh-bookmarks').open)bookmarks();
  }
  $('#rh-ask').onclick=()=>{
    const plate=$('#rh-plate');
    const condition=plate.dataset.readout||plate.querySelector('.rp-caption')?.textContent||'';
    window.RiverAsk?.open({title:current.title,section:'今日阅读',hints:window.RiverPlateHints?.(plate,current),
      context:[current.summary,condition].filter(Boolean).join('\n')});
  };
  $('#rh-change').onclick=()=>selection(options.hidden);
  $('#rh-skip').onclick=()=>{
    state.skip();selection(false);paint();align();
  };
  $('#rh-bookmarks').addEventListener('toggle',bookmarks);
  function align(){
    if(!entry())return;
    owner.scrollIntoView({block:'start',behavior:'instant'});
    $('#rh-title').focus({preventScroll:true});
  }
  function leave(){
    if(panel.hidden)return;
    (window.RiverDesktopReader||viewer).close();panel.hidden=true;panel.replaceChildren();
    document.body.classList.remove('rh-reading');
    document.title=original;routeId='';
  }
  function route(){
    const book=window.RiverDesktopBook;
    if(book?.handles(location.hash)){
      if(routeId)leave();
      book.route();
      return;
    }
    if(book?.leave()){paint();return}
    const hash=location.hash,match=/^#read-([a-z0-9]+(?:-[a-z0-9]+)*)(?:--([a-z0-9-]+))?$/.exec(hash);
    const a=match&&(resolve(match[1])||index.resolve(hash));
    if(a){
      routeId=a.id;
      document.body.classList.add('rh-reading');
      panel.hidden=false;document.title=a.title+' · 江河奔涌';
      const options={section:match[2],backHref:'#today',backLabel:'返回今日阅读',labHref:a.lab};
      if(window.RiverDesktopReader)window.RiverDesktopReader.mount(panel,a,options);
      else viewer.render(panel,a,options);
      return;
    }
    leave();selection(false);
    if(entry()){
      for(const fold of document.querySelectorAll('.rh-folds > details'))fold.open=false;
    }
    paint();
    if(entry()){align();requestAnimationFrame(align)}
  }
  // 原课表用 pushState 切换章节，不会发出 hashchange。先还原整页尺寸，再定位到正确的课。
  document.addEventListener('click',event=>{
    const a=event.target.closest('a');
    if(!a||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||
       a.matches('[data-rd-open],[data-rd-pause],[data-rd-continue],[data-rd-derive]'))return;
    const book=window.RiverDesktopBook;
    if(book?.handles(a.hash)&&a.pathname===location.pathname&&!a.target){
      const [id,section]=a.hash.replace(/^#(?:book|read)-/,'').split('--');
      const start=a.id==='rh-open';
      if(book.open(id,section,{temporary:!start,start}))event.preventDefault();
    }else if(routeId&&panel.contains(a)&&/^#course-/.test(a.hash)){
      const dest=a.hash;event.preventDefault();leave();
      if(location.hash!==dest)location.hash=dest.slice(1);
    }else if(a.hash===location.hash&&entry()&&a.pathname===location.pathname){
      event.preventDefault();route();
    }
  },true);
  addEventListener('hashchange',route);
  addEventListener('load',()=>{if(entry())requestAnimationFrame(align)},{once:true});
  addEventListener('pageshow',e=>{if(e.persisted){paint();if(entry())align()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint()});
  for(const name of ['river-study-change','river-reading-change','river-course-change','river-adaptive-change'])
    document.addEventListener(name,()=>queueMicrotask(paint));
  document.addEventListener('river-today-ready',()=>{if(lastDay!==new Date().toDateString())paint()});
  window.RiverDesktopHome={paint,original};
  route();
})();
