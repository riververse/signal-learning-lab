/* 每日规划只展示当前任务与相邻几课。切换预习不会写入进度，点击自评和勾选长线任务分别处理。
 * 复用原课程的稳定网址、图解和反馈控件，避免首页的展示顺序改变真实记录。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),S=window.RiverStudy,cs=window.RiverSoftwareGuide;
  if(!S||!cs?.length)return;
  const scene=$('#day-scene'),options=$('#day-options'),caption=$('#day-caption');
  const path=$('#day-path'),track=$('.day-track'),work=$('#day-practice'),visual=$('#day-visual');
  const url=l=>'/mcu-software-lab/#cs-'+l.id;
  const num=i=>String(i).padStart(2,'0');
  const course=(i,j)=>S.home+'#course-'+(i+1)+'-'+(j+1);
  const axes=['变量与数据结构','操作系统与并发','编译器与虚拟机','时间与形式化验证'];
  let mode='plan',preview=null,base='',was='',drawId=0;
  const studied=state=>['resolved','done'].includes(state);
  // 今日主线优先保留已有的答疑、复习和兴趣推荐。纯软件读本也独立计算下一讲。
  function software(){
    const records=S.load().filter(r=>cs.some(l=>r.url===url(l)));
    const revisit=records.find(r=>r.state==='ask')||records.find(r=>r.state==='review');
    const at=revisit?cs.findIndex(l=>url(l)===revisit.url):cs.findIndex(l=>!studied(records.find(r=>r.url===url(l))?.state));
    return Math.max(0,at);
  }
  function pick(assigned){
    if(base!==assigned.url){preview=null;base=assigned.url}
    const active=preview||(mode==='software'?url(cs[software()]):assigned.url);
    if(active===assigned.url&&mode==='plan')return assigned;
    const data=S.get(active),state=data?.state;
    const idx=cs.findIndex(l=>url(l)===active);
    const reason=state==='ask'?'先解决疑问':state==='review'?'再练一次':studied(state)?'回顾':'预习';
    if(idx!==-1){
      const l=cs[idx];
      return {url:active,title:l.title,why:(preview||state?reason+' · ':'')+'软件原理 · 第 '+(idx+1)+' 讲',step:l.hook,...(state==='ask'?data:{})};
    }
    const match=active.match(/#course-(\d+)-(\d+)$/);
    if(!match)return assigned;
    const i=+match[1]-1,j=+match[2]-1,d=RiverCourse[i].days[j];
    const checked=RiverPath.done().includes((i+1)+'-'+(j+1));
    return {url:active,title:d.title,why:(checked?'回顾':reason)+' · 第 '+(i+1)+' 周第 '+(j+1)+' 课',step:RiverCourseLinks[i].days[j].bridge,...(state==='ask'?data:{})};
  }
  function change(to,ref=null){
    const input=[...document.querySelectorAll('#td-entry textarea')].find(n=>n.value.trim()&&n.getClientRects().length);
    if(input){
      $('#td-status').textContent='正在编辑疑问，先保存或取消再切换。';input.focus();return;
    }
    mode=to;preview=ref;
    document.dispatchEvent(new Event('river-day-switch'));
  }
  for(const b of track.querySelectorAll('button'))b.onclick=()=>change(b.value);
  /** 选中状态与朗读说明来自同一帧。只在手势触发时插值，减少动态模式直接绘制终态。 */
  function controls(labels,draw){
    options.replaceChildren();scene.replaceChildren();caption.textContent='';
    let at=0;
    const paint=k=>{
      const previous=at;at=k;cancelAnimationFrame(drawId);
      [...options.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(k===n)));
      const step=k===previous||matchMedia('(prefers-reduced-motion: reduce)').matches;
      caption.textContent=draw(k,step?null:previous)||'';
    };
    labels.forEach((text,k)=>{
      const b=S.el('button',text);b.type='button';b.onclick=()=>paint(k);options.append(b);
    });
    paint(0);
  }
  function diagram(i,j){
    if(!i&&!j){
      controls(['200 微秒','2 毫秒'],k=>{
        window.renderMotor(scene,k?2000:200);
        return k?'等了 2 毫秒，轴已多转 7.2°。时间变成十倍，转角也变成十倍。':'每秒转 10 圈，也就是 3600°。等 0.0002 秒，轴就多转了 0.72°。';
      });
    }else{
      controls(['01 起点','02 变化','03 结果'],(k,from)=>{
        const note=RiverLessonScenes.preview(i,j,scene,k/2);
        if(from!==null){
          const start=performance.now(),frame=t=>{
            const x=Math.min(1,Math.max(0,(t-start)/520));
            RiverLessonScenes.preview(i,j,scene,(from+(k-from)*x*x*(3-2*x))/2);
            if(x<1)drawId=requestAnimationFrame(frame);
          };
          drawId=requestAnimationFrame(frame);
        }
        return note;
      });
    }
  }
  function tasks(current,entries){
    const focused=path.contains(document.activeElement);
    path.replaceChildren();
    for(const [ref,label,tag,done] of entries){
      const b=S.el('button');b.type='button';
      b.setAttribute('aria-pressed',String(ref===current.url));
      b.append(S.el('small',(done?'✓ 已完成 · ':'')+tag),S.el('span',label));
      b.onclick=()=>change(mode,ref);path.append(b);
    }
    if(focused)path.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function instruction(label,txt){
    const line=S.el('p');line.append(S.el('b',label),S.el('span',txt));work.append(line);
  }
  function show(current,assigned){
    const m=current.url.match(/#course-(\d+)-(\d+)$/),index=cs.findIndex(l=>url(l)===current.url);
    const csActive=index>=0,sceneOn=!!m||csActive;
    for(const b of track.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===mode));
    const same=was===current.url;was=current.url;
    const box=$('.td-assignment');
    box.classList.toggle('with-scene',sceneOn);
    visual.hidden=!sceneOn;
    path.hidden=!sceneOn;
    $('.td-river').hidden=sceneOn;
    work.replaceChildren();
    const note=$('#day-track-note');
    cancelAnimationFrame(drawId);
    if(csActive){
      const l=cs[index],group=Math.floor(index/4);
      const states=cs.map(l=>studied(S.get(url(l))?.state));
      note.textContent=axes[group]+'　·　已读懂 '+states.filter(Boolean).length+' / 16 讲';
      if(!current.question)$('#td-do').textContent=l.hook;
      instruction('试一试',l.step);
      if(!same)controls(l.steps.map((_,n)=>num(n+1)),k=>{
        scene.innerHTML=window.computingArt?.(l,k)||'';
        return l.steps[k][0]+'　·　'+l.steps[k][4];
      });
      tasks(current,cs.slice(group*4,group*4+4).map((item,n)=>[url(item),item.title,'第 '+num(group*4+n+1)+' 讲',states[group*4+n]]));
    }else if(m){
      const i=+m[1]-1,j=+m[2]-1,w=RiverCourse[i],d=w.days[j],done=RiverPath.done();
      note.textContent=w.title+'　·　本周 '+RiverPath.count(i)+' / 6 课';
      if(current.why?.endsWith('练习'))$('#td-why').textContent='第 '+(i+1)+' 周 · 第 '+(j+1)+' 课';
      $('#td-why').append('　'+(j===5?'150':'60')+' 分钟');
      if(!current.question){
        $('#td-do').textContent=RiverCourseLinks[i].days[j].bridge;
        instruction('动手',d.do);
        instruction('验收',d.check);
      }
      if(!same)diagram(i,j);
      tasks(current,w.days.map((item,n)=>[course(i,n),RiverCourseLinks[i].days[n].tag||item.title,n===5?'周末':'周'+'一二三四五'[n],done.includes((i+1)+'-'+(n+1))]));
    }else{
      note.textContent=current.why;
      path.replaceChildren();
    }
    if(current.url!==assigned.url&&mode==='plan'&&preview)note.textContent='正在预览 · 点「今日主线」回到当前任务';
  }
  window.RiverDaybook={pick,show};
})();
