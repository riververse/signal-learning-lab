/* 入口下半幅线描。外层统一清屏和计时，绘图函数只消费当前帧。
 * 传入 760 × 290 的透明画布、秒数、切换力度 0…1.5、指针偏移 -1…1 和静帧标记。
 * 线宽按参考卡片的 400 单位版心定义。每幅图都还原画布状态，不读页面布局。 */
(()=>{
  'use strict';
  const {PI,sin,cos,exp,abs,max,min}=Math,rev=PI*2;
  function plate(paint){
    return function(c,t=0,energy=0,mx=0,my=0,quiet=false){
      c.save();c.scale(1.9,1.9);
      if(quiet)paint(c,0,0,0,0);
      else paint(c,t,energy,mx,my);
      c.restore();
    };
  }
  function point(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,rev);c.fillStyle=color;c.fill();
  }
  function stroke(c,color,width){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function line(c,x0,y0,x1,y1,color,width){
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);stroke(c,color,width);
  }

  // 蓝线从左侧展开，在两段三次曲线的公共切点合拢。激励放大线束的开合，
  // 沿曲线经过的深色采样点直接用同一组控制点求值，按下或回弹都不会脱轨。
  const signal=plate((c,t,e,mx,my)=>{
    const a=t*1.35+2.57+.35*mx;
    const phase=.5+.5*cos(a),spread=.23+.72*phase+.15*e;
    const alpha=c.globalAlpha;
    const px=204+19*sin(a*.65)+12*mx;
    const touch=(t*.39+.57+.04*mx)%1;
    let tx,ty;
    c.strokeStyle='#234d9e';
    for(let i=0;i<37;i++){
      const f=i/36,n=f-.5,k=17+n*34*spread,b=a-n*2;
      const py=88-k*1.05+11*sin(b)+my*9;
      const bx=118+11*cos(b),by=214-k*3.68+21*sin(b+.8)+e*7;
      const y0=113-k*1.6+14*sin(b-.9),y1=-29+k*4+31*sin(b-.3)-e*10;
      const y2=130+f*105*(1.07-.75*phase)+24*cos(b)+n*e*33;
      const y3=71-k*1.2+16*cos(b)+my*11;
      c.globalAlpha=alpha*(.43+.46*f);
      c.lineWidth=.88+.14*e;
      c.beginPath();c.moveTo(-10,y0);
      c.bezierCurveTo(86,y1,bx,by,px,py);
      c.bezierCurveTo(2*px-bx,2*py-by,322,y2,430,y3);
      c.stroke();
      if(i===18&&e>.025){
        const u=touch*2%1,v=1-u;
        const cubic=(p,q,r,s)=>p*v*v*v+3*q*u*v*v+3*r*u*u*v+s*u*u*u;
        tx=touch<.5?cubic(-10,86,bx,px):cubic(px,2*px-bx,322,430);
        ty=touch<.5?cubic(y0,y1,by,py):cubic(py,2*py-by,y2,y3);
        c.globalAlpha=alpha*min(.96,e);c.lineWidth=1.7;c.stroke();
      }
    }
    if(tx!==undefined){
      c.globalAlpha=alpha*min(1,e*1.7);
      point(c,tx,ty,4.8,'#264c98');point(c,tx,ty,2.6,'#fffdf2');
    }
  });

  // 三条码道的刻线数为缩绘值。固定的几何在首次使用时建版，逐帧只旋转印版。
  const ink='#265e55',brass='#b56535';
  let rotor;
  function makeRotor(){
    const paths=[];
    for(const [r,n,color] of [[121,120,ink],[109,115,brass],[97,98,ink]]){
      const p=new Path2D();
      for(let i=0;i<n;i++){
        const a=i*rev/n;
        p.moveTo((r-4)*cos(a),(r-4)*sin(a));
        p.lineTo((r+4)*cos(a),(r+4)*sin(a));
      }
      paths.push({p,width:r*PI/n,color,n});
    }
    const slots=new Path2D();
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      slots.moveTo(74*cos(a-.21),74*sin(a-.21));
      slots.arc(0,0,74,a-.21,a+.21);slots.arc(0,0,51,a+.21,a-.21,true);
      slots.closePath();
    }
    return {paths,slots};
  }
  const sensor=plate((c,t,e,mx,my)=>{
    rotor ||= makeRotor();
    const spin=.1+t*.51+.22*sin(t*1.23)+e*.47+mx*.18;
    c.translate(197,111);
    c.setLineDash([4,5]);line(c,-205,0,209,0,'#35605860',1);
    line(c,0,-89,0,48,'#35605891',1);c.setLineDash([]);
    c.save();c.scale(1,.414);
    function disk(r,y,color,width=1.5){
      point(c,0,y,r,color);stroke(c,ink,width);
    }
    disk(133,12,'#8fb4a4');disk(133,6,'#bad1c1');disk(133,0,'#fcfaec',1.9);
    disk(89,0,'#cde1d5');disk(84,0,'#fbf8ec');
    c.save();c.rotate(spin);
    for(const row of rotor.paths){
      c.lineWidth=row.width;c.strokeStyle=row.color;c.stroke(row.p);
    }
    c.fillStyle='#40766b';c.fill(rotor.slots);
    line(c,0,-132,0,-85,'#d7642b',5);
    c.restore();
    disk(45,0,'#d7a56a');disk(39,0,'#fff8dc');c.restore();

    // 轴套仍为正面投影，顶面与码盘共用轴心。刻度点随轴转动。
    const steel=c.createLinearGradient(-32,0,32,0);
    for(const [p,color] of [[0,'#729585'],[.36,'#f9f7de'],[.67,'#c1d5bf'],[1,'#4d7468']])steel.addColorStop(p,color);
    c.beginPath();c.moveTo(-32,-36);c.lineTo(-32,0);
    c.ellipse(0,0,32,13,0,PI,0,true);c.lineTo(32,-36);
    c.fillStyle=steel;c.fill();stroke(c,ink,1.3);
    for(const [r,col] of [[32,'#faf8e4'],[25,'#335d56']]){
      c.beginPath();c.ellipse(0,-36,r,r*.41,0,0,rev);c.fillStyle=col;c.fill();stroke(c,ink,1);
    }
    point(c,28*cos(spin),-36+11.6*sin(spin),1.8,brass);

    // 三个感光孔的明暗与各自经过读头下的透光刻线同步。
    const a=-.69,h=-61-10*e+6*my,x=109*cos(a);
    c.beginPath();c.moveTo(x-10,h);c.lineTo(x-16,-24);c.lineTo(x+15,-34);c.lineTo(x+10,h);
    c.fillStyle='#eb94384b';c.fill();
    for(let i=0;i<3;i++){
      const r=121-12*i,light=cos((a-spin)*rotor.paths[i].n)<0;
      point(c,r*cos(a),r*sin(a)*.414,2.7,light?'#fff6ac':'#da7930');
    }
    c.translate(x,h);
    c.fillStyle=ink;c.fillRect(-18,-14,36,15);c.fillStyle='#d89a4a';c.fillRect(-12,-4,24,5);
    c.beginPath();c.moveTo(18,-8);c.lineTo(37,-8);c.lineTo(55,-23);c.lineTo(125,-23);stroke(c,ink,1.2);
    const cursor=(t*91+81)%143;
    if(cursor<109&&e>.05){
      const d=max(0,min(1,(cursor-19)/23));
      point(c,18+cursor-5*d,-8-15*d,2+e,'#d18438');
    }
  });

  // 一条曲面上的横向细线与纵向经线复用列坐标，天际线以上才显示日轮和轨道。
  // 这样遮挡区仍是透明的，可以透出卡片自身的纸色与纹理。
  const columns=new Float32Array(85*4);
  const ai=plate((c,t,e,mx,my)=>{
    const a=t*.92,p=.18*sin(a)+mx*.13;
    const x0=241+mx*18+10*sin(.65*a),y0=91+my*8-14*e+6*sin(.78*a);
    c.save();c.beginPath();c.moveTo(-45,-60);
    for(let i=0;i<85;i++){
      const u=(i-4)/76,x=400*u;
      const roof=101-15*u-(39+4*e)*sin(8.93*u-.9+p)-10*sin(14*u+.71*a)+6*sin(5*u-.98*a);
      const y=roof<125?roof:125+15*(1-exp(-(roof-125)/15));
      const lo=184-16*sin(7*u+.5*a)+8*my,dx=16*sin(6*u+.7*a)+6*mx;
      const j=i*4;
      columns[j]=x;columns[j+1]=y;columns[j+2]=dx;columns[j+3]=lo-y;
      c.lineTo(x,y);
    }
    c.lineTo(445,-60);c.closePath();c.clip();
    point(c,x0,y0,48+3*e,'#dc562f');
    c.translate(x0,y0-16);c.rotate(-.26+.055*sin(.8*t));
    c.beginPath();c.ellipse(0,0,134,31,0,0,rev);stroke(c,'#7f4937a5',.85);
    point(c,134*cos(a),31*sin(a),2.6+.8*e,'#353331');c.restore();
    c.beginPath();
    for(let j=0;j<columns.length;j+=4)c.lineTo(columns[j],columns[j+1]);
    stroke(c,'#353331',1.45);
    c.beginPath();
    for(let k=1;k<30;k++){
      const v=k/29;
      c.moveTo(columns[0]+v*columns[2],columns[1]+v*columns[3]);
      for(let j=4;j<columns.length;j+=4)c.lineTo(columns[j]+v*columns[j+2],columns[j+1]+v*columns[j+3]);
    }
    for(let j=0;j<columns.length;j+=4){
      c.moveTo(columns[j],columns[j+1]);
      c.lineTo(columns[j]+columns[j+2],columns[j+1]+columns[j+3]);
    }
    stroke(c,'#332f2be8',.78);
  });

  // 方波驱动一阶电阻电容电路，使用周期稳态的指数解。输入跳变时，输出保持连续。
  let scope;
  function makeScope(){
    const grid=new Path2D(),edges=new Path2D(),guides=new Path2D();
    for(let x=1;x<403;x+=12)for(let y=7;y<139;y+=12)grid.rect(x,y,1.55,1.55);
    edges.moveTo(-28,92);
    for(let x=37;x<=365;x+=82){
      const up=(x-37)%164===0;
      edges.lineTo(x,up?92:32);edges.lineTo(x,up?32:92);
      guides.moveTo(x,6);guides.lineTo(x,128);
    }
    edges.lineTo(432,32);guides.moveTo(-8,62);guides.lineTo(414,62);
    return {grid,edges,guides};
  }
  const hardware=plate((c,t,e,mx,my)=>{
    scope ||= makeScope();
    c.translate(0,23);
    const plum='#73468c',tau=16+4*my+3*e+1.8*sin(.98*t),range=60/(1+exp(-82/tau));
    function voltage(x){
      const pos=(x+291)%164,drop=range*exp(-(pos%82)/tau);
      return pos<82?32+drop:92-drop;
    }
    c.fillStyle='#72468e65';c.fill(scope.grid);c.strokeStyle='#72468e56';c.lineWidth=.85;
    c.setLineDash([2,5]);c.stroke(scope.guides);c.setLineDash([]);
    const rc=new Path2D();
    for(let x=-21;x<=425;x+=2)rc.lineTo(x,voltage(x));
    c.lineJoin='round';c.lineCap='round';
    for(let i=3;i>=0;i--){
      const d=i*(4+.8*e);
      c.lineWidth=i?1.05:2.6;
      c.save();c.translate(-d,d);c.strokeStyle=i?'#71428b47':'#75488cdb';c.stroke(scope.edges);c.restore();
      c.save();c.translate(d,-d);c.strokeStyle=i?'#a04b9139':'#a15092d9';c.stroke(rc);c.restore();
    }
    const x=((t*94+351+mx*54)%532)-18;
    for(let edge=37;edge<=365;edge+=82){
      const y=voltage(edge),hit=max(0,1-abs(x-edge)/29);
      point(c,edge,y,5.1,plum);point(c,edge,y,2.8,'#fff8ec');
      if(hit){c.beginPath();c.arc(edge,y,6+8*(1-hit),0,rev);stroke(c,'rgba(182,45,104,'+hit*.68+')',1.4)}
    }
    if(x>499)return;
    c.save();c.beginPath();c.rect(x-98,0,98,130);c.clip();
    const trail=c.createLinearGradient(x-98,0,x,0);
    trail.addColorStop(0,'#d5417000');trail.addColorStop(1,'#bb275b');
    c.lineWidth=4+e;c.strokeStyle=trail;c.stroke(rc);c.restore();
    const y=voltage(x),input=(x+291)%164<82?32:92;
    line(c,x,input,x,y,'#7d3f8299',1.5);
    point(c,x,input,3.6,plum);point(c,x,y,7+e,'#ce34582f');
    point(c,x,y,5.2,'#b32c62');point(c,x,y,2.5,'#fff7e4');
  });
  window.RiverPlates={signal,sensor,ai,hardware};
})();
