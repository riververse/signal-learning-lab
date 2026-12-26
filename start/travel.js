/* 直线位移误差预算。教学模型中各帧等周期采样、固定延迟、顺序到达、无丢帧。
 * 计时起点是有效采样时刻。上次结果保持到下次到达之前，按整周期给保守上界。 */
(()=>{
  'use strict';
  const fields=[
    ['speed','速度上限','m/s',10,0,100,0.1],
    ['period','更新周期','μs',100,1,100000,1],
    ['decode','采样到解算完成','μs',20,0,100000,1],
    ['link','等待发送和传输','μs',30,0,100000,1],
    ['budget','允许总误差','μm',1000,1,1000000,1],
    ['reserve','其他误差上界','μm',0,0,1000000,1]
  ];
  const fmt=n=>Number(n.toFixed(4)).toString();
  function compute(p,hold){
    // 速度按 0.1 m/s 的输入精度换成整数；界线上不能用已四舍五入的显示值判定。
    const v=Math.round(10*p.speed),fresh=p.decode+p.link,age=fresh+(hold?p.period:0);
    const available=(p.budget-p.reserve)*10;
    const limit=v?Math.floor(available/v):null;
    const travel=v*age/10,total=travel+p.reserve;
    let verdict;
    if(available<0)verdict='其他误差已经超预算。缩短周期也无法满足要求。';
    else if(!v)verdict='轴静止时，位置滞后为零。仍须用看门狗或序号检查通信有没有中断。';
    else if(limit<fresh)verdict='连到达时都已超出预算。先把解算与传输的总时间降到 '+limit+' μs 以内，或降低速度。';
    else if(!hold)verdict='在收到就用的前提下，送达后最多还能等 '+(limit-fresh)+' μs。这里不能单凭允许帧龄推出更新周期。';
    else if(limit===fresh)verdict='收到时已用尽整数微秒预算。缩短处理时间，或让控制任务与收帧时刻同步。';
    else verdict='留给保持旧值的时间只有 '+(limit-fresh)+' μs。要保证任意相位读取都满足要求，更新周期最多 '+(limit-fresh)+' μs。';
    return {age,fresh,travel,total,limit,pass:v*age<=available,verdict};
  }
  /** 只按本次通过校验的输入作答。多保持一周期是假想的反例，不算进正常链路两次。 */
  function hints(p,hold,r){
    const v=Math.round(10*p.speed),older=r.age+p.period;
    const extra=fmt(v*p.period/10),total=fmt(v*older/10+p.reserve);
    const pass=v*older<=(p.budget-p.reserve)*10;
    return [
      {question:'周期和帧龄有什么区别？',answer:
        '周期 '+p.period+' μs 是两次采样的间隔。帧龄从这次采样开始算，到控制程序真正用它为止。解算 '+p.decode+' μs，加传输等待和传送 '+p.link+' μs，刚收到就已经过去 '+r.fresh+' μs。'+
        (hold?'主站随时可能来读。下一帧快到时仍读到上一帧，再算上最多一个周期，保守上界是 '+r.age+' μs。':'收到就用，无需再加一个周期。切换到“异步读取最新帧”，观察同样的周期怎样改变上界。')},
      {question:'这个速度下，多久必须更新？',answer:
        '运动能用的误差预算为 '+p.budget+' − '+p.reserve+' = '+(p.budget-p.reserve)+' μm。'+
        (r.limit!==null&&r.limit>=0?'每微秒最多走 '+fmt(p.speed)+' μm，允许的整数帧龄上限是 '+r.limit+' μs。':'')+r.verdict},
      {question:'多用一帧旧值，会差多少？',answer:
        '假设控制端复用旧值，额外保持一个周期。帧龄上界从 '+r.age+' 增至 '+older+' μs，运动误差上界多 '+extra+' μm。计入其他误差后共 '+total+' μm，'+
        (pass?'仍在预算内。':'无法保证满足预算。')+'实测时把采样和使用时刻对齐到同一时钟，按序号配对相减。这个差已经包含等待，不要再加周期。'}
    ];
  }
  function mount(host){
    const shell=document.createElement('div');
    shell.className='travel';
    shell.innerHTML='<div class="tr-mode" role="group" aria-label="主站读取时刻"><button type="button">收到就用</button><button type="button">异步读取最新帧</button></div>'+
      '<div class="tr-read" role="status"><div class="tr-pair"><span>帧龄上界<b></b></span><span>运动滞后上界<b></b></span></div>'+
      '<div class="tr-scale" aria-hidden="true"><i></i><i></i><i></i></div><div class="tr-tags"></div></div>'+
      '<div class="tr-inputs"></div><div class="tr-verdict" aria-live="polite"></div><div class="tr-expression"></div>'+
      '<div class="tr-actions"><button type="button">复位</button><button type="button">带着这组参数问 GPT ↗</button></div>';
    const $=q=>shell.querySelector(q),grid=$('.tr-inputs'),inputs={},modes=[...shell.querySelectorAll('.tr-mode button')];
    let hold=true;
    for(const [key,label,unit,value,min,max,step] of fields){
      const row=document.createElement('label'),input=document.createElement('input');
      Object.assign(input,{type:'number',inputMode:step<1?'decimal':'numeric',min,max,step,value});
      input.addEventListener('input',draw);
      row.append(label+' · '+unit,input);grid.append(row);inputs[key]=input;
    }
    const [reset,ask]=shell.querySelectorAll('.tr-actions button');
    reset.onclick=()=>{for(const [key,,,value] of fields)inputs[key].value=value;hold=true;draw()};
    modes.forEach((b,i)=>b.onclick=()=>{hold=!!i;draw()});
    ask.hidden=!window.RiverAsk;
    function draw(){
      modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(hold===!!i)));
      const p={};
      for(const [key,label,,value,min,max,step] of fields){
        const input=inputs[key];
        if(!input.validity.valid||!Number.isFinite(input.valueAsNumber)){
          $('.tr-verdict').textContent=label+'请输入 '+min+' 至 '+max+' 范围内的值，步长 '+step+'。';
          $('.tr-expression').textContent='';delete shell.dataset.readout;ask.disabled=true;
          $('.tr-read').hidden=true;return;
        }
        p[key]=input.valueAsNumber;
      }
      const r=compute(p,hold);
      $('.tr-read').hidden=false;ask.disabled=false;
      ask.onclick=()=>window.RiverAsk?.open({title:'位置更新周期与主站读取',section:'磁栅尺的直线位移误差',context:shell.dataset.readout,
        hints:hints(p,hold,r),question:'请核算这个周期能否满足允许误差。若主站偶尔多用一帧旧值，结论怎么变？应该记录哪几个时刻来验证？'});
      const [age,travel]=shell.querySelectorAll('.tr-pair b');
      age.textContent=r.age+' μs';travel.textContent=fmt(r.travel)+' μm';
      const parts=[p.decode,p.link,hold?p.period:0];
      shell.querySelectorAll('.tr-scale i').forEach((bar,i)=>bar.style.width=parts[i]*100/Math.max(1,r.age)+'%');
      $('.tr-tags').textContent='解算 '+p.decode+'  +  传输 '+p.link+(hold?'  +  保持 ≤ '+p.period:'')+' μs';
      $('.tr-verdict').dataset.pass=String(r.pass);
      $('.tr-verdict').textContent=(r.pass?'满足上界。':'无法保证。')+r.verdict;
      const eq=fmt(p.speed)+' m/s × '+r.age+' μs = '+fmt(r.travel)+' μm（'+fmt(r.travel/1000)+' mm）。加上其他误差 '+p.reserve+' μm，总误差上界为 '+fmt(r.total)+' μm。';
      const proof=r.limit!==null&&r.limit>=0?'允许帧龄为 ('+p.budget+' − '+p.reserve+') ÷ '+p.speed+'，向下取整得 '+r.limit+' μs。':'';
      $('.tr-expression').textContent=eq+proof;
      shell.dataset.readout='合成条件，匀速，固定延迟，无丢帧。'+modes[+hold].textContent+'。更新周期 '+p.period+' μs，解算 '+p.decode+' μs，传输 '+p.link+' μs，允许总误差 '+p.budget+' μm。'+eq+proof;
    }
    host.append(shell);
    const explain=document.createElement('p'),practice=document.createElement('p');
    explain.textContent='收到就用时，只算解算与传输。若主站按自己的节拍取最新值，最不利的时刻是新帧即将到达、旧帧还在用。此时旧帧比刚收到时又老了将近一个周期。这里按整周期保守估算，假定固定延迟、无丢帧、无外推，也没有额外滤波滞后。';
    practice.textContent='试着保持更新周期不变，只切换读取方式。上板时记录同一序号的采样、解算结束、主站收到、控制使用四个时间戳。先把时钟对齐，再检查最大帧龄。若已经测出“使用减采样”，不要再加一遍周期。发生丢帧或排队时，按实际连续旧帧重新核算。';
    host.append(explain,practice);draw();
  }
  window.RiverTravel={mount,compute};
})();
