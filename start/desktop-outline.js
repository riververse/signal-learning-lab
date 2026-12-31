/* 连续阅读的知识目录。所有目标来自正式索引，目录操作只用临时查阅入口。
 * 查询、展开状态、焦点与滚动偏移只交给本页返回栈，不写入阅读或同步记录。 */
(()=>{
  'use strict';
  function element(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function button(cls,text,key){
    const el=element('button',cls,text);
    el.type='button';el.dataset.key=key;
    return el;
  }
  const pad=n=>String(n).padStart(2,'0');
  const caption=lesson=>lesson.week?
    '第 '+lesson.week+' 周 · '+(lesson.day===6?'周末实践':'第 '+lesson.day+' 课'):lesson.topic||'软件专题';
  const rowKey=(lesson,section)=>'section/'+lesson+'/'+section;

  /** 匹配片段只按纯文本渲染。索引里的别名可能与原文用字不同，未直接命中时保留原句。 */
  function highlight(el,text,query){
    const source=String(text||''),i=query?source.toLowerCase().indexOf(query.toLowerCase()):-1;
    if(i===-1){el.textContent=source;return}
    el.append(source.slice(0,i),element('mark','',source.slice(i,i+query.length)),source.slice(i+query.length));
  }

  /** 在一份阅读器内挂载一次。current() 给当前课与节，open(id,sectionId) 只发起查阅，
   * close() 交由外壳收起侧栏。返回对象的 close 则用于读本整体卸载，释放监听和待执行绘制。 */
  function mount(host,options){
    const core=window.RiverReaderCore;
    const lessons=core.lessons(),byId=new Map(lessons.map(l=>[l.id,l]));
    const groups=new Map(),groupOf=new Map();
    for(const l of lessons){
      const key=l.week?'week/'+l.week:'topic/'+(l.topic||'软件专题');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(l);groupOf.set(l.id,key);
    }
    const shell=element('div','rbo-shell'),head=element('div','rbo-head');
    const title=element('h2','','知识目录'),back=button('rbo-current','回到当前','current');
    const closeButton=button('rbo-close','×','close');
    closeButton.setAttribute('aria-label','关闭知识目录');
    head.append(title,back,closeButton);
    const search=element('div','rbo-search'),input=element('input'),clear=button('rbo-clear','×','clear');
    search.setAttribute('role','search');
    input.type='search';input.autocomplete='off';input.spellcheck=false;input.dataset.key='input';
    input.placeholder='课名、小节、术语、函数';
    clear.setAttribute('aria-label','清空关键词');search.append(input,clear);
    const tabs=element('div','rbo-tabs'),scope=button('','本课','lesson'),all=button('','全部课程','all');
    scope.dataset.scope='lesson';all.dataset.scope='all';
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','目录与搜索范围');
    tabs.append(scope,all);
    const counter=element('span','rbo-count');counter.setAttribute('role','status');tabs.append(counter);
    const list=element('nav','rbo-list');list.setAttribute('aria-label','小节与搜索结果');
    shell.append(head,search,tabs,list);host.replaceChildren(shell);

    const initial=options.current()||{};
    let lessonId=initial.id,sectionId=initial.sectionId;
    let mode='lesson',query='',limit=36,composing=false,frame=0,disposed=false;
    let shown=new Set([groupOf.get(lessonId)]),expanded=new Set([lessonId]);
    let scroll=0,focusKey='',matches=null,matchWord='';
    const recent={lesson:0,all:0};
    const rows=new Map(),controls=new Map();
    for(const b of [back,closeButton,input,clear,scope,all])controls.set(b.dataset.key,b);
    function append(parent,b){rows.set(b.dataset.key,b);parent.append(b)}

    /** 分组标题与小节分开。单独展开一周只生成当周课名，展开课程才创建该课的知识点。 */
    function section(parent,l,s,index,hit){
      const target=hit?.targetId||s.id;
      const b=button('rbo-row','',rowKey(l.id,target)),body=element('span','rbo-text');
      b.dataset.id=l.id;b.dataset.section=target;
      const label=element('span','rbo-title');highlight(label,hit?.title||s.title,hit?query.trim():'');
      body.append(label);
      if(hit?.context){
        const note=element('small','rbo-context');highlight(note,(hit.targetId?'原讲义 · ':'')+hit.context,query.trim());body.append(note);
      }
      const marker=element('span','rbo-marker','›');
      marker.setAttribute('aria-hidden','true');
      b.append(element('span','rbo-number',pad(index+1)),body,marker);
      append(parent,b);
    }
    /** 函数台独立于课表。按函数编号进入临时试算，返回时沿用目录快照，
     * 不把函数当作本课章节，不给任何课增加已读或验证记录。 */
    function functionRows(items,q){
      if(!items.length)return;
      const section=element('div','rbo-results'),title=element('div','rbo-lesson-heading');
      title.append(element('h3','','函数试算 · '+items.length));
      section.append(title);
      for(const item of items){
        const b=button('rbo-row','', 'function/'+item.id),body=element('span','rbo-text');
        const name=element('span','rbo-title');
        b.dataset.fn=item.id;highlight(name,item.fn,q);
        body.append(name,element('small','rbo-context',item.lib+' · '+item.use));
        const marker=element('span','rbo-marker','›');marker.setAttribute('aria-hidden','true');
        b.append(element('span','rbo-number','ƒ'),body,marker);
        append(section,b);
      }
      list.append(section);
    }
    function lessonRows(parent,l){
      l.sections.forEach((s,i)=>section(parent,l,s,i));
    }
    function heading(l){
      const h=element('div','rbo-lesson-heading');
      h.append(element('small','',caption(l)),element('h3','',l.title));
      return h;
    }
    function tree(){
      const frag=document.createDocumentFragment();
      let software=false;
      for(const [key,items] of groups){
        const {week,topic}=items[0];
        if(!week&&!software){frag.append(element('h3','rbo-software','软件专题'));software=true}
        const b=button('rbo-fold rbo-group','',key);
        b.setAttribute('aria-expanded',String(shown.has(key)));
        if(week){
          b.dataset.week=week;
          b.append(element('small','','第 '+week+' 周'),element('span','',window.RiverCourse?.[week-1]?.title||'本周课程'));
        }else b.append(element('span','',topic||'其他文章'));
        if(key===groupOf.get(lessonId))b.classList.add('rbo-active');
        append(frag,b);
        if(!shown.has(key))continue;
        for(const l of items){
          const c=button('rbo-fold rbo-lesson','','lesson/'+l.id);
          c.dataset.lesson=l.id;c.setAttribute('aria-expanded',String(expanded.has(l.id)));
          if(week)c.append(element('small','',l.day===6?'周末实践':'第 '+l.day+' 课'));
          c.append(element('span','',l.title));
          if(l.id===lessonId)c.classList.add('rbo-active');
          append(frag,c);
          if(expanded.has(l.id))lessonRows(frag,l);
        }
      }
      list.append(frag);
    }

    /** 索引已经按相关性排序。按原课聚合同名结果，保留每节路径和上下文；
     * 宽泛关键词分批生成节点。切换本课与全部时复用同一次检索。 */
    function results(){
      const q=query.trim();
      if(q!==matchWord||!matches){matches=core.search(q);matchWord=q}
      const hits=mode==='lesson'?matches.filter(m=>m.lessonId===lessonId):matches;
      const functions=window.RiverDesktop?.open?window.RiverFunctions?.search?.(q)||[]:[];
      counter.textContent=(hits.length+functions.length)+' 个结果';
      functionRows(functions,q);
      if(!hits.length){
        const empty=element('div','rbo-empty');
        if(!functions.length)empty.append(element('p','',(mode==='lesson'?'本课没有找到':'没有找到')+'「'+q+'」'));
        if(mode==='lesson'&&matches.length)
          append(empty,button('rbo-link','查看全部课程的 '+matches.length+' 个结果','widen'));
        if(!functions.length)append(empty,button('rbo-link','清除关键词','reset'));
        if(empty.childElementCount)list.append(empty);
        return;
      }
      const grouped=new Map();
      for(const hit of hits.slice(0,limit)){
        if(!grouped.has(hit.lessonId))grouped.set(hit.lessonId,[]);
        grouped.get(hit.lessonId).push(hit);
      }
      for(const [id,items] of grouped){
        const l=byId.get(id);
        if(!l)continue;
        const group=element('div','rbo-results'),h=heading(l);
        highlight(h.lastChild,l.title,q);
        group.append(h);
        for(const hit of items){
          const index=l.sections.findIndex(s=>s.id===hit.sectionId);
          if(index>=0)section(group,l,l.sections[index],index,hit);
        }
        list.append(group);
      }
      if(hits.length>limit)append(list,button('rbo-link','显示更多结果（还有 '+(hits.length-limit)+' 个）','more'));
    }

    // 只移动目录自身，不用 scrollIntoView 带动文章滚动，也不在用户检索时把目录拉回当前项。
    function reveal(target){
      if(!target||!list.clientHeight)return;
      const area=list.getBoundingClientRect(),item=target.getBoundingClientRect();
      if(item.top<area.top)list.scrollTop-=area.top-item.top+6;
      else if(item.bottom>area.bottom)list.scrollTop+=item.bottom-area.bottom+6;
    }
    function currentRow(){return rows.get(rowKey(lessonId,sectionId))}
    function mark(auto){
      const old=list.querySelector('[aria-current]'),current=currentRow();
      if(old&&old!==current){
        old.removeAttribute('aria-current');old.lastChild.textContent='›';
      }
      if(current){
        current.setAttribute('aria-current','location');current.lastChild.textContent='●';
        if(auto&&!query.trim()&&!list.contains(document.activeElement))reveal(current);
      }
    }
    function render(top=0){
      rows.clear();list.replaceChildren();
      const local=mode==='lesson',l=byId.get(lessonId);
      input.setAttribute('aria-label',local?'搜索本课知识点':'搜索全部知识点');
      clear.hidden=!input.value;
      scope.setAttribute('aria-pressed',String(local));all.setAttribute('aria-pressed',String(!local));
      counter.textContent='';
      if(query.trim())results();
      else if(!local)tree();
      else if(l){
        counter.textContent=l.sections.length+' 节';
        list.append(heading(l));lessonRows(list,l);
      }else list.append(element('p','rbo-empty','本课不在当前目录中，请切换到全部课程。'));
      mark(false);scroll=top;list.scrollTop=top;
    }
    function focusNode(key){
      const target=controls.get(key)||rows.get(key);
      if(target&&!target.hidden&&target.isConnected)target.focus({preventScroll:true});
      return target;
    }
    function setMode(next){
      if(mode===next)return;
      if(!query.trim())recent[mode]=list.scrollTop;
      mode=next;limit=36;
      render(query.trim()?0:recent[mode]);
    }
    function change(){
      if(composing||input.value===query)return;
      if(!query.trim())recent[mode]=list.scrollTop;
      query=input.value;limit=36;
      render(query.trim()?0:recent[mode]);
    }
    function jumpToCurrent(){
      query=input.value='';shown.add(groupOf.get(lessonId));expanded.add(lessonId);
      render();const row=currentRow();
      if(row){reveal(row);focusNode(row.dataset.key)}
    }
    function click(e){
      const b=e.target.closest('button');
      if(!b||!shell.contains(b))return;
      const key=b.dataset.key;
      if(b.dataset.fn){
        focusKey=key;
        const fn=b.dataset.fn;
        window.RiverDesktop.open(fn==='diff'?'lab/diff':'lab/python',{temporary:true,fn});
        return;
      }
      if(b.dataset.id){
        // 把触发行交给返回栈。浏览器触屏点击不保证按钮先收到 focus 事件。
        focusKey=key;options.open(b.dataset.id,b.dataset.section);return;
      }
      if(key==='close'){options.close();return}
      if(key==='current'){jumpToCurrent();return}
      if(key==='clear'||key==='reset'){composing=false;input.value='';change();focusNode('input');return}
      if(key==='all'||key==='lesson'||key==='widen'){
        setMode(key==='lesson'?'lesson':'all');
        if(key==='widen')focusNode('input');
        return;
      }
      if(key==='more'){
        const seen=new Set(rows.keys());limit+=36;render(list.scrollTop);
        const first=[...rows.keys()].find(k=>!seen.has(k));
        if(first)reveal(focusNode(first));
        return;
      }
      const lesson=b.dataset.lesson,set=lesson?expanded:shown,index=lesson||key;
      if(set.has(index))set.delete(index);else set.add(index);
      render(list.scrollTop);reveal(focusNode(key));
    }
    function keydown(event){
      if(composing||event.isComposing)return;
      if(event.key==='Escape'&&input.value){
        event.preventDefault();event.stopPropagation();
        input.value='';change();focusNode('input');
      }else if(event.target===input&&event.key==='ArrowDown'){
        const first=list.querySelector('button');
        if(first){event.preventDefault();reveal(focusNode(first.dataset.key))}
      }
    }
    shell.addEventListener('click',click);
    shell.addEventListener('keydown',keydown);
    shell.addEventListener('focusin',e=>{focusKey=e.target.dataset.key||''});
    list.addEventListener('scroll',()=>{if(list.clientHeight)scroll=list.scrollTop},{passive:true});
    input.addEventListener('compositionstart',()=>{composing=true});
    input.addEventListener('compositionend',()=>{composing=false;change()});
    input.addEventListener('input',e=>{if(!e.isComposing)change()});
    render();mark(true);
    return {
      /** 正文观察器报告可见节。课内滚动只更新前后两行的标记，不重建目录或抢焦点。 */
      set(id,section){
        if(disposed||lessonId===id&&sectionId===section)return;
        const crossed=lessonId!==id;
        lessonId=id;sectionId=section;
        if(crossed&&(!query.trim()||mode==='lesson')){
          shown.add(groupOf.get(id));expanded.add(id);render();
        }
        mark(true);
      },
      /** 本机快照使用稳定键定位焦点。只有视图快照记录像素位置，不进入业务对象。 */
      capture(){
        return {mode,query,limit,focusKey,expanded:[...expanded],shown:[...shown],recent:{...recent},
          scroll:list.clientHeight?list.scrollTop:scroll,selection:[input.selectionStart,input.selectionEnd]};
      },
      restore(snapshot){
        if(disposed||!snapshot)return;
        composing=false;mode=snapshot.mode;query=input.value=snapshot.query;limit=snapshot.limit;
        expanded=new Set(snapshot.expanded);shown=new Set(snapshot.shown);
        Object.assign(recent,snapshot.recent);focusKey=snapshot.focusKey;
        render(snapshot.scroll);
        input.setSelectionRange(...snapshot.selection);
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(()=>{
          if(disposed||!list.clientHeight)return;
          list.scrollTop=snapshot.scroll;
          if(focusKey)focusNode(focusKey);
        });
      },
      focus(){
        if(disposed)return;
        list.scrollTop=scroll;focusNode('input');
      },
      close(){
        disposed=true;cancelAnimationFrame(frame);
        rows.clear();controls.clear();shell.remove();
      }
    };
  }
  window.RiverDesktopOutline={mount};
})();
