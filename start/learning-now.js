/* 近期学习动态。周刊从日更数据取材，页面只渲染摘要，操作仍交由课程、专题与站内搜索处理。 */
(() => {
  'use strict';
  const $=s=>document.querySelector(s),week=$('#learning-now');
  if(!week||!window.RiverWeek)return;
  const settings=$('#week-interests'),list=$('#week-picks'),story=$('#week-story'),lab=$('#week-lab-link');
  const tasks=[...document.querySelectorAll('.weeks>li[id^="week-"]')];
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const notebook=$('#field-notes'),notebookKey='river.week.conclusions.v1';
  let entries=[],signals={},edition='',animations=[];
  const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
  const dot=d=>d.replaceAll('-','.');
  const path=href=>{
    if(location.protocol!=='file:'||href.startsWith('#'))return href;
    return (location.pathname.includes('/signal-learning-lab/start/')?'../../':'../')+href.slice(1);
  };
  // 微型图直接表达码流、三道相位、磁力线的差别。其余专题用同一套坐标纸。
  function print(id){
    const paths={
      biss:'M1 21H7V7H14V21H20V7H31V21H35V7H41V21H47',
      mns:'M1 9Q7 0 13 9T25 9T37 9T49 9 M1 15Q8 6 15 15T29 15T43 15T57 15 M1 21Q9 12 17 21T33 21T49 21',
      magnet:'M3 25C3 -4 43 -4 43 25M8 25C8 1 38 1 38 25M13 25C13 8 33 8 33 25M18 25C18 15 28 15 28 25',
      rc:'M1 22H7C8 10 11 7 21 7C22 18 24 22 35 22C36 11 39 7 47 7',
      wave:'M2 25H46M8 25V19M14 25V10M20 25V4M26 25V17M32 25V13M38 25V22'
    };
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 48 30');svg.setAttribute('aria-hidden','true');
    const line=document.createElementNS(svg.namespaceURI,'path');
    line.setAttribute('d',paths[id]||'M1 15Q8 -4 15 15T29 15T43 15L48 22');line.setAttribute('pathLength',1);
    svg.append(line);return svg;
  }
  function stop(){animations.forEach(a=>a.cancel());animations=[]}
  reduced.addEventListener('change',stop);
  function render(){
    const completed=tasks.filter(t=>t.querySelector('input[type=checkbox]').checked).map(t=>Number(t.id.slice(5)));
    const model=RiverWeek.select({entries,completed,...signals});
    const {picks,week:n,period,exercise,review}=model;
    const date=$('#issue-date'),month=period.start.slice(0,7);
    date.dateTime=month;date.textContent=dot(month);
    const next=picks.map(t=>t.href).join(',')+'|'+n+'|'+exercise;
    if(next!==edition){
      stop();
      list.replaceChildren(...picks.map(t=>{
        const li=make('li'),a=make('a'),text=make('span');
        a.href=path(t.href);text.append(make('strong',t.title),make('small',t.question));
        a.append(print(t.id),text);li.append(a);return li;
      }));
      // 只在主动调整时提示变化。来源接口返回、浏览器后退或不在视口时不播放排版动画。
      if(edition&&settings.open&&!reduced.matches&&list.animate){
        [...list.children].forEach((li,i)=>animations.push(li.animate(
          [{opacity:.25,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
          {delay:i*46,duration:315,easing:'cubic-bezier(.19,.75,.31,1)',fill:'backwards'})));
      }
      edition=next;
    }
    const item=model.story;
    story.href=path(item.href);
    story.querySelector('time').dateTime=item.date;story.querySelector('time').textContent=dot(item.date);
    story.querySelector('.week-meta span').textContent=item.source;
    story.querySelector('strong').textContent=item.title;
    story.querySelector('.week-deck').textContent=item.lead;
    const route=window.RiverPath?.task();
    if(route){
      const topic=RiverCourse[route.week-1];
      lab.setAttribute('href','#course-'+route.week+'-6');
      delete lab.dataset.exercise;
      lab.querySelector('.week-meta').textContent='十二周计划 · 第 '+route.week+' 周';
      lab.querySelector('strong').textContent=topic.days[5].title;
      lab.querySelector('.week-deck').textContent=topic.output;
      lab.querySelector('.week-read').firstChild.nodeValue='查看周末验收 ';
      return;
    }
    const row=tasks[n-1],specific=entries.find(e=>e.date===exercise)?.lesson;
    lab.setAttribute('href',n===3?'#biss-lab':'#week-'+n);
    if(exercise)lab.dataset.exercise=exercise;else delete lab.dataset.exercise;
    lab.querySelector('.week-meta').textContent='回顾原练习 '+n;
    lab.querySelector('strong').textContent=n===3?'从一帧 BiSS-C 数据到通信闭环':specific?.title||row.querySelector('h3').textContent;
    lab.querySelector('.week-deck').textContent=n===3?'模拟帧 → CRC 校验 → 故障恢复。下载解析程序和测试用例，自己再跑一次。':specific?.steps[0]||row.querySelector('.task p').textContent;
    lab.querySelector('.week-read').firstChild.nodeValue=review?'回顾实验 ':'开始实验 ';
  }
  document.addEventListener('river-learning-signals',e=>{signals=e.detail;render()});
  document.addEventListener('river-learning-material',e=>{entries=e.detail;render()});
  const fold=make('button','收起，查看选题 ↑');
  fold.className='fold-picks';fold.type='button';settings.querySelector('.week-preferences').append(fold);
  fold.onclick=()=>{settings.open=false;settings.querySelector('summary').focus({preventScroll:true});week.scrollIntoView({block:'start'})};
  function openSettings(){
    if(location.hash==='#learning-now')requestAnimationFrame(()=>week.scrollIntoView({block:'start',behavior:'instant'}));
    if(location.hash==='#week-interests'){settings.open=true;week.scrollIntoView({block:'start'})}
    if(location.hash==='#field-notes'&&!notebook.hidden){notebook.open=true;notebook.scrollIntoView({block:'start'})}
  }
  $('.edit-topics').addEventListener('click',()=>{settings.open=true});
  addEventListener('hashchange',openSettings);
  // 每周一个记录入口，保存到当前浏览器的知识区，原始笔记不会进入发布文件、推荐或搜索。
  // 做过实验不等于整周已完成，完成进度始终只由课程本身的复选框决定。
  function loadNotes(){
    try{
      const data=JSON.parse(localStorage.getItem(notebookKey));
      if(Array.isArray(data))return data.filter(n=>Number.isInteger(n?.week)&&n.week>=1&&n.week<=12&&typeof n.text==='string'&&typeof n.date==='string');
    }catch{}
    return [];
  }
  function archive(){
    const items=loadNotes();
    notebook.hidden=!items.length;
    notebook.querySelector('summary span').textContent='· '+items.length+' 条';
    notebook.querySelector('ol').replaceChildren(...items.map(entry=>{
      const li=make('li'),a=make('a','原练习 '+entry.week+' · '+tasks[entry.week-1].querySelector('h3').textContent+' ↗');
      a.href='#reflection-'+entry.week;
      li.append(a,make('time',dot(entry.date)),make('p',entry.text));return li;
    }));
  }
  function attachNote(row,n){
    const form=make('form'),edit=make('button','＋ 记录实验结论'),input=make('textarea'),submit=make('button','存入天见其明');
    const status=make('span'),go=make('a','查看我的实验结论 ↗'),remove=make('button','删除本条');
    const controls=make('fieldset');
    form.className='week-reflection';form.id='reflection-'+n;
    input.rows=3;input.maxLength=800;input.required=true;input.autocomplete='off';
    input.placeholder='什么条件下，观察到什么？改了哪个参数？还有什么需要实测？';
    input.setAttribute('aria-label','原练习 '+n+' 的实验结论，仅在本机保存');
    edit.type=remove.type='button';status.setAttribute('role','status');
    controls.append(input,submit,remove,status,go);
    controls.hidden=true;edit.setAttribute('aria-expanded','false');
    form.append(edit,controls);row.querySelector('.task > details').append(form);
    const get=()=>loadNotes().find(item=>item.week===n);
    function label(){
      const saved=!!get();go.hidden=remove.hidden=!saved;
      edit.textContent=saved?'查看或修改实验结论':'＋ 记录实验结论';
    }
    function open(on){
      if(on&&!input.value)input.value=get()?.text||'';
      controls.hidden=!on;edit.setAttribute('aria-expanded',String(on));label();
    }
    label();
    edit.onclick=()=>{open(controls.hidden);if(!controls.hidden)input.focus({preventScroll:true})};
    go.href='#field-notes';go.onclick=()=>{notebook.open=true};
    input.oninput=()=>{status.textContent='';remove.textContent='删除本条'};
    function save(deleting){
      const items=loadNotes().filter(item=>item.week!==n);
      if(!deleting){
        if(!input.value.trim()){status.textContent='请写下实验条件和结论。';return}
        items.unshift({week:n,date:RiverWeek.period(Date.now()).today,text:input.value.trim()});
      }
      try{localStorage.setItem(notebookKey,JSON.stringify(items))}
      catch{status.textContent='本机保存失败，请先复制结论。';return}
      if(deleting)input.value='';
      remove.textContent='删除本条';label();archive();
      document.dispatchEvent(new Event('river-reflections-change'));
      status.textContent=deleting?'已删除本机记录':'✓ 已存到本机';
      if(!reduced.matches&&status.animate)status.animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240});
    }
    remove.onclick=()=>{if(remove.textContent==='确认删除')save(true);else remove.textContent='确认删除'};
    form.onsubmit=e=>{e.preventDefault();save(false)};
    form.addEventListener('river-plan-target',()=>open(true));
    if(n===3)window.addEventListener('river:biss-verified',event=>{
      if(!(event.detail?.passed>0))return;
      open(true);
      status.textContent='模拟验证已通过，可以记下仍需实测的条件。';
    });
  }
  tasks.forEach((row,i)=>attachNote(row,i+1));
  document.addEventListener('river-course-change',render);
  archive();openSettings();render();
  addEventListener('storage',e=>{if(e.key===notebookKey||!e.key)archive()});
  addEventListener('pageshow',e=>{if(e.persisted){archive();render()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
})();
