/* 同源的随身阅读页。只在读者切换到相应功能时加载正文、绘图与问答模块。
 * 阅读位置、已读与自适应推荐完全沿用原站记录。隐私设置不通过链接或清单传递。 */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),rows=window.RiverPocket,state=window.RiverReading;
  if(!rows||!state)return;
  const lookup=new Map(rows.map(a=>[a.id,a])),course=rows.filter(a=>a.skill),software=rows.filter(a=>!a.skill);
  const index=items=>({items,get:id=>items.find(a=>a.id===id)});
  // 从目录恢复推荐所需的能力编号，不执行其他周的计算与试题。
  window.RiverLessons=Object.fromEntries(course.map(a=>[a.id.slice(7),{name:a.name,skill:a.skill}]));
  window.RiverLessonReading=index(course);
  window.RiverReadingIndex={...index(software),resolve(hash){
    if(hash==='#cs-priority')return lookup.get('priority');
    if(hash.startsWith('#way-'))return software.find(a=>a.method===Number(hash.slice(5)));
    return this.get(hash.split('--')[0].replace(/^#read-/,''));
  }};
  const native=/RiverReader\/([\d.]+)/.exec(navigator.userAgent);
  if(native)document.querySelectorAll('.pk-version').forEach(el=>el.textContent='v'+native[1]+' · 检查更新');
  const panel=$('#pk-reader'),plate=$('#pk-plate'),filter=$('#pk-filter');
  const loaded=new Map(),built=new Map();
  let ticket=0,origin='today',opened='',desk=false,offset=0;
  /** 按队列保证脚本执行顺序，下载可并行。网络失败保留返回入口；下次点击可重新拉取。 */
  function resource(file){
    if(loaded.has(file))return loaded.get(file);
    const task=new Promise((resolve,reject)=>{
      const css=file.endsWith('.css'),el=document.createElement(css?'link':'script');
      const fail=()=>{clearTimeout(timer);el.remove();loaded.delete(file);reject(Error(file))};
      const timer=setTimeout(fail,12000);
      el.onerror=fail;
      el.onload=()=>{clearTimeout(timer);resolve()};
      if(css){el.rel='stylesheet';el.href=file+'?v=p11'}
      else{el.async=false;el.src=file+'?v=p11'}
      document.head.append(el);
    });
    loaded.set(file,task);
    return task;
  }
  const load=(...files)=>Promise.all(files.filter(Boolean).map(resource));
  const askFiles=['ask-reader.css','ask-reader.js'];
  const workspace=['workshops.css','workshops.js'];
  const txt=(s,t)=>{$(s).textContent=t};
  function show(id){
    for(const view of document.querySelectorAll('main>section,main>div'))view.hidden=view.id!==id;
    const reading=id===panel.id;
    $('#pk-tab').hidden=$('#pk-top').hidden=reading;
    document.body.classList.toggle('pk-opened',reading);
    for(const item of document.querySelectorAll('#pk-tab a')){
      if(item.hash==='#'+id)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
  }
  function fail(ticketAtStart,error){
    if(ticketAtStart!==ticket)return;
    console.error('随身读本加载失败',error);
    show('pk-fail');
  }
  function question(a){
    const select=String(getSelection()||'').trim();
    const context=[a.concept,plate.querySelector('.rp-caption')?.textContent||plate.dataset.readout].filter(Boolean).join('\n');
    const hints=window.RiverPlateHints?.(plate,a)||[];
    const active=ticket;
    load(...askFiles).then(()=>{
      if(active===ticket)RiverAsk.open({title:a.title,section:'今日选读',selection:select,context,hints});
    }).catch(()=>{if(active===ticket)txt('#pk-ask','重试提问')});
  }
  async function today(n){
    await load('adaptive-engine.js','study.js');
    if(n!==ticket)return;
    const rec=state.recommend(),a=lookup.get(rec.article?.id)||rows[0];
    const status=state.record(a.id).status;
    const done=rec.closed||status==='read',keep=status==='reading';
    txt('#pk-status',done?'今日已读':keep?'接着上次':rec.reason==='ask'?'回看疑问':'今日选读');
    txt('#pk-topic',a.topic+' · '+a.mins+' 分钟');
    txt('#pk-title',a.title);txt('#pk-concept',a.concept);
    if(a.id==='course-1-1')$('#pk-title').replaceChildren('编码器的',make('span','数据年龄'),make('span','与角度误差'));
    const go=$('#pk-open');
    go.href='#read-'+a.id;
    go.textContent=(done?'回看这一课':keep?'继续阅读':'开始阅读')+' →';
    const ask=$('#pk-ask');
    ask.hidden=false;ask.onclick=()=>question(a);
    if(plate.dataset.article!==a.id){
      plate.replaceChildren();delete plate.dataset.step;delete plate.dataset.readout;
      if(!window.RiverLeadPlate?.(plate,a)&&a.part){
        await load(...workspace,'workshop-'+a.part+'.js');
        if(n!==ticket)return;
        RiverWorkshop.mount(plate,a.id,true);
      }
      plate.dataset.article=a.id;
    }
    $('#pk-tip').hidden=a.id!=='course-1-1';
    if(a.id==='course-1-1')explainDelay();
    show('today');
  }
  const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
  // 给表盘补一个操作方向。读取已选档位，不另存一套会偏离图中数值的状态。
  function explainDelay(){
    const choice=plate.querySelector('.rp-options [aria-pressed=true]')?.textContent||'';
    txt('#pk-tip',choice.includes('19')?'多等 1 μs，轴就多转 0.0072°，超过了剩下的 0.0064°。':
      choice.includes('18')?'只剩 0.0064° 的余量。点 19 μs，看多等 1 μs 会怎样。':
      '排队时间为零，传输仍用了 120 μs。试试排队 18 μs。');
  }
  plate.addEventListener('click',()=>{if(plate.dataset.article==='course-1-1')explainDelay()});
  function library(){
    const list=$('#pk-list'),query=filter.value.trim().toLowerCase();
    const line=a=>{const link=make('a',a.title);link.href='#read-'+a.id;return link};
    list.replaceChildren();
    if(query){
      const matches=rows.filter(a=>[a.title,a.name,a.concept,a.topic].join(' ').toLowerCase().includes(query));
      if(!matches.length)list.append(make('p','书架里没找到。查 Python 函数请用下方的 Python。'));
      else list.append(...matches.map(line));
      return;
    }
    const history=state.recent().slice(0,3).map(id=>lookup.get(id)).filter(Boolean);
    if(history.length)list.append(make('h2','最近读过'),...history.map(line));
    for(const [heading,items] of [['十二周主线',course],['软件方法',software]]){
      list.append(make('h2',heading));
      const groups=new Map();
      for(const a of items){
        const key=a.topic.split(' · 第 ')[0];
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(a);
      }
      for(const [key,batch] of groups){
        const fold=document.createElement('details');
        fold.append(make('summary',key+(items===course?'　'+batch[0].title:'')));
        fold.ontoggle=()=>{if(fold.open&&fold.childElementCount===1)fold.append(...batch.map(line))};
        list.append(fold);
      }
    }
  }
  filter.oninput=library;
  /** 第一次读某一周只载入该周的模型。切换到软件专题时，延迟装入软件正文库。 */
  async function article(a){
    if(built.has(a.id))return built.get(a.id);
    const week=Number(a.id.split('-')[1]),part=a.part&&'workshop-'+a.part+'.js';
    const extra=a.id==='capacity'?['queue-lab.css','queue-lab.js']:
      ['async','bridge','inject','contract'].includes(a.id)?['bridge-lab.css','bridge-lab.js']:[];
    const sources=a.skill?['adaptive-sketch.css','adaptive-sketch.js',
      week===12&&'flow-model.js',week===1&&'biss-model.js',
      'adaptive-w'+String(week).padStart(2,'0')+'.js','reading-lessons.js',
      a.id==='course-1-1'&&'travel.css',a.id==='course-1-1'&&'travel.js']:
      ['methods-data.js','method-path.js','method-answers.js','read-ab.js','read-cd.js','read-ef.js','reading-index.js',...extra];
    await load('study.css','study.js',...askFiles,...workspace,part,...sources,'reading-view.css','reading-view.js');
    const full=a.skill?RiverMakeLesson(a.id.slice(7)):RiverReadingIndex.get(a.id);
    if(!full)throw Error('未找到正文 '+a.id);
    if(part&&full.version<2)RiverWorkshop.extend(full);
    built.set(a.id,full);
    return full;
  }
  async function route(){
    const n=++ticket,key=location.hash.slice(1)||'today';
    const match=/^read-([a-z0-9]+(?:-[a-z0-9]+)*)(?:--([a-z0-9-]+))?$/.exec(key);
    const row=match&&lookup.get(match[1]),same=row&&opened===row.id;
    if(!same){
      if(!opened&&row)offset=scrollY;
      window.RiverReader?.close();panel.replaceChildren();opened='';
      if(!row&&key==='library'&&origin==='library'&&$('#library').childElementCount&&$('#pk-list').childElementCount){
        show('library');scrollTo(0,offset);document.title='书架 · 江河奔涌';return;
      }
      scrollTo(0,0);
      if(row||key==='functions'){
        txt('#pk-wait',row?row.title:'Python 函数读本');
        show('pk-wait');
      }
    }
    if(row){
      const a=await article(row);
      if(n!==ticket)return;
      opened=a.id;document.title=a.title+' · 江河奔涌';show('pk-reader');
      const path='../../mcu-software-lab/';
      RiverReader.render(panel,a,{section:match[2],backHref:'#'+origin,backLabel:origin==='library'?'返回书架':'返回今天',
        labHref:row.skill?'./?full=1#'+a.id:path+(a.lab||''),
        nextHref:a.next?.startsWith('#')?path+a.next:undefined});
      return;
    }
    document.title='江河奔涌 · 随身读本';
    if(key==='functions'){
      if(!desk)await load('function-desk.css','function-desk.js',...askFiles);
      if(n!==ticket)return;
      show('functions');
      if(!desk){RiverFunctions.mount($('#pk-functions'));desk=true}
    }else if(key==='library'){library();show(key)}
    else if(key==='more')show(key);
    else if(key==='today')await today(n);
    else{location.replace('./?full=1#'+encodeURIComponent(key));return}
    if(n===ticket)origin=key;
  }
  function navigate(){const p=route(),n=ticket;p.catch(e=>fail(n,e))}
  addEventListener('hashchange',navigate);
  addEventListener('pageshow',e=>{if(e.persisted)navigate()});
  history.scrollRestoration='manual';
  window.pocketReady=true;navigate();
})();
