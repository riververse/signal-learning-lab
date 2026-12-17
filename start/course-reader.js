/* 课表与方法手册共用同一组日任务。课文和建议来自公开静态数据，个人实践只在
 * 浏览器中读原有能力档案。阅读、答题、翻周与下载均不会改变原来的勾选和自评。 */
(()=>{
  'use strict';
  const weeks=window.RiverCourse, guide=window.RiverCourseLinks, first=window.RiverFirstWeek;
  if(!guide||!first)return;
  const days=['周一','周二','周三','周四','周五','周末'];
  const guideSize=window.ResizeObserver&&new ResizeObserver(entries=>{
    for(const entry of entries){
      const height=entry.contentRect.height;
      if(height)entry.target.parentElement.style.setProperty('--day-guide',Math.ceil(height)+'px');
    }
  });
  const views=[],bookRows=[],carrySlots=[],editors=weeks.map(()=>[]);
  const id=(i,j)=>'#course-'+(i+1)+'-'+(j+1);
  const name=i=>!i?'第一周':'第 '+(i+1)+' 周';
  const node=(tag,cls='',text='')=>{
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  };
  function link(title,to,cls){
    const a=node('a',cls,title);a.href=to;return a;
  }
  const disclosure=(title,cls='w1-fold')=>{
    const el=node('details',cls);el.append(node('summary','',title));return el;
  };
  function step(k,title,mins){
    const h=node('h5');h.append(node('span','','0'+k),title,node('small','',mins+' 分钟'));return h;
  }
  // 用的是上一课的成果或另一周的具体方法，无需补勾任何一周就能直接学习。
  // 索引从 1 开始，对应可分享的周、日书签。第一周的过期反例在后续多次复用。
  const reuse={
    '1-4':[1,1],'1-6':[1,4],'2-3':[1,4],'2-6':[2,4],'3-4':[1,2],'4-4':[3,1],
    '4-5':[1,1],'5-6':[5,4],'6-2':[1,2],'6-3':[5,3],'6-4':[1,5],
    '7-2':[5,6],'7-6':[6,6],'8-2':[7,5],'8-5':[2,6],'9-6':[8,1],
    '10-3':[4,5],'10-5':[1,4],'10-6':[9,6],'11-2':[3,2],'11-4':[5,2],
    '11-6':[8,2],'12-1':[1,6],'12-2':[1,6],'12-3':[8,5],'12-4':[2,3],'12-6':[11,6]
  };
  function sourceLink(i,j){
    const previous=reuse[(i+1)+'-'+(j+1)]||(j?[i+1,j]:i?[i,6]:null);
    if(!previous)return;
    const [w,d]=previous,src=id(w-1,d-1);
    const note=disclosure('回看第 '+w+' 周'+days[d-1]+' · '+weeks[w-1].days[d-1].title,'w1-fold course-source');
    const mine=node('div','course-proof'),rule=node('div','course-rule-text');
    note.append(node('p','',guide[w-1].days[d-1].keep),mine,rule);
    carrySlots.push({src,mine,rule,week:w-1});
    return note;
  }
  function quizBlock(j,q){
    const quiz=node('div','w1-quiz');
    const answers=node('div'),feedback=node('p');
    answers.setAttribute('role','group');answers.setAttribute('aria-label','选择答案');
    feedback.setAttribute('role','status');
    quiz.append(step(4,'换个条件，自己判断',j===5?30:10),node('p','',q.quiz),answers,feedback);
    q.answers.forEach(([answer,hint],k)=>{
      const btn=node('button','',answer);btn.type='button';
      btn.setAttribute('aria-pressed','false');
      btn.onclick=()=>{
        const ok=q.correct===k;
        quiz.dataset.pass=String(ok);
        for(const b of answers.children)b.setAttribute('aria-pressed',String(btn===b));
        feedback.textContent=(ok?'答对了。':'再想一步。')+hint;
      };
      answers.append(btn);
    });
    return quiz;
  }
  /** 教材用整行文字解释代码，分开渲染以免复制时夹带正文。只显示，不执行。 */
  function derivation(slot,text){
    const lines=text.split('\n');
    const start=lines.findIndex(s=>/^(?:import |from math |def |#include|int \w+\(|long long |(?:[a-zA-Z_]+,\s*)*[a-zA-Z_]+ = )/.test(s));
    if(start<0||lines.length<4){slot.textContent=text;return}
    const end=lines.findIndex((s,k)=>k>start&&/^[\u4e00-\u9fff]/.test(s));
    const source=lines.slice(start,end<0?lines.length:end).join('\n').trimEnd();
    const pre=node('pre'),code=node('code','',source);
    pre.append(code);
    const copy=node('button','w1-copy','复制代码');
    copy.type='button';copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(source);copy.textContent='已复制'}
      catch{window.getSelection().selectAllChildren(code);copy.textContent='已选中，请手动复制'}
    };
    slot.replaceChildren(lines.slice(0,start).join('\n'),pre,copy);
    if(end>=0)slot.append(node('p','',lines.slice(end).join('\n')));
  }
  /** 在练习原位切换两组教学输入，常驻显示推导和结果。数字来自已算好的对照例，
   * 不是后端实测。只替换文字，不改变焦点、浏览器历史或学习进度。 */
  function comparison(cases){
    const host=node('div','cw-lab'),controls=node('div','cw-options');
    const lines=node('dl');
    controls.setAttribute('role','group');controls.setAttribute('aria-label','切换对照条件');
    lines.setAttribute('aria-live','polite');
    const slots=['输入','推导','结果'].map(label=>{
      const value=node('dd');
      lines.append(node('dt','',label),value);
      return value;
    });
    function select(index){
      [...controls.children].forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===index)));
      slots[0].textContent=cases[index][1];
      derivation(slots[1],cases[index][2]);
      slots[2].textContent=cases[index][3];
    }
    cases.forEach(([label],k)=>{
      const b=node('button','',label);b.type='button';b.onclick=()=>select(k);
      controls.append(b);
    });
    host.append(controls,lines);select(0);
    return host;
  }
  /** 每一课都有明确的输入和交付对象，周末从单点验证转到整周验收。 */
  function teach(i,j,action){
    const w=guide[i],d=w.days[j],task=weeks[i].days[j];
    let q;
    if(i===0){
      q=first.teach(j,action);
      if(d.bridge)action.querySelector('.w1-lead').before(node('p','course-bridge',d.bridge));
    }else{
      const long=j===5;
      action.append(node('p','w1-lead',d.bridge));
      const read=node('div','w1-read');
      read.append(step(1,'先弄懂原理',long?20:10),node('p','',d.explain));
      const example=node('div','w1-lab');
      example.append(step(2,'跟着例子推一遍',long?30:15),node('p','',d.example));
      const work=node('div','w1-work');
      work.append(step(3,task.title,long?70:25),node('p','',d.inline?.task||task.do));
      const check=node('div','cw-answer');
      check.append(node('b','','核对结果'),node('p','',task.check));
      action.append(read,example,work);
      if(d.inline?.cases.length)action.append(comparison(d.inline.cases));
      if(i===11&&j===1&&window.RiverCourseReplay){
        const host=node('div','course-use');
        action.append(host);RiverCourseReplay.mount(host);
      }
      action.append(check);
      const [question,yes,no,why,hint]=d.quiz;
      const answers=[[yes,why],[no,hint]],correct=(i*5+j*3+Math.floor((i+j)/3))%2;
      q={title:d.question,quiz:question,answers:correct?answers.reverse():answers,correct};
    }
    const from=sourceLink(i,j);
    if(from)action.querySelector('.w1-lead').after(from);
    action.dataset.title=q.title;
    const take=node('div','course-keep');
    take.append(node('b','','今天留下什么'),node('p','',d.keep));
    if(j===5){
      take.append(node('b','','这一周的方法'),node('p','',w.method),node('b','',i===11?'换个场景再试':'下一周怎么用'),node('p','',w.next),ruleEditor(i,true));
    }
    const notes=node('div','w1-notes');
    notes.append(node('small','','点「记实践」把你的条件和结果收进方法手册。完成本课后再勾选进度。'));
    action.append(quizBlock(j,q),take,notes);
    window.RiverLessonScenes?.mount(i,j,action);
  }

  function setup(i,host){
    const w=guide[i],rows=[...host.querySelectorAll('.rc-days>li')];
    const header=node('div','w1-guide'),bar=node('div','w1-bar');
    const tools=node('div','course-help');
    if(!i)tools.append(link('Python 工具课','#python'));
    tools.append(link('方法手册 →','#method-week-'+(i+1)));
    bar.append(node('b','',name(i)+' · '+weeks[i].title),tools);
    const nav=node('nav');nav.setAttribute('aria-label',name(i)+'每日课程');
    header.append(bar,nav);
    host.querySelector('.rc-days').before(header);
    guideSize?.observe(header);
    // 保留直接访问整周与当日的两种浏览路径，整周入口展示上下周交接。
    const connect=disclosure('这周接着什么做，成果带到哪里？','course-join');
    connect.append(node('p','',w.from),node('p','',w.next));
    host.querySelector('.rc-output').after(connect);
    const tabs=rows.map((row,j)=>{
      const day=link('',id(i,j),'w1-day');
      day.append(node('small','',days[j]),node('strong','',w.days[j].tag));nav.append(day);
      const input=row.querySelector('input');
      row.querySelector('summary strong').textContent=row.querySelector('.rc-action').dataset.title;
      input.id='done-'+(i+1)+'-'+(j+1);
      const label=node('label','w1-mark');label.htmlFor=input.id;
      const next=j<5?link(days[j+1]+' · '+w.days[j+1].tag+' →',id(i,j+1),'w1-next'):
        i===11?link('复盘十二周 →','#method-book','w1-next'):
        link('进入第 '+(i+2)+' 周 →','#course-'+(i+2),'w1-next');
      row.append(input,label,next);
      return day;
    });
    const board=host.querySelector('.rc-bench');
    board.querySelector('summary').textContent='拓展练习 · RZ/N2L 上板对照与场景迁移';
    board.append(...host.querySelectorAll(':scope > p:not(.rc-goal)'));
    // 主线不借助外跳完成。旧有实验链接保留在课后的选读资料，方便回访。
    const extra=disclosure('选读 · 本周原始实验与资料','course-files');
    weeks[i].days.forEach((d,j)=>{
      const label=i?w.days[j].link:['五帧回放','编码器测速表','BiSS-C 完整实验','判断时效','跨时钟测量','五帧报告'][j];
      extra.append(link(days[j]+' · '+label,d.href,'course-ref'));
    });
    if(!i)extra.append(link('NumPy 算时间差','#py-numpy'),link('Matplotlib 画图','#py-matplotlib'));
    board.before(extra);
    const classic=host.querySelector('.rc-cross');
    if(classic){
      classic.querySelector('b').textContent='回看旧版作业';
      if(!i)classic.querySelector('a').textContent='原版 Python 绘图作业与进度 ↗';
    }
    host.classList.add('w1-ready');
    views.push({host,rows,tabs,active:0});
  }
  function show(i,day,lab){
    const view=views[i],{host,rows,tabs}=view;
    const active=day>=1&&day<=6?day-1:Math.max(0,rows.findIndex(row=>!row.querySelector('input').checked));
    view.active=active;
    host.classList.toggle('w1-replay',lab);
    if(!i)host.querySelector('#freshness').hidden=!lab;
    rows.forEach((row,j)=>{
      const on=j===active;
      row.hidden=!on;
      if(on){
        tabs[j].setAttribute('aria-current','step');
        row.querySelector('details').open=true;
      }else tabs[j].removeAttribute('aria-current');
    });
  }
  function progress(){
    views.forEach(({rows,tabs})=>rows.forEach((row,j)=>{
      const checked=row.querySelector('input').checked;
      tabs[j].classList.toggle('w1-done',checked);
      tabs[j].setAttribute('aria-label',days[j]+' '+tabs[j].querySelector('strong').textContent+(checked?'，已完成':'，未完成'));
      row.querySelector('label.w1-mark').textContent=checked?'本课已完成':'标记本课完成';
    }));
  }

  // 只沿当前浏览历史传递周、日编号。打开配套章节不改变学习进度。
  const back=node('a','w1-back');
  function resourceOf(target){
    return target.closest('#freshness,#biss-lab,.plan-chapter:not(#weeks):not(#classic)');
  }
  function origin(a,target,previous){
    if(!resourceOf(target))return;
    const host=a.closest('.rc-panel:not(.w1-replay)');
    if(host){
      const i=views.findIndex(v=>v.host===host);
      return id(i,views[i].active);
    }
    if(resourceOf(a))return previous;
  }
  function whereFrom(target,from){
    back.remove();
    const resource=resourceOf(target);
    if(!resource)return;
    const lab=resource.id==='freshness';
    const parts=/^#course-([1-9]|1[012])-([1-6])$/.exec(from);
    const record=target.closest('.method-week');
    if(record)record.open=true;
    if(target.matches('.method-rule'))target.open=true;
    if(lab)window.RiverFreshness?.offerLesson(parts?.[1]==='1'?Number(parts[2]):null);
    if(!lab&&!parts)return;
    const i=parts?Number(parts[1])-1:0,j=parts?Number(parts[2])-1:3;
    back.textContent='← '+(parts?'回到':'学习')+name(i)+' · '+days[j]+' '+guide[i].days[j].tag;
    back.href=id(i,j);
    if(resource.id==='biss-lab')resource.before(back);
    else resource.prepend(back);
    return back;
  }

  /** 手册采用已经存在的「记实践」。只读取 72 个固定 URL 的 proof 字段，
   * 不抄入疑问、其他站点记录、板卡样本或本机文件。撤回和跨标签页更新立即反映。 */
  function proofs(){
    const saved=new Map();
    const S=window.RiverStudy;
    for(const entry of S?.load()||[]){
      if(entry.proof&&entry.url.startsWith(S.home+'#course-')){
        saved.set(entry.url.slice(S.home.length),entry.proof);
      }
    }
    return saved;
  }
  function describe(p){
    return [p.stage==='field'?'实机验证':'独立完成',p.date,p.conditions,p.result].join('\n');
  }
  function fillProof(slot,proof){
    slot.hidden=!proof;
    slot.textContent=proof?describe(proof):'';
  }
  // 每周单独存一条可修订的判断规则。草稿留在编辑区，明确点保存后才带入后续练习。
  const ruleKey=i=>'river.method.week.v1.'+(i+1);
  function savedRule(i){
    try{return localStorage.getItem(ruleKey(i))||''}catch{return ''}
  }
  function ruleEditor(i,inClass=false){
    const note=disclosure('写下我自己的判断规则',inClass?'method-rule w1-fold':'method-rule');
    if(!inClass)note.id='method-rule-'+(i+1);
    const prompt=node('label','','在什么条件下，我先检查什么？遇到什么反例就得换方法？');
    const input=node('textarea'),save=node('button','','保存到本机'),status=node('span');
    input.rows=3;input.maxLength=1000;input.autocomplete='off';input.value=savedRule(i);
    input.placeholder=i?'用自己的例子改写这条方法。'+guide[i].method:'例如，先查时间戳间隔。即使间隔都正常，只要记录比预期少，还要查首尾有没有缺行。';
    status.setAttribute('role','status');
    const sync=()=>{
      note.querySelector('summary').textContent=savedRule(i)?'修改我的判断规则':'写下我自己的判断规则';
      save.textContent=input.value.trim()?'保存到本机':savedRule(i)?'移除这条规则':'保存到本机';
      save.disabled=!input.value.trim()&&!savedRule(i);
    };
    editors[i].push({input,status,sync});
    input.oninput=()=>{
      for(const item of editors[i]){
        item.input.value=input.value;item.sync();item.status.textContent='尚未保存';
      }
    };
    save.type='button';
    save.onclick=()=>{
      const value=input.value.trim();
      try{
        if(value)localStorage.setItem(ruleKey(i),value);
        else localStorage.removeItem(ruleKey(i));
      }catch{
        status.textContent='浏览器拒绝了保存。请先复制这条规则。';return;
      }
      for(const item of editors[i]){
        item.input.value=value;item.status.textContent=value?'已保存，下次回看这周练习时可见。':'已移除规则，实践仍保留。';
        item.sync();
      }
      refresh();
    };
    sync();prompt.append(input);note.append(prompt,save,status);
    return note;
  }
  function refresh(){
    const saved=proofs();
    const rules=weeks.map((_,i)=>savedRule(i));
    let total=0;
    for(const {mine,src,rule,week} of carrySlots){
      fillProof(mine,saved.get(src));
      rule.hidden=!rules[week];
      rule.textContent=rules[week]?'我的判断规则　'+rules[week]:'';
    }
    bookRows.forEach(({slots,count,personal},i)=>{
      let learned=0;
      for(const {src,mine} of slots){
        const p=saved.get(src);
        if(p)learned++;
        fillProof(mine,p);
      }
      personal.hidden=!rules[i];
      personal.textContent=rules[i]?'我的判断规则　'+rules[i]:'';
      count.textContent=learned?learned+' 条实践':rules[i]?'已写规则':'查看方法';
      total+=learned;
    });
    document.querySelector('#method-count').textContent=rules.filter(Boolean).length+' 条个人规则 · '+total+' 条实践';
  }
  function exportBook(){
    const saved=proofs();
    const lines=['江河奔涌 · 我的方法手册','每周的建议与我的实际验证分开列出。'];
    guide.forEach((w,i)=>{
      lines.push('',name(i)+'  '+weeks[i].title,w.from,'方法　'+w.method,'交付　'+weeks[i].output);
      if(savedRule(i))lines.push('我的判断规则　'+savedRule(i));
      w.days.forEach((d,j)=>{
        lines.push(days[j]+'　'+d.tag+'　'+d.keep);
        const p=saved.get(id(i,j));
        if(p)lines.push('我的实践',describe(p));
      });
      lines.push('继续应用　'+w.next);
    });
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
    const download=link('',url);download.download='江河奔涌-我的方法手册.txt';download.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function buildBook(){
    const host=document.querySelector('#method-list');
    const headings=['先判断输入能不能用','再验证算法能否稳定运行','最后换个对象重做一次'];
    guide.forEach((w,i)=>{
      if(i%4===0)host.append(node('h3','','第 '+(i+1)+'–'+(i+4)+' 周　'+headings[i/4]));
      const row=disclosure('','method-week');row.id='method-week-'+(i+1);
      const count=node('small');
      row.firstElementChild.append(node('span','',String(i+1).padStart(2,'0')),node('strong','',weeks[i].title),count);
      const personal=node('div','course-rule-text personal-rule');
      row.append(node('p','method-input',w.from),node('p','method-main',w.method),personal,ruleEditor(i));
      const slots=w.days.map((d,j)=>{
        const item=node('div','method-day'),src=id(i,j),mine=node('div','course-proof');
        item.append(link(days[j]+' · '+d.tag,src),node('p','',d.keep),mine);
        row.append(item);
        return {mine,src};
      });
      const pass=node('div','method-next');
      pass.append(node('p','',w.next),link(i===11?'去百川汇流 →':'接着看第 '+(i+2)+' 周 →',i===11?'#confluence':'#method-week-'+(i+2)));
      row.append(pass);
      host.append(row);bookRows.push({slots,count,personal});
    });
    document.querySelector('#method-save').onclick=exportBook;
  }
  // 方向目录从同一个问题的两组输入开始，复用课表的代码与结果组件。
  const starts={
  "control": [
    [
      "看到当前速度",
      "目标 600，真实速度和读数都为 620 转/分。",
      "target = 600\nseen = 620\nerror = target - seen\nprint(error)",
      "−20。读数已经超过目标，只看这一项，应该减力。"
    ],
    [
      "看到旧速度",
      "真实速度还是 620，传回的读数却是上一段时间的 550 转/分。",
      "target = 600\nseen = 550\nerror = target - seen\nprint(error)",
      "50。程序还以为差 50，反而会加力。接下来用一个简化的电机模型，看这种延迟持续多拍有什么后果。"
    ]
  ],
  "edge-ai": [
    [
      "只有 64 赫兹",
      "在这段整周期信号中，64 赫兹振幅为 1，128 赫兹振幅为 0。",
      "a, b = 1, 0\nrms = ((a*a + b*b) / 2) ** 0.5\nprint(round(rms, 3))\nprint(round(100*b*b/(a*a+b*b)))",
      "0.707 和 0。整体强度约为 0.707，128 赫兹占总能量的 0%。"
    ],
    [
      "混入 128 赫兹",
      "只换两种振动的幅度，分别改为 0.8 和 0.6。",
      "a, b = 0.8, 0.6\nrms = ((a*a + b*b) / 2) ** 0.5\nprint(round(rms, 3))\nprint(round(100*b*b/(a*a+b*b)))",
      "0.707 和 36。强度没变，128 赫兹占总能量的 36%。要分出这两段，先比较频率成分。这个比例本身不能证明机器有故障。"
    ]
  ],
  "protocols": [
    [
      "低位在前",
      "收到 52 和 18。后一个字节每加 1，位置就多 256。",
      "data = bytes([52, 18])\nposition = int.from_bytes(data, \"little\")\nprint(position)\n# 18 × 256 + 52",
      "4660。一个字节可表示 0 到 255。这里 18 代表 18 组 256，52 是零头。"
    ],
    [
      "误按高位在前",
      "收到的仍是同一串字节，只改读取顺序。",
      "data = bytes([52, 18])\nposition = int.from_bytes(data, \"big\")\nprint(position)\n# 52 × 256 + 18",
      "13330。两边都没有丢数据，解释却不同。真实设备还要查字段长度、有无符号、哪个字节在前和每个计数代表多少角度。"
    ]
  ],
  "algorithms": [
    [
      "砝码没动",
      "砝码重 100 克，三次读数为 99、101、100。",
      "samples = [99, 101, 100]\nmean = sum(samples) / len(samples)\nprint(mean)\n# 总重量除以读数个数",
      "100.0。偏大和偏小刚好抵消。若三次都读成 102，平均后仍是 102，得另查固定偏差。"
    ],
    [
      "刚放上新砝码",
      "最后一次称量前加了 30 克。",
      "samples = [101, 100, 130]\nmean = sum(samples) / len(samples)\nprint(round(mean, 1))\n# 旧的两笔还在平均里",
      "110.3。已经是 130 克，显示还落后 19.7 克。判断方法好不好，还要测它多久能跟上变化。"
    ]
  ],
  "plan-hardware": [
    [
      "放大 2 倍",
      "传感器输出 1.2 伏。",
      "volts = 1.2 * 2\nraw = round(volts / 3.3 * 4095)\nprint(volts, min(raw, 4095))\n# min 取两者中较小的数",
      "2.4 伏，理想读数 2978。还有 0.9 伏余量。"
    ],
    [
      "放大 4 倍",
      "保持 1.2 伏输入，假定放大倍数改为 4。",
      "volts = 1.2 * 4\nraw = round(volts / 3.3 * 4095)\nprint(volts, min(raw, 4095))\n# 仅模拟读数触顶",
      "理论输出 4.8 伏，模型读数封顶在 4095。超过量程后，单靠这个数无法还原原始大小。实物实验须先按器件资料核对允许输入范围。"
    ]
  ],
  "firmware": [
    [
      "正常一轮",
      "响应、搬运、计算、发送分别用 10、30、120、60 微秒。",
      "cost = [10, 30, 120, 60]\ntotal = sum(cost)\nprint(total, 250 - total)\n# 输出总耗时、余量",
      "220 和 30。离下一次请求还有 30 微秒。重复测量，检查最忙时的余量。"
    ],
    [
      "多等了 40 微秒",
      "处理器先忙别的事，中断响应变成 50 微秒。",
      "cost = [50, 30, 120, 60]\ntotal = sum(cost)\nprint(total, 250 - total)\n# 负数表示超时",
      "260 和 −10。已经晚了 10 微秒。计算阶段耗时没变，应先定位谁推迟了响应。若数据搬运能和计算同时进行，须按实际开始和结束时间重算。"
    ]
  ],
  "reliability": [
    [
      "保留最新温度",
      "连续收到 18、19、20，先展示最后两次。",
      "values = [18, 19]\nvalues.append(20)\nvalues = values[-2:]\nprint(values)",
      "[19, 20]。最早的 18 已丢弃。只适合明确允许丢失历史的业务。"
    ],
    [
      "保留未执行命令",
      "命令 18、19 尚未执行，命令 20 到达。",
      "jobs = [18, 19]\nif len(jobs) >= 2:\n    print(\"忙，请重试\")\nelse:\n    jobs.append(20)\nprint(jobs)",
      "忙，请重试。队列仍是 [18, 19]。发出方还要保留 20，重试时用同一编号，避免重复执行。"
    ]
  ],
  "practice": [
    [
      "8191 → 0",
      "往前走一格，普通减法得到 −8191。",
      "before, now = 8191, 0\ndelta = (now - before + 4096) % 8192 - 4096\nprint(delta)\n# % 8192 把位置折回一圈",
      "1。把差值先移半圈，再按一圈取余，最后移回来。这样 −8191 就变成 +1。"
    ],
    [
      "0 → 8191",
      "往回走一格，普通减法得到 8191。",
      "before, now = 0, 8191\ndelta = (now - before + 4096) % 8192 - 4096\nprint(delta)\n# 半圈的两种方向无法区分",
      "−1。若差值刚好是 4096，公式也会给出负值，但仅凭两个位置无法推断方向。"
    ]
  ]
};
  for(const host of document.querySelectorAll("[data-lesson-start]")){
    const cases=starts[host.dataset.lessonStart];
    if(cases)host.append(node("small","","Python 3 · 教学算例，可直接核对输出"),comparison(cases));
  }
  buildBook();
  document.addEventListener('DOMContentLoaded',refresh,{once:true});
  document.addEventListener('river-study-change',refresh);
  window.RiverCourseReader={teach,setup,show,progress,origin,whereFrom};
})();
