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

const select=$('#route-choice');
$('#next-route').onclick=()=>{
  select.selectedIndex=(select.selectedIndex+1)%select.options.length;
  select.dispatchEvent(new Event('change',{bubbles:true}));
};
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
    stages.dispatchEvent(new CustomEvent('river-stage',{detail:way}));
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


// 从被点击的航点推入知识页。只处理普通同页点击，复制链接、新开标签与减少动态仍按原生链接执行。
let journey;
$('#chart').addEventListener('click',e=>{
  const pin=e.target.closest('a.pin');
  if(!pin||!pin.animate||reduced.matches||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  if(journey)return;
  const r=pin.querySelector('b').getBoundingClientRect();
  const center=(r.x+r.width/2)+'px '+(r.y+r.height/2)+'px';
  const overlay=document.createElement('div'),art=$('.sea canvas')?.cloneNode()||$('.sea img').cloneNode(),name=document.createElement('strong');
  overlay.className='pin-zoom';overlay.setAttribute('aria-hidden','true');
  overlay.style.setProperty('--port',pin.style.getPropertyValue('--x'));
  name.textContent=pin.getAttribute('aria-label').split('，').slice(1).join('，');
  if(art.tagName==='CANVAS')art.getContext('2d').drawImage($('.sea canvas'),0,0);
  overlay.append(art,name);document.body.append(overlay);
  journey=overlay;
  play(art,[{opacity:.85},{opacity:.32}],320);
  play(name,[{opacity:0},{opacity:1}],180,60);
  const anim=play(overlay,[{clipPath:'circle(10px at '+center+')'},{clipPath:'circle(146vmax at '+center+')'}],320);
  const open=()=>{if(journey===overlay)location.assign(pin.href)};
  if(anim)anim.finished.then(open,open);else open();
});
function clearJourney(){journey?.remove();journey=null}
addEventListener('pagehide',clearJourney);
addEventListener('pageshow',clearJourney);
})();

