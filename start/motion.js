(() => {
'use strict';
/* 解析求解阻尼弹簧。调用者每帧传入上帧的 {x,v}、目标和秒数。
 * omega 为角频率，zeta 为阻尼比。切换目标无需重置速度。
 * 返回值 done 表示已吸附终点，调用者可停掉下一帧。 */
function stepUiSpring({x, v = 0}, target, dt, omega = 23, zeta = 0.78) {
  if (![x,v,target,dt,omega,zeta].every(Number.isFinite) ||
      dt < 0 || omega <= 0 || zeta <= 0 || zeta > 1) throw new RangeError("弹簧参数无效");
  const a = omega*zeta, b = omega*Math.sqrt(1-zeta*zeta);
  const c = Math.cos(b*dt), s = b < 1e-7 ? dt : Math.sin(b*dt)/b;
  const fade = Math.exp(-a*dt), y = x-target;
  const pos = target + fade*(y*c+(v+a*y)*s);
  const vel = fade*(v*c-(a*v+omega*omega*y)*s);
  if (Math.abs(pos-target)<0.0001 && Math.abs(vel)<0.001)
    return {x:target, v:0, done:true};
  return {x:pos, v:vel, done:false};
}

/* 在独占的 Canvas 上画一条进度。w、h 为 CSS 像素，p 为 0 到 1 的任务进度。
 * mode 支持 bands、liquid、grain。time 为秒，冻结即可减少动态。
 * 返回裁剪后的读数，不在此函数中启动计时器。
 * 轨道圆角和文字由外层提供，以便复用现有按钮、主题与读屏信息。 */
function drawTextureProgress(ctx,w,h,p,mode='bands',time=0,color='#146c65') {
  if (![w,h,p,time].every(Number.isFinite) || w<=0 || h<=0) throw new RangeError("进度和画布尺寸无效");
  p=Math.max(0,Math.min(1,p));
  ctx.clearRect(0,0,w,h);
  if (!p) return 0;
  ctx.save();
  ctx.fillStyle=color;
  const spread=Math.min(w*p,w*(1-p),w*0.05,18);
  // 材质噪声只和固定位置有关，避免暂停时继续闪动。
  function noise(i) { const k=Math.sin((i+2)*51.73)*8417; return k-Math.floor(k); }
  const step=mode==='bands'?4:1;
  // 窄条只有少数行时，随机边缘可能整体偏向一侧。按行高消除平均偏移，
  // 再统一压缩最大振幅。这样既不超出轨道，也保持填充的几何面积不变。
  const rows=[];
  let mean=0, min=1, max=-1;
  for(let y=0;y<h;y+=step){
    const d=mode==='liquid'?Math.sin(y*0.16+time*3)*0.55+Math.cos(y*0.29-time*2)*0.18
      :mode==='grain'?0:(noise(y)*2-1);
    const height=Math.min(step,h-y);
    rows.push({y,d,height});
    mean+=d*height/h;
    min=Math.min(min,d);
    max=Math.max(max,d);
  }
  const gain=spread/Math.max(1,max-mean,mean-min);
  for(const {y,d,height} of rows){
    ctx.globalAlpha=mode==='bands'?0.64+0.36*noise(y+4):1;
    ctx.fillRect(0,y,Math.min(w,Math.max(0,w*p+gain*(d-mean))),height);
  }
  if(mode==='grain'){
    ctx.fillStyle='#fff';
    ctx.globalAlpha=0.32;
    for(let i=0;i<Math.min(6500,w*h/8);i++){
      const x=w*noise(2*i);
      if(x+1<=w*p)ctx.fillRect(x,Math.max(0,h-1)*noise(2*i+1),1,Math.min(1,h));
    }
  }
  ctx.restore();
  return p;
}

const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const ease='cubic-bezier(.22,.8,.22,1)';
// 同一元素的新动作接管上一帧，避免连续按键留下尚未完成的旧转场。
function play(el,keys,duration,delay=0){
  if(!el.animate)return;
  el.getAnimations().forEach(a=>a.cancel());
  if(!reduced.matches)return el.animate(keys,{duration,delay,fill:'backwards',easing:ease});
}
function follow(initial,render){
  let s={x:initial,v:0},frame,last;
  return (goal,instant=false)=>{
    cancelAnimationFrame(frame);
    last=performance.now();
    function tick(t){
      s=instant||reduced.matches?{x:goal,v:0,done:true}:stepUiSpring(s,goal,Math.max(0,t-last)/1000,19,.76);
      last=t;
      render(s.x,s.v,t/1000);
      if(!s.done)frame=requestAnimationFrame(tick);
    }
    tick(last);
  };
}
function sizeCanvas(c){
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
  if(!w||!h)return;
  c.width=Math.round(w*d);c.height=Math.round(h*d);
  const ctx=c.getContext('2d');
  ctx?.scale(d,d);
  return ctx;
}

const cover=$('.cover'),sky=$('.sky-switch'),dusk=$('.dusk'),stars=$('.dusk canvas');
const tabs=all('.frames button'),links=all('.cover-links a'),verse=all('.verse');
const scenes=[
  ['向万物追问，','向山海借光','浏览站点','#lp-boxes-1','最近更新','#lp-text-two'],
  ['天见其明，','知途亦知返','沿线索回顾','#knowledge','我的收藏','#bookmarks'],
  ['十二周，','从读数到整机','查看计划','#learning-path','测速练习','#practice']
];
let plate=$('.plate'),active=0,night=false;
plate.append(dusk);
// 以封面本身为坐标系。静态星图只在换景或尺寸变化时重绘，夜间也不常驻动画循环。
function drawSky(){
  const ctx=sizeCanvas(stars);
  if(!ctx)return;
  const w=stars.clientWidth,h=stars.clientHeight,mobile=w<=620;
  let seed=71;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let n=0;n<w/4;n++){
    const x=rand()*w,y=rand()*h*(mobile ? .72 : .64);
    ctx.fillStyle='rgba(255,248,221,'+(.23+rand()*.76)+')';
    ctx.beginPath();ctx.arc(x,y,.25+rand()*1.24,0,2*Math.PI);ctx.fill();
    if(n%18===0){ctx.fillRect(x-3,y,7,.8);ctx.fillRect(x,y-3,.8,7)}
  }
  const x=w*.69,y=h*(mobile ? .57 : .25),r=Math.min(w,h)*.073;
  const glow=ctx.createRadialGradient(x,y,r,x,y,r*3.5);
  glow.addColorStop(0,'#fff4ce42');glow.addColorStop(1,'#fff4ce00');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ffefb9';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
const shiftSun=follow(0,(x,v)=>{
  $('.sky-track i').style.transform='translateX('+x*29+'px) scaleX('+(1+Math.min(.24,Math.abs(v)*.02))+')';
});
function setNight(value,instant=false){
  night=value;
  const rect=sky.getBoundingClientRect(),outer=cover.getBoundingClientRect();
  const point=(rect.left+rect.width/2-outer.left)+'px '+(rect.top+rect.height/2-outer.top)+'px';
  if(night)drawSky();
  cover.classList.toggle('night',night);
  sky.setAttribute('aria-checked',String(night));
  $('.sky-label').textContent=night?'看日出':'看星夜';
  shiftSun(+night,instant);
  if(!instant){
    const wipe=['0px',Math.ceil(Math.hypot(outer.width,outer.height))+'px'].map(r=>({opacity:1,clipPath:'circle('+r+' at '+point+')'}));
    play(dusk,night?wipe:wipe.reverse(),960);
    play(stars,[{transform:'translateY('+(night?45:0)+'px)'},{transform:'translateY('+(night?0:45)+'px)'}],1200);
    try{localStorage.setItem('river.night.v1',String(night))}catch{}
  }
}
sky.onclick=()=>setNight(!night);
sky.hidden=$('.frames').hidden=false;
try{setNight(localStorage.getItem('river.night.v1')==='true',true)}catch{}
if(window.ResizeObserver)new ResizeObserver(()=>{if(night)drawSky()}).observe(cover);

// 点击的画幅先从原位置浮起，再穿过画面中心。旧景后退，新景里的远山慢半拍停下。
// 不克隆正文或交互控件，切换过程中标题、目的地与读屏状态同步更新。
function travel(i){
  if(active===i)return;
  const old=plate,dir=i>active?1:-1,thumb=tabs[i].querySelector('img');
  active=i;
  cover.querySelectorAll('.plate').forEach(el=>{if(el!==old)el.remove()});
  const b=thumb.getBoundingClientRect(),a=cover.getBoundingClientRect();
  const x=b.left-a.left,y=b.top-a.top;
  plate=document.createElement('div');
  plate.className='plate';plate.dataset.scene=i;plate.setAttribute('aria-hidden','true');
  const art=thumb.cloneNode();art.className='landscape';
  const copy=dusk.cloneNode(true);
  old.append(copy);
  dusk.querySelector('img').src=thumb.src;
  plate.append(art,dusk);
  old.after(plate);
  if(night){
    const canvas=copy.querySelector('canvas');
    canvas.getContext('2d')?.drawImage(stars,0,0);
    drawSky();
  }
  const [first,last,label,href,secondary,target]=scenes[i];
  verse[0].textContent=first;verse[1].firstChild.nodeValue=last;
  links[0].firstChild.nodeValue=label;links[0].setAttribute('href',href);
  links[1].firstChild.nodeValue=secondary;links[1].setAttribute('href',target);
  tabs.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
  const opening=play(plate,[
    {clipPath:'inset('+y+'px '+(a.width-x-b.width)+'px '+(a.height-y-b.height)+'px '+x+'px round 8px)'},
    {clipPath:'inset(13% 10% 12% 20% round 24px)',offset:.46},
    {clipPath:'inset(0px 0px 0px 0px round 0px)'}
  ],920);
  play(old,[{transform:'scale(1)'},{transform:'scale(1.16) translateX('+(-4*dir)+'%)',filter:'blur(5px)'}],970);
  const drift=[{transform:'scale(1.42) translateX('+(dir*6)+'%)'},{transform:'none'}];
  play(art,drift,1390);if(night)play(dusk.querySelector('img'),drift,1390);
  if(opening)opening.finished.then(()=>old.remove(),()=>old.remove());else old.remove();
  [...verse,$('.cover-links')].forEach((el,j)=>play(el,[
    {opacity:0,clipPath:'inset(0 0 100% 0)',transform:'translateY(28px)'},
    {opacity:1,clipPath:'inset(-8px)',transform:'none'}
  ],650,175+j*91));
}
tabs.forEach((tab,i)=>{
  tab.onclick=()=>travel(i);
  tab.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const next=(i+(e.key==='ArrowLeft'?2:1))%3;
    tabs[next].focus({preventScroll:true});travel(next);
  };
});
let start;
cover.addEventListener('touchstart',e=>{
  start=e.touches.length===1&&!e.target.closest('button,a')?e.touches[0]:null;
},{passive:true});
cover.addEventListener('touchend',e=>{
  if(!start)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(dy))travel((active+(dx>0?2:1))%3);
  start=null;
},{passive:true});
cover.addEventListener('touchcancel',()=>{start=null});


