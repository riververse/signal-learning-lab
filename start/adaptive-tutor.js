/* 课程阅读器按需挂载本课。教学演示和独立验收严格分离，用户输入只作文本或数字处理。
 * 不监听每一次跨标签写入来重建题面，避免覆盖正在编辑的作答。提交前由引擎复核实例。 */
(()=>{
  'use strict';
  const A=window.RiverAdaptive, models=window.RiverLessons;
  const names=['回忆','猜想','观察','理解','实现','迁移'];
  const tracks={theory:'原理与数学',practice:'工程判断'};
  const labels=Object.keys(tracks);
  const mounts=new Map(), disposers=new WeakMap();
  const sharedLab={'1-1':'angle','1-2':'diff','4-2':'filter'};
  const labNames={angle:'从角度误差倒推排队时间',diff:'用 np.diff 对照相邻间隔',filter:'逐次看窗口里的读数怎样变化',travel:'直线运动的帧龄预算',perf:'比较两版固件的性能'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className='at-'+cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const box=cls=>el('div',cls);
  // 同一行保留量值和单位。用文本节点保持复制、朗读与变量原文一致。
  function p(text,cls='text'){
    if(!text||typeof text!=='string')return el('p',cls,text);
    const node=el('p',cls);
    let at=0;
    for(const m of text.matchAll(/\d+(?:\.\d+)? (?:μs|ms|ns|s|MHz|kHz|Hz|KiB|MiB|mV|μV|V|转\/分|转\/秒|°\/s|mm|g)(?![a-zA-Z])/g)){
      node.append(text.slice(at,m.index),el('span','measure',m[0]));
      at=m.index+m[0].length;
    }
    node.append(text.slice(at));
    return node;
  }
  const heading=t=>el('h4','heading',t);
  /** 观察步骤先展示 1 ms 主例，展开后才比较 0.5 ms。
   * 两张表与交互实验共用计算函数，固定算例不会改动读者选择的周期或拍次。 */
  function filterExample(){
    const part=box('window-example');
    part.append(heading('传感器已测到 200 mm，为什么屏幕第一次更新时只显示 120 mm？'),
      p('读头原来停在 100 mm，传感器连续五次都测得 100 mm。为了让显示值更稳定，仪表每收到一个新读数，就取最近五个读数的平均值作为屏幕显示的位置。'),
      p('假设读头在两次采样之间从 100 mm 移到 200 mm，之后保持不动。移动后，传感器第一次测到的原始位置已经是 200 mm。此时屏幕为什么没有立即显示 200 mm？'),
      p('因为这次更新只替换了最早的一个读数。参加平均的五个数依次是 100、100、100、100、200 mm。它们的平均值是 (4 × 100 + 200) ÷ 5 = 120 mm。传感器这次测量是准确的，屏幕显示的是五次测量的平均结果。'),
      p('接下来每测一次，就有一个 100 mm 被新的 200 mm 替换。每替换一次，平均值增加 (200 − 100) ÷ 5 = 20 mm。到第 5 次更新时，五个数才全是 200 mm。'));
    function fixedTable(period){
      const area=box('window-scroll'),table=el('table','window-table');
      const head=table.createTHead().insertRow(),rows=table.createTBody();
      table.createCaption().textContent='固定算例 · 每 '+period+' ms 采一次，取最近五个读数的平均值';
      for(const text of ['第几拍','经过时间','移出','窗口内五个读数，单位 mm','移入','屏幕显示']){
        const h=el('th','',text);h.scope='col';head.append(h);
      }
      // 首拍之前是五个 100 mm。下一拍移出的读数来自上一拍的窗口首位。
      let oldest=100;
      for(let step=1;step<=5;step++){
        const v=window.RiverFilterWindow({points:5,period,step});
        const tr=rows.insertRow(),h=el('th','',step);h.scope='row';tr.append(h);
        for(const value of [v.time+' ms',oldest+' mm',v.samples.join('、'),v.samples.at(-1)+' mm',v.mean+' mm'])tr.insertCell().textContent=value;
        oldest=v.samples[0];
      }
      area.tabIndex=0;area.setAttribute('role','region');area.setAttribute('aria-label','每 '+period+' ms 采一次的五个窗口，可横向滚动');
      area.append(table);
      return area;
    }
    const compare=el('details');
    compare.append(el('summary','','只把采样周期从 1 ms 改为 0.5 ms'),fixedTable(0.5),
      p('第 4 拍仍显示 180 mm，经过 3 × 0.5 = 1.5 ms。第 5 拍显示 200 mm，经过 4 × 0.5 = 2 ms。'));
    part.append(fixedTable(1),p('每采一次并更新一次显示，称作一拍。第一次新读数记为 0 ms。表中只计算滤波引起的变化，忽略采样相位、计算、通信与屏幕刷新额外耗时。若从实际移动时刻计时，还要加上等到下一次采样的时间。'),
      p('从 100 mm 到 200 mm，九成变化量对应的位置是 100 + 0.9 × (200 − 100) = 190 mm。直接用 200 × 90% 会把起点当成 0 mm。第 4 拍只显示 180 mm，第 5 拍才首次达到或超过 190 mm。五次采样之间只有四个间隔，经过 4 ms。'),compare);
    return part;
  }
  /** 当前拍与固定算例共用模型。比较和求差先用完整精度，最后才对展示文本取舍。 */
  function filterSummary(cur,index){
    const v=window.RiverFilterWindow({points:cur.taps,period:cur.period,step:index+1});
    const show=x=>Number(x.toFixed(4));
    const gap=v.mean-v.threshold;
    const comparison=gap===0?'恰好达到':gap>0?'超过 '+show(gap)+' mm':'还差 '+show(-gap)+' mm';
    const node=p('当前实验每 '+v.period+' ms 更新一次。第 '+v.step+' 次更新时经过 '+v.time+' ms，'+v.points+' 个读数从旧到新为 '+v.samples.join('、')+' mm。显示 '+show(v.mean)+' mm，较上次增加 '+show(v.delta)+' mm。与 '+v.threshold+' mm 比较，'+comparison+'。首次达标在第 '+v.firstStep+' 次更新，经过 '+v.t90+' ms。','text');
    node.classList.add('at-window-summary');return node;
  }
  const fold=(title,...nodes)=>{
    const d=el('details','details');d.append(el('summary','',title),...nodes);return d;
  };
  function btn(text,click,cls='link'){
    const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  function a(text,url){
    const link=el('a','link',text);link.href=url;return link;
  }
  function row(...nodes){
    const n=box('actions');n.append(...nodes.filter(Boolean));return n;
  }
  // 每节推导的两个分段点分别取自原理正文的句首。以原句为锚，避免换行时
  // 拆散公式或把含小数点的数值截断。原文修订后，失效的锚点不生成小标题。
  // 格式为 [推导开头，推导小标题，适用条件或复核步骤开头（可选）]。
  const breaks={
    '1-1':['给定剩余','从允许的角差倒推等待时间','若有标定'],
    '1-2':['若固定周期','间隔里少了几次采样','末尾缺行'],
    '1-3':['位置和两状态位','先画出每段校验覆盖的位','两种教学计算'],
    '1-4':['控制环使用','再检查控制任务真正用的那一帧','序号回绕'],
    '1-5':['先将 S','把两个时间戳换到同一只钟上','上界不超过'],
    '1-6':['接收才','拒收时，缓存里的数据仍在变旧','这里的校验'],
    '2-1':['开始必须','一帧最早何时能开工','两条曲线'],
    '2-2':['有限队列','等待时间怎样变成队列占用','这里不含'],
    '2-3':['安全交付','从重写与读取两头夹住复制时间','真实读取'],
    '2-4':['约定同拍','给同拍的参数更新排顺序','本例只有'],
    '2-5':['停读期间','保最新和保顺序各丢掉什么'],
    '2-6':['再分别检查','怎样证明应答属于这次写入','测试编号'],
    '3-1':['余弦每步','用每步转过的角度解释混叠','把 f 到'],
    '3-2':['第 k 格','从一段里的圈数读出频率','用矩形窗'],
    '3-3':['矩形窗','窗函数决定谱线会铺多宽'],
    '3-4':['把保留点','压紧缺口相当于把相位提前','这里的单频'],
    '3-5':['要先排除','哪些转速下反推阶次不可靠'],
    '3-6':['对稳速记录','把线路时差与频谱间隔分开','当前模拟'],
    '4-1':['于是 y','为什么权重之和必须是 1','先用脉冲'],
    '4-2':['历史为','九成响应需要几拍新样本','这里测的'],
    '4-3':['先算差距','从剩余差距看每拍的衰减','0<α'],
    '4-4':['对一阶','电容先改变幅度','均匀采样'],
    '4-5':['如果每拍','把整链期限分给滤波器','前面各拍'],
    '4-6':['先检验','先确定电压有没有越界','低通截止'],
    '5-1':['每行 y','两行标定点能否定出一条线','若 Δx'],
    '5-2':['让 Σ','同一组点，拟合与插值怎样算','残差 e'],
    '5-3':['取齐极值','先消偏置，再校正两路幅度','atan2'],
    '5-4':['第二项','纵路里为什么会出现横路分量','若 δ 随'],
    '5-5':['设区间外','通过端点的直线可以有多少条','若要承诺'],
    '5-6':['当 d＞','把跨零角差折回短弧','先以正交'],
    '6-1':['若最高速度','什么时候可以选较短的方向'],
    '6-2':['先确保','窗口应满足哪些条件'],
    '6-3':['用 atan2','从单圈方向到连续转角','例中只查'],
    '6-4':['设 Δc','让分子和分母取自同一对样本','首次采样'],
    '6-5':['新行程','新行程要多久才能替掉旧行程','若已有'],
    '6-6':['匀速误差','哪些行能参与匀速误差统计'],
    '7-1':['若按 32','先核对两个乘积能否装下','C 根据'],
    '7-2':['冻结独立','把状态判定和数值容差分开'],
    '7-3':['第一次调用','每个轴各自保留哪一次历史','参数可以'],
    '7-4':['它仅在','取余能恢复的时间范围','位置取'],
    '7-5':['对照两次','变慢发生在进入之前还是之后'],
    '7-6':['仅当预期','何时才有资格比较数值误差','首次异常'],
    '8-1':['从就绪','把高优先级占用计入响应','只有在这个'],
    '8-2':['逐帧时限','单列超期帧和失踪帧','平均下降'],
    '8-3':['设 L','读完之前，原缓冲会不会被重写','S 为零'],
    '8-4':['处于正常','失效与恢复各要连续几拍','若检测'],
    '8-5':['然后核对','编号相同，怎样排除旧应答','不能修改'],
    '8-6':['先筛掉','先筛有效副本，再比较版本','相加校验'],
    '9-1':['做一个可','从剩余差距推到指数响应','等价地'],
    '9-2':['当前斜率','沿拍初切线走完一步','最后取'],
    '9-3':['在一个区间','保持一拍的指令怎样影响下一拍','零初值下'],
    '9-4':['代入欧拉','能收敛与不越过目标各要什么条件','这个界限'],
    '9-5':['横坐标','把两条曲线换到相同的尺度','若两条'],
    '9-6':['若初始值','漏算一拍会多留下多少差距','同一时刻'],
    '10-1':['先在表里','这一拍用新积分还是旧积分','若先积'],
    '10-2':['稳定无载','在平衡点反推纯比例残差','加入积分'],
    '10-3':['反馈送入','为什么闭环曲线不能平移','目标 r'],
    '10-4':['若 v≥','只拦住使饱和加剧的增量'],
    '10-5':['估计取','怎样让校正后的方差最小','每 1 ms'],
    '10-6':['验收时','回到真实状态核对超调与时限','换到百川'],
    '11-1':['将 (a sin','两个谐波为什么可以给出相同强度','固定 a²'],
    '11-2':['带内 E','分母究竟包含哪些频点','两段以外'],
    '11-3':['a ≠ b','由等距位置划出未判区','若中心重合'],
    '11-4':['转速改变','固定频带与跟踪频带如何公平比较'],
    '11-5':['为后三项','把每一种错误换算成代价','这里配对'],
    '11-6':['每窗开始','算完一窗，还能否接住下一窗','训练中心'],
    '12-1':['等间隔','一段振动记录有多旧','若使用方'],
    '12-2':['其余按','同样算年龄，两类数据起点不同','若系统允许'],
    '12-3':['收到同号','到期前收到应答还要查什么','两次相减'],
    '12-4':['每次在','缩短记录时必须保留哪几次写入','完整批次'],
    '12-5':['源槽可','空间够用，还要看复制能否完成','无论交付'],
    '12-6':['将三种','先追到第一处不一致，再判定成因']
  };
  /** 仅分段原理文字，示例和验收仍从当前课次读取，绝不预先计算独立题。 */
  function derivation(id,text){
    const [start,subtitle,last]=breaks[id]||[];
    const mid=start?text.indexOf('。'+start)+1:0;
    const tail=last?text.indexOf('。'+last,mid)+1:0;
    if(!mid)return p(text);
    const group=box('derivation');
    group.append(p(text.slice(0,mid)),el('h5','pivot',subtitle),p(text.slice(mid,tail||undefined)));
    if(tail)group.append(p(text.slice(tail)));
    return group;
  }
  function copyable(code){
    const n=box('code'),pre=el('pre','',code);
    const copy=btn('复制片段',async()=>{
      try{await navigator.clipboard.writeText(code);copy.textContent='已复制'}
      catch{getSelection()?.selectAllChildren(pre);copy.textContent='已选中，请复制'}
    });
    pre.tabIndex=0;n.append(copy,pre);return n;
  }
  function download(name,text){
    const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.download=name;link.href=url;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  // 一次仅保留一个运行中的回放。切后台、切课和滚出观察区立即暂停。
  let pause=null;
  function stop(){if(pause)pause();pause=null}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  window.addEventListener('hashchange',stop);
  reduced.addEventListener?.('change',stop);
  const defaults=m=>Object.fromEntries(m.controls.map(c=>[c.key,c.value]));
  // 有些题问的是“改动后怎样”。保留默认值作基线，单独计算提问指向的那一组输入。
  const targetCases={
    '1-2':{drop:3},'3-1':{fs:1200},'3-4':{gap:4,gate:1},
    '4-2':{taps:5,period:1},'4-3':{reset:1},'4-4':{cap:100},'7-3':{shared:1},'7-6':{bug:1},
    '9-1':{tau:20},'9-4':{period:25},'12-6':{change:1}
  };
  // 只接纳当前课程声明的输入，历史版本或手工损坏的枚举回退到原默认值。
  function params(m,state){
    const out=defaults(m);
    for(const c of m.controls){
      const x=state?.[c.key];
      if(Number.isFinite(x)&&(c.options?Number.isInteger(x)&&c.options[x]!=null:
        x>=c.min&&x<=c.max&&Math.abs((x-c.min)/c.step-Math.round((x-c.min)/c.step))<1e-6))out[c.key]=x;
    }
    return out;
  }
  const config=(m,v)=>m.controls.map(c=>c.label+' '+(c.options?c.options[v[c.key]]:v[c.key]+' '+c.unit)).join(' · ');
  const good=(id,t)=>['独立通过','换条件复验通过'].includes(A.status(id,t));
  const pad=k=>String(k).padStart(2,'0');
  function snapshot(id){return A.read().sessions?.[id]||{}}
  function restore(id,options){const cur=mounts.get(id);if(cur?.isConnected)return mount(cur,id,options)}
  // 今日任务可能在跨日、撤回或另一标签作答后变化。只在主动返回日课时重读快照。
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('#td-go,.at-review-link');
    if(!link||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const match=link.hash.match(/^#course-(\d+-\d+)$/);
    if(match)restore(match[1]);
  });
  // 不同轨道同一序号时也变更呈现顺序。去重依赖实例输入，选项位置不参与记分。
  function shuffled(values,key){
    const a=[...new Set(values)];
    let seed=42;for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    for(let i=a.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);[a[j],a[i]]=[a[i],a[j]];
    }
    return a;
  }
  function units(unit){
    const groups=[['μs','ms','s','ns'],['Hz','kHz','MHz'],['°','rad','圈'],['mm','cm','m'],['V','mV','μV'],['B','KiB','MiB'],['转/分','转/秒','°/s'],['次','帧','拍','点'],['%','倍','无量纲']];
    return groups.find(g=>g.includes(unit))||[unit,'无单位','ms'];
  }
  /** 将课程模型声明的控件顺序映射到公开实验参数。传输时不包含文本、题目、渲染结果。
   * 缺失记录沿用旧会话，已保存的每项仍要按当前模型的上下界、步长、枚举重新核对。 */
  function restoreLab(m,state,record){
    if(!record||!Array.isArray(record.params)||record.params.length!==m.controls.length)return;
    const unpack=xs=>params(m,Object.fromEntries(m.controls.map((c,i)=>[c.key,xs?.[i]])));
    state.params=unpack(record.params);
    state.baseline=unpack(record.baseline);
    state.index=record.step;
  }
  /** 挂载六步日课。id 不带 course- 前缀。options.preview 指定借看的步骤，独立于正式断点。
   * 手机仅传外壳导航与渲染回调，原模型、核对顺序、学习事实与电脑相同。
   * 返回清理函数，切走时暂停播放器并释放本课的实验监听。纯恢复不入队、不记练习日。 */
  function mount(host,id,options={}){
    const m=models?.[id];if(!m?.run||!m.variant||!A)return;
    // 六步共享一份逐课校对的固定条件。独立题只读对应变式，避免预先呈现答案。
    const brief=m.dayBrief;
    function lessonText(field,cls='text'){
      const n=p(brief[field],cls);n.dataset.dayBrief=field;return n;
    }
    stop();disposers.get(host)?.();mounts.set(id,host);
    const bridge=window.RiverResume,article='course-'+id,key='day/'+article,labKey='lab/'+article;
    const linked=sharedLab[id],mobile=!!options.mobile;
    let borrowed=Number.isInteger(options.preview)&&!!names[options.preview];
    // 临时查阅的游标、演算、草稿和笔记只保存在本机同一查阅会话。
    // 临时试题使用独立题槽，真实提交由原引擎记录成绩，不能挤掉主线的未交题。
    const temporary=!!options.temporary||borrowed,scope=temporary?'browse-day':'day';
    const session=/^[\w./:-]{1,120}$/.test(options.session||'')?options.session:'reader';
    const labOptions={temporary,session,focus:false};
    const prefix='consult-day/'+session+'/'+id+'/';
    const R=temporary&&bridge?{
      get:k=>bridge.local(prefix+k),set:(k,v)=>bridge.local(prefix+k,v),
      current:()=>null,focus:()=>{},meta:()=>null
    }:bridge;
    let release=null,flush=null,reflecting=false;
    function leaveStep(){
      flush?.();flush=null;
      release?.();release=null;
    }
    function cleanup(){
      if(disposers.get(host)!==cleanup)return;
      if(host.isConnected)stop();
      leaveStep();
      if(mounts.get(id)===host)mounts.delete(id);
      disposers.delete(host);
    }
    disposers.set(host,cleanup);
    const [week,day]=id.split('-').map(Number),weekend=day===6;
    const times=weekend?[10,15,30,20,50,25]:[5,5,10,10,10,5];
    const root=box('root'),nav=el('nav','steps'),body=box('page'),notice=p('','notice');
    root.dataset.lesson=id;nav.setAttribute('aria-label','本课教学步骤');
    body.tabIndex=-1;
    const resume=R?.get(key),attempts={};
    let state=temporary?(R?.get('session')||{}):snapshot(id);
    if(resume){
      state={...state,step:resume.step,track:resume.track||null,mode:resume.mode,short:!!resume.short};
      for(const label of labels){
        const prior=resume[label]||(resume.track===label?resume:null);
        if(Number.isInteger(prior?.n)){
          attempts[label]={n:prior.n,hint:prior.hint||0,submitted:!!prior.submitted};
        }
      }
    }
    // 打开题面只合成视图。明确取提示、切题或提交时才把远端曝光合到引擎，
    // 以免翻阅日课反复写旧档案、触发推荐更新，或将对端提交当作本地证据。
    function trialFor(label){
      const local=A.trial(id,label,undefined,scope),prior=attempts[label];
      if(!prior)return local;
      if(local.n!==prior.n)return {n:prior.n,answers:[],assisted:prior.hint>0||prior.submitted};
      return {...local,assisted:local.assisted||prior.hint>0||prior.submitted};
    }
    function prepare(label){
      const last=attempts[label];
      if(last)A.prepareQuiz?.(id,label,last.n,last,scope);
    }
    function capture(label){
      const t=A.trial(id,label,undefined,scope),saved=attempts[label],same=saved?.n===t.n;
      attempts[label]={n:t.n,hint:Math.max(same?saved.hint:0,t.answerSeen?2:t.hint?1:0),
        submitted:!!(t.submitted||same&&saved.submitted)};
    }
    restoreLab(m,state,R?.get(labKey)??bridge?.get(labKey));
    // 简图只涵盖固定工况。多参数实验允许更大的范围，超出简图适用范围时单独保留。
    // 首个新样本在第 0 行，简图拍次从 1 计。十点等扩展条件只保存在完整实验。
    const sharedPoints=[3,4,5,9];
    function sharedInput(value,force=false){
      if(!value)return;
      const cur=params(m,state.params);
      if(linked==='angle'&&(force||cur.rpm===1200&&cur.comm===120&&cur.budget===1&&cur.queue<=24)){
        state.params={...defaults(m),queue:value.queue};
      }else if(linked==='filter'&&(force||sharedPoints.includes(cur.taps)&&(state.index==null||state.index<9))){
        state.params={...defaults(m),taps:value.points??5,period:value.period,budget:value.budget??3,cost:value.cost??0,noise:value.noise??1};
        state.index=value.step-1;
      }
    }
    if(linked)sharedInput(window.RiverLabs?.state(linked,labOptions)??R?.get('lab/'+linked));
    function publishLab(cur,baseline,index,fromCompact=false){
      if(!R)return;
      const values=o=>m.controls.map(c=>o[c.key]);
      const serial={params:values(cur),baseline:values(baseline),step:index};
      if(JSON.stringify(R.get(labKey))!==JSON.stringify(serial))R.set(labKey,serial);
      if(!fromCompact&&linked){
        let value;
        if(linked==='angle'&&cur.rpm===1200&&cur.comm===120&&cur.budget===1&&cur.queue<=24)value={queue:cur.queue};
        if(linked==='filter'&&sharedPoints.includes(cur.taps)&&index<9){
          value={version:1,points:cur.taps,period:cur.period,step:index+1,paused:true};
          for(const k of ['budget','noise','cost'])if(cur[k]!==defaults(m)[k])value[k]=cur[k];
        }
        const related='lab/'+linked;
        const prior=linked==='filter'?window.RiverLabs?.filterState(labOptions):window.RiverLabs?.state(linked,labOptions)??R.get(related);
        if(value&&JSON.stringify(value)!==JSON.stringify(prior)){
          reflecting=true;
          try{
            if(linked==='filter')window.RiverLabs?.setFilter(value,labOptions);
            else if(linked==='angle'&&window.RiverLabs?.setAngle)window.RiverLabs.setAngle(value,labOptions);
            else R.set(related,value);
          }finally{reflecting=false}
        }
      }
      if(borrowed){if(!fromCompact&&R.current()?.key!==labKey)R.focus(labKey)}
      else remember();
    }
    let step=Number.isInteger(state.step)&&names[state.step]?state.step:0;
    let track=labels.includes(state.track)?state.track:null;
    if(borrowed){step=options.preview;track=null}
    // 只有教学位置与公开题号可进入基础同步。答案另用逐题草稿键，避免旧题覆盖新题。
    function remember(){
      if(!R)return;
      const cursor={step,...attempts};
      if(state.short)cursor.short=true;
      if(track){
        if(!attempts[track])capture(track);
        Object.assign(cursor,{track,mode:state.mode||'challenge',...attempts[track]});
      }
      if(JSON.stringify(cursor)!==JSON.stringify(R.get(key)))R.set(key,cursor);
      if(R.current()?.key!==key)R.focus(key);
    }
    const save=(patch,preview=false)=>{
      state={...state,...patch};
      if(temporary)R?.set('session',state);
      else (preview?A.preview:A.save)(id,patch);
      notice.hidden=!A.memory();
    };
    // 主动选择继续时只接续公开的当前位置与实验条件。查阅中的私有文本留在原会话。
    function adopt(){
      if(!temporary||!bridge)return;
      stop();flush?.();remember();
      const cursor=R.get(key),lab=R.get(labKey);
      if(lab)bridge.set(labKey,lab);
      if(linked)window.RiverLabs?.adopt(linked,labOptions);
      if(cursor)bridge.set(key,{...cursor});
      bridge.focus(key);
      if(mobile)window.RiverMobile.day(article,null,{temporary:false});
      else{
        window.history.replaceState({...window.history.state,rdBorrowed:null},'',location.href);
        mount(host,id);
      }
    }
    function jump(target,text){
      const button=btn(text,null);
      if(mobile)button.onclick=()=>{
        const [route,name]=target.split('/');
        options[route]?.(name);
      };
      else if(temporary)button.onclick=()=>window.RiverDesktop?.open(target,labOptions);
      else button.dataset.rdOpen=target;
      return button;
    }
    // 两处笔记与文章正文、答题草稿分别保存。只在输入或用户明确清空时修改单条笔记。
    function notebook(slot,label,placeholder){
      if(!R)return;
      const noteKey='note/'+article+'/'+slot,area=el('textarea','journal');
      const frame=el('label','journal-label',label);
      area.value=R.get(noteKey)?.text||'';area.rows=slot==='recall'?3:4;
      area.placeholder=placeholder;area.autocomplete='off';area.maxLength=1800;
      area.oninput=()=>{R.set(noteKey,area.value?{text:area.value}:null);remember()};
      frame.append(area);body.append(frame);
    }
    const suggested=A.recommend();
    const proposed=A.suggest(id);
    if(!state.depth)state.depth=proposed?.depth||'normal';
    const recommended=suggested?.lessonId===id;
    const review=suggested.action==='review'?suggested:suggested.review;
    let due=review?.lessonId===id;
    if(due&&(temporary||(track?!attempts[track]?.submitted&&!trialFor(track).submitted:resume&&step!==0)))due=false;
    if(due){step=0;track=null}
    const passed=t=>good(id,t);
    const gap=()=>labels.find(t=>!passed(t));
    const label=t=>tracks[t]+' · '+A.status(id,t);
    const see=(at,patch={},justViewing=false)=>{
      stop();leaveStep();due=false;
      // 六步栏是目录。单纯浏览不算新增练习日，实验室的借看也不改动原日课位置。
      if(borrowed&&justViewing){step=at;track=null;render(true);return}
      borrowed=false;
      if(at>=2&&at<=4&&!state.prediction&&!patch.prediction){
        patch.prediction='先看示范';
      }
      step=at;track=patch.track||null;
      save({...patch,step,track},justViewing);
      remember();
      render(true);
    };
    function test(t,mode='challenge',fresh=false){
      due=false;
      // 这组参数和 9-2 的第一道手算题完全相同。若已在演示中算过，直接换未见条件。
      if(id==='9-2'&&state.exposedEuler&&t==='theory'&&trialFor(t).n===0)fresh=true;
      if(fresh){prepare(t);A.fresh(id,t,scope);capture(t)}
      else if(!attempts[t])capture(t);
      see(mode==='diagnose'?0:5,{track:t,mode});
    }
    const goTest=()=>test(proposed?.action==='repair'?proposed.track:gap()||'practice','challenge',!gap());
    const seen=()=>see(2,{prediction:state.prediction||'先看示范'});
    const mini=()=>{save({short:!state.short},true);remember();render(false)};
    /** 导读只读取文章标题和时长。沿用原课程锚点往返，不读取独立题，
     * 不替读者记录预测，也不把打开讲解当成任何能力证据。 */
    function readingLink(){
      const link=el('a','reading'),key='course-'+id;
      link.href='#read-'+key;
      if(window.RiverDesktop)link.dataset.rdOpen='read/'+key;
      const caption=el('span','reading-caption','看图解与推导');
      const duration=el('span','reading-duration');
      const arrow=el('span','reading-arrow','→');
      arrow.setAttribute('aria-hidden','true');
      link.append(caption,duration,arrow);
      // 直接输入日课网址时，课表有可能比文章索引先挂载。
      function fill(){
        const entry=window.RiverLessonReading?.get(key);
        if(!entry){link.hidden=true;return}
        duration.textContent='约 '+entry.mins+' 分钟';
        link.title=entry.title;
        link.setAttribute('aria-label',caption.textContent+'，'+entry.title+'，'+duration.textContent);
      }
      if(window.RiverLessonReading||document.readyState==='complete')fill();
      else document.addEventListener('DOMContentLoaded',fill,{once:true});
      return link;
    }
    function intro(opening=false){
      const lead=box('intro'),sketch=box('scene');
      const text=box('setup');
      if(opening)text.append(el('span','scene-label','实验条件 · 合成数据'));
      text.append(lessonText('scene','scenario'),lessonText('expected','goal'));
      if(!opening)text.append(fold('展开预测的完整条件',p(m.scene),p(m.goal,'goal')));
      if(!mobile)text.append(readingLink());
      if(mobile){body.append(text);return}
      lead.append(text,sketch);
      // 首次打开先看场景，再选择练习。独立题一律不复用此前的示意图。
      if(opening)root.insertBefore(lead,nav);else body.append(lead);
      window.RiverSketch?.mount(sketch,id);
    }
    function predictOptions(){
      const form=box('predict');form.setAttribute('role','group');form.setAttribute('aria-label',m.prediction);
      form.append(heading(m.prediction));
      const choices=box(id==='4-2'?'axis':'choices');
      const predict=(s)=>{
        see(2,{prediction:s,params:params(m,state.params),baseline:state.baseline||null,index:state.index??null,faulted:false});
        // 预测只保存继续观察的断点，不把猜测、点击示范或任何原文当成判题证据。
        if(!temporary&&!A.memory()&&s!=='暂时不会')window.RiverFacts?.cursor(id,'resume');
      };
      if(m.sketch){
        const area=box('sketch');form.append(area);
        m.sketch(area,state.sketch,value=>save({sketch:value}));
      }
      for(const value of m.options){
        const b=btn(id==='4-2'?value.split(' ')[0]:value,()=>predict(value),'choice');
        b.setAttribute('aria-label',value);
        b.setAttribute('aria-pressed',String(state.prediction===value));choices.append(b);
      }
      if(id==='4-2')form.append(p('在时间轴上选一点，单位 ms。首个新样本在 0。','tip'));
      if(id==='1-6'){
        const picked={},items=box('frames');
        for(const frame of [100,99,101,102,103]){
          const label=el('label','frame','第 '+frame+' 帧'),sel=el('select','frame-select');
          for(const v of ['待判断','接收','拒绝 · 乱序','拒绝 · 校验失败','拒绝 · 超时'])sel.add(new Option(v,v));
          sel.value=state.frames?.[frame]||'待判断';picked[frame]=sel.value;
          sel.onchange=()=>{picked[frame]=sel.value;save({frames:{...picked}})};
          label.append(sel);items.append(label);
        }
        form.append(items,btn('提交逐帧预判',()=>predict('已记录五帧预判'),'primary'));
      }
      form.append(choices,btn('暂时不会，先看演示 →',()=>predict('暂时不会')));
      body.append(form);
    }
    function start(){
      intro(true);
      if(state.short){
        body.append(p('15 分钟 · 先做一个小验证。'+m.practice,'callout'));
      }
      if(due){
        body.append(p(m.goal,'goal'),p(review.reason,'callout'),row(btn('换条件复验 · '+tracks[review.track],()=>test(review.track,'review',true),'primary')));
        return;
      }
      body.append(p(m.recall,'recall'));
      notebook('recall','我的初步判断','写下直觉，或直接进入预测');
      body.append(fold('核对回忆题的答案',lessonText('answer')));
      if(mobile)body.append(p(m.goal,'goal'));
      const next=btn('先做判断 →',()=>see(1),'primary');
      const diag=btn('我会了，做短测',()=>test(gap()||'theory','diagnose',!gap()),'secondary');
      const rec=proposed;
      const actions=row();
      if(rec?.action==='repair'||(recommended&&suggested.action==='repair')){
        const focus=rec?.track||suggested.track||gap()||'practice';
        actions.append(btn('只补'+tracks[focus],()=>test(focus),'primary'),next);
      }else if(passed('theory')||passed('practice')){
        actions.append(btn(gap()?'只测'+tracks[gap()]:'换条件挑战 →',goTest,'primary'),btn('从头讲',()=>see(1)));
      }else actions.append(next,diag);
      actions.append(btn('先看示范',seen));
      body.append(actions);
      // 具体目标与计分规则原地展开。推荐依据已有独立入口，避免重复展示同一段话。
      body.append(fold('练习目标、短测规则与独立挑战',p(m.goal,'goal'),p('短测约 3 分钟。原理、工程判断各一题，分开记录。用过提示可以换题再测，通过后仍需自己勾选完成。'),p(label('theory')+'　'+label('practice')),btn('直接挑战',goTest)));
    }
    function history(){
      const next=A.recommend(),block=box('recap');
      block.append(heading('本次验证'),p(label('theory')+'　'+label('practice')),p(m.next));
      if(next?.reason)block.append(p(next.reason,'tip'));
      if(!temporary&&next?.lessonId!==id&&models[next?.lessonId])block.append(a('接下来 · '+models[next.lessonId].name+' →','#course-'+next.lessonId));
      if(!temporary&&labels.every(passed)){
        const skip=!!A.read().skips?.[id];
        block.append(row(btn(skip?'撤销本课快进':'跳过已会部分',()=>{(skip?A.unskip:A.skip)(id);render(false)},'secondary'),a('查看学习规划','#today')));
      }
      body.append(block);
    }
    function render(scroll){
      stop();leaveStep();root.querySelector(':scope > .at-intro')?.remove();body.replaceChildren();root.dataset.step=step;
      Array.from(nav.children).forEach((b,k)=>{if(k===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
      const topline=box('meta');
      topline.append(el('span','',track?(state.mode==='diagnose'?'入口短测 · 约 3 分钟':tracks[track]):names[step]+' · '+(state.short?'15 分钟小练习':times[step]+' 分钟')),
        !track&&step===0&&!due?btn(state.short?'恢复完整课':'今天只有 15 分钟',mini):el('span','',track?'独立题 '+id+' · '+(track==='theory'?'A':'B'):'合成演示 '+id));
      body.append(topline);
      if(!temporary&&suggested.review&&recommended&&!track){
        const link=a('今日可复验 · '+models[review.lessonId].name,'#course-'+review.lessonId);
        link.classList.add('at-review-link');body.append(link);
      }
      if(track)challenge();
      else if(step===0)start();
      else if(step===1){intro();predictOptions()}
      else if(step===2||step===4)experiment(step===4);
      else if(step===3)understand();
      else {
        body.append(heading('换一组条件，独立判断'),lessonText('expected'),p(m.goal));
        for(const t of labels){
          const entry=btn(label(t)+' →',()=>test(t),'secondary');
          entry.dataset.track=t;body.append(row(entry));
        }
        const plan=window.RiverCourse?.[week-1];
        if(plan){
          body.append(p(m.practice),p(plan.transfer,'callout'),heading('周末交付'),p(plan.output));
          notebook('recap','验收记录','记录边界、反例或复跑结论');
          body.append(fold('选做 · 再花 15 分钟',p(plan.optional)));
        }
        if(id==='1-1')body.append(jump('lab/travel',labNames.travel+' →'));
        if(id==='8-2'||weekend)body.append(jump('lab/perf',labNames.perf+' →'));
        history();
      }
      if(!mobile&&R&&!track)body.append(row(jump('read/'+article,'回看短读'),jump('quiz/'+article,'随堂短测')));
      if(!borrowed&&!track&&step!==5){
        const pending=labels.filter(t=>attempts[t]&&!attempts[t].submitted);
        if(pending.length)body.append(row(...pending.map(t=>btn('继续未交的'+tracks[t]+'题',()=>test(t),'secondary'))));
      }
      if(options.render){
        options.render({root,body,step,track,week,day,weekend,due,borrowed,minutes:times[step],
          model:m,scroll,see,goTest,remember,seen,test,temporary,adopt});
        return;
      }
      if(scroll){
        body.focus({preventScroll:true});
        const rect=root.getBoundingClientRect(),top=host.closest('.rc-panel')?.querySelector('.w1-guide')?.getBoundingClientRect().height||0;
        if(rect.top<top||rect.top>innerHeight*.38)window.scrollBy({top:rect.top-Math.min(top,innerHeight*.3)-14,behavior:'instant'});
        if(!reduced.matches)body.animate([{opacity:.48,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:235,easing:'cubic-bezier(.2,.72,.22,1)'});
      }
    }
    function understand(){
      const current=params(m,state.params),out=m.run(current);
      if(id==='4-2')body.append(filterExample(),heading('固定练习 · 沿用五点平均，每 1 ms 采一次'));
      else body.append(heading(m.name));
      body.append(lessonText('scene'),lessonText('expected'),lessonText('reason','callout'));
      if(id==='1-1')body.append(lessonText('verify'));
      const terms=box('terms');
      for(const [term,plain,ex,trap] of m.terms){
        const def=fold(term,p(plain),p(ex),p(trap,'warning'));def.open=state.depth==='slow';terms.append(def);
      }
      body.append(terms,derivation(id,m.principle),el('h5','pivot','代入当前参数'),p(config(m,current),'tip'));
      if(id==='4-2')body.append(filterSummary(current,state.index??0));
      body.append(p(out.explain,'callout'),copyable(m.code),p(m.trap,'warning'));
      body.append(row(btn('做反例 →',()=>see(4),'primary'),btn(state.depth==='slow'?'收起术语':'讲慢一点',()=>{
        save({depth:state.depth==='slow'?'normal':'slow'},true);render(false);
      }),btn('直接挑战',goTest)));
      if(labels.includes(state.returnTrack))body.append(btn('返回刚才的题目',()=>test(state.returnTrack),'secondary'));
    }

    /** 合成输入一经改变，图、逐行读数、解释和导出共用同一份输出。
     * 拖动即时预览，松开后保存；回放只推进观察指针，不修改输入或能力证据。 */
    function experiment(failure){
      let current=params(m,state.params), baseline=params(m,state.baseline||defaults(m));
      let result=m.run(current),locked=m.run(baseline),last=result.rows.length-1;
      let index=Number.isInteger(state.index)?Math.min(last,Math.max(0,state.index)):last;
      const challenge=box('pair'),guess=box('guess'),answer=box('actual');
      guess.append(el('b','','原预测'),p(state.prediction||'先看示范'));
      if(id==='9-1'&&Number.isFinite(state.sketch?.[1]))guess.append(p('你画的 10 ms 读数为 '+state.sketch[1]+'%'));
      challenge.append(guess,answer);
      const panel=box('lab'),controls=box('controls'),stage=box('graph'),monitor=box('monitor');
      const context=box('tools'),player=box('player'),formula=box('explain');
      const time=el('input','scrub'),readout=el('output','position');
      const note=el('span','note','');note.setAttribute('role','status');
      const stored=(preview=false,fromCompact=false)=>{
        save({params:{...current},baseline:{...baseline},index,
          exposedEuler:state.exposedEuler||(id==='9-2'&&current.period===2&&current.tau===10&&current.time>=4)},preview);
        publishLab(current,baseline,index,fromCompact);
      };
      if(!failure&&linked&&R&&window.RiverLabs){
        const lesson=box('inline-lab');
        const area=box('live');
        if(id==='4-2')lesson.append(p('下图可自行改动采样周期和点数。核对预测题时，请选 1 ms 和五点。','tip'));
        lesson.append(heading(labNames[linked]),area,jump('lab/'+linked,'打开实验室 →'));
        body.append(lesson);
        const mirror=value=>{
          if(reflecting||linked==='diff')return;
          sharedInput(value,true);current=params(m,state.params);
          result=m.run(current);last=result.rows.length-1;
          index=linked==='filter'?state.index:2;draw();
        };
        release=window.RiverLabs.mount(area,linked,{
          ...labOptions,compact:linked!=='filter',open:options.lab,
          change(value){
            if(linked==='diff'){remember();return}
            stop();mirror(value);stored(true,true);
          },
          preview:mirror,refresh:mirror
        });
      }
      const introText=failure?m.practice:(state.short?'先完成这一小步，余下部分保留在这里。'+m.practice:m.prediction);
      body.append(heading(introText));
      if(failure)body.append(lessonText('verify','callout'));
      else body.append(lessonText('scene'),lessonText('expected'));
      if(failure){
        const dayTask=window.RiverCourse?.[week-1]?.days?.[day-1];
        if(dayTask){
          const link=a('打开原课实验 ↗',(mobile&&dayTask.href.startsWith('#')?'./index.html?full=1':'')+dayTask.href);
          body.append(p(dayTask.do),copyable(m.code),fold('对照验收条件',p(dayTask.check),link));
        }
      }
      const stageName=el('span','',failure?'故障复跑':'参数对照');
      stageName.id='at-controls-'+id;controls.setAttribute('aria-labelledby',stageName.id);
      const syncs=[];
      const go=(value,write=true)=>{
        index=Math.min(last,Math.max(0,value));draw();if(write)stored();
      };
      const reset=btn('重置',()=>{baseline=defaults(m);locked=m.run(baseline);update(defaults(m),true);note.textContent='已恢复初始条件'});
      const lock=btn('锁定基线',()=>{baseline={...current};locked=m.run(baseline);draw();stored();note.textContent='当前输入已锁定，改一项看差异。'});
      const fault=btn('注入反例',()=>{
        baseline=defaults(m);locked=m.run(baseline);
        update({...baseline,...m.fault},true);save({faulted:true});
        note.textContent='与原始输入对照。'+Object.keys(m.fault).map(k=>m.controls.find(x=>x.key===k)?.label).join('、')+'已改变。';
      },'fault');
      context.append(stageName,lock,reset,fault);
      const target=targetCases[id];
      if(target){
        const predicted={...defaults(m),...target};
        guess.append(btn('还原预测条件',()=>{baseline=defaults(m);locked=m.run(baseline);update(predicted,true)}));
        guess.append(p(m.run(predicted).verdict,'tip'));
      }
      if(id==='12-4'){
        guess.append(p([0,1,2].map(mode=>m.controls[0].options[mode]+' · '+m.run({...defaults(m),mode}).verdict.split('。')[1]).join('。'),'tip'));
      }
      const details=fold('查看当前输入和基线');
      const description=box('param-info');details.append(description);
      for(const c of m.controls){
        const band=box('knob'),name=el('label','',c.label);
        const aid='at-'+id+'-'+c.key;band.dataset.param=c.key;
        if(c.options){
          const group=box('modes');
          group.setAttribute('role','group');group.setAttribute('aria-label',c.label);
          const buttons=c.options.map((v,i)=>{
            const b=btn(v,()=>update({...current,[c.key]:i},true),'mode');
            group.append(b);return b;
          });
          band.append(name,group);
          syncs.push(()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(current[c.key]===i))));
        }else{
          const slider=el('input','range'),number=el('input','number'),unit=el('span','unit',c.unit);
          name.htmlFor=aid;number.id=aid;
          number.type='number';slider.type='range';
          number.inputMode=c.min<0?'text':'decimal';
          const limit=c.min+'–'+c.max+' '+c.unit+'，初始 '+c.value;
          for(const control of [slider,number]){
            control.min=c.min;control.max=c.max;control.step=c.step;control.title=limit;
            control.setAttribute('aria-label',c.label+'（'+c.unit+'）'+(control===number?'精确输入':'滑杆'));
          }
          const commit=()=>{
            if(!number.value||!number.validity.valid||!Number.isFinite(number.valueAsNumber)){
              note.textContent=c.label+'需在 '+limit+'，步长 '+c.step+'。';number.value=current[c.key];return;
            }
            update({...current,[c.key]:number.valueAsNumber},true);
          };
          number.onchange=commit;
          number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit()}};
          slider.oninput=()=>update({...current,[c.key]:slider.valueAsNumber},false);
          slider.onchange=()=>stored();
          band.append(name,number,unit,slider);
          syncs.push(()=>{
            slider.value=number.value=current[c.key];
            slider.style.setProperty('--fill',100*(current[c.key]-c.min)/(c.max-c.min||1)+'%');
          });
        }
        controls.append(band);
      }
      function update(value,write){
        stop();note.textContent='';current=params(m,value);
        result=m.run(current);last=result.rows.length-1;
        index=id==='4-2'?Math.min(index,last):last;
        draw();if(write)stored();
      }
      let timer=null,watch=null;
      const play=btn('重放',()=>{
        if(timer){stop();return}
        stop();
        if(index>=last)go(0,false);
        play.textContent='暂停';play.setAttribute('aria-pressed','true');
        pause=()=>{
          clearInterval(timer);timer=null;watch?.disconnect();
          play.textContent=index===last?'重放':'继续';play.setAttribute('aria-pressed','false');
          if(root.isConnected)stored(true);
        };
        if(window.IntersectionObserver){
          watch=new IntersectionObserver(entries=>{
            if(!entries[0].isIntersecting&&timer)stop();
          });watch.observe(monitor);
        }
        timer=setInterval(()=>{
          if(!stage.isConnected||!stage.getClientRects().length||document.hidden)return stop();
          go(index+1,false);if(index===last)stop();
        },Math.max(130,Math.min(850,6500/(last||1))));
      },'play');
      time.type='range';time.min=0;time.step=1;time.setAttribute('aria-label','查看第几条记录');
      time.oninput=()=>{stop();go(time.valueAsNumber,false)};time.onchange=()=>stored();
      const next=btn('走一步',()=>{stop();go(index===last?0:index+1)},'walk');
      const prev=btn('退一步',()=>{stop();go(Math.max(0,index-1))},'walk-back');
      player.append(play,prev,next,time,readout);
      const speed=el('small','speed');player.append(speed);
      monitor.append(player,stage);
      panel.append(context,controls,note,monitor);
      const report=box('report');
      const summary=box('window-current');
      if(id==='4-2')monitor.append(summary);
      function draw(){
        for(const sync of syncs)sync();
        time.max=last;time.value=index;time.style.setProperty('--fill',100*index/(last||1)+'%');
        readout.textContent=(index+1)+' / '+(last+1);
        prev.disabled=index===0;
        speed.textContent='逐行慢放 · 每行 '+Math.round(Math.max(130,Math.min(850,6500/(last||1))))+' 毫秒';
        time.setAttribute('aria-valuetext',readout.textContent);
        if(!timer)play.textContent=index===last?'重放':'播放';
        const same=m.controls.every(c=>current[c.key]===baseline[c.key]);
        window.RiverPlot.draw(stage,{id,p:current,result,baseline:same?null:locked,index});
        if(id==='4-2')summary.replaceChildren(filterSummary(current,index));
        answer.replaceChildren(el('b','','本次演算'),p(result.verdict));
        formula.replaceChildren(p(result.explain));
        description.replaceChildren(p('当前　'+config(m,current)),p('基线　'+config(m,baseline)));
        for(const c of m.controls)description.append(p(c.label+'　'+(c.options?'初始为'+c.options[c.value]:c.min+' ~ '+c.max+' '+c.unit+'，步长 '+c.step+'，初始 '+c.value),'tip'));
        if(state.frames&&id==='1-6'){
          for(const r of result.rows)formula.append(p('第 '+r[1]+' 帧 · 预判 '+(state.frames[r[1]]||'待判断')+'，演算 '+r[4],'tip'));
        }
        if(result.command)formula.append(copyable(result.command));
        report.replaceChildren(p('重点核对　'+(result.mark<0?'本组未标出异常行':'第 '+(result.mark+1)+' 行 · '+result.rows[result.mark]?.join(' / '))));
      }
      function exportRun(){
        const sample=m.run({...defaults(m),...m.fault});
        const text=['江河奔涌 · 合成教学记录 '+id+' · 版本 '+A.version,m.question,m.scene,
          '判据　'+m.goal,'本次输入　'+config(m,current),'锁定基线　'+config(m,baseline),
          result.verdict,result.explain,report.innerText,result.columns.join('\t'),...result.rows.map(r=>r.join('\t')),
          ...(result.aux?.rows?[result.aux.columns.join('\t'),...result.aux.rows.map(r=>r.join('\t'))]:[]),
          '锁定基线的结论　'+locked.verdict,'反例复跑　'+config(m,{...defaults(m),...m.fault}),sample.verdict,
          '适用条件　'+m.principle,'复跑　重新打开 #course-'+id+'，输入上面的参数。合成模拟，不作实机结论。'];
        download('RIVER-'+id+'-记录.txt',text.join('\r\n'));
      }
      const calc=fold('这组参数怎么算？',formula);
      calc.open=state.depth==='slow';
      body.append(panel,challenge,calc,details,report);
      body.append(fold('核对固定练习的条件与结果',lessonText('scene'),lessonText('reason')));
      if(window.RiverAsk)body.append(btn('带着当前实验问 GPT ↗',()=>{
        stop();
        // 冻结播放器后记录所在行。整段演算的最终判据与当前这一拍分开，避免把终值当成当前值。
        const sample='第 '+(index+1)+' 行　'+result.columns.map((label,i)=>label+' = '+result.rows[index][i]).join('，');
        const [name,definition,example,caution]=m.terms[0];
        const same=m.controls.every(c=>current[c.key]===baseline[c.key]);
        const comparison=same?'当前输入和基线相同。'+m.practice:
          '基线输入为 '+config(m,baseline)+'。'+locked.verdict+'\n本次输入为 '+config(m,current)+'。'+result.verdict;
        window.RiverAsk.open({title:m.question,section:'第 '+week+' 周 · 第 '+day+' 课',
          context:['合成条件　'+config(m,current),sample,'整组结果　'+result.verdict,'验收目标　'+m.goal,result.explain].join('\n'),
          hints:[
            {question:name+'是什么意思？',answer:[definition,example,caution].filter(Boolean).join('\n')},
            {question:'第 '+(index+1)+' 行和整组结果怎么看？',answer:[sample,result.verdict,result.explain].join('\n')},
            {question:same?'换什么条件检验结论？':'和锁定的基线相比呢？',answer:comparison+'\n'+m.trap}
          ]});
      }));
      if(id==='1-6')body.append(a('下载回放脚本','feedback_lab.py'));
      if(failure){
        body.append(p(m.trap,'warning'));
        if(weekend){
          const kits=box('kit');body.append(kits);window.RiverDelivery?.mount(kits,week,()=>current);
        }
        if(!mobile&&(id==='12-4'||id==='12-6')){
          const bridge=box('kit');body.append(bridge);window.RiverDelivery?.bridge(bridge,id,()=>current);
        }
      }
      const finish=btn(failure?'换条件验收 →':'看懂原理 →',()=>see(failure?5:3,{short:false}),'primary');
      const small=btn('保存，今天到这里',()=>{
        stop();stored();save({short:false});remember();
        window.RiverReading?.close?.(article);
        if(!A.memory())window.RiverFacts?.cursor(id,'pause');
        location.hash='#today';
      },'secondary');
      body.append(row(finish,!temporary&&(state.short||weekend)?small:null,btn('下载本次记录',exportRun),failure?null:btn('直接挑战',goTest)));
      if(!weekend)body.append(fold('选做 · 15 分钟拓展建议',p(m.next),p('固定基线，另改一个输入。导出两组数据并记录第一个分歧，给出原结论仍能成立的范围。')));
      draw();
    }

    // 每道题的答案仅在主动求助或提交之后构造为可见节点。草稿和提示均绑定轨道、版本、题号。
    function challenge(){
      const t=trialFor(track),q=m.variant(track,t.n),instance=track+'-'+A.version+'-'+t.n;
      const draftKey=['draft',article,track,A.version,t.n].join('/');
      const remote=R?.meta(key)?.remote,privateDraft=R?.get(draftKey);
      const readDraft=raw=>{
        try{
          const data=JSON.parse(raw?.text||'null');
          if(Array.isArray(data)&&data.length===q.fields.length)return data;
        }catch{/* 损坏的草稿不影响同一题的核验与其他课程。 */}
      };
      const draftData=readDraft(privateDraft)||(R?.meta(draftKey)?.at?[]:state.draftKey===instance?state.draft:t.answers);
      const answers=q.fields.map((f,i)=>{
        const saved=draftData?.[i];
        return {value:typeof saved?.value==='string'?saved.value:'',unit:typeof saved?.unit==='string'?saved.unit:''};
      });
      let timer=0;
      // 普通输入短暂合并。失焦、切题、切页、后台和正式提交都先落盘。
      // 不把未授权设备中的其他字段、旧答案、题干或反馈拼进待发记录。
      const persist=()=>{
        if(!timer)return;
        clearTimeout(timer);timer=0;
        save({draftKey:instance,draft:answers},true);
        R?.set(draftKey,answers.some(x=>x.value||x.unit)?{text:JSON.stringify(answers)}:null);
      };
      flush=persist;
      const hide=()=>{if(document.hidden)persist()};
      document.addEventListener('visibilitychange',hide);
      document.addEventListener('river-native-pause',persist);
      window.addEventListener('pagehide',persist);
      release=()=>{
        document.removeEventListener('visibilitychange',hide);
        document.removeEventListener('river-native-pause',persist);
        window.removeEventListener('pagehide',persist);
      };
      const draft=()=>{
        out.replaceChildren();
        lines.querySelectorAll('.at-miss').forEach(n=>n.classList.remove('at-miss'));
        lines.querySelector('.at-error')?.remove();
        if(R&&!borrowed&&R.current()?.key!==key)R.focus(key);
        clearTimeout(timer);timer=setTimeout(persist,230);
      };
      const title=el('div','challenge-title');
      title.append(heading(m.name),el('span','serial',(t.assisted?'原题回顾 · ':'')+'变式 '+pad(t.n+1)));
      const lines=box('fields'),help=box('help'),out=box('result'),actions=box('actions');
      lines.onfocusout=persist;
      out.setAttribute('role','status');
      const hint=btn('给一点提示',()=>hintAt(1)),full=btn('看完整演算',()=>hintAt(2));
      const fresh=btn('换一题',()=>test(track,state.mode,true),'secondary');
      function syncTrial(){
        const updated=R?.get(key);
        const latest=updated?.[track]||(updated?.track===track?updated:null);
        if(latest&&latest.n!==t.n||!latest&&A.trial(id,track,undefined,scope).n!==t.n){
          help.replaceChildren(p('另一端已换题，当前草稿已保留。重新打开本课可核对题号。','warning'));return false;
        }
        if(latest){
          attempts[track]={n:t.n,hint:Math.max(latest.hint||0,attempts[track]?.hint||0),
            submitted:!!(latest.submitted||attempts[track]?.submitted)};
        }
        prepare(track);
        return true;
      }
      function hintAt(level){
        persist();if(!syncTrial())return;
        A.assist(id,track,level,scope);capture(track);remember();showHelp(level);
      }
      function showHelp(level){
        help.replaceChildren();
        if(!level)return;
        help.append(p('本题已转为练习。换一题仍可独立验证。','tip'));
        if(level===1)help.append(p(q.hint,'callout'));
        else help.append(solution());
      }
      function solution(){
        const block=box('solution');
        const table=el('ol','deduction');
        for(const s of q.steps)table.append(el('li','',s));
        block.append(table);
        for(const f of q.fields)block.append(p(f.label+'　'+f.answer+(f.unit?' '+f.unit:''),'answer'));
        return block;
      }
      function feedback(r){
        out.replaceChildren();out.tabIndex=-1;
        out.dataset.pass=String(r.passed);
        lines.querySelector('.at-error')?.remove();
        for(const [k,field] of Array.from(lines.children).entries()){
          field.classList.toggle('at-miss',r.wrong===k&&!r.passed);
          if(r.wrong===k&&!r.passed&&!r.stale){
            const error=p(r.message,'error');
            error.classList.add('at-response');error.setAttribute('role','status');
            field.append(error);
          }
        }
        if(r.passed||r.stale)out.append(p(r.message,'response'));
        if(r.stale)return;
        if(r.passed){
          out.append(fold('对照解题步骤',solution()));
          const another=gap();
          if(another)out.append(row(btn(another===track?'换题独立验证':'接着测'+tracks[another]+' →',()=>test(another,state.mode,another===track),'primary')));
          else out.append(row(btn('再换一组输入',()=>test(track,'challenge',true),'secondary')));
        }else{
          if(r.failures===1)out.append(p(q.hint));
          if(r.failures>=2){
            out.append(heading('换成逐步推算'),solution());
            if(r.failures>=3)out.append(p('先拆一步　'+q.remedial,'callout'));
          }
          out.append(row(btn('换一组输入再练',()=>test(track,state.mode,true),'primary'),
            btn('回到这道题的原理',()=>see(3,{returnTrack:track}))));
        }
      }
      if(proposed?.action==='repair'&&proposed.track===track){
        body.append(p(proposed.reason,'callout'));
      }
      if(remote&&!privateDraft&&!answers.some(x=>x.value||x.unit)){
        body.append(p('已接续同一道题。未同步的草稿仍保存在原设备。','tip'));
      }
      body.append(title,p(q.prompt,'problem'),lines,actions,help,out);
      q.fields.forEach((f,i)=>{
        const field=el('fieldset','field'),a=answers[i],seed=id+instance+i;
        field.append(el('legend','',pad(i+1)+'　'+f.label));
        if(typeof f.answer==='number'){
          const input=el('input','answer-input');
          input.type='text';input.autocomplete='off';input.spellcheck=false;input.maxLength=90;
          input.setAttribute('aria-label',f.label);input.value=a.value;
          input.placeholder='填数值';
          input.oninput=()=>{a.value=input.value;draft()};
          const choices=el('select','unit-select');
          choices.setAttribute('aria-label',f.label+'的单位');
          choices.add(new Option('选单位',''));
          for(const u of shuffled(units(f.unit),seed))choices.add(new Option(u,u));
          choices.value=a.unit;choices.onchange=()=>{a.unit=choices.value;draft()};
          field.append(row(input,choices,el('small','tol',f.tol?'容差 ±'+f.tol:'精确值')));
        }else{
          const choices=box('choices');field.append(choices);
          const order=A.optionIds?.(f.options,[id,track,t.n,i,1].join('/'));
          for(const s of order?order.map(n=>f.options[n]):shuffled(f.options,seed)){
            const option=btn(s,()=>{
              a.value=s;draft();
              for(const b of choices.children)b.setAttribute('aria-pressed',String(b===option));
            },'choice');
            option.setAttribute('aria-pressed',String(s===a.value));choices.append(option);
          }
        }
        lines.append(field);
      });
      const submit=btn('核对我的判断',()=>{
        persist();
        const missing=answers.findIndex((x,i)=>!String(x.value).trim()||typeof q.fields[i].answer==='number'&&!x.unit);
        if(missing!==-1){
          const f=lines.children[missing];
          f.classList.add('at-miss');f.querySelector(!String(answers[missing].value).trim()?'input,button':'select').focus();
          out.replaceChildren(p('请先填完第 '+(missing+1)+' 项，数值请同时选单位。','tip'));return;
        }
        if(!syncTrial())return;
        const r=A.grade(id,track,answers,t.n,scope);
        if(!r.stale){capture(track);remember()}
        feedback(r);help.replaceChildren();
        body.querySelector('.at-recap')?.remove();
        if(r.passed)history();
        if(!reduced.matches)out.animate([{opacity:.6,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:280});
        out.focus({preventScroll:true});(lines.querySelector('.at-error')||out).scrollIntoView({block:'nearest'});
      },'primary');
      actions.append(submit,hint,full,fresh);
      actions.append(btn('清空本题草稿',()=>{
        clearTimeout(timer);timer=0;R?.set(draftKey,null);
        save({draftKey:instance,draft:[]},true);render(false);
      }));
      if(t.submitted){
        if(JSON.stringify(answers)===JSON.stringify(t.answers))feedback(t);
        if(t.passed)history();
      }else if(t.assisted)help.append(p(attempts[track]?.submitted?'这道题已在另一端提交。换题后可以独立验证。':'本题已看过提示或解析，继续作答计为练习。','tip'));
      body.append(row(btn('从头讲',()=>see(1)),btn('先看示范',seen),btn('返回两项验证',()=>see(5))));
    }
    // 读者允许直接预览其他课，结束后仍能找到正式主线。
    const footer=box('tail');
    const reset=btn('稍后再做',()=>{stop();A.defer(id);location.hash='#today'});
    const why=fold('为什么推荐',p(suggested?.reason||'按课程与已有记录安排。'));
    if(!recommended&&suggested?.lessonId&&models[suggested.lessonId]){
      why.append(a('返回主线 · '+models[suggested.lessonId].name,'#course-'+suggested.lessonId));
    }
    footer.append(why,reset);
    names.forEach((s,k)=>{
      const b=btn(s,()=>see(k,{},true),'stage');
      b.title=s+' · 约 '+times[k]+' 分钟';b.dataset.step=k;
      nav.append(b);
    });
    notice.textContent='本机保存不可用。可以继续练习，关闭页面后本次进度可能丢失。';
    notice.hidden=!A.memory();
    if(temporary&&!mobile){
      const bar=row(btn('返回原文',()=>window.history.back(),'secondary'),btn('从这里继续',adopt,'primary'));
      bar.classList.add('at-browse');root.append(bar);
    }
    root.append(nav,notice,body);
    if(!temporary)root.append(footer);
    host.replaceChildren(root);render(false);
    return cleanup;
  }
  window.RiverTutor={mount,stop,refresh:restore};
})();
