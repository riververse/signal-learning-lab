/* 百川汇流。公开案例、模拟结果和个人实践三条数据路径彼此分开。
 * 只有读者主动跟进、记录或归档才写本机。模拟切换与下载不会授予学习成绩。 */
(()=>{
  'use strict';
  const root=document.getElementById('confluence');
  if(!root)return;
  const catalog={
    dma:{
      label:'错帧回放',title:'把一次偶发错帧，缩成四步',
      intro:'明明等的是第 17 帧，为什么读到第 19 帧？用 64 个事件重放现场，比较三种读法。',
      modes:['只记地址','核对版本','独立快照'],axis:'待处理帧数',rule:'虚线为两个物理槽。独立快照另占内存，队列越线不等于一定丢帧。',
      guide:'从空状态重放。依次写 A17、B18、A19，再请求 A17。对所有连续片段从短到长查找，只有重现同一错误才保留。这里找的是本例最短连续片段，不能保证删去中间事件后仍最短。',
      task:'做一个可以在电脑上重跑的故障回放工具',
      steps:[
        '从 CSV 中截出第 33～36 步。用两个槽存帧号，把请求号和取出的帧号写在同一行。',
        '同一段输入分别跑版本检查和独立快照。账上少一帧也算失败，单列需要保存的字节数。',
        '把覆盖点前移一拍，再重复回放两次。列出错帧、漏帧、峰值内存和每帧复制时间。'
      ],
      check:'原读法能稳定复现 17 → 19。新方案 32 帧交付顺序正确，错帧与丢帧都为 0，另查内存和耗时是否容得下。',
      counter:'版本检查能阻止错交，仍可能少交一帧。只统计“错误帧为零”会误判。',
      sources:[['差分调试与失败用例缩减','https://www.debuggingbook.org/html/DeltaDebugger.html'],['双缓冲实验','/mcu-software-lab/#dma']]
    },
    perf:{
      label:'性能回归',title:'平均快了，固件就能交付吗？',
      intro:'同一批 200 帧，平均耗时降了 15.7%。如果最忙的 20 帧超期，自动测试该怎样判？',
      modes:['平均更快','修订版','丢一帧','算错一帧'],axis:'每帧耗时（μs）',rule:'虚线为 100 μs 时限。缺失帧在图中落到零点，不计入耗时均值，单独判失败。',
      guide:'电脑上先按帧号对齐两版 CSV。支持的 Cortex-M 可用 DWT 周期计数，按实际时钟换算时间，检查回绕与记录开销。用 J-Link 和 RTT 读取内存日志，或核对芯片、引脚与探针后用 ITM 经 SWO 输出事件。ETM 指令追踪还需匹配的追踪接口和采集设备。RZ/N2L 的 Cortex-R52 先走定时器路径。固定输入、编译选项和负载，让 AI 只提可验证的修改假设。',
      task:'给每次固件修改做性能回归',
      steps:[
        '下载「平均更快」的 CSV。用 Python 按帧编号对齐基线，算两列平均值、最大值，列出超过 100 μs 的序号。',
        '把缺帧、算错和超时分三个计数器。依次送入其余三版数据，要求程序只接受修订版。',
        '把同一测试接到构建之后。固定输入与编译配置，每次只改一处，重复两次。记录测量方式和额外开销。'
      ],
      check:'同一组 200 个编号全部交付、数值正确、每帧都在 100 μs 内。保留配置和失败清单，换负载再测。',
      counter:'丢一帧可能让均值更小。缺失记录不能用零耗时替代，也不能仅靠均值决定合并。',
      sources:[['SEGGER · 周期计数','https://kb.segger.com/J-Link_Cortex-M_application_uses_cycle_counter'],['SWO 输出','https://kb.segger.com/SWO'],['J-Trace 条件','https://kb.segger.com/J-Trace_-_Getting_started'],['RZ/N2L 内核','https://www.renesas.cn/zh/products/rz-n2l']]
    },
    control:{
      label:'速度闭环',title:'电机已经够快了，为什么还在加速？',
      intro:'目标是每分钟 1 000 转。如果控制器看到的速度比实际晚了 20 毫秒，它会在什么时候发现电机已经转得太快？',
      modes:['无延迟','反馈延迟','重新整定'],rule:'灰色点线是目标 1 000 转/分，超过目标的部分叫超调。橙色横线是 1 100 转/分的上限。下方指标按完整 1 秒计算。',
      guide:'控制器每 5 毫秒调整一次。它根据此刻还差多少转速来调节输出，也会累积之前的差距。这两项合起来叫比例积分控制（PI），各自的系数决定调节的力度。前两组的比例系数都是 2，积分系数都是每秒 90。第二组只让读数晚 20 毫秒。第三组保留这段延迟，把积分系数降到每秒 40。',
      task:'找出控制器误判转速的那一刻',
      steps:['选「无延迟」，点「看第 65 毫秒」。把实际转速和控制器读到的转速记在一起，再记下整段实验的最高转速。','切到「反馈延迟」，保留原来的调节参数。对照第 65 毫秒的两个数字。实际转速比目标高多少？控制器却以为还差多少？','切到「重新整定」。读数仍晚 20 毫秒，只减弱过去误差对输出的影响。比较最高转速和稳定用时，看看能否同时达标。'],
      check:'最高不超过 1 100 转/分，并在 250 毫秒内进入 980 至 1 020 转/分，之后一直保持到实验结束。',
      counter:'最后都接近 1 000 转/分，也可能有一组在中途转得过快。仿真通过后仍需在真实负载下复核。',
      sources:[['自动控制与状态估计','#control'],['第 10 周 · 反馈延迟','#course-10']]
    },
    vibration:{
      label:'振动分类',title:'振动强度一样，怎样认出异常？',
      intro:'从加速度采样到频谱，把同样强的振动交给两种判据，再换个转速看漏报。',
      modes:['幅值阈值','频谱分类','换个转速'],rule:'图中为 48 个测试窗。虚线为训练组确定的门限，超过门限预测异常，是否判对还要看真值。',
      guide:'每秒采样 1 024 点，每窗 128 点。用 24 个训练窗选择分类门限，再对另外 48 窗统计误报和漏报。基频从 80 Hz 移到 96 Hz，二次谐波会从 160 Hz 移到 192 Hz。固定看 152～168 Hz 容易错过它。',
      task:'做一份能验证跨转速表现的振动诊断报告',
      steps:['取一对均方根相同的窗口，画出频谱，核对 160 Hz 附近的能量占比。','在训练组固定门限，只用测试组比较两种方案的误报与漏报。','换转速后，试着让频带跟随二次谐波。用另一批输入验证，再估算每窗内存和计算时间。'],
      check:'同时报告各转速的误报、漏报和资源开销。改动不能靠测试标签调参，板上再核对实时预算。',
      counter:'原转速的零误报、零漏报不能代表转速变化后仍能识别。相邻切窗也不能冒充独立设备。',
      sources:[['从采样到端侧分类','#edge-ai'],['第 11 周 · 分组验证','#course-11']]
    }
  };
  const labs=Object.keys(catalog),works=Object.keys(RiverWorks.projects);
  Object.assign(catalog,RiverWorks.projects);
  const isWork=id=>works.includes(id);
  const levels=['','接触过','自评理解','独立完成','实际验证'];
  const key='river.flow.projects.v1',S=window.RiverStudy,$=sel=>root.querySelector(sel);
  const ids=Object.keys(catalog),phases=['建立基线','改变一项','复测与交付'];
  const stateFor=id=>({phase:0,notes:['','',''],archived:false});
  function read(){
    let data={};
    try{data=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
    const state={active:ids.includes(data.active)?data.active:'',items:{}};
    for(const id of ids){
      const raw=data.items?.[id],item=state.items[id]=stateFor(id);
      if(!raw)continue;
      if([0,1,2].includes(raw.phase))item.phase=raw.phase;
      item.notes=item.notes.map((_,i)=>typeof raw.notes?.[i]==='string'?raw.notes[i].slice(0,480):'');
      item.archived=raw.archived===true;
    }
    return state;
  }
  let state=read(),pinned='',current,selected=0,mode=0,result,dirty=false;
  function bookmarks(){
    try{return JSON.parse(localStorage.getItem('river-read-v1-bookmarks')||'[]')}
    catch{return []}
  }
  // 旧复盘的序号来自「原练习」，只留索引。个人原文不会交给推荐器或写入下载文件。
  const reflectionsKey='river.week.conclusions.v1';
  let stored=[];
  function reflections(){
    try{
      const rows=JSON.parse(localStorage.getItem(reflectionsKey)||'[]');
      return rows.filter(x=>Number.isInteger(x?.week)&&typeof x.text==='string'&&x.text.trim()&&typeof x.date==='string').map(x=>x.week);
    }catch{return []}
  }
  // 课程入口、今日主任务与周末产出都要避开。手动切换实验及回看已归档记录不受影响。
  function ranking(){
    const route=RiverPath.task(),week=route&&RiverCourse[route.week-1];
    const busy=[route?.title,route?.url,week?.output,week?.days[5]?.title,week?.days[5]?.href];
    for(const w of RiverCourse)busy.push(w.output,...w.days.flatMap(day=>[day.title,day.href]));
    document.querySelectorAll('#td-task,#td-go,#week-lab-link,#week-picks a,.daily-body a').forEach(n=>{
      busy.push(n.textContent,n.getAttribute('href'));
    });
    const data={topics:window.LIBRARY.topics,records:S.load(),days:RiverPath.done(),active:state.active,finished:ids.filter(id=>state.items[id].archived)};
    const candidates=RiverWorks.select({...data,stored,reflections:reflections(),busy});
    const examples=RiverFlowRank.rank({...data,bookmarks:bookmarks()});
    return [...candidates,...examples];
  }
  function firstProject(){
    const list=ranking();
    // 新浏览器没有私人记录时只展示标明来源的公开示例，不把参考实验当成个人推荐。
    return list.find(x=>x.id===state.active)||list.find(x=>x.priority>0)||
      list.find(x=>isWork(x.id)&&x.eligible&&!x.archived&&!x.conflict)||list.find(x=>!isWork(x.id));
  }
  function button(name,fn){
    const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;return b;
  }
  function highlight(parent,i){
    [...$(parent).children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
  }
  function links(list,source){
    list.replaceChildren();
    source.forEach(([name,url])=>{const a=document.createElement('a');a.textContent=name+' ↗';a.href=url;
      if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}list.append(a)});
  }
  root.innerHTML=`
  <header class="cf-header"><h2 id="flow-title">百川汇流</h2><div class="cf-kind" role="group" aria-label="查看工程或原实验"><button type="button" id="cf-build">工程组合</button><button type="button" id="cf-labs">参考实验</button></div><button type="button" id="cf-other">换个组合　↻</button></header>
  <div class="cf-land">
    <div class="cf-copy">
      <div class="cf-kicker"><i></i><span></span></div><h3></h3><p></p>
      <p class="cf-product" hidden></p><div class="cf-enter"><button type="button" id="cf-open" aria-expanded="false" aria-controls="cf-work"></button><a class="cf-anchor" hidden></a></div>
    </div>
    <div class="cf-figure">
      <svg viewBox="0 0 590 246" preserveAspectRatio="none" aria-hidden="true"></svg>
      <div class="cf-springs" role="group" aria-label="查看四项技术的作用"></div>
      <button class="cf-ring" aria-label="进入工程实验" type="button">↗</button>
      <div class="cf-role"><span></span><a></a></div>
    </div>
  </div>
  <div id="cf-work" hidden>
    <nav class="cf-picker" aria-label="工程案例"></nav>
    <section id="cf-handoff" aria-label="课程带来的待复核问题" hidden></section>
    <div class="cf-foundation" hidden>
      <strong>回看天见其明</strong>
      <div class="cf-context"><div class="cf-first"></div>
        <details><summary></summary><div class="cf-more"></div></details>
      </div>
    </div>
    <div class="cf-basis" hidden><strong>为什么能合起来</strong><div><p></p><div class="cf-sources"></div></div></div>
    <div class="cf-why" hidden></div>
    <div class="cf-page">
      <div class="cf-experiment">
        <div class="cf-title"><h4>同一组输入，换个方案</h4><small>合成数据</small></div>
        <div class="cf-modes" role="group" aria-label="切换模拟方案"></div>
        <div id="cf-perf-pick" class="cf-files" hidden>
          <span role="status"></span><button type="button" id="cf-perf-view">查看更新</button>
          <button type="button" id="cf-perf-keep">保留当前</button>
        </div>
        <div class="cf-sample" hidden><p></p><table aria-label="组合工程模拟对照结果"></table></div>
        <p class="cf-guide" hidden></p><figure><figcaption></figcaption><div class="cf-legend" hidden><span>实际转速</span><span>控制器读数</span><small></small></div><svg role="img" viewBox="0 0 620 130" preserveAspectRatio="none"></svg><input id="cf-range" aria-label="逐点查看模拟数据" type="range" min="1" step="1"><output id="cf-row" for="cf-range"></output>
          <div class="cf-speed" hidden><div class="cf-focus"><button id="cf-at65" type="button">看第 65 毫秒</button><button id="cf-peak" type="button">看最高转速</button><button type="button" id="cf-scale">查看完整 1 秒</button></div><div class="cf-observe"></div></div>
          <p></p></figure>
        <div class="cf-readout" role="status"><div class="cf-metrics"></div><p><strong></strong><span></span></p></div>
        <div class="cf-files"><button type="button" id="cf-inspect-perf" data-rd-open="lab/perf" hidden>查看基线与候选曲线 →</button><button type="button" id="cf-csv">下载 CSV ↓</button><button type="button" id="cf-report">下载模拟报告 ↓</button><a href="perf_gate.py" download="perf_gate.py" id="cf-py" hidden>下载 Python 验收脚本 ↓</a><a id="cf-kit" href="#python-environment" hidden>Windows 环境和示例包 →</a></div>
        <details class="cf-method"><summary>计算方法与适用条件</summary><p></p><div></div></details>
      </div>
      <div class="cf-field">
        <small>我的实践 · 仅存本机</small><h4></h4>
        <div class="cf-steps" role="group" aria-label="选择当前实践阶段"></div>
        <p class="cf-do"></p><p class="cf-test"></p><p class="cf-bad"></p>
        <button type="button" id="cf-pin"></button>
        <details class="cf-notes"><summary>记录结果与下一步</summary>
          <label for="cf-note">本阶段的条件、结果和待查问题</label>
          <textarea id="cf-note" rows="3" maxlength="480" autocomplete="off" placeholder="例如，核对版本后错交 0 帧，但少交了 1 帧。下一次改用独立快照。"></textarea>
          <button type="button" id="cf-save">保存本阶段</button>
          <button type="button" id="cf-finish">归档工程</button>
          <small>清空后保存可删除这段记录。归档只改变推荐顺序，不代表已通过实测。</small>
        </details>
        <p id="cf-message" role="status"></p>
      </div>
    </div>
  </div>`;
  // 每束流线对应一门知识。在相同坐标范围内收束，焦点只切换光点与职责说明。
  const colors=['#9ce5e0','#fbd192','#b9d2ff','#91d7b4'];
  const chart=$('.cf-figure svg');
  const river=[30,82,134,186].map((y,i)=>{
    const lines=Array.from({length:13},(_,j)=>{
      const h=j-6;
      const d='M 92 '+(y+h*1.9)+' C 242 '+(y+h*2.85)+' 247 '+(88+i*14+h*5.6)+' 351 '+(105+h*2.3)+' S 438 '+(105+h*1.8)+' 500 '+(105+h*.18);
      return '<path d="'+d+'" stroke-width="'+(h===0?1.8:.78)+'" opacity="'+(h===0?1:.43)+'"/>';
    }).join('');
    return '<g stroke="'+colors[i]+'">'+lines+'<path class="cf-current" pathLength="100" d="M92 '+y+' C242 '+y+' 247 '+(88+i*14)+' 351 105 S438 105 500 105" /></g>';
  });
  chart.innerHTML=river.join('');
  function point(i){
    selected=i;
    const skill=current.skills[i];
    if(!skill)return;
    highlight('.cf-springs',i);
    [...chart.children].forEach((g,j)=>g.classList.toggle('selected',i===j));
    $('.cf-role span').textContent=skill.role;
    const a=$('.cf-role a');a.href=skill.href;a.textContent=isWork(current.id)?'回看笔记 ↗':(skill.level?levels[skill.level]+' · ':'')+'看课程 ↗';
    root.style.setProperty('--light',colors[i]);
  }
  const status=text=>$('#cf-message').textContent=text;
  const drafts=new Map();
  const draftKey=()=>current.id+':'+state.items[current.id].phase;
  $('#cf-note').oninput=()=>{
    const value=$('#cf-note').value;
    drafts.set(draftKey(),value);dirty=true;
    status('尚未保存。切换案例时草稿暂留本页。');
  };
  function drawPhase(){
    const id=current.id,item=state.items[id],p=catalog[id],names=p.stages||phases;
    highlight('.cf-steps',item.phase);
    $('.cf-do').textContent=p.steps[item.phase];
    $('#cf-pin').textContent=state.active===id?'暂停跟进':state.active?'改跟进这项工程':'跟进这项工程';
    $('#cf-finish').textContent=item.archived?'恢复工程':'归档工程';
    dirty=drafts.has(draftKey());
    $('#cf-note').value=dirty?drafts.get(draftKey()):item.notes[item.phase];
    status(dirty?'当前阶段有未保存草稿。':'');
    const tag=isWork(id)?(current.priority>0?'已有积累 · '+current.support.length+' 条依据':'天见其明 · 组合示例'):'参考实验 · '+p.label;
    $('.cf-kicker span').textContent=state.active===id?'正在跟进 · '+names[item.phase]:item.archived?'已归档':tag;
    $('.cf-steps').querySelectorAll('button').forEach((b,i)=>b.textContent=(item.notes[i]?'✓ ':'')+names[i]);
  }
  // 只保存当前发生的动作。其他项目和其他阶段的记录从本机重新读回，避免多标签覆盖。
  function change(fn,message){
    const fresh=read(),id=current.id;
    fn(fresh,fresh.items[id]);
    try{localStorage.setItem(key,JSON.stringify(fresh))}
    catch{status('未能保存，请先复制你的记录。');return false}
    state=fresh;drawPhase();updateEvidence();status(message);
    document.dispatchEvent(new Event('river-flow-change'));return true;
  }
  phases.forEach((name,i)=>$('.cf-steps').append(button(name,()=>{
    const changed=change((s,x)=>x.phase=i,'当前步骤已记住。');
    // 在速度实验中，三个实践阶段与三组输入一一对应。反向浏览图表不会改写阶段。
    if(changed&&(current.id==='control'||isWork(current.id))) {
      longView=false;
      range.dataset.project='';
      run(i);
    }
  })));
  $('#cf-pin').onclick=()=>{
    const id=current.id,on=state.active!==id;
    change((s,x)=>{s.active=on?id:'';if(on)x.archived=false},on?'已在百川汇流保留进度，每日任务保持不变。':'已暂停跟进，原有记录仍在。');
  };
  $('#cf-save').onclick=()=>{
    const k=draftKey(),note=$('#cf-note').value.trim(),idx=state.items[current.id].phase;
    if(change((s,x)=>x.notes[idx]=note,note?'本阶段结果已保存。':'本阶段结果已清除。')){
      drafts.delete(k);dirty=false;
    }
  };
  $('#cf-finish').onclick=()=>{
    const id=current.id,on=!state.items[id].archived;
    if(on&&[0,1,2].some(i=>drafts.has(id+':'+i))){status('还有未保存的阶段记录。请先保存，再归档。');return}
    change((s,x)=>{x.archived=on;if(on&&s.active===id)s.active=''},on?'已归档，随时可恢复。':'已恢复到候选工程。');
  };
  // 在下载文件的同一行上读数。振动的前 24 行是训练集，图上只显示留出的测试窗。
  const range=$('#cf-range');
  // 三个方案共用速度量程，切换时保留观察时刻。默认放大最初 250 ms，指标始终来自完整一秒。
  let longView=false;
  const timeIndex=ms=>1+result.rows.findIndex(row=>row[0]===ms);
  function showSpeedFrame(row){
    const [ms,goal,real,seen]=row;
    const actual=Math.round(real),read=Math.round(seen);
    const position=value=>122-116*value/1350;
    $('.cf-real-point').setAttribute('cy',position(real));
    $('.cf-seen-point').setAttribute('cy',position(seen));
    const age=mode?20:0,missed=actual>goal&&read<goal;
    const timing=age?(ms<age?'此时还没有 20 毫秒之前的读数，模型沿用启动时的零转速。':'控制器读的是第 '+(ms-age)+' 毫秒的速度。'):'控制器读到的就是此刻的速度。';
    const why=missed?'电机已经超过目标 '+(actual-goal)+' 转/分，控制器却以为还差 '+(goal-read)+' 转/分，仍在要求加速。':
      actual>goal?'电机比目标快 '+(actual-goal)+' 转/分。'+(actual>result.limit?'已经越过本次实验的上限。':'还在本次实验允许的范围内。'):
      actual===goal?'按整数读数，电机已达到目标。':'电机距离目标还差 '+(goal-actual)+' 转/分。';
    $('.cf-observe').textContent=timing+why;
    return ms+' ms　实际 '+actual+'　控制器读到 '+read+' 转/分';
  }
  $('#cf-at65').onclick=()=>{range.value=timeIndex(65);inspect()};
  $('#cf-peak').onclick=()=>{
    const peak=result.points.indexOf(Math.max(...result.points))+1;
    if(peak>Number(range.max)){longView=true;plot(result,'control')}
    range.value=peak;inspect();
  };
  $('#cf-scale').onclick=()=>{longView=!longView;plot(result,'control')};
  function inspect(){
    const n=Number(range.value),r=result,id=current.id;
    const row=r.rows[id==='vibration'?r.rows.length-r.points.length+n-1:n-1];
    const pos=5+610*(n-1)/(Number(range.max)-1);
    $('figure .cf-cursor').setAttribute('transform','translate('+pos+' 0)');
    let text;
    if(id==='dma')text='第 '+n+' 步　'+row[1]+' '+row[2]+' · 目标 '+row[3]+'　槽 A / B　'+(row[4]||'—')+' / '+(row[5]||'—')+'　'+(row[1]==='读'?'交付 '+(row[7]||'无')+' · ':'')+row[8];
    if(id==='perf')text='第 '+n+' 帧　输入 '+row[1]+'　基线 '+row[4]+' μs　'+(row[5]===''?'无交付':'修改后 '+row[5]+' μs')+'　预期 '+row[2]+' / 实际 '+(row[3]===''?'—':row[3])+'　'+row[7];
    if(id==='vibration')text='测试窗 '+n+'　'+row[2]+' Hz　'+(mode?row[5].toFixed(2)+'%':row[4]+' g')+'　真值 '+row[3]+' / 预测 '+row[7]+'　'+row[8];
    if(id==='control')text=showSpeedFrame(row);
    $('#cf-row').textContent=text;
    range.setAttribute('aria-valuetext',text);
  }
  // 老工程入口与独立实验室共用同一组公开条件。重绘只读版本和帧号。
  // 按下滑块时先留在原画面，松手一次提交，避免远端到达时改写正在选择的帧。
  const perfKey='lab/perf',perfDraft='lab-local-perf';
  let adjusting=false, pendingFrame=false, deferredPerf=false, heldPerf=null;
  const picker=$('#cf-perf-pick');
  const perfValue=s=>s && Number.isInteger(s.version) && s.version>=0 && s.version<=3 &&
    Number.isInteger(s.frame) && s.frame>=1 && s.frame<=200 ? {version:s.version,frame:s.frame} : null;
  const savedPerf=()=>perfValue(window.RiverResume?.get(perfKey));
  // 只暂存本机正在选择的公开版本和帧号。与独立实验共用暂存项，
  // 刷新、切入口后仍能选取两份条件，明确「保留」才写正式断点。
  function rememberSelection(value){
    heldPerf=value;
    window.RiverResume?.local?.(perfDraft,value);
  }
  function compareSelection(){
    const old=savedPerf()||{version:0,frame:10};
    const title=s=>catalog.perf.modes[s.version]+' · 第 '+s.frame+' 帧';
    const from=window.RiverResume?.meta?.(perfKey)?.label||'其他页面';
    picker.hidden=current.id!=='perf'||!heldPerf;
    if(!picker.hidden)picker.firstElementChild.textContent=from+'上有更新「'+title(old)+'」，当前为「'+title(heldPerf)+'」。';
    $('#cf-inspect-perf').disabled=!!heldPerf;
  }
  function savePerf(){
    pendingFrame=false;
    if(current.id!=='perf'||!window.RiverResume)return;
    const value={version:mode,frame:Number(range.value)},old=savedPerf();
    const same=value.version===old?.version && value.frame===old.frame;
    if(heldPerf||deferredPerf){
      rememberSelection(same?null:value);
      compareSelection();
      return;
    }
    if(same)return;
    window.RiverResume.set(perfKey,value);
    window.RiverResume.focus(perfKey);
  }
  function restorePerf(){
    if(current.id!=='perf'||$('#cf-work').hidden)return;
    if(adjusting||pendingFrame){deferredPerf=true;return}
    if(window.RiverResume?.local)heldPerf=perfValue(window.RiverResume.local(perfDraft));
    const s=heldPerf||savedPerf()||{version:0,frame:10};
    if(!result||mode!==s.version)run(s.version);
    if(Number(range.value)!==s.frame){range.value=s.frame;inspect()}
    compareSelection();
  }
  $('#cf-perf-view').onclick=()=>{rememberSelection(null);restorePerf()};
  $('#cf-perf-keep').onclick=()=>{rememberSelection(null);compareSelection();savePerf()};
  function finishRange(){
    adjusting=false;
    if(pendingFrame)savePerf();
    if(deferredPerf){deferredPerf=false;restorePerf()}
  }
  range.onpointerdown=()=>{adjusting=current.id==='perf'};
  range.oninput=()=>{inspect();pendingFrame=current.id==='perf'};
  range.onchange=range.onpointercancel=range.onlostpointercapture=range.onblur=finishRange;
  range.onpointerup=finishRange;
  addEventListener('pagehide',finishRange);
  $('figure svg').onclick=e=>{
    const b=e.currentTarget.getBoundingClientRect();
    range.value=1+Math.round((620*(e.clientX-b.left)/b.width-5)/610*(Number(range.max)-1));
    inspect();savePerf();
  };
  function plot(r,id){
    const control=id==='control',svg=$('figure svg'),a=control&&!longView?r.points.slice(0,51):r.points;
    const max=control?1350:1.1*Math.max(...a,r.limit,1e-6);
    const previous=control&&range.dataset.project===id?Number(range.value):0;
    range.dataset.project=id;
    $('.cf-speed').hidden=$('.cf-legend').hidden=$('.cf-guide').hidden=!control;
    $('.cf-guide').textContent=control?[
      '先看第 65 毫秒的两条线，再点「反馈延迟」。保持调速参数不变，只让读数晚到 20 毫秒。',
      '此刻控制器看到的是 20 毫秒前的速度。点「看第 65 毫秒」，比较实际转速和它读到的转速。',
      '保留 20 毫秒延迟，把积分系数从每秒 90 调到 40，让过去累积的误差对加速的影响小一些。'
    ][mode]:'';
    const x=i=>5+610*i/(a.length-1),y=v=>122-116*v/max;
    const path=a.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join(' ');
    const marks=(r.markers||[]).map(n=>'<circle cx="'+x(n-1)+'" cy="'+y(a[n-1])+'" r="4" fill="#c54a1d"/>').join('');
    const ref=y(r.limit);
    svg.innerHTML='<path d="'+path+' L615 122H5Z" fill="#238c7b" opacity=".09"/><path d="M5 '+ref+' H615" stroke="#a05c2c" stroke-dasharray="5 5"/><path d="'+path+'" fill="none" stroke="#127568" stroke-width="2.1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+marks;
    if(control){
      const seen=a.map((_,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(r.rows[i][3]).toFixed(2)).join(' ');
      svg.insertAdjacentHTML('beforeend','<path d="M5 '+y(r.rows[0][1])+' H615" stroke="#4d6272" stroke-dasharray="2 4"/>'+
        '<path d="'+seen+'" fill="none" stroke="#995126" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>');
      $('.cf-legend small').textContent=mode?'读数晚 20 ms':'两线重合';
      $('#cf-scale').textContent=longView?'放大前 250 ms':'查看完整 1 秒';
    }
    svg.insertAdjacentHTML('beforeend','<g class="cf-cursor" fill="#125266"><path d="M0 3V126" stroke="#125266" stroke-width="1.2"/><path d="M -5 0H5L0 8Z"/></g>');
    if(control)$('.cf-cursor').insertAdjacentHTML('beforeend','<ellipse class="cf-seen-point" rx="6" ry="5" stroke="#995126" fill="#fff3de" stroke-width="2"/><ellipse class="cf-real-point" rx="4" ry="3.5" fill="#127568"/>');
    range.max=a.length;
    range.value=r.markers?.[0]||(id==='dma'?36:control?(previous&&previous<=a.length?previous:timeIndex(65)):id==='vibration'?2:117);
    inspect();
    const caption=control?'转速（转/分）　·　0 至 '+r.rows[a.length-1][0]+' ms':(r.axis||catalog[id].axis)+'　·　'+a.length+' 点';
    svg.setAttribute('aria-label',caption+'。'+r.summary);
    $('figure figcaption').textContent=caption;
    $('figure p').textContent=catalog[id].rule;
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  function pulse(node){
    node.getAnimations?.().forEach(a=>a.cancel());
    if(!reduced.matches)node.animate?.([{opacity:.52,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.3,1)'});
  }
  // 组合工程给出可核对的事件或预算表，保留旧实验原来的曲线、下载及进度。
  function runWork(id,i){
    const data=RiverFlowKits.run(id,i);
    const table=$('.cf-sample table');
    const tr=(values,tag)=>{
      const row=document.createElement('tr');
      for(const text of values){
        const cell=document.createElement(tag);cell.textContent=text;
        if(tag==='th')cell.scope='col';
        row.append(cell);
      }
      return row;
    };
    table.replaceChildren();
    table.createTHead().append(tr(data.columns,'th'));
    table.createTBody().append(...data.rows.map(row=>tr(row,'td')));
    $('.cf-sample p').textContent=data.rule;
    highlight('.cf-modes',i);
    const board=$('.cf-readout');board.dataset.pass=String(data.pass);
    $('.cf-metrics').replaceChildren();
    $('.cf-readout strong').textContent=data.verdict;
    $('.cf-readout p span').textContent=data.summary;
    const p=catalog[id];
    result={...data,report:[p.task+' · 教学模拟',p.title,p.bridge,data.label,data.rule,...data.rows.map(row=>row.join('　')),data.verdict,data.summary,'验收　'+p.check,'反例　'+p.counter].join('\n')};
    pulse(table);
  }
  function run(i){
    mode=i;
    const id=current.id;
    if(isWork(id))return runWork(id,i);
    result=(['dma','perf'].includes(id)?RiverFlowModel:RiverFlowCompare).run(id,i);
    highlight('.cf-modes',i);plot(result,id);
    const board=$('.cf-readout');board.dataset.pass=String(result.pass);
    const m=$('.cf-metrics');m.replaceChildren();
    for(const [key,value] of result.metrics){
      const col=document.createElement('div'),label=document.createElement('span'),v=document.createElement('b');
      label.textContent=key;v.textContent=value;col.append(label,v);m.append(col);
    }
    $('.cf-readout strong').textContent=result.verdict;
    $('.cf-readout p span').textContent=result.summary;
    pulse(m);pulse($('figure svg'));
  }
  // 文件只含模型输出。手写的学习条件与结果不进入公开报告或 CSV。
  function download(csv){
    const encode=v=>'"'+String(v).replaceAll('"','""')+'"';
    const value=csv?[result.columns,...result.rows].map(row=>row.map(encode).join(',')).join('\r\n'):result.report;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF',value],{type:(csv?'text/csv':'text/plain')+';charset=utf-8'}));
    a.download='river-'+current.id+'-sim-'+(mode+1)+(csv?'.csv':'.txt');
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  $('#cf-csv').onclick=()=>download(true);
  $('#cf-report').onclick=()=>download(false);
  /** 首页直接显示与当前工程最相关的一条旧知识。其余知识分条给出用途和回看地址。
   * 此处只读公开标题与评分模块给出的状态，切换案例时保留各工程独立的实验记录。 */
  function showBasis(origin){
    const item=current,project=catalog[item.id];
    const refs=[...item.refs].sort((a,b)=>b.score-a.score);
    const from=origin?.[1]===item.id&&refs.find(x=>x.href==='note.html#topic/'+origin[2]);
    const first=from||refs[0];
    const shortcut=$('.cf-anchor');
    shortcut.hidden=!first;
    if(first){
      shortcut.href=first.href;shortcut.textContent=first.status+' · '+first.name+' ↗';
      if(from)selected=Math.max(0,item.skills.indexOf(from));
    }
    $('.cf-basis p').textContent=project.bridge;
    $('.cf-sources').replaceChildren(...refs.map(note=>{
      const a=document.createElement('a');a.href=note.href;
      const label=document.createElement('span');label.textContent=note.status;
      a.append(label,document.createTextNode(note.name+' ↗'));a.title=note.role;
      return a;
    }));
    const extra=item.support.find(x=>!item.skills.includes(x));
    if(extra) $('.cf-basis p').append(' 从「'+extra.name+'」接着做。'+extra.role);
    else if(item.skills[0]?.local&&item.skills[1]?.local){
      const prior={
        timer:'定时器和消息队列的笔记分别涉及计数回绕和队满重试。把这两种情况放在同一次取消操作前后，就能查出迟到的消息会不会误触发新定时器。',
        journal:'写完文件后能读回，并不能说明突然断电也能恢复。把存储实验与队列重试合起来，检查半条记录和重复记录能否一起处理。',
        port:'从桥接模式的调用开销对照出发，沿用完整操作的计时范围。把周期差换成占用时间，再带入平台移植时最忙的调用窗口。',
        wake:'把休眠时保留的变量和串口接收记录放在一起。即便收到了完整的帧，也要判断它是在这次唤醒之前还是之后采的。'
      };
      $('.cf-basis p').textContent=prior[item.id];
    }
  }
  function showNotes(){
    // 从某一篇笔记返回时，保留来时的知识点。只改变本次展示顺序，不改推荐权重或学习状态。
    const origin=location.hash.match(/^#confluence-([a-z]+)\/([a-z0-9_-]+\/\d+)$/);
    const building=isWork(current.id);
    $('.cf-basis').hidden=!building;
    $('.cf-foundation').hidden=$('.cf-why').hidden=building;
    if(building)return showBasis(origin);
    const from=origin?.[1]===current.id&&current.refs.find(ref=>ref.href==='note.html#topic/'+origin[2]);
    const [first,...more]=from?[from,...current.refs.filter(ref=>ref!==from)]:current.refs,section=$('.cf-foundation');
    const reason=$('.cf-why');
    reason.textContent=current.reason;
    reason.hidden=!current.reason;
    section.hidden=!first;
    const shortcut=$('.cf-anchor');
    shortcut.hidden=!first;
    if(!first)return;
    shortcut.href=first.href;shortcut.textContent='天见其明　·　'+first.title+' ↗';
    const row=(ref)=>{
      const block=document.createElement('div'),link=document.createElement('a'),body=document.createElement('p');
      link.href=ref.href;link.textContent=ref.label+' · '+ref.title+' ↗';
      block.append(link);
      if(ref.status||ref.extension){
        const badge=document.createElement('small');
        badge.textContent=[ref.extension?'延伸练习':'',ref.status].filter(Boolean).join(' · ');block.append(badge);
      }
      body.textContent=ref.why;block.append(body);
      return block;
    };
    $('.cf-first').replaceChildren(row(first));
    const details=section.querySelector('details');
    details.hidden=!more.length;
    details.querySelector('summary').textContent='再看 '+more.length+' 个关联知识点';
    $('.cf-more').replaceChildren(...more.map(row));
  }

  function updateEvidence(){
    current=ranking().find(r=>r.id===current.id);
    showNotes();
    [...$('.cf-springs').children].forEach((b,i)=>{b.hidden=!current.skills[i]});
    current.skills.forEach((skill,i)=>{
      const b=$('.cf-springs').children[i];
      b.textContent=skill.name;
      b.setAttribute('aria-label',skill.name+(skill.level?'，'+levels[skill.level]:''));
    });
    if(!current.skills[selected])selected=0;
    point(selected);
  }
  function display(id){
    finishRange();
    picker.hidden=true;
    current=ranking().find(r=>r.id===id)||firstProject();selected=0;
    window.RiverDelivery?.showHandoff($('#cf-handoff'),current.id);
    const p=catalog[current.id];
    $('.cf-foundation details').open=false;longView=false;
    range.dataset.project='';
    const building=isWork(current.id);
    highlight('.cf-kind',building?0:1);
    $('#cf-other').textContent=building?'换个组合　↻':'换个实验　↻';
    $('.cf-product').hidden=!building;
    $('.cf-product').textContent=building?p.task:'';
    $('.cf-sample').hidden=!building;
    $('figure').hidden=$('.cf-method').hidden=building;
    $('.cf-guide').hidden=true;
    $('.cf-title h4').textContent=building?'用同一组输入检验三种方案':current.id==='control'?'同一台电机，比较三种调速结果':'同一组输入，换个方案';
    $('.cf-copy h3').textContent=p.title;$('.cf-copy p').textContent=p.intro;
    [...$('.cf-picker').children].forEach((b,i)=>b.hidden=building!==isWork(ids[i]));
    highlight('.cf-picker',ids.indexOf(current.id));
    $('.cf-modes').replaceChildren(...(building?RiverFlowKits.labels(current.id):p.modes).map((name,i)=>button(name,()=>{
      if(current.id!=='perf')return run(i);
      if(i===mode)return;
      const frame=range.value;
      run(i);
      if(i===1){range.value=frame;inspect()}
      savePerf();
    })));
    $('#cf-inspect-perf').hidden=current.id!=='perf'||!window.RiverResume;
    $('#cf-py').hidden=$('#cf-kit').hidden=current.id!=='perf';
    if(!building){$('.cf-method p').textContent=p.guide+(current.id==='perf'?' 把脚本和「平均更快」的 CSV 存在一起，用 Python 3 运行 python perf_gate.py river-perf-sim-1.csv。再将文件名中的 1 换成 2，对照两版结论。离线包已有四组文件，可在 RIVER 目录的命令提示符中用 runtime\\python.exe 代替命令开头的 python。':'');links($('.cf-method div'),p.sources)}
    $('.cf-field h4').textContent=p.task;$('.cf-test').textContent='验收　'+p.check;$('.cf-bad').textContent='反例　'+p.counter;
    $('.cf-notes').open=false;$('.cf-method').open=false;
    $('#cf-note').placeholder='记下采用的输入、观察结果和下一次要改变的条件。';
    updateEvidence();drawPhase();pulse($('.cf-copy h3'));
    mode=0;result=null;
    if(current.id==='perf')restorePerf();
    else if(!$('#cf-work').hidden)run(current.id==='control'||isWork(current.id)?state.items[current.id].phase:0);
  }
  function expand(yes){
    $('#cf-work').hidden=!yes;
    $('#cf-open').setAttribute('aria-expanded',String(yes));$('#cf-open').textContent=yes?'收起工程 ↑':'展开工程 ↓';
    if(yes&&current.id==='perf')restorePerf();
    else if(yes&&!result)run(current.id==='control'||isWork(current.id)?state.items[current.id].phase:0);
  }
  const scroll=()=>requestAnimationFrame(()=>root.scrollIntoView({block:'start',behavior:'instant'}));
  function switchTo(id){
    pinned=id;
    if(location.hash.startsWith('#confluence'))history.replaceState(history.state,'','#confluence-'+id);
    display(id);
  }
  ids.forEach((id,i)=>{
    const b=button(catalog[id].label,()=>switchTo(id));b.id='confluence-'+id;$('.cf-picker').append(b);
    if(i>=4)return;
    const spring=button('',()=>point(i));spring.style.setProperty('--spring',colors[i]);$('.cf-springs').append(spring);
  });
  $('.cf-ring').onclick=()=>{
    expand(true);$('#cf-work').scrollIntoView({block:'start'});
    $('.cf-modes [aria-pressed=true]').focus({preventScroll:true});
  };
  $('#cf-open').onclick=()=>{
    const open=$('#cf-work').hidden;
    expand(open);
    if(open&&innerWidth<700)requestAnimationFrame(()=>$('#cf-work').scrollIntoView({block:'start'}));
  };
  $('#cf-other').onclick=()=>{
    const pool=isWork(current.id)?works:labs;
    switchTo(pool[(pool.indexOf(current.id)+1)%pool.length]);
  };
  $('#cf-build').onclick=()=>switchTo(ranking().find(x=>isWork(x.id)).id);
  $('#cf-labs').onclick=()=>switchTo(ranking().find(x=>!isWork(x.id)).id);
  const browse=()=>{
    const hash=location.hash,id=hash.match(/^#confluence-([a-z]+)(?:\/[a-z0-9_-]+\/\d+)?$/)?.[1];
    if(hash!=='#confluence'&&!ids.includes(id))return;
    pinned=ids.includes(id)?id:'';
    display(pinned||firstProject().id);expand(true);scroll();
  };
  function sync(){
    state=read();
    const best=firstProject();
    if(!pinned&&$('#cf-work').hidden&&current.id!==best.id)display(best.id);
    else {updateEvidence();drawPhase()}
  }
  root.hidden=false;display(firstProject().id);expand(false);
  // 只有本机预览读取盘点索引。公开副本不含索引，只使用知识库和所在浏览器的记录。
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)){
    fetch('flow-basis-local.json',{cache:'no-store'}).then(r=>r.ok?r.json():[]).then(ids=>{
      if(Array.isArray(ids)){
        stored=ids;
        if(!pinned&&!dirty&&location.hash==='#confluence'&&current.id!==firstProject().id)display(firstProject().id);
        else sync();
      }
    }).catch(()=>{});
  }
  document.addEventListener('river-reflections-change',sync);
  document.addEventListener('river-learning-material',sync);
  document.addEventListener('river-learning-signals',sync);
  document.addEventListener('river-today-ready',sync);
  document.addEventListener('river-study-change',sync);
  document.addEventListener('river-bookmarks-change',sync);
  addEventListener('storage',ev=>{if(!ev.key||ev.key===key||ev.key===reflectionsKey||ev.key==='river-read-v1-bookmarks'){sync();document.dispatchEvent(new Event('river-flow-change'))}});
  addEventListener('pageshow',ev=>{if(ev.persisted)sync()});
  addEventListener('hashchange',browse);
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(a&&a.hash===location.hash&&a.hash.startsWith('#confluence')&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey)browse();
  });
  document.addEventListener('DOMContentLoaded',()=>{
    window.RiverResume?.subscribe(({keys})=>{if(keys.includes(perfKey))restorePerf()});
    browse();
  },{once:true});
  if('IntersectionObserver' in window){
    const visible=new IntersectionObserver(([entry])=>root.classList.toggle('cf-in',entry.isIntersecting));
    visible.observe(root);
  }
  window.RiverFlow={
    next(){
      if(!state.active)return null;
      const id=state.active,p=catalog[id],item=state.items[id];
      const entry=ranking().find(r=>r.id===id),note=entry.support?.[0]?.name||entry.refs[0]?.title||entry.refs[0]?.name;
      return {title:p.task,step:p.steps[item.phase],why:'百川汇流 · '+(p.stages||phases)[item.phase]+(note?' · 从「'+note+'」继续':''),url:S.home+'#confluence-'+id};
    },
    summary(){
      const r=this.next();
      const advice='百川汇流只在已有知识能合成新的交付物时跟进。请先与每日、周末和主线验收去重，不要把工程再布置成日课。';
      const selected=firstProject();
      const trace=selected.support?.map(x=>x.name+'（'+x.status+'）').join('、');
      const basis=trace&&selected.support.length>=2?'\n可复用的积累　'+trace+'。拟交付　'+catalog[selected.id].task:'';
      if(!r)return advice+basis;
      const item=state.items[state.active];
      const names=catalog[state.active].stages||phases;
      return advice+basis+'\n'+r.why+'\n在做的工程　'+r.title+'。'+r.step+'\n'+
        item.notes.map((text,i)=>text?names[i]+'（自述）　'+text:'').filter(Boolean).join('\n');
    }
  };
})();
