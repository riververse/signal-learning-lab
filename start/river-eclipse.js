/* 江河奔涌 · 日食。只负责画面和按键反馈，深浅色的唯一来源仍是各读本的本机偏好。
 * 日面固定在右，左边月球进入日面，星迹在全食前后显现。无视频、图片或网络依赖。 */
(()=>{
  'use strict';
  const tau=2*Math.PI,clamp=v=>Math.max(0,Math.min(1,v));
  const mix=(a,b,k)=>a+(b-a)*k;
  const smooth=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
  const color=(a,b,k)=>'rgb('+a.map((v,i)=>Math.round(mix(v,b[i],k))).join(',')+')';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // 同一片星空在反向操作时沿原轨道返回，避免逐帧重抽随机数导致闪烁。
  let seed=18232,moon;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stars=Array.from({length:112},()=>[rand(),rand(),rand()]);
  const trails=Array.from({length:720},()=>[rand(),rand()*tau,rand(),rand()]);

  /** 在单位球面生成静态月海、环形山和侧光。仅在第一次打开可见开关时计算一次。
   * 之后移动整颗月球，日食时用单独一层本影压暗纹理。 */
  function moonImage(){
    if(moon)return moon;
    moon=document.createElement('canvas');
    const n=moon.height=moon.width=144,g=moon.getContext('2d');
    const grid=Float32Array.from({length:16384},()=>rand()-.5);
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
      const a=(j&127)*128,b=((j+1)&127)*128,c=i&127,d=(i+1)&127;
      return mix(mix(grid[a+c],grid[a+d],u),mix(grid[b+c],grid[b+d],u),v);
    }
    const map=g.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=(x+.5)*2/n-1,b=(y+.5)*2/n-1,r=a*a+b*b;
      if(r>=1)continue;
      const z=Math.sqrt(1-r),u=4*a+z+9,v=4*b+z+13;
      const rough=noise(u,v)*.54+noise(u*2,v*2)*.28+noise(u*4,v*4)*.13+noise(u*9,v*9)*.13+rand()*.09;
      const light=smooth(.26,.79,a*.93+z*.24-b*.18);
      const albedo=147+47*z-13*b+rough*93-36*smooth(.08,.24,rough)*smooth(.75,.1,b);
      const value=albedo+light*81-24*smooth(.79,1,r);
      const i=(x+y*n)*4;
      map.data[i]=value+12*light;map.data[i+1]=value+4*light;map.data[i+2]=value+4-16*light;
      map.data[i+3]=255*clamp((1-r)*n/4);
    }
    g.putImageData(map,0,0);
    for(let i=0;i<86;i++){
      const a=rand()*tau,d=Math.sqrt(rand())*.85,x=72+Math.cos(a)*d*72,y=72+Math.sin(a)*d*72;
      const rad=.7+Math.pow(rand(),4)*6;
      g.beginPath();g.ellipse(x,y,rad*(1-d*.45),rad,a,0,tau);
      const shade=g.createLinearGradient(x-rad,y,x+rad,y);
      shade.addColorStop(0,'#ffffff50');shade.addColorStop(.55,'#4c48441c');shade.addColorStop(1,'#302b2938');
      g.fillStyle=shade;g.fill();g.lineWidth=.8;g.strokeStyle='#fff3';g.stroke();
    }
    return moon;
  }

  /** p 为月面从日间到全食的行程，flare 为本次动作产生的瞬时亮度。
   * 画布只覆盖设置顶部。星迹、天光和日冕共用日心，不对正文做截图、模糊或缩放。 */
  function draw(canvas,p,flare,angle,small){
    const g=canvas.getContext('2d');
    if(!g)return;
    const h=120,w=canvas.width*h/canvas.height,cx=w/2,cy=60;
    const r=small?39:31,run=r*2.48,sun=cx+run/2,mx=sun-run*(1-p);
    const night=smooth(.23,.995,p),day=1-night;
    g.setTransform(canvas.height/h,0,0,canvas.height/h,0,0);
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
    function disc(x,y,size,paint){
      g.beginPath();g.arc(x,y,size,0,tau);g.fillStyle=paint;g.fill();
    }
    function glow(x,y,size,stops){
      const ramp=g.createRadialGradient(x,y,0,x,y,size);
      stops.forEach(([at,tint])=>ramp.addColorStop(at,tint));
      g.fillStyle=ramp;g.fillRect(x-size,y-size,size*2,size*2);
    }
    const sky=g.createLinearGradient(0,h*.8,w,0);
    sky.addColorStop(0,color([225,233,255],[13,16,24],night));
    sky.addColorStop(.69,color([255,255,255],[19,23,33],night));
    sky.addColorStop(1,color([255,243,221],[10,13,19],night));
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    if(night>.001){
      g.fillStyle='#f5f8ff';
      for(const [x,y,intensity] of stars){
        g.globalAlpha=night*(.15+intensity*.63);
        g.fillRect(x*w,y*h,.48+.82*intensity,.48+.82*intensity);
      }
      g.globalAlpha=1;
    }
    // 凹槽的上沿比下沿暗。端点原地保留一圈背光，避免深色时只剩一块黑底。
    const edge=r+4;
    g.beginPath();g.arc(cx-run/2,cy,edge,Math.PI/2,Math.PI*1.5);
    g.arc(sun,cy,edge,-Math.PI/2,Math.PI/2);g.closePath();
    const bed=g.createLinearGradient(0,cy-edge,0,cy+edge);
    bed.addColorStop(0,color([185,182,178],[4,6,10],night));
    bed.addColorStop(.105,color([223,221,218],[7,9,14],night));
    bed.addColorStop(.73,color([237,235,231],[12,14,20],night));
    bed.addColorStop(1,color([255,254,252],[17,21,29],night));
    g.fillStyle=bed;g.fill();g.lineWidth=.8;g.strokeStyle=color([249,248,244],[24,27,35],night);g.stroke();
    g.globalAlpha=day*.83;
    glow(sun,cy,r*3.7,[[0,'#fff'],[.3,'#fffce8ed'],[.59,'#fffbeaa1'],[1,'#fffbea00']]);
    g.globalAlpha=1;
    if(flare>.01){
      g.globalAlpha=flare;
      glow(sun,cy,r*3,[[0,'#ffb453a0'],[.35,'#ff9b4d50'],[1,'#ff8b4900']]);
      // 由短弧线构成掠过日面的星迹。微型开关缩减数量，手机不做全屏粒子运算。
      g.lineCap='round';
      const count=small?136:trails.length;
      const dusk=['#f18b72','#fcbd68','#ed607e','#ec8962'];
      const dawn=['#afa5fe','#819cfb','#e0ceff','#9999db'];
      for(let i=0;i<count;i++){
        const [s,b,k,t]=trails[i],dist=r*(1.12+s*5.5);
        const a=b+angle*(1.28-.63*s)+s*.65;
        const x=sun+Math.cos(a)*dist,y=cy+Math.sin(a)*dist;
        if(x< -12||x>w+12||y< -12||y>h+12)continue;
        g.globalAlpha=flare*(.26+t*.7);
        g.strokeStyle=(k*.55+night*.45>.76?dawn:dusk)[i%4];g.lineWidth=.42+.68*t;
        g.beginPath();g.arc(sun,cy,dist,a,a+(.02+.077*k)*flare);g.stroke();
      }
    }
    g.globalAlpha=1;
    // 日面始终位于同一坐标。日偏食部分由月面真实遮挡，最后留一圈细亮边。
    const sunR=r*(.94+.076*night);
    g.globalAlpha=day;
    glow(sun,cy,r*1.65,[[0,'#fff8c6'],[.57,'#fff8b9ec'],[.69,'#ffdf8152'],[1,'#ffe79300']]);
    const disk=g.createRadialGradient(sun,cy,r*.1,sun,cy,sunR);
    disk.addColorStop(0,'#fffff4');disk.addColorStop(.8,'#fffedc');disk.addColorStop(1,color([255,237,131],[255,249,225],night));
    g.globalAlpha=1-.46*night+.46*night*flare;
    disc(sun,cy,sunR,disk);g.globalAlpha=1;
    if(night){
      g.globalAlpha=night*(.62+.38*flare);
      glow(sun,cy,r*1.82,[[0,'#fff'],[.545,'#fffef4ed'],[.575,'#fff7e158'],[.73,'#fffaec0d'],[1,'#fff9eb00']]);
      g.globalAlpha=1;
    }
    g.globalAlpha=day*.9;
    glow(mx-3,cy+5,r*1.36,[[0,'#13151686'],[.64,'#241d1c44'],[1,'#23171400']]);
    g.globalAlpha=1;
    disc(mx,cy,r,'#11141a');
    g.globalAlpha=1-.98*night;
    g.drawImage(moonImage(),mx-r,cy-r,2*r,2*r);
    g.globalAlpha=1;
    const surface=g.createLinearGradient(mx-r,cy,mx+r,cy);
    surface.addColorStop(0,'#14162238');surface.addColorStop(.56,'#15162100');
    surface.addColorStop(1,'rgba(255,249,224,'+day*.96+')');
    disc(mx,cy,r,surface);
    if(night>.7){
      g.globalAlpha=smooth(.7,1,night)*(.25+flare*.7);
      const a=-.82+angle*.22;
      glow(sun+Math.cos(a)*r,cy+Math.sin(a)*r,r*.39,[[0,'#fff'],[.17,'#fffbe8a6'],[1,'#ffedc300']]);
      g.globalAlpha=1;
    }
  }


  /**
   * 挂载真实按钮。toggle 接受用户请求的目标深浅色。调用方先更新偏好，再调用
   * sync(当前深色, 禁用动画, 用户操作)。自动换色、首次挂载不演出。
   * 设置面板隐藏时调用 settle，移除时调用 destroy，避免后台空转和遗留尺寸监听。
   */
  function attach(button,scope,toggle){
    const canvas=document.createElement('canvas'),small=button.id==='theme';
    if(!canvas.getContext('2d'))return;
    let target,position=0,velocity=0,burst=0,angle=0,frame=0,start=0,last=0,off=false;
    button.classList.add('river-eclipse');
    button.setAttribute('aria-label','夜间模式');
    canvas.setAttribute('aria-hidden','true');button.replaceChildren(canvas);
    function paint(){draw(canvas,position,burst,angle,small)}
    function size(){
      const w=button.clientWidth,h=button.clientHeight;
      if(!w||!h)return;
      const density=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
      canvas.width=Math.round(w*density);canvas.height=Math.round(h*density);
      paint();
    }
    function settle(){
      cancelAnimationFrame(frame);frame=0;
      position=target||0;velocity=burst=angle=0;
      scope.classList.remove('river-shifting');
      if(button.isConnected&&button.getClientRects().length)paint();
    }
    function tick(now){
      if(off||!button.isConnected||document.hidden||reduce.matches)return settle();
      const elapsed=now-start;
      // 临界阻尼的解析解按实际时间推进。中途反向沿用当前位置和速度，丢帧不追补动画。
      const dt=Math.max(0,now-last)/1000;last=now;
      const omega=target?11:9.5,delta=position-target,b=velocity+omega*delta;
      const decay=Math.exp(-omega*dt);
      position=clamp(target+(delta+b*dt)*decay);
      velocity=(velocity-omega*b*dt)*decay;
      angle+=(target?1:-1)*dt*1.65;
      const pulse=smooth(target?114:0,target?350:185,elapsed)*(1-smooth(390,1110,elapsed));
      burst=Math.max(pulse,burst*Math.exp(-dt*6.5));
      if(elapsed>=1120)return settle();
      paint();frame=requestAnimationFrame(tick);
    }
    function sync(dark,still=false,manual=false){
      const old=target;target=dark?1:0;
      button.setAttribute('aria-pressed',String(!!target));
      button.title=target?'切换到日间':'切换到夜间';
      if(still||reduce.matches||old===undefined||!manual){
        settle();return;
      }
      if(old===target)return;
      cancelAnimationFrame(frame);start=last=performance.now();
      scope.classList.add('river-shifting');
      frame=requestAnimationFrame(tick);
    }
    const resize=new ResizeObserver(size);resize.observe(button);
    const stopIfHidden=()=>{if(document.hidden&&frame)settle()};
    const change=()=>toggle(!target);
    button.addEventListener('click',change);
    document.addEventListener('visibilitychange',stopIfHidden);
    function destroy(){
      off=true;resize.disconnect();settle();
      button.removeEventListener('click',change);
      document.removeEventListener('visibilitychange',stopIfHidden);
    }
    return {sync,settle,destroy};
  }
  window.RiverEclipse=Object.freeze({attach});
})();

