/* 画卷里的三条水路。相机沿河向前走，物件在固定的世界坐标上，远山及天体由 panorama.js 管理。
 * 所有空间坐标都以一座桥的高度为单位。反向滑动使用同一条路径，绝不重置相机。
 * 这里的近裁面只切掉已经越过屏幕边缘的部分，避免过零点后投影翻面。 */
(() => {
'use strict';
const pi=Math.PI,TAU=2*pi;
const clamp=x=>Math.min(1,Math.max(0,x));
function ramp(a,b,p){const t=clamp((p-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t;
const seeds=Array.from({length:890},(_,i)=>{const v=Math.sin(137.66*i+2.246)*49605.732;return v-Math.floor(v)});
const pine=new Image();pine.src='pine-bank.webp';pine.decoding='async';
const rocks=new Image();rocks.src='rock-bank.webp';rocks.decoding='async';
const maps=new Map();
let moon;
function material(key,w,h,paint){
  if(maps.has(key))return maps.get(key);
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');paint(ctx);
  maps.set(key,canvas);return canvas;
}
function prepare(pair,dark){
  if(moon!==dark){maps.clear();moon=dark}
  if(pair===1&&window.RiverBridge)material('bridge',2000,1000,c=>window.RiverBridge(c,dark));
  if(pair===3&&window.RiverJunk)material('boat',1100,1100,c=>{
    c.scale(1.1,1.1);window.RiverJunk(c,'sails',dark);window.RiverJunk(c,'hull',dark);
  });
  if(pine.naturalWidth)material('pine',1200,800,c=>{
    c.drawImage(pine,0,0,1200,800);
    if(dark){c.globalCompositeOperation='source-atop';c.fillStyle='#061d33aa';c.fillRect(0,0,1200,800)}
  });
  if(rocks.naturalWidth)material('rocks',1344,528,c=>{
    c.drawImage(rocks,0,0,1344,528);
    if(dark){c.globalCompositeOperation='source-atop';c.fillStyle='#041a35b8';c.fillRect(0,0,1344,528)}
  });
  if(pair!==3)for(let j=0;j<3;j++){
    material('summit'+j,1800,640,c=>ridge(c,j,dark));
  }
  if(pair===2)material('lantern',140,250,lantern);
}
// 转场前在空闲时准备近景纹理，用户先点时也可以立即按需准备。
function warm(dark){
  const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,36));
  [1,2,3].forEach(i=>idle(()=>{if(moon===undefined||moon===dark)prepare(i,dark)}));
}
function poly(c,pts,color,stroke,width=1){
  c.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(!i)c.moveTo(x,y);else c.lineTo(x,y)}
  c.closePath();if(color){c.fillStyle=color;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function line(c,x,y,X,Y,tone,size){
  c.strokeStyle=tone;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function lantern(c){
  const glow=c.createRadialGradient(70,94,6,70,94,76);
  glow.addColorStop(0,'#fff4c8');glow.addColorStop(.46,'#ffa949');glow.addColorStop(.85,'#be4825');glow.addColorStop(1,'#772c1b');
  c.fillStyle=glow;c.beginPath();c.ellipse(70,96,62,72,0,0,TAU);c.fill();
  for(let i=0;i<9;i++){
    c.beginPath();c.ellipse(70,96,Math.abs(Math.cos(pi*i/9))*61,72,0,0,TAU);c.strokeStyle='#7733224d';c.lineWidth=1.4;c.stroke();
  }
  for(const y of [25,155]){c.fillStyle='#382021';c.fillRect(43,y,54,12);c.fillStyle='#dfb06c';c.fillRect(45,y+9,50,2)}
  line(c,70,0,70,25,'#3c2423',4);
  for(let i=-4;i<=4;i++)line(c,70,167,70+2*i,233+seeds[40+i]*12,i%2?'#a23714':'#d65924',2);
  c.fillStyle='#d8ab6a';c.fillRect(63,184,14,9);
}
// 只在首次进入或昼夜变更时画三张透明山脊。远岭用细的水墨皴线，近岭
// 保留松林的剪影。每条山脊有完整轮廓，实景过渡时只需改变各自的投影位置。
function ridge(c,j,dark){
  const points=[
    [.57,.5,.56,.44,.46,.41,.37,.42,.28,.34,.19,.28,.33,.24,.34,.31,.42,.32,.27,.33,.22,.36,.43,.47,.36],
    [.65,.59,.6,.53,.46,.55,.5,.46,.38,.42,.47,.51,.45,.39,.33,.38,.23,.14,.28,.34,.32,.42,.43,.38,.36],
    [.69,.61,.54,.6,.64,.53,.56,.58,.5,.42,.47,.56,.58,.67,.71,.69,.62,.56,.54,.46,.47,.34,.39,.29,.24]
  ][j];
  const tone=(dark?[
    ['#45617c','#647d8d','#bfcdcc'],['#213d54','#456679','#799091'],['#112c3b','#203e51','#395a6b']
  ]:[
    ['#91a9a6','#ced2bc','#fff0cf'],['#467174','#7c9d97','#ebe6c7'],['#20494a','#3d6963','#87a094']
  ])[j];
  const pick=n=>seeds[(n+79*j)%seeds.length];
  const crest=x=>{
    const i=Math.min(23,Math.floor(x/75));
    const t=x/75-i;
    return 640*mix(points[i],points[i+1],t)+8*Math.sin(.089*x+j)+3*Math.sin(.31*x)+4*Math.sin(.16*x+j)+8*pick(x);
  };
  const path=new Path2D();
  path.moveTo(0,640);
  for(let x=0;x<=1800;x++)path.lineTo(x,crest(x));
  path.lineTo(1800,640);path.closePath();
  const ink=c.createLinearGradient(0,92,0,567);
  ink.addColorStop(0,tone[0]);ink.addColorStop(.52,tone[1]);ink.addColorStop(1,tone[2]);
  c.fillStyle=ink;c.fill(path);
  c.save();c.clip(path);
  // 岩面顺山势向山谷落笔，坡脚淡入云气。
  for(let x=0;x<=1800;x+=2){
    const y=crest(x),side=crest(Math.max(0,x-17))>y?-1:1;
    const dx=(32+pick(x+79)*87)*side,dy=25+pick(x+3)*169;
    c.globalAlpha=.05+.16*pick(x+66);
    poly(c,[[x,y-6],[x+dx*.46,y+dy*.35],[x+dx,y+dy],[x+dx*.28,y+dy*.42]],
      side>0?tone[0]:tone[2]);
  }
  for(let i=0;i<6200;i++){
    const x=pick(i)*1800,y=pick(i*3+48)*642;
    c.fillStyle=i%2?tone[0]:tone[2];c.globalAlpha=.11;c.fillRect(x,y,2,1);
  }
  c.restore();
  if(!j)return;
  for(let x=0;x<1800;x+=3){
    const y=crest(x)+5,l=(j===1?14:31)*(.21+.98*pick(x+5))*(.62+.36*Math.sin(x*.058));
    const shade=tone[0];
    c.globalAlpha=.6+.32*pick(x+17);
    line(c,x,y,x,y-l,shade,1);
    for(let i=0;i<4;i++){
      const t=i*.18,b=x+1.3*Math.cos(x+i);
      poly(c,[[b,y-l*(1-t)],[x-l*(.07+.21*t),y-l*(.74-t)],[x+l*(.09+.19*t),y-l*(.72-t)]],shade);
    }
  }
}
// 岸边、山腰、山顶依次露出。相机抬高时近松先落到视野下方，远山
// 后退得更慢。两条路径取不同的山口，正反向都使用同一套地形坐标。
function foothills(v,lane,land){
  const {c,w,h}=v;
  const rise=ramp(.23,.565,land),climb=ramp(.55,.995,land);
  if(!rise||land>=1)return;
  const dir=lane===1?1:-1;
  for(let j=0;j<3;j++){
    const appear=ramp(.21+j*.073,.49+j*.057,land);
    const sink=ramp(.59-j*.018,.995-j*.014,land);
    const alpha=appear*(1-ramp(.79+j*.035,.995,land));
    if(!alpha)continue;
    const width=Math.max(w*1.28,h*2.79),height=h*(1.13+j*.055);
    const pan=dir*(.017+j*.026)*(1-2*climb);
    const x=w*(w/h<2?.54:.606)-width*(.576+pan);
    const y=h*(.33*(1-rise)+.01*j+sink*(.41+j*.205));
    c.save();c.globalAlpha=alpha;
    c.drawImage(maps.get('summit'+j),x,y,width,height);
    c.restore();
  }
  // 靠近镜头的石岸分开滑向两侧，视线越过松梢才看到山上的天线。
  const edge=maps.get('rocks'),tree=maps.get('pine');
  const near=ramp(.42,.64,land)*(1-ramp(.82,.98,land));
  if(!edge||!near)return;
  for(const side of [-1,1]){
    const face=side===dir;
    const b=Math.max(h*1.48,w*.585)*(face?1:.83);
    const x=w*(w/h<2?.54:.59)+side*b*(.1+.37*climb);
    const y=h*(1.03+.36*climb+.21*(1-rise));
    c.save();c.globalAlpha=near;c.translate(x,y);c.scale(side,1);
    c.drawImage(edge,-b*.09,-b*.414,b*1.11,b*.47);
    if(face&&tree)c.drawImage(tree,b*.19,-b*.43,b*.71,b*.47);
    c.restore();
  }
}
// 相机按可见尺寸分配路程。远处按比例接近，经过桥洞、船头与廊柱时
// 逐渐放慢世界坐标里的速度。穿过零点时保留有限速度，反向拖动也走原路。
// 中心取视线最贴近主体的位置，半径决定这段慢行的宽度。
const tracks=[null,[.16,.52,-1.05],[-.05,.81,-1.22],[.34,.46,-1.05]]
  .map(t=>t&&[t[0],t[1],Math.asinh((6.5-t[0])/t[1]),Math.asinh((t[2]-t[0])/t[1])]);
function scene(c,w,h,p,pair,dark){
  const q=p-(pair===2?.055:.18)*Math.sin(TAU*p)/TAU;
  const narrow=w/h<2;
  const lens=Math.min(h*1.08,w*.59);
  const [center,radius,start,end]=tracks[pair];
  const depth=center+radius*Math.sinh(mix(start,end,q));
  // 绕开船首时向左让出航道，进桥与走廊时对准洞口。横移不在近景前骤然换向。
  const steer=pair===3?-.088*Math.sin(pi*ramp(.05,.9,p)):.033*Math.sin(pi*ramp(.02,.83,p));
  const cx=w*(narrow?.544:.613)+h*steer;
  const cy=h*mix(.666,pair===2?.481:.557,ramp(0,.44,p))+h*.058*ramp(.72,1,p);
  const eye=pair===2?.302:.278+.047*(1-ramp(.1,.59,p));
  const D=z=>Math.max(.065,depth+z);
  const S=z=>lens/D(z);
  function at(x,y,z){const s=S(z);return [cx+x*s,cy+(eye-y)*s]}
  return {c,w,h,q,p,dark,cx,cy,lens,eye,depth,at,S};
}
function river(v,lane){
  const {c,w,h,cy,dark,at,S,depth,p}=v;
  const low=cy+h*.012;
  const col=c.createLinearGradient(0,cy,0,h);
  const stops=dark?['#76979600','#5c818d9a','#254f67ef','#0d3048']:lane===3?
    ['#f0edc700','#f5e6b697','#81b5acee','#24666b']:['#f4eace00','#cedbbcc7','#6ea6a0e8','#26585a'];
  [0,.13,.46,1].forEach((x,i)=>col.addColorStop(x,stops[i]));
  c.save();
  c.fillStyle=col;c.fillRect(0,low,w,h-low);
  // 倒影、波峰和岸边的泡沫固定在水面各自的深度，越靠近观察点越快掠过。
  for(let i=0;i<215;i++){
    const z=seeds[i]*11-1;
    if(z+depth<.18)continue;
    const distance=S(z),x=(seeds[i+215]-.5)*(i%3?1.12:5.8);
    const [X,Y]=at(x,0,z);
    if(X<-80||X>w+80||Y>h+5)continue;
    const swell=Math.sin(TAU*(seeds[i+430]+1.6*p));
    const span=distance*(.01+seeds[i+430]*.13)*(1+.14*swell);
    c.globalAlpha=clamp((Y-cy)/(.12*h))*(.08+.58*seeds[652+i])*(.87+.13*swell);
    line(c,X-span,Y,X+span,Y+(i%3-1)*.5,Math.abs(x)<.16?(dark?'#c8e4ed':'#fff5bd'):i%2?'#f5f6dc':'#1d6468',.45+Math.min(2,distance*.0028));
  }
  c.restore();
}
// 只剪裁视口内的材质，靠近桥洞时不为巨大的画外像素分配临时位图。
function panel(c,bitmap,x,y,width,height,viewW,viewH){
  if(!bitmap)return;
  const u=Math.max(0,-x/width),v=Math.max(0,-y/height);
  const right=Math.min(1,(viewW-x)/width),bottom=Math.min(1,(viewH-y)/height);
  if(right<=u||bottom<=v)return;
  c.drawImage(bitmap,u*bitmap.width,v*bitmap.height,(right-u)*bitmap.width,(bottom-v)*bitmap.height,x+width*u,y+height*v,width*(right-u),height*(bottom-v));
}
function bank(v,side,z,offset,size,opacity=1){
  const {c,w,h,depth,at,S,dark}=v;
  if(depth+z<.085)return;
  const [x,y]=at(side*offset,0,z),b=S(z)*size;
  if(x<-b*1.46||x>w+b*1.46||y>h+b*1.2)return;
  c.save();
  c.globalAlpha=opacity;
  c.translate(x,y);c.scale(side*b,b);
  const tree=maps.get('pine'),cliff=maps.get('rocks');
  const pineSide=(side===1&&z<0)||(side===-1&&z===.44);
  // 各岸衔接在画内的最后一块岩石上，交接处只接低处的山脚，保留天际线。
  function coast(){
    if(cliff){
      const span=2.2,sy=pineSide?.52:.82;
      c.drawImage(cliff,pineSide?.39:0,-sy*.91,span,sy);
      // 后方岩岸向外接续，错开高度，避免同一块岩石在接缝处镜面对称。
      for(let n=1;n<=3;n++){
        const u=.98+.58*seeds[31+n];
        const dy=sy*(1.11+.26*seeds[78+n]);
        c.drawImage(cliff,(pineSide?.39:0)+n*1.23,-dy*.91,span*u,dy);
      }
    }
    if(tree&&pineSide)c.drawImage(tree,0,-.972,1.5,1);
  }
  coast();
  if(y<h){
    c.globalAlpha=.24*opacity;c.scale(1,-.44);coast();
  }
  c.restore();
}
function vessel(v){
  const {c,w,h,p,at,S,depth,dark}=v;
  const boat=maps.get('boat');
  if(!boat||depth<.06)return;
  const b=S(0)*1.12;
  // 船与倒影共用吃水线。起伏只随行程改变，停下拖动时船不会自己漂离。
  const tide=.005*Math.sin(TAU*(p*1.65-.25));
  const [x,y]=at(.432+.29*ramp(.25,.80,p),tide,0);
  if(x-b*.5>w)return;
  c.save();
  // 船身掠过右舷。倒影分成若干水带，行程决定涟漪的位置。
  if(y<h){
    c.save();c.globalAlpha=.35;
    const delta=Math.max(2,h/165);
    for(let i=0;i<45&&y+i*delta<h;i++){
      const sy=.965-(i+1)*delta*1.6/b;
      if(sy<0)break;
      c.drawImage(boat,0,sy*boat.height,boat.width,delta*1.6/b*boat.height,
        x-b/2+Math.sin(i*2-p*12)*delta*1.5,y+i*delta,b,delta+.3);
    }
    c.restore();
    line(c,x-.42*b,y,x+.41*b,y,dark?'#6fa0ab':'#fcf1cd',1.2);
  }
  panel(c,boat,x-b/2,y-b*.964,b,b,w,h);
  c.restore();
}
// 桥的内筒由两条半圆截面沿水路拉出。分段砖缝向消失点收束，近拱先离开，远拱后离开。
function bridge(v){
  const {c,w,h,at,S,cx,dark,depth}=v;
  const wall=.43,stone=maps.get('bridge');
  if(!stone||depth+wall<.075)return;
  c.save();
  const point=(i,z)=>{
    const angle=pi*i/36;
    return at(.46*Math.cos(angle),i<0||i>36?0:.1+.46*Math.sin(angle),z);
  };
  const under=dark?['#0a1824','#1a2c39','#273c48']:['#172c2e','#344640','#68715c'];
  const s=S(0),far=S(wall),bottom=at(0,0,0)[1];
  if(bottom<h){
    c.save();c.globalAlpha=.23;
    c.translate(cx,bottom-1);c.scale(1,-.56);c.drawImage(stone,-s,-s,2*s,s);c.restore();
  }
  // 先画另一侧的拱沿，再沿深度细分内壁。整个水道自始至终开口。
  for(let i=-1;i<=36;i++){
    const a=point(i,wall),b=point(i+1,wall);
    const shade=c.createLinearGradient(...a,...point(i,0));
    shade.addColorStop(0,under[2]);shade.addColorStop(.23,under[1]);shade.addColorStop(1,under[0]);
    poly(c,[a,b,point(i+1,0),point(i,0)],shade,under[1],1);
    if(i%2)line(c,...a,...point(i,0),dark?'#13222b':'#1729329c',Math.max(.8,far*.002));
    if(i>=0&&i<36){
      for(const z of [.09,.22,.35]){
        if(depth+z<.06)continue;
        line(c,...point(i,z),...point(i+1,z),'#0a1b223f',Math.max(.7,S(z)*.002));
      }
    }
    line(c,...a,...b,dark?'#508194':'#e6c78c',Math.max(.8,far*.003));
  }
  if(depth>0){
    panel(c,stone,cx-s,bottom-s,s*2,s,w,h);
    // 起拱处嵌进山石。切片延伸石砌桥台，避免窄屏上露出空缝。
    for(const side of [-1,1]){
      c.save();c.translate(cx+side*s*.991,bottom);c.scale(side,1);
      c.drawImage(stone,1970,620,26,380,-1,-.38*s,.14*s+1,.38*s);c.restore();
    }
  }
  c.restore();
}
// 木廊的地板、挑檐、柱脚和挂灯共享同一透视投影，各排廊柱按真实前后次序遮挡。
function gallery(v){
  const {c,w,h,at,S,depth,dark,p}=v;
  const near=-.69,far=.65,walk=Math.min(near,-depth+.13);
  if(depth+far<.07)return;
  const wood=dark?'#111f2b':'#2a302e',sunny=dark?'#664637':'#825439';
  const gold=dark?'#c07847':'#d49656';
  const beam=dark?'#1c2930':'#51382b';
  const step=.44;
  c.save();
  // 以两侧有限长的栈道和回廊代替贴在屏幕上的门框，柱子后面一直看得见下一景。
  for(let k=-10;k<10;k++){
    const x=k*.106;
    poly(c,[at(x,0,walk),at(x+.106,0,walk),at(x+.106,0,far),at(x,0,far)],
      dark?['#253846','#354852','#2c3a41'][(k+12)%3]:['#906643','#a3754c','#835a3d'][(k+12)%3],wood,.7);
    line(c,...at(x+.009,0,walk),...at(x+.009,0,far),'#ffdfa654',.86);
  }
  for(let n=0;n<36;n++)line(c,...at(-1,0,far-n*.22),...at(1,0,far-n*.22),'#301e1977',1);
  // 透过廊檐投在板面上的斜日影。
  for(let k=0;k<3;k++){
    const z=far-.48*k;
    if(depth+z>.065)poly(c,[at(-1,0,z),at(1,0,z-.15),at(1,0,z-.23),at(-1,0,z-.08)],'#0c171d60');
  }
  poly(c,[at(-1.1,.76,near),at(1.1,.76,near),at(1.1,.76,far),at(-1.1,.76,far)],wood);
  for(let i=-11;i<=11;i++){
    line(c,...at(i*.09,.76,near),...at(i*.09,.76,far),beam,Math.max(1,S(far)*.009));
  }
  for(let side of [-1,1]){
    const x=side*.56;
    for(const [lo,hi] of [[.12,.148],[.04,.057],[.704,.758]]){
      poly(c,[at(x,lo,near),at(x,hi,near),at(x,hi,far),at(x,lo,far)],beam,wood,1.3);
      line(c,...at(x,hi,near),...at(x,hi,far),gold,1);
    }
    for(let j=0;j<16;j++){
      const z=far-.088*j;
      if(z+depth<=.065)continue;
      line(c,...at(x,.052,z),...at(x,.12,z),wood,S(z)*.019);
    }
  }
  for(let i=0;i<=3;i++){
    const z=far-step*i;
    if(depth+z<.074)continue;
    const s=S(z),[X,Y]=at(0,0,z);
    if(s>Math.max(w*2.2,h*3.6))continue;
    c.save();c.translate(X,Y);c.scale(s,s);
    const rect=(x,y,width,height,color)=>{c.fillStyle=color;c.fillRect(x,y,width,height)};
    rect(-1.05,-.813,2.1,.128,wood);
    rect(-1.06,-.752,2.12,.019,sunny);
    rect(-1.05,-.704,2.1,.005,gold);
    for(let side of [-1,1]){
      c.save();c.scale(side,1);
      const tone=c.createLinearGradient(.495,0,.63,0);
      tone.addColorStop(0,gold);tone.addColorStop(.055,sunny);tone.addColorStop(.61,beam);tone.addColorStop(1,wood);
      rect(.5,-.723,.126,.72,tone);rect(.48,-.07,.162,.07,wood);
      rect(.476,-.076,.17,.012,sunny);rect(.482,-.633,.16,.019,sunny);
      rect(.458,-.684,.22,.04,beam);rect(.443,-.663,.24,.007,gold);
      // 斜撑和回纹格栅。
      poly(c,[[.28,-.685],[.5,-.468],[.5,-.517],[.33,-.685]],wood);
      for(let k=0;k<4;k++){
        const y=-.667+.04*k;
        rect(.35+k*.04,y,.15-k*.04,.009,sunny);
        rect(.349+k*.04,-.68,.01,.02+.04*k,wood);
      }
      if((side===1&&i===1)||(side===-1&&i===2)){
        // 悬点跟随横梁，两盏灯只做小角度摆动，透视放大不会放大摆角。
        c.translate(.39,-.61);c.rotate(.052*Math.sin(TAU*p*1.34+i*1.8));c.translate(-.39,.61);
        const halo=c.createRadialGradient(.39,-.49,.013,.39,-.49,.166);
        halo.addColorStop(0,'#ffb74dbf');halo.addColorStop(1,'#ffa33800');
        rect(.22,-.65,.34,.34,halo);
        line(c,.39,-.61,.39,-.55,sunny,.004);
        c.drawImage(maps.get('lantern'),.337,-.566,.097,.171);
      }
      c.restore();
    }
    if(i===3){
      // 门廊第一道飞檐。进门后它会最先滑出上边缘，厅内的梁和灯仍在镜头前方。
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.beginPath();c.moveTo(-.002,-.75);c.lineTo(-.002,-1.05);
        c.bezierCurveTo(.55,-1.03,.91,-.77,1.26,-.97);
        c.bezierCurveTo(1.14,-.77,.81,-.748,.61,-.75);c.closePath();
        c.fillStyle=dark?'#131e29':'#244544';c.fill();
        c.strokeStyle=gold;c.lineWidth=.005;c.stroke();
        for(let j=0;j<22;j++){
          const u=j/22;
          line(c,.93*u,-1.02+.149*u,1.11*u,-.764-.098*u**6,dark?'#34414a':'#5c7570',.014);
        }
        c.restore();
      }
    }
    c.restore();
  }
  c.restore();
}
function draw(c,w,h,route,pair,dark){
  if(route<=0||route>=1)return;
  // 水路走完以后还有越过山脊的时间，避免回到观测台时水面直接覆盖山坡。
  const p=pair===3?route:clamp(route/(pair===1?.748:.772));
  prepare(pair,dark);
  const v=scene(c,w,h,p,pair,dark);
  const shore=pair===3?0:ramp(.30,.565,route);
  if(shore<1){
    c.save();c.translate(0,h*.49*shore);
    river(v,pair);c.restore();
  }
  if(pair!==3){
    foothills(v,pair,route);
    if(p>=1)return;
  }
  if(pair===2){bank(v,-1,.67,.63,1.16,.85);bank(v,1,.98,.72,.92);gallery(v);return}
  if(pair===1){
    bank(v,1,.86,.41,1.02,.94);
    bank(v,-1,.66,.46,.68,.92);
    bridge(v);
    bank(v,1,-.09,.62,1.15);bank(v,-1,-.06,.59,1.1);
  }else{
    bank(v,1,.84,.66,1.15,.93);
    bank(v,-1,.44,.22,1.09);
    vessel(v);
    bank(v,-1,-1.23,.7,1.67,.93);
  }
}
window.RiverPassage={draw,prepare,warm};
})();
