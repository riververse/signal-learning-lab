// 六条知识路径各有独立的地形、航迹与循环动作。图面坐标使用 840 × 270，节点按可见宽度排列。
(() => {
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const select=$('#route-choice'),chart=$('#chart'),sea=$('.sea'),svg=$('.trail'),original=sea.querySelector('img');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
if(!ctx||!window.ResizeObserver)return;
canvas.setAttribute('aria-hidden','true');sea.prepend(canvas);
const themes=[
 ['江上行舟','#f7f4e6','#dae9df','#176058','#ba572d',[58,32,56,33]],
 ['云间山道','#ffd5ad','#fff7df','#894925','#bf572c',[64,44,51,33]],
 ['灯塔传讯','#b3d9e2','#fef2d2','#17516a','#b64723',[52,33,63,41]],
 ['长桥飞渡','#d8e4da','#fff1cd','#235047','#aa4930',[62,36,57,45]],
 ['循星寻路','#172341','#507692','#23405b','#f6d395',[53,45,61,31]],
 ['扬帆出海','#f3dba4','#fbedd5','#0b575a','#b55130',[61,31,55,47]]
];
const tau=2*Math.PI,mix=(a,b,f)=>a+(b-a)*f;
function rand(n){const v=Math.sin(121.2*n+1.02)*7231.4;return v-Math.floor(v)}
function smooth(n){n=Math.min(1,Math.max(0,n));return n*n*(3-2*n)}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function path(c,d,fill,stroke,width=1){
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function gradient(c,y,h,from,to){
  const g=c.createLinearGradient(0,y,0,h);g.addColorStop(0,from);g.addColorStop(1,to);return g;
}
function tree(c,x,y,size,color){
  c.save();c.translate(x,y);c.scale(size,size);c.fillStyle=color;c.fillRect(-.035,-.87,.07,.93);
  for(let j=0;j<7;j++){
    const tip=-1+.11*j,span=.07+j*.029;
    c.beginPath();c.moveTo(0,tip);c.lineTo(-span,tip+.21);c.lineTo(0,tip+.15);c.lineTo(span,tip+.215);c.fill();
  }
  c.restore();
}
// 分层生成远峰和线刻山坡，使用固定种子。换景和尺寸变化时山形保持不变。
function ridge(c,seed,base,amp,fill,trees=false){
  function height(x){
    return base-amp*(.41*Math.sin(.014*x+seed)+.25*Math.cos(.029*x+3*seed)
       +.18*Math.sin(.052*x+2*seed)+.061*Math.cos(.128*x+seed)+.043*rand(x+seed));
  }
  c.fillStyle=fill;c.beginPath();c.moveTo(0,278);
  for(let x=0;x<=840;x++)c.lineTo(x,height(x));c.lineTo(840,278);c.closePath();c.fill();
  c.save();c.clip();c.strokeStyle='#fff7da3d';c.lineWidth=.55;
  for(let j=0;j<53;j++){
    c.beginPath();
    for(let x=0;x<=844;x+=4){
      const y=height(x)*(1-j/108)+(base+j*2)*j/108+j*3+3*Math.sin(x/24+j*.1);
      if(x)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.stroke();
  }
  c.restore();
  if(trees)for(let j=0;j<225;j++){const x=rand(seed+j)*840;tree(c,x,height(x)+3,6+rand(226+j)*19,fill)}
}
function water(c,y,color){
  c.fillStyle=gradient(c,y,270,'#f7e5bb',color);c.fillRect(0,y,840,270-y);
  for(let j=0;j<480;j++){
    c.fillStyle=j%2?'#ffffff70':'#1e62622e';
    c.fillRect(840*rand(j),y+(270-y)*rand(50+j),rand(23+j)*35+.7,.4+rand(3000+j)*.7);
  }
}
function bridge(c){
  const iron='#264d4c';c.strokeStyle=iron;
  for(const x of [261,574]){
    path(c,'M'+(x-8)+' 214l4 -130h7l5 130z',iron);
    c.fillStyle='#d4ba7e';c.fillRect(x-3,86,2,98);
    c.fillStyle=iron;c.fillRect(x-11,208,22,7);
  }
  path(c,'M-10 151 Q130 165 261 84 Q411 206 574 84 Q686 155 850 139',null,iron,2.1);
  for(let x=0;x<846;x+=9){
    const q=(x-261)/313,y=x<261?84+82*(1-(x/261)**2):x>574?84+78*(1-((840-x)/266)**2):84+240*q*(1-q);
    c.fillRect(x,y,.95,166-y);
  }
  c.fillRect(0,164,840,5);c.fillStyle='#f4d995';c.fillRect(0,164,840,1.5);
}
function beacon(c){
  path(c,'M360 239 L420 195 L445 206 L455 188 L516 232 L540 249 L356 249Z','#29555e');
  path(c,'M414 205 L423 95 H438 L447 205 Z','#fff6cd','#284d5a');
  path(c,'M414 197 L417 171 H444 L447 197Z M420 145 L421 124 H441 L443 145Z','#b55435');
  path(c,'M418 92L418 78L431 65L444 78V92Z','#244454');
  c.fillStyle='#ffd774';c.fillRect(422,80,18,10);c.fillStyle='#23404a';c.fillRect(412,92,38,5);
}
function stars(c){
  for(let j=0;j<235;j++)circle(c,rand(j)*840,rand(500+j)*183,.18+rand(j+12)*1.06,'#f4ecd6bd');
  path(c,'M271 63L328 45L350 60L383 41L421 50L465 33',null,'#deebf479');
  for(const [x,y] of [[271,63],[328,45],[350,60],[383,41],[421,50],[465,33]])circle(c,x,y,2,'#fff4ca');
  circle(c,570,56,24,'#ffedbe');circle(c,579,49,22,'#263958');
  ridge(c,19,168,61,'#294763');ridge(c,23,227,38,'#132a42',true);
  path(c,'M371 222V180H463V224Z','#14374d');
  circle(c,417,181,43,'#bdd2cb');
  path(c,'M369 181Q389 145 430 140L447 154Q406 148 390 181Z','#648e99');
  c.fillStyle='#162b44';c.fillRect(366,180,102,48);
  path(c,'M406 156L433 126L440 131L422 157Z','#172d43');
  for(let i=0;i<5;i++){c.fillStyle='#ffdf9d';c.fillRect(380+i*17,194,7,11)}
}
const cache=new Map();
function backdrop(i){
  if(cache.has(i))return cache.get(i);
  const plane=document.createElement('canvas');plane.width=1680;plane.height=540;
  const c=plane.getContext('2d');c.scale(2,2);
  const [,sky,haze]=themes[i];c.fillStyle=gradient(c,0,187,sky,haze);c.fillRect(0,0,840,270);
  if(i===0){
    if(original.naturalWidth)c.drawImage(original,0,0,840,270);
  }else if(i===4)stars(c);
  else{
    circle(c,[0,476,338,392,0,500][i],66,i===1?37:25,i===2?'#fffbde':'#e8804c');
    for(let j=0;j<34;j++){
      c.fillStyle='#fff7df63';c.fillRect(740*rand(41+j),30+99*rand(j),8+127*rand(22+j),.4+1.65*rand(939+j));
    }
    if(i===1){
      ridge(c,4,106,56,'#e7b693');ridge(c,10,142,76,'#c58e70');ridge(c,37,166,48,'#987562');
      ridge(c,25,208,49,'#4e6151',true);ridge(c,19,244,56,'#294941',true);
      path(c,'M305 274C403 226 517 251 465 219S420 204 455 188Q435 163 458 155Q441 168 462 187C441 201 439 205 477 218Q552 241 391 274Z','#f8d8a8');
    }else if(i===2){
      ridge(c,27,172,30,'#88a9aa');water(c,176,'#357c89');beacon(c);
      path(c,'M0 191Q109 163 235 249L323 270H0Z M840 173Q732 207 588 270H840Z','#28555e');
    }else if(i===3){
      ridge(c,77,135,60,'#a2b5a1');ridge(c,8,162,56,'#72958b');
      water(c,190,'#488985');bridge(c);
      ridge(c,144,265,41,'#163d3c',true);
    }else{
      ridge(c,16,144,26,'#c5b88b');ridge(c,53,171,40,'#6d9b84');water(c,176,'#278687');
      path(c,'M0 183Q99 154 182 199L241 237H0Z M840 152Q708 152 671 213H840Z','#47755f');
    }
  }
  if(i!==0){
    // 低对比度纸面颗粒仅画一次，静止时不会闪烁。
    for(let j=0;j<18000;j++){
      c.fillStyle=j%2?'#ffffff29':'#45391b12';
      c.fillRect(840*rand(j),270*rand(635+j),.6+rand(391+j),.7);
    }
  }
  cache.set(i,plane);return plane;
}
const ship=new Path2D('M-41 0Q0 6 41 0L29 9H-29Z');
function activity(c,i,t){
  c.save();
  if(i===0||i===5){
    const x=i===0?493:395+66*Math.sin(t*.21);
    if(i===5){
      c.save();c.translate(x,210+Math.sin(t*1.5)*2);c.rotate(.045*Math.sin(t*1.5));
      c.fillStyle='#235455';c.fill(ship);
      path(c,'M0 -3L-2 -85Q-6 -33 -34 -6Z','#fff8df');
      path(c,'M3 -4V-80L31 -10Z','#c66034');c.restore();
    }
    for(let j=0;j<56;j++){
      const k=(rand(j)+t*.17)%1;
      c.globalAlpha=.78*Math.sin(k*Math.PI);c.fillStyle=j%2?'#fffef3':'#558c81';
      c.fillRect(x+(j%2?1:-1)*k*127-12,(i===0?224:219)+34*rand(40+j)+k*10,20*k+4,1.4);
    }
  }else if(i===1){
    for(let j=0;j<5;j++){
      const v=(t*.042+.15*j)%1;
      c.globalAlpha=.5;c.fillStyle='#ffefd8';c.beginPath();
      c.ellipse(v*1100-140,101+j*23,72+13*j,5+j*.85,-.05,0,tau);c.fill();
    }
  }else if(i===2){
    const side=Math.sin(t*.93),length=side*410;
    const sweep=c.createLinearGradient(431,0,431+length,0);sweep.addColorStop(0,'#fff6cbec');sweep.addColorStop(1,'#fff3ac00');
    c.globalAlpha=Math.abs(side);
    c.beginPath();c.moveTo(431,84);c.lineTo(431+length,8);c.lineTo(431+length,135);c.fillStyle=sweep;c.fill();
    circle(c,431,84,5,'#ffffdd');
  }else if(i===3){
    const x=((t*95)%1050)-150;
    c.fillStyle='#973f22';c.fillRect(x,155,93,8);c.fillRect(x+92,158,6,5);
    for(let j=0;j<11;j++){c.fillStyle='#fff8cb';c.fillRect(x+j*8+4,157,4,3)}
  }else{
    for(let j=0;j<57;j++){
      c.globalAlpha=.5+.49*Math.sin(t*1.42+j);
      circle(c,rand(j)*840,rand(j+502)*137,1.36,'#fff6d2');
    }
    const u=(t/5)%1;
    if(u<.24){
      c.globalAlpha=Math.sin(u/.24*Math.PI);
      const x=644-1070*u,y=7+465*u;
      c.strokeStyle='#ffeccc';c.lineWidth=1.6;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+57,y-25);c.stroke();
    }
  }
  c.restore();
}

// 线路按钮使用原生弹出层，避免被圆角地图截掉。旧浏览器仍能用原生选择框。
const picker=document.createElement('div'),choose=document.createElement('button');
const label=$('.voyage-text label');
let options=[];
const canPick=!!picker.showPopover;
function jump(i){
  select.selectedIndex=i;select.dispatchEvent(new Event('change',{bubbles:true}));
}
function thumbnails(){
  for(const [i,option] of options.entries()){
    const mini=option.querySelector('canvas');
    mini.getContext('2d').drawImage(backdrop(i),0,0,mini.width,mini.height);
  }
}
if(canPick){
  choose.type='button';choose.className='route-title';choose.id='current-route';
  choose.setAttribute('aria-controls','route-list');choose.setAttribute('aria-haspopup','true');
  picker.id='route-list';picker.className='route-picker';picker.popover='auto';
  picker.setAttribute('role','group');picker.setAttribute('aria-label','选择一条知识路径');
  label.htmlFor=choose.id;
  choose.popoverTargetElement=picker;
  select.before(choose);select.hidden=true;document.body.append(picker);
  options=[...select.options].map((o,i)=>{
    const b=document.createElement('button'),name=document.createElement('span'),mini=document.createElement('canvas');
    mini.width=288;mini.height=93;mini.setAttribute('aria-hidden','true');b.type='button';
    name.textContent=o.textContent;b.append(mini,name);
    b.onclick=()=>{picker.hidePopover();choose.focus({preventScroll:true});jump(i)};
    picker.append(b);return b;
  });
  picker.addEventListener('toggle',()=>{
    const open=picker.matches(':popover-open');choose.setAttribute('aria-expanded',String(open));
    if(open){place();thumbnails();options[select.selectedIndex].focus({preventScroll:true})}
  });
  function place(){
    if(innerWidth<=680){picker.style.left=picker.style.top='';return}
    const a=choose.getBoundingClientRect();
    picker.style.left=Math.max(15,Math.min(a.x,innerWidth-picker.offsetWidth-16))+'px';
    picker.style.top=Math.max(12,Math.min(a.bottom+7,innerHeight-picker.offsetHeight-12))+'px';
  }
  addEventListener('resize',place);
  addEventListener('scroll',()=>{if(picker.matches(':popover-open')&&innerWidth>680)place()},{passive:true});
  picker.onkeydown=e=>{
    const index=options.indexOf(document.activeElement);
    const shift={ArrowDown:2,ArrowUp:-2,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(shift){e.preventDefault();options[(index+shift+6)%6].focus()}
    if(e.key==='Tab')picker.hidePopover();
  };
  choose.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump((select.selectedIndex+(e.key==='ArrowLeft'?5:1))%6)}
  };
}
const track=svg.querySelector('path'),trace=track.cloneNode(false),dot=document.createElementNS(svg.namespaceURI,'circle');
trace.setAttribute('pathLength','1');trace.classList.add('passage');
dot.classList.add('beacon');dot.setAttribute('r','6.5');svg.append(trace,dot);
let w=0,h=0,current=-1,previous=-1,started=-1,exposed=false,raf=0,last=0,t=0,length=0,transition=false;
const knots=[[13,37.5,63.5,86.5],[12,34,61,86],[14,39,60,85],[12,38,64,88],[12,34,62,86],[13,37,64,87]];
function coordinates(i){
  return themes[i][5].map((v,n)=>[8*knots[i][n],2.4*v]);
}
function update(){
  const i=select.selectedIndex,theme=themes[i];
  const prev=current;
  previous=prev;current=i;
  if(canPick){
    choose.textContent=select.options[i].text;
    choose.setAttribute('aria-label','切换知识路径，当前为'+choose.textContent);
    options.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  }
  const voyage=$('.voyage');
  voyage.style.setProperty('--route',theme[3]);
  voyage.style.setProperty('--signal',theme[4]);
  voyage.dataset.map=i;
  label.textContent='路线 0'+(i+1)+' / 06　'+theme[0];
  const pts=coordinates(i);
  const pins=all('#chart .pin');
  let d='M'+pts[0].join(' ');
  pts.forEach(([x,y],n)=>{
    const pin=pins[n];if(!pin)return;
    pin.style.setProperty('--x',x/8+'%');pin.style.setProperty('--y',y/2.4+'%');
    if(n){
      const [ox,oy]=pts[n-1],bend=(n%2===0?1:-1)*(i%2?17:8);
      d+=' C'+(ox+92)+' '+(oy+bend)+' '+(x-85)+' '+(y-bend)+' '+x+' '+y;
    }
    if(prev>=0&&!reduce.matches&&pin.animate){
      const [a,b]=coordinates(prev)[n];
      pin.animate([{transform:'translate(calc(-50% + '+(a-x)*w/800+'px),calc(-50% + '+(b-y)*h/240+'px))'},
                   {transform:'translate(-50%,-50%)'}],{duration:720,delay:38*n,fill:'backwards',easing:'cubic-bezier(.2,.78,.2,1)'});
    }
  });
  d+=' C670 211 260 265 '+pts[0].join(' ')+'Z';
  for(const path of [track,trace])path.setAttribute('d',d);
  length=track.getTotalLength();
  if(!reduce.matches)all('#stops .stop').forEach((el,n)=>el.animate?.([{transform:'translateY(14px)',opacity:.3},{transform:'none',opacity:1}],{duration:460,delay:n*60,fill:'backwards',easing:'ease-out'}));
  started=performance.now();transition=true;wake();
}
function landscape(i,alpha,scale,dx){
  if(alpha<.002||i<0)return;
  const zoom=Math.max(w/840,h/270)*scale;
  ctx.save();ctx.globalAlpha=alpha;
  ctx.translate((w-840*zoom)*.5+w*dx,(h-270*zoom)*.48);ctx.scale(zoom,zoom);
  ctx.drawImage(backdrop(i),0,0,840,270);ctx.save();ctx.beginPath();ctx.rect(0,0,840,270);ctx.clip();activity(ctx,i,t);ctx.restore();
  ctx.restore();
}
function wake(){if(!raf&&exposed&&!document.hidden)raf=requestAnimationFrame(render)}
function render(ms){
  raf=0;
  if(!exposed||!w||!h||document.hidden)return;
  if(!transition&&ms-last<45){wake();return}
  t+=Math.max(0,Math.min(.07,(ms-last)/1000));last=ms;
  const elapsed=ms-started,u=reduce.matches?1:smooth(elapsed/785);
  const direction=(current-previous+6)%6>3?-1:1;
  const progress=reduce.matches?1:Math.max(0,Math.min(1,(elapsed-120)/1750));
  ctx.clearRect(0,0,w,h);
  if(previous>=0&&u<1){
    landscape(previous,1,1,0);
    // 沿线路画出下一片风景，地平线保持不动。
    ctx.save();ctx.beginPath();
    const edge=direction>0?u:1-u;
    ctx.moveTo(direction>0?0:w,0);
    for(let j=0;j<=28;j++){
      const v=j/28;
      ctx.lineTo(w*(edge+.045*Math.sin(7*v+current)*Math.sin(Math.PI*u)),v*h);
    }
    ctx.lineTo(direction>0?0:w,h);ctx.closePath();ctx.clip();
    landscape(current,smooth(3*u),1,0);ctx.restore();
    if(u>.53)landscape(current,smooth((u-.53)/.47),1,0);
  }else landscape(current,1,1,0);
  if(transition){
    trace.style.strokeDashoffset=1-progress;
    const position=track.getPointAtLength(length*progress);
    dot.setAttribute('cx',position.x);dot.setAttribute('cy',position.y);
    trace.style.opacity=dot.style.opacity=Math.min(1,(1-progress)*8);
    if(progress>=1)transition=false;
  }
  if(!reduce.matches)wake();
}
function resize(){
  w=sea.clientWidth;h=sea.clientHeight;if(!w||!h)return;
  const dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);wake();
}
update();resize();
new MutationObserver(update).observe(chart,{childList:true});
new ResizeObserver(resize).observe(sea);
new IntersectionObserver(([entry])=>{
  exposed=entry.isIntersecting;
  if(exposed){started=performance.now();transition=true;previous=-1;wake()}
},{threshold:.05}).observe(sea);
original.addEventListener('load',()=>{cache.delete(0);wake()});
reduce.addEventListener('change',()=>{transition=true;wake()});document.addEventListener('visibilitychange',wake);
})();
