/* 波形、频谱和旧版幅度曲面共用同一套实验参数。画面只读采样函数，不写滑杆或光标。 */
(() => {
  'use strict';
  /**
   * 创建合成实验的立体题图。每个分量沿时间轴绘制一秒，旋转视角后时间轴缩短，
   * 只留下单边谱的正弦峰值。返回绘制和指针投影函数，供首页与完整实验共用。
   */
  window.riverHarmonics = function({engraving,home,copy,sample,reduced,onMode}){
    const surface = document.createElement('canvas');
    surface.className='wave-orbit';
    surface.setAttribute('aria-hidden','true');
    const probeTarget=document.createElement('span');
    probeTarget.className='harmonic-drag-zone';
    probeTarget.setAttribute('aria-hidden','true');
    engraving.append(surface,probeTarget);
    const ctx=surface.getContext('2d');
    const W=840,H=328, hz=[14,6,2], N=364;
    const clamp=v=>Math.min(1,Math.max(0,v)), ease=v=>{const a=clamp(v);return a*a*(3-2*a)};
    const mix=(a,b,f)=>a+(b-a)*f;
    const rows=Array.from({length:N+1},(_,n)=>sample(n/N,1));
    const ink=['#21766e','#ae542b','#265198'];
    const labelColors=['#135a51','#90401f','#1c417d'];
    const frequency=document.createElement('button');
    frequency.type='button';
    frequency.className='wave-frequency';
    home.querySelector('.frequency-link').replaceWith(frequency);
    const tabs=document.createElement('div');
    tabs.className='harmonic-modes';
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','题图的观察方式');
    const names=['立体分量','幅度谱','幅度曲面'];
    const switches=names.map((label,k)=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.textContent=label;
      btn.addEventListener('click',()=>onMode(k));
      tabs.append(btn);
      return btn;
    });
    const note=document.createElement('p');
    note.className='harmonic-caption';
    copy.append(tabs,note);
    frequency.onclick=()=>onMode(mode===1&&!expanded?0:1);
    let mode=0,compact=true,expanded=false,amplitude=1,time=.125,visible=false;
    let camera=0,spin=null,frame=0,since=0,intro=1,probe=0,started=false;
    let small=false,width=0;
    // 每条彩线的前缘是真实分量。其余刻线是同一曲线沿深度的投影，用作版画纹理。
    // 旋至频谱时将时间轴收进基线，只在动画终点读取模型给定的正弦振幅。
    // 这是已知频率的几何演示，过渡中的投影不可作为频谱算法。
    function point(i,t,value,total) {
      const f=hz[i],m=1-camera,opening=ease((intro-.135*i)/.73);
      const x=226-69*i+548*t, y=94+[0,65,144][i]-39*t-57*value;
      const startX=98+650*t,startY=180-45*t-64*total;
      const spectralX=87+44*f,clampY=266-147*Math.max(0,value);
      return [mix(mix(startX,x,opening),spectralX,1-m*m),
              mix(mix(startY,y,opening),clampY,camera)];
    }
    function text(x,y,label,color,align='left',size=small?Math.max(28,Math.min(33,840*11.5/width)):18){
      ctx.font='550 '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
      ctx.textAlign=align;
      ctx.textBaseline='middle';
      ctx.fillStyle=color;
      ctx.fillText(label,x,y);
    }
    function stroke(x,y,u,v,color,lineWidth=1){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
      ctx.lineWidth=lineWidth;ctx.strokeStyle=color;ctx.stroke();
    }
    function circle(x,y,r,color){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    function grid(){
      const f=camera, opacity=ease((intro-.23)/.77);
      ctx.save();
      ctx.globalAlpha=opacity*(1-f);
      ctx.setLineDash([3,5]);
      for(let j=0;j<=12;j++){
        const t=j/12;
        const [x,y]=point(0,t,0,0),[u,v]=point(2,t,0,0);
        stroke(x+19,y-22,u-19,v+22,j%3===0?'#96a8bc':'#c2cdd7',1.2);
      }
      ctx.setLineDash([]);
      for(const i of [0,1,2]){
        const [x,y]=point(i,0,0,0),[u,v]=point(i,1,0,0);
        stroke(x,y,u,v,'#8d9db1');
        text(x-(small?25:33),y-(small?0:4),hz[i]+' Hz',labelColors[i],'right');
      }
      if(!small){
        text(774,29,'1 s','#516584','center',17);
        text(59,272,'0 s','#516584','center',17);
      }
      ctx.globalAlpha=ease((f-.5)*2);
      for(let v=0;v<=1.5;v+=.5){
        const y=266-147*v;
        stroke(67,y,794,y,v?'#c6cfd9':'#61738c',1.35);
        text(54,y,String(v),'#526076','right');
      }
      for(let v=0;v<=16;v+=2){
        const x=87+44*v;
        stroke(x,266,x,273,'#405470',1.5);
        if(v!==16)text(x,295,v,'#53677d','center');
      }
      text(811,295,'Hz','#53677d','right',small?24:17);
      ctx.restore();
    }
    function draw(){
      if(!width||mode===2||expanded)return;
      ctx.clearRect(0,0,W,H);
      grid();
      // 这三条波在 125 ms 恰好同时到达各自正峰或负峰，用原采样函数避免另存一份幅度。
      const values=sample(time,amplitude),amplitudes=sample(.125,amplitude).slice(0,3).map(Math.abs);
      const strokeFactor=small?1.45:1;
      const pillars=ease((camera-.80)/.2);
      const pins=values.slice(0,3).map((v,i)=>point(i,time,v,values[3]));
      ctx.save();
      ctx.setLineDash([5,5]);ctx.globalAlpha=(1-camera)*ease(intro);
      for(let i=0;i<2;i++)stroke(...pins[i],...pins[i+1],'#607089',strokeFactor*1.45);
      ctx.restore();
      for(let i=0;i<3;i++){
        const [x,y]=pins[i],color=ink[i],level=amplitudes[i];
        const u=ease((intro-.135*i)/.73);
        const path=new Path2D();
        if(pillars<1){
          for(let n=0;n<=N;n++){
            const d=rows[n],slow=d[2]*amplitude;
            const p=point(i,n/N,i===2?slow:d[i],d[0]+d[1]+slow);
            if(n===0)path.moveTo(...p);else path.lineTo(...p);
          }
          ctx.save();
          ctx.lineJoin='round';ctx.strokeStyle=color;
          const spread=u*(1-camera);
          // 平移近处的刻线，不制造错相。拖动幅度后仍可跟随同一个橙色时间点。
          if(spread>.01){
            const shift=20*spread;
            for(let line=1;line<=16;line++) {
              ctx.save();
              const phase=line/16;
              ctx.translate(-shift*phase,shift*phase*.88);
              ctx.globalAlpha=(1-pillars)*(.75-phase*.39);
              ctx.lineWidth=(line%4?1.0:1.3)*strokeFactor;
              ctx.stroke(path);ctx.restore();
            }
          }
          ctx.globalAlpha=1-pillars;
          ctx.lineWidth=3.1*strokeFactor;ctx.stroke(path);
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha=(1-camera)*ease(intro);
        circle(x,y,6.8*strokeFactor,'#fffaf0');circle(x,y,4.7*strokeFactor,color);
        if(probe>0&&probe<1){
          const v=sample(probe,amplitude),[mx,my]=point(i,probe,v[i],v[3]);
          ctx.globalAlpha*=Math.min(1,probe*22,(1-probe)*22);
          circle(mx,my,8*strokeFactor,'#e9853540');
          circle(mx,my,4.1*strokeFactor,'#dc531f');
        }
        ctx.restore();
        if(pillars>0){
          ctx.save();ctx.globalAlpha=pillars;
          const fx=87+44*hz[i],fy=266-147*level;
          stroke(fx,266,fx,fy,color,6*strokeFactor);
          circle(fx,fy,6.5*strokeFactor,color);
          text(fx,fy-24,level.toFixed(2),labelColors[i],'center',small?29:21);
          ctx.restore();
        }
      }
    }
    function queue(){if(!frame&&visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(step)}
    function stop(){
      cancelAnimationFrame(frame);frame=0;spin=null;camera=Number(mode===1);
      since=0;probe=0;intro=1;started=true;
      draw();
    }
    function step(now){
      frame=0;
      if(!visible||reduced.matches||document.hidden)return stop();
      if(!started){
        if(!since)since=now;
        const elapsed=now-since;
        intro=clamp(elapsed/1820);
        probe=clamp((elapsed-1650)/2220);
        if(probe===1){started=true;probe=0}
      }
      if(spin){
        const u=clamp((now-spin.start)/spin.ms);
        camera=mix(spin.from,spin.to,ease(u));
        if(u===1)spin=null;
      }
      draw();if(!started||spin)queue();
    }
    function resize(){
      width=engraving.clientWidth;
      if(!width)return;
      small=width<480;
      const dpr=Math.min(2,Math.max(1,width*(devicePixelRatio||1)/W));
      surface.width=Math.round(W*dpr);surface.height=Math.round(H*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      draw();
    }
    if('ResizeObserver' in window)new ResizeObserver(resize).observe(engraving);
    else window.addEventListener('resize',resize);
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(!visible){if(since||spin)stop();return}
      resize();
      if(!started && !reduced.matches && compact && !expanded && mode===0 && !history.state?.riverWave){
        intro=0;draw();queue();
      }else stop();
    }).observe(engraving);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    reduced.addEventListener('change',()=>{if(reduced.matches)stop()});
    function setMode(next,instant){
      const last=mode;mode=next;
      const target=Number(mode===1);
      engraving.classList.toggle('is-surface',next===2);
      engraving.classList.toggle('is-spectrum',next===1);
      switches.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===next)));
      frequency.textContent=mode===1?'回到时域':'看频谱';
      frequency.setAttribute('aria-pressed',String(mode===1));
      note.textContent=[
        '三行按频率排列。横拖任意一条线，核对下方同一时刻的读数。',
        '横轴是频率，纵轴是振幅。上下拖动 2 Hz 谱线，留意曲线上哪些起伏随它改变。',
        '每条细线对应一种慢波幅度 A，橙线是你选中的那条。'
      ][mode];
      if(instant||last===2||next===2||!visible||reduced.matches||document.hidden){
        if(!started&&instant&&next===0&&!since)return;
        stop();return;
      }
      started=true;probe=0;intro=1;
      spin={start:performance.now(),from:camera,to:target,ms:Math.max(120,900*Math.abs(target-camera))};
      queue();
    }
    /** 投影的逆运算。沿控件最近的分量读时间，始终使用按下时的轨道，防止跨线跳变。 */
    function lane(x,y){
      let near=0,error=Infinity;
      for(let i=0;i<3;i++){
        const t=clamp((x-226+69*i)/548);
        const dist=Math.hypot(x-(226-69*i+548*t),y-(94+[0,65,144][i]-39*t-57*sample(t,amplitude)[i]));
        if(dist<error){near=i;error=dist}
      }
      return near;
    }
    return {
      setMode,point,stop,lane,
      get mode(){return mode},
      update(a,ms,homeView,flat){
        amplitude=a;time=ms/1000;compact=homeView;expanded=flat;
        if(!width)resize();else draw();
      },
      timeAt(x,i){return (x-226+69*i)*1000/548}
    };
  };
})();
