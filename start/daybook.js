/* 课前只取场景问题与验收目标。正式推荐由 RiverAdaptive 决定，预览只换当前视图；
 * 原始实验的末帧、演算和验收答案均留在课内，避免屏幕或读屏在预测前揭示结果。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),S=window.RiverStudy,cs=window.RiverTheoryPath.order(window.RiverSoftwareGuide);
  if(!S||!cs?.length)return;
  const scene=$('#day-scene'),options=$('#day-options'),caption=$('#day-caption');
  const path=$('#day-path'),track=$('.day-track'),work=$('#day-practice'),visual=$('#day-visual');
  const url=l=>'/mcu-software-lab/#cs-'+l.id;
  const num=i=>String(i).padStart(2,'0');
  const course=(i,j)=>S.home+'#course-'+(i+1)+'-'+(j+1);
  let mode='plan',preview=null,base='',was='';
  const studied=state=>['resolved','done'].includes(state);
  // 保留旧读本的用户提问和主动回看，每日阅读只由 reading-home.js 选取。
  function pick(assigned){
    if(base!==assigned.url){preview=null;base=assigned.url}
    const active=preview||assigned.url;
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
    const id=match[1]+'-'+match[2],model=window.RiverLessons?.[id];
    const checked=RiverPath.done().includes(id);
    const title=model?.question||RiverCourse[match[1]-1].days[match[2]-1].title;
    return {url:active,title,why:(checked?'回顾':'预览')+' · 第 '+match[1]+' 周第 '+match[2]+' 课',
      step:'只看题目不会改变今天的任务。',preview:true,lessonId:id,minutes:match[2]==='6'?150:45,
      goal:model?.goal||'用一组新条件验证自己的判断。'};
  }
  function change(to,ref=null){
    const input=document.querySelector('#td-entry .rv-edit:not([hidden]) textarea');
    if(input){
      $('#td-status').textContent='正在编辑疑问，先保存或取消再切换。';input.focus();return;
    }
    mode=to;preview=ref;
    document.dispatchEvent(new Event('river-day-switch'));
  }
  for(const b of track.querySelectorAll('button'))b.onclick=()=>change(b.value);
  /** 仅原软件读本的主动回看需要预览图解。 */
  function controls(labels,draw){
    options.replaceChildren();scene.replaceChildren();caption.textContent='';
    const paint=k=>{
      [...options.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(k===n)));
      caption.textContent=draw(k)||'';
    };
    labels.forEach((text,k)=>{
      const b=S.el('button',text);b.type='button';b.onclick=()=>paint(k);options.append(b);
    });
    paint(0);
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
    const csActive=index>=0;
    for(const b of track.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===mode&&!current.preview));
    const same=was===current.url;was=current.url;
    const box=$('.rh-course');
    box.classList.toggle('with-scene',csActive);
    box.classList.toggle('td-learning',!!m||!!current.lessonId);
    visual.hidden=!csActive;
    path.hidden=!m&&!csActive;

    work.replaceChildren();
    const note=$('#day-track-note');
    if(!csActive){
      scene.replaceChildren();options.replaceChildren();caption.textContent='';
    }
    if(csActive){
      const l=cs[index],group=l.group;
      const states=cs.map(l=>studied(S.get(url(l))?.state));
      const inGroup=cs.map((item,n)=>({item,n})).filter(x=>x.item.group===group);
      note.textContent=l.section+'　·　已读懂 '+inGroup.filter(x=>states[x.n]).length+' / '+inGroup.length+' 讲';
      if(!current.question)$('#td-do').textContent=l.hook;
      instruction('试一试',l.step);
      if(!same)controls(l.steps.map((_,n)=>num(n+1)),k=>{
        scene.innerHTML=window.computingArt?.(l,k)||'';
        return l.steps[k][0]+'　·　'+l.steps[k][4];
      });
      tasks(current,inGroup.map(({item,n})=>[url(item),item.title,'第 '+num(n+1)+' 讲',states[n]]));
    }else if(m){
      const i=+m[1]-1,w=RiverCourse[i],done=RiverPath.done();
      note.textContent=w.title+'　·　已勾选 '+RiverPath.count(i)+' / 6 课';
      if(current.goal)instruction('过关',current.goal);
      const skips=window.RiverAdaptive?.read().skips||{};
      tasks(current,w.days.map((item,n)=>{
        const id=(i+1)+'-'+(n+1),tag=n===5?'综合实践':'第 '+(n+1)+' 课';
        const name=window.RiverLessons?.[id]?.name||RiverCourseLinks[i].days[n].tag||item.title;
        return [course(i,n),name,skips[id]&&!done.includes(id)?'已快进 · '+tag:tag,done.includes(id)];
      }));
    }else{
      note.textContent=current.why;
      path.replaceChildren();
    }
    if(current.url!==assigned.url&&mode==='plan'&&preview)note.textContent='正在预览 · 点「今日主线」回到当前任务';
  }
  window.RiverDaybook={pick,show,reset(){preview=null;mode='plan'}};
})();
