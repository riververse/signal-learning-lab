/* 每日内容只来自本站公开文件。阅读日期属于视图状态，不写入兴趣或周进度。 */
(() => {
  'use strict';
  const panel = document.querySelector('.daily');
  const archive = panel.querySelector('select');
  const status = document.querySelector('.daily-status');
  const root = {sensor:'/sensor-engineering-lab/',signal:'/signal-learning-lab/',ai:'/ai-fieldnotes/',hardware:'/hardware-learning-lab/'};
  const days = new Map(), weeks = new Map();
  const text = value => typeof value === 'string' && value.trim();
  const dateOK = value => /^\d{4}-\d{2}-\d{2}$/.test(value);
  function node(tag, value) {
    const el = document.createElement(tag);
    if (value) el.textContent = value;
    return el;
  }
  function link(title, href) {
    const a = node('a',title);
    a.href = href;
    return a;
  }
  // 站内路径始终从对应分站的根目录开始，行业来源只接受独立的安全链接。
  function address(value, site) {
    try {
      if (!text(value)) return '';
      if (!site) {
        const source = new URL(value);
        return source.protocol === 'https:' && !source.username && !source.password ? source.href : '';
      }
      if (!Object.hasOwn(root,site) || /^(?:[a-z]+:|[\\/])/i.test(value)) return '';
      const dest = new URL(value,new URL(root[site],location.origin));
      return dest.origin === location.origin && dest.pathname.startsWith(root[site]) ? dest.href : '';
    } catch {return ''}
  }
  function paragraph(label, body) {
    const p = node('p');
    p.append(node('strong',label+'　'),body);
    return p;
  }
  function validLesson(lesson) {
    return Number.isInteger(lesson?.week) && lesson.week>=1 && lesson.week<=12 &&
      [lesson.title,lesson.concept,lesson.check].every(text) &&
      Array.isArray(lesson.steps) && lesson.steps.length && lesson.steps.every(text);
  }
  // 每周只显示一道题。日更按新到旧排列，最后追加基础例题，未更新的周直接显示基础例题。
  function mountWeek(week, entries) {
    const box = node('div'), dates = node('select'), content = node('section');
    box.className = 'daily-lesson';
    dates.setAttribute('aria-label','选择原练习 '+week+' 的题目');
    for(const [key,lesson] of entries) {
      dates.add(new Option((key==='basic'?'基础例题':key)+' · '+lesson.title,key));
    }
    dates.hidden = entries.size === 1;
    function select(key) {
      const lesson = entries.get(key);
      if (!lesson) return;
      box.id='exercise-'+week+'-'+key;
      dates.value = key;
      const steps = node('ol');
      for(const step of lesson.steps) steps.append(node('li',step));
      content.replaceChildren(node('h4',dates.selectedOptions[0].text),node('p',lesson.concept),
        steps,paragraph('验收',lesson.check));
      if(key!=='basic') content.append(link('回看当日问题 ↑','#daily-'+key));
      if(window.RiverStudy){
        const url=RiverStudy.home+'#exercise-'+week+'-'+key;
        content.append(RiverStudy.bar({url,title:lesson.title}));
      }
    }
    dates.onchange = () => select(dates.value);
    box.append(dates,content);
    document.querySelector('#week-'+week+' .task > details').append(box);
    select(dates.value);
    return select;
  }
  function render(entry) {
    const {date,topic,lesson,news} = entry;
    panel.id = 'daily-'+date;
    archive.value = date;
    const time = panel.querySelector('time');
    time.dateTime = time.textContent = date;
    panel.querySelector('summary span').textContent = topic.title;
    const body = panel.querySelector('.daily-body');
    const practice = link('原练习 '+lesson.week+' · '+lesson.title+' ↓','#week-'+lesson.week);
    // 先切换具体日，再由原有周次导航负责展开对应阶段、滚动与焦点。
    practice.onclick = () => weeks.get(lesson.week)(date);
    body.replaceChildren(node('p',topic.answer),paragraph('动手试试',topic.experiment));
    const dest = address(topic.path,topic.site);
    if (dest) body.append(link('延伸阅读 ↗',dest));
    body.append(practice);
    // 历史日报保留原有数据，工程实践只在百川汇流展示，避免把往期案例重复派给读者。
    if(window.RiverStudy)body.append(RiverStudy.bar({url:RiverStudy.home+'#'+panel.id,title:topic.title}));
    if (news) {
      const source = link(news.source+' · '+news.date+' ↗',news.url);
      source.rel = 'noreferrer';
      const block = node('section');
      block.id = panel.id+'-news';
      block.append(node('h4','行业动态 · '+news.title),node('p',news.summary),paragraph('工程影响',news.impact),source);
      body.append(block);
    }
  }
  function reveal(hash) {
    // 历史练习的稳定地址包含周次与实际版本，新增日更不会把旧问题带到另一道题。
    const drill=/^#exercise-(\d+)-(basic|\d{4}-\d{2}-\d{2})$/.exec(hash);
    if(drill&&weeks.has(+drill[1])){
      weeks.get(+drill[1])(drill[2]);
      const task=document.querySelector('#week-'+drill[1]+' .daily-lesson');
      task.id=hash.slice(1);
      task.dispatchEvent(new Event('river-show-exercise',{bubbles:true}));
      return;
    }
    const match = /^#daily-(\d{4}-\d{2}-\d{2})(-news)?$/.exec(hash);
    if (!match || !days.has(match[1])) return;
    render(days.get(match[1]));
    panel.open = true;
    (document.getElementById(hash.slice(1)) || panel).scrollIntoView({block:'start'});
  }
  async function load() {
    const response = await fetch('./daily.json',{cache:'no-cache'});
    if (!response.ok) throw Error();
    const {entries=[],practice=[]} = await response.json();
    const groups = new Map(), index = [];
    function addLesson(lesson,date='') {
      const {week,title,concept,steps,check} = lesson;
      const exercise = date || 'basic';
      if (!groups.has(week)) groups.set(week,new Map());
      groups.get(week).set(exercise,lesson);
      index.push({site:'plan',href:'#week-'+week,exercise,date,
        title:'原练习 '+week+' · '+(date || '基础例题')+' · '+title,
        keywords:['原练习'+week,'练习',concept,...steps,check].join(' ')});
    }
    for(const item of entries) {
      const {date,topic:t,lesson:l,news:n} = item || {};
      if (!dateOK(date) || days.has(date) || !Object.hasOwn(root,t?.site) ||
          !validLesson(l) || ![t.title,t.answer,t.experiment].every(text)) continue;
      const news = n && Object.hasOwn(root,n.site) && dateOK(n.date) &&
        [n.title,n.summary,n.impact,n.source].every(text) && address(n.url) ? n : null;
      days.set(date,{date,topic:t,lesson:l,news});
      addLesson(l,date);
      archive.add(new Option(date+' · '+t.title,date));
      const href = '#daily-'+date;
      index.push({site:t.site,href,title:date+' · '+t.title,date,keywords:['每日一问',t.answer,t.experiment].join(' ')});
      if(news) index.push({site:n.site,href:href+'-news',title:n.title,date,
        keywords:['行业动态',date,n.date,n.summary,n.impact,n.source].join(' ')});
    }
    if(Array.isArray(practice)) for(const lesson of practice) {
      if(validLesson(lesson)) addLesson(lesson);
    }
    for(const [week,items] of groups) weeks.set(week,mountWeek(week,items));
    // 搜索只指定本次要看的题，阶段、焦点与进度仍由原有周次导航处理。
    // 在周次路由截获链接之前选中确切题目，避免日更新增后打开同一周的另一道题。
    for(const owner of document.querySelectorAll('.results, #learning-now'))owner.addEventListener('click',e=>{
      const a = e.target.closest('a[data-exercise]');
      if(!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      weeks.get(Number(a.hash.slice(6)))?.(a.dataset.exercise);
    });
    document.dispatchEvent(new CustomEvent('river-daily',{detail:index}));
    if(!days.size) throw Error();
    document.dispatchEvent(new CustomEvent('river-learning-material',{detail:[...days.values()]}));
    archive.parentElement.hidden = days.size < 2;
    archive.onchange = () => {location.hash = 'daily-'+archive.value};
    render(days.values().next().value);
    panel.hidden = false;
    addEventListener('hashchange',()=>reveal(location.hash));
    document.addEventListener('click',e=>{
      const a = e.target.closest('a[href^="#daily-"]');
      if(a && a.hash===location.hash && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) reveal(a.hash);
    });
    reveal(location.hash);
  }
  if(location.protocol!=='file:') load().catch(()=>{
    status.textContent = '每日一问暂时无法载入，仍可查看各站更新和每周任务。';
    status.hidden = false;
  });
})();
