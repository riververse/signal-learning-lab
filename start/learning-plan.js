/* 周次由首页正文提供。勾选改变完成记录，浏览阶段与展开章节只改变视图。 */
(() => {
  'use strict';
  const key='river.mcu-plan.completed.v1';
  const $=s=>document.querySelector(s);
  const $$=s=>[...document.querySelectorAll(s)];
  const tasks=$$('.task input');
  const stages=$$('.path-stages button');
  const panels=$$('.plan-chapter');
  const weeks=$$('.weeks'),months=$$('.month');
  const links=$$('.reading aside nav a');
  const resume=$('#resume');
  let stage=0, chapter=panels[0];
  const course=window.RiverPath;
  // 旧周编号只用于原练习、旧收藏和历史复盘，不参与新版 72 项的计数。
  function selectStage(i){
    stage=i;
    const index=course.pending(i);
    course.show(index>=0&&Math.floor(index/24)===i?Math.floor(index/6):4*i);
  }
  const unavailable=()=>$('#storage-note').textContent='无法访问浏览器存储，进度只在本页保留。';
  stages.forEach((button,i)=>{
    const bars=document.createElement('i');
    bars.setAttribute('aria-hidden','true');
    for(let j=0;j<4;j++)bars.append(document.createElement('b'));
    button.append(bars);
    button.onclick=()=>{
      selectStage(i);
      chapter=panels[0];
      paint();
      // 阶段切换只替换当前浏览状态，返回键仍可退到之前的栏目。
      history.replaceState({...history.state,planStage:i},'','#learning-path');
    };
  });
  // 手机用一个原生选择器代替并排的目录链接，保留全部子章节与浏览器前进后退。
  const mobile=document.createElement('select');
  mobile.setAttribute('aria-label','学习计划目录');
  mobile.className='chapter-select';
  links.forEach(a=>mobile.add(new Option(a.textContent,a.hash)));
  mobile.onchange=()=>{location.hash=mobile.value};
  $('.reading aside').append(mobile);
  function paint(){
    const count=tasks.filter(t=>t.checked).length;
    $('#classic-total').textContent='原练习已完成 '+count+' / '+tasks.length+' 项';
    $('#count').hidden=$('#path-progress').hidden=false;
    $('.tracker').hidden=false;
    $('.path-stages').hidden=false;
    panels.forEach(p=>p.hidden=p!==chapter);
    stages.forEach((b,i)=>{
      // 原练习按旧专题分组，目录只保留一份；阶段条只反映新版日任务。
      weeks[i].hidden=months[i].hidden=false;
      const counts=[0,1,2,3].map(j=>course.count(i*4+j));
      const first=counts.findIndex(k=>k<6);
      b.setAttribute('aria-pressed',String(i===stage));
      b.setAttribute('aria-label',b.textContent.trim()+'，完成 '+counts.reduce((a,c)=>a+c,0)+' 项，共 24 项');
      b.querySelectorAll('b').forEach((bar,j)=>bar.className=counts[j]===6?'done':j===first?'next':'');
    });
    paintResume();
    const active=location.hash==='#reliability'&&chapter.id==='firmware'?'#reliability':'#'+chapter.id;
    links.forEach(a=>a.hash===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
    mobile.value=active;
  }
  /** 阶段按钮只改变目录当前显示的章节。封面、总首页画卷和今日规划始终指向同一建议；
   * 在验收过程中只更新链接，不强制切课，避免替换答题中的 DOM。 */
  function paintResume(){
    const pick=window.RiverAdaptive?.recommend(),old=pick?null:course.task();
    const id=pick?.action==='transfer'?null:pick?.lessonId||old?.url.split('#course-')[1];
    const model=window.RiverLessons?.[id],week=id?.split('-')[0];
    const path=id?'#course-'+id:'#confluence';
    if(resume.getAttribute('href')!==path)resume.href=path;
    const name=!id?'组合一项工程':(pick?.action==='review'?'复验':pick?.action==='diagnose'?'进入':'继续')+'第 '+week+' 周';
    const label=resume.querySelector('span');
    if(label.textContent!==name)label.textContent=name;
    const title=id?(model?.question||old?.title||'回到今日建议'):'带上两类样本，换一个工程约束复验';
    const copy=$('.path-next p');
    if(copy.textContent!==title)copy.textContent=title;
    const browse=$('.path-links a');
    const index=course.pending(stage);
    const selected=index>=0&&Math.floor(index/24)===stage?Math.floor(index/6)+1:stage*4+1;
    const target='#course-'+selected,text='浏览第 '+selected+' 周';
    if(browse.getAttribute('href')!==target)browse.href=target;
    if(browse.textContent!==text)browse.textContent=text;
  }
  function restore(first=false){
    try {
      const raw=JSON.parse(localStorage.getItem(key)||'[]');
      const completed=Array.isArray(raw)?raw.map(String):[];
      const current=new Set(window.RiverResumeFacts?.checked(completed,true)??completed);
      tasks.forEach(box=>box.checked=current.has(box.value));
    } catch {unavailable()}
    if(first){
      stage=Math.floor(course.current/4);
      if(location.hash==='#learning-path'&&[0,1,2].includes(history.state?.planStage))selectStage(history.state.planStage);
    }
    paint();
  }
  restore(true);
  document.addEventListener('river-course-change',paint);
  document.addEventListener('river-fact-check',()=>restore());
  document.addEventListener('river-adaptive-change',paintResume);
  document.addEventListener('river-study-change',paintResume);
  document.addEventListener('river-today-ready',paintResume);
  addEventListener('storage',e=>{if(e.key===key||!e.key)restore()});
  addEventListener('pageshow',e=>{if(e.persisted)restore()});
  tasks.forEach(box=>{
    box.setAttribute('aria-label','完成原练习 '+box.value+' · '+box.closest('.task').querySelector('h3').textContent);
    box.onchange=()=>{
      // 旧练习也只写这一项。保存前合并其他标签页勾选，页面恢复本身不触发采集。
      const checked=box.checked;
      let previous,local;
      try{
        const raw=JSON.parse(localStorage.getItem(key)||'[]');
        if(Array.isArray(raw)){
          local=new Set(raw.map(String));
          previous=new Set(window.RiverResumeFacts?.checked(local,true)??local);
        }
      }catch{/* 旧值损坏时沿用当前画面的勾选，仅尝试恢复本地保存。 */}
      if(previous)tasks.forEach(t=>{if(t!==box)t.checked=previous.has(t.value)});
      paint();
      try{
        // 投影属于同步空间。只保存主动勾选的一项，切换空间不会带入其他周。
        if(!local)return unavailable();
        if(checked)local.add(box.value);else local.delete(box.value);
        localStorage.setItem(key,JSON.stringify([...local]));
        if(previous&&previous.has(box.value)!==checked)window.RiverFacts?.check('week-'+box.value,checked);
      }
      catch{unavailable()}
    };
  });
  // 章节切换时先显示目标，再处理定位。重复点击同一个锚点也会重新展开。
  function reveal(hash,scroll){
    if(hash==='#learning-path'&&Number.isInteger(history.state?.planStage)){
      selectStage(history.state.planStage);chapter=panels[0];paint();
    }
    const target=document.getElementById(hash.slice(1));
    const section=target?.closest('.plan-chapter');
    if(!section)return;
    // 首页只展示长程计划摘要，搜索结果、今日练习和旧收藏仍应能直达正文。
    const fold=section.closest('.plan-fold');
    if(fold)fold.open=true;
    chapter=section;
    // 深链接可指向某周内部的模拟器和复盘表。先切换到所属阶段，再展开外层步骤。
    const panel=target.closest('.rc-panel');
    if(panel){
      const index=Number(panel.id.slice(7))-1;
      stage=Math.floor(index/4);
      const day=target.closest('.rc-days>li')?.id.split('-')[2];
      course.show(index,day,!!target.closest('#freshness'));
    }
    if(section===panels[0]&&!panel){
      stage=Math.floor(course.current/4);
      course.show(course.current);
    }
    const week=target.closest('.weeks > li[id^="week-"]');
    if(week){
      week.querySelector('details').open=true;
    }
    paint();
    // pushState 不会发送 hashchange。等步骤展开后，通知具体的复盘入口先恢复表单高度。
    if(target.classList.contains('week-reflection'))target.dispatchEvent(new Event('river-plan-target'));
    const returnTo=window.RiverCourseReader?.whereFrom(target,history.state?.fromLesson);
    if(scroll)requestAnimationFrame(()=>{
      let dest=target===panel?$('.rc-nav'):target;
      // 从工具课返回时回到布置练习的那一段。普通书签和换日仍从课程标题开始。
      if(target.matches('.rc-days>li')){
        dest=(history.state?.resumeWork&&target.querySelector('.ar-example[open] .w1-work'))||panel.querySelector('.w1-guide')||target;
      }else if(returnTo&&target.matches('.pw-page')){
        dest=target.querySelector('h3')||target;
      }
      dest.scrollIntoView({block:'start',behavior:'instant'});
      if(returnTo&&dest!==section&&dest.id!=='freshness')window.scrollBy({top:-returnTo.offsetHeight,behavior:'instant'});
    });
  }
  document.addEventListener('click',ev=>{
    const a=ev.target.closest('a[href^="#"]');
    if(!a||ev.defaultPrevented||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
    const target=document.getElementById(a.hash.slice(1));
    if(!target?.closest('.plan-chapter'))return;
    ev.preventDefault();
    if(a.hash!==location.hash){
      // 从哪一天进入工具就回到哪一天。用本次历史记录保存出处，不覆盖今日推荐或学习进度。
      const fromLesson=window.RiverCourseReader?.origin(a,target,history.state?.fromLesson);
      const fromWork=!!fromLesson&&(!!a.closest('.rc-action')||!!history.state?.fromWork);
      const resumeWork=a.matches('.w1-back')&&history.state?.fromWork;
      history.pushState({riverScene:history.state?.riverScene,planStage:stage,fromLesson,fromWork,resumeWork},'',a.hash);
    }
    reveal(a.hash,true);
    target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
  });
  addEventListener('hashchange',()=>reveal(location.hash,true));
  document.addEventListener('river-show-exercise',event=>reveal('#'+event.target.id,true));
  reveal(location.hash,true);
  // 复盘表由后加载的脚本生成，刷新收藏链接时需要等它进入所属周次。
  document.addEventListener('DOMContentLoaded',()=>{
    if(/^#(?:reflection-|course-|freshness|biss-lab|week-)/.test(location.hash))reveal(location.hash,true);
  },{once:true});
  // 刷新时浏览器可能在 pageshow 之后再恢复绝对滚动量。小屏展开“回看”时会自动
  // 把按钮居中，重载后回看框却已合上。若仍在开场导语/图解，回到本课的日期栏。
  // 一旦第一段实验或原理已到视口顶部，就保留中段位置和浏览器前进后退的现场。
  const initial=location.hash;
  // 旧周课和工具页刷新后，浏览器会先按折叠前的高度滚动。只修复标题刚好被遮住的情形，
  // 已经深入正文、从历史返回或切换其他章节时，保留读者当前的位置。
  if(/^#(?:week-\d+|python)$/.test(initial))addEventListener('pageshow',e=>{
    if(e.persisted||performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(location.hash!==initial)return;
      const top=document.getElementById(initial.slice(1))?.getBoundingClientRect().top;
      if(top<0&&top>-180)reveal(initial,true);
    }));
  },{once:true});
  if(/^#course-\d+-[1-6]$/.test(initial))addEventListener('pageshow',e=>{
    if(e.persisted)return;
    requestAnimationFrame(()=>{
      if(location.hash!==initial||history.state?.resumeWork)return;
      const row=document.getElementById(initial.slice(1));
      const menu=row?.closest('.rc-panel')?.querySelector('.w1-guide');
      const pos=menu?.getBoundingClientRect();
      const first=row?.querySelector('.w1-read,.w1-lab')?.getBoundingClientRect();
      const inIntro=performance.getEntriesByType('navigation')[0]?.type==='reload'&&first?.height&&first.top>60;
      if(pos&&pos.height&&pos.top<0&&(pos.bottom>-30||inIntro))
        menu.scrollIntoView({block:'start',behavior:'instant'});
    });
  },{once:true});
  // 时间与原始位置取自读者看到的同一张表。窗口以内实际位移小于半圈。
  const rows = [...document.querySelectorAll('#samples tbody tr')];
  const data = rows.map(row => [Number(row.cells[0].textContent),Number(row.cells[1].textContent)]);
  const result = document.querySelector('#speed-result');
  function measure() {
    const span = Number(document.querySelector('input[name="span"]:checked').value);
    const speeds = [];
    data.forEach(([time,position],i) => {
      const output = rows[i].cells[2];
      if (i < span) {
        output.textContent = '—';
        return;
      }
      const [previousTime,previousPosition] = data[i-span];
      const delta = (position - previousPosition + 8192 + 4096) % 8192 - 4096;
      const rpm = 60000000 * delta / (8192 * (time - previousTime));
      speeds.push(rpm);
      output.textContent = rpm ? rpm.toFixed(2) : '0';
    });
    const low = Math.min(...speeds), high = Math.max(...speeds);
    result.textContent = (low === high ? high.toFixed(2) : low + ' ～ ' + high.toFixed(2)) + ' rpm';
  }
  document.querySelector('#practice .controls').hidden = false;
  document.querySelector('#practice fieldset').addEventListener('change', measure);
  measure();
  const download = document.querySelector('#download');
  const csv = ['time_us,position_count', ...data.map(pair => pair.join(','))].join('\r\n') + '\r\n';
  download.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  download.hidden = false;
})();