// 用真实路线的弧长定位光点，布局缩放后仍然依次经过四个知识节点。
const select=$('#route-choice'),trail=$('.trail'),track=trail.querySelector('path');
$('#next-route').onclick=()=>{
  select.selectedIndex=(select.selectedIndex+1)%select.options.length;
  select.dispatchEvent(new Event('change',{bubbles:true}));
};
const arc=track.cloneNode(false),dot=document.createElementNS(trail.namespaceURI,'circle');
arc.classList.add('passage');arc.setAttribute('pathLength','1');
dot.classList.add('beacon');dot.setAttribute('r','7');trail.append(arc,dot);
let ticker;
function trace(){
  cancelAnimationFrame(ticker);
  dot.style.display='none';arc.style.strokeDashoffset=1;
  if(reduced.matches||!trail.getClientRects().length)return;
  const length=track.getTotalLength(),begin=performance.now();
  all('.pin b').forEach((el,i)=>play(el,[{transform:'scale(.55)'},{transform:'scale(1.24)',offset:.6},{transform:'scale(1)'}],400,i*207));
  all('#stops .stop').forEach((el,i)=>play(el,[{opacity:.28,transform:'translateY(18px)'},{opacity:1,transform:'none'}],460,45*i));
  dot.style.display='';
  function update(t){
    const f=Math.max(0,Math.min(1,(t-begin)/1670)),pt=track.getPointAtLength(f*length);
    dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y);
    arc.style.strokeDashoffset=1-f;
    dot.style.opacity=arc.style.opacity=Math.min(1,(1-f)*6);
    if(f<1&&!reduced.matches)ticker=requestAnimationFrame(update);
    else{dot.style.display='none';arc.style.strokeDashoffset=1}
  }
  update(begin);
}
dot.style.display='none';
new MutationObserver(trace).observe($('#chart'),{childList:true});
if(window.IntersectionObserver){
  const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){trace();observer.disconnect()}
  },{threshold:.3});
  observer.observe($('.sea'));
}
new MutationObserver(()=>{
  all('#chapters .stop').forEach((el,i)=>play(el,[{transform:'translateX(20px)',opacity:.2},{transform:'none',opacity:1}],370,Math.min(i,4)*45));
}).observe($('#chapters'),{childList:true});

