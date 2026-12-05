(() => {
 const root = document.documentElement;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const pointer = matchMedia('(hover: hover) and (pointer: fine)');
 const hero = document.querySelector('.river-sky');
 const tabs = [...document.querySelectorAll('.river-filters [data-filter]')];
 const input = document.getElementById('river-filter');
 const status = document.getElementById('river-filter-status');
 const groups = [...document.querySelectorAll('[data-group]')];
 const featured = document.getElementById('reading');
 const cards = [...document.querySelectorAll('.river-field')];
 let filter = 'all', frame = null;
 const destinations = [...document.querySelectorAll('#access a[href="#lp-text-two"],#mobile-menu a[href="#lp-text-two"]')];
 const directory = document.getElementById('lp-text-two');
 const updateScroll = () => {
   frame = null;
   const y = Math.max(0,scrollY), total = root.scrollHeight - innerHeight;
   root.style.setProperty('--river-progress', total > 0 ? Math.min(1,y / total) : 0);
   if (hero) hero.style.setProperty('--river-sky-y', reduced.matches ? '0px' : Math.min(50, y * .083) + 'px');
   const active = directory.getBoundingClientRect().top <= innerHeight * .48;
   for (const link of destinations) {
     if (active) link.setAttribute('aria-current','location');
     else link.removeAttribute('aria-current');
   }
 };
 const queue = () => {if(frame===null)frame=requestAnimationFrame(updateScroll);};
 addEventListener('scroll',queue,{passive:true});
 addEventListener('resize',queue,{passive:true});
 reduced.addEventListener('change',queue);
 queue();
 function redraw(card) {
   if (reduced.matches || card.hasAttribute('data-tracing')) return;
   card.setAttribute('data-tracing','');
 }
 cards.forEach((card,i)=>{
   card.addEventListener('animationend', e => {if(e.animationName==='river-ink')card.removeAttribute('data-tracing');});
   card.style.setProperty('--river-delay', 70*i + 'ms');
   card.addEventListener('pointerenter',()=>{
      if (pointer.matches) redraw(card);
   });
   card.addEventListener('focusin',()=>redraw(card));
   const art = card.querySelector('.river-field-art');
   art.addEventListener('pointermove',e=>{
     if (!pointer.matches || reduced.matches) return;
     const r=art.getBoundingClientRect();
     if (!r.width || !r.height) return;
     art.style.setProperty('--river-x', ((e.clientX-r.left)/r.width-.5)*11+'px');
     art.style.setProperty('--river-y', ((e.clientY-r.top)/r.height-.5)*8+'px');
   });
   art.addEventListener('pointerleave',()=>{art.style.removeProperty('--river-x');art.style.removeProperty('--river-y');});
 });
 if ('IntersectionObserver' in window) {
   const enter=new IntersectionObserver(entries=>{
     for(const e of entries)if(e.isIntersecting) {
       enter.unobserve(e.target);
       if(!reduced.matches){e.target.setAttribute('data-arrived','');if(e.target.classList.contains('river-field'))redraw(e.target);}
     }
   },{threshold:.16});
   document.querySelectorAll('[data-arrive]').forEach(e=>enter.observe(e));
 }
 const normalize=s=>s.normalize('NFKC').toLowerCase();
 function refresh(){
   const terms=normalize(input.value).trim().split(/\s+/u).filter(Boolean);
   const apply=(area,allowed)=>{
     let count=0;
     for(const row of area.querySelectorAll('li')){
       row.hidden=!allowed||!terms.every(term=>normalize(row.textContent).includes(term));
       count+=Number(!row.hidden);
     }
     area.hidden=count===0; return count;
   };
   const count=groups.reduce((total,group)=>total+apply(group,filter==='all'||group.dataset.group===filter),0)+apply(featured,filter==='all');
   tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.filter===filter)));
   status.hidden=!terms.length&&filter==='all';
   status.textContent=count?'找到 '+count+' 篇文章':'没有找到文章。试试其他关键词，或切回「全部」。';
 }
 input.closest('.river-index-controls').hidden=false;
 tabs.forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.filter;refresh();}));
 input.addEventListener('input',refresh);
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){input.value='';filter='all';refresh();}});
 addEventListener('pageshow',refresh);
})();
