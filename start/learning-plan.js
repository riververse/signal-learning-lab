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
  const pending=box=>!box.checked;
  const unavailable=()=>$('#storage-note').textContent='无法访问浏览器存储，进度只在本页保留。';
  stages.forEach((button,i)=>{
    const bars=document.createElement('i');
    bars.setAttribute('aria-hidden','true');
    for(let j=0;j<4;j++)bars.append(document.createElement('b'));
    button.append(bars);
    button.onclick=()=>{
      stage=i;
      chapter=panels[0];
      paint();
      // 阶段切换只替换当前浏览状态，返回键仍可退到之前的栏目。
      history.replaceState({...history.state,planStage:i},'','#learning-path');
    };
  });
  // 手机用一个原生选择器代替九个并排链接，保留全部子章节与浏览器前进后退。
  const mobile=document.createElement('select');
  mobile.setAttribute('aria-label','学习计划目录');
  mobile.className='chapter-select';
  links.forEach(a=>mobile.add(new Option(a.textContent,a.hash)));
  mobile.onchange=()=>{location.hash=mobile.value};
  $('.reading aside').append(mobile);
  function paint(){
    const count=tasks.filter(t=>t.checked).length;
    const label='已完成 '+count+' / '+tasks.length+' 周';
    for(const el of [$('#count'),$('#path-progress')]){el.hidden=false;el.textContent=label}
    $('.tracker').hidden=false;
    $('.path-stages').hidden=false;
    $('.study progress').value=count;
    panels.forEach(p=>p.hidden=p!==chapter);
    stages.forEach((b,i)=>{
      const boxes=tasks.slice(i*4,i*4+4);
      const first=boxes.find(pending);
      weeks[i].hidden=months[i].hidden=i!==stage;
      b.setAttribute('aria-pressed',String(i===stage));
      b.setAttribute('aria-label',b.textContent.trim()+'，完成 '+boxes.filter(t=>t.checked).length+' 周');
      b.querySelectorAll('b').forEach((bar,j)=>bar.className=boxes[j].checked?'done':boxes[j]===first?'next':'');
    });
    const next=tasks.slice(stage*4,stage*4+4).find(pending)||tasks.find(pending);
    resume.href=next?'#week-'+next.value:'#practice';
    resume.querySelector('span').textContent=next?(count?'继续':'开始')+'第 '+next.value+' 周':'回顾综合练习';
    $('.path-next p').textContent=next?next.closest('.task').querySelector('p').textContent:'十二周任务已完成';
    const active=location.hash==='#reliability'&&chapter.id==='firmware'?'#reliability':'#'+chapter.id;
    links.forEach(a=>a.hash===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
    mobile.value=active;
  }
  function restore(first=false){
    try {
      const completed=JSON.parse(localStorage.getItem(key)||'[]');
      tasks.forEach(box=>box.checked=Array.isArray(completed)&&completed.map(String).includes(box.value));
    } catch {unavailable()}
    if(first){
      const n=tasks.findIndex(pending);
      stage=history.state?.planStage??(n<0?2:Math.floor(n/4));
    }
    paint();
  }
  restore(true);
  addEventListener('storage',e=>{if(e.key===key||!e.key)restore()});
  addEventListener('pageshow',e=>{if(e.persisted)restore()});
  tasks.forEach(box=>{
    box.setAttribute('aria-label','完成第 '+box.value+' 周 · '+box.closest('.task').querySelector('h3').textContent);
    box.onchange=()=>{
      paint();
      try{localStorage.setItem(key,JSON.stringify(tasks.filter(t=>t.checked).map(t=>t.value)))}
      catch{unavailable()}
    };
  });
  // 章节切换时先显示目标，再处理定位。重复点击同一个锚点也会重新展开。
  function reveal(hash,scroll){
    if(hash==='#learning-path'&&Number.isInteger(history.state?.planStage)){
      stage=history.state.planStage;chapter=panels[0];paint();
    }
    const target=document.getElementById(hash.slice(1));
    const section=target?.closest('.plan-chapter');
    if(!section)return;
    // 首页只展示长程计划摘要，搜索结果、今日练习和旧收藏仍应能直达正文。
    const fold=section.closest('.plan-fold');
    if(fold)fold.open=true;
    chapter=section;
    // 深链接可指向某周内部的模拟器和复盘表。先切换到所属阶段，再展开外层步骤。
    const week=target.closest('.weeks > li[id^="week-"]');
    if(week){
      stage=Math.floor((Number(week.id.slice(5))-1)/4);
      week.querySelector('details').open=true;
    }
    paint();
    // pushState 不会发送 hashchange。等步骤展开后，通知具体的复盘入口先恢复表单高度。
    if(target.classList.contains('week-reflection'))target.dispatchEvent(new Event('river-plan-target'));
    if(scroll)requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
  }
  document.addEventListener('click',ev=>{
    const a=ev.target.closest('a[href^="#"]');
    if(!a||ev.defaultPrevented||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
    const target=document.getElementById(a.hash.slice(1));
    if(!target?.closest('.plan-chapter'))return;
    ev.preventDefault();
    if(a.hash!==location.hash)history.pushState({riverScene:history.state?.riverScene,planStage:stage},'',a.hash);
    reveal(a.hash,true);
    target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
  });
  addEventListener('hashchange',()=>reveal(location.hash,true));
  document.addEventListener('river-show-exercise',event=>reveal('#'+event.target.id,true));
  reveal(location.hash,true);
  // 复盘表由后加载的脚本生成，刷新收藏链接时需要等它进入所属周次。
  document.addEventListener('DOMContentLoaded',()=>{
    if(/^#reflection-\d+$/.test(location.hash))reveal(location.hash,true);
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
  document.querySelector('.controls').hidden = false;
  document.querySelector('fieldset').addEventListener('change', measure);
  measure();
  const download = document.querySelector('#download');
  const csv = ['time_us,position_count', ...data.map(pair => pair.join(','))].join('\r\n') + '\r\n';
  download.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  download.hidden = false;
})();
