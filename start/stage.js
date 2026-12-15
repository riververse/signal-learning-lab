/* 七站共用一个连续的位置。直接拖动时位置跟随手指，松手后再启用带初速度的阻尼弹簧。
 * 原生链接一直保留，菜单、搜索与跨页动画继续引用同一张卡，不复制可聚焦的链接。 */
(()=>{
  'use strict';
  const host=document.getElementById('lp-boxes-1');
  if(!host||!window.RiverPlates||!window.ResizeObserver||!window.IntersectionObserver)return;
  const cards=Array.from(host.querySelectorAll('a.shelf[data-site]'));
  const ids=cards.map(a=>a.dataset.site),n=ids.length;
  if(n<3||!ids.every(id=>typeof RiverPlates[id]==='function'))return;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const key='river.stage.preference',mod=x=>(x%n+n)%n;
  const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
  const distance=(i,p)=>mod(i-p+n/2)-n/2;
  const names=cards.map(a=>a.querySelector('strong').textContent.trim());
  const abbrev={signal:'信号',sensor:'传感器',ai:'AI',hardware:'硬件',mcu:'软件',kitchen:'厨房',photo:'摄影'};
  const pen={
    signal:'M2 12Q5 0 9 12T16 12T23 12',
    sensor:'M22 12a10 10 0 1 1-10-10 M12 7a5 5 0 1 0 5 5 M12 12l9-9m-4 0h4v4',
    ai:'M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10C16 12 12 8 12 2ZM20 2v5m-2.5-2.5h5',
    hardware:'M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4M10 10h4v4h-4z',
    mcu:'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
    kitchen:'M2 12h20c-1 5-3 8-10 8s-9-3-10-8ZM8 22h8M7 9c2-2-2-3 0-5m5 5c2-3-2-4 0-7m5 7c2-2-2-3 0-5',
    photo:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z'
  };
  const make=(tag,cls)=>{const a=document.createElement(tag);a.className=cls;return a};
  const track=make('div','site-track'),dock=make('div','site-dock');
  const lens=make('i','site-lens'),live=make('span','site-live');
  live.setAttribute('role','status');live.setAttribute('aria-live','polite');
  dock.setAttribute('role','group');dock.setAttribute('aria-label','选择站点');
  dock.style.setProperty('--count',n);dock.append(lens);
  const art=cards.map(()=>{const canvas=make('canvas','deck-art');canvas.setAttribute('aria-hidden','true');return canvas.getContext('2d')});
  if(art.some(c=>!c))return;
  const buttons=cards.map((card,i)=>{
    const id=ids[i],button=make('button',id),face=make('span','plate-face');
    button.type='button';button.setAttribute('aria-label','选择'+names[i]);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+pen[id]+'"/></svg><span>'+abbrev[id]+'</span>';
    card.querySelector('img')?.remove();card.draggable=false;
    const icon=card.querySelector('svg.icon'),open=make('span','site-enter');
    open.innerHTML='<span>进入</span>';open.append(icon);icon.setAttribute('aria-hidden','true');
    face.append(...card.childNodes,art[i].canvas,open);card.append(face);
    track.append(card);dock.append(button);return button;
  });
  // 列表和画廊复用原始链接，让键盘访问、复制地址和浏览器返回都落在同一站点。
  const modes=make('div','site-modes'),heading=make('strong','');
  heading.textContent='探索七站';
  const gallery=make('button',''),index=make('button','');
  gallery.type=index.type='button';
  gallery.textContent='画廊';index.textContent='全部直达';
  modes.append(heading,gallery,index);
  host.append(modes,track,dock,live);host.classList.add('site-edition');
  let listMode=false;
  let current=0;
  try{current=Math.max(0,ids.indexOf(JSON.parse(sessionStorage.getItem(key))?.name))}catch{}
  let point=current,target=current,speed=0,marker=current,markSpeed=0,markTarget=current;
  let width=0,pitch=0,gap=0,raf=0,clock=0,last=0,lastPaint=0,still=0,visible=false;
  let drag=null,hover=-1,held=-1,mx=0,my=0,dirty=true,blockClick=0,scrollTimer=0;
  const energy=cards.map(()=>0),pressed=cards.map(()=>0),lift=cards.map(()=>0);
  const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({name:ids[current]}))}catch{}};
  function announce(index,store){
    current=index;host.dataset.active=ids[index];
    host.style.setProperty('--active-tone',getComputedStyle(cards[index]).getPropertyValue('--tone'));
    host.style.setProperty('--active-tint',getComputedStyle(cards[index]).getPropertyValue('--tint'));
    cards.forEach((a,i)=>{
      const on=i===index;
      a.classList.toggle('selected',on);a.tabIndex=listMode||on?0:-1;
      a.setAttribute('aria-label',names[i]+(listMode||on?'，进入网站':'，移到中间预览'));
      buttons[i].setAttribute('aria-pressed',String(on));
    });
    if(store){
      save();live.textContent='已选择'+names[index];
      // 鼠标从上一张卡拖起后，浏览器仍可能把 Enter 交给旧链接。
      // 仅在卡片区域内跟随选择移动焦点，不打断其他控件的键盘操作。
      if(track.contains(document.activeElement)&&document.activeElement!==cards[index]){
        cards[index].hidden=false;cards[index].focus({preventScroll:true});
      }
    }
  }
  function wake(seconds=4.6){
    if(listMode)return;
    still=seconds;
    if(quiet.matches){paint(true);return}
    if(visible&&!document.hidden&&!raf)raf=requestAnimationFrame(tick);
  }
  // 允许任意站点跳转，选用圆环上的较短方向。滑动过首尾时，指示块在独立的有限轨道上归位。
  function choose(index,velocity,viaDock=false){
    index=mod(index);
    target=point+distance(index,point);
    if(velocity!=null)speed=velocity;
    else if(speed*(target-point)<0)speed*=.12;
    markTarget=index;energy[index]=1.42;
    if(Math.abs(index-marker)>n-1.1&&!viaDock){marker=index;markSpeed=0}
    announce(index,true);
    if(quiet.matches||!visible){point=target;marker=index;speed=markSpeed=0;dirty=true}
    wake();
  }
  function layout(){
    width=track.clientWidth;
    if(!width)return;
    // 三张完整的桌面卡片，小屏只突出一张，左右留出相邻卡边作为滑动提示。
    // 返回或旋屏时第一张卡可能已在背面，不能用已隐藏元素的零宽度计算拖动距离。
    const w=cards.find(a=>!a.hidden)?.offsetWidth;
    if(!w)return;
    gap=width>=890?w*.975:w*.958;
    pitch=(dock.clientWidth-8)/n;
    for(const {canvas} of art){
      const pixels=Math.max(520,Math.min(1260,Math.round(w*Math.max(1.85,devicePixelRatio))));
      if(canvas.width!==pixels){canvas.width=pixels;canvas.height=Math.round(pixels*290/760)}
    }
    dirty=true;paint(true);wake();
  }
  function paint(redraw){
    if(!width)return;
    const low=quiet.matches;
    cards.forEach((card,i)=>{
      if(listMode){
        // 直达列表使用静态小图。切回画廊才恢复逐帧绘制和弹簧积分。
        card.hidden=false;card.removeAttribute('style');
        const ctx=art[i],canvas=ctx.canvas;
        ctx.setTransform(canvas.width/760,0,0,canvas.height/290,0,0);
        ctx.clearRect(0,0,760,290);ctx.save();
        RiverPlates[ids[i]](ctx,0,0,0,0,true);ctx.restore();
        return;
      }
      const off=distance(i,point),d=Math.abs(off),a=Math.min(1,d),side=Math.sign(off);
      // 用 Home / End 跨过多张卡时，目标先取得焦点，弹簧随后追上。
      // 途中再次设置 hidden 会让浏览器把焦点送回 body。
      const hidden=d>1.96&&i!==current&&document.activeElement!==card;
      if(card.hidden!==hidden)card.hidden=hidden;
      if(hidden)return;
      const depth=1-.117*a-.09*Math.max(0,d-1);
      const spring=low?0:energy[i];
      const rise=low?0:lift[i],press=low?0:pressed[i];
      const x=off*gap, y=10*a+9*d*d-8*rise-3*spring;
      const turn=side*a*(width>890?-15:-11);
      const rot=side*a*1.85+limit(speed,-4,4)*.35;
      const scale=depth*(1+.018*rise-.052*press+.012*spring);
      const near=i===hover&&!drag&&!low;
      card.style.transform='translate3d(calc(-50% + '+x+'px),calc(-50% + '+y+'px),0) perspective(1180px) rotateY('+(turn+(near?mx*3:0))+'deg) rotateX('+(near?-my*3:0)+'deg) rotateZ('+rot+'deg) scale('+scale+')';
      card.style.opacity=String(limit(1-(d-1.2)*1.36,0,1));
      card.style.pointerEvents=d>1.8?'none':'';
      card.style.zIndex=String(20-Math.round(d*10));
      card.style.setProperty('--glow-x',near?(mx+1)*50+'%':'56%');
      card.style.setProperty('--glow-y',near?(my+1)*50+'%':'40%');
      if(!redraw&&!dirty)return;
      const c=art[i],el=c.canvas;
      c.setTransform(el.width/760,0,0,el.height/290,0,0);c.clearRect(0,0,760,290);
      c.save();
      RiverPlates[ids[i]](c,low?0:clock+i*.37,spring+rise*.28,near?mx:0,near?my:0,low);
      c.restore();
    });
    const stretch=low?0:limit(Math.abs(markSpeed)*.011,0,.32);
    lens.style.transform='translate3d('+marker*pitch+'px,0,0) scale('+(1+stretch)+','+(1-.42*stretch)+')';
    dirty=false;
  }
  // 用较短的积分步长消除低帧率下的突跳。卡片和指示块分别有质量，连续改选不用等待前一段结束。
  function tick(ms){
    raf=0;if(listMode||document.hidden||!visible||quiet.matches)return;
    const dt=last?limit((ms-last)/1000,0,.05):.016;last=ms;clock+=dt;still-=dt;
    let busy=!!drag;
    if(!drag&&!scrollTimer){
      const steps=Math.ceil(dt*120)||1,h=dt/steps;
      for(let k=0;k<steps;k++){
        speed+=((target-point)*179-21.5*speed)*h;point+=speed*h;
        markSpeed+=((markTarget-marker)*300-26*markSpeed)*h;marker+=markSpeed*h;
      }
      if(Math.abs(point-target)+Math.abs(speed)<.003){point=target;speed=0}
      if(Math.abs(marker-markTarget)+Math.abs(markSpeed)<.003){marker=markTarget;markSpeed=0}
      busy=!!(speed||markSpeed||point!==target||marker!==markTarget);
    }
    cards.forEach((_,i)=>{
      energy[i]*=Math.exp(-dt*3.6);
      pressed[i]+=((i===held?1:0)-pressed[i])*(1-Math.exp(-dt*26));
      lift[i]+=((i===hover?1:0)-lift[i])*(1-Math.exp(-dt*11));
    });
    if(ms-lastPaint>30||busy||dirty){lastPaint=ms;paint(true)}
    if(still>0||busy)raf=requestAnimationFrame(tick);else last=0;
  }
  function moveIndex(p){
    point=p;const chosen=mod(Math.round(point));
    if(current!==chosen){energy[chosen]=.95;announce(chosen,false)}
    marker=markTarget=limit(chosen+point-Math.round(point),0,n-1);
    speed=markSpeed=0;dirty=true;wake();
  }
  function pointerStart(e){
    if(listMode||modes.contains(e.target))return;
    if(!e.isPrimary||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    clearTimeout(scrollTimer);scrollTimer=0;blockClick=0;
    const menu=dock.contains(e.target);
    const i=cards.indexOf(e.target.closest('.shelf'));
    held=i;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,menu,i,start:point,lastX:e.clientX,lastMs:e.timeStamp,velocity:0,locked:false,origin:target};
    wake();
  }
  function pointerMove(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.locked){
      if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
      if(Math.abs(dx)<Math.abs(dy)){drag=null;held=-1;wake(1);return}
      d.locked=true;held=hover=-1;host.setPointerCapture(e.pointerId);host.classList.add('is-pulling');
    }
    if(d.menu){
      const x=e.clientX-dock.getBoundingClientRect().left-4;
      const index=limit(x/pitch-.5,0,n-1);
      moveIndex(point+distance(index,point));
    }else{
      const dt=limit(e.timeStamp-d.lastMs,6,120);
      d.velocity=.54*d.velocity-.46*(e.clientX-d.lastX)*1000/dt/gap;
      d.lastMs=e.timeStamp;d.lastX=e.clientX;
      moveIndex(d.start-dx/gap);
    }
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==host))return;
    const d=drag;drag=null;held=-1;host.classList.remove('is-pulling');
    if(!d.locked){wake();return}
    blockClick=performance.now()+410;
    const v=e.timeStamp-d.lastMs>100?0:limit(d.velocity,-5,5);
    let dest=Math.round(point+(d.menu?0:v*.115));
    const delta=point-d.start;
    if(!d.menu&&Math.abs(delta)>.21&&dest===Math.round(d.start))dest+=Math.sign(delta);
    if(e.type!=='pointerup')dest=Math.round(d.origin);
    choose(dest,v,d.menu);
  }
  host.addEventListener('pointerdown',pointerStart);
  host.addEventListener('pointermove',pointerMove);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,finish);
  window.addEventListener('blur',()=>{if(drag)finish({type:'blur',pointerId:drag.id});hover=held=-1;wake(.7)});
  host.addEventListener('click',e=>{
    if(e.detail&&performance.now()<blockClick){e.preventDefault();e.stopPropagation();blockClick=0}
  },true);
  track.addEventListener('wheel',e=>{
    if(listMode||e.ctrlKey||e.metaKey||!e.deltaX||Math.abs(e.deltaX)<=Math.abs(e.deltaY)||drag)return;
    e.preventDefault();clearTimeout(scrollTimer);
    scrollTimer=setTimeout(()=>{scrollTimer=0;choose(Math.round(point),0)},115);
    moveIndex(point+limit(e.deltaX/gap,-.5,.5));
  },{passive:false});
  cards.forEach((a,i)=>{
    a.addEventListener('pointerenter',e=>{if(!drag&&e.pointerType==='mouse'){hover=i;wake()}});
    a.addEventListener('pointerleave',()=>{if(hover===i){hover=-1;wake(1.1)}});
    a.addEventListener('pointermove',e=>{
      if(drag||e.pointerType!=='mouse')return;
      const r=a.getBoundingClientRect();hover=i;
      mx=limit(2*(e.clientX-r.left)/r.width-1,-1,1);my=limit(2*(e.clientY-r.top)/r.height-1,-1,1);
      wake();
    });
    a.addEventListener('click',e=>{
      if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      if(listMode){current=i;save();return}
      const open=current===i||e.target.closest('.site-enter')||e.detail===0;
      if(!open){e.preventDefault();choose(i);return}
      announce(i,true);
      // 链接跳转交给浏览器。支持跨页视图过渡时，使用这一张卡的图作衔接。
      if(!quiet.matches)a.querySelector('.plate-face').animate?.([{scale:'.97'},{scale:'1.025'}],{duration:210,easing:'ease-out'});
    });
    buttons[i].addEventListener('click',()=>{choose(i,null,true);buttons[i].focus({preventScroll:true})});
  });
  host.addEventListener('keydown',e=>{
    if(listMode||modes.contains(e.target)||e.altKey||e.ctrlKey||e.metaKey)return;
    const i=buttons.indexOf(e.target);
    const from=i>=0?i:current;
    const dest={ArrowLeft:from-1,ArrowRight:from+1,ArrowUp:from-1,ArrowDown:from+1,Home:0,End:n-1}[e.key];
    if(dest===undefined)return;
    e.preventDefault();choose(dest);
    const next=(i>=0?buttons:cards)[current];
    next.hidden=false;next.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',()=>{last=0;wake()});
  addEventListener('pageshow',()=>{last=0;layout()});
  addEventListener('river-art-ready',()=>{dirty=true;wake()});
  quiet.addEventListener('change',()=>{speed=markSpeed=0;point=target;marker=markTarget;layout()});
  new ResizeObserver(layout).observe(track);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;if(visible)wake()}).observe(host);
  function view(list,remember){
    listMode=list;clearTimeout(scrollTimer);scrollTimer=0;blockClick=0;
    drag=null;hover=held=-1;speed=markSpeed=0;marker=markTarget=point=target=current;
    host.classList.remove('is-pulling');
    host.classList.toggle('site-all',list);
    gallery.setAttribute('aria-pressed',String(!list));index.setAttribute('aria-pressed',String(list));
    dock.hidden=list;
    cards.forEach(card=>{card.hidden=false;card.getAnimations().forEach(a=>a.cancel())});
    announce(current,false);layout();
    if(remember){
      try{localStorage.setItem('river.stage.layout',list?'list':'gallery')}catch{}
      if(!quiet.matches)cards.filter(a=>!a.hidden).forEach((card,i)=>{
        card.animate([{opacity:.3,translate:'0 8px'},{translate:'0 0'}],
          {duration:310,delay:i*32,easing:'cubic-bezier(.2,.76,.25,1)',fill:'backwards'});
      });
    }
  }
  gallery.onclick=()=>view(false,true);index.onclick=()=>view(true,true);
  try{listMode=localStorage.getItem('river.stage.layout')==='list'}catch{}
  view(listMode,false);
})();
