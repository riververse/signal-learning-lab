/* 合成实验的幅度与时间光标由一个数据源驱动。开场和视角变化不改读数。 */
(() => {
  'use strict';
  const desk = document.querySelector('.mix-desk');
  if (!desk) return;
  const svg = desk.querySelector('#river-signal-art');
  const plot = desk.querySelector('.mix-plot');
  const slider = desk.querySelector('#river-amplitude');
  const output = desk.querySelector('output');
  const views = [...desk.querySelectorAll('[data-river-view]')];
  const colors = ['#3f716a','#a0522f','#354e8c','#182947'];
  const initialTime = 125;
  const initialAmplitude = Number(slider.defaultValue);
  let split = true, time = initialTime, layout, lesson = 0;
  const rowNames = ['14 Hz','6 Hz','2 Hz','合成'];
  const round = n => n.toFixed(2);
  const label = (x,y,s,fill,size=13,align='start',extra='') =>
    '<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" text-anchor="'+align+'" '+extra+'>'+s+'</text>';

  /** 参数 t 的单位为秒。光标直接代入公式，避免把显示折线的插值当成精确读数。 */
  function sample(t, amplitude = Number(slider.value)) {
    const angle = 2 * Math.PI * t;
    const a = .18 * Math.sin(14 * angle);
    const b = .35 * Math.sin(6 * angle);
    const c = amplitude * Math.sin(2 * angle);
    return [a, b, c, a + b + c];
  }

  // 题图和读数共用同一条波形。没有脚本时，正文、静态图和原来的入口仍可直接访问。
  const intro = desk.closest('.wave-intro');
  const engraving = document.createElement('div');
  engraving.className = 'wave-engraving';
  engraving.setAttribute('role','img');
  engraving.setAttribute('aria-label','每一条曲线对应一种 2 Hz 幅度 A。橙线标出当前合成波，圆点与时域光标同步。');
  const plate = document.createElement('canvas');
  const overlay = document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.setAttribute('viewBox','0 0 840 328');
  engraving.append(plate,overlay);
  desk.before(engraving);
  const copy = intro.querySelector('.wave-copy');
  // 直达整组控件。窄屏也能让题目、波形、调节区同时出现在视野内。
  desk.id='wave-lab';
  desk.tabIndex=-1;
  const practice = copy.querySelector('.wave-try');
  const margin = desk.querySelector('.mix-bottom');
  const control = desk.querySelector('.mix-control');
  const reset = desk.querySelector('.mix-reset');
  const home = document.querySelector('.course-wave');
  const quick = home.querySelector('.course-slow');
  const referenceLabel = home.querySelector('.mix-reference');
  const caption=home.querySelector('.mix-caption span');
  const captionDefault=caption.textContent;
  const actions = home.querySelector('.course-wave-actions');
  const cover = home.querySelector('.course-print');
  const unfold = document.createElement('button');
  unfold.type='button';
  unfold.className='course-unfold';
  unfold.setAttribute('aria-label','分解波形，查看三条正弦分量');
  unfold.setAttribute('aria-pressed','false');
  unfold.textContent='分解波形';
  home.querySelector('.course-cue').replaceWith(unfold);
  const rows = document.createElementNS(overlay.namespaceURI,'svg');
  rows.classList.add('course-harmonics');
  rows.setAttribute('aria-hidden','true');
  cover.append(rows);
  let expanded=false, progress=0, flight=0, box;
  let compact = false;
  const equation = document.createElement('p');
  equation.className = 'wave-equation';
  const readout = document.createElement('div');
  readout.className = 'wave-readout';
  const hint = desk.querySelector('.mix-hint');
  const readings = document.createElement('div');
  readings.className = 'wave-readings';
  readings.append(hint, readout);
  plot.after(readings);
  copy.prepend(equation);
  desk.querySelector('.mix-bar strong').insertAdjacentHTML('afterbegin','<i>01</i>');
  const equationText = '<i>x</i>(<i>t</i>) = <i>x</i><sub>2</sub>(<i>t</i>) + <i>x</i><sub>6</sub>(<i>t</i>) + <i>x</i><sub>14</sub>(<i>t</i>)';
  equation.innerHTML = equationText;
  equation.setAttribute('aria-label','合成信号等于三个频率分量之和');

  // 三个观察点共用同一套参数和读数。下游实验用自己的输入，不传递或覆盖学习记录。
  const lessons = [
    {name:'去掉慢波', prompt:practice.textContent, link:'看高通怎样削弱慢波', url:'simulation.html?scenario=frequency&algorithm=high'},
    {name:'让波抵消', prompt:'停在 125 ms，调节 2 Hz 幅度，让此刻的合成值恰好为零。', link:'看滑动平均怎样抵消起伏', url:'simulation.html?scenario=pressure&algorithm=fir'},
    {name:'找周期', prompt:'从 125 ms 开始，每次前进 250 ms。走几步，三项读数会一起回到原值？', link:'用 3 Hz 余弦再数一遍', url:'transforms.html#fourier'}
  ];
  const chooser = document.createElement('div');
  chooser.className = 'wave-lessons';
  chooser.setAttribute('role','group');
  chooser.setAttribute('aria-label','选择波形小实验，切换后从初始值开始');
  const choices = lessons.map((item,index)=>{
    const button = document.createElement('button');
    button.type='button';
    button.textContent=item.name;
    button.addEventListener('click',()=>{ if (index!==lesson) { startLesson(index); rememberWave(); } });
    chooser.append(button);
    return button;
  });
  const feedback = document.createElement('p');
  feedback.className = 'wave-feedback';
  feedback.setAttribute('role','status');
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'wave-step';
  const deeper = document.createElement('a');
  deeper.className = 'wave-deeper';
  margin.prepend(chooser,practice);
  margin.append(action,feedback,deeper);
  // 125 ms 时两条快波的和是 −0.53，使用百分之一的步长才能用滑杆准确抵消。
  const cancellation = Number(round(-sample(initialTime/1000,0)[3]));
  slider.step = '0.01';
  // 禁止浏览器单独还原滑杆，避免旧幅度和重新初始化的题目、曲线混用。
  slider.autocomplete = 'off';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let transition = null;
  function startLesson(index, saved) {
    endMotion(false);
    lesson = index;
    choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===lesson)));
    desk.querySelector('.mix-bar strong i').textContent = '0'+(index+1);
    practice.textContent = lessons[index].prompt;
    deeper.textContent = lessons[index].link+' →';
    deeper.href = lessons[index].url;
    slider.value = saved?.amplitude ?? slider.defaultValue;
    time = saved?.time ?? initialTime;
    changeView(saved?.split ?? true);
  }

  /** 单步演示只推进实验变量，图形和读数始终用同一个采样函数。
   * 直接接管滑杆或光标时从当前画面继续。连按两次则先完成上一步，
   * 再读取下一个目标。没有循环动画，系统要求减弱动态时直接落到终点。
   */
  function endMotion(finish) {
    if (!transition) return;
    const target = transition;
    transition = null;
    cancelAnimationFrame(target.frame);
    desk.removeAttribute('aria-busy');
    if (finish) {
      time = target.time;
      slider.value = target.amplitude;
    }
    drawAmplitude();
    if (finish) rememberWave();
  }
  function demonstrate(nextTime, nextAmplitude = Number(slider.value)) {
    const start = performance.now(), fromTime = time, fromAmp = Number(slider.value);
    const movingTime = nextTime !== fromTime;
    const duration = movingTime ? Math.min(650, 210 + Math.abs(nextTime - time) * 1.35) : 360;
    transition = {time:nextTime, amplitude:nextAmplitude, frame:0};
    if (reduced.matches || document.hidden) return endMotion(true);
    desk.setAttribute('aria-busy','true');
    function step(now) {
      const f = Math.max(0, (now - start) / duration);
      if (f >= 1) return endMotion(true);
      const progress = f*f*(3 - 2*f);
      if (movingTime) readTime(fromTime + (nextTime - fromTime)*progress);
      else {
        slider.value = round(fromAmp + (nextAmplitude - fromAmp)*progress);
        drawAmplitude();
      }
      transition.frame = requestAnimationFrame(step);
    }
    transition.frame = requestAnimationFrame(step);
  }
  reduced.addEventListener?.('change', () => { if (reduced.matches) endMotion(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) endMotion(true); });

  // 光标离开观察点后允许自由探索。再次按单步键回到参照时刻，保留已调好的幅度。
  const periodStops = [initialTime,initialTime+250,initialTime+500];
  action.addEventListener('click',()=>{
    endMotion(true);
    if (lesson===2) {
      const step = periodStops.indexOf(time);
      demonstrate(step===0 || step===1 ? periodStops[step+1] : initialTime);
    } else if (lesson===1 && time!==initialTime) {
      demonstrate(initialTime);
    } else if (lesson===1 && Number(slider.value)===cancellation) {
      demonstrate(initialTime+25);
    } else {
      demonstrate(time, lesson===1 ? cancellation : (Number(slider.value)===0 ? initialAmplitude : 0));
    }
  });

  /**
   * 将当前幅度、光标与真实采样结果连起来。文字变化时才更新读屏反馈。
   * 是否抵消用原值判断，避免把读数舍入后的 0.00 当成正好为零。
   */
  function explain(values) {
    const amplitude = Number(slider.value);
    const sum = round(Math.abs(values[3])<.005?0:values[3]);
    let instruction,why;
    if (lesson===0) {
      instruction = amplitude===0 ? '恢复慢波' : '去掉 2 Hz';
      if (amplitude===0) why = '蓝线变平了。和初始虚线相比，合成波少了每秒两次的慢起伏，仍有 6 Hz 和 14 Hz 的细波。';
      else if (amplitude===initialAmplitude) why = '蓝线每秒起伏两次。试着向左拖动滑杆，留意合成波的大起伏和细小波纹。';
      else why = '对照虚线，2 Hz 幅度比初始值'+(amplitude>initialAmplitude?'增加':'减少')+'了 '+round(Math.abs(amplitude-initialAmplitude))+'。另两条快波的幅度没有变。';
    } else if (lesson===1) {
      if (time!==initialTime) {
        instruction = '回到 125 ms';
        why = '光标在 '+time+' ms，合成值约为 '+sum+'。抵消取决于各分量此刻的读数，回到 125 ms 再比较。';
      } else if (Math.abs(values[3])<1e-10) {
        instruction = '再走 25 ms';
        why = '此刻正好抵消！蓝线的 '+round(cancellation)+' 补上了两条快波的负值。向右再走一点，合成波还会是零吗？';
      } else {
        instruction = '演示抵消';
        why = '两条快波合计 −'+round(cancellation)+'，蓝线为 '+round(values[2])+'。把幅度再调'+(values[3]>0?'低':'高')+' '+round(Math.abs(values[3]))+'，就能让合成值归零。';
      }
    } else {
      const step = periodStops.indexOf(time);
      instruction = step===0 || step===1 ? '前进 250 ms' : '回到起点';
      if (step===0) why = '起点的合成值是 '+sum+'。记下各分量的读数，再前进一步，看看正负号有没有变。';
      else if (step===1) why = '合成值为 '+sum+'。对照虚线，非零读数都反了号。2、6、14 Hz 分别走过半圈、一圈半和三圈半。';
      else if (step===2) why = '两步共半秒，合成值回到 '+sum+'。2、6、14 Hz 分别走完 1、3、7 圈，整段波形开始重复。';
      else why = '光标距起点 '+Math.abs(time-initialTime)+' ms。虚线标出 125 ms 的位置，回到那里再逐步比较。';
    }
    if (action.textContent!==instruction) action.textContent=instruction;
    if (feedback.textContent!==why) feedback.textContent=why;
  }

  /**
   * 把时刻 t（0–1 秒）和 2 Hz 幅度 a（0–1.5）投影到纸面。
   * 每条横线都是按对应幅度重新计算的合成曲线，纵线连接同一时刻。
   * 底图与光标分层，移动光标、切换显示时无需反复绘制整张曲面。
   */
  function project(t, a, total = sample(t,a)[3]) {
    const z = a / 1.5;
    return [214 + 578 * t - 183 * z, 104 - 49 * t + 137 * z - 60 * total];
  }
  function printPlate() {
    const density = 2;
    plate.width = 840 * density;
    plate.height = 328 * density;
    const ctx = plate.getContext('2d');
    ctx.scale(density,density);
    ctx.strokeStyle = '#9ba8bd';
    ctx.lineWidth = .85;
    ctx.setLineDash([3,4]);
    ctx.beginPath();
    ctx.moveTo(214,104); ctx.lineTo(31,241); ctx.lineTo(609,192);
    ctx.moveTo(214,104); ctx.lineTo(792,55); ctx.lineTo(609,192);
    ctx.moveTo(20,249); ctx.lineTo(225,96);
    ctx.moveTo(792,55); ctx.lineTo(808,53.64);
    ctx.moveTo(214,104); ctx.lineTo(214,31);
    ctx.stroke();
    ctx.setLineDash([]);
    // 按远近逐层盖住背面线条。浅色填充只用于消隐，不编码额外数值。
    const depth = 72, steps = 360;
    let prior;
    for (let j=0; j<=depth; j++) {
      const a = j * 1.5 / depth;
      const row = Array.from({length:steps+1},(_,i)=>project(i/steps,a));
      if (prior) {
        ctx.beginPath();
        row.forEach(([x,y])=>ctx.lineTo(x,y));
        for (let i=steps;i>=0;i--) ctx.lineTo(...prior[i]);
        ctx.closePath();
        ctx.fillStyle = '#faf9f4';
        ctx.fill();
        ctx.beginPath();
        for (let i=0; i<=steps; i+=4) {
          ctx.moveTo(...prior[i]); ctx.lineTo(...row[i]);
        }
        ctx.strokeStyle = '#4f6380';
        ctx.lineWidth = .58;
        ctx.stroke();
      }
      ctx.beginPath();
      row.forEach(([x,y])=>ctx.lineTo(x,y));
      ctx.strokeStyle = '#192e56';
      ctx.lineWidth = j===0 || j===depth ? 1.7 : (j%6 ? .73 : 1.05);
      ctx.stroke();
      prior = row;
    }
    const type = 'font-style="italic" font-family="Georgia,serif"';
    overlay.innerHTML = '<g class="plate-history" aria-hidden="true" fill="none" stroke="#b54d1c" stroke-width="2.5"></g>'+
      '<g class="plate-curve" fill="none" stroke="#a64a28" stroke-linejoin="round"><path stroke-width="4" stroke="#faf9f4"/><path stroke-width="2.3"/></g>'+
      '<circle r="5.5" fill="#a64a28" stroke="#faf9f4" stroke-width="2"/>'+
      label(817,60,'t',colors[3],22,'start',type)+label(214,23,'x(t)',colors[3],20,'middle',type)+
      label(21,273,'A',colors[3],22,'middle',type)+
      '<line x1="617" y1="298" x2="647" y2="298" stroke="#a64a28" stroke-width="2.3"/>'+
      label(656,305,'',colors[1],22,'start',type+' class="wave-key"');
  }

  // 每次只保留最近几条真实的曲面切线。沿深度轴调节时，旧位置逐层退去，
  // 不把余迹画进下方的读数图，也不平滑手动设置的数值。
  const ghosts=[];
  let trailFrame=0, sweep=null, lastCurve=null;
  function clearTrace(){
    cancelAnimationFrame(trailFrame);
    trailFrame=0;
    for(const ghost of ghosts)ghost.path.remove();
    ghosts.length=0;
    if(sweep)for(const item of sweep.bands)item.group.remove();
    sweep=null;
  }
  function queueTrace(){
    if(!trailFrame)trailFrame=requestAnimationFrame(paintTrace);
  }
  function paintTrace(now){
    trailFrame=0;
    if(reduced.matches||document.hidden||!layout)return clearTrace();
    while(ghosts.length && now-ghosts[0].at>=290)ghosts.shift().path.remove();
    for(const ghost of ghosts){
      const age=Math.max(0,now-ghost.at)/290;
      ghost.path.setAttribute('opacity',.46*(1-age)*(1-age));
    }
    // 两幅图的弧长不同，按同一横轴时刻扫过一段高亮，才能看出二者的对应关系。
    // 读数的实心点始终留在用户选中的毫秒位置。扫迹只出现一次。
    if(sweep){
      const u=Math.max(0,(now-sweep.start)/860);
      if(u>=1)return clearTrace();
      const end=1.19*u;
      const {left,span,lanes,scale}=layout, a=Number(slider.value);
      const coords={plate:'',slow:'',sum:''};
      const lo=Math.max(0,Math.floor((end-.19)*360)),hi=Math.min(360,Math.ceil(end*360));
      for(let i=lo;i<=hi;i++){
        const t=i/360,values=sample(t,a);
        const cmd=i===lo?'M':'L';
        const horizontal=cmd+round(left+t*span)+' ';
        if(!compact || !expanded){
          const [x,y]=project(t,a,values[3]);
          coords.plate+=cmd+round(x)+' '+round(y);
        }
        if(!compact || expanded){
          const slow=compact?box.height*2.5/3-box.scale*values[2]:lanes[2]-scale*values[2];
          coords.slow+=horizontal+round(slow);
        }
        coords.sum+=horizontal+round(lanes[3]-scale*values[3]);
      }
      for(const {key,group} of sweep.bands){
        for(const path of group.children)path.setAttribute('d',coords[key]);
      }
    }
    if(ghosts.length||sweep)queueTrace();
  }
  // 松开调幅滑杆后，在同一时刻标亮受影响的 2 Hz 分量与合成值。
  // 分解图和完整实验的纵轴不同，直接用各自的投影。两条快波始终保持原色。
  function illuminate(){
    if(!layout||reduced.matches||document.hidden||plot.closest('[hidden]'))return;
    clearTrace();
    const bands=[];
    function add(key,el,before,color){
      const g=document.createElementNS(el.namespaceURI,'g');
      g.setAttribute('aria-hidden','true');
      g.setAttribute('pointer-events','none');
      g.dataset.highlight=key;
      g.setAttribute('stroke',color);
      g.setAttribute('fill','none');
      g.setAttribute('stroke-linecap','round');
      g.setAttribute('stroke-linejoin','round');
      g.innerHTML='<path stroke-width="'+(key==='plate'?17:9)+'" stroke-opacity=".23"/>'+
        '<path stroke-width="'+(key==='plate'?5:2.8)+'"/>';
      el.insertBefore(g,before);
      bands.push({key,group:g});
    }
    if(mesh.mode===2)add('plate',overlay,overlay.querySelector('circle'),'#ed742e');
    if(compact && expanded){
      // 放入慢波自己的组，轴线和光标的排列不变。
      const slow=rows.children[2];
      add('slow',slow,slow.lastElementChild,'#5278ca');
    }else if(!compact)add('slow',svg,svg.querySelector('.mix-marker'),'#5278ca');
    add('sum',svg,svg.querySelector('.mix-marker'),'#df702d');
    sweep={start:performance.now(),bands};
    queueTrace();
  }
  function tracePlate() {
    const amplitude=Number(slider.value);
    if(mesh.mode===2 && !reduced.matches && !document.hidden && lastCurve && Math.abs(lastCurve.a-amplitude)>.002){
      if(ghosts.length>=7)ghosts.shift().path.remove();
      const path=document.createElementNS(overlay.namespaceURI,'path');
      path.setAttribute('d',lastCurve.d);
      path.setAttribute('opacity','.42');
      overlay.querySelector('.plate-history').append(path);
      ghosts.push({path,at:performance.now()});
      queueTrace();
    }
    const d = Array.from({length:361},(_,i)=>{
      const [x,y]=project(i/360,amplitude);
      return (i?'L':'M')+round(x)+' '+round(y);
    }).join('');
    lastCurve={a:amplitude,d};
    overlay.querySelectorAll('.plate-curve path').forEach(path=>path.setAttribute('d',d));
    overlay.querySelector('.wave-key').textContent='2 Hz · A = '+round(Number(slider.value));
  }
  printPlate();
  const mesh=window.riverHarmonics({engraving,home,copy,sample,reduced,onMode:showMode});
  // 逐点演示复用键盘、鼠标、触控共用的时间光标，严格按函数值相加。
  // 演示只播放到当前一秒末尾，导航和任何实际测量都优先接管；不发散写入学习进度。
  const follow=document.createElement('button');
  follow.type='button';
  follow.className='sum-follow';
  home.querySelector('.mix-caption').append(follow);
  let tracking=0;
  function stopTracking(){
    const playing=!!tracking;
    cancelAnimationFrame(tracking);
    tracking=0;
    follow.setAttribute('aria-pressed','false');
    follow.textContent=reduced.matches?'下一点':'逐点播放';
    if(playing)rememberWave();
  }
  stopTracking();
  follow.addEventListener('click',()=>{
    if(tracking)return stopTracking();
    mesh.stop();settleRows();endMotion(true);clearTrace();
    const start=time>=990?0:time;
    if(reduced.matches){readTime(Math.min(1000,start+25));rememberWave();return}
    const t0=performance.now();
    follow.setAttribute('aria-pressed','true');
    follow.textContent='停止读数';
    function tick(now){
      if(document.hidden||!compact||!layout)return stopTracking();
      readTime(Math.max(start,start+(now-t0)/8));
      if(time>=1000)return stopTracking();
      tracking=requestAnimationFrame(tick);
    }
    tracking=requestAnimationFrame(tick);
  });
  for(const name of ['pointerdown','keydown','click']){
    document.addEventListener(name,e=>{if(tracking&&e.target!==follow)stopTracking()},true);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTracking()});
  window.addEventListener('pagehide',stopTracking);
  window.addEventListener('popstate',stopTracking);
  reduced.addEventListener('change',stopTracking);
  const sumTerms=colors.map(()=>document.createElement('b'));
  caption.classList.add('live-sum');
  const initialLabel='立体分量图。横拖任意曲线，与下图同一时刻对齐。';
  function describe(){
    const value=Number(slider.value);
    const text=expanded&&compact?'14、6、2 Hz 三条分量与下方合成波共用时间光标':
      mesh.mode===1?'单边幅度谱。2 Hz 峰值 '+round(value)+'，6 Hz 峰值 0.35，14 Hz 峰值 0.18。可用下方滑杆调节 2 Hz 峰值。':
      mesh.mode===2?'三维幅度曲面。橙线为当前合成波。':initialLabel;
    engraving.setAttribute('aria-label',text);
  }
  // 立体图、频谱和幅度曲面观察同一秒波形，不重新初始化题目、幅度或采样时刻。
  function showMode(next){
    if(mesh.mode===next&&!expanded)return;
    clearTrace();endMotion(false);
    if(compact&&expanded){
      // 已经摊平的三行可直接收至谱峰，不穿插一帧立体图。
      mesh.setMode(next,true);
      setRows(false);
    }else{
      expanded=false;
      mesh.setMode(next,false);
    }
    describe();drawAmplitude();rememberWave();
  }
  mesh.setMode(0,true);describe();
  reduced.addEventListener?.('change',()=>{if(reduced.matches)clearTrace()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTrace()});
  window.addEventListener('pagehide',clearTrace);

  // 两个入口共用同一块画布、时间光标和滑杆。切换时只挪动节点，幅度、
  // 时刻和题目保持原值。首页只呈现合成线，进入完整实验后再展示各分量。
  function placeWave() {
    const onHome = !home.closest('[hidden]');
    // 先让右侧控件参与布局，再取绘图区宽度。首次进入时也能直接对齐目标曲线。
    if(!onHome)desk.classList.add('mix-ready');
    if (onHome === compact) return;
    clearTrace();
    cancelAnimationFrame(flight);
    flight=0;
    progress=Number(expanded);
    engraving.style.opacity='';
    box=null;
    lastCurve=null;
    compact = onHome;
    // 首屏的分解行由下方大图接续。窄屏和后退时也要恢复曲面的可见性。
    if(compact&&mesh.mode===2)mesh.setMode(0,true);
    describe();
    layout = null;
    if (compact) {
      home.querySelector('.course-print').append(engraving);
      actions.before(plot,control);
      quick.hidden = false;
    } else {
      desk.before(engraving);
      readings.before(plot);
      action.before(control);
    }
  }
  quick.addEventListener('click',()=>{
    mesh.stop();settleRows();
    clearTrace();
    endMotion(true);
    const target=Number(slider.value)===0 ? initialAmplitude : 0;
    demonstrate(time,target);
    quick.classList.toggle('slow-muted',target===0);
    illuminate();
  });

  // 缓存每条分量在单位幅度下的采样。拖动时只修改受 2 Hz 幅度影响的两条路径。
  const samples = Array.from({length:601},(_,i)=>sample(i/600,1));

  // 立体图或谱线散成三行时，始终使用同一个时间参数。起点来自当前投影，终点横坐标
  // 与下图的采样点对齐。过渡中的折线只表示展开动作，数值始终读自原始函数。
  function sizeRows(width) {
    const h=cover.clientHeight, w=cover.clientWidth;
    if(!w || !h) return;
    const inset=(width-w)/2;
    box={height:h,width,origin:inset,unit:w/840,scale:(h/6-4)/1.5};
    rows.setAttribute('viewBox','0 0 '+width+' '+h);
    rows.style.width=width+'px';
    rows.style.left=-inset+'px';
    rows.innerHTML=[0,1,2].map(i=>{
      const y=h*(i+.5)/3;
      return '<g><g class="harmonic-axis">'+
        '<path stroke="#bbc4ce" d="M'+layout.left+' '+y+'h'+layout.span+'"/>'+
        label(1,y-2,rowNames[i],colors[i],12,'start','font-weight="650"')+
        label(1,y+12,'',colors[i],12,'start','class="harmonic-read"')+
        '</g><path fill="none" stroke="'+colors[i]+'" stroke-width="1.85" stroke-linejoin="round"/>'+
        '<circle r="4" fill="'+colors[i]+'" stroke="white" stroke-width="1.4"/></g>';
    }).join('')+'<path stroke="#637080" stroke-dasharray="4 3" fill="none"/>';
  }
  // 三个分量错开出发。只在调幅或展开时重算折线，拖时间光标时只动三个读数。
  function drawRows(redraw) {
    if(!compact || !box || !layout) return;
    rows.style.visibility=progress?'visible':'hidden';
    engraving.style.opacity=String(Math.max(0,1-progress*1.7));
    if(!progress) return;
    const {height,origin,unit,scale}=box, {left,span}=layout;
    const a=Number(slider.value), instant=sample(time/1000,a);
    for(let i=0;i<3;i++){
      const g=rows.children[i];
      const u=Math.max(0,Math.min(1,(progress-.10*i)/.8));
      const p=u*u*(3-2*u);
      const lane=height*(i+.5)/3;
      const point=(t,component,total)=>{
        // 展开的最后一帧不再计算曲面。
        const x=left+span*t, y=lane-scale*component;
        if(p===1)return [x,y];
        const [px,py]=mesh.point(i,t,component,total);
        return [x*p+(1-p)*(origin+unit*px),y*p+(1-p)*unit*py];
      };
      if(redraw) {
        g.setAttribute('opacity',Math.min(1,u*4));
        g.firstElementChild.setAttribute('opacity',Math.max(0,(p-.6)/.4));
        let d='';
        for(let n=0;n<=600;n+=2) {
          const v=samples[n], slow=v[2]*a;
          const [x,y]=point(n/600,i===2?slow:v[i],v[0]+v[1]+slow);
          d+=(n?'L':'M')+round(x)+' '+round(y);
        }
        g.children[1].setAttribute('d',d);
      }
      const [x,y]=point(time/1000,instant[i],instant[3]);
      g.lastElementChild.setAttribute('cx',x);
      g.lastElementChild.setAttribute('cy',y);
      g.querySelector('.harmonic-read').textContent=round(Math.abs(instant[i])<.005?0:instant[i]);
    }
    rows.lastElementChild.setAttribute('d','M'+(left+span*time/1000)+' 2V'+height);
    rows.lastElementChild.setAttribute('opacity',Math.max(0,(progress-.7)/.3));
  }
  function setRows(next,instant=false) {
    cancelAnimationFrame(flight);
    expanded=next;
    home.classList.toggle('course-resolved',next);
    if(!next)caption.textContent=captionDefault;
    unfold.textContent=next?'回到立体图':'分解波形';
    unfold.setAttribute('aria-pressed',String(next));
    unfold.setAttribute('aria-label',next?'回到立体图':'分解波形，查看三条正弦分量');
    describe();
    if(!compact || !layout)return;
    const previous=progress, delta=Number(next)-previous;
    const start=performance.now();
    function step(t){
      const p=instant||!delta||reduced.matches||document.hidden ? 1 :
        Math.min(1,Math.max(0,t-start)/(630*Math.abs(delta)));
      progress=p===1?Number(next):previous+delta*p;
      drawRows(true);
      // 从谱线展开时一直使用谱峰作为路径起点，完全摊开后再切换后台的立体画布。
      if(p===1&&next&&mesh.mode===1)mesh.setMode(0,true);
      flight=p===1?0:requestAnimationFrame(step);
    }
    step(start);
  }
  unfold.addEventListener('click',()=>{
    clearTrace();
    mesh.stop();
    if(expanded&&mesh.mode!==0)mesh.setMode(0,true);
    setRows(!expanded);
    drawAmplitude();
    rememberWave();
  });
  function settleRows(){
    if(flight)setRows(expanded,true);
  }
  reduced.addEventListener?.('change',settleRows);
  document.addEventListener('visibilitychange',settleRows);
  window.addEventListener('pagehide',settleRows);
  function pathData(k,amplitude) {
    const {left,span,lanes,scale} = layout;
    return samples.map((row,i)=>{
      const value = k===3 ? row[0]+row[1]+row[2]*amplitude : (k===2 ? row[2]*amplitude : row[k]);
      return (i?'L':'M')+round(left+i*span/600)+' '+round(lanes[k]-value*scale);
    }).join('');
  }
  function drawAmplitude() {
    if (!layout) return;
    const amplitude = Number(slider.value);
    output.value = round(amplitude);
    slider.style.setProperty('--position',(100 * amplitude / slider.max)+'%');
    const sum = pathData(3,amplitude);
    svg.querySelector('.mix-fill').setAttribute('d',sum+'Z');
    svg.querySelector('.mix-original').setAttribute('visibility',(compact || lesson===0) && amplitude!==initialAmplitude?'visible':'hidden');
    if (compact) {
      const muted=(transition?.amplitude??amplitude)===0;
      const instruction=muted ? '恢复慢波' : '去掉慢波';
      if(quick.textContent!==instruction)quick.textContent=instruction;
      quick.classList.toggle('slow-muted',muted);
      referenceLabel.textContent = amplitude===initialAmplitude ? (expanded?'横拖对齐读数':'橙线为合成波形') : '虚线为初始波形';
      if(mesh.mode===1 && !expanded){
        caption.classList.remove('live-sum');
        caption.textContent=layout.span<390?'幅度谱 · 纵拖 2 Hz':'单边幅度谱 · 峰值';
        referenceLabel.textContent='纵拖 2 Hz 谱线';
      }
      if(!expanded)describe();
      referenceLabel.classList.toggle('aligned',mesh.mode===1||expanded&&amplitude===initialAmplitude);
      drawRows(true);
      referenceLabel.classList.toggle('comparing',amplitude!==initialAmplitude);
    }
    else svg.querySelector('.mix-slow').setAttribute('d',pathData(2,amplitude));
    svg.querySelector('.mix-sum').setAttribute('d',sum);
    if(mesh.mode===2)tracePlate();
    if(!compact&&mesh.mode===1)describe();
    readTime(time);
  }

  // 屏宽、实验或显示方式变化时才重建坐标。各分量及总和共用同一纵向刻度。
  function draw() {
    const width = Math.round(plot.clientWidth);
    if (!width) return;
    clearTrace();
    if (compact) {
      const left = 64, height = width<480 ? 74 : 88, mid = height/2;
      const span = width-left-6;
      layout = {left,span,lanes:[mid,mid,mid,mid],scale:(mid-5)/2.03};
      sizeRows(width);
      svg.setAttribute('viewBox','0 0 '+width+' '+height);
      svg.setAttribute('width',width);
      svg.setAttribute('height',height);
      svg.innerHTML = '<title>合成波形，横向拖动查看每一时刻的读数</title>'+
        label(1,mid-6,'',colors[3],15,'start','data-value="3" font-weight="600"')+
        label(1,mid+14,'','#526076',12,'start','class="course-time"')+
        '<path d="M'+left+' '+mid+'h'+span+'" stroke="#b9c1cb"/>'+
        '<path class="mix-fill" fill="#e6e9ee"/>'+
        '<path class="mix-original" d="'+pathData(3,initialAmplitude)+'" stroke="#727f92" stroke-width="1.3" stroke-dasharray="4 4" fill="none"/>'+
        '<path class="mix-sum" fill="none" stroke="#a64a28" stroke-linejoin="round" stroke-width="2"/>'+
        '<g class="mix-marker"><path stroke="#687486" d="M0 5V'+(height-5)+'" stroke-dasharray="3 3"/>'+
        '<circle r="4.5" fill="#a64a28" stroke="#faf9f4" stroke-width="1.6"/></g>';
      drawAmplitude();
      return;
    }
    const small = width < 480, left = small ? 52 : 72, right = width - (small ? 8 : 14);
    const span = right-left, scale = small ? 18 : 22;
    const lanes = small ? [27,68,123,207] : [26,75,133,231];
    if (!split) lanes.fill(lanes[1]+8,0,3);
    const height = small ? 281 : 317;
    const bottom = height-33;
    const axis = '#a3acb9', tick = '#536173';
    layout = {left,right,span,scale,lanes,small};
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.setAttribute('width',width);
    svg.setAttribute('height',height);
    let html = '<title>14、6、2 Hz 正弦分量与瞬时合成值，共用纵轴比例</title>';
    for(let i=0;i<=20;i++){
      const x = left + span*i/20;
      html += '<path d="M'+x+' 7V'+bottom+'" stroke="'+axis+'" opacity="'+(i%5 ? .24 : .6)+'" stroke-dasharray="'+(i%5 ? '2 4' : '0')+'"/>';
      if (!(i%5)) html += label(x,height-10,['0','0.25','0.5','0.75','1 秒'][i/5],tick,small?12:13,i===20?'end':i===0?'start':'middle');
    }
    for (const [k,y] of lanes.entries()) {
      if (k===3 || k===0 || split) html += '<path d="M'+left+' '+y+'H'+right+'" stroke="'+axis+'"/>';
      const textY = !split && k<3 ? (small?39:55)+k*(small?42:50) : y;
      html += label(1,textY-2,rowNames[k],colors[k],small?12:14,'start','font-weight="650"');
      html += label(1,textY+14,'',tick,small?12:13,'start','data-value="'+k+'"');
      if (k===3) html+='<path class="mix-fill" fill="#e4e8ef"/>'+
        '<path class="mix-original" d="'+pathData(k,initialAmplitude)+'" stroke="#96614d" stroke-width="1.45" stroke-dasharray="5 4" fill="none"/>';
      const curve = k<2 ? 'd="'+pathData(k,1)+'"' : 'class="'+(k===2?'mix-slow':'mix-sum')+'"';
      html+='<path '+curve+(k<3?' data-component="'+k+'"':'')+' fill="none" stroke="'+colors[k]+'" stroke-width="'+(k===3?2.35:1.8)+'" stroke-linejoin="round"/>';
    }
    if (lesson===2) html+='<g class="mix-origin" transform="translate('+(left+span*initialTime/1000)+' 0)">'+
      '<path d="M0 6V'+bottom+'" stroke="#a0522f" stroke-width="1.4" stroke-dasharray="5 4"/>'+
      lanes.map(()=>'<circle r="3.5" stroke="#a0522f" stroke-width="1.6" fill="#faf9f4"/>').join('')+'</g>';
    html+='<g class="mix-marker"><path stroke="#6b7480" stroke-width="1.2" stroke-dasharray="4 3" d="M0 6V'+bottom+'"/>'+
      colors.map(c=>'<circle r="4.1" fill="'+c+'" stroke="white" stroke-width="1.6"/>').join('')+'</g>';
    svg.innerHTML = html;
    drawAmplitude();
  }

  // 指针、触摸和键盘共用毫秒坐标。单独移动光标时保留所有曲线，避免频繁创建路径。
  function readTime(ms) {
    time = Math.max(0,Math.min(1000,Math.round(ms)));
    if (!layout) return;
    const {left,span,scale,lanes} = layout;
    const values = sample(time/1000);
    const marker = svg.querySelector('.mix-marker');
    marker.setAttribute('transform','translate('+(left+span*time/1000)+' 0)');
    marker.querySelectorAll('circle').forEach((point,i)=>point.setAttribute('cy',lanes[i]-scale*values[compact?3:i]));
    if (!compact && lesson===2) {
      const origin = svg.querySelector('.mix-origin');
      const reference = sample(initialTime/1000);
      origin.setAttribute('visibility',time===initialTime?'hidden':'visible');
      origin.querySelectorAll('circle').forEach((point,i)=>point.setAttribute('cy',lanes[i]-scale*reference[i]));
    }
    mesh.update(Number(slider.value),time,compact,compact&&expanded);
    const formatted = values.map(v=>round(Math.abs(v)<.005?0:v));
    svg.querySelectorAll('[data-value]').forEach(el=>{el.textContent=formatted[el.dataset.value];});
    plot.setAttribute('aria-valuenow',time);
    plot.setAttribute('aria-valuetext',time+' 毫秒，'+formatted.map((v,i)=>rowNames[i]+' '+v).join('，'));
    const [x,y] = project(time/1000,Number(slider.value));
    const dot = overlay.querySelector('circle');
    dot.setAttribute('cx',x);
    dot.setAttribute('cy',y);
    if (compact) {
      svg.querySelector('.course-time').textContent=time+' ms';
      drawRows(false);
      if(expanded||mesh.mode===0){
        // 按图上从高频到低频的顺序求和，独立舍入引起的末位差用近似号提示。
        const same=Math.abs(formatted.slice(0,3).reduce((sum,v)=>sum+Number(v),0)-Number(formatted[3]))<.001;
        const terms=formatted.slice(0,3).map((v,i)=>(v.startsWith('-')?'− ':(i?'+ ':''))+v.replace('-',''));
        if(caption.firstChild!==sumTerms[0]){
          caption.classList.add('live-sum');
          caption.replaceChildren(...sumTerms);
        }
        terms.push((same?'= ':'≈ ')+formatted[3].replace('-','−'));
        sumTerms.forEach((el,i)=>{if(el.textContent!==terms[i])el.textContent=terms[i]});
      }
      return;
    }
    hint.textContent = time+' ms';
    // 各项独立四舍五入，末位不一致时用近似号，避免误读成精确等式。
    const exact = Math.abs(formatted.slice(0,3).reduce((n,v)=>n+Number(v),0)-Number(formatted[3]))<.001;
    const terms = [2,1,0].map((k,i)=>{
      const value = formatted[k];
      const sign = value.startsWith('-') ? '−' : (i ? '+' : '');
      return '<span style="color:'+colors[k]+'">'+sign+value.replace('-','')+'</span>';
    });
    readout.innerHTML = terms.join(' ')+' <b>'+(exact?'=':'≈')+' '+formatted[3].replace('-','−')+'</b>';
    // 解释区为读屏状态消息，避免每一帧都宣读一个临时答案。
    if (!transition) explain(values);
  }
  function changeView(isSplit) {
    split = isSplit;
    for (const button of views) button.setAttribute('aria-pressed',String((button.dataset.riverView==='split') === split));
    draw();
  }
  plot.tabIndex=0;
  plot.setAttribute('role','slider');
  plot.setAttribute('aria-label','波形时间光标，方向键移动，按住 Shift 粗调');
  plot.setAttribute('aria-valuemin','0');
  plot.setAttribute('aria-valuemax','1000');
  plot.addEventListener('keydown',e=>{
    const delta=e.shiftKey?25:1;
    const next={Home:0,End:1000,PageUp:time+100,PageDown:time-100,ArrowLeft:time-delta,ArrowDown:time-delta,ArrowUp:time+delta,ArrowRight:time+delta};
    if (Object.hasOwn(next,e.key)) { e.preventDefault(); mesh.stop(); clearTrace(); endMotion(false); readTime(next[e.key]); rememberWave(); }
  });
  // 横向拖动题图或时域图时，用各自的坐标逆变换找到同一个采样时刻。
  // 橙线起点随幅度沿深度轴移动，不能直接把整张题图宽度当作一秒。
  function enableCursor(surface) {
    let lane=0, stem=false;
    // 频谱横轴是频率，只有左边的谱线代表可变振幅，不能把横拖误当读时间。
    function coords(e){
      const b=engraving.getBoundingClientRect();
      return [840*(e.clientX-b.left)/b.width,328*(e.clientY-b.top)/b.height];
    }
    function point(e) {
      if (!layout) return;
      if (surface===engraving && !(compact && expanded)) {
        const [x,y]=coords(e);
        if(mesh.mode===1){
          if(stem){
            slider.value=round(Math.min(1.5,Math.max(0,(266-y)/147)));
            drawAmplitude();
          }
          return;
        }
        readTime(mesh.mode===0?mesh.timeAt(x,lane):(x-project(0,Number(slider.value))[0])*1000/578);
      } else {
        const rect=svg.getBoundingClientRect();
        readTime((e.clientX-rect.left-layout.left)*1000/layout.span);
      }
    }
    // 触摸时区分轻点、横向读数和沿页面上下滚动，手指滚过图表不会打乱当前一步。
    let touchOrigin,dragging=false;
    surface.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0) return;
      clearTrace();
      settleRows();
      mesh.stop();
      stem=false;
      if(surface===engraving&&!(compact&&expanded)){
        const [x,y]=coords(e);
        if(mesh.mode===1){
          if(Math.abs(x-175)>60||y>290)return;
          stem=true;
        }else if(mesh.mode===0)lane=mesh.lane(x,y);
      }
      surface.setPointerCapture(e.pointerId);
      if (e.pointerType==='touch') {
        touchOrigin={id:e.pointerId,x:e.clientX,y:e.clientY};
        dragging=false;
      }
      else { endMotion(false); point(e); }
    });
    surface.addEventListener('pointermove',e=>{
      if (!e.isPrimary) return;
      if (touchOrigin?.id===e.pointerId) {
        const dx = Math.abs(e.clientX-touchOrigin.x);
        const dy=Math.abs(e.clientY-touchOrigin.y);
        if(stem?dy<5||dy<dx:dx<5||dx<dy)return;
        touchOrigin=null;
        dragging=true;
        endMotion(false);
      }
      // 鼠标路过图表或滚动页面时，保留刚才选中的时刻。
      if (surface.hasPointerCapture(e.pointerId)) point(e);
    });
    // 部分触屏浏览器会把快拖后的第一次轻触当作停止惯性滚动。只接管已经识别的横拖。
    surface.addEventListener('touchmove',e=>{
      if (dragging && e.touches.length===1 && e.cancelable) e.preventDefault();
    },{passive:false});
    surface.addEventListener('pointerup',e=>{
      if (!e.isPrimary) return;
      dragging=false;
      if (touchOrigin?.id!==e.pointerId) { rememberWave(); return; }
      if (Math.hypot(e.clientX-touchOrigin.x,e.clientY-touchOrigin.y)<9) { endMotion(false); point(e); }
      touchOrigin=null;
      rememberWave();
    });
    for (const type of ['pointercancel','lostpointercapture']) {
      surface.addEventListener(type,()=>{touchOrigin=null;dragging=false;});
    }
  }
  enableCursor(plot);
  enableCursor(engraving);
  // 分量叠合途中再次切换时，沿用当前屏幕位置。只在点击时读取矩阵，不在动画帧里测量布局。
  const laneMoves=new Set();
  function settleLanes(){
    for(const motion of laneMoves)motion.cancel();
    laneMoves.clear();
  }
  reduced.addEventListener?.('change',()=>{if(reduced.matches)settleLanes()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)settleLanes()});
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting)return;
      stopTracking();
      settleRows();
      settleLanes();
      endMotion(true);
      clearTrace();
    }).observe(plot);
  }
  views.forEach(b=>b.addEventListener('click',()=>{
    const next = b.dataset.riverView==='split';
    if (split===next) return;
    endMotion(true);
    const old = layout.lanes.slice();
    if(laneMoves.size){
      svg.querySelectorAll('[data-component]').forEach((curve,i)=>{
        const matrix=getComputedStyle(curve).transform;
        if(matrix!=='none')old[i]+=new DOMMatrixReadOnly(matrix).m42;
      });
      settleLanes();
    }
    changeView(next);
    rememberWave();
    // 叠合只沿纵向移动各行，曲线和对应采样点使用同一位移，横轴、幅度和总和不变。
    if (reduced.matches || !svg.animate) return;
    const curves = svg.querySelectorAll('[data-component]');
    const points = svg.querySelectorAll('.mix-marker circle');
    const origin = svg.querySelectorAll('.mix-origin circle');
    curves.forEach((path,i)=>{
      const shift = old[i] - layout.lanes[i];
      for (const el of [path, points[i], origin[i]]) {
        if(!el)continue;
        const motion=el.animate([{transform:'translateY('+shift+'px)'},{transform:'translateY(0)'}],
          {duration:260,easing:'cubic-bezier(.2,.7,.3,1)'});
        laneMoves.add(motion);
        motion.onfinish=motion.oncancel=()=>laneMoves.delete(motion);
      }
    });
  }));
  slider.addEventListener('pointerdown',()=>{mesh.stop();settleRows();settleLanes();clearTrace();endMotion(false)});
  slider.addEventListener('input',()=>{mesh.stop();settleRows();settleLanes();if(sweep)clearTrace();endMotion(false); drawAmplitude();});
  slider.addEventListener('change',rememberWave);
  slider.addEventListener('change',illuminate);
  reset.addEventListener('click',()=>{ startLesson(compact ? 0 : lesson); rememberWave(); illuminate(); });
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(plot);
  else window.addEventListener('resize',draw);
  document.addEventListener('learning-topic-change',()=>{
    clearTrace();
    endMotion(false);
    placeWave();
    draw();
  });

  // 只随当前浏览历史项保留实验快照，不写入长期学习进度。不在 pointermove 或动画帧中
  // 频繁写历史。导航前先提交当前目标，冷加载返回也能一次恢复题目、幅度、时刻与视图。
  function saveWave() {
    if (transition) endMotion(true);
    else rememberWave();
  }
  function rememberWave() {
    if (plot.closest('[hidden]')) return;
    const riverWave = {lesson,time,split,expanded,projection:mesh.mode,amplitude:Number(slider.value)};
    try { history.replaceState({...history.state, riverWave}, ''); } catch { /* 本地文件可禁用历史写入 */ }
  }
  function restoreWave() {
    const saved = history.state?.riverWave;
    if (saved && Number.isInteger(saved.lesson) && lessons[saved.lesson] &&
        Number.isInteger(saved.time) && saved.time>=0 && saved.time<=1000 &&
        typeof saved.split==='boolean' && Number.isFinite(saved.amplitude) &&
        saved.amplitude>=0 && saved.amplitude<=Number(slider.max)) {
      mesh.setMode(saved.projection===1?1:saved.projection===2&&!compact?2:0,true);
      setRows(saved.expanded===true&&mesh.mode===0,true);
      startLesson(saved.lesson,saved);
    } else {
      mesh.setMode(0,true);
      setRows(false,true);
      startLesson(0);
    }
  }
  document.addEventListener('click',e=>{ if (e.target.closest('a[href]')) saveWave(); },true);
  // 浏览器后退切换同一文档的路由时不会触发 pageshow。路由先把控件放好，
  // 再按本条历史记录恢复，防止两次访问同一个实验时读到另一条记录的幅度。
  window.addEventListener('popstate',()=>{ if (!plot.closest('[hidden]')) restoreWave(); });
  window.addEventListener('pagehide',saveWave);
  window.addEventListener('pageshow',event=>{ if (!event.persisted && history.state?.riverWave) restoreWave(); });
  placeWave();
  restoreWave();
  // 首屏合成线与立体分量图同步显影，首个操作接管时立即停止。
  if(compact&&!reduced.matches&&!history.state?.riverWave){
    requestAnimationFrame(()=>{
      if(!compact||document.hidden)return;
      const curve=svg.querySelector('.mix-sum');
      if(!curve)return;
      const len=curve.getTotalLength();
      const reveal=curve.animate([{strokeDasharray:String(len),strokeDashoffset:String(len)},{strokeDasharray:String(len),strokeDashoffset:'0'}],
        {duration:1320,easing:'cubic-bezier(.2,.2,.27,1)'});
      const finish=()=>{mesh.stop(); reveal.cancel()};
      home.addEventListener('pointerdown',finish,{once:true});
      home.addEventListener('keydown',finish,{once:true});
    });
  }
})();
