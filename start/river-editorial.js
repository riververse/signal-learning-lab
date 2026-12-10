(() => {
 'use strict';
 const root = document.documentElement;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const fine = matchMedia('(hover: hover) and (pointer: fine)');
 const hero = document.querySelector('.river-sky');
 const recent = document.getElementById('lp-text-two');
 const archive = document.getElementById('article-index');
 const destinations = [...document.querySelectorAll('#access a[href="#lp-text-two"],#mobile-menu a[href="#lp-text-two"]')];
 let frame = null;
 const queue = () => {
   if (frame !== null) return;
   frame = requestAnimationFrame(() => {
     frame = null;
     const y = Math.max(0, scrollY), total = root.scrollHeight - innerHeight;
     root.style.setProperty('--river-progress', total > 0 ? Math.min(1, y / total) : 0);
     hero.style.setProperty('--river-sky-y', reduced.matches ? '0px' : Math.min(50, y * .083) + 'px');
     const active = recent.getBoundingClientRect().top <= innerHeight * .48;
     for (const link of destinations) {
       if (active) link.setAttribute('aria-current','location');
       else link.removeAttribute('aria-current');
     }
   });
 };
 addEventListener('scroll', queue, {passive:true});
 addEventListener('resize', queue, {passive:true});
 reduced.addEventListener('change', queue);
 archive.addEventListener('toggle', queue);
 queue();
 document.querySelectorAll('.river-field-link').forEach(link => {
   const reset = () => ['--gallery-x','--gallery-y'].forEach(name => link.style.removeProperty(name));
   link.addEventListener('pointermove', e => {
     if (!fine.matches || reduced.matches) return;
     const r = link.getBoundingClientRect();
     if (!r.width || !r.height) return;
     link.style.setProperty('--gallery-x', ((e.clientX-r.left)/r.width-.5)*15+'px');
     link.style.setProperty('--gallery-y', ((e.clientY-r.top)/r.height-.5)*12+'px');
   }, {passive:true});
   link.addEventListener('pointerleave', reset);
   fine.addEventListener('change', reset);
   reduced.addEventListener('change', reset);
 });

 const openArchive = () => { if (location.hash === '#article-index') archive.open = true; };
 addEventListener('hashchange', openArchive);
 document.querySelectorAll('a[href="#article-index"]').forEach(a => a.addEventListener('click', () => { archive.open = true; }));
 openArchive();
 const tabs = [...archive.querySelectorAll('[data-filter]')];
 const input = document.getElementById('river-filter');
 const status = document.getElementById('river-filter-status');
 const groups = [...archive.querySelectorAll('[data-group]')];
 let filter = 'all';
 const normalize = s => s.normalize('NFKC').toLowerCase();
 function refresh() {
   const terms = normalize(input.value).trim().split(/\s+/u).filter(Boolean);
   let count = 0;
   for (const group of groups) {
     let visible = 0;
     for (const row of group.querySelectorAll('li')) {
       row.hidden = (filter !== 'all' && group.dataset.group !== filter) ||
          !terms.every(term => normalize(row.textContent + ' ' + (row.dataset.keywords || '')).includes(term));
       visible += Number(!row.hidden);
     }
     group.hidden = !visible;
     count += visible;
   }
   tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.filter === filter)));
   status.hidden = !terms.length && filter === 'all';
   status.textContent = count ? '找到 '+count+' 个入口' : '没有找到。试试其他关键词，或切回「全部」。';
 }
 input.closest('.river-index-controls').hidden = false;
 tabs.forEach(button => button.addEventListener('click', () => {filter = button.dataset.filter; refresh();}));
 input.addEventListener('input', refresh);
 input.addEventListener('keydown', e => {if (e.key === 'Escape') {input.value = ''; filter = 'all'; refresh();}});
 addEventListener('pageshow', refresh);

 // Read only the three existing public catalogs. Keep useful server-rendered links
 // if fetch is disabled, paths move, a format changes, or a cached catalog is older.
 const docs = async (path, asText=false) => {
   const r = await fetch(path, {cache:'no-cache',signal:AbortSignal.timeout(6500)});
   if (!r.ok) throw Error('Catalog unavailable');
   return asText ? r.text() : r.json();
 };
 const safeID = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{1,95}$/.test(v);
 const item = (id,title,date,base) => ({id,title,date,href:base+id});
 const catalog = {
   async signal(){
     const results = await Promise.allSettled([
       docs('/signal-learning-lab/exploration-catalog.json'),
       docs('/signal-learning-lab/engineering-cases.json')
     ]);
     const p=results[0].value?.projects, c=results[1].value?.cases;
     if(!Array.isArray(p) || !Array.isArray(c)) throw Error('Partial algorithm catalog');
     return [
       ...p.filter(x=>safeID(x.category)).map(x=>item(x.id,x.title,x.last_verified,'/signal-learning-lab/exploration.html?category='+x.category+'#')),
       ...c.map(x=>item(x.id,x.title,x.last_verified,'/signal-learning-lab/engineering-cases.html#'))
     ];
   },
   async sensor(){
     const raw=await docs('/sensor-engineering-lab/engineering-cases.js',true);
     // The current append format wraps JSON objects. Parse data only, never execute the script.
     const rows=[];
     for (const m of raw.matchAll(/^window\.SensorCases\.push\((\{[\s\S]*?^\})\);/gm)){
       try {
         const x=JSON.parse(m[1]);
         rows.push(item(x.id,x.title,x.verified,'/sensor-engineering-lab/#case/'));
       } catch { /* historical object literals need not be JSON */ }
     }
     return rows;
   },
   async ai(){
     const {posts}=await docs('/ai-fieldnotes/content.json');
     return posts.map(x=>item(x.id,x.title,x.verifiedAt || x.verified_date,'/ai-fieldnotes/#post/'));
   }
 };
 for (const list of document.querySelectorAll('[data-feed]')) {
   catalog[list.dataset.feed]().then(rows=>{
     const seen = new Set();
     const picked = rows.filter(x=>safeID(x.id) && typeof x.title==='string' && !!x.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
       .sort((a,b)=>b.date.localeCompare(a.date)).filter(x=>{
         if (seen.has(x.id)) return false;
         seen.add(x.id);
         return true;
       }).slice(0,3);
     if (picked.length!==3 || picked[0].date < list.firstElementChild.dataset.updateDate || list.contains(document.activeElement)) return;
     if (picked.every((x,i)=>x.id===list.children[i]?.dataset.updateId && x.date===list.children[i]?.dataset.updateDate &&
         x.title===list.children[i]?.querySelector('span')?.textContent)) return;
     list.replaceChildren(...picked.map(x=>{
       const li=document.createElement('li'), a=document.createElement('a'), text=document.createElement('span'), time=document.createElement('time');
       li.dataset.updateDate=x.date; li.dataset.updateId=x.id;
       a.href=x.href; text.textContent=x.title; time.dateTime=x.date; time.textContent=x.date.slice(5).replace('-','/');
       a.append(text,time);li.append(a);return li;
     }));
   }).catch(()=>{ /* static snapshot stays in place */ });
 }
})();
