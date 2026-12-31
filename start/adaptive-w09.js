/* 第九周 · 合成的单位增益一阶对象。所有时间先统一成毫秒再计算。
 * 模型内部保留浮点精度，只在输出表格、题目答案与说明时舍入，避免逐拍累计显示误差。
 * 每个 run 只使用传入控制值。变式的给定条件、核对值与解题步骤共享一次计算。
 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const round=(x,d=5)=>Number(x.toFixed(d));
  const sequence=(end,at)=>Array.from({length:end+1},(_,k)=>at(k));
  const line=(label,rows,column)=>({label,values:rows.map(row=>row[column])});
  const ratio=(label,answer,why)=>({label,answer:round(answer,4),unit:'无量纲',tol:0.00005,why});
  const integer=(label,answer,unit,why)=>({label,answer,unit,tol:0,why});
  const choice=(label,options,index,why)=>({label,options,answer:options[index],why});
  const select=(series,n)=>series[n%series.length];
  // 对固定输入的连续解，初始值为 y0。归一化电机和实际温度沿用同一个表达式。
  const exact=(t,tau,u=1,y0=0)=>y0+(u-y0)*(-Math.expm1(-t/tau));
  const update=(y,alpha,u=1)=>y+alpha*(u-y);

  /** 仅在猜想页挂载。四个空坐标由读者自己填写，不取模型结果，也不作为能力证据。
   * saved 按 5、10、20、30 ms 的顺序保存整数百分数，null 表示尚未预测。
   * 拖动画线只更新本图，抬手才交回快照，避免每次指针移动都写入本地记录。 */
  function sketch(host,saved,callback){
    const times=[5,10,20,30];
    const valid=v=>Number.isInteger(v)&&v>=0&&v<=100;
    const points=times.map((_,i)=>valid(saved?.[i])?saved[i]:null);
    const section=document.createElement('section'),tip=document.createElement('p');
    section.setAttribute('aria-label','手绘风扇加速预测');
    tip.className='at-tip';
    tip.textContent='先画时间常数为 10 ms 的风扇怎样追上满速。在四条竖线上点选或滑动，也可填入 0 到 100 的整数百分数。可留空，猜想不计分。';
    const area=document.createElement('div');
    Object.assign(area.style,{maxWidth:'560px',margin:'8px auto 12px'});
    const svg=(tag,attrs,text)=>{
      const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,v] of Object.entries(attrs))n.setAttribute(key,v);
      if(text!=null)n.textContent=text;
      return n;
    };
    const pad=svg('svg',{viewBox:'0 0 360 176','aria-hidden':'true',width:'100%'});
    Object.assign(pad.style,{touchAction:'none',cursor:'crosshair',display:'block',borderRadius:'10px',background:'#edf4ee',userSelect:'none'});
    const X=t=>42+9.8*t,Y=v=>150-1.2*v;
    const label=(x,y,msg,anchor='middle')=>svg('text',{x,y,fill:'#365954','font-size':11,'text-anchor':anchor},msg);
    pad.append(label(12,16,'速度占满速的比例','start'),label(347,16,'时刻 / ms','end'));
    for(let v=0;v<=100;v+=25){
      pad.append(svg('path',{d:'M42 '+Y(v)+'H336',stroke:v===0?'#67887f':'#cfdfd5'}),label(36,Y(v)+4,v+'%','end'));
    }
    for(const t of [0,...times]){
      pad.append(svg('path',{d:'M'+X(t)+' 30V150',stroke:'#8eb1a4','stroke-dasharray':t?'3 3':'none'}),label(X(t),167,t));
    }
    const trace=svg('g',{}),fields=document.createElement('div');
    pad.append(trace);fields.className='at-frames';
    Object.assign(fields.style,{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:'5px',marginTop:'6px'});
    const inputs=times.map((t,i)=>{
      const box=document.createElement('label'),input=document.createElement('input');
      box.className='at-frame';box.textContent=t+' ms';
      input.type='number';input.inputMode='numeric';input.min='0';input.max='100';input.step='1';input.placeholder='%';
      input.className='at-number';input.setAttribute('aria-label',t+' 毫秒时的速度百分数');
      Object.assign(input.style,{width:'100%',height:'42px'});
      input.value=points[i]??'';
      input.oninput=()=>{
        points[i]=valid(input.valueAsNumber)?input.valueAsNumber:null;
        paint();callback(points.slice());
      };
      input.onchange=()=>{input.value=points[i]??''};
      box.append(input);fields.append(box);return input;
    });
    const reset=document.createElement('button');
    reset.type='button';reset.className='at-link';reset.textContent='重画';
    reset.onclick=()=>{
      points.fill(null);inputs.forEach(i=>i.value='');paint();callback(points.slice());
    };
    function paint(){
      trace.replaceChildren();
      const dots=[[0,0],...times.map((t,i)=>[t,points[i]]).filter(([,v])=>valid(v))];
      const polyline=dots.map(([t,v])=>X(t)+','+Y(v)).join(' ');
      trace.append(svg('polyline',{points:polyline,fill:'none',stroke:'#096958','stroke-width':2.3,'stroke-linejoin':'round'}));
      for(const [t,v] of dots){
        trace.append(svg('circle',{cx:X(t),cy:Y(v),r:4.7,fill:t?'#ab4b23':'#096958',stroke:'#fffdfa','stroke-width':1.8}));
      }
    }
    function plot(event){
      const rect=pad.getBoundingClientRect();
      const at=(event.clientX-rect.left)/rect.width*360;
      const h=(event.clientY-rect.top)/rect.height*176;
      const nearest=times.reduce((i,t,j)=>Math.abs(X(t)-at)<Math.abs(X(times[i])-at)?j:i,0);
      const value=Math.max(0,Math.min(100,Math.round((150-h)/1.2)));
      if(points[nearest]===value)return;
      points[nearest]=value;inputs[nearest].value=value;paint();
    }
    pad.onpointerdown=event=>{
      if(!event.isPrimary||event.button!==0)return;
      pad.setPointerCapture(event.pointerId);plot(event);
    };
    pad.onpointermove=event=>{if(pad.hasPointerCapture(event.pointerId))plot(event)};
    pad.onlostpointercapture=()=>callback(points.slice());
    area.append(pad,fields,reset);section.append(tip,area);host.append(section);paint();
  }

  lessons['9-1']={
    dayBrief: {
      scene: "风扇从静止起步，控制器在 0 ms 发出满速指令并保持不变。用时间常数为 10 ms 的一阶模型模拟加速，满速记为 1，暂不考虑负载变化和限流。",
      answer: "指令到达的时间戳只能证明控制器收到命令。还要记录扇叶转速和测速时刻，才能判断扇叶何时达到规定转速。",
      expected: "验收要求是发出指令后 10 ms 内达到满速的 60%。在速度曲线上找到 10 ms 的读数，与门槛 0.6 比较。",
      reason: "加速度随剩余速度差减小。经过 10 ms，差距缩至初始值的约 0.36788 倍，速度为 1 − 0.36788 = 0.63212，比门槛高出满速的约 3.21%。",
      verify: "只把时间常数调至 20 ms。到 10 ms 时，速度仅为满速的约 39.35%，低于 60% 的要求。对照两条曲线，检查负载变化后原来的时间预算是否还够。"
    },
    sketch,
    skill:'first-order-gap',name:'时间常数与剩余差距',
    question:'电机为什么不能立刻达到目标速度？',
    scene:'上周排查过任务迟到。这次风扇的指令在 0 ms 准时送达，保持不变，电机从静止起步。把满速记为 1，先用一个时间常数为 10 ms 的一阶模型近似电机。验收要求是 10 ms 内走完目标变化量的六成。',
    goal:'从速度曲线读出还差多少，判断换一个负载以后，原来的预测还能不能用。',
    recall:'时间戳显示指令已经送到，能否据此确认扇叶已达到新速度？还要记录哪个量？',
    prediction:'把时间常数从 10 ms 调大到 20 ms，指令不变。第 10 ms 时，哪条曲线离目标更近？',
    options:['10 ms 那台','20 ms 那台','同样接近'],
    controls:[
      {key:'tau',label:'时间常数 τ',unit:'ms',min:5,max:25,step:1,value:10},
      {key:'target',label:'目标占满速比例',unit:'无量纲',min:0.4,max:1,step:0.1,value:1}
    ],
    fault:{tau:20},
    run({tau,target}){
      // 同一时刻比较不同的 τ。参考曲线始终沿用当前指令，排除指令幅值的干扰。
      const rows=sequence(15,k=>{
        const t=2*k,y=exact(t,tau,target);
        return [t,round(y),round(target-y),round(exact(t,10,target))];
      });
      const y=exact(10,tau,target),required=target*0.6;
      return {
        columns:['时刻 / ms','速度','剩余差距','τ 为 10 ms 时'],rows,mark:5,
        lines:[line('τ = '+tau+' ms',rows,1),line('参考 10 ms',rows,3)],
        unit:'归一化速度',threshold:round(required),
        verdict:'第 10 ms 到了 '+round(y)+'，离目标还差 '+round(target-y)+'。要求至少 '+round(required)+'，'+(y>=required?'达标。':'未达标。')+'第 30 ms 到了 '+rows[15][1]+'。',
        explain:'速度越接近目标，斜率越小。初始差距是 '+round(target)+'。到 10 ms 时，已过 '+round(10/tau)+' 个时间常数，差距剩 exp(−10/'+tau+') ≈ '+round(Math.exp(-10/tau))+' 倍。用目标减去当前差距，就得到这条曲线上的速度。'+(tau===10?'当前参数与参考相同，两条线重合。把 τ 调到 20 ms，再读同一列。':'')
      };
    },
    terms:[
      ['时间常数 τ','用一个时间尺度描述追赶速度。每经过同样长的一段时间，差距按相同的比例缩小。','τ 为 20 ms 时，经过 40 ms 就是两个时间常数。','经过一个时间常数并不等于到达终点。'],
      ['归一化速度','选一个固定的基准转速，读数除以基准，方便比较不同量程。','满速 3000 转/分时，0.5 代表 1500 转/分。','目标若只有满速的 0.8，走完目标的一半只到满速的 0.4。']
    ],
    principle:'把指令 u 和速度 y 都除以满速，取 0 到 1。t 是经过的毫秒数，τ 是大于 0 的时间常数，也用 ms。做一个可检验的假设，速度的变化率 dy/dt 正比于差距，即 dy/dt = (u−y)/τ。若 u 恒定，令差距 g = u−y，则 dg/dt = −g/τ。每单位时间按当前差距缩小，得到 g(t) = g(0) × exp(−t/τ)。从目标减去它即可还原 y。等价地，零初值下用拉普拉斯变换把求导写成乘 s，s 的单位为 1/ms，于是 (τs+1)Y = U，输出与输入之比 Y/U = 1/(τs+1)。若负载、摩擦或限幅改变规律，需重新核对参数和模型。',
    code:'from math import exp\n\ndef speed(t_ms, tau_ms, u, initial=0.0):\n    assert t_ms >= 0 and tau_ms > 0\n    gap = (u - initial) * exp(-t_ms / tau_ms)\n    return u - gap',
    trap:'把 63.2% 写成固定速度，会在改了指令或初值后出错。它表示一个时间常数内走完初始差距的比例。',
    next:'保存零初值、恒定指令、τ 和带毫秒刻度的速度曲线。下一课只改变计算步长，用同一时刻的连续解检验程序。',
    practice:'先在纸上画一条追赶曲线，标出 0、10、30 ms。只把 τ 加倍，核对同一时刻的两个速度，再把目标调到 0.8，重新计算六成门槛。',
    variant(track,n){
      const tau=select([8,16,12,20,24,6,18,30],n)+2*(Math.floor(n/8)%13);
      if(track==='theory'){
        const t=select([4,12,18,10,30,12,16,15],n);
        const y0=select([0.2,0,0.1,0.35],n),u=select([0.9,0.6,0.75,0.8,1],n);
        const y=exact(t,tau,u,y0);
        return {
          prompt:'泵速用满量程的比例表示，从 '+y0+' 追向恒定指令 '+u+'。一阶时间常数 '+tau+' ms，参数不变。求第 '+t+' ms 的差距和速度，各保留四位小数。',
          fields:[
            ratio('指令与速度之差',u-y,'初始差距等于目标减初速，只有这段差距才乘指数。'),
            ratio('此时速度',y,'从目标里减去剩余差距。也可把初速和已经走过的部分相加。')
          ],
          hint:'先写出起点到终点的距离，再看经过了几个时间常数。',
          steps:['起始差距为 '+u+' − '+y0+' = '+round(u-y0)+'。','剩余比例为 exp(−'+t+'/'+tau+') ≈ '+round(Math.exp(-t/tau),6)+'，还差 '+round(u-y,4)+'。','速度为 '+u+' 减去未舍入的差距，约 '+round(y,4)+'。'],
          remedial:'若上次差距 0.6，如今还剩原来的三分之一，目标是 0.8，先求新差距，再反推速度。'
        };
      }
      const t=select([12,5,21,15,13,9,22,36],n),changed=n%3===0;
      const limit=select([0.7,0.5,0.75,0.6],n),y=exact(t,tau);
      const options=['能达到','达不到','现有记录不足'];
      const status=changed?2:y>=limit?0:1;
      return {
        prompt:'旧风扇在负载固定时已验证 τ = '+tau+' ms 的一阶模型。由静止追向满速 1，要求 '+t+' ms 时至少达到 '+limit+'。'+(changed?'本批改装了新扇叶，没有响应实测，也无法确认时间常数。':'本批全部条件与建模时一致，按该模型验收。')+'先计算旧模型在该时刻的速度，保留四位小数，再判断本批。',
        fields:[
          ratio('旧模型的预测速度',y,'用旧 τ 和实际时间求连续解。'),
          choice('本批能否按已有条件达标',options,status,'先核实参数是否仍适用，再看预测与目标的大小。'),
          choice('理由',['模型条件没变，可直接比较该时刻速度与门槛','负载变化后缺少本批响应证据','指令按时送达就够了'],changed?1:0,'指令到达只说明输入时刻。对象对指令的响应还需单独验证。')
        ],
        hint:'先在旧曲线上标出验收时刻，再检查换批时保留了哪些假设。',
        steps:['旧模型在 '+t+' ms 的速度为 1 − exp(−'+t+'/'+tau+') ≈ '+round(y,4)+'。','与门槛 '+limit+' 相比，旧模型'+(y>=limit?'达标。':'未达标。'),changed?'扇叶变化后惯量可能改变。需重新测阶跃响应并验证旧参数，再决定本批。':'本题已锁定参数与工况。本批按这一模型判定为“'+options[status]+'”。'],
        remedial:'分别写下“通信准点”和“速度达标”各需要的时间戳及读数，指出只记录指令会缺哪项证据。'
      };
    }
  };

  lessons['9-2']={
    dayBrief: {
      scene: "虚拟电机从静止加速，目标速度记为 1，时间常数为 10 ms。两份程序都按每步起点的加速度估算新速度，一份每 1 ms 更新，另一份每 0.5 ms 更新。",
      answer: "当前速度为目标的 0.6，还差 1 − 0.6 = 0.4。模型用剩余差距除以时间常数得到加速度，差距减半，加速度也减半。",
      expected: "要检验减小步长能否减小误差，固定观察时刻为 5 ms，把两份程序各自的速度减去连续模型的速度，再比较差值的绝对值。",
      reason: "加速度下降，沿起点斜率会高估速度。5 ms 时连续解约为 0.39347，步长 1 ms 和 0.5 ms 分别算出 0.40951、0.40126，误差从 0.01604 降至 0.00779。",
      verify: "只把每拍间隔改为 1.5 ms。第 5 ms 没有对应的整步记录，两份日志最后能对齐在 4.5 ms，分别完成 3 步和 6 步。"
    },
    skill:'euler-alignment',name:'欧拉近似与时刻对齐',
    question:'每拍只走一点，步长减半会怎样？',
    scene:'沿用上一课的虚拟电机。时刻 0 从静止起步，目标速度固定为 1，时间常数为 10 ms。程序每次读出当前差距，按起点的加速度前进一步。两份日志分别每 1 ms 和 0.5 ms 写一行。',
    goal:'在同一个物理时刻比较两个步长的误差，并能从旧速度独立算出连续两拍。',
    recall:'昨天把速度标成 0 到 1。速度为 0.6 时还差多少？这个差距变小时，加速度如何变化？',
    prediction:'在第 5 ms，哪份程序算出的速度更接近连续模型？',
    options:['1 ms 一步','0.5 ms 一步','两者同样接近'],
    controls:[
      {key:'period',label:'每拍间隔 T',unit:'ms',min:0.5,max:2.5,step:0.5,value:1},
      {key:'tau',label:'时间常数 τ',unit:'ms',min:5,max:20,step:1,value:10},
      {key:'time',label:'观察时刻',unit:'ms',min:3,max:15,step:0.5,value:5}
    ],
    fault:{period:1.5},
    run({period,tau,time}){
      // 若观察时刻正处在两次调用之间，不能凭空多算一步，也不能借用不同时间的真值。
      const count=Math.floor(time/period),end=count*period,alpha=period/tau;
      let y=0,fine=0;
      const half=[];
      const rows=sequence(count,k=>{
        const t=k*period,old=y,delta=alpha*(1-old);
        if(k){
          y=update(old,alpha);
          fine=update(update(fine,alpha/2),alpha/2);
        }
        half.push(round(fine));
        return [t,k?round(old):'—',k?round(delta):'—',round(y),round(1-y),round(exact(t,tau))];
      });
      const reference=exact(end,tau);
      const warning=end===time?'':('第 '+time+' ms 没有完整拍。两条离散曲线只对齐到 '+end+' ms。');
      return {
        columns:['时刻 / ms','旧速度','增加值','新速度','剩余差距','连续解'],rows,
        lines:[line('欧拉 '+period+' ms',rows,3),{label:'欧拉 '+period/2+' ms',values:half},line('连续解',rows,5)],
        unit:'归一化速度',mark:count,
        verdict:warning+end+' ms 时，'+count+' 步得到 '+round(y)+'，减半步长走 '+(count*2)+' 步得到 '+round(fine)+'。连续解为 '+round(reference)+'，绝对误差依次为 '+round(Math.abs(y-reference))+' 和 '+round(Math.abs(fine-reference))+'。',
        explain:'起点速度为 0。第一拍先追上差距的 '+period+' ÷ '+tau+' ≈ '+round(alpha)+'，下一拍只能按还差的 '+round(1-alpha)+' 继续追。每拍保留 '+round(1-alpha)+' 倍差距。用更短的步长，可在加速度下降时更早修正斜率。细步曲线只在共同采样时刻画点。'
      };
    },
    terms:[
      ['步长','把连续变化切成小段，每次计算跨过的物理时间。','每 0.5 ms 算一次，走 6 步才过 3 ms。','第 0 行是初始状态，数 6 行可能只走了 5 步。'],
      ['前向欧拉法','沿本段起点的切线走，用当前变化率估计一小段后的值。','速度比例每毫秒增加 0.08，沿这条切线走 0.5 ms 就加 0.04。','若下一拍仍用第一拍的斜率，便忽略了当前差距的变化。']
    ],
    principle:'每拍间隔 T 和时间常数 τ 都为正，单位统一用 ms。k 从 0 计已完成的步数，y[k] 表示速度占目标的比例。这里从 0 追向 1，且 0 < T/τ < 1。当前斜率为 (1−y[k])/τ，每步沿切线走 T，故 y[k+1] = y[k] + (T/τ) × (1−y[k])。两边用 1 去减，得到新差距 = (1−T/τ) × 旧差距。每一步都从新的起点重算斜率。最后取同一个 t = kT，将速度与连续解 1−exp(−t/τ) 比较。下一课会改用精确系数。',
    code:'from math import exp\n\ndef trace(T, tau, stop_ms):\n    y = 0.0\n    for k in range(1, int(stop_ms / T) + 1):\n        t = k * T  # 物理时间，单位 ms\n        y += (T / tau) * (1 - y)\n        yield t, y, y - (1 - exp(-t / tau))',
    trap:'把两份日志的第 5 步直接相减，混入了不同的观察时间。若最后一拍还没到，先报出最后一个可比时刻。',
    next:'保留 T、τ、更新前速度和时刻。下一课保持这些量不变，只替换每拍保留的差距比例。',
    practice:'固定 τ，比较第 5 ms 和第 10 ms 的误差。再把步长改到 1.5 ms，指出第 5 ms 的读数能否直接从日志取得。',
    variant(track,n){
      if(track==='theory'){
        const T=select([2,1,3,2,4,1.5,2.5,1],n);
        const tau=select([10,4,10,8,16,10,5,5],n)+2*(Math.floor(n/8)%11);
        const y0=select([0,0.2,0,0.5,0.6,0.4,0.1,0.3],n);
        const a=T/tau,left=1-a,y1=update(y0,a),y2=update(y1,a);
        return {
          prompt:'小风机目标速度归一化为 1，起点为 '+y0+'，每 '+T+' ms 做一次前向欧拉更新，时间常数 '+tau+' ms。差距定义为目标值减去当前速度。中间值不舍入，最终各项保留四位小数。',
          fields:[
            ratio('每拍保留的差距比例',left,'每拍追上的部分和剩下的部分相加才是 1。'),
            ratio('第 '+T+' ms 的速度',y1,'把更新量加回初始速度，注意非零起点。'),
            ratio('第 '+2*T+' ms 的速度',y2,'第二拍要用第一拍更新后的速度重新求差距。')
          ],
          hint:'先将 T 和 τ 写在同一单位下。把差距分成这一步追上的部分和留下的部分。',
          steps:['剩余倍率 = 1 − '+T+' / '+tau+' ≈ '+round(left,4)+'。','第 1 拍从 '+y0+' 出发，增加约 '+round(a*(1-y0),6)+'，得到 '+round(y1,6)+'。','第 2 拍从上次结果继续，得到 1 − (1 − '+y0+') × (1 − '+T+'/'+tau+')² ≈ '+round(y2,4)+'。'],
          remedial:'先画一条长度为 1 的线，速度到 0.4 时标出空白部分。若只追上空白的一半，下一拍从哪里出发？'
        };
      }
      const T=select([2,3,1,2,3,4,5,4],n);
      const count=3+n%5+Math.floor(n/8)%11,end=T*count;
      const cut=n%3===1?0:T/2,stamp=end+cut;
      const tau=10+n%7;
      return {
        prompt:'两份欧拉日志从 0 ms 同时启动，步长分别为 '+T+' 和 '+T/2+' ms，τ = '+tau+' ms。固定单位阶跃，初始速度为 0。截止 '+stamp+' ms，只允许用日志原点，不插值。找出最近的共同时刻，并核算粗步长的速度，保留四位小数。',
        fields:[
          integer('最近的共同时刻',end,'ms','找两个采样网格的交点，越过截止线的行不能用。'),
          integer('细步长程序已更新',2*count,'步','起点在时刻 0，步数只算已经跨过的时间间隔。'),
          ratio('粗步长速度',1-(1-T/tau)**count,'用粗步长自己的倍率和步数计算，别混用细网格的行号。')
        ],
        hint:'细网格包含全部粗网格的点。在粗网格上找最后一行，再换到细网格查同一时刻。',
        steps:['粗网格最多走完 '+count+' 步，时刻为 '+end+' ms。','细网格需要 '+end+' ÷ '+T/2+' = '+2*count+' 步。','粗网格速度为 1 − (1 − '+T+'/'+tau+')^'+count+' ≈ '+round(1-(1-T/tau)**count,4)+'。'],
        remedial:'用两排刻度分别写出每 1 ms、每 0.5 ms 更新一次时的前五个时刻，从 0 开始。把相同毫秒数连在一起。'
      };
    }
  };

  lessons['9-3']={
    dayBrief: {
      scene: "虚拟电机初速为 0，时间常数为 10 ms。控制器每 1 ms 先记录速度再发指令，0 ms 发出满速指令，1 ms 改回零，两个采样时刻之间保持指令不变。",
      answer: "前向欧拉法每步保留的差距比例为 1 减去步长与时间常数之比。时间常数为 10 ms 时，步长从 1 ms 减半，保留比例从 0.9 变为 0.95，因为每步加速时间缩短了。",
      expected: "以分段求出的连续解为参照，逐行核对精确递推的速度和时间戳。尤其检查满速指令刚发出和撤销时，记录的速度分别对应哪个时刻。",
      reason: "从 0 到 1 ms，速度差保留比例为 exp(−1/10) ≈ 0.90484。0 ms 记录的速度仍为 0，1 ms 才记录到满速的 1 − 0.90484 = 0.09516，与连续解一致。",
      verify: "只把日志计算方式切到「提前一拍标记结果」。检查 0 ms 的记录，日志速度变成 0.09516，连续参考仍为 0，说明区间终点的结果被写到了起点。"
    },
    skill:'zoh-delay',name:'精确递推与一拍延迟',
    question:'这一拍的输入从什么时候影响输出？',
    scene:'保留电机零初值和 10 ms 时间常数。程序在时刻 kT 记录速度并发出本拍指令，直到下一次采样才允许换指令。现在用连续模型直接计算一整拍后的状态，再核对日志里每个输出的时间标签。',
    goal:'能从输入持续的区间找出首次受影响的采样点，并区分精确递推与欧拉近似的权重。',
    recall:'上一课里每一拍保留多少旧差距？为什么把步长减半后，这个倍率也必须重算？',
    prediction:'第 0 到 1 拍之间指令为 1，其余时段指令为 0。记录中的第一个非零速度应是哪一点？',
    options:['0 号采样点','1 号采样点','2 号采样点','没有非零点'],
    controls:[
      {key:'period',label:'每拍间隔 T',unit:'ms',min:1,max:5,step:1,value:1},
      {key:'start',label:'首次发出指令',unit:'拍',min:0,max:5,step:1,value:0},
      {key:'width',label:'指令保持时长',unit:'拍',min:1,max:10,step:1,value:1},
      {key:'mode',label:'日志计算方式',options:['精确递推','欧拉近似','提前一拍标记结果'],value:0}
    ],
    fault:{mode:2},
    run({period,start,width,mode}){
      const tau=10,a=Math.exp(-period/tau),alpha=mode===1?period/tau:1-a;
      let ref=0,y=0,first=-1;
      // 在 [kT, (k+1)T) 内保持 u[k]。错误日志把区间终点误写到左端，保留正确参考供逐行比对。
      const rows=sequence(Math.max(10,start+width+1),k=>{
        const u=Number(k>=start&&k<start+width);
        const next=update(y,alpha,u),logged=mode===2?next:y;
        if(first<0&&Math.abs(logged-ref)>1e-10)first=k;
        const row=[k*period,k,u,round(ref),round(logged),round(logged-ref)];
        ref=update(ref,1-a,u);y=next;
        return row;
      });
      const onset=start+1;
      const reason=mode===2?'把区间终点的速度写到了发指令的时刻，整个响应看起来提前一拍。':
        mode===1?'时间标签正确，旧值权重却改成了 '+round(1-alpha)+'，差异来自近似。':'每拍都按当前指令保持到区间终点，与分段连续解一致。';
      return {
        columns:['时刻 / ms','拍号','指令','连续参考','日志速度','偏差'],rows,
        lines:[line('指令',rows,2),line('精确参考',rows,3),line('日志',rows,4)],
        unit:'归一化速度',mark:first<0?onset:first,
        verdict:'第 '+start+' 拍发指令，参考模型的首个响应在第 '+onset+' 拍（'+onset*period+' ms），速度为 '+rows[onset][3]+'。'+(first<0?'日志与参考逐行相同。':'日志首处偏差在第 '+first+' 拍，记录为 '+rows[first][4]+'。'),
        explain:'每拍保持 '+period+' ms，旧差距应乘 exp(−'+period+'/10) ≈ '+round(a)+'。从零出发，首次响应为 1 − '+round(a)+' ≈ '+round(1-a)+'。'+reason
      };
    },
    terms:[
      ['零阶保持','指令一经写出，就在下一次更新前保持当前值。','若 2 ms 一拍，4 ms 发出的指令作用于从 4 ms 到 6 ms 之前的时段。','指令保持不变时，区间内的速度仍在变化。'],
      ['z⁻¹','Z 变换里把序列推迟一拍的记号，对应代码里读取上一次的值。','采样周期为 5 ms，延迟一拍就是 5 ms。','延迟一拍并不固定等于 1 ms，也不意味着整个区间里电机都没有响应。']
    ],
    principle:'k 是从 0 开始的采样编号。间隔 T 和时间常数 τ 均为正，单位 ms。u[k] 是本区间保持的指令，y[k] 是区间起点速度，均按满速归一化。在一个区间内，差距剩下的比例为 a = exp(−T/τ)，介于 0 和 1 之间。展开得 y[k+1] = a·y[k] + (1−a)·u[k]。把下标退一拍，当前输出同时用到了上拍速度和上拍输入。零初值下把速度、指令序列的 Z 变换写为 Y、U，则 Y = az⁻¹Y + (1−a)z⁻¹U，整理得 Y/U = (1−a)z⁻¹/(1−az⁻¹)。若指令在拍内发生变化，须按真实区间拆开计算。',
    code:'from math import exp\n\ndef samples(commands, T, tau):\n    a, y = exp(-T/tau), 0.0\n    for k, u in enumerate(commands):\n        yield k*T, u, y  # 先记录区间起点\n        y = a*y + (1-a)*u  # 为下一行准备状态\n    yield len(commands)*T, None, y',
    trap:'把更新后的速度写回当前行，会使曲线看起来提前一拍。先看首个非零点，再比较大小，能分开时序错误和权重错误。',
    next:'把旧差距权重、采样周期和第一处偏差一起留给步长实验。放大步长时，精确式仍可当同一模型的参照。',
    practice:'先把指令保持 10 拍，读第 10 ms 的值。随后只发一拍脉冲，找到指令归零时仍有速度的那一行，再分别切换近似和错位日志。',
    variant(track,n){
      const T=select([3,1,2,4,5,2,3,1],n),tau=select([12,8,5,16,10,12,8,20],n)+Math.floor(n/8)%19;
      const start=(2*n+1)%5,a=Math.exp(-T/tau),u=select([0.8,1,0.6,0.5,0.9],n);
      const first=u*(1-a);
      if(track==='theory'){
        return {
          prompt:'虚拟电机从静止起步，τ 为 '+tau+' ms，每 '+T+' ms 采样。指令只在第 '+start+' 拍开始的一个完整区间取 '+u+'，其余为 0。按保持输入的精确式计算。速度与权重都保留四位小数。',
          fields:[
            ratio('旧速度权重',a,'要沿连续响应走完整区间。检查你是否套用了欧拉的切线斜率。'),
            integer('首个非零速度的采样编号',start+1,'拍','指令刚写下的瞬间，速度还来不及改变。'),
            ratio('脉冲结束后再过一整拍的速度',a*first,'指令归零时先保留旧状态，再经过一段衰减。')
          ],
          hint:'标出脉冲左右端点。右端速度受本次脉冲影响，再过一拍时输入已是 0。',
          steps:['a = exp(−'+T+'/'+tau+') ≈ '+round(a,6)+'。','第 '+(start+1)+' 拍速度为 '+u+' × (1−a) ≈ '+round(first,6)+'。','第 '+(start+2)+' 拍速度为 a × '+u+' × (1−a) ≈ '+round(a*first,4)+'。'],
          remedial:'先设旧状态权重为 0.5，把指令 1、0 依次代入。分别写下区间起点和终点的值。'
        };
      }
      const kind=n%3,found=start+(kind===1?0:1),shown=kind===2?T/tau*u:first;
      const cases=['时序和首个值均符合精确式','数值符合，但错标到区间起点','时刻正确，但用了欧拉权重'];
      return {
        prompt:'电机 τ = '+tau+' ms，每 '+T+' ms 采样。指令由 0 在第 '+start+' 拍起点变为 '+u+' 并保持，之前速度为零。日志的首个非零速度出现在第 '+found+' 拍，数值 '+round(shown,6)+'。按精确式复核首个响应，不评价其他行。',
        fields:[
          integer('首个响应应记的时刻',(start+1)*T,'ms','先把输入编号移到区间终点，再换算成毫秒。'),
          ratio('理论首个响应，保留四位小数',first,'先算一拍后保留的差距，再乘以实际指令幅值求速度。'),
          choice('日志与预期的区别',cases,kind,'把时间标签和值分开核对。若只查数值，会放过提前一拍。')
        ],
        hint:'先不看日志，求出正确的时刻和数值。再验算欧拉第一步，用差异判断记录方式。',
        steps:['首个响应应在第 '+(start+1)+' 拍，即 '+(start+1)*T+' ms。','精确式给出 '+round(first,6)+'，欧拉第一步会给出 '+round(T/tau*u,6)+'。','日志首个值为 '+round(shown,6)+'，时刻为 '+found*T+' ms。'+cases[kind]+'。'],
        remedial:'画三列，分别写采样编号、该时刻读到的旧速度、即将生效的指令。把算出的新速度填到下一行。'
      };
    }
  };

  // 对正步长，按有符号差距乘数及其绝对值区分四种行为。精确等号单列，不能按收敛处理。
  const regimes=['单调靠近或一步到位','交替越过且收敛','等幅往返','交替越过且发散'];
  const regime=(T,tau)=>T<=tau?0:T<2*tau?1:T===2*tau?2:3;
  lessons['9-4']={
    dayBrief: {
      scene: "固件用一阶模型模拟电机从静止加速，目标速度记为 1，时间常数为 10 ms。仿真每 15 ms 更新一次，分别用前向欧拉法和连续模型的精确解计算速度。",
      answer: "精确解保留的差距比例是指数函数值，始终为正。前向欧拉法的比例为 1 减去步长与时间常数之比，步长超过时间常数后，差距就会变号。",
      expected: "保持目标和电机参数不变，检查每步速度与目标的差距。先判断速度是否越过目标，再看差距的绝对值是否逐步减小。",
      reason: "步长 15 ms 时，每步差距乘 1 − 15/10 = −0.5。欧拉速度依次为 1.5、0.75，虽越过目标，差距却逐步减半。同期精确速度约为 0.77687、0.95021。",
      verify: "只把步长改为 25 ms。欧拉速度前两步变为 2.5、−1.25，差距幅度每步放大到 1.5 倍。精确速度仍从 0.91792 增至 0.99326，应先排查步长。"
    },
    skill:'euler-stability',name:'数值稳定边界',
    question:'屏幕曲线发散，电机一定失稳了吗？',
    scene:'同一台虚拟电机从 0 追向 1，时间常数仍为 10 ms。把固件仿真的更新间隔改成 15、20、25 ms，保持输入和数学模型不变。两个程序分别按起点斜率、整段连续解更新。',
    goal:'从每拍差距的符号与幅值判断趋势，用同一时刻的精确曲线排查步长问题。',
    recall:'上一课里哪一种差距比例始终为正？沿起点切线走时，比例的正负由什么决定？',
    prediction:'从 15 ms 改到 25 ms，哪种算法的速度会离目标越来越远？',
    options:['仅前向欧拉','仅精确递推','两种都发散','两种都能收敛'],
    controls:[
      {key:'period',label:'仿真步长 T',unit:'ms',min:5,max:25,step:5,value:15},
      {key:'tau',label:'时间常数 τ',unit:'ms',min:10,max:20,step:1,value:10}
    ],
    fault:{period:25},
    run({period,tau}){
      const alpha=period/tau,p=1-alpha,kind=regime(period,tau);
      let y=0;
      const rows=sequence(8,k=>{
        if(k)y=update(y,alpha);
        return [k*period,round(y),round(1-y),round(exact(k*period,tau))];
      });
      return {
        columns:['时刻 / ms','欧拉速度','有符号差距','精确速度'],rows,
        lines:[line('欧拉近似',rows,1),line('精确解',rows,3)],
        unit:'归一化速度',threshold:1,mark:1,
        verdict:'欧拉前两拍为 '+rows[1][1]+'、'+rows[2][1]+'，'+regimes[kind]+'。同一时刻精确解为 '+rows[1][3]+'、'+rows[2][3]+'。'+(kind>=2?'先缩小步长再评估模型。':'还需按产品的允许误差验收。'),
        explain:'每拍差距乘 1 − '+period+'/'+tau+' ≈ '+round(p)+'。'+(p<0?'负号让每拍的差距变号。':p===0?'第一拍差距就变为零。':'差距符号保持不变。')+'倍率绝对值为 '+round(Math.abs(p))+'，幅度'+['减小至零','逐次缩小','保持不变','逐次放大'][kind]+'。精确倍率约 '+round(Math.exp(-alpha))+'，始终在 0 与 1 之间。'
      };
    },
    terms:[
      ['数值稳定性','即便原系统能趋于目标，也要查计算方法会不会把偏差越推越大。','步长 18 ms、时间常数 12 ms 时，欧拉差距每拍乘 −0.5。','越过目标只能说明符号变了，不能单凭一次越过判为发散。'],
      ['极点','在这里，指决定递推误差如何一拍拍传播的差距乘数。','T 为 4 ms、τ 为 8 ms 时，欧拉极点是 0.5。','离散极点为负不等于一定不收敛，还要检查绝对值。']
    ],
    principle:'目标为 1，y[k] 为第 k 拍的归一化速度。差距 e[k] = 1−y[k] 可以为负。T 是步长，τ 是时间常数，二者大于 0、都用 ms。代入欧拉式，e[k+1] = (1−T/τ)e[k]。要让任意非零初始差距趋于零，乘数的绝对值必须小于 1，解得 0 < T < 2τ。若还要求不越过目标，需 T ≤ τ。这个界限仅适用于此一阶模型和前向欧拉更新，不能代替真实闭环的稳定性分析。',
    code:'def classify(T, tau):\n    assert T > 0 and tau > 0\n    return dict(decays=T < 2*tau,\n                alternates=T > tau,\n                factor=1-T/tau)',
    trap:'等号决定能不能通过。T 正好等于 2τ 时，绝对差距没有变小。即使某个步长收敛，瞬态误差也可能远超预算。',
    next:'把时间统一到同一个单位再计算 T/τ。下节换成温度响应，先检查比值，再谈步长可否复用。',
    practice:'固定 τ，依次尝试 15、20、25 ms。只观察前两拍的差距就预测第八拍的趋势，再与精确结果对照。',
    variant(track,n){
      const batch=Math.floor(n/8)%9;
      const tau=select([8,6,12,14,16,18,22,24],n)+20*batch;
      if(track==='theory'){
        const T=tau*select([1.5,2,2.5,0.5,1,2,1.5,2.5],n);
        const p=1-T/tau,kind=regime(T,tau);
        return {
          prompt:'归一化速度从 0 追向 1，τ = '+tau+' ms，前向欧拉步长为 '+T+' ms。按目标减去速度定义有符号差距。写出倍率、第二拍速度，并判断长时间趋势。',
          fields:[
            ratio('差距乘数',p,'留意是速度一次增加的比例，还是差距留下的比例。符号也要保留。'),
            ratio('第二拍速度',1-p*p,'先把初始差距连续乘两次，再从 1 里减去它。'),
            choice('速度的长期行为',regimes,kind,'先用符号判断是否跨越目标，再用绝对值判断幅度。')
          ],
          hint:'第一拍跨过目标以后，第二拍的差距带符号，不要把速度强行限制在 0 到 1。',
          steps:['差距倍率 = 1 − '+T+'/'+tau+' = '+p+'。','第二拍差距为 '+p*p+'，所以速度为 '+(1-p*p)+'。','乘数绝对值为 '+Math.abs(p)+'。'+regimes[kind]+'。'],
          remedial:'分别把 1 连续两次乘 −0.5 和 −1，标出何处变号、何处幅度真的变小。'
        };
      }
      const monotone=n%2===0,grid=select([5,6,15,7,8,3,5,24],n)*(1+batch);
      const candidates=[grid,grid*2,grid*3],allowed=candidates.filter(t=>monotone?t<=tau:t<2*tau);
      const options=[...candidates.map(t=>t+' ms'),'没有可用周期'];
      const bound=monotone?tau:2*tau;
      return {
        prompt:'为减少计算量，在 '+candidates.join('、')+' ms 中选最大的合格周期。虚拟对象 τ = '+tau+' ms，从 0 追向固定目标 1，只用前向欧拉。要求'+(monotone?'收敛且全程不越过目标。':'差距必须趋零，允许越过目标。')+'不考核其他误差。',
        fields:[
          choice('最大合格周期',options,allowed.length?allowed.length-1:3,'把所有候选周期逐个与限制比较。检查等于上界时的行为。'),
          choice('选取条件',['差距倍率在 [0, 1) 内','差距倍率在 (−1, 1) 内','差距倍率在 [−1, 1] 内'],monotone?0:1,'收敛和单调是两项约束，等幅往返不属于收敛。')
        ],
        hint:'能否跨过目标决定乘数是否允许为负。先列允许的乘数区间，再反推周期。',
        steps:['要求'+(monotone?'不越过，倍率非负且小于 1。':'允许交替，但倍率绝对值必须小于 1。'),'周期要'+(monotone?'小于等于 ':'严格小于 ')+bound+' ms。',allowed.length?'合格周期是 '+allowed.join('、')+' ms，取最大值 '+allowed.at(-1)+' ms。':'最短的 '+grid+' ms 已不满足，需要调整定时器或算法。'],
        remedial:'先手算 T = τ 和 T = 2τ 的倍率，检查两处等号分别能否保留。'
      };
    }
  };

  lessons['9-5']={
    dayBrief: {
      scene: "电机从静止加速到满速，温度探头从 20 ℃ 升向 60 ℃。两台设备都按一阶模型模拟，时间常数分别为 10 ms 和 10 s，忽略额外传输延迟。",
      answer: "先把采样周期和时间常数换成同一单位。探头时间常数 10 s 等于 10 000 ms，采样周期 1 ms 只占一个时间常数的 0.0001。",
      expected: "把横轴设为各自经过的时间常数个数，纵轴设为已完成的变化比例。比较电机经过 10 ms 和探头经过 10 s 时的进度，再把温升比例换算为温度。",
      reason: "各过一个时间常数，进度均为 1 − exp(−1) ≈ 0.63212。探头读数为 20 ℃ + 40 ℃ × 0.63212 ≈ 45.285 ℃，用时是电机的 1000 倍。",
      verify: "只把横轴切为「共同毫秒刻度」。同在 10 ms 时，电机达到满速的约 63.21%，探头只完成温升的约 0.1%，读数约为 20.04 ℃。"
    },
    skill:'time-scaling',name:'跨设备的时间与幅值归一化',
    question:'电机公式能搬到温度探头吗？',
    scene:'把电机的惯性模型迁到恒温槽。电机用 10 ms 的时间常数，从静止追向满速。探头从 20 ℃ 追向 60 ℃，时间常数为 10 s。两者在各自量程内都近似一阶，暂不引入额外传输延迟。',
    goal:'找出两条响应中进度相同的采样点，按各自单位还原物理时间和探头温度。',
    recall:'若时间常数按秒给出、采样周期按毫秒给出，在做除法前先要做什么？',
    prediction:'在电机的第 10 ms 和探头的第 10 s，两者各自已走完的总变化比例怎样？',
    options:['速度比例更大','温升比例更大','两者一致'],
    controls:[
      {key:'axis',label:'横轴',options:['共同毫秒刻度','共同秒刻度','各自经过的时间常数个数'],value:2},
      {key:'tau',label:'探头时间常数',unit:'s',min:5,max:30,step:1,value:10}
    ],
    fault:{axis:0},
    run({axis,tau}){
      // 横坐标为 t/τ 时，把同一个无量纲横坐标分别还原为电机毫秒、探头秒。
      const rows=sequence(12,k=>{
        const x=axis===2?k/4:2.5*k;
        const motor=axis===2?10*x:axis===1?1000*x:x;
        const probe=axis===2?tau*x:axis===1?x:x/1000;
        return [x,round(motor),round(probe),round(exact(motor,10)),round(exact(probe,tau)),round(exact(probe,tau,60,20),3)];
      });
      const focus=rows[4],axisNames=['时刻 / ms','时刻 / s','经过时间 / 时间常数'];
      return {
        columns:[axisNames[axis],'电机 / ms','探头 / s','速度进度','温升进度','温度 / ℃'],rows,
        lines:[line('电机',rows,3),line('探头',rows,4)],unit:'变化比例',mark:4,
        verdict:'电机经过 '+focus[1]+' ms，完成比例约 '+focus[3]+'。探头经过 '+focus[2]+' s，完成比例约 '+focus[4]+'，读数约 '+focus[5]+' ℃。'+(axis===2?'进度曲线重合，实际用时相差 '+tau*100+' 倍。':'相同钟表时间下，探头的进度落后。'),
        explain:'电机经过 '+round(focus[1]/10)+' 个时间常数，探头经过 '+round(focus[2]/tau)+' 个。温升应从 20 ℃ 起算，温度 = 20 + (60−20) × 温升进度。'+(axis===1?'秒刻度上，电机的最初变化全挤在前两个采样点之间。切回毫秒放大这段。':'比较两台设备时，先检查用的是同一时刻还是相同的进度。')
      };
    },
    terms:[
      ['无量纲时间','经过时间除以该对象自己的时间常数，单位消掉，读出已经走了几个时间常数。','8 ms ÷ 16 ms 与 6 s ÷ 12 s 都是 0.5。','两个比值相等，并不表示钟表经过的秒数一样。'],
      ['相对进度','先减起点，再除以整段变化量。','从 25 ℃ 走到 40 ℃，终点 55 ℃，进度是 15/30 = 0.5。','若起点和终点相同，分母为零，不能按这个办法换算。']
    ],
    principle:'令 t ≥ 0 为经过时间，τ > 0 为同单位的时间常数。初值 y₀ 与目标 u 必须使用同一量纲且互不相等。横坐标 x = t/τ，纵坐标 r = (y−y₀)/(u−y₀)。由差距指数衰减得 r = 1−exp(−x)，理想曲线从 0 走向 1。还原时 t = xτ，y = y₀ + (u−y₀)r。若两条曲线在相同 x 上仍不同，要检查额外延迟、传感器安装方式、饱和和多段热传递。',
    code:'from math import exp\n\ndef sample(x, tau_s, start_C, final_C):\n    assert x >= 0 and tau_s > 0 and start_C != final_C\n    r = 1 - exp(-x)\n    return x*tau_s, start_C + (final_C-start_C)*r',
    trap:'直接把 10 ms 和 10 s 当成一样的 10，会制造一条看似完全重合的假曲线。若比较真实用时，要先统一到毫秒或秒。',
    next:'在日志里同时保留物理时间和进度。周末把进度换成完成的计算步数，查看漏一次调用以后两种对齐方式有何不同。',
    practice:'读出相同 10 ms、相同 10 s 和各自经过一个时间常数时的结果。再把探头 τ 改为 20 s，解释哪条横轴上仍能重合。',
    variant(track,n){
      const sensor=select([12,20,8,16,6,30,14,18],n)+2*(Math.floor(n/8)%10);
      const duration=select([0.5,1.5,1,2,0.5,1,1.5,2],n),motor=select([8,12,20,16,24],n);
      const start=select([15,24,32,60],n),goal=select([55,44,74,20],n);
      if(track==='theory'){
        const temp=exact(sensor*duration,sensor,goal,start);
        return {
          prompt:'电机时间常数 '+motor+' ms，观察到 '+motor*duration+' ms。探头时间常数 '+sensor+' s，从 '+start+' ℃ 向 '+goal+' ℃ 变化。两者服从同一形式的一阶方程。找出进度相同的探头时刻和温度，温度保留两位小数。',
          fields:[
            integer('对应的探头时刻',sensor*duration,'s','先把电机经过的毫秒换成时间常数的个数，再乘探头自己的时间常数。'),
            {label:'探头温度',answer:round(temp,2),unit:'℃',tol:0.005,why:'从初温出发，变化量按终温减初温计算。降温时变化量为负。'}
          ],
          hint:'先求两个对象共有的无量纲横坐标，之后分别还原横轴和纵轴。',
          steps:['相对进度所用的 x = '+motor*duration+' / '+motor+' = '+duration+'。','探头需要 '+duration+' × '+sensor+' = '+sensor*duration+' s。','读数为 '+start+' + ('+goal+' − '+start+') × (1−exp(−'+duration+')) ≈ '+round(temp,2)+' ℃。'],
          remedial:'若温度从 60 ℃ 降到 20 ℃，先不用指数函数。只走完一半变化量时，温度是多少？'
        };
      }
      const altered=n%4===2,stamp=altered?motor*duration/1000:sensor*duration*(n%4===1?0.5:1);
      const equal=stamp===sensor*duration;
      return {
        prompt:'日志甲来自时间常数 '+motor+' ms 的电机，取样在 '+motor*duration+' ms。日志乙来自时间常数 '+sensor+' s 的温度探头，取样在 '+(altered?round(stamp*1000)+' ms':stamp+' s')+'。起始、终止值均已记录且各自不同，服从理想一阶响应。核对两行数据。比值保留四位小数。',
        fields:[
          ratio('探头经过时间与时间常数之比',stamp/sensor,'先把探头的时间和时间常数统一到秒。'),
          choice('这两行可直接比较什么',['相同进度下的归一化响应','同一物理时刻的不同进度','两种对齐条件都不满足'],equal?0:altered?1:2,'检查真实时间是否相同，再独立检查相对进度。'),
          choice('判定依据',['时刻不同，但各自的 t/τ 相同','时刻相同，t/τ 不同','时刻和 t/τ 都不同'],equal?0:altered?1:2,'读数相等和进度一致是两回事，温度与速度不能直接相减。')
        ],
        hint:'写一列经过的秒数，再写一列以各自 τ 为单位的相对时间，分开比对。',
        steps:['电机时刻为 '+round(motor*duration/1000)+' s，t/τ = '+duration+'。','探头时刻为 '+stamp+' s，t/τ ≈ '+round(stamp/sensor,4)+'。',equal?'相同进度下可对比归一化值，须保留各自的真实用时。':altered?'可看同一时刻各自走了多远，不能假定进度一致。':'若要对比同一进度，需取探头第 '+duration*sensor+' s 的数据。'],
        remedial:'把 5 ms 和 5 s 放在同一列，都改用秒，再分别除以 10 ms 和 10 s。'
      };
    }
  };

  lessons['9-6']={
    dayBrief: {
      scene: "两份程序都模拟电机从静止追向满速，满速记为 1，时间常数为 10 ms。每 1 ms 用欧拉法更新一次，回放组在 5 ms 跳过更新，时钟继续走，随后不补算。",
      answer: "漏算后，经过时间只能确定计划步数。若 5 ms 时跳过一次更新，时钟已走完 5 个间隔，程序却只完成 4 步，必须单独记录实际步号。",
      expected: "在 10 ms 对齐三份记录。用正常组速度减去连续解检查近似误差，再用回放组速度减去正常组速度，单独量出漏算造成的偏差。",
      reason: "每次更新保留九成差距。10 ms 时正常组为 1 − 0.9¹⁰ ≈ 0.65132，比连续解高约 0.01920。回放组只完成 9 步，速度约为 0.61258，比正常组低约 0.03874。",
      verify: "只把对齐方式改为「同一完成步数」。查看第 10 步，正常组用时 10 ms，回放组用时 11 ms，两组速度都约为 0.65132，差异体现在多用的 1 ms。"
    },
    skill:'missed-step-replay',name:'漏拍与近似误差分离',
    question:'漏算一步和计算精度差有何区别？',
    scene:'把本周的一阶电机接到第 8 周的调度记录。合成时钟连续运行，电机指令恒为 1，初始速度为 0。两份仿真均沿用前向欧拉，只有一份在指定时刻少调用一次更新。错过后不补算。另存一条同一模型的连续解。',
    goal:'交付可复跑的速度模型。用两种横轴定位首处偏差，分别量出近似误差和漏拍损失。',
    recall:'上次把速度与温度都改用相对时间轴。若程序这次少执行一次，钟表时间和计算步数还能互换吗？',
    prediction:'每 1 ms 计算一次，τ = 10 ms。跳过第 5 ms 的更新，到第 10 ms，哪一项最能确认少执行了一次？',
    options:['日志行数','完成步号和实际时间','末行与连续解的总偏差'],
    controls:[
      {key:'period',label:'每拍间隔 T',unit:'ms',min:0.5,max:4,step:0.5,value:1},
      {key:'tau',label:'时间常数 τ',unit:'ms',min:5,max:20,step:1,value:10},
      {key:'skip',label:'漏掉的计划拍号（0 为不漏）',unit:'拍',min:0,max:10,step:1,value:5},
      {key:'align',label:'对齐方式',options:['同一时刻','同一完成步数'],value:0}
    ],
    fault:{skip:3},
    run({period,tau,skip,align}){
      const a=period/tau;
      let regular=0,replay=0,steps=0;
      // 先生成有时间戳的真实事件顺序。漏拍也写一行，但不能把这一行算作完成了一步。
      const log=sequence(11,tick=>{
        if(tick){
          regular=update(regular,a);
          if(tick!==skip){replay=update(replay,a);steps++}
        }
        const t=tick*period;
        return {t,steps,regular,replay,ref:exact(t,tau)};
      });
      // 以完成步号为键时取首次达到该步号的行，防止漏拍时的重复记录把时刻向后推。
      // 接近目标时速度可能在第六位才有差别。保留小量，避免把舍入造成的 0 当作完全没有漏拍影响。
      const difference=v=>v!==0&&Math.abs(v)<1e-5?Number(v.toPrecision(4)):round(v);
      const rows=sequence(align?10:11,k=>{
        const base=log[k],obs=align?log.find(r=>r.steps===k):base;
        return [align?k:base.t,base.t,obs.t,obs.steps,1,round(base.regular),round(obs.replay),round(base.ref),difference(base.regular-base.ref),difference(obs.replay-base.regular)];
      });
      const check=log[10],ten=log.find(r=>r.steps===10);
      const notice=skip?'第 '+skip+' 拍（'+skip*period+' ms）漏算，':'没有漏算，';
      const note=align?'按完成步号，第 10 步都为 '+round(ten.replay)+'。正常组在 '+check.t+' ms 达到，回放组在 '+ten.t+' ms 达到。':
        '按同一时刻，'+check.t+' ms 时正常组为 '+round(check.regular)+'，回放组完成 '+check.steps+' 步，速度 '+round(check.replay)+'。';
      return {
        columns:[align?'完成步号':'时刻 / ms','正常时刻 / ms','回放时刻 / ms','回放步号','指令','正常欧拉','回放欧拉','连续解（正常时刻）','正常减连续','回放减正常'],
        rows,lines:[line('正常欧拉',rows,5),line('回放欧拉',rows,6),line('连续解（正常时刻）',rows,7)],
        unit:'归一化速度',mark:skip||10,
        verdict:notice+note+'第 10 个计划时刻的近似误差为 '+difference(check.regular-check.ref)+'，漏拍造成的额外速度差为 '+difference(check.replay-check.regular)+'。',
        explain:'正常和回放每执行一次都追上差距的 '+round(a)+'。'+(skip?'第一次少调用时，回放步号停在 '+(skip-1)+'，上一行速度 '+rows[skip-1][6]+' 被保留。':'两份程序的步号始终一致。')+(align?'对齐步号后，两条欧拉曲线重合。对照表中的两个时刻还原了调度影响。':'在同一时刻，用正常欧拉减连续解量出近似偏差，再用回放欧拉减正常欧拉量出调用差异。')
      };
    },
    terms:[
      ['漏拍','定时事件到了，原定的模型更新没有执行。实验设定下一拍只更新一次。','每 2 ms 更新，若只漏第 3 拍，到 8 ms 应完成 3 步。','暂停仿真变量不代表真实电机的惯性也停止了。'],
      ['误差分解','在只改一个条件的两份对照之间分别求差，以免两种误差抵消。','第 10 ms 的回放速度减连续解，可以拆成回放减正常和正常减连续。','总差很小也可能是两个相反的偏差恰好抵消。']
    ],
    principle:'第 k 个计划时刻为 kT，T 是固定间隔，τ 是时间常数，均为正、单位 ms。完成步数 m 只在执行更新后加一，满足 0 ≤ m ≤ k。若初始值为 0、目标固定为 1，欧拉单步留下的差距比例为 p = 1−T/τ，正常速度为 1−pᵏ，回放速度为 1−pᵐ。同一时刻比较可量化少算的影响，同一步号比较可核对算法。若控制指令随反馈改变，必须重放完整的指令序列，不能只比步号。',
    code:'def replay(T=1.0, tau=10.0, skip=5):\n    y, steps = 0.0, 0\n    for k in range(12):\n        if k and k != skip:\n            y += (T / tau) * (1 - y)\n            steps += 1\n        yield k*T, steps, 1, y  # 漏拍也保留时刻和输出\n\nfor row in replay():\n    print(*row)',
    trap:'只拿回放结果和连续模型比较时，两类误差可能互相抵消。若用数组下标代替实际完成步数，漏拍那一行还会被当作成功。',
    next:'交付时保存 T、τ、指令序列、漏拍位置和两份有时间戳的结果。第 10 周先用无漏拍组，引入反馈控制时保持被控对象的更新约定。',
    practice:'先把漏拍设为 0，保留正常日志。再漏掉一拍，不补算，对照时间和步号两张表。改用另一间隔后复跑，检查第一个异常时刻和应达到第十步的时间。',
    variant(track,n){
      const T=select([2,1,3,2,1.5,1,2.5,1],n);
      const tau=select([10,5,12,16,15,8,10,10],n)+12*(Math.floor(n/8)%11);
      const k=6+n%5,miss=1+(3*n+1)%k;
      if(track==='theory'){
        const misses=n%2?[miss,miss===k?2:miss+1]:[miss];
        const steps=k-misses.length;
        return {
          prompt:'初始速度为 0，目标 1，τ 为 '+tau+' ms，步长 '+T+' ms。计划拍号从 1 起算，第 '+misses.sort((a,b)=>a-b).join('、')+' 拍没有调用欧拉更新，之后不补算。求第 '+k*T+' ms（含当拍）完成的步数和速度，速度保留四位小数。',
          fields:[
            integer('实际完成',steps,'步','从已到的计划拍数里扣掉漏算次数，初始行不是一次调用。'),
            ratio('回放速度',1-(1-T/tau)**steps,'倍率由单次执行的步长决定，幂次要用实际调用数。')
          ],
          hint:'让时间每次都前进，只有调用发生时才给计数器加一。',
          steps:['计划 '+k*T+' ÷ '+T+' = '+k+' 次。','少执行 '+misses.length+' 次，完成 '+steps+' 步。','速度为 1 − (1 − '+T+'/'+tau+')^'+steps+' ≈ '+round(1-(1-T/tau)**steps,4)+'。'],
          remedial:'从 0 开始写五行。第 2 拍只写日志，其余照常计算。用手圈出真正执行过的行。'
        };
      }
      const wrong=n%3===1,stepSize=wrong?T/(2*tau):T/tau;
      const regular=1-(1-T/tau)**k,observed=1-(1-stepSize)**k;
      return {
        prompt:'归一化目标 1，初值 0，T = '+T+' ms，τ = '+tau+' ms。日志显示计划第 '+miss+' 拍漏算一次，没有补算。实际第 '+k+' 步速度为 '+round(observed,6)+'。按正常欧拉核对同一步号，允许绝对误差 0.00001。理论速度填四位小数，判定用未舍入值。',
        fields:[
          integer('回放完成第 '+k+' 步的时刻',(k+1)*T,'ms','多等了一个计划间隔。不可直接把完成步号当时间。'),
          ratio('正常程序第 '+k+' 步的速度',regular,'核对同一步号时，两边都要按相同的执行次数计算。'),
          choice('这一行是否仅凭漏算即可解释',['同一步号符合预期，时差符合漏算','同一步号仍超差，需核对更新参数','只看时间变长就能断定计算错误'],wrong?1:0,'时间差异和同一步号下的数值差异各有独立判据。')
        ],
        hint:'先问完成这些调用花了几个定时间隔，再算执行相同次数的正常输出。',
        steps:['漏一次且未补算，第 '+k+' 步要到 '+(k+1)*T+' ms 才完成。','正常参考为 1 − (1 − '+T+'/'+tau+')^'+k+' ≈ '+round(regular,6)+'。','同一步号下绝对差约为 '+round(Math.abs(regular-observed),6)+'。'+(wrong?'已超出容差，查步长、系数和实际输入。':'这一行符合漏算假设，其他行仍要逐条复核。')],
        remedial:'假设有两只计数器，一只在定时中断里加一，另一只在计算函数里加一。漏算时各自发生了什么？'
      };
    }
  };
})();