// 四个站点的图版共用一只时钟。原 SVG 负责排版、无脚本与打印；
// 画布只覆盖插画，不参与命中测试，键盘和长按链接仍由浏览器处理。
(() => {
  'use strict';
  // 新版入口自带画布，不再让隐藏的四幅旧版画占用第二个帧循环。
  if(document.querySelector('script[src^="stage.js"]')||!window.IntersectionObserver||!window.ResizeObserver||!window.Path2D)return;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI, {sin,cos}=Math;
  function dot(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  // 沿用原谱线的两段三次贝塞尔曲线。先让左侧的一束展开，随后在右侧
  // 重新合流。两段控制点始终关于交点对称，穿过交点时不会产生尖角。
  function spectrum(c,t,focus){
    const a=t*1.32, phase=.5+.5*cos(a), spread=.25+.87*phase;
    c.translate(0,-7);
    c.strokeStyle='#284f9c';c.lineWidth=1.04+focus*.17;
    for(let i=0;i<35;i++){
      const n=i/34-.5, k=17+n*34*spread, b=a-n*2;
      const px=211+18*sin(a*.65), py=75-k*1.05+12*sin(b);
      const bx=118+11*cos(b), by=202-k*3.8+24*sin(b+.8);
      c.globalAlpha=.47+i*.012;
      c.beginPath();c.moveTo(-10,98-k*1.6+15*sin(b-.9));
      c.bezierCurveTo(86,-45+k*4+31*sin(b-.3),bx,by,px,py);
      c.bezierCurveTo(2*px-bx,2*py-by,323,115+i*3*(1.06-.76*phase)+28*cos(b),439,55-k*1.2+18*cos(b));
      c.stroke();
    }
  }

  // 工程入口使用与专题同一倾角的三道码盘。刻纹表示结构，数量经过缩绘。
  // 读头固定、指示标记与码道绕同一轴运动，铜色的短弧指向被照亮的位置。
  function dial(c,t,focus){
    const ink='#14554d',copper='#b05a28',paper='#fbf8ec';
    const spin=.45*t+.33*sin(t*.76);
    c.save(); c.translate(201,85);
    function path(points,color=ink,width=1){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      c.stroke();
    }
    c.setLineDash([4,5]);path([[-226,4],[218,4]],'#35605866');
    path([[0,-85],[0,66]],'#35605888');c.setLineDash([]);
    c.save();c.scale(1,.403);
    function circle(r,y,fill,stroke=ink){
      c.beginPath();c.arc(0,y,r,0,tau);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=1.8;c.stroke();
    }
    circle(133,16,'#99baaa');circle(133,9,'#cadbcb');circle(133,0,paper);
    c.rotate(spin);
    for(const [r,n,tone] of [[121,120,ink],[109,115,copper],[97,98,ink]]){
      c.lineWidth=8;c.strokeStyle=tone;c.setLineDash([Math.PI*r/n,Math.PI*r/n]);c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    c.setLineDash([]);circle(89,0,'#d5e4d3');circle(84,0,paper);
    c.fillStyle='#42756b';
    for(let i=0;i<8;i++){
      c.rotate(tau/8);c.beginPath();c.arc(0,0,74,-.21,.21);c.arc(0,0,51,.21,-.21,true);c.closePath();c.fill();
    }
    path([[0,-133],[0,-84]],'#cf551e',6);
    circle(45,0,'#daac71');circle(39,0,'#fcf7df');c.restore();
    const steel=c.createLinearGradient(-32,0,32,0);
    for(const [x,col] of [[0,'#658c7c'],[.32,'#f9f5d8'],[.64,'#bdd1bd'],[1,'#477267']])steel.addColorStop(x,col);
    c.beginPath();c.moveTo(-32,-35);c.lineTo(-32,0);c.ellipse(0,0,32,13,0,Math.PI,0,true);
    c.lineTo(32,-35);c.fillStyle=steel;c.fill();c.strokeStyle=ink;c.stroke();
    for(const [rad,col] of [[32,'#eef4de'],[25,'#345c57']]){
      c.beginPath();c.ellipse(0,-35,rad,rad*.41,0,0,tau);c.fillStyle=col;c.fill();c.stroke();
    }
    c.translate(85,-27);
    const lift=-31-focus*11;
    c.fillStyle='rgba(241,134,33,'+(.28+.18*sin(t*4))+')';c.beginPath();
    c.moveTo(-10,lift);c.lineTo(-15,0);c.lineTo(14,0);c.lineTo(9,lift);c.closePath();c.fill();
    c.save();c.translate(0,lift);c.fillStyle=ink;c.fillRect(-18,-13,36,15);
    c.fillStyle='#d9974f';c.fillRect(-12,-3,24,4);path([[18,-7],[38,-7],[55,-22],[125,-22]],ink,1.2);
    c.restore();dot(c,0,0,3.3,'#e57728');c.restore();
  }
  // 选读入口的曲面与 AI 现场刊头呼应。前景曲线和经线共用采样函数。
  function journal(c,t,focus){
    const blue='#383733', phase=t*.87;
    const top=u=>94-37*sin(u*8.9-.88+sin(phase)*.28)-11*sin(u*14+phase*.58)-u*42;
    const low=u=>154-18*sin(u*8+phase*.24);
    const pt=(u,v)=>[408*u+v*14*sin(u*6),top(u)*(1-v)+low(u)*v];
    dot(c,245,60+9*sin(t*.54),48+focus*4,'#dc542f');
    c.save();c.translate(243,52);c.rotate(-.26);
    c.strokeStyle='#7048359e';c.lineWidth=.85;c.beginPath();c.ellipse(0,0,136,31,0,0,tau);c.stroke();
    dot(c,136*cos(phase),31*sin(phase),3,blue);c.restore();
    for(let j=0;j<=29;j++){
      c.beginPath();for(let k=-3;k<=90;k++)c.lineTo(...pt(k/86,j/29));
      if(!j){c.save();c.lineTo(430,155);c.lineTo(-20,155);c.closePath();c.fillStyle='#f9efe2';c.fill();c.restore()}
      c.lineWidth=j?.74:1.45;c.strokeStyle=blue;c.stroke();
    }
    for(let j=-3;j<=77;j++){c.beginPath();c.moveTo(...pt(j/74,0));c.lineTo(...pt(j/74,1));c.lineWidth=.76;c.stroke()}
  }
  const square=new Path2D('M-10 92H42V32H124V92H206V32H288V92H370V32H426');
  const guides=new Path2D('M0 62H408M42 4V128M124 4V128M206 4V128M288 4V128M370 4V128');
  const rc=new Path2D(), grid=new Path2D();
  function volts(x){
    const high=Math.floor((x+40)/82)%2===1, elapsed=(x+40)%82;
    const drop=60*Math.exp(-elapsed/16)/(1+Math.exp(-82/16));
    return high?32+drop:92-drop;
  }
  for(let x=-14;x<=424;x++)rc.lineTo(x,volts(x));
  for(let x=6;x<408;x+=12)for(let y=6;y<130;y+=12)grid.rect(x,y,1.6,1.6);
  function circuit(c,t,focus){
    c.fillStyle='#72468e66';c.fill(grid);
    c.strokeStyle='#72468e';c.globalAlpha=.35;c.setLineDash([2,5]);c.stroke(guides);c.setLineDash([]);
    c.lineJoin='round';c.lineCap='round';
    for(let i=3;i>=0;i--){
      c.globalAlpha=i?.28:.87;c.lineWidth=i?1.2:2.7;
      c.save();c.translate(-4*i,4*i);c.stroke(square);c.restore();
      c.save();c.translate(4*i,-4*i);c.strokeStyle='#9c578f';c.stroke(rc);c.restore();
    }
    const x=(t*99+32)%566-20;
    for(let edge=42;edge<=370;edge+=82){
      const y=volts(edge), hit=Math.max(0,1-Math.abs(x-edge)/28);
      dot(c,edge,y,5.4,'#72468e');dot(c,edge,y,3,'#fff7eb');
      if(hit)dot(c,edge,y,6+9*(1-hit),'rgba(154,50,102,'+(.5*hit)+')');
    }
    if(x>528)return;
    c.save();c.beginPath();c.rect(x-120,0,120,130);c.clip();
    const trail=c.createLinearGradient(x-120,0,x,0);
    trail.addColorStop(0,'#cc476300');trail.addColorStop(1,'#bd285c');
    c.lineWidth=4+focus;c.globalAlpha=1;c.strokeStyle=trail;c.stroke(rc);c.restore();
    const y=volts(x),input=(x+40)%164>=82?32:92;
    c.strokeStyle='#74358199';c.lineWidth=1.8;c.beginPath();c.moveTo(x,input);c.lineTo(x,y);c.stroke();
    dot(c,x,input,4.6,'#512076');dot(c,x,y,8+focus,'#ce345833');
    dot(c,x,y,5.5,'#ac245b');dot(c,x,y,2.6,'#fff6e9');
  }

  const draw={signal:spectrum,sensor:dial,ai:journal,hardware:circuit};
  const cards=new Map();
  let frame=0;
  function wake(){
    if(!frame&&!quiet.matches&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function paint(s){
    const {canvas,c,scale}=s;
    c.clearRect(0,0,canvas.width,canvas.height);c.save();
    c.translate(canvas.width/2,canvas.height/2);c.scale(scale,scale);c.translate(-204,-65);
    s.paint(c,s.time,s.emphasis);c.restore();
    if(!s.ready){s.card.classList.add('live-print');s.ready=true;}
  }
  // 一个循环只处理可见卡片，悬停和键盘聚焦平滑加速；返回视口从原相位续播。
  function tick(now){
    frame=0;
    if(quiet.matches||document.hidden)return;
    let active=false;
    for(const s of cards.values()){
      if(!s.visible||!s.scale)continue;
      active=true;
      const hot=s.hover||s.focus;
      if(s.last&&now-s.last<(hot?22:39))continue;
      const dt=s.last?Math.min(.065,(now-s.last)/1000):0;
      s.last=now;s.emphasis+=(Number(hot)-s.emphasis)*(1-Math.exp(-dt*8));
      s.time+=dt*(1+s.emphasis*.84);
      paint(s);
    }
    if(active)wake();
  }
  // 读取原图在响应式版式中的实际内容框。小屏沿用 object-fit 的居中裁切，
  // 固定绘图坐标不受设备像素比影响，芯片走线在任意屏宽下与原图重合。
  function layout(s){
    const {img,canvas}=s,style=getComputedStyle(img),pad=parseFloat(style.paddingTop);
    const w=img.clientWidth,h=img.clientHeight-pad,ratio=Math.min(devicePixelRatio||1,2);
    if(!w||h<=0){s.scale=0;return;}
    Object.assign(canvas.style,{left:img.offsetLeft+'px',top:img.offsetTop+pad+'px',width:w+'px',height:h+'px'});
    // 字体加载可能只改变文字高度。重复写入宽高也会清空画布，因此只在必要时
    // 调整缓冲区，旋屏时在浏览器合成当前帧之前重画一次，避免插画闪白。
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    s.scale=(style.objectFit==='cover'?Math.max:Math.min)(canvas.width/408,canvas.height/130);
    if(!s.ready||quiet.matches||s.visible&&!document.hidden)paint(s);
    s.last=0;wake();
  }
  const observe=new IntersectionObserver(entries=>{
    for(const item of entries){
      const s=cards.get(item.target);s.visible=item.isIntersecting;s.last=0;
    }
    wake();
  });
  const resize=new ResizeObserver(entries=>{
    for(const s of new Set(entries.map(e=>cards.get(e.target.closest('.shelf')))))layout(s);
  });
  document.querySelectorAll('.shelves .shelf[data-site]').forEach((card,i)=>{
    const img=card.querySelector('img'),paint=draw[card.dataset.site];
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    if(!img||!paint||!c)return;
    canvas.className='shelf-motion';canvas.setAttribute('aria-hidden','true');img.after(canvas);
    const s={card,img,canvas,c,paint,time:i*.49,emphasis:0,hover:false,focus:false};
    cards.set(card,s);
    // 在浏览器取得返回画面之前绘制静帧，减少动态效果模式也能看到同一组插画。
    layout(s);
    card.addEventListener('pointerenter',e=>{s.hover=e.pointerType!=='touch';});
    card.addEventListener('pointerleave',()=>{s.hover=false;});
    card.addEventListener('focus',()=>{s.focus=true;});
    card.addEventListener('blur',()=>{s.focus=false;});
    observe.observe(card);resize.observe(card);resize.observe(img);
  });
  document.addEventListener('visibilitychange',wake);
  quiet.addEventListener('change',wake);
})();

// 浏览器在跨文档快照前给出另一端的地址，只给这次要去的画面命名。
// 不提前跳页也不等待额外资源。由浏览器沿用原来的滚动与后退记录。
(() => {
  const cards=[...document.querySelectorAll('.shelves a[data-site]')];
  const canonical=url=>new URL(url,location.href).pathname.replace(/index\.html$/,'');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function linkScene(ev,other){
    const transition=ev.viewTransition;
    if(!transition)return;
    // 对端未加入跨页动画，或在首帧生成前立即返回时，浏览器会拒绝 ready。
    // 原生导航仍然成功，保留链接与历史记录，让下次快照重新定位。
    transition.ready.catch(()=>{});
    if(!other||reduced.matches)return;
    const card=cards.find(a=>canonical(a.href)===canonical(other));
    const art=card?.querySelector('.deck-art, .shelf-motion, img');
    if(!art || !art.offsetWidth||getComputedStyle(art).visibility==='hidden')return;
    const rect=art.getBoundingClientRect();
    if(rect.top>=innerHeight||rect.bottom<0)return;
    art.style.viewTransitionName='river-plate';
    transition.finished.finally(()=>art.style.removeProperty('view-transition-name')).catch(()=>{});
  }
  addEventListener('pageswap',e=>linkScene(e,e.activation?.entry?.url));
  addEventListener('pagereveal',e=>linkScene(e,window.navigation?.activation?.from?.url));
  // 主按钮把四幅版画依次揭开。键盘、触屏或用户接管滚动时都无需等待。
  document.querySelector('.cover-links .jump').addEventListener('click',e=>{
    if(cards[0]?.closest('.site-edition'))return;
    if(e.currentTarget.hash!=='#lp-boxes-1'||reduced.matches||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    cards.forEach((card,i)=>{
      const art=card.querySelector('.shelf-motion');
      art?.animate?.([{clipPath:'inset(0 95% 0 0)',opacity:.2},{clipPath:'inset(0)',opacity:1}],
        {duration:665,delay:80+i*80,easing:'cubic-bezier(.23,.7,.25,1)',fill:'backwards'});
    });
  });
})();
