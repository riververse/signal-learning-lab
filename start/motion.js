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

// 四个站点的图版共用一只时钟。原 SVG 负责排版、无脚本、打印与减少动态；
// 画布只覆盖插画，不参与命中测试，键盘和长按链接仍由浏览器处理。
(() => {
  'use strict';
  if(!window.IntersectionObserver||!window.ResizeObserver||!window.Path2D)return;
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

  // silicon.svg 左半侧走线的实际拐点。入射信号从接点走到引脚，右侧按原图
  // 镜像输出。预先以总弧长归一化，过弯和长短线交接都不改变每条线上的速度。
  function trace(points){
    let length=0;
    const marks=points.map(([x,y],i)=>{
      if(i)length+=Math.hypot(x-points[i-1][0],y-points[i-1][1]);
      return length;
    });
    const path=new Path2D();
    points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
    return {path,length,at(u){
      const d=u*length;
      let k=1;
      while(k<marks.length-1&&marks[k]<d)k++;
      const f=(d-marks[k-1])/(marks[k]-marks[k-1]);
      const [x,y]=points[k-1], [a,b]=points[k];
      return [x+(a-x)*f,y+(b-y)*f];
    }};
  }
  const wires=[1,4,7,0,3].map((i,j)=>{
    // 上排线路的一段藏在芯片背面，截到与封装轮廓的交点，不让光点穿过外壳。
    const end=123.5+7*i;
    return trace(j<3?
      [[-5,76.5-5*i],[59-7*i,76.5-5*i],[87-7*i,62.5-5*i],[122+4*i,62.5-5*i],[end,125-end*.5]]:
      [[21+5*i,121+3*i],[91+i,86+5*i],[113+4*i,86+5*i],[133+7*i,76+3.5*i]]);
  });
  function silicon(c,t,focus){
    const elapsed=(t+.22)%3.4;
    for(const out of [false,true]){
      c.save();
      if(out){c.translate(408,0);c.scale(-1,1);}
      wires.forEach((wire,i)=>{
        const p=(elapsed-(out?1.52:0)-i*.126)/1.12;
        if(p<0||p>1)return;
        const u=out?1-p:p, [x,y]=wire.at(u);
        c.globalAlpha=Math.min(1,p*7,(1-p)*7);
        c.lineWidth=2.8+focus;c.strokeStyle='#008071';c.lineCap='round';
        c.setLineDash([wire.length*p,wire.length]);
        c.lineDashOffset=out?-wire.length*u:0;c.stroke(wire.path);
        c.setLineDash([]);
        dot(c,x,y,7+focus,'#07948130');dot(c,x,y,3.5,'#005a52');dot(c,x,y,1.85,'#ffffda');
      });
      c.restore();
    }
    const hit=(elapsed-.97)/1.15;
    if(hit>0&&hit<1){
      c.globalAlpha=sin(hit*Math.PI);
      c.translate(204,61);c.scale(1,.5);
      c.beginPath();c.arc(0,0,14+hit*49,0,tau);
      c.lineWidth=3.8;c.strokeStyle='#168a75';c.stroke();
      dot(c,0,0,15,'#00846e');dot(c,0,0,9,'#eaffda');
    }
  }

  // 线网由 63 个连续扭转的椭圆截面组成。沿倾斜圆环取三维中心，再按深度
  // 缩放并绘制远近两侧，几个锚点跟随截面运动，避免把整幅图当平面匀速转动。
  function network(c,t,focus){
    for(let i=0;i<20;i++){
      const x=15+(43*i)%408,y=61+35*sin(4*i+t*.46);
      dot(c,x,y,i%4===0?1.75:1,'#c85432');
    }
    c.translate(217,90);c.rotate(-.332+.09*sin(t*.6));
    const angle=t*.33, tilt=.42+.095*sin(t*.59), twist=.78+.93*sin(t*.83);
    c.strokeStyle='#b64020';
    for(let i=0;i<63;i++){
      // 从环的背面向前画，同一深度的两个截面从左右两边同时展开。
      const a=-Math.PI/2+(i%2?-1:1)*Math.ceil(i/2)*tau/63;
      const z=sin(a),d=820/(820-85*z);
      const x=100*cos(a)*d,y=100*tilt*z*d;
      const r=a+twist+.19*cos(2*a-angle*5);
      c.globalAlpha=.64+.16*z+.1*focus;c.lineWidth=d*(.98+.15*focus);
      c.beginPath();c.ellipse(x,y,61*d,(39+6*cos(a*3-angle*4))*d,r,0,tau);c.stroke();
    }
    for(let i=0;i<4;i++){
      const a=i*tau/4+angle,z=sin(a),d=820/(820-85*z);
      c.globalAlpha=.67+.32*z;dot(c,100*cos(a)*d,100*tilt*z*d,3*d,'#ae3415');
    }
  }

  // 一阶 RC 的周期稳态响应。横轴每 82 个单位翻转一次，采样标记和尾迹
  // 使用同一个解析式。在边沿处电容电压连续，方波电平立即跳变。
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

  const draw={signal:spectrum,sensor:silicon,ai:network,hardware:circuit};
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
    if(s.visible&&!quiet.matches&&!document.hidden)paint(s);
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
    card.addEventListener('pointerenter',e=>{s.hover=e.pointerType!=='touch';});
    card.addEventListener('pointerleave',()=>{s.hover=false;});
    card.addEventListener('focus',()=>{s.focus=true;});
    card.addEventListener('blur',()=>{s.focus=false;});
    observe.observe(card);resize.observe(card);resize.observe(img);
  });
  document.addEventListener('visibilitychange',wake);
  quiet.addEventListener('change',wake);
})();
