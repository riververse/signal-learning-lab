/* 首次进入只读一篇，保留练习和原有链接。旧锚点进入折叠区时先展开再定位。 */
(()=>{
  'use strict';
  if(navigator.userAgent.includes('RiverReader/')){
    document.querySelectorAll('.app-link').forEach(el=>el.remove());
  }
  const groups=[
    ['projects','工程实践','百川汇流 · 五站联合排查',['confluence','speed-trail']],
    ['periodical','本周观察','近期学习动态 · 行业与实验',['learning-now']],
    ['updates','最近更新','七站新文章 · 全站索引',['lp-text-two']]
  ];
  for(const [id,title,sub,items] of groups){
    const first=document.getElementById(items[0]);if(!first)continue;
    const folder=document.createElement('details'),heading=document.createElement('summary');
    folder.className='paper-drawer';folder.id=id;heading.className='wrap';
    const name=document.createElement('span'),hint=document.createElement('small');
    name.textContent=title;hint.textContent=sub;heading.append(name,hint);
    folder.append(heading);first.before(folder);
    for(const item of items)folder.append(document.getElementById(item));
  }
  function reveal(hash,align=false){
    const id=hash.slice(1);
    const el=document.getElementById(id)||document.getElementById(
      id.startsWith('confluence-')?'confluence':/^(week-|meeting-|industry-)/.test(id)?'learning-now':'');
    const drawer=el?.closest('.paper-drawer');if(!drawer||drawer===el)return;
    drawer.open=true;
    if(align)requestAnimationFrame(()=>{
      if(hash===location.hash&&drawer.open&&el.getBoundingClientRect().height)
        el.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(a&&!a.hasAttribute('data-find')&&!e.metaKey&&!e.ctrlKey)reveal(a.hash);
  },true);
  window.addEventListener('hashchange',()=>reveal(location.hash,true));
  reveal(location.hash,true);
})();