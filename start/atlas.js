/* 首页知识区只有这一份目录。路径与篇章指向同一专题，收藏沿用原知识库的本机键。 */
(() => {
  'use strict';
  const {topics,groups,routes} = window.LIBRARY;
  const $ = id => document.getElementById(id);
  const read = (key,def) => { try {return JSON.parse(localStorage.getItem('river-read-v1-'+key)) ?? def;} catch {return def;} };
  function write(key,value) {
    try {localStorage.setItem('river-read-v1-'+key,JSON.stringify(value));}
    catch {document.querySelector('.atlas-foot span').textContent='当前浏览器仅在此页保留收藏';}
  }
  const saved = new Set();
  const collect = () => {
    saved.clear();
    const ids=read('bookmarks',[]);
    if(Array.isArray(ids)) ids.filter(k=>topics.some(t=>t.key===k)).forEach(k=>saved.add(k));
  };
  const node=(name,text,cls)=>{
    const el=document.createElement(name);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const url=topic=>'note.html#topic/'+topic.key;
  const link=(topic,label,cls)=>{
    const a=node('a',label,cls);
    a.href=url(topic);
    return a;
  };
  const tabs=[...document.querySelectorAll('[data-view]')];
  const choices=document.querySelector('.group-choice');
  const select=$('route-choice');
  let current='route',group=0;
  const positions=[[13,58.3],[37.5,31.7],[63.5,56.25],[86.5,33.3]];
  // 收藏在详情页和其他标签页也可能改变，同一专题出现多次时统一刷新。
  function mark(button){
    const id=button.dataset.keep, on=saved.has(id);
    button.setAttribute('aria-pressed',on);
    button.title=(on?'取消收藏':'收藏')+' '+topics.find(t=>t.key===id).label;
    button.setAttribute('aria-label',button.title);
  }
  function topicBlock(id,step){
    const t=topics[id], box=node('div','','stop');
    const title=node('div','','stop-title');
    const a=link(t,t.label);
    if(step)a.prepend(node('small',step));
    const save=node('button','','keep');
    save.type='button';save.dataset.keep=t.key;mark(save);
    save.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>';
    title.append(a,save);box.append(title,node('p',t.question));
    t.points.forEach(([name],j)=>{
      const entry=link(t,name,'point');entry.href+='/'+j;
      box.append(entry);
    });
    return box;
  }
  routes.forEach(([name],i)=>select.add(new Option(name,i)));
  function drawRoute(){
    const [,summary,ids,steps]=routes[select.selectedIndex];
    $('route-intro').textContent=summary;
    const chart=$('chart');chart.replaceChildren();$('stops').replaceChildren();
    ids.forEach((id,j)=>{
      const pin=link(topics[id],'','pin');
      const [x,y]=positions[j];
      pin.style.setProperty('--x',x+'%');pin.style.setProperty('--y',y+'%');
      pin.setAttribute('aria-label',steps[j]+'，'+topics[id].label);
      pin.append(node('b',String(j+1)),node('span',steps[j]));
      const block=topicBlock(id,'0'+(j+1));
      for(const [el,target] of [[block,pin],[pin,block]]){
        for(const type of ['pointerenter','focusin','pointerleave','focusout'])
          el.addEventListener(type,()=>target.classList.toggle('paired',type==='pointerenter'||type==='focusin'));
      }
      chart.append(pin);$('stops').append(block);
    });
  }
  groups.forEach((name,i)=>{
    const b=node('button',name+'  '+topics.filter(t=>t.group===i).length);
    b.onclick=()=>{group=i;show('catalog')};choices.append(b);
  });
  function show(view){
    current=view;
    tabs.forEach(b=>b.setAttribute('aria-pressed',view===b.dataset.view));
    $('atlas-routes').hidden=view!=='route';$('atlas-catalog').hidden=view==='route';
    choices.hidden=view!=='catalog';
    if(view==='route'){drawRoute();return;}
    [...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===group));
    const holder=$('chapters');holder.replaceChildren();
    topics.forEach((t,i)=>{
      if(view==='saved'?saved.has(t.key):t.group===group)holder.append(topicBlock(i));
    });
    if(!holder.children.length)holder.append(node('p','点专题旁的书签，把想再看的知识点留在这里。','empty-shelf'));
  }
  $('knowledge').addEventListener('click',e=>{
    const b=e.target.closest('[data-keep]');
    if(!b)return;
    const id=b.dataset.keep;
    if(saved.has(id))saved.delete(id);else saved.add(id);
    write('bookmarks',[...saved]);
    document.dispatchEvent(new Event('river-bookmarks-change'));
    if(current==='saved'){show('saved');tabs[2].focus({preventScroll:true})}
    else document.querySelectorAll('[data-keep]').forEach(mark);
  });
  // 将所选路线挂在当前历史条目上，浏览器返回时仍能找到原来的位置。
  function remember(){
    history.replaceState({...history.state,atlas:{current,group,route:select.selectedIndex}},'');
  }
  tabs.forEach(b=>b.onclick=()=>{show(b.dataset.view);remember()});
  choices.addEventListener('click',remember);
  select.onchange=()=>{drawRoute();remember()};
  function init(){
    const state=history.state?.atlas;
    if(state){group=state.group;select.selectedIndex=state.route;}
    let requested=state?.current||'route';
    const tag=location.hash.slice(1);
    if(tag==='bookmarks')requested='saved';
    if(/^chapter-[0-2]$/.test(tag)){group=Number(tag.at(-1));requested='catalog'}
    collect();show(requested);
    if(requested==='saved'&&tag==='bookmarks'||tag.startsWith('chapter-'))$('knowledge').scrollIntoView();
  }
  init();
  addEventListener('hashchange',()=>{if(/^#(bookmarks|chapter-[0-2])$/.test(location.hash))init()});
  addEventListener('storage',e=>{if(!e.key||e.key==='river-read-v1-bookmarks'){collect();show(current)}});
  addEventListener('pageshow',e=>{if(e.persisted){collect();show(current)}});
})();
