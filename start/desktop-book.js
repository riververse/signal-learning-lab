/* 桌面连续阅读。页面路径只带公开课号和小节，正文、原句、临时实验以及
 * 目录检索状态均由本标签页持有。只有正文组件处理真正的主线操作。 */
(()=>{
  'use strict';
  const R=window.RiverResume,core=window.RiverReaderCore;
  const panel=document.getElementById('reading-panel');
  if(!R||!core||!panel||!window.RiverDesktopChapters||!window.RiverDesktopOutline||!window.RiverDesktopPrefs)return;
  const origin=new URL('.',document.currentScript.src),jobs=new Map();
  const course=id=>/^course-(?:[1-9]|1[0-2])-[1-6]$/.test(id);
  const article=id=>window.RiverLessonReading?.get(id)||window.RiverReadingIndex?.get(id);
  const parse=hash=>/^#(?:read|book)-([a-z0-9]+(?:-[a-z0-9]+)*)(?:--([a-z0-9_-]+))?$/.exec(hash);
  const handles=hash=>{
    const id=parse(hash)?.[1];
    return !!(id&&article(id));
  };
  const path=(id,sec)=>'#book-'+id+(sec?'--'+sec:'');
  const put=(el,value)=>{if(el.textContent!==value)el.textContent=value};
  const node=(tag,name,label)=>{
    const el=document.createElement(tag);el.className=name;
    if(label)el.textContent=label;
    if(tag==='button')el.type='button';
    return el;
  };
  const button=(label,attr,fn)=>{
    const el=node('button','rb-action',label);
    el.setAttribute('data-rb-'+attr,'');el.onclick=fn;
    return el;
  };
  const short=id=>{
    const [,w,d]=id.split('-');
    return course(id)?'第 '+w+' 周 · '+(d==='6'?'周末实践':'第 '+d+' 课'):'软件专题';
  };
  const pages=()=>core.lessons().filter(l=>course(l.id));
  const narrow=matchMedia('(max-width:900px)');
  const compact=matchMedia('(max-width:650px)');
  let shell,view,outline,prefs,sequence=0,intent,parked,original,failed,selection='',originPage;
  const parents=[];
  const snap=()=>view?.api?.capture();
  const position=()=>({id:view?.id||'',sectionId:view?.sectionId||''});
  function load(id){
    if(!course(id)||window.RiverChapters?.[id])return Promise.resolve();
    const file='reader-w'+id.split('-')[1].padStart(2,'0')+'.js';
    if(!jobs.has(file)){
      const job=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=new URL(file+'?v=trio4',origin);
        script.onload=()=>window.RiverChapters?.[id]?resolve():reject(new Error('本周课件不完整'));
        script.onerror=()=>{script.remove();reject(new Error('课件暂时无法打开'))};
        document.head.append(script);
      });
      jobs.set(file,job.catch(e=>{jobs.delete(file);throw e}));
    }
    return jobs.get(file);
  }
  // 固定侧栏与小窗口抽屉使用同一节点；切换尺寸时保留目录的输入法状态与滚动位置。
  function menu(on){
    if(!shell)return;
    const {root,aside,contents,shade,toc}=shell;
    const drawer=on&&narrow.matches;
    root.classList.toggle('rb-drawer',drawer);
    root.classList.toggle('rb-folded',!on);
    shade.hidden=!drawer;aside.hidden=!on;contents.inert=drawer;
    toc.setAttribute('aria-expanded',String(on));
    aside.setAttribute('role',drawer?'dialog':'complementary');
    if(drawer)aside.setAttribute('aria-modal','true');else aside.removeAttribute('aria-modal');
  }
  function closeMenu(){
    menu(false);
    shell?.toc.focus({preventScroll:true});
  }
  function resized(){
    if(!shell)return;
    menu(!narrow.matches);
  }
  function arrangeTools(){
    if(!shell)return;
    const {tools,toolItems,pref,star,question,note}=shell;
    tools.open=false;tools.hidden=!compact.matches;
    if(compact.matches)toolItems.append(star,question,note);
    else pref.before(star,question,note);
  }
  function ask(){
    if(!view)return;
    const sec=view.sections.find(s=>s.id===view.sectionId),lab=sec?.lab;
    const labs=window.RiverLabs;
    const data=lab&&labs?.state?labs.summary(lab,labs.state(lab,{temporary:view.temporary,session:view.session})):'';
    window.RiverAsk?.open({title:article(view.id).title,section:sec?.title,
      selection,context:[sec?.title,data].filter(Boolean).join('。')});
    selection='';
  }
  function build(){
    const root=node('section','rb-book');root.id='rd-book';
    root.setAttribute('aria-label','连续阅读');
    const contents=node('div','rb-page'),header=node('header','rb-head rr-rail');
    const back=button('← 返回','back',retreat),where=node('div','rb-here'),number=node('small',''),title=node('strong','');
    const star=button('收藏','star',()=>{if(view)R.set('star/'+view.id,R.get('star/'+view.id)?null:true)});
    const note=button('笔记与疑问','note'),question=button('提问','ask',ask);
    const pref=button('阅读设置','settings',()=>prefs.open(pref));
    const tools=node('details','rb-tools'),toolItems=node('div','');
    tools.append(node('summary','','工具'),toolItems);
    root.addEventListener('click',e=>{
      if(tools.open&&!e.target.closest('.rb-tools>summary'))tools.open=false;
    });
    question.onpointerdown=()=>{
      const sel=getSelection();
      selection=sel?.rangeCount&&view?.host.contains(sel.anchorNode)&&view.host.contains(sel.focusNode)?
        sel.toString().trim().slice(0,360):'';
    };
    where.append(number,title);
    const progress=node('div','rb-progress');
    const ribbon=node('div','rb-ribbon'),hint=node('span','','临时查阅 · 主线位置保持不变');
    const promote=button('从这里继续','promote',makeMain);
    ribbon.append(hint,promote);
    header.append(back,where,tools,pref,progress);
    const slot=node('div','rb-slot'),foot=node('nav','rb-foot');
    foot.setAttribute('aria-label','阅读翻页');
    const prev=button('上一节','prev',()=>turn(-1)),next=button('下一节','next',()=>turn(1));
    const toc=button('目录','toc',()=>{menu(true);outline.focus()});
    const aside=node('aside','rb-outline'),shade=node('div','rb-shade');
    aside.setAttribute('aria-label','知识目录');aside.id='rb-outline';
    toc.setAttribute('aria-controls',aside.id);shade.onclick=closeMenu;
    foot.append(prev,toc,next);
    const status=node('div','rb-load'),msg=node('span','');
    msg.setAttribute('role','status');
    const retry=button('重新加载','retry',()=>{if(failed)visit(failed)});
    const cancel=button('返回原文','cancel',()=>{
      sequence++;failed=null;status.hidden=true;
      if(!view)retreat();
    });
    status.append(msg,retry,cancel);status.hidden=true;ribbon.hidden=true;
    contents.append(header,ribbon,slot,foot,status);root.append(aside,shade,contents);
    shell={root,contents,aside,shade,slot,number,title,back,star,note,question,pref,tools,toolItems,prev,next,toc,progress,
      ribbon,hint,msg,status,retry,cancel};
    arrangeTools();
    outline=window.RiverDesktopOutline.mount(aside,{current:position,close:closeMenu,open:preview});
    prefs=window.RiverDesktopPrefs.init(root,{before:snap,after:p=>{if(p)view?.api.restore(p)}});
    menu(!narrow.matches);
    root.addEventListener('keydown',e=>{
      if(e.key!=='Tab'||!root.classList.contains('rb-drawer'))return;
      const links=[...aside.querySelectorAll('button:not(:disabled),a,input,select,[tabindex="0"]')].filter(el=>el.getClientRects().length);
      const first=links[0],last=links.at(-1);
      if(e.shiftKey&&e.target===first){e.preventDefault();last?.focus()}
      else if(!e.shiftKey&&e.target===last){e.preventDefault();first?.focus()}
    });
  }
  function metadata(){
    if(!view||!shell)return;
    const {id,temporary,sectionId,sections}=view;
    const i=Math.max(0,sections.findIndex(s=>s.id===sectionId));
    put(shell.number,short(id)+'　'+(i+1)+' / '+sections.length);
    put(shell.title,sections[i].title);
    put(shell.back,view.quiz?'← 回到刚才的题':temporary?'← 返回原文':'← 返回');
    if(view.quiz)shell.back.dataset.rdReturn='';else delete shell.back.dataset.rdReturn;
    shell.ribbon.hidden=!temporary;
    shell.star.dataset.rdStar=id;shell.note.dataset.rdrEntry=id;
    const starred=!!R.get('star/'+id);
    put(shell.star,starred?'已收藏':'收藏');shell.star.setAttribute('aria-pressed',String(starred));
    shell.progress.style.transform='scaleX('+((i+1)/sections.length)+')';
    const routes=pages(),j=routes.findIndex(l=>l.id===id);
    const before=j>0?routes[j-1]:null,after=j>=0?routes[j+1]:null;
    const prev=i?'‹　上一节':before?'‹　上一课 · '+before.title:'上一节';
    const next=i<sections.length-1?'下一节　›':after?'下一课 · '+after.title+'　›':'结束阅读并返回';
    shell.prev.disabled=!i&&!before;
    for(const [el,text] of [[shell.prev,prev],[shell.next,next]]){
      put(el,text);el.title=text;
    }
    outline.set(id,sections[i].id);
  }
  function footer(v){
    const line=node('div','rb-end rr-end-actions');
    const done=button('标为已读','done',()=>{
      // 借读时的「已读」只记录这篇课文，不能顺带替今天的主任务收尾。
      if(v.temporary)R.set('done/'+v.id,true);
      else window.RiverReading.finish(article(v.id));
      paint();
    });
    const review=button('预约复练','review',()=>{
      window.RiverReading.review(v.id,!window.RiverReading.reviews().includes(v.id));paint();
    });
    review.dataset.rdReview=v.id;
    function paint(){
      done.disabled=!!R.get('done/'+v.id)||window.RiverReading.record(v.id)?.status==='read';
      put(done,done.disabled?'已读':'标为已读');
      put(review,window.RiverReading.reviews().includes(v.id)?'取消复练':'预约复练');
    }
    paint();v.paint=paint;
    line.append(button('课内短测','quiz',()=>external('quiz/'+v.id)),done,review);
    if(course(v.id))line.append(button('完整日课','day',()=>external('day/'+v.id)));
    return line;
  }
  function external(key){
    if(!view)return;
    view.api.flush();
    window.RiverDesktop.open(key,{temporary:view.temporary,session:view.session});
  }
  function clear(v){
    if(!v)return;
    v.api?.close();v.host.remove();
  }
  function suspend(v){
    if(!v)return;
    v.api.flush();v.point=v.api.capture();v.outline=outline.capture();
    v.focus=v.host.contains(document.activeElement)?document.activeElement:null;
    v.api.suspend?.();v.host.hidden=true;
  }
  function restore(v){
    view=v;v.host.hidden=false;v.paint();metadata();
    if(v.point)v.api.restore(v.point);
    if(v.outline)outline.restore(v.outline);
    v.api.resume?.();
    if(!document.querySelector('dialog[open]'))v.focus?.focus({preventScroll:true});
    document.title=article(v.id).title+' · 江河奔涌';
    document.dispatchEvent(new Event('river-book-ready'));
  }
  function currentHistory(){
    return {...history.state,rbPage:view.uid,rbTemp:view.temporary,rbParent:view.parent||'',rbSession:view.session};
  }
  function makeMain(){
    if(!view?.temporary)return;
    view.api.promote();
    view.temporary=false;view.quiz=false;
    history.replaceState(currentHistory(),'',location.href);metadata();
  }
  /** 先取新课，再换可见节点。序号按用户最后一次意图递增，旧请求只能填充缓存。
   * 保存父层时保留实际 DOM，表单、已展开的材料和试算条件均不必序列化成课表进度。 */
  async function visit(target){
    const serial=++sequence;
    const {id,section,temporary=false,push=false,advance=false}=target;
    failed=null;shell.status.hidden=false;shell.retry.hidden=true;
    put(shell.msg,'正在打开'+short(id)+'…');
    let v;
    try{
      await load(id);
      if(sequence!==serial)return;
      const sections=core.sections(id,article(id).sections);
      if(!sections?.length)throw new Error('课件无可显示的小节');
      const uid=Date.now().toString(36)+'-'+serial;
      const host=node('article','rb-scroll');host.dataset.articleId=id;host.tabIndex=-1;
      host.setAttribute('aria-label',article(id).title);
      v={uid,id,sections,host,sectionId:sections[0].id,temporary,quiz:target.quiz,
        session:target.session||'pc-'+uid,parent:push?view?.uid:history.state?.rbParent};
      host.hidden=true;shell.slot.append(host);
      const options={temporary,session:v.session,footer:footer(v),
        change(s){v.sectionId=s;if(view===v)metadata()},
        preview,openLab:name=>external('lab/'+name),quiz:()=>external('quiz/'+id),day:()=>external('day/'+id)};
      v.api=window.RiverDesktopChapters.mount(host,id,sections,options);
      if(sequence!==serial){clear(v);return}
      if((push||parked)&&view){
        if(!parked)suspend(view);
        parents.push(view);
      }else clear(view);
      parked=false;
      view=v;host.hidden=false;menu(narrow.matches?false:!shell.aside.hidden);
      shell.status.hidden=true;
      if(push)history.pushState(currentHistory(),'',path(id,section));
      else history.replaceState(currentHistory(),'',advance?path(id,section):location.href);
      v.location=location.hash;
      document.title=article(id).title+' · 江河奔涌';
      const saved=!temporary&&(R.get('reader/'+id)||R.get('read/'+id));
      if((!section||target.restore)&&saved)v.api.restore(saved);
      else v.api.jump(section||sections[0].id,advance||!!target.start);
      metadata();
      host.focus({preventScroll:true});
      document.dispatchEvent(new Event('river-book-ready'));
    }catch(e){
      if(v&&v!==view)clear(v);
      if(sequence!==serial||!shell)return;
      failed=target;shell.status.hidden=false;shell.retry.hidden=false;
      put(shell.msg,'本机暂时无法打开'+short(id)+'。原来的阅读位置已保留。');
      console.warn('连续阅读课件加载失败',id,e.name);
    }
  }
  function preview(id,section){
    if(article(id))visit({id,section,push:true,temporary:true});
  }
  function turn(delta){
    if(!view)return;
    const {id,sectionId,sections,temporary}=view;
    const n=sections.findIndex(s=>s.id===sectionId)+delta;
    if(n>=0&&n<sections.length){
      ++sequence;shell.status.hidden=true;
      view.api.jump(sections[n].id);
      history.replaceState(currentHistory(),'',path(id,sections[n].id));
      view.location=location.hash;
      return;
    }
    const all=pages(),j=all.findIndex(l=>l.id===id);
    const dest=j>=0?all[j+delta]:null;
    if(!dest){if(delta>0)retreat();return}
    const section=delta<0?dest.sections.at(-1)?.id:dest.sections[0]?.id;
    visit({id:dest.id,section,temporary,advance:true,session:view.session});
  }
  function retreat(){
    if(!shell)return;
    if(prefs.isOpen()){prefs.close();return}
    if(shell.tools.open){shell.tools.open=false;shell.tools.firstChild.focus({preventScroll:true});return}
    if(shell.root.classList.contains('rb-drawer')){closeMenu();return}
    if(view?.api.back?.())return;
    if(parents.length||history.state?.rbParent||history.state?.rdFrom!=null||history.state?.rbOrigin!=null){history.back();return}
    location.hash='today';
  }
  /** 旧锚点和正式读本共用页面。目录和引用使用独立的临时上下文；
   * 只有“从这里继续”才接管主线，普通返回不产生新操作。 */
  function route(){
    const m=parse(location.hash);
    if(!m||!handles(location.hash))return false;
    const [,id,section]=m,source=intent;intent=null;
    if(!shell){
      original=document.title;build();
    }
    panel.hidden=false;document.body.classList.add('rb-reading');
    if(!panel.contains(shell.root))panel.append(shell.root);
    const previous=parents.findIndex(v=>v.uid===history.state?.rbPage);
    if(previous>=0){
      sequence++;shell.status.hidden=true;clear(view);
      while(parents.length>previous+1)clear(parents.pop());
      parked=false;restore(parents.pop());return true;
    }
    if(view&&view.uid===history.state?.rbPage&&view.location===location.hash&&!source){
      if(parked){parked=false;restore(view)}
      return true;
    }
    const quiz=window.RiverDesktop?.lookingUp?.(id);
    const temporary=!!(quiz||source?.temporary||history.state?.rbTemp);
    const reload=!source&&!temporary&&!!history.state?.rbPage;
    if(view&&!parked&&history.state?.rbParent===view.uid){suspend(view);parked=true}
    visit({id,section,temporary,quiz,restore:reload,start:source?.start,session:history.state?.rbSession});
    return true;
  }
  function leave(){
    if(!shell)return;
    const attached=panel.contains(shell.root),deep=/^#(?:quiz-|lab-|course-|progress-panel)/.test(location.hash);
    if(!attached&&deep)return;
    sequence++;prefs.close();
    if(view&&deep&&originPage?.hash!==location.hash){
      suspend(view);parked=true;
    }else{
      clear(view);view=null;
      parents.splice(0).forEach(clear);
      outline.close();prefs.destroy();
      parked=false;
    }
    shell.root.remove();if(attached)panel.hidden=true;
    if(!view)shell=null;
    document.body.classList.remove('rb-reading');if(attached)document.title=original;
    if(!view&&originPage){
      const page=originPage;originPage=null;
      if(page.hash===location.hash){
        // 目录、收藏和检索列表仍是来时的节点，等其余路由结束排版再归还焦点。
        requestAnimationFrame(()=>{
          if(page.hash!==location.hash)return;
          window.scrollTo({top:page.top,behavior:'instant'});
          if(page.focus?.isConnected)page.focus.focus({preventScroll:true});
          page.returnTo?.();
        });
        return true;
      }
    }
  }
  function open(id,section='',options={}){
    if(!article(id))return false;
    if(shell&&panel.contains(shell.root)&&options.temporary){preview(id,section);return true}
    const hash=path(id,section),from=location.hash;
    if(!shell)originPage={hash:from,top:window.scrollY,focus:document.activeElement,returnTo:options.returnTo};
    intent=options;
    if(hash===from)route();
    else{
      location.hash=hash;
      history.replaceState({...history.state,rbOrigin:from,rbTemp:!!options.temporary},'',location.href);
    }
    return true;
  }
  R.subscribe(({keys})=>{
    if(!view||!keys.some(k=>k==='star/'+view.id||k==='done/'+view.id||k==='review/'+view.id))return;
    view.paint();metadata();
  });
  document.addEventListener('keydown',e=>{
    if(!shell||!shell.root.isConnected||e.isComposing||e.defaultPrevented||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.preventDefault();retreat()}
    else if((e.key==='/'&&!e.target.closest('input,textarea,select,[contenteditable]'))||
            ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
      e.preventDefault();menu(true);outline.focus();
    }
  });
  narrow.addEventListener('change',resized);
  compact.addEventListener('change',arrangeTools);
  // 相同节内再点同名检索结果时两个历史项可以有相同的地址，浏览器此时只有 popstate。
  addEventListener('popstate',e=>{
    if(view?.location===location.hash&&e.state?.rbPage&&e.state.rbPage!==view.uid)route();
  });
  window.RiverDesktopBook=Object.freeze({handles,open,route,leave,preview,position,back:retreat});
})();
