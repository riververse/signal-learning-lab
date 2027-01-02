/* 随身读本 · 实验室。壳只负责组织入口、来源和返回路径。
 * 数据、计算、导入校验及实验断点均交给两端共用的 RiverLabs。 */
(()=>{
  'use strict';
  const M=window.RiverMobile,L=window.RiverLabs,R=window.RiverResume;
  const {esc,icon,ib,btn,link,row}=M;
  const names={
    diff:'Python 函数试算',python:'Python 函数试算',angle:'轴角与排队时限',
    travel:'直线运动的帧龄预算',filter:'滑动平均',perf:'固件性能回归'
  };
  // 第四档恢复最近使用的函数。即便上次算的是频谱，也不会误标成 np.diff。
  const modes=[['filter','滤波'],['angle','轴角'],['travel','直线帧龄'],['diff','Python']];
  const prompts={
    angle:'排队从 18 增至 19 μs，角度误差越过 1°',
    travel:'读取延迟与直线位移误差',
    filter:'五点平均从 100 mm 上升到 190 mm 的过程',
    diff:'一次晚采会拉长前一段、缩短后一段',
    python:'改变输入，逐项对照函数输出'
  };
  // 函数试算的迁移例。第二项是稳定小节标识，第三项说明两者可迁移的判断方法。
  // 只关联读本，不声称这些小节嵌有同名函数或可以直接代入不同示例的参数。
  const connections={
    flatnonzero:['1-2','index-gap','把异常间隔标到正确的记录上'],
    unwrap:['6-1','zero-crossing','跨零时确定方向的条件'],
    mean:['4-2','first-update','算出位置跳变后第一次显示的均值'],
    hanning:['3-3','compare-windows','比较汉宁窗对频谱的影响'],
    rfft:['3-2','fft-peaks','读出干扰的频率与峰值电压'],
    rfftfreq:['3-2','frequency-grid','把谱线编号换成频率'],
    read_until:['8-4','heartbeat','接收记录不完整时的超时处理'],
    set_filters:['8-5','event-order','按编号筛选后的时间检查'],
    decode_message:['1-3','position-fields','核对原始帧中的字段与位宽'],
    approx:['7-6','port-python','给移植后的数值输出写自动检查'],
    signalblocker:['2-4','callback-order','回调顺序对读数的影响'],
    detrend:['3-2','remove-bias','区分固定偏置与真实波动'],
    welch:['11-2','energy-fraction','比较两个频带里的能量'],
    butter:['4-5','three-responses','比较滤波器的响应时间'],
    sosfilt:['4-3','block-seam','检查分块滤波的交界处'],
    find_peaks:['3-3','pair-control','分辨相邻双峰的条件'],
    correlate:['9-2','same-instant','先对齐两份日志的时间轴'],
    plot:['9-2','plot-overlay','把两条速度曲线叠在一起找误差'],
    step:['2-4','late-cutoff','定位新参数生效的第一拍'],
    bar:['2-2','bounded-replay','检查最长等待和丢帧数'],
    read_csv:['1-6','replay-input','逐帧写出回放日志的预期结果'],
    rolling:['4-2','python-crossing','量出滑动平均的响应延迟'],
    value_counts:['2-5','audit-ids','从帧号查找重复与遗漏']
  };
  const modeOf=name=>name==='python'?'diff':name;
  const selectable=name=>modes.some(([id])=>id===name);
  const shortcuts=[
    ['angle','dot','转轴每分钟转 1,200 圈，允许误差 1°。比较排队 18 和 19 μs。'],
    ['travel','pulse','比较收到即用和异步读取时，位置读数最多落后多少毫米。'],
    ['filter','sliders','传感器从 100 跳到 200 mm，每换入一个新读数，五点平均值就增加 20 mm。']
  ];
  const courses=window.RiverPocket.filter(a=>a.skill);
  const catalog=new Map(window.RiverPocket.map(a=>[a.id,a]));
  const known=name=>Object.prototype.hasOwnProperty.call(names,name);
  const heading=()=>ib('enter','import','导入实验条件');
  const section=(title,detail='')=>'<div class="pl-heading"><h2>'+esc(title)+'</h2><small>'+esc(detail)+'</small></div>';

  /** 从图打开相应的正文小节。借读只保存本机现场，明确选择继续之后才切换主线。 */
  function readLab(name,fn){
    if(name==='python'){
      const target=connections[fn||L.state(name).fn];
      if(target)return M.read('course-'+target[0],target[1],true);
    }
    const id=L.course(name);
    const anchor={filter:'first-sample',travel:'travel'}[name];
    // 性能回放没有同名的内嵌实验，按课本身的目录进入。
    return M.read(id,anchor,true,['python','perf'].includes(name)?undefined:{lab:name});
  }

  /** 从实际断点中找最近使用的实验。仅翻阅列表、打开默认图都不产生记录。
   * 正在继续的实验优先。若焦点已转向阅读，则按每个实验最近一次变动排序。
   * 普通日课的观察结果只显示输入数与行号，不为一句摘要加载 12 周模型。 */
  function latest(){
    const focus=R.current()?.key;
    let last;
    const rows=R.entries('lab/');
    const windowState=R.get('window/filter');
    if(windowState)rows.push(['window/filter',windowState]);
    for(const [key,value] of rows){
      const name=key==='window/filter'?'filter':key.slice(4),course=catalog.get(name);
      if(!value||(!known(name)&&!course?.skill))continue;
      const meta=R.meta(key),time=Date.parse(meta?.at)||0;
      if(!last||key===focus||time>last.time)last={key,name,course,value,meta,time};
      if(key===focus)break;
    }
    if(!last)return null;
    const {name,course,value,meta}=last;
    const title=course?.title||names[name];
    const details=course
      ?'已保存 '+value.params.length+' 项输入 · 第 '+(value.step+1)+' 行'
      :name==='filter'?L.summary('filter'):L.summary(name,value);
    const source=meta?.remote&&meta.label?' · 来自'+meta.label:'';
    return {name,title,details:details+source};
  }

  // 通过观察预览复用日课原实验。查阅不会替换「今日」或推进日课步骤。
  function observe(id){
    const article=catalog.get(id);
    if(!article)return M.toast('这篇读本尚未收录，请更新课件后再试');
    if(article.skill)M.day(id,2);
    else M.read(id,'workshop',true);
  }

  /** 逐周查看全部日课和实践。每次只挂一层列表，关闭后仍回到实验室原位置。 */
  function weekPicker(options){
    const weeks=window.RiverPocketWeeks;
    const all=()=>{
      const sheet=M.modal('主线实验 · 共 '+courses.length+' 个',weeks.map((w,i)=>
        row('lab','第 '+(i+1)+' 周 · '+esc(w.title),'5 节日课与 1 次周末实践','labweek|'+(i+1),i%4)
      ).join(''));
      sheet.querySelectorAll('button[data-do]').forEach((button,i)=>{
        button.onclick=()=>{
          options.state.weekY=sheet.scrollTop;
          options.save();
          group(i+1);
        };
      });
      sheet.scrollTop=options.state.weekY||0;
    };
    const group=number=>{
      const entries=courses.filter(a=>a.id.startsWith('course-'+number+'-'));
      const sheet=M.modal(weeks[number-1].title,link('全部周次','lessonLabs','return')+
        entries.map(a=>row('sliders',esc(a.title),esc(a.topic),'inspectCourse|'+a.id)).join(''));
      sheet.querySelector('[data-do="lessonLabs"]').onclick=all;
      sheet.querySelectorAll('.row').forEach((button,i)=>{
        button.onclick=()=>{M.close();observe(entries[i].id)};
      });
    };
    all();
  }

  /** 只监听本页拥有的按钮，避免图表内部的交互被外层路由重复处理。 */
  function actions(nodes,handlers){
    function click(e){
      const key=e.target.closest('[data-do]')?.dataset.do;
      if(!Object.prototype.hasOwnProperty.call(handlers,key))return;
      e.preventDefault();
      handlers[key]();
    }
    nodes.forEach(node=>node.addEventListener('click',click));
    return ()=>nodes.forEach(node=>node.removeEventListener('click',click));
  }

  /** 首次使用给出可直接操作的时间戳。之后按本机选择和已有实验恢复，
   * 不在渲染时创建默认实验、改变主线或把上一幅图的参数套入新模型。 */
  function initialModel(options){
    const choice=options.state.model;
    const recent=modeOf(latest()?.name);
    const group=selectable(choice)?choice:selectable(recent)?recent:'diff';
    return group==='diff'?L.lastFunction():group;
  }

  /**
   * 只投影已通过模型校验的两个实验状态。两点共用一根有刻度的标尺，
   * 原始值用空心点，当前值用实心点。每项判定取自对应的模型，不解析显示文字。
   * Python 的返回类型可以是表格、字符串或数组，不把这些输出强行当成数值。
   */
  function comparison(name,base,now){
    const model=window.RiverLabModels[name];
    let a,b,mark,lo,hi,unit,caption,change;
    const num=n=>String(Number(n.toFixed(4)));
    const direction=(d,suffix)=>!d?'不变':(d>0?'增加 ':'减少 ')+num(Math.abs(d))+suffix;
    if(name==='angle'){
      const first=model.compute(base),last=model.compute(now);
      a=Number(first.angle);b=Number(last.angle);mark=1;unit='°';
      // 用局部刻度展示 1° 附近的变化。两端各留出余量，不能把 0.0072° 的差画成从零开始的柱高。
      const margin=Math.max(.006,(Math.max(a,b,mark)-Math.min(a,b,mark))*.15);
      lo=Math.floor((Math.min(a,b,mark)-margin)*1000)/1000;
      hi=Math.ceil((Math.max(a,b,mark)+margin)*1000)/1000;
      caption='角度上限 1°';
      change='滞后'+direction(b-a,unit)+'，'+(last.ok?(first.ok?'仍合格':'回到限内'):(first.ok?'已超限':'仍超限'));
    }else if(name==='travel'){
      const first=model.compute(base),last=model.compute(now);
      // 0.1 μm → mm。显示总误差上界，明确包含其他误差，与原图“运动滞后”有别。
      a=first.total/10000;b=last.total/10000;mark=now.budget/1000;unit=' mm';
      lo=0;hi=Math.max(a,b,mark)*1.1;
      caption='总预算 '+num(mark)+unit;
      change='总误差上界'+direction(b-a,unit)+'，'+(last.pass?'预算内':'超预算');
    }else if(name==='filter'){
      const first=L.window(base),last=L.window(now);
      a=first.mean;b=last.mean;mark=last.threshold;unit=' mm';lo=100;hi=200;
      caption='均值目标 '+num(mark)+unit;
      change='首次达标用时'+direction(last.t90-first.t90,' ms')+'，现为 '+num(last.t90)+' ms';
    }else if(name==='diff'){
      const first=model.calculate(base),last=model.calculate(now);
      a=first.dt[first.index];b=last.dt[last.index];mark=last.period;unit=' μs';
      lo=0;hi=Math.max(mark*2,a,b);
      caption='计划 '+mark+unit;
      change='所选间隔'+direction(b-a,unit)+'，'+last.changed+' 段偏离计划';
    }else return '';
    const x=v=>((v-lo)/(hi-lo)*100).toFixed(3)+'%';
    return '<div class="pl-scale" role="img" aria-label="'+esc(caption+'，原值 '+num(a)+unit+'，现值 '+num(b)+unit)+'" style="--base:'+x(a)+';--sample:'+x(b)+';--mark:'+x(mark)+'">'+
      '<div><i></i><i></i></div><small>'+num(lo)+unit+'</small><small>'+caption+'</small><small>'+num(hi)+unit+'</small></div>'+
      '<div class="pl-verdict">'+esc(change)+'</div>';
  }

  function index(host,options,initial){
    M.title('实验室',heading()+ib('menu','pylist','函数目录'));
    const today=window.RiverReading.recommend().article||courses[0];
    const task='inspectCourse|'+today.id;
    host.innerHTML='<div class="pad labpage">'+
      '<div class="pl-modes" role="group" aria-label="选择实验">'+modes.map(([name,label])=>
        '<button data-do="mode|'+name+'" aria-pressed="false">'+label+'</button>'
      ).join('')+'</div>'+
      '<div class="pl-question"><h2 aria-live="polite"></h2><small>模拟</small></div>'+
      '<div class="quickGraph"></div>'+
      '<div class="pl-compare" hidden><button data-do="compareLab" aria-pressed="false"></button>'+
      '<div role="status" aria-atomic="true"></div></div>'+
      '<div class="pl-read"></div>'+
      '<button class="lastlab" data-do="resumeLab" hidden>'+icon('return',16)+
        '<span class="grow"><b></b><small></small></span>'+icon('right',16)+'</button>'+
      section('Python 函数试算','9 个库 · 24 个函数')+
      row('','查函数与示例','np.diff、np.mean、signal.sosfilt …','pylist')+
      section('主线实验')+
      row('',esc(today.title),today.skill?'打开本课动手验证':'打开专题交互图解',task)+
      row('','十二周实践','按周查看 '+courses.length+' 个实验和每周交付要求','lessonLabs')+
      section('单项实验','调参和推导')+
      shortcuts.map(([name,n,description],i)=>row(n,name==='filter'?'五点滑动平均':names[name],description,'lab|'+name,i+1)).join('')+
      '<button class="flowBanner" data-do="lab|perf"><span data-do="openPerf">百川汇流　/　固件性能回归</span>'+
        '<b>平均耗时下降仍可能漏帧</b><span>用同一批 200 帧找出超时、错帧和缺帧。</span>'+
        '<span>开始回放 '+icon('arrow',16)+'</span></button>'+
      '<p class="dim labtip">页面模拟使用合成样例。点顶部的导入按钮，可以复现其他设备上的实验条件。</p></div>';
    const button=host.querySelector('.lastlab');
    const graph=host.querySelector('.quickGraph'),reader=host.querySelector('.pl-read');
    const compare=host.querySelector('.pl-compare'),pin=compare.querySelector('button');
    let last,active,cleanup,value,reference;
    // 对照样本只在此图内暂存，切换实验就释放。读数始终取自实验模型，
    // 不读取渲染文字、不复制公式，也不将一次“记下读数”当作练习或实验断点。
    function reading(s){
      if(active==='python'){
        const m=window.RiverFunctions.model(s.fn);
        return m.fn+' · '+m.steps[s.sample]+' → '+m.draw(s.sample).output;
      }
      if(active==='travel'&&s.other){
        // 非零附加误差时，单列总值，避免误把运动滞后当成标尺上的总误差。
        return L.summary(active,s).replace(/(\d) (μs|mm)/g,'$1\u00a0$2')+
          ' · 总误差 ≤ '+window.RiverLabModels.travel.compute(s).total/10000+' mm';
      }
      // 保留数值与单位的整体，窄屏换行时单位不单独落到下一行。
      return L.summary(active,s).replace(/(\d) (μs|ms|mm)/g,'$1\u00a0$2');
    }
    function reflect(next){
      if(next){
        if(value?.fn!==next.fn)reference=null;
        value=next;
        if(active==='python'){
          const target=connections[next.fn],label=reader.querySelector('[data-do="readLab"] small');
          if(target&&label)label.textContent='第 '+target[0].split('-')[0]+' 周 · '+target[2];
        }
      }
      compare.hidden=false;
      const on=!!reference;
      if(pin.getAttribute('aria-pressed')!==String(on)||!pin.textContent){
        pin.innerHTML=icon(on?'close':'copy',17)+(on?'结束对照':'记下读数做对照');
        pin.setAttribute('aria-pressed',String(on));
      }
      const results=compare.lastElementChild;
      if(!on){if(results.firstChild)results.replaceChildren();return}
      const hints={
        angle:'换一档排队时间，看是否越过 1°。',
        travel:'切换读取方式，比较总误差上界。',
        filter:'换个窗口点数，对照首次达标用时。',
        diff:'换一组采样，比较第 2、3 段间隔。',
        python:'换一组输入，比较同一函数的输出。'
      };
      results.innerHTML='<p><strong>原值</strong><span>'+esc(reading(reference))+'</span></p>'+
        (JSON.stringify(value)===JSON.stringify(reference)?'<p>'+hints[active]+'</p>':
          '<p><strong>现在</strong><span>'+esc(reading(value))+'</span></p>'+comparison(active,reference,value));
    }
    function update(){
      last=latest();
      button.hidden=!last;
      if(last){
        button.querySelector('b').textContent='继续上次 · '+last.title;
        button.querySelector('small').textContent=last.details;
      }
    }
    function switchTo(name,clicked=false){
      if(active===name)return;
      cleanup?.();
      active=name;value=reference=null;compare.hidden=true;
      host.querySelector('.pl-question h2').textContent=prompts[name];
      const group=modeOf(name);
      host.querySelectorAll('.pl-modes button').forEach((item,i)=>{
        item.setAttribute('aria-pressed',String(modes[i][0]===group));
      });
      const article=catalog.get(L.course(name));
      reader.innerHTML=(group==='diff'?btn('打开函数试算与代码','py|'+name,'full secondary','arrow'):
        btn('打开完整实验','detailLab','full secondary','arrow'))+
        row('book',name==='python'?'在课内试用这个思路':'带着参数读正文',esc(article?.title||names[name]),'readLab');
      graph.dataset.model=name;
      cleanup=L.mount(graph,name,{inline:name==='filter',compact:name!=='filter',open:M.lab,
        ready(state){
          // 曲线下面先放操作控件，再展示验算过程。移动原节点，读屏和键盘顺序也同步。
          if(name==='filter'){
            const result=graph.querySelector('.rf-result');
            if(result)result.parentElement.append(result);
          }
          reflect(state);
        },change:reflect,refresh:reflect});
      if(clicked){
        options.state.model=group;
        options.scroll.scrollTop=0;
        options.save();
      }
    }
    update();
    switchTo(initial);
    const unwatch=R.subscribe(({keys})=>{
      if(keys.some(key=>key==='focus'||key==='window/filter'||key.startsWith('lab/')))update();
    });
    const off=actions([options.head,host],{
      import:()=>L.receive(),
      compareLab:()=>{if(value){reference=reference?null:{...value};reflect()}},
      resumeLab:()=>last&&(known(last.name)?M.lab(last.name):observe(last.name)),
      'py|diff':()=>M.lab('diff'),
      'py|python':()=>M.lab('python'),
      readLab:()=>readLab(active,value?.fn),
      detailLab:()=>M.lab(active),
      openPerf:()=>M.lab('perf'),
      ...Object.fromEntries(modes.map(([name])=>['mode|'+name,()=>switchTo(name==='diff'?L.lastFunction():name,true)])),
      pylist:()=>L.choose(M.lab,options.active).catch(()=>{if(options.active())M.toast('函数目录未能打开，请重试')}),
      lessonLabs:()=>weekPicker(options),
      [task]:()=>observe(today.id),
      ...Object.fromEntries([...shortcuts.map(([name])=>name),'perf'].map(name=>['lab|'+name,()=>M.lab(name)]))
    });
    return ()=>{off();unwatch();cleanup()};
  }

  function detail(host,name,options){
    if(!known(name))throw new Error('未识别的实验');
    M.subhead(names[name],heading()+ib('share','share','导出参数'));
    host.innerHTML='<div class="pad labhost"><div id="labMount"></div></div>';
    const ret=['day','read','quiz'].includes(options.from?.page);
    const temporary=!!options.temporary,session=options.session;
    options.dock.innerHTML=temporary
      ?btn('返回原文','back','secondary grow')+btn('从这里继续','adoptLab','primary grow')
      :btn(ret?'回到课程':'相关课文',ret?'back':'relatedLesson','secondary grow','book')+
      btn('带到电脑','share','primary grow','screen');
    // 预览、远端恢复与本地提交均以图上实际的函数为准，避免仍跳到上一次的课。
    let functionId=options.fn;
    const pick=s=>{functionId=s.fn};
    const cleanup=L.mount(host.querySelector('#labMount'),name,{
      open:(target,fn)=>M.lab(target,fn,{temporary,session}),fn:options.fn,temporary,session,
      ready:pick,change:pick,refresh:pick
    });
    const off=actions([options.head,options.dock],{
      import:()=>L.receive(),
      share:()=>{
        const invalid=host.querySelector('input:invalid,[aria-invalid="true"]');
        if(invalid){invalid.focus();M.toast('请先修正标出的参数');return}
        L.share(name);
      },
      relatedLesson:()=>readLab(name,functionId),
      adoptLab:()=>{
        if(!temporary)return;
        const invalid=host.querySelector('input:invalid,[aria-invalid="true"]');
        if(invalid){invalid.focus();M.toast('请先修正标出的参数');return}
        // 搜索结果可能直接给出特定函数的预览。只有用户确认后才接管屏幕上的示例，
        // 并原地切成正式实验，保留返回搜索结果的路径。
        if(!cleanup.adopt({focus:true})){
          M.toast('请先核对当前实验条件');return;
        }
        M.lab(name,undefined,{temporary:false});
      }
    });
    return ()=>{off();cleanup()};
  }

  /**
   * 在手机路由完成资源加载后调用。host 是本次路由独占的正文容器，name 为
   * labs 或共享实验名。options 提供头尾、滚动容器、来源页和本机页面状态。
   * 返回卸载函数或等待课件完成的 Promise，切页时取消订阅、事件和实验播放。
   */
  function mount(host,name,options){
    const top=name==='labs',target=top?initialModel(options):name;
    const build=()=>top?index(host,options,target):detail(host,name,options);
    // 进程重建后课件可能尚未装入。先让图表获得自然高度，再由上层恢复滚动，
    // 避免 scrollTop 被加载占位行截短。加载失败交由壳提供保留现场的重试。
    if(options.restoreY>0&&known(target)){
      const loading=L.ready?.(target);
      if(loading)return loading.then(()=>options.active()?build():undefined);
    }
    return build();
  }
  window.RiverPocketLabs={mount,import:()=>L.receive()};
})();
