/* 本页只读取本信号周期内的相位码，故意不提供机械整圈计数。
 * 每次都从给定转速生成同一条真实轨迹，之后两种估计只能看到折回的整格码。
 */
(() => {
  'use strict';
  const root=document.querySelector('#encoder-speed');
  if(!root)return;
  const field=key=>root.querySelector('.es-'+key);
  const rpm=root.querySelector('#es-rpm');
  const plot=field('trace'),play=field('run'),presets=[...root.querySelectorAll('[data-speed]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const period=4000, cycles=20, interval=.001, n=4;
  const limit=60/(2*cycles*interval);
  const sign=x=>(x>0?'+':'')+Number(x.toFixed(2)).toString().replace('-','−');
  const wrap=x=>((x%period)+period)%period;
  function shorter(delta){
    const d=wrap(delta);
    return d===period/2?null:d>period/2?d-period:d;
  }
  // k 是采样间隔的个数。平局用 null 表示，不指定正负，更不能按 0 处理。
  function measure(speed,k){
    const step=speed*period*cycles*interval/60;
    const codes=Array.from({length:n+1},(_,i)=>wrap(Math.round(3600+i*step)));
    const increments=codes.slice(1,k+1).map((v,i)=>shorter(v-codes[i]));
    const direct=shorter(codes[k]-codes[0]);
    const sum=increments.includes(null)?null:increments.reduce((a,v)=>a+v,0);
    const toRPM=d=>d===null?'方向不定':sign(d*60/(period*cycles*k*interval))+' 转/分';
    return {codes,increments,direct,sum,toRPM};
  }
  let k=n, timer=0, oldCodes;
  const legend=document.createElement('div');
  legend.className='es-routes';
  legend.innerHTML='<span>内弧 · 逐帧</span><span>外弧 · 首尾</span><span>顺时针为正</span>';
  plot.before(legend);
  const buttons=[];
  for(let i=0;i<=n;i++){
    const el=document.createElement(i?'button':'span');
    el.textContent=i+' ms';
    if(i){
      el.type='button';
      el.addEventListener('click',()=>{stop();k=i;paint(true)});
      buttons.push(el);
    }
    field('times').append(el);
  }
  /** 画出短弧算法的判断。from 与 to 都是已折回的格码，不借用给定转速。
   * 由 12 点起顺时针为正。半圈平局时两侧都用虚线，绝不画有方向的箭头。
   * 箭头放在弧线末端，沿切线旋转。位移很小时缩小箭头，避免它反过来盖住起点。
   */
  function route(from,to,r,color,current){
    const delta=shorter(to-from);
    if(delta===0)return '';
    if(delta===null)return '<circle r="'+r+'" fill="none" stroke="'+color+'" stroke-dasharray="2 3" stroke-width="2"/>';
    const start=360*from/period, turn=360*delta/period;
    const angle=turn*Math.PI/180;
    const size=Math.min(1,Math.abs(angle)*r/8);
    return '<g transform="rotate('+start+')" fill="'+color+'">'+
      '<path class="'+(current?'es-arc':'')+'" pathLength="1" fill="none" stroke="'+color+'" stroke-width="2.6" '+
        'd="M0 '+(-r)+' A'+r+' '+r+' 0 0 '+Number(turn>0)+' '+(r*Math.sin(angle))+' '+(-r*Math.cos(angle))+'"/>'+
      '<path transform="rotate('+turn+') translate(0 '+(-r)+') scale('+(Math.sign(turn)*size)+' '+size+')" d="M1 0L-5 -3.6V3.6Z"/></g>';
  }
  // 位置表盘始终显示折回后的原始码。变色线段仅标识选中的区间，
  // 读者切换终点时保留所有时间刻度和起点，便于比较同一次运动。
  function trace(codes,animate){
    const width=plot.clientWidth;
    if(!width)return;
    const h=width<435?184:217, r=width<435?16:22;
    const x=i=>width*(i+.5)/(n+1),y=v=>h-16-v/period*(h-2*r-63);
    plot.setAttribute('viewBox','0 0 '+width+' '+h);
    let svg='';
    for(const v of [0,2000,4000]){
      svg+='<path stroke="#c6cdd4" stroke-dasharray="4 4" d="M'+x(0)+' '+y(v)+'H'+x(n)+'"/>';
    }
    for(let i=0;i<=n;i++){
      const active=i<=k, current=i===k, color=current?'#9e4622':active?'#244779':'#778293';
      if(i)svg+='<path class="'+(current?'es-edge':'')+'" stroke="'+(active?'#244779':'#b6c0cb')+'" stroke-width="2" pathLength="1" d="M'+x(i-1)+' '+y(codes[i-1])+'L'+x(i)+' '+y(codes[i])+'"/>';
      svg+='<g transform="translate('+x(i)+' '+(r+9)+')">'+
        '<circle r="'+r+'" fill="none" stroke="'+color+'" stroke-opacity=".6"/>'+
        '<path stroke="'+color+'" d="M0 '+(-r-3)+'v7"/>'+
        (i&&active?route(codes[i-1],codes[i],r,'#244779',current):'')+
        (current?route(codes[0],codes[i],r+5,'#a44f2b',true):'')+
        '<g transform="rotate('+(360*codes[i]/period)+')">'+
        '<path stroke="'+color+'" stroke-width="2" d="M0 0V-'+(r-3)+'"/>'+
        '<circle r="3.5" cy="-'+(r-2)+'" fill="'+color+'"/></g></g>'+
        '<text x="'+x(i)+'" text-anchor="middle" y="'+(r*2+32)+'" fill="'+color+'" font-weight="600" font-size="'+(width<435?13:15)+'">'+codes[i]+'</text>';
    }
    for(let i=0;i<=n;i++)svg+='<circle cx="'+x(i)+'" cy="'+y(codes[i])+'" stroke="white" stroke-width="1.5" r="'+(i===k?6:4.5)+'" fill="'+(i===k?'#9e4622':i<k?'#244779':'#778293')+'"/>';
    plot.innerHTML=svg;
    if(animate&&!reduced.matches&&!document.hidden){
      // 只描当前这一步。滑杆连续输入同步重画终态，切换时上一帧的 SVG 会直接撤掉。
      for(const part of plot.querySelectorAll('.es-arc,.es-edge')){
        part.animate?.([{strokeDasharray:'0 1'},{strokeDasharray:'1 0'}],{duration:320,easing:'cubic-bezier(.24,.72,.34,1)'});
      }
    }
  }
  function paint(animate=false){
    const speed=Number(rpm.value);
    const {codes,increments,direct,sum,toRPM}=measure(speed,k);
    oldCodes=codes;
    trace(codes,animate);
    buttons.forEach((el,j)=>{
      el.setAttribute('aria-pressed',String(j+1===k));
      el.setAttribute('aria-label',(j+1)+' 毫秒，位置 '+codes[j+1]+' 格');
    });
    presets.forEach(el=>el.setAttribute('aria-pressed',String(speed===Number(el.dataset.speed)&&k===n)));
    root.querySelector('#es-value').textContent=String(speed);
    rpm.style.setProperty('--es-pct',(speed-Number(rpm.min))/(rpm.max-rpm.min)*100+'%');
    rpm.setAttribute('aria-valuetext',speed+' 转/分');
    field('direct').textContent=toRPM(direct);
    field('summed').textContent=toRPM(sum);
    const aliases=Math.abs(speed)>=limit;
    let title,why;
    if(aliases){
      title=sum===null?'正好半圈，两种方向都说得通':'间隔太长，连相邻两帧也会算错';
      why='实际每步走 '+sign(speed*period*cycles*interval/60)+' 格。'+(sum===null?'必须另找方向依据。':'短弧法却读成 '+sign(increments[0])+' 格。缩短采样间隔，或补上独立的周期计数。');
    } else if(direct!==sum){
      title=direct===null?'首尾相差半圈，单看两点无法定向':direct*sum<0?'首尾走错了方向':'只看首尾，漏掉了整周期';
      why='共走 '+sign(sum)+' 格，'+(direct===null?'两条弧一样长。':'只看首尾会选 '+sign(direct)+' 格。')+'每一步都小于半圈，逐帧累加还能还原这段运动。';
    } else {
      title=speed===0?'相位码没有变化':codes[k]-codes[0]===direct?'这次用首尾两帧就够了':'跨了零点，方向没变';
      why=speed===0?'本例给定转速为零。真实设备若恰好每帧转过整数个周期，相位码也能保持不变。':'这里实际位移不足半个信号周期。'+(k<n?'再点 4 ms，比较更长的窗口。':'选择“窗口太长”，看看首尾读数会漏掉什么。');
    }
    field('comment').innerHTML='<strong>'+title+'</strong><p>'+why+'</p>';
    const raw=codes[k]-codes[0];
    field('calcs').innerHTML='<p>首尾原始差值　'+codes[k]+' − '+codes[0]+' = '+sign(raw)+' 格</p>'+
      '<p>首尾修正后　'+(direct===null?'±2000 格均可':sign(direct)+' 格')+'</p>'+
      '<p>逐帧修正后　'+(sum===null?'每一步都无法定向':sign(increments[0])+' × '+k+' = '+sign(sum)+' 格')+'</p>';
  }
  function stop(){
    clearTimeout(timer);
    timer=0;
    play.textContent='逐帧演示';
    play.classList.remove('is-running');
  }
  function step(){
    if(root.closest('[hidden]')||document.hidden)return stop();
    k=k===n?1:k+1;
    paint(true);
    if(k===n)return stop();
    play.textContent='暂停演示';
    play.classList.add('is-running');
    timer=setTimeout(step,1100);
  }
  play.addEventListener('click',()=>{if(timer)stop();else step()});
  rpm.addEventListener('input',()=>{stop();paint()});
  presets.forEach(el=>el.addEventListener('click',()=>{stop();rpm.value=el.dataset.speed;k=n;paint(true)}));
  document.addEventListener('visibilitychange',stop);
  window.addEventListener('pagehide',stop);
  document.addEventListener('learning-topic-change',()=>{stop();if(!root.closest('[hidden]'))paint()});
  if(window.ResizeObserver)new ResizeObserver(()=>{if(oldCodes)trace(oldCodes,false)}).observe(plot.parentElement);
  else window.addEventListener('resize',()=>trace(oldCodes,false));
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop()}).observe(plot);
  paint();
})();
