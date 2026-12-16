/* 新路线的勾选粒度是一次练习。旧作业仍归原编号，不能把一次旧自评换算为六次新练习。 */
(()=>{
  'use strict';
  const weeks=window.RiverCourse,board=window.RiverBoard,host=document.querySelector('#course-host');
  const reader=window.RiverCourseReader;
  const key='river.course.days.v2',days=['周一','周二','周三','周四','周五','周末'];
  const refs=[[1,3],[2],[4,5],[6,9],[7],[8],[10],[11],[],[],[],[12]];
  const $=s=>document.querySelector(s);
  function node(tag,text='',cls=''){
    const n=document.createElement(tag);n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  const link=(text,url)=>{const a=node('a',text);a.href=url;return a};
  const create=(name,attrs,children=[])=>{const n=node(name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.append(...children);return n};
  const pad=n=>String(n).padStart(2,'0');
  const nav=node('nav','','rc-nav');nav.setAttribute('aria-label','选择主线周次');
  const tabs=[],boxes=[],panels=[],dots=[];
  host.append(nav);
  let current=0,sessionOnly=false;
  // 只在用户操作本项时写入，保存前重读其他标签页的变化。存储不可用时保留当前页面的进度。
  function read(){
    if(sessionOnly)return null;
    try{
      const values=JSON.parse(localStorage.getItem(key)||'[]');
      if(Array.isArray(values))return new Set(values.filter(v=>/^(?:[1-9]|1[012])-[1-6]$/.test(v)));
    }catch{}
    return null;
  }
  function save(box){
    const checked=box.checked,latest=read();
    if(latest)boxes.forEach(x=>x.checked=x===box?checked:latest.has(x.value));
    if(latest)try{localStorage.setItem(key,JSON.stringify(done()))}catch{sessionOnly=true}
    if(!latest)sessionOnly=true;
    paint();
    document.dispatchEvent(new Event('river-course-change'));
    document.dispatchEvent(new Event('river-study-change'));
  }
  const done=()=>boxes.filter(b=>b.checked).map(b=>b.value);
  const count=i=>boxes.slice(i*6,i*6+6).filter(b=>b.checked).length;
  const next=()=>boxes.findIndex(b=>!b.checked);
  function pending(stage){
    const i=boxes.findIndex((b,j)=>!b.checked&&(stage==null||Math.floor(j/24)===stage));
    return i<0?next():i;
  }
  const archive=[...document.querySelectorAll('.weeks>li')];
  weeks.forEach((w,i)=>{
    const n=i+1,id='course-'+n;
    const tab=link(pad(n),'#'+id);tab.title=w.title;
    const grid=node('span','','rc-grid');grid.setAttribute('aria-hidden','true');
    w.days.forEach(()=>{const dot=node('i');grid.append(dot);dots.push(dot)});
    tab.append(grid);tabs.push(tab);nav.append(tab);
    const panel=node('div','','rc-panel');panel.id=id;panel.hidden=true;panels.push(panel);host.append(panel);
    const head=node('div','','rc-head');
    head.append(node('span','第 '+n+' 周'),node('h3',w.title),node('small'));
    panel.append(head,node('p',w.goal,'rc-goal'));
    const product=node('div','','rc-output');product.append(node('b','本周交付'),node('span',w.output));panel.append(product);
    const list=node('ol','','rc-days');panel.append(list);
    w.days.forEach((d,j)=>{
      const code=n+'-'+(j+1),anchor='course-'+code;
      const row=node('li');row.id=anchor;
      const box=create('input',{type:'checkbox',value:code,'aria-label':'完成第 '+n+' 周'+days[j]+' · '+d.title});
      boxes.push(box);box.onchange=()=>save(box);
      const title=node('strong',d.title);
      const summary=create('summary',{},[node('span',days[j]),title,node('small',j===5?'150 分钟':'60 分钟')]);
      const detail=create('details',{},[summary]);
      const action=node('div','','rc-action');
      const check=node('p');check.append(node('b','如何验收　'),d.check);
      const go=link(d.href.startsWith('#confluence')?'进入工程对照 ↗':d.href==='#freshness'?'回放位置帧 ↓':'打开配套示例 ↗',d.href);
      if(reader)reader.teach(i,j,action);
      else action.append(node('p',d.do),check,go);
      detail.append(action);
      const attachFeedback=()=>{
        if(detail.open&&window.RiverStudy&&!row.querySelector('.rv-study')){
          const S=RiverStudy;
          const slot=row.querySelector('.w1-notes')||action;
          slot.append(S.bar({url:S.home+'#'+anchor,title:'第 '+n+' 周 · '+d.title}));
        }
      };
      detail.ontoggle=attachFeedback;
      // 脚本延迟加载，初次定位时学习记录模块可能还未初始化。
      document.addEventListener('DOMContentLoaded',attachFeedback,{once:true});
      row.append(box,detail);list.append(row);
    });
    if(i===0)panel.append(create('div',{id:'freshness'}));
    const lab=board.weeks[i],sources=node('div','','rc-sources');
    for(const [label,url] of board.sources){const a=link(label+' ↗',url);a.target='_blank';a.rel='noopener noreferrer';sources.append(a)}
    const pair=(label,text)=>create('p',{},[node('b',label+'　'),text]);
    const bench=create('details',{class:'rc-bench'},[node('summary','RZ/N2L 上板对照 · 没有板也可回放'),pair('用开发板',lab.task),pair('用电脑',lab.host),pair('验收',lab.check),node('p',board.intro,'rc-caution'),create('details',{},[node('summary','核对板型和示例文档'),sources])]);
    panel.append(bench,pair('迁移到另一种场景',w.transfer),pair('换个条件',w.optional));
    if(refs[i].length){
      const links=node('div','','rc-cross');links.append(node('b','对应原练习'));
      refs[i].forEach(k=>links.append(link(archive[k-1].querySelector('h3').textContent+' ↗','#week-'+k)));
      panel.append(links);
    }
    panel.append(create('div',{class:'rc-turn'},[link(i?'← 上一周':'← 查看八个方向',i?'#course-'+i:'#overview'),link(i===11?'到百川汇流验收 →':'下一周 →',i===11?'#confluence':'#course-'+(n+1))]));
    reader?.setup(i,panel);
  });
  refs.forEach((items,i)=>items.forEach(k=>{
    const a=link('配套新课 · 第 '+(i+1)+' 周 '+weeks[i].title+' ↗','#course-'+(i+1));
    a.className='rc-back';
    archive[k-1].querySelector('.task > details > div').append(a);
  }));
  // 视图切换、展开示范和自测均不写入学习进度。
  function show(i,day,lab=false){
    if(!panels[i])return;
    current=i;
    tabs.forEach((tab,k)=>{
      panels[k].hidden=i!==k;
      if(i===k)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');
    });
    if(reader)reader.show(i,Number(day),lab);
    else if(day)$('#course-'+(i+1)+'-'+day+' details').open=true;
  }
  function paint(){
    const total=done().length,whole=weeks.filter((_,i)=>count(i)===6).length;
    $('#path-progress').textContent='已完成 '+whole+' / 12 周';
    $('#count').textContent=total+' / 72 项';
    $('.study progress').value=total;
    if(sessionOnly)$('#storage-note').textContent='本机存储暂不可用。新任务进度只在本页保留，原有记录不会被改写。';
    boxes.forEach((b,i)=>dots[i].classList.toggle('lit',b.checked));
    reader?.progress();
    tabs.forEach((t,i)=>{
      const label=count(i)+' / 6 项';
      t.setAttribute('aria-label','第 '+(i+1)+' 周 '+weeks[i].title+'，完成 '+label);
      panels[i].querySelector('.rc-head small').textContent=label;
    });
  }
  function restore(){
    const latest=read();
    if(latest)boxes.forEach(x=>x.checked=latest.has(x.value));else sessionOnly=true;
    paint();
  }
  restore();
  show(Math.floor(Math.max(next(),0)/6));
  function sync(){restore();document.dispatchEvent(new Event('river-course-change'));document.dispatchEvent(new Event('river-study-change'))}
  addEventListener('storage',e=>{if(!e.key||e.key===key)sync()});
  addEventListener('pageshow',e=>{if(e.persisted)sync()});
  window.RiverPath={done,count,pending,show,refs,get current(){return current},
    // 返回尚未勾选的第一项。仅在没有未解问题时作为首页推荐的默认入口。
    task(){
      const pendingIndex=next();if(pendingIndex<0)return null;
      const i=Math.floor(pendingIndex/6),j=pendingIndex%6,day=weeks[i].days[j];
      return {week:i+1,title:day.title,url:'/signal-learning-lab/start/#course-'+(i+1)+'-'+(j+1),why:'第 '+(i+1)+' 周 · '+days[j]+'练习',step:window.RiverCourseLinks?.[i].days[j].bridge||day.do};
    }};
})();
