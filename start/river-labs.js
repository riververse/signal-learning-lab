/* 电脑和手机共享同一个实验断点。恢复只读条件，用正式模型重算。
 * 实验不触及答题、评分、已读和日课步骤，播放速度也不作为实验输入。 */
(()=>{
  'use strict';
  if(window.RiverLabs)return;
  const models=window.RiverLabModels ||= {};
  const resume=()=>window.RiverResume;
  const initial={
    // 首次进入和手动复位用第 4 周主例。已存的周期、窗口和拍次由 current 原样恢复。
    filter:{version:1,points:5,period:1,step:1,paused:true}, angle:{queue:18}, diff:{sample:0,index:0},
    travel:{period:100,decode:20,link:30,speed:10,other:0,budget:1000,loss:false,mode:'async'},
    perf:{version:0,frame:10},python:{fn:'rfft',sample:0}
  };
  const titles={
    filter:'滑动平均',angle:'轴角与排队时限',travel:'直线运动的帧龄预算',
    diff:'np.diff 相邻间隔',python:'Python 函数试算',perf:'固件性能回归'
  };
  const courses={filter:'4-2',angle:'1-1',travel:'1-1',diff:'1-2',python:'1-2',perf:'12-4'};
  const units={filter:'ms,mm',angle:'μs',travel:'μs,m/s,μm',diff:'μs',python:'example',perf:'frame'};
  const course=name=>validName(name)?'course-'+courses[name]:null;
  const validName=name=>typeof name==='string' && Object.prototype.hasOwnProperty.call(initial,name);
  const defaults=name=>validName(name)?{...initial[name]}:null;
  const valid=(name,value)=>validName(name)&&!!value&&
    (window.RiverSchema.valid('lab/'+name,value)||name==='filter'&&window.RiverSchema.valid('window/filter',value));
  const localEvent=new EventTarget();
  const tempKey=(name,options)=>'consult-lab/'+name+'/'+(/^[\w./:-]{1,120}$/.test(options.session||'')?options.session:'reader');
  const canonical=(name,v)=>name==='filter'?{...initial.filter,...v}:{...v};
  /** 查阅中的试算先读同一查阅会话。没有试算时借用主线工况，初次打开不写入。
   * 新窗口模型单独存档，旧客户端只识别五点前五拍，不用旧对象覆盖扩展条件。 */
  function current(name,options={}){
    if(!validName(name))return null;
    if(options.temporary){
      const v=resume().local?.(tempKey(name,options));
      if(valid(name,v))return canonical(name,v);
    }
    if(name==='filter'){
      const v=resume().get('window/filter');
      if(valid(name,v))return canonical(name,v);
    }
    const value=resume().get('lab/'+name);
    return valid(name,value)?canonical(name,value):defaults(name);
  }
  function legacyWindow(s){
    if(s.points!==5||s.step>5)return null;
    const {version,points,paused,...rest}=s;
    return rest;
  }
  /** 只有用户主动操作时提交。先保存无歧义的新版整组条件，再按可表达范围兼容旧客户端。
   * 试读在同一个页面的图之间传值，绝不占用主线的断点、焦点或待发队列。 */
  function storeValue(name,raw,options={},sender){
    if(!valid(name,raw))throw new RangeError('实验条件不在允许范围内');
    const value=canonical(name,raw);
    if(options.temporary){
      const temp=tempKey(name,options);
      resume().local(temp,value);
      localEvent.dispatchEvent(new CustomEvent('change',{detail:{temp,sender}}));
    }else{
      const key='lab/'+name;
      if(name==='filter'){
        resume().set('window/filter',value);
        const legacy=legacyWindow(value);
        if(legacy)resume().set(key,legacy);
      }else resume().set(key,value);
      if(options.focus!==false)resume().focus(key);
    }
    return value;
  }
  function adopt(name,options={}){
    const key=tempKey(name,options),value=resume().local?.(key);
    if(!valid(name,value))return false;
    storeValue(name,value,{focus:options.focus});
    resume().local(key,null);
    return true;
  }
  // 精确结果来自第 4 周模型，独立加载的调用方先 await RiverLabs.ready('filter')。
  const windowResult=s=>window.RiverFilterWindow(s);
  function summary(name,data=current(name)){
    if(!validName(name))return '';
    if(name==='filter'&&!data?.points)data=current(name);
    if(models[name]?.summary)return models[name].summary(data);
    switch(name){
      case 'angle':return '排队 '+data.queue+' μs · '+((120+data.queue)*.0072).toFixed(4)+'°';
      case 'travel':return (data.mode==='direct'?'收到就用':'异步读取最新帧')+' · 周期 '+data.period+' μs';
      case 'perf':return '方案 '+(data.version+1)+' · 第 '+data.frame+' 帧';
      case 'diff':return 'np.diff · '+['正常采样','晚 50 μs','缺一条','重复值'][data.sample]+' · 第 '+(data.index+1)+' 段';
      case 'python':return data.fn+' · 示例 '+(data.sample+1);
    }
  }
  const jobs=new Map(),mounted=new WeakMap(),activeViews=new WeakMap();
  const origin=new URL('.',document.currentScript?.src||document.baseURI);
  // 独立桌面页可以直接引用脚本，手机复用壳内加载器和已加载的周模型。
  function loadFile(file){
    if(!jobs.has(file)){
      const load=new Promise((ok,fail)=>{
        const css=file.endsWith('.css'),el=document.createElement(css?'link':'script');
        if(css){el.rel='stylesheet';el.href=new URL(file,origin).href}
        else el.src=new URL(file,origin).href;
        el.onload=ok;el.onerror=()=>{el.remove();fail(new Error('无法加载实验资源'))};
        document.head.append(el);
      });
      jobs.set(file,load.catch(error=>{jobs.delete(file);throw error}));
    }
    return jobs.get(file);
  }
  function ready(name){
    if(!validName(name))throw new Error('未识别的实验');
    const files=[];
    if(name==='filter'&&!window.RiverLessons?.['4-2']?.run)files.push('adaptive-w04.js');
    if(name==='python'&&!window.RiverFunctions)files.push('function-desk.js');
    if(name==='perf'){
      if(!window.RiverFlowModel)files.push('flow-model.js');
      if(!window.RiverFlowNotes)files.push('flow-notes.js');
      if(!window.RiverFlowRank)files.push('flow-rank.js');
    }
    if(!models[name])files.push('river-'+name+'.css','river-'+name+'.js');
    if(!files.length)return null;
    if(window.RiverMobile?.load)return window.RiverMobile.load(...files);
    const styles=files.filter(f=>f.endsWith('.css')).map(loadFile);
    const scripts=files.filter(f=>f.endsWith('.js')).reduce((p,file)=>p.then(()=>loadFile(file)),Promise.resolve());
    return Promise.all([scripts,...styles]);
  }
  function lastFunction(){
    const focus=resume().current?.()?.key;
    if(focus==='lab/python'||focus==='lab/diff')return focus.slice(4);
    const when=n=>Date.parse(resume().meta?.('lab/'+n)?.at)||0;
    return when('python')>when('diff')?'python':'diff';
  }
  function selectFunction(fn,open=n=>resume().go('lab/'+n),options={}){
    const name=fn==='diff'?'diff':'python',s=current(name,options);
    const value=name==='diff'||s.fn===fn?s:{fn,sample:0};
    if(!valid(name,value))throw new Error('未找到这个函数');
    storeValue(name,value,options);
    open(name);
  }
  async function choose(open,active=()=>true,options={}){
    await ready('python');
    if(active())models.python.choose(fn=>{if(active())selectFunction(fn,open,options)});
  }
  /**
   * 把指定实验装入独占的 host。调用端负责标题和导航，compact 仅缩减展示。
   * 返回的清理函数可重复调用。切页时取消订阅，晚到的脚本不会复活已退出页面。
   */
  function mount(host,name,options={}){
    if(!validName(name))throw new Error('未识别的实验');
    mounted.get(host)?.();
    const key='lab/'+name,slot=document.createElement('div');
    // 搜索和手册允许预览指定函数。仅变更示例才覆盖原函数的断点和焦点。
    const previewFn=name==='python'&&valid('python',{fn:options.fn,sample:0})?options.fn:null;
    slot.className='river-lab';slot.dataset.lab=name;
    slot.classList.toggle('rl-compact',!!options.compact);
    host.replaceChildren(slot);
    let dead=false,view,unsubscribe,writing=false,dirty=false,previewOnly=!!previewFn;
    const read=()=>current(name,options);
    let value=read(),checkpoint=value;
    const draftKey='lab-local-'+name;
    const notice=document.createElement('div'),body=document.createElement('div');
    notice.className='rl-notice';notice.hidden=true;
    notice.innerHTML='<span></span><button type="button">查看</button><button type="button">保留当前</button>';
    body.className='rl-content';
    const open=options.open||(n=>resume().go('lab/'+n));
    function save(next,confirmed=false){
      if(dead||!valid(name,next))return;
      previewOnly=false;dirty=false;checkpoint=value={...next};
      // 框内有新值时，点击「查看」会先触发失焦提交。此时保持本地整组草案，
      // 不让 change 抢在 click 前写回。离场后仍能回来选择两个版本。
      if(!notice.hidden&&!confirmed){resume().local?.(draftKey,value);return}
      if(confirmed)resume().local?.(draftKey,null);
      notice.hidden=true;
      writing=true;
      try{storeValue(name,value,options,slot)}finally{writing=false}
      options.change?.({...value});
    }
    function apply(){
      if(!notice.hidden)resume().local?.(draftKey,null);
      checkpoint=value=read();dirty=false;notice.hidden=true;
      view?.update?.({...value});
      options.refresh?.({...value});
    }
    function alertUpdate(){
      const label=resume().meta?.(name==='filter'&&resume().get('window/filter')?'window/filter':key)?.label;
      notice.firstChild.textContent=(label?label+'上':'其他页面')+'有更新';
      notice.hidden=false;
    }
    function onChange({keys,rows}){
      if(dead||writing)return;
      const id=name==='filter'&&resume().get('window/filter')?'window/filter':key;
      if(!keys.includes(id))return;
      // 一次拉取可同时含本机回执与其他设备的改动。只跳过本对象最后一行
      // 确认为本机且所有参数都与已保存条件相同的回读，不能按整批来源过滤。
      // 预览中的值可能已变，不能用它替代保存时的条件，或在此处结束拖动。
      const ack=rows?.slice().reverse().find(row=>row.key===id);
      if(ack?.local===true&&ack.value&&
        Object.keys(ack.value).length===Object.keys(checkpoint).length&&
        Object.keys(checkpoint).every(k=>ack.value[k]===checkpoint[k]))return;
      if(previewOnly&&current(name).fn!==previewFn)return;
      const editing=body.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select');
      if(!notice.hidden||dirty||editing||view?.busy?.())alertUpdate();
      else apply();
    }
    notice.children[1].onclick=apply;
    notice.children[2].onclick=()=>save(value,true);
    function build(){
      if(dead)return;
      const draft=!options.temporary&&resume().local?.(draftKey);
      if(valid(name,draft)&&(!previewFn||draft.fn===previewFn)){checkpoint=value=canonical(name,draft);alertUpdate()}
      else{
        value=read();
        if(previewFn&&previewFn!==value.fn)value=models.python.initial(previewFn);
        checkpoint=value;
      }
      slot.replaceChildren(notice,body);
      view=models[name].mount(body,{
        value:{...value},compact:!!options.compact,inline:!!options.inline,budget:!!options.budget,noise:!!options.noise,
        temporary:!!options.temporary,save,open,
        choose:()=>choose(open,()=>!dead,options).catch(()=>{
          if(dead)return;
          const message='本机函数目录暂时不可用，请联网后重试';
          if(window.RiverMobile?.toast)window.RiverMobile.toast(message);
          else panel('选择 Python 函数','<p role="alert">'+message+'</p>');
        }),
        cancel(){dirty=false;value=checkpoint},
        preview(next){dirty=true;value={...next};options.preview?.({...value})}
      });
      if(options.temporary){
        const listener=({detail})=>{if(!dead&&detail.sender!==slot&&detail.temp===tempKey(name,options))apply()};
        localEvent.addEventListener('change',listener);
        unsubscribe=()=>localEvent.removeEventListener('change',listener);
      }else unsubscribe=resume().subscribe(onChange);
      activeViews.set(slot,{pause:()=>view?.pause?.(),read:()=>({...value}),pending:()=>!notice.hidden});
      // 深链可能先排好正文、后加载实验。宿主据此同步说明，不触发用户调参回调。
      options.ready?.({...value});
    }
    function start(){
      const loading=ready(name);
      if(!loading)return build();
      slot.textContent='正在打开'+titles[name]+'…';
      loading.then(build).catch(()=>{
        if(dead)return;
        slot.innerHTML='<p>本机缺少部分实验资源，原来的条件已保留。</p><button type="button">重新加载</button>';
        slot.lastChild.onclick=start;
      });
    }
    function cleanup(){
      if(dead)return;
      unsubscribe?.();view?.destroy?.();dead=true;
      mounted.delete(host);
      activeViews.delete(slot);
      slot.remove();
    }
    mounted.set(host,cleanup);
    cleanup.pause=()=>view?.pause?.();
    // 用户主动接管时采用屏幕所见值。搜索预览可能尚未切过示例，没有临时记录可读。
    // 先暂停以固定当前拍次，再写主线。尚未加载或已卸载的页面不能接管。
    cleanup.adopt=({focus=options.focus}={})=>{
      if(!options.temporary||dead||!activeViews.has(slot))return false;
      cleanup.pause();
      if(!valid(name,value))return false;
      storeValue(name,value,{focus});
      resume().local(tempKey(name,options),null);
      return true;
    };
    start();
    return cleanup;
  }

  const base={budget:3,cost:0,noise:1};
  const mm=v=>Number(v.toFixed(2));
  const taps=[3,4,5,9],rates=[.25,.5,1];
  const beats=Array.from({length:9},(_,i)=>i+1);
  function pack(s){
    const out={version:1,points:s.points,period:s.period,step:s.step,paused:true};
    for(const k in base)if(s[k]!==base[k])out[k]=s[k];
    return out;
  }
  /** 横轴固定为九拍，190 mm 的虚线与原始位置阶跃固定不动。
   * 只在切换窗口长度时重算九个点；拖动游标时复用节点，避免反复解析 SVG。
   * 实线、读数、橙点随模型同步切换。淡色过渡线只表示形状变化，不参与判定。 */
  function mountPlot(plot,full){
    const x=k=>17+(k-1)*33,y=v=>88-(v-100)*.75;
    const svg=plot.querySelector('svg');
    svg.innerHTML=`<path d="M17 88H281 M17 51H281 M17 13H281" fill="none" stroke="#c9ffed26"/>
      <path d="M17 20.5H281" stroke="#ffc075ac" stroke-dasharray="4 4"/>
      <path d="M17 88V13H281" stroke="#b6d6d989" stroke-width="1.5" fill="none"/>
      <path class="rf-fill" fill="#79edd415"/>
      <path class="rf-echo" fill="none" stroke="#91dfcd" stroke-width="1.7" opacity="0"/>
      <polyline class="rf-line" fill="none" stroke="#89e7ce" pathLength="1" stroke-width="2.5" stroke-linejoin="round"/>
      ${beats.map(k=>`<circle cx="${x(k)}" r="2.5" fill="#89e7ce"/>`).join('')}
      <path class="rf-marker" stroke="#f4f6ec8a"/>
      <g class="rf-pin"><circle r="10" fill="#ffc07538"/><circle r="5" stroke="#0b323e" stroke-width="1.4" fill="#ffc075"/></g>
      ${[1,3,5,7,9].map(k=>`<text x="${x(k)}" y="107" fill="#c3ded9" text-anchor="middle">${k} 拍</text>`).join('')}
      <text x="257" y="38" text-anchor="end" fill="#ffc075">190</text><text x="282" y="38" text-anchor="end" fill="#ffc075">mm</text>
      ${full?'<text class="rf-value" fill="#e8fbf6"></text>':''}`;
    const find=s=>svg.querySelector(s),pin=find('.rf-pin'),marker=find('.rf-marker');
    const dots=svg.querySelectorAll(':scope>circle'),trace=find('.rf-line'),fill=find('.rf-fill');
    const label=find('.rf-value'),echo=find('.rf-echo');
    let lastPoints=0,previous='',effect;
    return function updatePlot(rows,r,n,preview){
      if(n!==lastPoints){
        const coords=rows.map(a=>x(a.step)+','+y(a.mean));
        const path='M'+coords.join('L');
        trace.setAttribute('points',coords.join(' '));
        fill.setAttribute('d',path+'V88H17Z');
        dots.forEach((node,i)=>node.setAttribute('cy',y(rows[i].mean)));
        // 再次点档时从当前形状接上。缺少 CSS 路径插值的旧版内核只更新实线。
        if(previous&&!preview&&!document.hidden&&!plot.closest('.still')&&
          !matchMedia('(prefers-reduced-motion: reduce)').matches&&echo.animate&&CSS.supports('d','path("M0 0L1 1")')){
          const from=effect?.playState==='running'?getComputedStyle(echo).d:'path("'+previous+'")';
          effect?.cancel();
          effect=echo.animate([{d:from,opacity:.68},{d:'path("'+path+'")',opacity:0}],
            {duration:310,easing:'cubic-bezier(.18,.8,.25,1)'});
        }
        previous=path;
        lastPoints=n;
      }
      const cx=x(r.step),cy=y(r.mean);
      marker.setAttribute('d','M'+cx+' 6V91');
      pin.setAttribute('transform','translate('+cx+' '+cy+')');
      if(label){
        label.setAttribute('x',cx<150?cx+11:cx-11);
        label.setAttribute('y',cx>=215?55:cy<32?cy+25:cy-10);
        label.setAttribute('text-anchor',cx<150?'start':'end');
        label.textContent=mm(r.mean);
      }
    };
  }

  function segments(key,values,unit,title){
    return `<div class="rf-segment" role="group" aria-label="${title}">${values.map(n=>
      `<button type="button" data-rf-${key}="${n}">${n} ${unit}</button>`).join('')}</div>`;
  }
  const periods=segments('value',rates,'ms','采样周期');
  const windows=segments('points',taps,'点','参与平均的读数个数');
  /** 读本第 2 节和第 5 节用相互独立、同方差的理论模型，与实测噪声序列分列。 */
  function prediction(host,ctx){
    const q=s=>host.querySelector(s);
    host.innerHTML=`<section class="rf-lab"><div class="rf-display rf-budget">
      <div class="rf-head"><small>输入标准差 1 mm</small><small class="rf-label"></small></div>${windows}
      <div class="rf-pair"><span>输出标准差</span><b class="rf-sigma"></b></div>
      ${ctx.noise?'':periods+'<div class="rf-pair"><span></span><b class="rf-limit"></b></div><strong class="rf-verdict" role="status"></strong>'}
      <small>假设各次噪声相互独立、方差相同。输出标准差为 1 mm ÷ √点数。${ctx.noise?'':'本例要求标准差 ≤ 0.5 mm，九成响应时间 ≤ 3 ms。'}</small></div></section>`;
    let state;
    function update(v){
      state=v;
      const r=windowResult(v),sigma=1/Math.sqrt(v.points);
      q('.rf-label').textContent='窗口 '+v.points+' 点';
      q('.rf-sigma').textContent=sigma.toFixed(3)+' mm';
      q('.rf-sigma').classList.toggle('rf-late',sigma>.5);
      if(!ctx.noise){
        q('.rf-pair:last-of-type span').textContent='首次达到九成在第 '+r.firstStep+' 拍';
        q('.rf-limit').textContent=r.t90+' ms';
        q('.rf-limit').classList.toggle('rf-late',r.t90>3);
        q('.rf-verdict').textContent=sigma>.5?(r.t90>3?'波动和响应时间都超限':'噪声超限'):r.t90>3?'响应超时':'两项均达标';
      }
      for(const b of host.querySelectorAll('button')){
        const next=b.hasAttribute('data-rf-points')?{points:+b.dataset.rfPoints}:{period:+b.dataset.rfValue};
        b.setAttribute('aria-pressed',String(Object.keys(next).every(k=>v[k]===next[k])));
        b.onclick=()=>{update({...state,...next});ctx.save(state)};
      }
    }
    update(ctx.value);
    return {update,destroy(){host.replaceChildren()}};
  }
  const inputs={period:['采样周期','ms',.25,3],budget:['总时限','ms',0,15],cost:['其他耗时','ms',0,10],noise:['噪声尺度','mm',0,4]};
  function numberInput(key){
    const [text,unit,min,max]=inputs[key];
    return `<div class="rf-input"><b>${text} · ${unit}</b><button type="button" data-less="${key}" aria-label="减小${text}">−</button>
      <input type="number" inputmode="decimal" aria-label="${text}，${unit}" data-rf-${key} data-key="${key}" min="${min}" max="${max}" step="0.25">
      <button type="button" data-more="${key}" aria-label="增加${text}">＋</button></div>`;
  }
  /**
   * 只在关键结论实际显示后记录同条件变式的答案曝光。只存轨道和题号，
   * 不改变当前题号、成绩或最后打开的页面。不同采样周期视为不同的算例。
   */
  function watchResults(host,getState){
    const seen=new Set(),visible=new Set();
    const result=host.querySelector('.rf-result b'),answer=host.querySelector('.rf-decision');
    let frame=0,done=false;
    function expose(track,n){
      const key='seen/course-4-2/'+track+'/'+n;
      if(seen.has(key))return;
      seen.add(key);
      if(window.RiverQuiz?.expose)window.RiverQuiz.expose('course-4-2',n,track,2);
      else if(window.RiverAdaptive?.exposeQuiz)window.RiverAdaptive.exposeQuiz('4-2',track,n,2);
      else if(resume().get(key)!==2)resume().set(key,2);
    }
    function shown(el){
      if(!visible.has(el)||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }
    function inspect(){
      frame=0;
      if(document.hidden||!host.isConnected)return;
      const {period,budget,cost,noise,points}=getState();
      if(points===5&&shown(result)){
        const n=[1,.5,2,.25,1.5,.75,1.25,1.75,2.5,3].indexOf(period);
        if(n!==-1)expose('theory',900000+n);
        if(period===1&&budget===3&&!cost)expose('practice',900000);
      }
      if(answer&&shown(answer)&&period===1&&cost===.5&&noise===1){
        if(budget===5)expose('practice',900001);
        if(budget===4)expose('practice',900002);
      }
    }
    function check(){
      if(!done&&!frame&&visible.size)frame=requestAnimationFrame(inspect);
    }
    const io=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      for(const e of entries){
        if(e.isIntersecting&&e.intersectionRatio>=.65)visible.add(e.target);
        else visible.delete(e.target);
      }
      check();
    },{threshold:[0,.65]});
    io?.observe(result);
    if(answer)io?.observe(answer);
    document.addEventListener('visibilitychange',check);
    return {check,stop(){
      done=true;io?.disconnect();cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',check);
    }};
  }
  const filter=models.filter={
    defaults:initial.filter,
    summary(s){
      const caption=`${s.points} 点 · 第 ${s.step} 拍 · 周期 ${s.period} ms`;
      if(!window.RiverFilterWindow)return caption;
      const r=windowResult(s);
      return caption+` · ${r.time} ms，${mm(r.mean)} mm`;
    },
    mount(host,ctx){
      if(ctx.budget||ctx.noise)return prediction(host,ctx);
      const q=sel=>host.querySelector(sel);
      const compact=ctx.compact,full=!compact&&!ctx.inline;
      host.innerHTML=`<section class="rf-lab${full?' rf-full':''}">
        ${full?'<h2>滑动平均达到 190 mm 的响应时间</h2><p>读头从 100 mm 移到 200 mm 后停住。仪表对最近一组读数取平均，每拍只替换一个旧值。第一次测到 200 mm 记为第 1 拍，计时从 0 开始。目标值是这段位移的九成加上起点，即 100 + (200 − 100) × 0.9 = 190 mm。</p>':''}
        <div class="rf-work">
          <div class="rf-display">
            <div class="rf-head"><small class="rf-name"></small><small data-rf-time></small></div>
            <div class="rf-head" role="status"><strong data-rf-mean></strong><span class="rf-status"></span></div>
            <div class="rf-graph"><svg viewBox="0 0 300 116" aria-hidden="true"></svg>
              <div class="rf-points" role="group" aria-label="点图选拍">${beats.map(i=>`<button type="button" data-rf-step="${i}"></button>`).join('')}</div>
            </div>
            <div class="rf-result"><div></div><span></span><b></b><span></span></div>
            ${compact?'':'<small>窗口从旧到新 · mm</small><div data-rf-window></div>'}
            <div class="rf-transport">
              <button type="button" data-rf-prev>上一拍</button><button type="button" data-rf-first>回首拍</button>
              <button type="button" data-rf-next>下一拍</button>
            </div>
            ${compact?'':periods+windows}
          </div>
          ${full?`<div class="rf-info">
            <div class="rf-speed"><button type="button" data-rf-play>播放</button><span></span></div>
            <p data-rf-raw></p>
            ${numberInput('period')}
            <div class="rf-presets"><button type="button" data-rf-value="2">2 ms</button><button type="button" data-rf-reset>重置参数</button></div>
            <details><summary>本拍窗口内的读数与平均值</summary>
              <p class="rf-sum"></p><pre tabindex="0"><code></code></pre><button type="button" class="rf-copy">复制代码与预期输出</button><p class="rf-why"></p>
              <p class="rf-example">主例用五点平均，每 1 ms 更新一次。依次显示 120、140、160、180、200 mm。首拍记为 0 ms，第 5 拍才跨过 190 mm，经过 4 个间隔，用时 4 ms。把采样周期换成 0.5 ms，读数顺序不变，4 个间隔只需 2 ms。</p>
            </details>
            <details><summary>五点与九点窗口的响应时间和静止波动</summary>
              <p>静止标准差不超过 0.42 mm，九成响应时间不能超过剩余时限。两项都要满足。</p>
              ${numberInput('budget')}${numberInput('cost')}${numberInput('noise')}
              <table><thead><tr><th>窗口</th><th>五点</th><th>九点</th></tr></thead><tbody></tbody></table>
              <p class="rf-decision"></p>
              <small>波动和阶跃分开测。两个窗口使用相同的 200 个合成噪声样本，随机种子为 42。舍去最初 10 点后计算总体标准差。</small>
            </details>
          </div>`:''}
        </div></section>`;
      const plot=q('.rf-graph'),points=[...q('.rf-points').children],play=q('[data-rf-play]');
      let state={...base,...ctx.value},timer=0,changed=false,drag=null,code='',cache;
      const exposure=ctx.temporary?null:watchResults(host,()=>state);
      const updatePlot=mountPlot(plot,full);
      let lastStep=0,lastN=0;
      function render(){
        const {period,step,budget,cost,noise,points:n}=state;
        // 课内曲线、浮窗和短测共用同一个函数。只换游标就复用完整九拍和对照噪声。
        const config=[n,period,budget,cost,noise].join('/');
        if(cache?.config!==config){
          cache={config,rows:beats.map(step=>windowResult({points:n,period,step}))};
          if(full){
            const run=window.RiverLessons['4-2'].run;
            cache.five=run({...state,taps:5});cache.nine=run({...state,taps:9});
          }
        }
        const {five,nine,rows}=cache,r=rows[step-1];
        const {time,mean,samples,threshold,t90,firstStep,changed:fresh}=r;
        const deadline=budget-cost,diff=deadline-t90,ok=mean>=threshold;
        q('.rf-name').textContent='滑动平均　·　'+n+' 点';
        q('[data-rf-time]').textContent=`第 ${step} 拍　${time} ms`;
        const metric=q('[data-rf-mean]');
        if(!metric.firstChild)metric.innerHTML='0 <small>mm</small>';
        metric.firstChild.nodeValue=mm(mean)+' ';
        q('.rf-status').textContent=(ok?'已达到 ':'低于 ')+threshold+' mm';
        q('.rf-status').classList.toggle('rf-late',!ok);
        updatePlot(rows,r,n,!!drag);
        points.forEach((b,i)=>{
          b.setAttribute('aria-label',`第 ${i+1} 拍，${rows[i].time} 毫秒，${mm(rows[i].mean)} 毫米`);
          b.setAttribute('aria-pressed',String(step===i+1));
        });
        if(!compact){
          const boxes=q('[data-rf-window]');
          boxes.classList.toggle('rf-nine',n===9);
          // 逐拍时只挪出最旧样本。跳拍、反拖或换点数时按模型一次对齐，不伪造中间数据。
          const advance=lastN===n&&step===lastStep+1&&!drag;
          if(advance)boxes.append(boxes.firstElementChild);
          while(boxes.childElementCount>n)boxes.lastElementChild.remove();
          while(boxes.childElementCount<n)boxes.append(document.createElement('span'));
          samples.forEach((v,i)=>{
            const cell=boxes.children[i];
            cell.className='rf-v'+v+(advance&&i===n-1?' rf-in':'');
            if(cell.textContent!==String(v))cell.textContent=v;
          });
          lastStep=step;lastN=n;
        }
        q('[data-rf-prev]').disabled=step===1;q('[data-rf-next]').disabled=step===9;
        const [elapsed,statement,response,verdict]=q('.rf-result').children;
        const equal=Number.isInteger(mean)?'=':'≈';
        elapsed.textContent=compact?'':`第 ${step} 拍经过 ${step-1} 个间隔，即 ${step-1} × ${period} = ${time} ms。`;
        statement.textContent=compact?
          `每 ${period} ms 采一次。第 ${firstStep} 拍的读数首次达到或超过 ${threshold} mm，显示值为 ${mm(rows[firstStep-1].mean)} mm，用时 `:
          `显示值 = (${n-fresh} × 100 + ${fresh} × 200) ÷ ${n} ${equal} ${mm(mean)} mm。\n首次达到或超过 ${threshold} mm 在第 ${firstStep} 拍，用时 `;
        response.textContent=t90+' ms';
        const limit=compact&&budget===3&&cost===0?'时限':` ${deadline} ms 时限`;
        verdict.textContent=deadline<0?`，其他环节已超时 ${-deadline} ms。`:`，${diff>=0?'符合':'超过'}${limit}。`;
        if(ctx.inline&&!compact){
          // 单独做静止噪声的理论估算。逐拍图仍用无噪声阶跃，实验室的有限样本统计另算。
          const sigma=1/Math.sqrt(n);
          const judgement=sigma>.5?(diff<0?'两项都超限':'静止波动超限'):diff<0?'响应超时':'两项达标';
          verdict.textContent+='\n静止时，若各拍噪声独立且标准差均为 1 mm，输出标准差为 1 ÷ √'+n+
            ' ≈ '+sigma.toFixed(3)+' mm。按 0.5 mm 上限和上述时限判断，'+judgement+'。';
        }
        exposure?.check();
        host.querySelectorAll('[data-rf-value]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.rfValue===period)));
        host.querySelectorAll('[data-rf-points]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.rfPoints===n)));
        if(!full)return;
        play.textContent=timer?'暂停':step===9?'重播':'播放';
        q('.rf-speed span').textContent=`页面模拟 · 慢放约 ${Math.round(900/period)} 倍，0.9 秒/拍`;
        q('[data-rf-raw]').textContent=`传感器读数 200 mm，显示值${ok?'已达到九成阈值':'还差 '+mm(threshold-mean)+' mm 才达到九成阈值'}。响应时间${diff<0?'超过时限 '+(-diff)+' ms':diff===0?'恰好等于时限':'比时限短 '+diff+' ms'}。`;
        host.querySelectorAll('[data-key]').forEach(el=>{
          const k=el.dataset.key;
          el.value=state[k];
          el.previousElementSibling.disabled=state[k]<=+el.min;
          el.nextElementSibling.disabled=state[k]>=+el.max;
        });
        const leaving=step>n?200:100;
        q('.rf-sum').textContent=`第 ${step} 拍，移出 ${leaving} mm，移入 200 mm。\n（${samples.join(' + ')}）÷ ${n} ${equal} ${mm(mean)} mm。\n显示值${r.delta?'增加 '+mm(r.delta)+' mm':'保持不变'}。`;
        code=`# 第 ${step} 拍，时间 ${time} ms，读数单位 mm\nw = [${samples.join(', ')}]\nprint(round(sum(w) / len(w), 2))  # 预期输出 ${Number.isInteger(mean)?mean+'.0':mm(mean)}`;
        if(q('code').textContent!==code)q('.rf-copy').textContent='复制代码与预期输出';
        q('code').textContent=code;
        q('.rf-why').textContent=`九成阈值是 100 + 0.9 × (200 − 100) = 190 mm。首个新读数出现在 0 ms，第 ${firstStep} 次更新相隔 ${firstStep-1} 个周期，用时 ${t90} ms。群延迟对应窗口中心，为 (${n} − 1) ÷ 2 × ${period} = ${(n-1)*period/2} ms，不能替代九成响应时间。`;
        const judge=a=>a.sigma>.42?(a.t90>deadline?'均超限':'波动大'):(a.t90>deadline?'超时':'合格');
        const row=(title,fn)=>`<tr><th>${title}</th><td>${fn(five)}</td><td>${fn(nine)}</td></tr>`;
        q('tbody').innerHTML=row('九成 / ms',a=>a.t90)+row('标准差 / mm',a=>a.sigma.toFixed(3))+row('结果',judge);
        const a=judge(five)==='合格',b=judge(nine)==='合格';
        q('.rf-decision').textContent=`剩余 ${budget} − ${cost} = ${deadline} ms。${a?(b?'两种窗口都合格。':'只选五点。'):(b?'只选九点。':'没有合格窗口。')}`;
      }
      function stop(){clearInterval(timer);timer=0}
      function commit(){
        if(changed){changed=false;ctx.save(pack(state))}
      }
      function set(next,preview=false){
        if(!preview)stop();
        state={...state,...next};
        changed=true;render();
        if(preview)ctx.preview(pack(state));else commit();
      }
      function pause(){
        if(!timer&&!changed)return;
        stop();drag=null;render();commit();
      }
      if(play)play.onclick=()=>{
        if(timer)return pause();
        timer=setInterval(()=>{
          if(!host.isConnected||document.hidden)return pause();
          if(state.step===8)stop();
          set({step:state.step+1},!!timer);
        },900);
        if(state.step===9)set({step:1},true);else render();
      };
      q('[data-rf-prev]').onclick=()=>set({step:state.step-1});
      q('[data-rf-next]').onclick=()=>set({step:state.step+1});
      q('[data-rf-first]').onclick=()=>set({step:1});
      if(full)q('[data-rf-reset]').onclick=()=>set({...base,...filter.defaults});
      host.querySelectorAll('[data-rf-value]').forEach(b=>b.onclick=()=>set({period:+b.dataset.rfValue}));
      host.querySelectorAll('[data-rf-points]').forEach(b=>b.onclick=()=>set({points:+b.dataset.rfPoints}));
      host.querySelectorAll('[data-key]').forEach(el=>{
        const k=el.dataset.key;
        el.onfocus=pause;
        el.previousElementSibling.onclick=()=>set({[k]:state[k]-.25});
        el.nextElementSibling.onclick=()=>set({[k]:state[k]+.25});
        el.onchange=()=>{
          if(el.value===''||!el.validity.valid){
            el.setCustomValidity(`请填写 ${el.min} 至 ${el.max}，每档 0.25`);
            el.reportValidity();el.setCustomValidity('');el.value=state[k];return;
          }
          set({[k]:el.valueAsNumber});
        };
        el.onkeydown=e=>{if(e.key==='Enter')el.blur()};
      });
      points.forEach((b,i)=>b.onclick=()=>set({step:i+1}));
      // 触摸在纵向由页面滚动接管。横向拖图只预览，松手再提交这一组条件。
      plot.onpointerdown=e=>{if(e.isPrimary&&e.button===0)drag={id:e.pointerId,x:e.clientX,y:e.clientY,active:false}};
      plot.onpointermove=e=>{
        if(e.pointerId!==drag?.id)return;
        if(!drag.active){
          const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
          if(dy>=6&&dy>dx){drag=null;return}
          if(dx<6)return;
          stop();plot.setPointerCapture(e.pointerId);drag.active=true;
          drag.bounds=plot.getBoundingClientRect();
        }
        const r=drag.bounds;
        const index=Math.round(((e.clientX-r.left)*300/r.width-17)/33);
        const step=1+Math.max(0,Math.min(8,index));
        if(state.step!==step)set({step},true);
      };
      plot.onpointerup=plot.onpointercancel=plot.onlostpointercapture=e=>{
        if(e.pointerId!==drag?.id)return;
        if(drag.active){render();commit()}
        drag=null;
      };
      if(full)q('.rf-copy').onclick=async()=>{
        const copied=code;
        try{await navigator.clipboard.writeText(copied);if(code===copied)q('.rf-copy').textContent='已复制'}
        catch{const r=document.createRange();r.selectNodeContents(q('code'));const s=getSelection();s.removeAllRanges();s.addRange(r);q('.rf-copy').textContent='代码已选中，请手动复制'}
      };
      const hide=()=>{if(document.hidden)pause()};
      document.addEventListener('visibilitychange',hide);
      window.addEventListener('pagehide',pause);
      const observer=window.IntersectionObserver&&new IntersectionObserver(entries=>{if(!entries.at(-1).isIntersecting)pause()});
      observer?.observe(plot);
      render();
      return {
        pause,
        busy:()=>!!timer||!!drag,
        update(s){stop();drag=null;changed=false;state={...base,...s};render()},
        destroy(){exposure?.stop();observer?.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pause);pause()}
      };
    }
  };
  /* 公开交接只有教学条件。固定的单位和课号与模型绑定，接收时也逐项核验。
   * 导出不序列化断点元数据或页面，尤其不能把正在编辑的自由文本变成分享内容。 */
  function activeView(name){
    if(!validName(name))return;
    const nodes=[...document.querySelectorAll('.river-lab[data-lab="'+name+'"]')];
    const live=nodes.filter(node=>activeViews.has(node)&&node.getClientRects().length);
    return activeViews.get(live.find(node=>!node.classList.contains('rl-compact'))||live[0]);
  }
  function exportConditions(name){
    if(!validName(name))throw new Error('没有可分享的实验');
    const data=activeView(name)?.read()||current(name);
    const params=name==='filter'?(legacyWindow(data)||data):data;
    if(!valid(name,params))throw new Error('实验条件不完整，请核对后再分享');
    return JSON.stringify({version:1,course:courses[name],lab:name,units:units[name],params});
  }
  function parseConditions(text){
    if(typeof text!=='string'||!text.trim())throw new Error('请先粘贴实验条件');
    if(text.length>1500)throw new Error('实验条件过长，请重新复制原始内容');
    let input;
    try{input=JSON.parse(text)}catch{throw new Error('无法识别格式，请从左花括号到右花括号完整复制')}
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join()!=='course,lab,params,units,version')
      throw new Error('实验字段缺失或含额外字段，请重新导出');
    if(input.version!==1)throw new Error('不支持这个实验版本，请在两端使用相同版本');
    const {lab,params}=input;
    if(!validName(lab)||input.course!==courses[lab])throw new Error('未识别的实验，或课号与实验不一致');
    if(input.units!==units[lab])throw new Error('实验单位不匹配，请检查时间和位移单位');
    if(!valid(lab,params))throw new Error('参数超出允许范围、示例编号无效或包含额外字段');
    return {lab,params};
  }
  function importConditions(text){
    const {lab,params}=parseConditions(text);
    storeValue(lab,params);
    return lab;
  }
  /** 手机沿用系统返回与焦点管理，电脑使用原生模态框，关闭时移除整个输入区。 */
  function panel(title,html){
    const mobile=window.RiverMobile;
    if(mobile?.modal){
      const el=mobile.modal(title,'<div class="rl-transfer">'+html+'</div>');
      return {el,close:()=>mobile.close()};
    }
    const el=document.createElement('dialog'),old=document.activeElement;
    el.className='rl-transfer';el.setAttribute('aria-label',title);
    el.innerHTML='<header><strong>'+title+'</strong><button type="button" aria-label="关闭">×</button></header>'+html;
    document.body.append(el);
    el.querySelector('header button').onclick=()=>el.close();
    el.onclose=()=>{el.remove();if(old?.isConnected)old.focus({preventScroll:true})};
    el.showModal();
    return {el,close:()=>el.close()};
  }
  function share(name){
    const view=activeView(name);
    if(view?.pending()){
      const explanation='请先查看其他设备的更新，或选择保留当前条件。';
      if(window.RiverMobile?.toast)window.RiverMobile.toast(explanation);
      else panel('有两组实验条件','<p>'+explanation+'</p>');
      return;
    }
    view?.pause();
    const json=exportConditions(name);
    const {el}=panel(resume().mobile?'带到电脑':'导出实验条件',`
      <p class="rl-preview"></p>
      <label>在另一台设备选择「导入实验条件」，粘贴下方内容。<textarea readonly rows="5" aria-label="公开实验条件" spellcheck="false"></textarea></label>
      <button type="button" class="rl-primary">复制实验条件</button>
      <div class="rl-extra"><button type="button" data-rl-file>保存文件</button>
        ${navigator.share?'<button type="button" data-rl-share>系统分享</button>':''}</div>
      <p class="rl-feedback" role="status"></p>
      <small>只含公开教学条件，笔记、作答和学习进度均留在原处。</small>`);
    const area=el.querySelector('textarea'),feedback=el.querySelector('.rl-feedback');
    el.querySelector('.rl-preview').textContent=titles[name]+' · '+summary(name,canonical(name,JSON.parse(json).params));
    area.value=json;
    el.querySelector('.rl-primary').onclick=async()=>{
      try{await navigator.clipboard.writeText(json);feedback.textContent='实验条件已复制'}
      catch{area.focus();area.select();feedback.textContent='已选中全部内容，请手动复制'}
    };
    const file=el.querySelector('[data-rl-file]');
    // Android 内置阅读器可能只接收 HTTPS 下载，避免给出系统无法保存的 blob 链接。
    if(/RiverReader\//.test(navigator.userAgent))file.hidden=true;
    file.onclick=()=>{
      const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='river-'+name+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
    };
    const send=el.querySelector('[data-rl-share]');
    if(send)send.onclick=async()=>{
      try{await navigator.share({title:titles[name],text:json})}
      catch(e){if(e.name!=='AbortError')feedback.textContent='这台设备无法分享，请复制实验条件'}
    };
  }
  function receive(){
    const {el,close}=panel('导入实验条件',`
      <label>粘贴另一台设备导出的公开实验条件
        <textarea rows="6" aria-label="粘贴实验条件" placeholder="粘贴实验 JSON" spellcheck="false" autocapitalize="off"></textarea>
      </label>
      <label class="rl-pick">或选择本地文件<input type="file" accept=".json,application/json"></label>
      <p class="rl-feedback" role="alert"></p>
      <button type="button" class="rl-primary">校验并打开实验</button>
      <small>按导入的条件重新计算，保留原有答题记录。文件仅在此设备上解析。</small>`);
    const area=el.querySelector('textarea'),feedback=el.querySelector('.rl-feedback'),file=el.querySelector('input');
    area.oninput=()=>{feedback.textContent=''};
    if(/RiverReader\//.test(navigator.userAgent))file.parentElement.hidden=true;
    file.onchange=async()=>{
      const item=file.files?.[0];if(!item)return;
      area.value='';
      if(item.size>4096){feedback.textContent='文件过大，请只选择公开实验条件文件';return}
      try{const json=await item.text();parseConditions(json);area.value=json;feedback.textContent='文件校验通过，确认后打开实验'}
      catch(e){feedback.textContent=e.message||'无法读取文件，请手动粘贴'}
    };
    el.querySelector('.rl-primary').onclick=()=>{
      let name;
      try{name=importConditions(area.value)}
      catch(e){feedback.textContent=e.message;return}
      close();
      resume().go('lab/'+name);
    };
  }
  window.RiverLabs={mount,defaults,summary,lastFunction,choose,selectFunction,course,ready,share,receive,
    state:current,window:windowResult,filterState:options=>current('filter',options),
    setFilter:(value,options)=>storeValue('filter',value,options),
    setAngle:(value,options)=>storeValue('angle',value,options),adopt,
    export:exportConditions,import:importConditions};
})();
