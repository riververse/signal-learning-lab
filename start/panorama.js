/* 三幅画共享天体的投影位置。场景转场与时间、手势均以浏览器本机为准，不请求位置。 */
(() => {
'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const cover=$('.cover'),box=$('.panorama'),button=$('.advance'),line=$('.scene-line');
const tabs=all('.scene-line button'),ink=all('.verse'),actions=all('.cover-links a');
const [paper,air]=all('.panorama canvas');
if(!paper.getContext('2d')||!window.ResizeObserver)return;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const pi=Math.PI,tau=2*pi,clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
function ramp(a,b,p){const u=clamp((p-a)/(b-a));return u*u*(3-2*u)}
function random(i){const x=Math.sin(i*73.123+4.1)*48194.22;return x-Math.floor(x)}
// 保留原画编号 0 观测台、1 江面、2 海岸，画卷顺序和手势只从这里读取。
const order=[0,2,1],mod=n=>(n+order.length)%order.length;
const neighbor=(i,step)=>order[mod(order.indexOf(i)+step)];
const tabFor=i=>tabs[order.indexOf(i)];
const data=[
  ['向万物追问，','向山海借光','浏览站点','#lp-boxes-1','今天学什么','#today'],
  ['天见其明，','知途亦知返','沿线索回顾','#knowledge','我的收藏','#bookmarks'],
  ['十二周，','从读数到整机','查看计划','#learning-path','测速练习','#practice']
];
// 在原画的坐标系中标定日轮中心、半径、画面宽高和裁切基点。换屏时重新投影。
const views=[
  [2042,770,1349,195,107,.58,.83,.39],
  [840,270,493,76,31,.53,.63,.43],
  [1817,866,1156,294,103,.58,.65,.41]
];
const images=[$('.panorama img'),new Image(),new Image()];
images[1].src='knowledge-river.svg';images[2].src='plan-coast.webp';
function fit(canvas,w,h){
  const d=Math.min(2,devicePixelRatio||1,2100/w);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const ctx=canvas.getContext('2d');ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  return ctx;
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function glow(c,x,y,r,hot,cold){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,hot);g.addColorStop(1,cold);circle(c,x,y,r,g);
}
function frame(i,w,h,phone){
  const [iw,ih,x,y,r,ax,bx,ay]=views[i];
  const scale=Math.max(w/iw,h/ih);
  const top=Math.min(0,Math.max(h-ih*scale,(h-ih*scale)*ay,(r-y)*scale+h*.042));
  return {x:x*scale+(w-iw*scale)*(phone?bx:ax),y:y*scale+top,r:r*scale};
}
// 原画中两组小鸟的中心。用邻近的天空作小块羽化衬底，新飞鸟从原来的方向飞出。
// 所有图层都在浏览器内合成，原图和下载资源不变。
const flightZones=[
  [[1524,154,38,19],[1564,133,38,19]],
  [[409,76,24,11],[382,83,22,11],[360,72,18,10],[438,60,18,10]],
  [[655,358,54,21],[725,310,80,26]]
];
const feathers=[],skyWindows=[];
// 天体和底图各画一次。天空取自同幅画左侧的窄条，边缘羽化，避免换景时出现两轮太阳。
// 独立的日轮保留原画的纸纹，山海始终使用静态构图，不让整屏随日轮缩放。
function skyWindow(i){
  const [,,x,y,r]=views[i],pad=Math.ceil(r*1.23);
  const patch=document.createElement('canvas');
  patch.width=patch.height=2*pad;
  const c=patch.getContext('2d');
  c.drawImage(images[i],i===1?x+1.17*r:x-r*2.7,y-pad,1.5*r,2*pad,0,0,2*pad,2*pad);
  c.globalCompositeOperation='destination-in';
  const fade=c.createRadialGradient(pad,pad,r*1.036,pad,pad,pad);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
  c.fillStyle=fade;c.fillRect(0,0,2*pad,2*pad);
  return patch;
}
function prepareSky(i){
    skyWindows[i]=skyWindow(i);
    feathers[i]=flightZones[i].map(([x,y,b,h])=>{
      const patch=document.createElement('canvas');patch.width=b;patch.height=h;
      const c=patch.getContext('2d');
      c.drawImage(images[i],x-b/2,y-h*1.55,b,h,0,0,b,h);
      c.globalCompositeOperation='destination-in';
      c.scale(b,h);
      const fade=c.createRadialGradient(.5,.5,.37,.5,.5,.5);
      fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');c.fillStyle=fade;c.fillRect(0,0,1,1);
      return patch;
    });
}
function clearSky(c,i){
  if(!feathers[i])return;
  flightZones[i].forEach(([x,y,b,h],j)=>c.drawImage(feathers[i][j],x-b/2,y-h/2,b,h));
}
// 近处海浪以视距投影，靠近地平线时波距、振幅、线宽同时变小。
// 叠加风浪与涌浪的相位，在向光坡面画出反射，右侧海岸线以内不绘制水波。
function sea(c,w,h,t,glint,night,power=0,opacity=1){
  c.save();c.lineCap='round';
  c.beginPath();c.moveTo(0,h*.62);c.lineTo(w*.73,h*.62);c.lineTo(w*.69,h*.74);
  c.lineTo(w*.81,h*.74);c.lineTo(w*.74,h*.85);c.lineTo(w*.64,h);c.lineTo(0,h);c.closePath();c.clip();
  const wind=t*.053;
  for(let i=0;i<136;i++){
    const seed=random(i+6);
    const d=(seed+wind*(.5+.28*random(i+241)))%1;
    const z=d*d,y=h*(.621+.389*z);
    const center=glint? .637+Math.sin(12*d+t)*.009:.35;
    const x=w*((i%3?center+(random(i+24)-.5)*(.09+.23*z):random(i+24)*.8)+.015*Math.sin(i+t*.65));
    const width=(.003+random(i+89)*.028)*w*(.42+z);
    const l=Math.abs(x/w-center),light=glint&&l<.039+.07*z;
    const pulse=Math.pow(.5+.5*Math.cos(i*1.83+2.2*t+Math.sin(i+.7*t)),2);
    c.globalAlpha=opacity*(.22+.76*pulse)*ramp(0,.18,d)*(1-ramp(.89,1,d))*(light?.76:.52);
    c.strokeStyle=light?(night?'#edf9ff':'#fffbdc'):(i%2?'#eaf5dd':'#27696a');
    c.lineWidth=Math.max(.52,h*(.0014+z*.0028))*(.75+pulse*.55);
    c.beginPath();c.moveTo(x-width,y);
    c.quadraticCurveTo(x,y-(.2+z)*h*.014,x+width,y+.4*Math.cos(i+t));c.stroke();
  }
  // 延展的碎浪从左下方滚过，每一条都有自己的波峰与消散区间。
  for(let j=0;j<6;j++){
    const a=(j/6+wind*1.34)%1;
    c.globalAlpha=opacity*(.29+power*.16)*Math.sin(pi*a);
    c.beginPath();
    for(let n=0;n<=56;n++){
      const u=n/56,x=w*u*.76;
      const y=h*(.72+.33*a+.018*Math.sin(u*15-t*1.5+j)+.011*Math.cos(u*28-1.7*t)-.10*u);
      n?c.lineTo(x,y):c.moveTo(x,y);
    }
    c.strokeStyle=night?'#accdda':'#fbf4d5';c.lineWidth=h*(.002+.005*a);c.stroke();
  }
  c.restore();
}
// 三只鸟错开滑翔和拍翼时刻，近侧翼略大，腕部相位落后肩部。
function flock(c,w,h,t,night,offset=0){
  c.save();
  for(let i=0;i<3;i++){
    const p=(t/(20+i*2)+.29+i*.067+offset)%1;
    const x=w*(.88-.54*p),y=h*(.28+.06*Math.sin(p*6+i*.88)+.029*Math.cos(t*.65+i)+i*.02);
    const span=Math.max(6,Math.min(17,h*.038))*(1-i*.165);
    const beat=t*(6.2+i*.25)+i*1.73,flap=.2+.8*ramp(-.25,.65,Math.cos(t*1.35+i));
    c.globalAlpha=.91*ramp(.05,.16,p)*(1-ramp(.73,.95,p));
    c.fillStyle=night?'#cadbe1':'#244845';
    c.save();c.translate(x,y);c.rotate(.17*Math.cos(p*tau+i));
    for(const side of [-1,1]){
      const v=side*span*(side<0?.79:1),joint=span*(-.21+flap*.34*Math.sin(beat));
      const end=span*(-.28+flap*.67*Math.sin(beat-.48));
      c.beginPath();c.moveTo(0,.10*span);
      c.quadraticCurveTo(.36*v,joint,.52*v,joint);
      c.quadraticCurveTo(.84*v,end-.03*span,v,end);
      c.quadraticCurveTo(.6*v,end-.09*span,.43*v,joint-.10*span);
      c.quadraticCurveTo(.25*v,joint-.12*span,0,-.03*span);c.fill();
    }
    circle(c,0,.04*span,span*.09,c.fillStyle);c.restore();
  }
  c.restore();
}
// 所有可见场景共享一只动画时钟，离屏暂停。静止的山水层只在换景或尺寸变化时重绘。
let visible=false,coastVisible=false,raf=0,last=0,w=0,h=0,g,f,ready=false,night=false,darkness=-1;
const transfer=document.createElement('canvas');
let layer;
// 画卷会改变下方章节顺序。与当前历史条目一起保留场景，后退时能在恢复滚动前排好原版面。
// 外部分享的普通首页链接没有这项状态，仍从观测台进入。
const savedScene=history.state?.riverScene;
let active=order.includes(savedScene)?savedScene:0,shown=-1,trip=null,grab=null,queued=null,now=0,still=null;
function rememberScene(){
  if(history.state?.riverScene===active)return;
  try{history.replaceState({...history.state,riverScene:active},'')}catch{/* 内嵌预览可能禁用历史写入，正常链接仍可使用。 */}
}
addEventListener('hashchange',rememberScene);
addEventListener('popstate',event=>{
  const scene=event.state?.riverScene;
  if(!order.includes(scene)||!ready||(!trip&&scene===active))return;
  queued=grab=null;end(scene);
});
const coast=$('.path-art'),waves=document.createElement('canvas');
waves.className='path-art living-coast';waves.setAttribute('aria-hidden','true');coast.after(waves);
let cw,ch,water,boost=-10,seaTime=0,previousTime=0;
const ripples=[];
let proximity=0,ring=0;
function drawCoast(t){
  if(!cw||!ch)return;
  const a=Math.max(cw/1817,ch/866);
  const [ax,ay]=getComputedStyle(coast).objectPosition.split(' ').map(s=>parseFloat(s)/100);
  const x=(cw-1817*a)*ax,y=(ch-866*a)*ay;
  const extra=reduce.matches?0:Math.exp(-(t-boost)*1.45);
  // 变速只改变相位增量。连续换周时，浪峰和飞鸟不会跳回先前位置。
  seaTime+=Math.min(.09,t-previousTime)*(1+extra*1.8);previousTime=t;
  water.clearRect(0,0,cw,ch);water.save();water.translate(x,y);

  water.save();water.translate(0,866*a*.056);
  sea(water,1817*a,866*a*.944,seaTime,true,false,extra);
  water.restore();
  flock(water,1817*a,866*a,seaTime,false,.11);
  water.restore();
  while(ripples.length&&t-ripples[0].time>1.8)ripples.shift();
  for(const ripple of ripples){
    for(let j=0;j<3;j++){
      const k=clamp((t-ripple.time-.17*j)/1.24);
      if(k<=0||k>=1)continue;
      water.strokeStyle='rgba(255,249,209,'+(.82*(1-k))+')';
      water.lineWidth=1.55-k*.76;water.beginPath();
      water.ellipse(ripple.x,ripple.y,k*cw*.165,k*ch*.071,0,0,tau);water.stroke();
    }
  }
}
$('.pathway').addEventListener('pointerdown',e=>{
  if(reduce.matches||e.target.closest('button,a'))return;
  const r=waves.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y;
  if(x<=0||x>=cw||y<=0||y>=ch)return;
  boost=now;
  if(y>ch*.61&&x<cw*.76)ripples.push({x,y,time:now});
  wake();
});
$('.path-stages').addEventListener('river-stage',()=>{boost=now;wake()});
// 画卷下直接安放真实章节，所有输入、收藏和练习沿用同一份 DOM。
// 从中途反向拖回时按原来的两个占位点复原，原有书签也始终指向同一节点。
const plan=$('#learning-path'),atlas=$('#knowledge'),shelf=$('#lp-boxes-1'),resume=$('#resume');
const shelfHome=document.createComment('路线起点'),planHome=document.createComment('计划原位'),atlasHome=document.createComment('图谱原位');
shelf.before(shelfHome);plan.before(planHome);atlas.before(atlasHome);
let entered;
const main=$('#main');
const nextStop=document.createElement('button');
nextStop.type='button';nextStop.className='shore-stop';nextStop.hidden=true;
nextStop.innerHTML='<i aria-hidden="true"></i><span></span><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
box.append(nextStop);
function nextWeek(){
  if(shown!==2)return;
  actions[0].firstChild.nodeValue=resume.querySelector('span').textContent;
  actions[0].setAttribute('href',resume.getAttribute('href'));
}
new MutationObserver(nextWeek).observe(resume,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
function dock(i){
  const incoming=[shelf,atlas,plan][i];
  if(entered!==incoming){
    // 同一画卷内的角度/手势更新不重排页面。读者已离开封面时保持眼前内容稳定。
    const marker=cover.getBoundingClientRect().bottom<0 ? document.elementFromPoint(22,Math.min(80,innerHeight/3)) : null;
    const top=marker?.getBoundingClientRect().top;
    if(entered===plan)planHome.after(plan);
    if(entered===atlas)atlasHome.after(atlas);
    if(i)shelfHome.before(incoming);
    main.dataset.landing=['sites','atlas','plan'][i];
    if(marker&&marker.isConnected)window.scrollBy({top:marker.getBoundingClientRect().top-top,behavior:'instant'});
    entered=incoming;
  }
  nextWeek();
  nextStop.querySelector('span').textContent=['沿江入海','登临山巅','扬帆溯流'][i];
  nextStop.setAttribute('aria-label',nextStop.textContent+'，前往'+tabFor(neighbor(i,1)).textContent);
  nextStop.hidden=false;
}
nextStop.onclick=()=>{travel(neighbor(active,1))};
// 首屏浮标既能指明画面可进入，也可用键盘直接选择。用户点选同一画卷则留在当前位置。
function write(i){
  if(i===shown)return;
  shown=i;
  const [a,b,label,link,secondary,target]=data[i];
  ink[0].textContent=a;ink[1].firstChild.nodeValue=b;
  actions[0].firstChild.nodeValue=label;actions[0].setAttribute('href',link);
  actions[1].firstChild.nodeValue=secondary;actions[1].setAttribute('href',target);
  cover.dataset.scene=i;
  dock(i);
  button.setAttribute('aria-label','下一景，'+tabFor(neighbor(i,1)).textContent);
  tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',String(i===order[j])));
}
// 三对场景分别沿山谷、潮线、岬角交接。遮罩按手势的绝对进度重建，手指逆行时原路退回。
// 近处山脚与远处云层的交接错开，保留地平线作为参照。逆向时直接取同一遮罩的补集。
function reveal(pair,progress,reverse){
  const p=reverse?1-progress:progress;
  layer.save();layer.globalCompositeOperation=reverse?'destination-out':'destination-in';
  let mask;
  if(pair===1){
    // 江岸到山谷，薄云从右边的山坳缓慢漫过来。
    const cx=.81*w,cy=.56*h,range=Math.hypot(.83*w,.6*h);
    const r=range*1.42*p;
    mask=layer.createRadialGradient(cx,cy,Math.max(0,r-range*.42),cx,cy,Math.max(.1,r));
    mask.addColorStop(0,'rgba(255,255,255,'+ramp(0,.22,p)+')');mask.addColorStop(1,'#fff0');
  }else if(pair===3){
    // 山谷到海面，从水线向上下铺开。天色先定，随后浪花抵达岸边。
    const span=1.68*p;
    mask=layer.createLinearGradient(0,0,0,h);
    for(let j=0;j<=64;j++){
      const v=j/64;
      const age=span-Math.abs(v-.59)*(v<.59?1.86:2.76);
      const ripple=v>.59?.041*Math.sin((v-.59)*79-4*p):0;
      mask.addColorStop(v,'rgba(255,255,255,'+ramp(.05,.50,age+ripple)+')');
    }
  }else{
    // 海岸回到江面，沿山脊斜切，远山留下更长的雾尾。
    const edge=1.9*p-.45;
    mask=layer.createLinearGradient(w*(edge-.33),h*.56,w*(edge+.33),h*.56+.12*w);
    mask.addColorStop(0,'#fff');mask.addColorStop(.5,'#ffffff99');mask.addColorStop(1,'#fff0');
  }
  layer.fillStyle=mask;layer.fillRect(0,0,w,h);layer.restore();
}
function sun(i,x,y,r,alpha){
  const [,,cx,cy,s]=views[i];
  g.save();g.globalAlpha=alpha;
  circle(g,x,y,r,i===1?'#df6836':'#ff6726');g.clip();
  if(feathers[i])g.drawImage(images[i],cx-s,cy-s,s*2,s*2,x-r,y-r,r*2,r*2);
  g.restore();
}
function paint(){
  if(!ready||!w||!h)return;
  const small=innerWidth<=620;
  const a=trip?trip.from:active,b=trip?trip.to:active,d=trip?trip.sign:1;
  const p=trip?clamp(trip.p):0;
  const u=ramp(.02,.99,p),z=Math.sin(pi*u)**2;
  const from=frame(a,w,h,small),to=frame(b,w,h,small);
  // 海岸到江面沿船边通过。另两条路的物理进度统一定义为水面 0、山顶 1，
  // 这让下山和上山在相同地点看到相同的景物，画卷排序变化也不会倒置地理关系。
  const pair=a+b,forward=pair===3?a===2:b===0;
  const route=forward?p:1-p;
  const arrival=pair===3?ramp(.12,.86,route):ramp(.28,.94,route);
  const phase=forward?arrival:1-arrival;
  const x=mix(from.x,to.x,phase),y=mix(from.y,to.y,phase),r=mix(from.r,to.r,phase);
  const revealTime=pair===3?ramp(.25,.81,route):ramp(.43,.914,route);
  const blend=forward?revealTime:1-revealTime;
  const show=p<.5?a:b;
  // 窄屏上半部独立于画布，随山谷的色温连续过渡，避免更换标题时整块跳色。
  if(small)cover.style.setProperty('--valley',String(mix(+(a===1),+(b===1),u)));
  cover.style.setProperty('--crossing',String(ramp(.22,.44,p)*(1-ramp(.54,.77,p))));
  cover.classList.toggle('in-transit',!!trip);
  write(show);
  // 岸边的章节与手势共用同一进度。两边都在交接点隐去，反向拖回时不再重播入场动画。
  // 只处理紧贴封面的部分，避免长篇计划跟着位移或额外占用整页合成层。
  if(trip && visible && !reduce.matches){
    const light=ramp(0,.145,Math.abs(p-.5));
    main.style.setProperty('--shore-light',String(light));
    main.style.setProperty('--shore-rise',((p<.5?-1:1)*(1-light)*13)+'px');
  }else if(main.style.getPropertyValue('--shore-light')){
    main.style.removeProperty('--shore-light');
    main.style.removeProperty('--shore-rise');
  }
  nextStop.inert=!!trip;
  const slider=line.querySelector('i');
  slider.style.transform='translateX('+mix(tabFor(a).offsetLeft,tabFor(b).offsetLeft,u)+'px)';
  slider.style.width=mix(tabFor(a).offsetWidth,tabFor(b).offsetWidth,u)+'px';
  [...ink,$('.cover-links')].forEach((el,n)=>{
    // 两行标题与入口依次交接。反向拖动也只在文字完全透明时换行，避免半透明硬切。
    const leaving=p<.5;
    const fade=small
      ?(leaving?ramp(.335+n*.019,.494,p):1-ramp(.505+n*.014,.65+n*.023,p))
      :(leaving?ramp(.205+.018*n,.421+.013*n,p):1-ramp((pair===3?.57:.617)+.017*n,.81+.029*n,p));
    el.style.opacity=1-fade;
    if(n===2)el.inert=fade>.84;
    el.style.transform='translateY('+(leaving?-d:d)*fade*(small?3:6)+'px)';
  });
  // 大屏幕左边留出排版空间。超宽屏下日轮附近的天空优先留在画框内。
  g.fillStyle=night?'#162c45':'#ffe8c8';g.fillRect(0,0,w,h);
  function draw(c,i){
    const {x,y,r}=frame(i,w,h,small);
    const [iw,ih,cx,cy,radius]=views[i],s=r/radius;
    c.save();c.translate(x-cx*s,y-cy*s);c.scale(s,s);
    if(feathers[i]){
      c.drawImage(images[i],0,0,iw,ih);clearSky(c,i);
      const patch=skyWindows[i];
      c.drawImage(patch,cx-patch.width/2,cy-patch.height/2);
    }else{
      // 弱网下也保留同一太阳和山脊，链接在图片到达之前就能操作。
      const wash=c.createLinearGradient(0,0,0,ih);
      wash.addColorStop(0,i===1?'#e3efec':'#ffdfad');wash.addColorStop(.74,'#fdf1d5');wash.addColorStop(1,'#86b4ab');
      c.fillStyle=wash;c.fillRect(0,0,iw,ih);
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(0,ih);
        for(let k=0;k<=120;k++){
          const a=k/120;
          c.lineTo(iw*a,ih*(.68+j*.093+.081*Math.cos(a*14+i+j)+.039*Math.sin(a*47+j*3)-.16*a*a));
        }
        c.lineTo(iw,ih);c.closePath();c.fillStyle=['#afc7ba','#80a6a0','#48797b'][j];c.fill();
      }
    }
    c.restore();
  }
  if(blend<1)draw(g,a);
  if(blend===1)draw(g,b);
  else if(blend>0){
    layer.clearRect(0,0,w,h);draw(layer,b);
    reveal(pair,blend,a>b);
    g.drawImage(transfer,0,0,w,h);
  }
  if(darkness<1){
    sun(a,x,y,r,1);
    if(blend>0)sun(b,x,y,r,a+b===1?ramp(0,.64,blend):a+b===3?ramp(.25,1,blend):blend);
  }
  if(darkness>0){
    g.save();
    g.globalAlpha=darkness;
    g.globalCompositeOperation='color';
    g.fillStyle='#173b60';g.fillRect(0,0,w,h);
    g.globalCompositeOperation='source-over';
    const shade=g.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#06192ded');shade.addColorStop(.47,'#0b2a49bd');shade.addColorStop(1,'#04243b73');
    g.fillStyle=shade;g.fillRect(0,0,w,h);g.restore();
    g.save();g.globalAlpha=darkness;
    glow(g,x,y,r*2.4,'#fff7dba6','#f7e1ad00');
    const moon=g.createRadialGradient(x-r*.3,y-r*.36,r*.2,x,y,r*1.06);
    moon.addColorStop(0,'#fffbe0');moon.addColorStop(.86,'#f8e5b4');moon.addColorStop(1,'#efd197');
    circle(g,x,y,r*1.03,moon);
    g.save();g.clip();
    for(let j=0;j<65;j++){
      const k=random(j)*tau,l=r*Math.sqrt(random(j+65));
      circle(g,x+l*Math.cos(k),y+l*Math.sin(k),r*(.018+.114*random(410+j)),'#8063450b');
    }
    g.restore();g.restore();
  }
  still={x,y,r,z,u,i:show,d,p,pair:a+b,route,base:show===a?from:to};
}
// 山谷原画上使用自己的地形坐标。近水的波峰更宽，沿河道向画面前端展开；
// 雾层在不同山腰上独立平移。雾的噪声纹理只在需要时生成一次，逐帧复用。
let driftX=0,driftY=0,aimX=0,aimY=0;
const fogBank=new Map();
function vapour(dark){
  if(fogBank.has(dark))return fogBank.get(dark);
  const tile=document.createElement('canvas');tile.width=540;tile.height=90;
  const c=tile.getContext('2d');
  for(let i=1;i<270;i++){
    const x=random(71+i), radius=24+60*random(i+33);
    c.save();c.translate(540*x,44+13*sinus(x*13)+24*(random(i+108)-.5));
    c.scale(1,.16+random(i+64)*.27);
    c.globalAlpha=.024+.077*random(i+181);
    glow(c,0,0,radius,dark?'#abd2ea':'#fffae8',dark?'#aac9ec00':'#fff9e500');c.restore();
  }
  // 羽化雾带边缘，尤其在深色山谷中避免平移时出现明显的矩形接缝。
  c.globalCompositeOperation='destination-in';
  for(const direction of [[540,0],[0,90]]){
    const edge=c.createLinearGradient(0,0,...direction);
    edge.addColorStop(0,'transparent');edge.addColorStop(.18,'black');
    edge.addColorStop(.82,'black');edge.addColorStop(1,'transparent');
    c.fillStyle=edge;c.fillRect(0,0,540,90);
  }
  fogBank.set(dark,tile);return tile;
}
const sinus=Math.sin;
function valley(c,t,base,alpha){
  const scale=base.r/53.5;
  const scroll=clamp(-cover.getBoundingClientRect().top/Math.max(h,1));
  const arrival=reduce.matches?0:Math.pow(1-clamp(t/2.4),3);
  c.save();c.translate(base.x-674.5*scale,base.y-97.5*scale);c.scale(scale,scale);
  const mist=vapour(night);
  for(const [k,cx,cy,span,rate] of [[0,675,236,303,1],[1,512,272,351,-1],[2,410,320,372,1]]){
    const d=rate*(sinus(t*(.24+.048*k)+k*2.7)*(34+k*15)+driftX*(9+11*k)+arrival*91);
    c.globalAlpha=(.58+arrival*.4)*alpha;
    c.drawImage(mist,cx+d-span*.5,cy-16+6*sinus(t*.36+k)+driftY*(3+k*3)-scroll*17,span,32+10*k);
  }
  // 俯视河谷两条岸线，滑动的亮片限定在水道内。
  const banks=[[276,545,561],[285,530,568],[292,544,590],[300,502,547],[307,488,527],[314,508,552],[322,531,580],[330,554,607],[336,550,626],[344,524,593],[352,463,594],[361,439,564],[373,454,540],[385,470,531]];
  for(let n=0;n<96;n++){
    const z=(random(n+332)+t*(.049+random(n+22)*.03))%1;
    const pos=z*(banks.length-1),j=Math.floor(pos),u=pos-j;
    const lerp=k=>mix(banks[j][k],banks[j+1][k],u);
    const x=mix(lerp(1),lerp(2),random(n+52)),y=lerp(0);
    c.globalAlpha=alpha*.89*(.5+.5*sinus(t*3.4+n*17))**2*sinus(z*pi);
    c.fillStyle=night?'#dcf3ff':(n%4?'#fffef1':'#d69449');c.fillRect(x,y,2+z*random(n+5)*9,.6+z*.94);
  }
  // 观测站的信号从馈源向山口传播。与飞鸟和反光共用时钟，换景时主动退出。
  c.save();c.translate(803,119);c.rotate(-2.33);
  for(let j=0;j<3;j++){
    const p=(t*.18+j*.13)%1;
    if(p>.65)continue;
    c.globalAlpha=alpha*.78*sinus(pi*p/.65);
    c.lineWidth=1.15-p*.68;c.strokeStyle=night?'#ffdfaa':'#a64a28';
    c.beginPath();c.arc(0,0,9+p*115,-.405,.405);c.stroke();
  }
  c.restore();
  // 右侧山石与松枝是单独的近景遮挡面，只移动山线之下的原画，天空和日轮保持稳定。
  if(!night&&feathers[0]&&darkness===0&&alpha>.02){
    const sx=.018+driftX*.017+arrival*.068,sy=.035+driftY*.026+arrival*.105+scroll*.047;
    c.save();c.translate(-1021*sx,-385*sy);c.scale(1+sx,1+sy);c.globalAlpha=alpha;
    c.beginPath();c.moveTo(606,398);c.lineTo(626,368);c.lineTo(712,345);c.lineTo(765,295);
    c.lineTo(804,285);c.lineTo(849,282);c.lineTo(921,267);c.lineTo(971,276);c.lineTo(1021,257);
    c.lineTo(1021,400);c.closePath();c.clip();
    c.drawImage(images[0],0,0,1021,385);
    c.restore();
  }
  c.restore();
}
cover.addEventListener('pointermove',ev=>{
  if(ev.pointerType!=='mouse'||reduce.matches)return;
  const r=box.getBoundingClientRect();
  aimX=clamp((ev.clientX-r.left)/w)*2-1;aimY=clamp((ev.clientY-r.top)/h)*2-1;
});
cover.addEventListener('pointerleave',()=>{aimX=aimY=0});
function animate(t){
  if(!still)return;
  const {x,y,r,z,u,i,d,p,pair,route,base}=still;
  f.clearRect(0,0,w,h);
  driftX+=((trip||reduce.matches?0:aimX)-driftX)*.09;
  driftY+=((trip||reduce.matches?0:aimY)-driftY)*.09;
  if(i===0&&z<1)valley(f,t,base,1-ramp(.01,.64,z));
  ring+=((trip||reduce.matches?0:proximity)-ring)*.23;
  if(ring>.01){
    f.save();
    f.strokeStyle=night?'#fbebbd':'#ce5e2a';f.lineWidth=1.1;
    for(let n=0;n<2;n++){
      const phase=(t*.49+n/2)%1;
      f.globalAlpha=.58*ring*Math.sin(phase*pi);
      f.beginPath();f.arc(x,y,r*(1.05+.37*phase),0,tau);f.stroke();
    }
    f.restore();
  }
  if(night){
    for(let j=0;j<Math.round(w*.16);j++){
      const sx=w*random(j+28),sy=h*random(j+326)*.46;
      if((sx-x)**2+(sy-y)**2<(r*1.08)**2)continue;
      f.globalAlpha=(.4+.34*Math.sin(j+t*(1+random(j))))*(1-.78*z);
      circle(f,sx,sy,.45+random(j+62)*.86,'#fff9dd');
    }
    f.globalAlpha=1;
  }
  if(i===2&&z<1){
    const {x,y,r}=base;
    const [iw,ih,cx,cy,radius]=views[i],s=r/radius;
    f.save();f.translate(x-cx*s,y-cy*s);
    sea(f,iw*s,ih*s,t,true,night,0,1-ramp(.1,.87,z));f.restore();
  }
  if(i===1&&z<1){
    const {x,y,r}=base;
    const s=r/31,ox=x-493*s,oy=y-76*s;
    f.save();f.translate(ox,oy);f.scale(s,s);
    f.lineWidth=.86;
    for(let j=0;j<36;j++){
      const a=(random(70+j)+t*.11)%1;
      const cx=491+Math.sin(j*14)*a*122;
      f.strokeStyle=(j%2?'#fbf8d7':'#397f792e');
      f.globalAlpha=Math.sin(pi*a)*.77*(1-z);
      f.beginPath();f.moveTo(cx-10,228+41*a);f.lineTo(cx+10,228+41*a);f.stroke();
    }
    f.restore();
  }
  // 越过岸边时，近景云丝比天体移动得更快。在共同的圆心附近完成山线交接。
  if(z>0&&pair===1)mist(f,w,h,u,z,d,night);
  flock(f,w,h,t,night);
  if(trip&&!reduce.matches&&window.RiverPassage){
    // 先在已用完的遮罩画布内遮挡、叠合，再整层入雾，避免梁、栏杆和水反射互相透出。
    const alpha=ramp(0,pair===3?.29:.211,route)*(1-ramp(pair===3?.68:.885,1,route));
    if(alpha>0){
      if(alpha<1)layer.clearRect(0,0,w,h);
      window.RiverPassage.draw(alpha<1?layer:f,w,h,route,pair,night);
      if(alpha<1){
        f.save();f.globalAlpha=alpha;f.drawImage(transfer,0,0,w,h);f.restore();
      }
    }
  }
}
function mist(c,w,h,u,z,d,dark){
  c.save();
  for(let layer=0;layer<3;layer++){
    const depth=(layer+1)/3;
    const v=mix(.012,.14,depth),travel=(u-.5)*d*v;
    for(let j=0;j<23;j++){
      const sx=(random(41+j*5+layer)*2.2-.6-travel)*w;
      const sy=h*(.61+layer*.166+.107*Math.sin(j*4+u)-.13*z);
      const rw=w*(.115+.22*random(j)),rh=h*(.042+.096*random(j+7));
      c.globalAlpha=z*(.16+.12*depth);
      c.save();c.translate(sx,sy);c.scale(rw,rh);
      glow(c,0,0,1,dark?'#acc5d6ad':'#fff8dfef',dark?'#658cb500':'#fffbf400');c.restore();
    }
  }
  c.restore();
}

// 一次手势只控制一段旅程。中途反向时沿当前路径返回，不换图或清空天空。
function end(next){
  active=next;trip=null;rememberScene();paint();animate(now);
  if(queued!==null){
    const index=queued;queued=null;
    if(index!==active)travel(index);
  }
}
function leg(i,sign){
  return {from:active,to:i,p:0,sign,going:0};
}
// phase 是同一条路径的时间进度，velocity 是每毫秒推进的进度。
// 按钮完整换景时由投影曲线控制节奏，拖放时用三次插值接住松手速度。
// 若朝反方向点按，先用短切线消掉惯性。相位上限防止镜头越过端点再弹回。
function continueTo(goal,shortcut=false){
  const target=Number(goal),distance=Math.abs(target-trip.p);
  const duration=[0,3890,4060,3180][trip.from+trip.to];
  const drift=performance.now()-(trip.last||0);
  const speed=(trip.velocity||0)*(1-ramp(40,145,drift));
  const full=trip.p===0&&target===1;
  trip.going=target?1:-1;
  trip.last=performance.now();trip.elapsed=0;
  trip.origin=trip.p;
  trip.ms=Math.max(96,distance*duration*(shortcut?.72:1));
  const initial=speed*trip.going*trip.ms;
  const limit=Math.min(.105,(1-distance)*2);
  trip.slope=full?distance:Math.max(-limit,Math.min(1.65*distance,initial));
  trip.arrival=full?distance:Math.min(distance,trip.ms/duration)*ramp(.015,.28,distance);
  wake();
}
function travel(i){
  if(!ready)return;
  if(grab)grab=null;
  if(reduce.matches){queued=null;end(i);return}
  if(trip){
    if(i===trip.from||i===trip.to){
      queued=null;
      if(!trip.going||(trip.going===1)!==(i===trip.to))continueTo(i===trip.to);
      else end(i); // 再次选择正在前往的站点，直接抵达。
    }else{
      queued=i;
      const towards=trip.p>=.5;
      continueTo(towards,true);
    }
    return;
  }
  if(i===active)return;
  trip=leg(i,neighbor(active,1)===i?1:-1);
  continueTo(1);
}
function wake(){
  if(!raf&&!document.hidden&&(visible||coastVisible||trip))raf=requestAnimationFrame(tick);
}
function tick(ms){
  raf=0;
  if(document.hidden)return;
  const delta=ms-last;
  if(!trip?.going&&!grab?.claimed&&delta<1000/26){wake();return}
  now+=Math.min(.08,Math.max(0,delta*.001));last=ms;
  if(trip?.going){
    // 首次绘制、切后台造成的长帧只推进少量相位，避免直接跳过山线交接。
    trip.elapsed+=Math.max(0,Math.min(36,ms-trip.last));trip.last=ms;
    const k=clamp(trip.elapsed/trip.ms);
    const distance=trip.going>0?1-trip.origin:trip.origin;
    const a=trip.slope,b=3*distance-2*a-trip.arrival,c=a+trip.arrival-2*distance;
    trip.p=clamp(trip.origin+trip.going*k*(a+k*(b+k*c)));
    trip.velocity=trip.going*(a+k*(2*b+3*c*k))/trip.ms;
    if(k>=1)end(trip.going>0?trip.to:trip.from);
  }
  if(trip?.going||grab?.claimed)paint();
  if(visible||trip)animate(now);
  if(coastVisible)drawCoast(now);
  if(!reduce.matches)wake();
}
let swallow=false;
button.onclick=e=>{
  if(swallow&&e.detail){swallow=false;return}
  const pending=queued??(trip?(trip.going===-1?trip.from:trip.to):active);
  travel(neighbor(pending,1));
};
button.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  swallow=false;
  if(trip||!ready)return;
  grab={x:e.clientX,y:e.clientY,claimed:false};button.setPointerCapture(e.pointerId);
};
button.onpointerleave=()=>{proximity=0};
button.onpointermove=e=>{
  if(!grab||!e.isPrimary){
    if(still&&e.pointerType==='mouse'){
      const dist=Math.hypot(e.offsetX-still.x,e.offsetY-still.y);
      proximity=1-ramp(1,2.4,dist/still.r);
    }
    return;
  }
  const dx=grab.x-e.clientX,dy=e.clientY-grab.y;
  if(!grab.claimed){
    if(Math.abs(dy)>7&&Math.abs(dy)>Math.abs(dx)){grab=null;return}
    if(Math.abs(dx)<9)return;
    grab.claimed=swallow=true;
  }
  grab.dist=dx;
  if(reduce.matches)return;
  const sign=dx>=0?1:-1;
  if(!trip||trip.sign!==sign)trip=leg(neighbor(active,sign),sign);
  const instant=performance.now(),next=clamp(Math.abs(dx)/Math.min(w*.68,475));
  const dt=instant-trip.last;
  if(dt>0)trip.velocity=mix(trip.velocity||0,(next-trip.p)/dt,clamp(dt/32));
  trip.last=instant;trip.p=next;
  wake();
};
button.onpointerup=button.onpointercancel=e=>{
  if(!grab||!e.isPrimary)return;
  const complete=e.type==='pointerup'&&Math.abs(grab.dist)>Math.min(58,w*.13);
  const dir=grab.dist>0?1:-1;
  grab=null;
  if(trip)continueTo(complete);
  else if(complete)travel(neighbor(active,dir));
};
tabs.forEach((tab,i)=>{
  tab.onclick=()=>travel(order[i]);
  tab.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const idx=e.key==='Home'?0:e.key==='End'?2:mod(i+(e.key==='ArrowLeft'?-1:1));
    tabs[idx].focus({preventScroll:true});travel(order[idx]);
  };
});
function resize(){
  w=box.clientWidth;h=box.clientHeight;
  cw=coast.clientWidth;ch=coast.clientHeight;
  if(w&&h){g=fit(paper,w,h);f=fit(air,w,h);layer=fit(transfer,w,h);paint();animate(now)}
  if(cw&&ch){water=fit(waves,cw,ch);drawCoast(now)}
}
function clock(){
  const stamp=new Date(),minutes=stamp.getHours()*60+stamp.getMinutes();
  const shade=minutes<720?1-ramp(360,380,minutes):ramp(1060,1080,minutes);
  if(darkness!==shade){
    darkness=shade;night=shade>=.5;
    if(!reduce.matches)window.RiverPassage?.warm(night);
    cover.classList.toggle('night',night);
    paint();animate(now);
  }
}
clock();
setInterval(clock,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){clock();wake()}});
addEventListener('pageshow',clock);
reduce.addEventListener('change',()=>{
  if(trip){queued=null;end(trip.to)}
  wake();
});
const observer=new IntersectionObserver(rows=>{
  for(const row of rows){
    if(row.target===cover)visible=row.isIntersecting;
    else coastVisible=row.isIntersecting;
  }
  wake();
});
observer.observe(cover);observer.observe(coast);
const resizer=new ResizeObserver(resize);
resizer.observe(box);resizer.observe(coast);
// 三幅画独立就绪，不能让较远的目的地拖慢首屏，或因一张失效而丢掉所有操作。
ready=true;line.hidden=button.hidden=false;
resize();images[0].style.visibility='hidden';wake();
images.forEach((image,i)=>{
  function loaded(){
    if(feathers[i]||!image.naturalWidth)return;
    prepareSky(i);
    if(!reduce.matches&&w&&h&&!trip){
      layer.drawImage(image,0,0,w,h);
      if(!i)mist(layer,w,h,.5,.8,1,night);
      layer.clearRect(0,0,w,h);
    }
    if(shown===i||trip){paint();animate(now)}
    wake();
  }
  if(image.complete)loaded();
  else image.addEventListener('load',loaded,{once:true});
});
})();
