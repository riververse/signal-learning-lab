/* 桌面读本的笔记、疑问和复练入口。原有各站自评、实践与手动摘要由 today.js 管理。
 * 用户输入只进入私人正文键；疑问状态按随机编号独立记录，引用与未确认的编辑只存本机。 */
(()=>{
  'use strict';
  const R=window.RiverResume,reading=window.RiverReading;
  const notebook=document.getElementById('td-notebook');
  if(!R||!notebook||document.getElementById('rdr-records'))return;
  const article=id=>window.RiverReadingIndex?.get(id)||window.RiverLessonReading?.get(id);
  const title=id=>article(id)?.title||'课件暂未加载 · '+id;
  const textOf=key=>key==='qtext/'?null:R.get(key)?.text??null;
  const noteTitle=part=>({recall:'完整日课 · 回忆',recap:'完整日课 · 回顾'})[part]||'这篇文章的笔记';
  const tabs=[['question','我的疑问'],['note','我的笔记'],['review','待复练'],['star','我的收藏'],['copy','本机副本']];
  const copyKey=()=>'rdr-copies/'+(R.local('binding')?.target||'local');
  const copies=()=>R.local(copyKey())||[];
  const fold=document.createElement('details');
  fold.id='rdr-records';
  fold.innerHTML='<summary>笔记与疑问 <small></small></summary>'+
    '<div class="rdr-tabs" role="group" aria-label="阅读记录分类"></div>'+
    '<div class="rdr-items"></div><div role="status"></div>';
  notebook.insertBefore(fold,notebook.querySelector('#rh-bookmarks'));
  const count=fold.querySelector('small'),chooser=fold.querySelector('.rdr-tabs');
  const list=fold.querySelector('.rdr-items'),notice=fold.querySelector('[role=status]');
  let selected='question',editor=null,quote=null,refresh=false;
  function node(tag,text,cls){
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function button(text,run,cls){
    const b=node('button',text,cls);b.type='button';b.onclick=run;return b;
  }
  function jump(label,key){
    const b=button(label);b.dataset.rdOpen=key;return b;
  }
  function questions(){
    return R.entries('question/').filter(([,v])=>v?.id);
  }
  function rows(kind){
    if(kind==='question')return questions().sort((a,b)=>Number(a[1].solved)-Number(b[1].solved));
    if(kind==='review'&&reading?.reviews)return reading.reviews().map(id=>['review/'+id,true]);
    if(kind==='copy')return copies().map(item=>['copy/'+item.uid,item]);
    return R.entries(kind+'/').filter(([,v])=>v);
  }
  // 浏览或恢复列表不生成学习意图。只在用户点取消时更新对应的一个条目。
  function entry(kind,key,value){
    const [,suffix,part]=key.split('/'),id=kind==='question'||kind==='copy'?value.id:suffix;
    const item=node('div',null,'rdr-item'),body=node('div'),actions=node('div',null,'rdr-actions');
    item.dataset.rdrKey=key;
    if(article(id)){
      const open=jump(title(id),'read/'+id);open.className='rdr-title';body.append(open);
    }else body.append(node('strong',title(id)));
    if(kind==='question'){
      body.prepend(node('small',value.solved?'已解决':'待解答'));
      const ref=R.local('qref/'+suffix);
      if(ref?.text)body.append(node('blockquote',ref.text));
      const text=textOf('qtext/'+suffix);
      body.append(node('p',text??'正文仅在原设备'));
      if(text!==null)actions.append(button('编辑疑问',()=>openEditor(id,'question',suffix)));
      actions.append(button(value.solved?'重新打开':'标记解决',()=>{
        const current=R.get(key);
        if(current&&current.solved===value.solved)R.set(key,{id,solved:!current.solved});
      }));
      actions.append(removeButton(key,text));
    }else if(kind==='copy'){
      body.prepend(node('small',(value.kind==='question'?'疑问':'笔记')+' · 本机副本'));
      body.append(node('p',value.text));
      actions.append(button('删除副本',()=>{
        if(!window.confirm('只删除这份本机副本？已保存的记录不受影响。'))return;
        const next=copies().filter(c=>c.uid!==value.uid);
        R.local(copyKey(),next.length?next:null);
        if(!next.length)selected=value.kind;
        render();
      },'rdr-delete'));
    }else if(kind==='note'){
      if(part)body.prepend(node('small',noteTitle(part)));
      body.append(node('p',value.text));
      actions.append(button('编辑笔记',()=>openEditor(id,'note','',null,part)),removeButton(key,value.text));
    }else if(kind==='review'){
      if(id.startsWith('course-')){
        const track=window.RiverAdaptive?.suggest?.(id.slice(7))?.track;
        if(track)body.append(node('small',track==='practice'?'复练工程判断':'复练原理与数学'));
      }
      if(article(id))actions.append(jump('开始复练','quiz/'+id));
      actions.append(button('取消复练',()=>{
        if(reading?.review)reading.review(id,false);
        else R.set(key,null);
      }));
    }else{
      if(article(id))actions.append(button('笔记与疑问',()=>openEditor(id)));
      actions.append(button('取消收藏',()=>R.set(key,null)));
    }
    item.append(body,actions);
    return item;
  }
  /** 删除须二次确认，且只能删除按下按钮时看见的版本。正文无权限时不能假装已删除。 */
  function removeButton(key,shown){
    const question=key.startsWith('question/'),suffix=key.split('/')[1];
    const privateKey=question?'qtext/'+suffix:key;
    const b=button('删除',()=>{
      const msg=shown===null?'删除这条疑问状态？此设备没有正文，原设备的本地正文不受影响。':
        '确认删除这条'+(question?'疑问':'笔记')+'？已获授权的改动会同步到其他设备。';
      if(!window.confirm(msg))return;
      if(!R.get(key)||textOf(privateKey)!==shown){
        notice.textContent='内容有更新，请核对后再操作。';render();return;
      }
      if(shown!==null&&R.set(privateKey,null)===false&&textOf(privateKey)!==null){
        notice.textContent='未能删除正文，请重试。';return;
      }
      if(question){
        if(R.set(key,null)===false&&R.get(key)){
          notice.textContent='未能删除疑问状态，请重试。';return;
        }
        R.local('qref/'+suffix,null);
      }
      R.local('rdr-edit/'+privateKey,null);
      notice.textContent='已删除所选记录。';
    },'rdr-delete');
    return b;
  }
  function render(){
    const pending=questions().filter(([,q])=>!q.solved).length;
    count.textContent=pending?pending+' 条待解答':'待复练与收藏';
    if(!fold.open||notebook.hidden)return;
    const active=document.activeElement,old=active?.closest('.rdr-item')?.dataset.rdrKey;
    const position=list.scrollTop;
    let current=[];
    for(const [kind,label] of tabs){
      const group=rows(kind),b=chooser.querySelector('[data-rdr-tab="'+kind+'"]');
      b.hidden=kind==='copy'&&!group.length;
      b.textContent=label+' '+group.length;
      b.setAttribute('aria-pressed',String(selected===kind));
      if(kind===selected)current=group;
    }
    list.replaceChildren(...current.map(([key,v])=>entry(selected,key,v)));
    if(!current.length){
      const empty=node('div',null,'rdr-empty');
      empty.append(node('span',({question:'还没有课内疑问。',note:'阅读时可以随手记一笔。',review:'暂无待复练的内容。',star:'暂无收藏。'})[selected]));
      const id=reading?.current?.();
      if(id&&article(id))empty.append(jump('打开今日阅读','read/'+id));
      else{const back=node('a','回到今日阅读');back.href='#today';empty.append(back)}
      list.append(empty);
    }
    list.scrollTop=position;
    if(old){
      const item=Array.from(list.children).find(n=>n.dataset.rdrKey===old);
      (item?.querySelector('button')||chooser.querySelector('[aria-pressed=true]')).focus({preventScroll:true});
    }
  }
  for(const [kind,label] of tabs){
    const b=button(label,()=>{selected=kind;list.scrollTop=0;notice.textContent='';render()});
    b.dataset.rdrTab=kind;chooser.append(b);
  }
  fold.addEventListener('toggle',render);
  new MutationObserver(render).observe(notebook,{attributes:true,attributeFilter:['hidden']});
  // 多个字段一起入库时合并刷新，避免短暂显示一条没有正文的本机疑问。
  function schedule(){
    if(refresh)return;
    refresh=true;queueMicrotask(()=>{refresh=false;render();editor?.check()});
  }
  R.subscribe(({keys})=>{
    if(keys.some(k=>/^(question|qtext|note|star|review)\//.test(k)))schedule();
  });
  document.addEventListener('river-study-change',schedule);
  document.addEventListener('river-reading-change',schedule);
  document.addEventListener('river-dual-change',()=>editor?.scope());
  render();

  /** 仅在文章内主动选择文字时提供可选引用。跨区域选择、表单值和外部页面均不读取。 */
  function selectedQuote(id){
    const s=window.getSelection();
    if(!s?.rangeCount||s.isCollapsed)return null;
    const r=s.getRangeAt(0);
    const part=r.startContainer.parentElement?.closest('.rr-section');
    if(!part||part.closest('[data-article-id]')?.dataset.articleId!==id||!part.contains(r.endContainer))return null;
    const text=s.toString().trim().slice(0,500);
    return text?{text,section:part.dataset.section}:null;
  }
  document.addEventListener('pointerdown',event=>{
    const id=event.target.closest('[data-rdr-entry]')?.dataset.rdrEntry;
    quote=id?selectedQuote(id):null;
  },true);
  document.addEventListener('click',event=>{
    const id=event.target.closest('[data-rdr-entry]')?.dataset.rdrEntry;
    if(!id||!article(id))return;
    openEditor(id,'note','',quote||selectedQuote(id));quote=null;
  });
  function randomId(){
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  }
  /** 打开单篇文章的编辑器。hex 为空表示新提问，同篇可保留多条。
   * 切标签、退后台、关闭时只暂存本机草稿，明确保存后才进入已获相应授权的同步队列。
   * 远端确认或另一标签页的新稿仅展示供核对，任何时候都不自动改写输入框。 */
  function openEditor(id,initial='note',hex='',selection=null,part=''){
    if(editor)return;
    const dialog=node('dialog');dialog.id='rdr-editor';
    dialog.setAttribute('aria-labelledby','rdr-heading');
    dialog.innerHTML='<div class="rdr-heading"><h2 id="rdr-heading"></h2><button type="button" id="rdr-close">关闭</button></div>'+
      '<div class="rdr-tabs" role="group" aria-label="编辑内容"><button type="button" id="rdr-note">笔记</button>'+
      '<button type="button" id="rdr-question">记疑问</button></div>'+
      '<div id="rdr-ref"><label><input type="checkbox"> 引用所选原文，仅保存在这台电脑</label><blockquote></blockquote></div>'+
      '<label for="rdr-text" id="rdr-label"></label><textarea id="rdr-text" rows="6" autocomplete="off" spellcheck="false"></textarea>'+
      '<div id="rdr-diff" hidden><strong>内容有更新，请先核对</strong><p></p>'+
      '<button type="button" id="rdr-accept">采用更新稿</button><button type="button" id="rdr-keep">保留我的内容</button>'+
      '<button type="button" id="rdr-copy">保留我的副本并采用更新稿</button></div>'+
      '<p id="rdr-scope"></p><div role="status" id="rdr-message"></div>'+
      '<div class="rdr-actions"><button type="button" id="rdr-discard">放弃草稿</button>'+
      '<button type="button" id="rdr-save">保存</button></div>';
    const get=name=>dialog.querySelector('#rdr-'+name);
    const area=get('text'),save=get('save'),feedback=get('message'),diff=get('diff');
    const checkRef=get('ref').querySelector('input');
    let kind,key,draft,base,timer,ref,closed=false;
    function scope(){
      const s=window.RiverDual?.status?.();
      const sharing=s?.write?.includes(kind);
      get('scope').textContent=R.status?.().persistent===false?'浏览器存储不可用。本次编辑仅在当前页面保留，关闭前请自行备份。':
        (sharing?'已授权同步'+(kind==='note'?'笔记':'疑问正文')+'。':'正文仅存本机。')+
        (kind==='question'&&s?.write?.includes('basic')?'疑问状态会同步。':'')+'未保存的草稿只留在本机。';
    }
    function persist(){
      clearTimeout(timer);
      if(closed)return;
      const picked=checkRef.checked?ref:null;
      const changed=area.value!==(base??'')||(!hex&&kind==='question'&&picked);
      if(changed){
        if(R.local(draft,{text:area.value,base,ref:picked})===false)feedback.textContent='草稿暂时无法写入这台电脑，关闭前请自行备份。';
      }
      else if(R.local(draft))R.local(draft,null);
    }
    function check(){
      if(closed)return;
      const removed=hex&&!R.get('question/'+hex),latest=textOf(key);
      diff.hidden=!removed&&latest===base;
      if(!diff.hidden){
        diff.querySelector('p').textContent=removed?'原疑问已删除，可另存为新疑问。':latest??'已删除正文';
        get('accept').textContent=removed?'关闭并放弃草稿':'采用更新稿';
        get('keep').textContent=removed?'另存为新疑问':'保留我的内容';
      }
      save.disabled=!diff.hidden||!area.value.trim();
    }
    function show(next){
      kind=next;
      key=kind==='note'?'note/'+id+(part?'/'+part:''):'qtext/'+hex;
      draft=kind==='question'&&!hex?'qcompose/'+id:'rdr-edit/'+key;
      const saved=R.local(draft);
      base=saved&&Object.hasOwn(saved,'base')?saved.base:textOf(key);
      area.value=saved?.text??base??'';
      area.maxLength=4000;
      ref=kind==='question'?(saved?.ref||selection):null;
      get('ref').hidden=!ref;
      get('ref').querySelector('blockquote').textContent=ref?.text||'';
      checkRef.checked=!!saved?.ref;
      get('label').textContent=kind==='note'?noteTitle(part):hex?'编辑这条疑问':'写下一个新问题';
      get('note').setAttribute('aria-pressed',String(kind==='note'));
      get('question').setAttribute('aria-pressed',String(kind==='question'));
      get('heading').textContent=title(id);
      feedback.textContent=saved?'已恢复本机草稿。':'';
      scope();check();
    }
    function close(keep=true){
      if(closed)return;
      if(keep)persist();else R.local(draft,null);
      closed=true;clearTimeout(timer);editor=null;
      dialog.close();dialog.remove();
    }
    function write(){
      check();if(save.disabled)return;
      const text=area.value;
      if(kind==='note'||hex){
        if(text!==base)R.set(key,{text});
      }else{
        const uuid=randomId();
        R.set('qtext/'+uuid,{text});
        if(textOf('qtext/'+uuid)!==text){feedback.textContent='未能保存，请检查字数。';return}
        if(ref&&checkRef.checked)R.local('qref/'+uuid,ref);
        R.set('question/'+uuid,{id,solved:false});
        if(!R.get('question/'+uuid)){feedback.textContent='未能保存疑问状态，草稿已保留。';persist();return}
      }
      if((kind==='note'||hex)&&textOf(key)!==text){
        feedback.textContent='未能保存，请检查字数。';return;
      }
      selected=kind;
      notice.textContent=R.status?.().persistent===false?'仅在本页保留，关闭后可能丢失。':'已在本机保存。';
      schedule();close(false);
    }
    get('accept').onclick=()=>{
      if(hex&&!R.get('question/'+hex)){close(false);return}
      R.local(draft,null);show(kind);
    };
    // 尚未按保存时，远端新稿可能已到。这类副本没有服务端操作编号，
    // 单独留在本机，不能混入双向队列或成为另一条已提交的笔记。
    get('copy').onclick=()=>{
      const copy={id,kind,uid:randomId(),text:area.value};
      if(!R.local(copyKey(),[copy,...copies()])){
        feedback.textContent='副本未能写入本机，请先自行保留原稿。';return;
      }
      get('accept').click();schedule();
      feedback.textContent='已保留在学习记录的「本机副本」内。';
    };
    get('keep').onclick=()=>{
      if(hex&&!R.get('question/'+hex)){
        const text=area.value;
        R.local(draft,null);hex='';show('question');area.value=text;
      }
      base=textOf(key);persist();check();
    };
    get('discard').onclick=()=>{R.local(draft,null);show(kind);area.focus()};
    get('close').onclick=()=>close();
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.querySelector('.rdr-tabs').hidden=!!(hex||part);
    for(const mode of ['note','question']){
      get(mode).onclick=()=>{if(mode!==kind){persist();show(mode)}area.focus()};
    }
    area.oninput=()=>{
      feedback.textContent=area.value.length+' / '+area.maxLength;
      clearTimeout(timer);timer=setTimeout(persist,240);check();
    };
    checkRef.onchange=persist;
    save.onclick=write;
    editor={check,scope,persist,close};
    show(initial);document.body.append(dialog);dialog.showModal();area.focus();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)editor?.persist()});
  window.addEventListener('pagehide',()=>editor?.persist());
  window.addEventListener('hashchange',()=>editor?.close());
})();
