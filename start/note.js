'use strict';
// 本地知识库应用。输入只来自同目录的快照，页面没有文档编辑器或飞书写入通道。
const {topics, groups} = window.LIBRARY;
const $ = (s, p = document) => p.querySelector(s);
const all = (s, p = document) => Array.from(p.querySelectorAll(s));
const byId = new Map(topics.map(n => [n.key,n]));
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 moon:'<path d="M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 folder:'<path d="M3 7V5a1 1 0 0 1 1-1h6l2 2h8a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 2h18"/>',
 out:'<path d="M6 18 18 6M7 6h11v11"/>', next:'<path d="m9 6 6 6-6 6"/>',
 arrow:'<path d="M3.5 12h17M14 5.5l6.5 6.5-6.5 6.5"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
 book:'<path d="M12 6C9 4 6 3.5 2 4.5v14C6 17.5 9 18 12 20c3-2 6-2.5 10-1.5v-14C18 3.5 15 4 12 6Zm0 0v14"/>',
 bookmark:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.5L5 21Z"/>',
 doc:'<path d="M13.5 2.5H6A1.5 1.5 0 0 0 4.5 4v16A1.5 1.5 0 0 0 6 21.5h12a1.5 1.5 0 0 0 1.5-1.5V8.5L13.5 2.5Zm0 0v6h6M8.5 12h7m-7 4H14"/>',
 stack:'<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
 sunrise:'<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 2v4M3 7l2.5 2.5M21 7l-2.5 2.5M2 13h1m18 0h1"/>',
 wind:'<path d="M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3"/>',
 mountain:'<path d="m1 19 8-15 8 15H1Zm12-8 3-5 7 13h-6M6 10l3 2 3-2"/>',
 c:'<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path stroke-width="2.3" d="M15 9a4.3 4.3 0 1 0 0 6"/>',
 core:'<path d="m12 2 10 5.7v8.6L12 22 2 16.3V7.7Zm0 20V12L2 7.7M12 12l10-4.3M7 5l10 5v5l-5 2.6M7 10v5l5 2.6"/>',
 hardware:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v5l4 4v9m6-18v6l-2 2v4M3 17h4v-5l-4-4M21 14l-2 2v5"/><circle cx="15" cy="16" r="1.5"/><circle cx="11" cy="8" r="1.5"/>',
 algorithm:'<rect x="9" y="2" width="6" height="5" rx="1"/><path d="M12 7v10m-8 0v-5h16v5"/><rect x="1.5" y="17" width="5" height="5" rx="1"/><rect x="9.5" y="17" width="5" height="5" rx="1"/><rect x="17.5" y="17" width="5" height="5" rx="1"/>',
 mcu:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3M9 9h6v6H9Z"/>',
 linux:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m6 9 3 3-3 3m6 0h5"/>',
 design:'<path d="m12 2 5 3v5l-5 3-5-3V5Zm-5 8-5 3v6l5 3 5-3 5 3 5-3v-6l-5-3m-5 3v6m-10-6 5 3 5-3 5 3 5-3M7 16v6m10-6v6M7 5l5 3 5-3m-5 3v5"/>',
 rtos:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 1.5M9 2h6m-3 0v3m6 2 2-2"/>',
 libraries:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5M8 4.5l9 5v4"/>',
 osal:'<path d="M2 6c7 5 13-6 20 0M2 12c7 5 13-6 20 0M2 18c7 5 13-6 20 0"/>',
 protocol:'<circle cx="5" cy="6" r="3"/><circle cx="19" cy="18" r="3"/><path d="M8 6h11l-3-3m3 3-3 3m0 9H5l3-3m-3 3 3 3"/>',
 debug:'<rect x="6" y="6" width="12" height="15" rx="6"/><path d="M6 12h12m-6 0v9M8 7 6 3m10 4 2-4M3 7l3 3m12 0 3-3M2 14h4m12 0h4M3 21l4-3m10 0 4 3"/>',
 tools:'<path d="M21 7a6 6 0 0 1-8 7L6 21a2 2 0 0 1-3-3l7-7a6 6 0 0 1 7-8l-4 4 4 4Z"/>',
 equipment:'<rect x="2" y="4" width="20" height="15" rx="2"/><path d="M5 12h3l2-5 3 9 2-5h4M7 19v2m10-2v2"/>',
 power:'<path d="M5 19C-1 5 16 8 21 2c0 12-4 20-16 17Zm-3 3 13-12"/>',
 engineering:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>'
};
function icon(key) {
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
}
all('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon)});


let toastTimer;
function say(s){
 clearTimeout(toastTimer); $('#toast').textContent=s;
 toastTimer=setTimeout(()=>{$('#toast').textContent=''},2200);
}
// 本地偏好和收藏仅使用当前浏览器。禁用存储时仍可查阅，提示本次会话的范围。
const keyPrefix='river-read-v1-';
function get(key,def){try{return JSON.parse(localStorage.getItem(keyPrefix+key))??def}catch{return def}}
function set(key,value){try{localStorage.setItem(keyPrefix+key,JSON.stringify(value))}catch{say('浏览器限制本地存储，本次有效')}}
const saved=new Set([].concat(get('bookmarks',[])).filter(id=>byId.has(id)));
let dark=get('dark',false);
function paintTheme(){
 document.documentElement.dataset.theme=dark?'dark':'light';
 const el=$('#theme'); el.innerHTML=icon(dark?'sun':'moon');
 el.title=dark?'切换浅色模式':'切换深色模式'; el.setAttribute('aria-label',el.title);
}
$('#theme').onclick=()=>{dark=!dark;set('dark',dark);paintTheme()};
paintTheme();
const mark=(id)=>'<button class="square save" data-save="'+id+'" aria-pressed="'+saved.has(id)+'" aria-label="'+(saved.has(id)?'取消收藏':'收藏')+' '+escapeHTML(byId.get(id).label)+'" title="'+(saved.has(id)?'取消收藏':'收藏')+'">'+icon('bookmark')+'</button>';
const tone=['jade','blue','ochre','plum','jade','blue','ochre','plum','jade','blue','ochre','jade','blue','ochre','plum','jade','jade'];
const badge=i=>'<span class="badge '+tone[i]+'">'+icon(topics[i].key)+'</span>';

const e=escapeHTML;
const main=$('main'),search=$('#search'), query=$('#query');
const goTopic=i=>'#topic/'+topics[i].key;
const crumb=(s,t)=>`<div class="crumb"><a href="./index.html#chapter-0">知识总览</a>${t?icon('next')+'<a href="./index.html#chapter-'+t.group+'">'+groups[t.group]+'</a>':''}${icon('next')}${e(s)}</div>`;
function subject(i,point){
 const t=topics[i], selected=/^[012]$/.test(point)?Number(point):-1;
 main.innerHTML=`<div class="wrap directory">
 ${crumb(t.label,t)}
 <div class="page-title">${badge(i)}<h1>${e(t.label)}</h1>${mark(t.key)}</div>
 <div class="thesis"><h2>${e(t.question)}</h2><p>${e(t.summary)}</p></div>
 <div class="study"><section class="concepts"><h2>核心知识点</h2>
 ${t.points.map(([title,q,answer],j)=>`
 <details id="point-${j}" ${selected===-1||selected===j?'open':''} class="${selected===j?'chosen':''}">
 <summary><span class="seq">0${j+1}</span>${e(title)}${icon('next')}</summary>
 <div><h3>${e(q)}</h3><p>${e(answer)}</p></div></details>`).join('')}
 </section><aside><section class="connections"><h2>关联专题</h2>
 ${t.links.map(([dest,why])=>`<a href="${goTopic(dest)}"><strong>${badge(dest)}${e(topics[dest].label)}${icon('arrow')}</strong><p>${e(why)}</p></a>`).join('')}
 </section>
 <a class="return-path" href="./index.html#knowledge">回到知识脉络</a>
 </aside></div></div>`;
 if(selected!==-1)requestAnimationFrame(()=>{
  const item=$('#point-'+selected);
  if(item&&item.getBoundingClientRect().bottom>window.innerHeight-25)item.scrollIntoView({block:'center'});
 });
}
// 只搜本地导读与知识点。让大小写、空格和连字符不影响检索，保留原目录别名。
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s_·—–-]+/g,'');
function renderSearch(){
 const q=norm(query.value);
 const found=topics.map((t,i)=>{
  const title=norm(t.label+'|'+t.alias).includes(q);
  let j=t.points.findIndex(p=>norm(p[0]).includes(q));
  if(j===-1)j=t.points.findIndex(p=>norm(p.join('|')).includes(q));
  const other=norm([t.summary,t.question,...t.links.map(l=>l[1])].join('|')).includes(q);
  if(!title&&j<0&&!other)return null;
  const point=title||j<0?-1:j;
  return {rank:title?0:j>=0?1:2,html:`<a class="topic-hit" href="${goTopic(i)}${point>=0?'/'+point:''}">${badge(i)}<span>${e(t.label)}${point>=0?'<small>'+e(t.points[j][0])+'</small>':''}</span>${icon('next')}</a>`};
 }).filter(Boolean).sort((a,b)=>a.rank-b.rank);
 $('#hits').innerHTML=found.length?'<h3>'+(q?'匹配的专题与知识点':'全部专题')+'</h3><div class="hit-topics">'+found.map(o=>o.html).join('')+'</div>':'<div class="empty">未找到相关知识点。试试“指针”“中断”或“队列”。</div>';
 $('#hits').scrollTop=0;
}
function find(){query.value='';renderSearch();search.showModal();query.focus()}
$('#find').onclick=find;
query.oninput=renderSearch;
query.onkeydown=ev=>{
 if(ev.isComposing)return;
 if(ev.key==='Enter')$('#hits .topic-hit')?.click();
 if(ev.key==='ArrowDown'){ev.preventDefault();$('#hits .topic-hit')?.focus()}
};
document.addEventListener('keydown',ev=>{
 if((ev.key==='/'&&!ev.target.matches('input,textarea'))||((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k')){
  ev.preventDefault();if(!search.open)find();else query.focus();
 }
});
function render(){
 const [view,param,pt]=location.hash.slice(1).split('/');
 const i=topics.findIndex(t=>t.key===param),sub=view==='topic'&&i>=0;
 if(!sub){ location.replace('./index.html#knowledge');return; }
 subject(i,pt);
 document.title=(topics[i].points[Number(pt)]?.[0] || topics[i].label)+' · 天见其明 · 江河奔涌';
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('a,button,dialog');
 if(!el)return;
 if(el===search){
  const b=el.getBoundingClientRect();
  if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)search.close();
  return;
 }
 if(el.matches('[data-close]')){search.close();return}
 if(el.dataset.save){
  const key=el.dataset.save;
  if(saved.has(key))saved.delete(key);else saved.add(key);
  say(saved.has(key)?'已收藏到本机':'已取消收藏');set('bookmarks',[...saved]);
  el.setAttribute('aria-pressed',saved.has(key));el.title=saved.has(key)?'取消收藏':'收藏';
  el.setAttribute('aria-label',el.title+' '+byId.get(key).label);

  return;
 }
 if(el.matches('a[href^="#"]')){
  search.close();
  if(el.hash===location.hash&&el.hash!=='#main'){ev.preventDefault();render();scrollTo(0,0)}
 }
});
window.addEventListener('hashchange',ev=>{
 search.close();
 clearTimeout(toastTimer);$('#toast').textContent='';
 if(location.hash==='#main'){main.focus();return}
 scrollTo(0,0);
 render();
});
render();
