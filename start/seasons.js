/* 四季只在纸页边缘短暂停留。用本地月份决定第一场，之后轮换，每次之间留白。
 * 纯装饰层不捕获点击。后台和低动态模式停用计时器、释放画布。 */
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;user-select:none';
  const c=canvas.getContext('2d');
  if(!c)return;
  let season=Math.floor(((new Date().getMonth()+1)%12)/3),timer,frame;
  function stop(){
    clearTimeout(timer);cancelAnimationFrame(frame);canvas.remove();
    canvas.width=canvas.height=1;
  }
  function leaf(x,y,a,w,h,fill){
    c.save();c.translate(x,y);c.rotate(a);
    c.fillStyle=fill;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w*.82,-h*.37,-w*.36,-h*.93,0,-h);
    c.bezierCurveTo(w*.43,-h*.86,w*.68,-h*.31,0,0);c.fill();c.restore();
  }
  function sprout(x,y,t){
    c.save();c.translate(x,y);c.scale(t,t);
    c.strokeStyle='#598058';c.lineWidth=1.4;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-3,-9,1,-16);c.stroke();
    leaf(0,-9,-.94,8,15,'#89a05c');leaf(1,-14,.81,7,12,'#538258');c.restore();
  }
  function play(){
    if(document.hidden||reduced.matches)return;
    const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio,1.5);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    c.setTransform(ratio,0,0,ratio,0,0);
    canvas.dataset.season=['snow','blossom','rain','leaves'][season];
    document.body.append(canvas);
    const rain=season===2,side=Math.random()<.5?1:-1;
    const count=(rain?34:season===0?12:6)*(w<700?.5:1);
    const rand=Math.random;
    const bits=Array.from({length:count},()=>({phase:rand()*6,x:rand(),z:rand(),delay:rand()*3.8}));
    const start=performance.now();
    let last=-100;
    // 约 20 帧即可表现慢速飘落，避免在闲置期间持续重绘大画布。
    function draw(time){
      const t=(time-start)*.001;
      if(t>13){stop();season=(season+1)%4;timer=setTimeout(play,37000+rand()*24000);return}
      frame=requestAnimationFrame(draw);
      if(time-last<48)return;
      last=time;c.clearRect(0,0,w,h);
      const margin=w<700?w*.076:Math.max(46,Math.min(134,(w-1120)/2));
      for(const item of bits){
        const {phase,z,delay}=item;
        const f=(t-delay)/(rain?4:6.5+z*2.3);
        if(f<0||f>=1)continue;
        const u=rain?f*3%1:f;
        const dx=(.14+.77*item.x)*margin+Math.sin(phase+t*.85)*(rain?2:margin*.16);
        const x=side>0?dx:w-dx;
        const y=h*(.12+.8*u);
        c.globalAlpha=(.15+z*.21)*Math.sin(Math.PI*u);
        if(rain){
          c.strokeStyle='#648e9f';c.lineWidth=.8;c.beginPath();c.moveTo(x,y);c.lineTo(x-2-z*2,y+9+z*9);c.stroke();
        }else if(season===0){
          c.save();c.translate(x,y);c.rotate(phase+t*.6);
          c.strokeStyle='#8baac2';c.lineWidth=1.2;c.beginPath();
          for(let a=0;a<6;a++){c.rotate(Math.PI/3);c.moveTo(0,0);c.lineTo(1.8+z*3,0)}
          c.stroke();c.restore();
        }else{
          const pink=season===1;
          leaf(x,y,phase+t*.7+Math.sin(phase+t),3+z*6,(pink?7:11)+z*5,pink?'#dc8880':'#bf773a');
        }
      }
      if(rain&&t>4){
        for(let n=0;n<2;n++){
          const k=Math.max(0,Math.min(1,(t-4-n*1.4)/2.6));
          c.globalAlpha=.43*Math.min(1,(13-t)*.45);
          sprout(side>0?margin*.59:w-margin*.59,h*(.86-.17*n),k);
        }
      }
    }
    frame=requestAnimationFrame(draw);
  }
  function schedule(){
    stop();
    if(!document.hidden&&!reduced.matches)timer=setTimeout(play,2900);
  }
  addEventListener('pagehide',stop);addEventListener('pageshow',schedule);
  document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);
  let resizeTimer;
  addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(schedule,300)});
  schedule();
})();
