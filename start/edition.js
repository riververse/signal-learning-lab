/* 首页的图解和动效均由页面自身绘制。不读取聊天或笔记，场景只跟随封面的昼夜状态。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const svg=(w,h,body)=>'<svg viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'+body+'</svg>';
  const count=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const num=i=>Math.sin(i*84.92+36.88)*11151.33%1;
  const rnd=i=>Math.abs(num(i));
  const round=v=>Math.round(v*10)/10;
  const path=(d,extra='')=>'<path d="'+d+'" '+extra+'/>';
  // 三层山势、松树与水面用同一套坐标；波光窄于日轮，随观察者方向逐步展宽。
  function shore(k,fill){
    const ground=[161,178,195][k];
    const ridge=x=>ground-12-([35,27,16][k]+Math.max(x-255,0)*[.28,.44,.73][k])*
      (.79+.21*Math.sin(x/14+k*3)+.18*Math.sin(x/6+k)+.12*num(x+k*385))-
      Math.max(0,185-x)*[.24,.19,.35][k];
    let d='M0 '+ground;
    for(let x=0;x<=380;x+=2)d+='L'+x+' '+round(ridge(x));
    const layer=path(d+'V'+ground+' Q300 '+(ground+6)+' 245 '+ground+'T0 '+ground+'Z');
    // 近岸轮廓在末端收回，留出水面与远处的山谷。
    const trees=count(48,i=>{
      const x=round(i<26?300+rnd(8*i+9)*80:rnd(i*6)*154), y=round(ridge(Math.round(x/2)*2)+5);
      const size=round((.2+rnd(i)*.85)*(k===2?1:.45));
      return '<use href="#river-pine" transform="translate('+x+' '+y+') scale('+size+')"/>';
    });
    return '<g fill="'+fill+'">'+layer+trees+'</g>';
  }
  function river(){
    const stars=count(35,i=>'<circle cx="'+Math.floor(130+250*rnd(i))+'" cy="'+Math.floor(87*rnd(42+i))+'" r="'+(i%5?.65:1.1)+'" opacity="'+round(.3+rnd(i+1)*.7)+'"/>');
    const ripples=count(77,i=>{
      const t=rnd(i+88),x=round(73+307*rnd(9+i)),y=round(202+96*t);
      return path('M'+x+' '+y+'h'+round(3+rnd(i+7)*23*t),'opacity="'+round(.1+rnd(i)*.44)+'"');
    });
    const glow=count(53,i=>{
      const t=i/53,w=round(1.5+rnd(i+56)*(13+t*16));
      return path('M'+round(241+num(48+i)*(20+55*t)-w/2)+' '+round(201+96*t)+'h'+w,'stroke-width="'+(i%3===1?1.4:.7)+'" opacity="'+round(.85-.55*t)+'"');
    });
    return svg(380,300,
      '<defs>'+
      '<linearGradient id="sky-ink" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".66" stop-color="var(--haze)"/><stop offset=".67" stop-color="var(--water)"/><stop offset="1" stop-color="#0e3740"/></linearGradient>'+
      '<radialGradient id="sky-light"><stop stop-color="var(--sun)"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient>'+
      '<path id="river-pine" d="M0 0v-41l-3 12 2-1-5 10 4-1-6 11 6-2-9 10 10-2v4h2v-4l9 1-7-9 5 2-5-11 3 1-5-10 2 1L0-41Z"/>'+
      '<path id="river-tern" d="M-13 1Q-4-3 0 3Q5-4 13-1Q6-6 0 1Q-5-5-13 1"/>'+
      '</defs><rect width="380" height="300" fill="url(#sky-ink)"/>'+
      '<g fill="#fff7da" class="td-stars">'+stars+'</g><circle cx="241" cy="82" r="91" fill="url(#sky-light)" opacity=".44"/>'+
      '<circle cx="241" cy="82" r="32" fill="var(--sun)"/>'+
      '<g stroke="var(--sun)" stroke-width=".7" opacity=".5">'+
      path('M116 86h88m-36 4h70m-82-9h26M220 105h127m-83 4h56m-35-9h26')+'</g>'+
      '<g class="td-birds" fill="var(--bird)"><use href="#river-tern" transform="translate(174 65) rotate(-6) scale(.7)"/><use href="#river-tern" transform="translate(190 55) rotate(10) scale(.43)"/></g>'+
      shore(0,'var(--far)')+shore(1,'var(--middle)')+shore(2,'#124952')+
      '<g fill="none" stroke="#c4e2ce" stroke-linecap="round">'+ripples+'</g>'+
      '<g class="td-glints" stroke="var(--sun)" stroke-linecap="round">'+glow+'</g>'+
      '<g class="td-boat" transform="translate(202 238)"><g class="td-sail">'+
      path('M-22 -4Q-9-2 25-5L16 0H-13Z','fill="#092a38"')+path('M0-3V-50','stroke="#193646" stroke-width="1.25"')+
      path('M-1-48Q-6-26-20-10L-1-8Z','fill="#ffefd1"')+
      path('M2-43L18-9L2-8Z','fill="#df9a58"')+path('M-15-18l14 2m-10-10 10 2M-7-34l6 1','stroke="#b06936" stroke-width=".75" fill="none"')+
      path('M-24 1h42m-33 4h27m-21 3h23m-24 4h16','stroke="#f7d699" opacity=".8" fill="none"')+'</g></g>'+
      path('M278 300Q298 281 328 276L309 274L351 261L339 259L380 238V300Z','fill="#092b37"')+
      '<g fill="#092b37"><use href="#river-pine" transform="translate(351 266)scale(1.4)"/><use href="#river-pine" transform="translate(371 259)scale(2.3)"/><use href="#river-pine" transform="translate(335 274)scale(.72)"/></g>');
  }
  const riverBox=$('.td-river');
  riverBox.innerHTML=river();
  riverBox.querySelector('svg').setAttribute('preserveAspectRatio','xMaxYMid slice');
  // 水面与任务卡的单次交互互不抢占。离屏后暂停装饰动画。
  if('IntersectionObserver' in window){
    const view=new IntersectionObserver(rows=>rows.forEach(r=>r.target.classList.toggle('on-paper',r.isIntersecting)));
    view.observe(riverBox);
  }
  // 每周页面的两个小图版。磁场用对称磁力线，实验用总线脉冲；换期遇到其他主题使用通用图形。
  function plate(kind){
    const grid='<defs><pattern id="rule-'+kind+'" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".72" fill="currentColor" opacity=".28"/></pattern></defs><rect width="320" height="68" fill="url(#rule-'+kind+')"/>';
    const field=count(16,i=>{
      const b=round(12+i*3.6);
      return path('M89 54 C'+(89-b*2.12)+' '+(54-b)+' '+(90+b*.35)+' '+(38-b)+' 160 34 S'+(231+b*2.12)+' '+(54-b)+' 231 54','opacity="'+round(1-i*.041)+'"');
    });
    const bus=count(15,i=>{
      const start=i*21+3;return path('M'+start+' 25v-12h10v12h11');
    });
    const wave=count(9,j=>path(count(81,i=>(i?'L':'M')+4*i+' '+round(34+Math.sin(i*.15+j*.11)*(6+18*Math.sin(i*.039))))));
    const art=kind==='field'?field+'<rect fill="currentColor" x="73" y="49" rx="2" width="31" height="12"/><rect fill="currentColor" x="216" y="49" rx="2" width="31" height="12"/><circle cx="160" cy="34" r="3" fill="#be5928" stroke="none"/>':
      kind==='bus'?'<g opacity=".58">'+bus+'</g>'+path('M3 52h21V37h42v15h21V37h21v15h42V37h63v15h21V37h21v15h63','stroke-width="2.2"')+
      '<g class="plate-cursor"><rect x="145" width="31" height="68" fill="currentColor" opacity=".12" stroke="none"/><path d="M151 3v62" stroke-dasharray="2 2"/><circle cx="151" cy="37" r="3" fill="currentColor"/></g>':wave;
    return svg(320,68,grid+'<g fill="none" stroke="currentColor" stroke-width="1.12" stroke-linejoin="round">'+art+'</g>');
  }
  function decorate(anchor){
    const box=document.createElement('div');
    box.className='print-plate';
    anchor.prepend(box);
    function sync(){
      const k=anchor.hash==='#biss-lab'?'bus':anchor.pathname.endsWith('magnetic.html')?'field':anchor.id==='week-story'?'report':'practice';
      if(box.dataset.ink!==k){box.dataset.ink=k;box.innerHTML=plate(k)}
    }
    sync();new MutationObserver(sync).observe(anchor,{attributes:true,attributeFilter:['href']});
  }
  all('a.week-cover').forEach(decorate);
  // 站点更新在小屏上每次读一栏，保留“全部”入口。宽屏恢复原生四列。
  const columns=$('.latest .columns'),nav=document.createElement('div');
  nav.className='feed-tabs';nav.setAttribute('role','group');nav.setAttribute('aria-label','选择更新栏目');
  const filters=['全部','信号','传感器','AI 现场','硬件','MCU','厨房','摄影'];
  const compact=matchMedia('(max-width:740px)');
  function pick(i){
    columns.dataset.page=i===0?'all':i<=4?'lab':'field';
    [...nav.children].forEach(b=>b.setAttribute('aria-pressed',String(+b.value===i)));
    [...columns.children].forEach((n,j)=>n.classList.toggle('feed-inactive',!!i&&j+1!==i));
    const active=columns.children[i-1];
    if(active&&!quiet.matches&&active.animate)active.animate([{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:250,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  function feedControls(){
    nav.replaceChildren();
    const opts=compact.matches?filters:['信号 · 传感 · AI · 硬件','MCU · 厨房 · 摄影','全部'];
    opts.forEach((name,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;b.value=compact.matches?i:[1,5,0][i];
      b.onclick=()=>pick(+b.value);nav.append(b);
    });
    pick(1);
  }
  columns.before(nav);feedControls();compact.addEventListener('change',feedControls);
  // 切换时让同一条下划线沿着真实按钮边界移动，字体加载或旋屏后重新测量。
  function underline(group){
    const pressed=()=>group.querySelector('[aria-pressed=true]');
    function position(){
      const node=pressed();if(!node||!node.clientWidth)return;
      group.style.setProperty('--tab-x',node.offsetLeft+'px');
      group.style.setProperty('--tab-w',node.offsetWidth);
      group.classList.add('with-ink');
    }
    new MutationObserver(position).observe(group,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
    new ResizeObserver(position).observe(group);
    position();
  }
  if(window.ResizeObserver)underline(nav);
})();
