/* 三课共用一台模拟电子秤。本地续读书签只保存课次、实验条件和时刻，与自检记录分开。 */
(() => {
  'use strict';
  const root = document.querySelector('.course-reader');
  if (!root) return;
  const field = name => root.querySelector('.lesson-' + name);
  const chart = field('chart');
  const options = field('picks');
  const lessons = [
    {
      title:'分清信号和干扰',
      scene:'桌上的电子秤每隔 10 毫秒读一次数。100 克砝码一直没动，旁边的小电机却让桌面不停振动。',
      prompt:'关掉电机，哪部分变化消失了？',
      choices:[[1,'电机开'],[0,'电机关']],
      next:['#lesson-2','下一课 · 用平均值滤波']
    },
    {
      title:'用平均值滤波',
      scene:'现在电机必须一直开着。试着把最近几次读数加起来，除以次数，用这个平均值显示重量。',
      prompt:'取几次读数，显示会更稳？',
      next:['#lesson-3','下一课 · 判断响应延迟']
    },
    {
      title:'判断响应延迟',
      scene:'关掉电机，在 0 毫秒时放上 100 克砝码，此后每 10 毫秒读一次。怎样既能减小抖动，又让显示值在 20 毫秒内达到 50 克？',
      prompt:'这三种设置里，哪种最合适？',
      next:['simulation.html?scenario=pressure&algorithm=fir','试试压力传感器的滑动平均']
    }
  ];
  const windows = [[1,'不平均'],[5,'平均 5 次'],[9,'平均 9 次']];
  const selections = [1,1,9];
  // 采样时刻和滤波窗口分别保留。来回切换 1、5、9 次时始终对比同一笔输入。
  const cursorMs = [0,100,20];
  const resumeKey='river.signal.balance.v1';
  const resume=document.querySelector('.course-doors .course-primary');
  const aside=document.querySelector('.course-last');
  const picks=[...document.querySelectorAll('.course-route a')];
  let previous=-1;
  function offerResume(){
    if(previous<0)return;
    const setting=(lessons[previous].choices||windows).find(([value])=>value===selections[previous]);
    resume.href='#lesson-'+(previous+1);
    resume.firstChild.nodeValue='继续第 '+(previous+1)+' 课 ';
    aside.textContent='上次在「'+lessons[previous].title+'」 · '+setting[1]+' · '+cursorMs[previous]+' ms';
    aside.hidden=false;
    picks.forEach((link,i)=>link.classList.toggle('is-last',i===previous));
  }
  // 从本机恢复时严格校验数字，不使用记录中的地址。拒绝储存仍能在本页继续。
  try{
    const saved=JSON.parse(localStorage.getItem(resumeKey));
    if(Number.isInteger(saved?.index)&&lessons[saved.index]){
      previous=saved.index;
      lessons.forEach((item,i)=>{
        if((item.choices||windows).some(([v])=>saved.picks?.[i]===v))selections[i]=saved.picks[i];
        const t=saved.times?.[i];
        if(Number.isInteger(t)&&t%10===0&&t>=(i===2?-40:0)&&t<=(i===2?140:300))cursorMs[i]=t;
      });
      offerResume();
    }
  }catch{}
  function saveLesson(){
    if(active<0)return;
    previous=active;
    try{localStorage.setItem(resumeKey,JSON.stringify({index:active,picks:selections,times:cursorMs}))}catch{}
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const readout = field('sample');
  const detail = field('math');
  const transport=document.createElement('div');
  transport.className='lesson-transport';
  transport.innerHTML='<button type="button" class="lesson-play">逐点播放</button>'+
    '<span class="lesson-window"></span><button type="button" class="lesson-advance">下一笔 →</button>';
  readout.after(transport);
  const play=field('play'), advance=field('advance'), windowLabel=field('window');
  let geometry, comparison, pulse;
  let active = -1;
  const ink = '#29497d', copper = '#a44f2b', muted = '#657483';
  const format = n => String(+n.toFixed(1));

  // 采样间隔为 10 毫秒。前两课取相同的 300 毫秒稳态片段，允许取片段开始前的读数。
  // 第三课在放上砝码之前始终空秤，特意去掉振动，以便单独辨认延迟。
  const reading = n => 100 + 4 * Math.cos(n * Math.PI / 5) + 2 * Math.cos(n * Math.PI / 3);
  const step = n => n >= 0 ? 100 : 0;
  function series(index, value) {
    const source = index === 2 ? step : reading;
    const count = index === 0 ? 1 : value;
    return Array.from({length:index === 2 ? 19 : 31}, (_,i) => {
      const n = index === 2 ? i - 4 : i;
      let sum = 0;
      for (let j=0; j<count; j++) sum += source(n-j);
      return {time:n*10, raw:index === 0 ? 100 : source(n), y:index === 0 && !value ? 100 : sum/count, sum, count};
    });
  }
  function path(data, key, x, y, stepped) {
    return data.map((p,i) => {
      const a = x(p.time).toFixed(2), b = y(p[key]).toFixed(2);
      return i === 0 ? 'M'+a+' '+b : stepped ? 'H'+a+'V'+b : 'L'+a+' '+b;
    }).join('');
  }
  // 首页小图与课堂共用取样函数，三条线分别预告抖动、平滑和响应的差异。
  document.querySelectorAll('.course-route svg').forEach((svg,i) => {
    const data = series(i,[1,9,9][i]);
    const x = t => i === 2 ? 2+(t+40)*.75 : 2+t*.45;
    const y = v => i === 2 ? 40-v*.34 : 23-(v-100)*3.1;
    svg.innerHTML = '<path fill="none" stroke="#98a5b4" stroke-dasharray="3 3" d="'+path(data,'raw',x,y,i===2)+'"/>'+
      '<path fill="none" stroke="'+ink+'" stroke-width="1.6" d="'+path(data,'y',x,y,i===2)+'"/>';
  });

  /** 重画当前课堂的图。宽高取自容器，窄屏减少时间刻度，横竖屏切换时保留选项。 */
  function draw() {
    const width = chart.clientWidth, height = chart.clientHeight;
    if (active < 0 || !width || !height) return;
    const data = series(active,selections[active]);
    const timed = active === 2;
    const left = 34, right = width-14, top = 14, bottom = height-28;
    const x = t => left+(right-left)*(timed ? (t+40)/180 : t/300);
    const y = v => bottom-(bottom-top)*(timed ? v/100 : (v-92)/16);
    const line = (a,b,c,d,color,dash='') => '<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+color+'" stroke-dasharray="'+dash+'"/>';
    const text = (a,b,label,anchor='middle',color=muted) => '<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" font-size="12" fill="'+color+'">'+label+'</text>';
    let svg = '';
    for (const value of timed ? [0,25,50,75,100] : [92,96,100,104,108]) {
      svg += line(left,y(value),right,y(value),'#d8d9d4') + text(left-8,y(value)+4,value,'end');
    }
    const ticks = timed ? [-40,0,40,80,120] : width < 430 ? [0,100,200,300] : [0,50,100,150,200,250,300];
    for (const t of ticks) svg += text(x(t),bottom+20,t);
    const raw = path(data,'raw',x,y,timed), shown = path(data,'y',x,y,timed);
    // 只在同一课内做对照。上一组设置仍由原始采样计算，保证时间、刻度与本次完全一致。
    const prior=comparison ? series(active,comparison[0]) : null;
    if(prior)svg+='<path stroke="#447a71" stroke-width="1.7" stroke-dasharray="2 3" fill="none" d="'+path(prior,'y',x,y,timed)+'"/>';
    svg += '<path stroke="'+(active===0 ? copper : muted)+'" stroke-width="1.6" stroke-dasharray="5 4" fill="none" d="'+raw+'"/>'+
      '<path stroke="'+ink+'" stroke-width="2.4" stroke-linejoin="round" fill="none" d="'+shown+'"/>';
    for (const p of data) svg += '<circle cx="'+x(p.time)+'" cy="'+y(p.y)+'" r="2.4" fill="'+ink+'"/>';
    if (timed) {
      const first = data.find(p=>p.y>=50);
      svg += line(left,y(50),right,y(50),copper,'4 4') + line(x(first.time),y(first.y),x(first.time),bottom,copper,'4 4')+
        '<circle cx="'+x(first.time)+'" cy="'+y(first.y)+'" r="5" fill="'+copper+'" stroke="#fff"/>'+
        text(right-4,y(50)+18,'过半 '+first.time+' 毫秒','end',copper);
    }
    chart.innerHTML = '<svg viewBox="0 0 '+width+' '+height+'" aria-hidden="true">'+
      '<rect class="sample-window" fill="#315692" opacity=".085" y="'+top+'" height="'+(bottom-top)+'"/>'+svg+
      '<g class="window-dots" stroke="white" stroke-width="1.2" fill="'+copper+'"></g>'+
      '<line class="sample-mark" stroke="'+ink+'" opacity=".75" y1="'+top+'" y2="'+bottom+'"/>'+
      (prior?'<g class="sample-compare" stroke="#447a71" stroke-width="2.5">'+
        '<path pathLength="1"/><circle r="4.5" fill="white"/></g>':'')+
      '<circle class="sample-point" r="5.5" fill="'+ink+'" stroke="#fff" stroke-width="2"/></svg>';
    geometry = {data,left,right,x,y,prior};
    inspect(cursorMs[active]);
  }

  /** 以当前课堂的采样点为唯一数据源。时间输入以毫秒计，钳制到图内并吸附 10 毫秒格点。
   * 前几笔平均允许用到可视区左侧的数据，所以明细仍列出完整窗口，背景色仅标出可见部分。
   */
  function inspect(ms) {
    if (!geometry || active < 0) return;
    const {data,left,x,y} = geometry;
    const pos = Math.max(0,Math.min(data.length-1,Math.round((ms-data[0].time)/10)));
    const p = data[pos];
    if(geometry.position===pos)return;
    geometry.position=pos;
    cursorMs[active] = p.time;
    const cx = x(p.time);
    const start = p.time-(p.count-1)*10;
    // 只标出实际参与运算的原始点，空秤时间和图外更早的样本仍计入窗口。
    // 相邻两帧重叠的点复用原来的节点，撤去最老的一笔，单独强调新读数。
    const dots=chart.querySelector('.window-dots');
    const included=active===0?[]:data.slice(Math.max(0,pos-p.count+1),pos+1);
    const known=new Map([...dots.children].map(dot=>[+dot.dataset.ms,dot]));
    for(const item of included){
      if(known.delete(item.time))continue;
      const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
      dot.dataset.ms=item.time;
      dot.setAttribute('cx',x(item.time));dot.setAttribute('cy',y(item.raw));
      dot.setAttribute('r','4');dots.append(dot);
      if(!reduced.matches && p.count>1 && item===p){
        dot.animate?.([{r:'7px'},{r:'4px'}],{duration:255,easing:'ease-out'});
      }
    }
    for(const old of known.values())old.remove();
    windowLabel.textContent=active===0?'每笔间隔 10 ms':p.count===1?'只取当前读数':
      '取最近 '+p.count+' 笔'+(included.length<p.count?'（含图外）':'');
    advance.textContent=pos===data.length-1?'回到起点':'下一笔 →';
    const band = chart.querySelector('.sample-window');
    band.setAttribute('x',Math.max(left,x(start)));
    band.setAttribute('width',Math.max(0,cx-Math.max(left,x(start))));
    const mark = chart.querySelector('.sample-mark');
    mark.setAttribute('x1',cx);
    mark.setAttribute('x2',cx);
    const point = chart.querySelector('.sample-point');
    point.setAttribute('cx',cx);
    point.setAttribute('cy',y(p.y));
    const rawLabel = active===0 ? '砝码' : '原始';
    const display = active===0 ? '读数' : '显示';
    const labels = [p.time+' ms',rawLabel+' '+format(p.raw)+' g',display+' '+format(p.y)+' g'];
    [...readout.children].forEach((span,i)=>{span.textContent = labels[i];});
    if(geometry.prior){
      const old=geometry.prior[pos].y;
      const guide=chart.querySelector('.sample-compare');
      // 光标移动时不播放过渡，始终指向同一毫秒的两笔结果。重合时让蓝色实心点优先。
      guide.setAttribute('transform','translate('+cx+' 0)');
      guide.setAttribute('visibility',Math.abs(old-p.y)<1e-8?'hidden':'visible');
      guide.firstElementChild.setAttribute('d','M0 '+y(old)+'V'+y(p.y));
      guide.lastElementChild.setAttribute('cy',y(old));
      const note='上次 · '+comparison[1]+' '+format(old)+' g';
      field('key').lastElementChild.textContent=note;
      labels.push(note);
    }
    chart.setAttribute('aria-valuenow',p.time);
    chart.setAttribute('aria-valuetext',labels.join('，').replace(' ms',' 毫秒').replaceAll(' g',' 克'));
    if (active===0) {
      const noise = p.y-p.raw;
      detail.textContent = '电子秤读数 = 砝码重量 + 振动干扰。此时干扰为 '+(noise>0.05?'+':'')+format(noise)+' 克。';
    } else if (p.count===1) {
      detail.textContent = '直接显示当前这笔读数。切换成平均 5 次，看看哪些点一起参与了计算。';
    } else {
      const source = active === 2 ? step : reading;
      const readings = Array.from({length:p.count},(_,j)=>format(source(start/10+j)));
      detail.textContent = start+' 至 '+p.time+' 毫秒的 '+p.count+' 笔读数为 '+readings.join('、')+
        ' 克。总和约 '+format(p.sum)+' 克，除以 '+p.count+' 后约为 '+format(p.y)+' 克。计算使用未舍入的读数。'+
        (start<data[0].time?' 窗口包含图外更早的读数。':'');
    }
  }
  // 播放是放慢后的采样过程。每次只推进真实的 10 毫秒，抵达末点即停。
  // 用户改参数或接手拖动时立即让出控制，不对离屏时间补帧。
  let timer=0;
  function pause(){
    clearTimeout(timer);
    timer=0;
    play.textContent='逐点播放';
    saveLesson();
  }
  function nextSample(){
    const {data}=geometry;
    const t=cursorMs[active];
    inspect(t===data.at(-1).time?data[0].time:t+10);
  }
  function tick(){
    if(active<0||document.hidden||root.closest('[hidden]'))return pause();
    nextSample();
    if(cursorMs[active]===geometry.data.at(-1).time)return pause();
    timer=setTimeout(tick,360);
    play.textContent='暂停播放';
  }
  play.addEventListener('click',()=>timer?pause():tick());
  advance.addEventListener('click',()=>{pause();nextSample();saveLesson()});
  root.addEventListener('focusout',event=>{if(!root.contains(event.relatedTarget))pause()});
  document.addEventListener('visibilitychange',pause);
  window.addEventListener('pagehide',pause);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)pause();
  }).observe(chart);
  // 普通点按与横拖均能选中样本。纵向手势留给页面，避免滚动时改动课堂读数。
  let contact;
  function atPointer(event) {
    if (!geometry) return;
    const {data,left,right}=geometry;
    const ratio=(event.clientX-chart.getBoundingClientRect().left-left)/(right-left);
    inspect(data[0].time+ratio*10*(data.length-1));
  }
  chart.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    pause();
    chart.setPointerCapture(event.pointerId);
    contact={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    if (event.pointerType!=='touch') atPointer(event);
  });
  chart.addEventListener('pointermove',event=>{
    if (contact?.id!==event.pointerId) return;
    const dx=Math.abs(event.clientX-contact.x),dy=Math.abs(event.clientY-contact.y);
    if (!contact.moved && (dx<4 || dx<dy)) return;
    contact.moved=true;
    atPointer(event);
  });
  chart.addEventListener('pointerup',event=>{
    if (contact?.id!==event.pointerId) return;
    if (contact.moved || Math.abs(event.clientY-contact.y)<7) atPointer(event);
    saveLesson();
    contact=null;
  });
  for (const type of ['lostpointercapture','pointercancel']) chart.addEventListener(type,()=>{contact=null;});
  chart.addEventListener('keydown',event=>{
    if (active < 0) return;
    const t=cursorMs[active];
    const keys={ArrowLeft:t-10,ArrowDown:t-10,ArrowRight:t+10,ArrowUp:t+10,Home:-40,End:300,PageUp:t+50,PageDown:t-50};
    if (Object.hasOwn(keys,event.key)) {event.preventDefault();pause();inspect(keys[event.key]);saveLesson();}
  });

  // 数字和图都从同一组点计算。第三课用“第一次达到 50 克”的时刻，
  // 不把第一次采样额外算成 10 毫秒，也不把半程响应当作完全稳定时间。
  function explain() {
    const choice = selections[active];
    const data = series(active,choice);
    const values = data.map(p=>p.y);
    const low = Math.min(...values), high = Math.max(...values);
    const spread = format(high-low);
    let title, detail;
    if (active === 0) {
      title = choice ? '读数在 '+format(low)+' 到 '+format(high)+' 克之间跳动' : '读数稳定在 100 克';
      detail = choice ? '虚线是砝码的重量，蓝点是每次读数。关掉电机，看蓝点能否落回虚线上。'
        : '消失的是振动带来的干扰。留下来的 100 克才是我们要测的信号。要是电机不能停呢？';
    } else if (active === 1) {
      title = '最高和最低读数相差 '+spread+' 克';
      detail = choice === 1 ? '每次都直接显示最新读数，振动也跟着显示出来。试试平均 5 次。'
        : '每来一笔新读数，就去掉最早的一笔，重新求平均。这叫滑动平均。偏高和偏低的数相互抵消，读数的落差从 12 克缩小到 '+spread+' 克。';
    } else {
      const hit = data.find(p=>p.y>=50);
      title = hit.time ? hit.time+' 毫秒后，显示值达到 '+format(hit.y)+' 克' : '放上砝码时就显示 100 克';
      detail = choice === 1 ? '放上就能读到 100 克，但开动电机后，抖动会全部保留。再试试平均 5 次。'
        : '刚放上时，前 '+(choice-1)+' 笔空秤读数还在平均值里。'+
          (hit.time>20 ? '要到第 5 笔新读数才过半，超过了 20 毫秒。试试减少次数。'
            : '第 3 笔新读数到来时刚好用了 20 毫秒。三种选项里，平均 5 次既能减小抖动，也满足时间要求。');
    }
    field('result').innerHTML = '<strong>'+title+'</strong><p>'+detail+'</p>';
    chart.setAttribute('aria-label', lessons[active].title+'，方向键逐点读数');
    chart.setAttribute('aria-valuemin',data[0].time);
    chart.setAttribute('aria-valuemax',data[data.length-1].time);
    for (const button of options.children) button.setAttribute('aria-pressed',String(Number(button.value)===choice));
    draw();
  }
  function openLesson() {
    pause();
    if (root.closest('[hidden]')) { active = -1; offerResume();return; }
    active = Number(location.hash.slice(-1))-1;
    comparison=null;
    const item = lessons[active];
    if (!item) { active = -1; return; }
    document.title = item.title+' · 信号处理入门 · RIVER';
    field('position').querySelectorAll('a').forEach((a,i)=>{
      if (i===active) a.setAttribute('aria-current','step');
      else a.removeAttribute('aria-current');
      a.setAttribute('aria-label','第 '+(i+1)+' 课，'+lessons[i].title);
    });
    field('title').textContent = item.title;
    field('scene').textContent = item.scene;
    field('unit').textContent = '克 / 毫秒 · 拖动逐点读数';
    field('key').innerHTML = '<span>'+(active === 0 ? '电子秤读数' : '显示值')+'</span><span>'+(active === 0 ? '砝码重量' : '原始读数')+'</span>'+
      '<span class="lesson-prior"></span>';
    field('prompt').textContent = item.prompt;
    const choices = item.choices || windows;
    options.replaceChildren(...choices.map(([value,name]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.value = value;
      return button;
    }));
    const extra = active === 0 ? ['#wave-lab','拓展 · 看波形怎样叠加'] : active === 1 ?
      ['notes-iir-fir.html#filter-average','细读 · 滑动平均怎么算'] : ['#knowledge-map','浏览全部专题'];
    for (const [name,[href,label]] of [['extra',extra],['next',item.next]]) {
      field(name).href = href;
      field(name).textContent = label+' →';
    }
    explain();
    saveLesson();
  }
  options.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button || active < 0 || selections[active] === Number(button.value)) return;
    pause();
    comparison=(lessons[active].choices||windows).find(([value])=>value===selections[active]);
    selections[active] = Number(button.value);
    explain();
    saveLesson();
    pulse?.cancel();
    if (!reduced.matches) {
      pulse = field('result').animate?.([{opacity:.65,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:150,easing:'cubic-bezier(.2,.75,.25,1)'});
    }
  });
  document.addEventListener('learning-topic-change',openLesson);
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(chart);
  else window.addEventListener('resize',draw);
  openLesson();
})();