// 学习计划脚本拥有阶段、完成周数和持久化逻辑。只订阅其输出，以便历史返回也能对齐。
const stages=$('.path-stages'),rail=document.createElement('span');
rail.className='stage-rail';rail.setAttribute('aria-hidden','true');stages.append(rail);
const moveRail=follow(0,x=>rail.style.transform='translateX('+x+'px)');
let previous;
function markStage(instant){
  const button=stages.querySelector('[aria-pressed=true]');
  if(!button||(!instant&&button===previous))return;
  rail.style.width=button.offsetWidth+'px';moveRail(button.offsetLeft,instant);
  if(!instant){
    const way=previous&&button.offsetLeft<previous.offsetLeft?-1:1;
    play($('.path-next'),[{opacity:.3,transform:'translateX('+way*24+'px)'},{opacity:1,transform:'none'}],450);
    play($('.path-art'),[{transform:'scale(1.1) translateX('+way*3+'%)'},{transform:'none'}],900);
    const weeks=$('.weeks:not([hidden])');
    if(weeks)[...weeks.children].forEach((el,i)=>play(el,[{opacity:.3,transform:'translateY(14px)'},{opacity:1,transform:'none'}],400,46*i));
  }
  previous=button;
}
markStage(true);
new MutationObserver(()=>markStage(false)).observe(stages,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
const meter=$('.tracker progress'),bar=document.createElement('canvas');
bar.setAttribute('aria-hidden','true');meter.after(bar);
let ctx;
const fill=follow(meter.position,(p,v,time)=>{
  if(ctx&&bar.clientWidth)drawTextureProgress(ctx,bar.clientWidth,14,p,'liquid',time);
});
function sizePlan(){
  markStage(true);
  ctx=sizeCanvas(bar);
  if(ctx){meter.parentNode.classList.add('textured');fill(meter.position,true)}
}
sizePlan();
new MutationObserver(()=>fill(meter.position)).observe(meter,{attributes:true,attributeFilter:['value']});
if(window.ResizeObserver){
  const resize=new ResizeObserver(sizePlan);resize.observe(stages);resize.observe(bar);
}else addEventListener('resize',sizePlan);
$('.study').addEventListener('change',e=>{
  if(!e.target.matches('.task input'))return;
  play(e.target,[{transform:'scale(.8)'},{transform:'scale(1.22)',offset:.52},{transform:'none'}],360);
  play($('#path-progress'),[{transform:'translateY(-6px)',opacity:.45},{transform:'none',opacity:1}],400);
});

dusk.append(document.createElement('i'),document.createElement('i'));
// 从被点击的航点推入知识页。只处理普通同页点击，复制链接、新开标签与减少动态仍按原生链接执行。
let journey;
$('#chart').addEventListener('click',e=>{
  const pin=e.target.closest('a.pin');
  if(!pin||!pin.animate||reduced.matches||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  if(journey)return;
  const r=pin.querySelector('b').getBoundingClientRect();
  const center=(r.x+r.width/2)+'px '+(r.y+r.height/2)+'px';
  const overlay=document.createElement('div'),art=$('.sea img').cloneNode(),name=document.createElement('strong');
  overlay.className='pin-zoom';overlay.setAttribute('aria-hidden','true');
  overlay.style.setProperty('--port',pin.style.getPropertyValue('--x'));
  name.textContent=pin.getAttribute('aria-label').split('，').slice(1).join('，');
  art.loading='eager';
  overlay.append(art,name);document.body.append(overlay);
  journey=overlay;
  play(art,[{transform:'scale(1.05)'},{transform:'scale(1.67)',opacity:.37}],560);
  play(name,[{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'none'}],270,130);
  const anim=play(overlay,[{clipPath:'circle(10px at '+center+')'},{clipPath:'circle(146vmax at '+center+')'}],490);
  const open=()=>{if(journey===overlay)location.assign(pin.href)};
  if(anim)anim.finished.then(open,open);else open();
});
function clearJourney(){journey?.remove();journey=null}
addEventListener('pagehide',clearJourney);
addEventListener('pageshow',clearJourney);
})();
