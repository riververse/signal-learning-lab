/* 光影实验室继续使用真实样片、胶片片框和弧面投影。 */
(()=>{
  'use strict';
  const tau=Math.PI*2;
  const prints=[
    ['teton','71 MM   F7.1   1/160','大提顿峰'],
    ['lake','88 MM   F7.1   1/800','湖面晨光'],
    ['bee','400 MM   F13   1/200','花间微距'],
    ['range','16 MM   F2.8   1/200','晨曦与云']
  ];
  const bank=new Map();
  const wrap=n=>(n%4+4)%4;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
  const rise=n=>1-Math.pow(1-clamp(n),3);
  function rect(c,x,y,w,h,r,color){
    c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
    if(color){c.fillStyle=color;c.fill()}
  }
  function line(c,x,y,u,v,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
  function textAt(c,s,x,y,font,color,align='left'){
    c.font=font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
  }
  function printCrop(c,img,x,y,w,h){
    if(!img){c.fillStyle='#382e22';c.fillRect(x,y,w,h);return}
    const k=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    c.drawImage(img,(img.naturalWidth-w/k)/2,(img.naturalHeight-h/k)/2,w/k,h/k,x,y,w,h);
  }
  // 图片解码与渲染时钟分离。首帧先输出印刷底板，减弱动态也能收到异步完成信号。
  function paper(item){
    const [key]=item;
    if(bank.has(key))return bank.get(key);
    const img=new Image(),sheet=document.createElement('canvas');
    const w=484,h=350;
    sheet.width=w*1.5;sheet.height=h*1.5;
    const p=sheet.getContext('2d');
    p.scale(1.5,1.5);
    function build(photo){
      p.clearRect(0,0,w,h);
      negative(p,item,photo);
    }
    bank.set(key,sheet);build(null);
    img.decoding='async';
    img.onload=()=>{build(img);window.dispatchEvent(new Event('river-art-ready'))};
    img.src='reel-'+key+'.webp';
    return sheet;
  }
  function negative(c,[key,meta],img){
    const idx=prints.findIndex(x=>x[0]===key)+1;
    c.save();
    c.fillStyle='#1f201d';c.fillRect(0,0,484,350);
    c.strokeStyle='#a89a7e';c.lineWidth=.85;
    line(c,0,1,484,1,'#a5977966');line(c,0,349,484,349,'#a5977977');
    for(let j=0;j<16;j++)for(const y of [6,334]){
      const x=30.25*j+8;
      rect(c,x,y,15,10,2.5,'#c0ab85');rect(c,x+.35,y+.7,14.5,9.7,2.3,'#10120f');
    }
    const amber='#f5bc74';
    textAt(c,'RIVER   /   FILM     '+String(idx).padStart(2,'0'),17,25,'600 10px Consolas,monospace',amber);
    textAt(c,meta,466,25,'11px Consolas,monospace',amber,'right');
    textAt(c,'0'+idx+' A',18,324,'bold 11px Consolas,monospace',amber);
    textAt(c,'▶',241,324,'10px sans-serif',amber,'center');
    for(let n=0;n<27;n++){
      const w=1+((idx*n*11)%3);
      c.fillStyle=amber;c.fillRect(359+4*n,320,w,8);
    }
    c.save();rect(c,9,33,466,282,5);c.clip();printCrop(c,img,9,33,466,282);c.restore();
    c.restore();
  }
  let gate;
  // 先在未旋转的片门上使用整数列拼接，再整体倾斜。这样旋转时每条接缝都只取样一次。
  function strip(target,position,yaw){
    if(!gate){
      gate=document.createElement('canvas');
      gate.width=1296;gate.height=528;
    }
    const c=gate.getContext('2d');
    c.setTransform(1,0,0,1,648,264);c.clearRect(-648,-264,1296,528);
    const radius=606,focal=980;
    const start=Math.floor(position)-1;
    const project=s=>{
      const a=s/radius+yaw;
      const k=focal/(focal+radius*(1-Math.cos(a)));
      return [radius*Math.sin(a)*k-yaw*radius,k]
    };
    for(let j=start;j<=start+3;j++){
      const offset=(j-position)*484-242;
      if(offset>705||offset+484<-705)continue;
      const sheet=paper(prints[wrap(j)]);
      // 每段共享相邻的投影边界，并保持源图上的取样连续。
      for(let slice=0;slice<44;slice++){
        const u=slice*11,s=offset+u;
        if(s<-695||s>695)continue;
        const [x,k]=project(s),[end,k2]=project(s+11);
        const h=262.5*(k+k2),first=Math.round(x*1.5),last=Math.round(end*1.5);
        if(last<=first)continue;
        c.drawImage(sheet,1.5*u,0,16.5,525,first,-h/2,last-first,h);
      }
    }
    c.scale(1.5,1.5);
    const sheen=c.createLinearGradient(-390,0,390,0);
    for(const [at,color] of [[0,'#080908bd'],[.12,'#07080544'],[.26,'#ffddbd0a'],[.48,'#ffddbd00'],[.76,'#efe5e006'],[.84,'#ede3c31b'],[1,'#080908b0']])sheen.addColorStop(at,color);
    c.beginPath();
    for(let s=-620;s<=620;s+=10){const [x,k]=project(s);c.lineTo(x,-175*k)}
    for(let s=620;s>=-620;s-=10){const [x,k]=project(s);c.lineTo(x,175*k)}
    c.closePath();c.fillStyle=sheen;c.fill();
    target.drawImage(gate,-432,-176,864,352);
  }
  function photo(c,t,beat,enter,mx,my,quiet){
    if(quiet){t=0;beat=0;enter=1;mx=my=0}
    const rhythm=t/3.36,i=Math.floor(rhythm),p=clamp(((rhythm-i)-.735)/.265);
    const pull=smooth(p),snap=Math.sin(p*Math.PI)*Math.sin(p*2*Math.PI)*.032;
    const position=i+pull-snap-.37*(1-rise(enter));
    c.save();
    c.translate(380+mx*9,197+my*5);
    c.rotate(-.037+mx*.012+Math.sin(t*.8)*.008-(1-enter)*.125);
    c.scale(1-.12*(1-enter),1-.12*(1-enter));
    strip(c,position,mx*.042);
    c.restore();
  }

  Object.assign(window.RiverArt ||= {},{photo});
})();
