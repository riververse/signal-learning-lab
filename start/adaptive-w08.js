/* 第八周 · 合成故障记录。每次只读传入参数，从同一个初态重放。
 * 所有“按时”只对这一段输入成立。实机调度开销、总线争用和掉电原子性留待板测。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const range=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const pick=(key,label,options,value=0)=>({key,label,options,value});
  const numeric=(label,answer,unit,why)=>({label,answer,unit,tol:0,why});
  const choice=(label,answer,options,why)=>({label,answer,options,why});
  const series=(label,rows,index)=>({label,values:rows.map(row=>row[index])});
  const round=x=>Number(x.toFixed(6));
  const ticks=ms=>Math.round(10*ms);

  /** 一格为 0.1 ms，只在任务交替时落一行。先检查计算是否已结束，
   * 再插入同刻到达的采样，避免把完成点之后的抢占记进本任务。 */
  function schedule(work,first,cost,period=2){
    let now=0,left=ticks(work),next=ticks(first);
    if(![work,first,cost,period].every(Number.isFinite)||first<0||ticks(cost)<=0||ticks(cost)>=ticks(period))
      throw RangeError('采样占用必须大于零且小于周期，首次采样不能早于启动。');
    const spans=[];
    while(left>0){
      const sample=now===next,start=now;
      if(sample){
        now+=ticks(cost);
        next+=ticks(period);
      }else{
        const slice=Math.min(next-now,left);
        now+=slice;left-=slice;
      }
      spans.push({start:start/10,end:now/10,sample,used:(ticks(work)-left)/10});
    }
    return {spans,end:now/10,wait:(now-ticks(work))/10};
  }
  const slots=spans=>spans.filter(s=>!s.sample).map(s=>s.start+'～'+s.end).join('、');
  lessons['8-1']={
    dayBrief: {
      scene: "单核控制器在 0 ms 同时启动采样和测速。采样优先，每 2 ms 占用处理器 0.5 ms，测速需执行 3 ms，忽略任务切换耗时。",
      answer: "测速函数入口和出口的计时差包含中途处理中断的时间。例如中断占用 0.5 ms，计时差就比测速自身的执行时间多 0.5 ms。入口前的等待另计。",
      expected: "测速从 0 ms 就绪起计时，最迟应在 4 ms 交付。把采样占用的时间划掉，检查剩余时段能否凑足 3 ms。",
      reason: "测速在 0.5～2 ms 和 2.5～4 ms 各运行 1.5 ms。两次采样共占 1 ms，测速恰好在 4 ms 完成，下一次采样无需计入。",
      verify: "只把测速所需执行时间从 3 ms 改为 3.1 ms。第 4 ms 还差 0.1 ms，此时采样又占用 0.5 ms，交付推迟到 4.6 ms，超期 0.6 ms。"
    },
    skill:'preempt-response',name:'抢占后的交付时刻',
    question:'运行三毫秒为何四毫秒才交付？',
    scene:'第 7 周量过测速函数本身的耗时。现在把它装回单核控制器。测速从 0 ms 就绪，需要占用处理器 3 ms。优先级更高的采样从 0 ms 起每 2 ms 到来一次，每次占用 0.5 ms。忽略切换和其他等待，完成时刻允许等于截止线。',
    goal:'分段复原一次抢占，给出计算实际占用、交付时刻和期限判定。',
    recall:'若只在测速函数入口和出口读计时器，中途遇到一次中断，这两个读数之差包含哪段额外时间？',
    prediction:'若计算比原来多用 0.1 ms，采样照常，完成时刻会推迟多少？',
    options:['0.1 ms','0.5 ms','0.6 ms','1 ms'],
    controls:[
      range('work','测速所需执行时间','ms',0.5,6,0.1,3),
      range('first','首次采样时刻','ms',0,2,0.1,0),
      range('cost','每次采样占用','ms',0.1,1,0.1,0.5),
      range('deadline','从就绪起的时限','ms',1,9,0.1,4)
    ],
    fault:{work:3.1},
    run({work,first,cost,deadline}){
      const {spans,end,wait}=schedule(work,first,cost);
      const rows=[[0,'测速就绪',0,0,0],...spans.map(s=>[s.end,(s.sample?'采样':'测速')+' '+s.start+'～'+s.end,s.used,round(s.end-s.used),s.end])];
      const crossed=rows.findIndex(r=>r[0]>deadline);
      const extended=schedule(round(work+0.1),first,cost);
      return {
        columns:['时刻 / ms','本段 / ms','已执行 / ms','已等待 / ms','已过 / ms'],rows,
        lines:[series('测速累计占用',rows,2),series('从就绪计时',rows,4)],unit:'ms',
        threshold:deadline,mark:crossed<0?rows.length-1:crossed,
        verdict:'测速共执行 '+work+' ms，等待 '+wait+' ms，第 '+end+' ms 交付。'+(end>deadline?'超期 '+round(end-deadline)+' ms。':'按时，还剩 '+round(deadline-end)+' ms。')+'若只多算 0.1 ms，交付推迟 '+round(extended.end-end)+' ms。',
        explain:'把采样段从时间轴划掉，测速能用的片段是 '+slots(spans)+' ms。响应为 '+work+' + '+wait+' = '+end+' ms。若计算再多占 0.1 ms，将在 '+extended.end+' ms 完成，推迟 '+round(extended.end-end)+' ms。'+(extended.wait>wait?'多出的尾段撞上新一次采样。':'这 0.1 ms 没有跨入新一轮采样。')
      };
    },
    terms:[
      ['抢占','高优先级任务就绪时暂停低优先级任务，之后从断处续算。','2 ms 采样到来，若处理 0.5 ms，计算最早在 2.5 ms 恢复。','恢复时若整段重算，这个停顿模型就低估了耗时。'],
      ['响应时间','从具备执行条件到完成交付的整段时间。','1 ms 就绪、3.5 ms 完成，响应为 2.5 ms。','只把各个执行片段加起来会漏掉等待。']
    ],
    principle:'先画高优先级占用的半开区间，再把计算塞进空档。C 表示测速实际占用时间，B 是在它完成前被采样占去的总时长，二者单位均为 ms，且不小于零。从就绪到交付的响应 R = C + B。每次采样占用要短于周期，才有周期性空档。只有在这个双任务模型中，完成前的全部等待都能归给采样。实际还需量调度、资源阻塞和中断嵌套。',
    code:`# Python 3，整数格每格 0.1 ms。空档末刻刚好算完就退出。
now = ready = next_sample = 0
sample_cost, period, left = 5, 20, 30  # 把 30 改成 31 再跑
assert 0 < sample_cost < period
while left > 0:
    if now == next_sample:
        now += sample_cost
        next_sample += period
    else:
        used = min(left, next_sample - now)
        now += used
        left -= used
response = now - ready
print("响应", response / 10, "ms")`,
    trap:'在 4 ms 恰好完成与在 4 ms 还差 0.1 ms，遇到的采样次数可能相差一次。先判剩余工作，再扣下一个采样段。',
    practice:'锁定原时间线，将测速改成 3.1 ms。找出第一次抢占次数增加的位置。保持执行时间，再单独移首次采样时刻，尝试恢复准时交付。',
    next:'第 2 课将每次从就绪到完成的时间填到同一列，保留超期任务的序号，便于反查抢占。',
    variant(track,n){
      const theory=track==='theory',period=theory?2:2.5;
      const first=theory?(n*7+4)%19/10:(n*11+8)%23/10;
      const cost=(3+(n*3+Number(!theory))%6)/10;
      const work=(theory?21+(n*3)%17:34+(n*7)%21)/10;
      const {end,wait,spans}=schedule(work,first,cost,period);
      const limit=round(end+[-0.2,0,0.3,0.1][n%4]),ok=end<=limit;
      return {
        prompt:'单核上计算从 0 ms 就绪，共需执行 '+work+' ms。采样首次在 '+first+' ms 开始，之后每 '+period+' ms 一次，每次抢占 '+cost+' ms。无切换开销，完成与下次采样同时发生时，先交付。'+(theory?'核算实际等待。':'截止时刻 '+limit+' ms，允许相等。'),
        fields:[
          numeric('计算完成时刻',end,'ms','只在采样空档里扣除剩余计算量，算到零就停。'),
          theory?numeric('累计等待',wait,'ms','每段高优先级占用只算一次，不算完成后的下一段。'):
            choice('本次结果',ok?'按时':'超期',['按时','超期','无法判断'],'期限从就绪起算，完成时刻等于截止点也合格。'),
          choice('决定采样干扰次数的条件','采样到来时计算仍未完成',['采样到来时计算仍未完成','统计截止线前所有采样','用计算执行时间整除采样周期'],'最后一个空档未用完时，后续采样不会再拖慢本次交付。')
        ],
        hint:'先标出首次采样及其后每个周期的起点，在空档旁写剩余计算量。',
        steps:['采样占用 '+spans.filter(s=>s.sample).map(s=>s.start+'～'+s.end).join('、')+' ms。','计算占用 '+slots(spans)+' ms，共 '+work+' ms。','等待 '+wait+' ms，完成在 '+end+' ms。'+(theory?'':end+(ok?' ≤ ':' > ')+limit+' ms，'+(ok?'按时。':'超期。'))],
        remedial:'单独画一段 1 ms 空档。分别放入 1 ms 和 1.1 ms 的计算，哪次需要等下个空档？'
      };
    }
  };

  /** 所有响应时间先换成 0.1 ms 整数，避免踩线样本被浮点误差误报。
   * 外部帧号从 1 开始，报告里的缺号与超期号互斥，缺号不进入分母。 */
  function audit(tenths,limit){
    const late=[],missing=[];
    let sum=0,count=0,max=0;
    tenths.forEach((v,i)=>{
      if(v==null){missing.push(i+1);return}
      if(v>limit)late.push(i+1);
      sum+=v;count++;max=Math.max(max,v);
    });
    return {late,missing,mean:count?sum/(count*10):null,max:count?max/10:null,count};
  }
  const fmtList=a=>a.length>7?a.slice(0,5).join('、')+' … 共 '+a.length+' 次':a.join('、')||'无';
  lessons['8-2']={
    dayBrief: {
      scene: "监控任务独立执行 100 次，日志按 1 至 100 编号。第 73 次响应耗时 1.4 ms，另外 99 次各用 0.6 ms，日志没有缺行。",
      answer: "从任务就绪到交付，响应时间包括实际执行和等待两部分。例如测速占用处理器 3 ms，等待采样让出处理器 1 ms，完整响应就需 4 ms。",
      expected: "验收要求 100 条记录齐全，每次响应均不超过 1 ms。除计算整批均值外，还要逐条比较时限，列出超期序号和缺号。",
      reason: "整批平均耗时为 (99 × 0.6 + 1.4) ÷ 100 = 0.608 ms。第 73 次单独用时 1.4 ms，超过时限 0.4 ms，整批未通过验收。",
      verify: "只把普通路径耗时从 0.6 ms 降到 0.4 ms。均值会降至 0.410 ms，第 73 次仍用 1.4 ms，超期次数仍为 1 次。"
    },
    skill:'deadline-outliers',name:'逐帧期限与异常清单',
    question:'平均耗时下降就能接受优化吗？',
    scene:'监控任务独立执行 100 次，从 1 编号。第 73 次从就绪到完成花 1.4 ms，其余各 0.6 ms。验收要求序号完整且每次响应不超过 1 ms。现在有两笔优化预算，一笔给普通路径，一笔给异常路径。',
    goal:'重算平均值和最大值，找全超期与缺失序号，用逐帧约束决定是否保留修改。',
    recall:'昨天的时间线中，哪两类时段相加才是一次完整的响应时间？',
    prediction:'现在只提速普通路径，异常路径保持 1.4 ms，日志完整。怎样处理本次优化？',
    options:['平均下降就保留','仍有超期，退回','先补齐日志再判断'],
    controls:[
      range('ordinary','普通路径耗时','ms',0.1,1.2,0.1,0.6),
      range('special','异常路径耗时','ms',0.3,2,0.1,1.4),
      range('number','异常路径序号','次',1,100,1,73),
      range('deadline','每次时限','ms',0.5,1.5,0.1,1),
      pick('loss','日志缺失',['保留全部','漏记异常路径','漏记普通路径'])
    ],
    fault:{ordinary:0.4,loss:1},
    run({ordinary,special,number,deadline,loss}){
      const times=Array(100).fill(ticks(ordinary));
      times[number-1]=ticks(special);
      if(loss)times[loss===1?number-1:number%100]=null;
      const a=audit(times,ticks(deadline));
      // 每行 10 次，保留组内最大值以及具体坏号，避免稀有峰值被分箱平均抹掉。
      const rows=Array.from({length:10},(_,i)=>{
        const begin=10*i,sub=times.slice(begin,begin+10),g=audit(sub,ticks(deadline));
        const seq=list=>list.map(k=>k+begin).join('、')||'—';
        return [(begin+1)+'～'+(begin+10),round(g.mean),g.max,seq(g.late),seq(g.missing)];
      });
      const first=Math.min(a.late[0]||101,a.missing[0]||101);
      const normalCount=a.count-Number(loss!==1);
      const cause=a.late.length?'有超期，退回修改。':a.missing.length?'缺记录，不能签收，先补测。':'本批各次均合格，可保留这次修改。';
      return {
        columns:['序号段','均值 / ms','最大 / ms','超期号','缺号'],rows,
        lines:[series('每十次实录均值',rows,1),series('每十次最大值',rows,2)],threshold:deadline,unit:'ms',mark:first===101?-1:Math.floor((first-1)/10),
        verdict:'已记录 '+a.count+' 次，均值 '+a.mean.toFixed(3)+' ms，最大 '+a.max+' ms。超期号 '+fmtList(a.late)+'，缺号 '+fmtList(a.missing)+'。'+cause,
        explain:'普通记录有 '+normalCount+' 条。按实录均值计算，('+normalCount+' × '+ordinary+(loss===1?'':' + '+special)+') ÷ '+a.count+' ≈ '+a.mean.toFixed(3)+' ms。'+
          (a.missing.length?'第 '+a.missing[0]+' 次没有耗时，不能用 0 ms 替代。':'已核对 1～100 号。')+
          '逐条比较 '+deadline+' ms 时限，超期 '+a.late.length+' 次。表中每十次一行，展开看具体序号。'
      };
    },
    terms:[
      ['逐帧截止时间','每次任务从就绪开始，各有一条不可借用的时间预算。','上一帧早了 0.4 ms，下一帧仍要在它自己的 1 ms 内完成。','把本帧的超期与另一帧的空闲相抵，掩盖了过时输出。'],
      ['观测最大值','本次有限测试里记录到的最大响应。','100 次中最慢一次是 1.4 ms。','其他输入、中断相位或温度还可能产生更大值，不能据此宣称有最坏上界。']
    ],
    principle:'每次就绪到完成的时间记为 rᵢ，单位 ms，必须非负。N 为实录条数，N > 0 时用求和再除以 N 描述整批平均。逐帧时限 D 也用 ms，超期集合只收 rᵢ > D 的序号，等号允许。缺失项另和预期清单做差集。平均下降只说明实录总和与条数的比值变小，判定整批需要清单完整且超期集合为空。',
    code:`# Python 3，samples 用外部序号映射到实录耗时，整数微秒
budget_us = 1000
samples = {i: 600 for i in range(1, 101)}
samples[73] = 1400  # 再试 1000，并尝试 del samples[73]
missing = set(range(1, 101)) - samples.keys()
late = [i for i, t in samples.items() if t > budget_us]
mean = sum(samples.values()) / len(samples) if samples else None
accept = not missing and not late
print("实录均值 μs", mean, "超期", late, "缺失", sorted(missing), "验收", accept)`,
    trap:'如果刚好漏掉第 73 次，最大值也会变好看。先查序号完整性，再比较两次实录。',
    practice:'先把普通路径降到 0.4 ms，记下超期号。恢复普通路径，再把异常路径压到 1 ms。最后漏掉它，比较三种情况下的验收理由。',
    next:'第 3 课对超期号补上通知、复制和回写时刻。有些窗口要求严格早于截止线，须重新确认等号含义。',
    variant(track,n){
      const theory=track==='theory';
      const base=4+(n*3)%5,deadline=base+2+n%3;
      const at=(n*3+(theory?1:3))%5,slow=deadline+[2,0,1,-1][n%4];
      const values=Array(5).fill(base);
      values[at]=slow;
      const missing=!theory&&n%3===1;
      if(missing)values[(at+2)%5]=null;
      const a=audit(values,deadline),ok=!a.late.length&&!a.missing.length;
      const decision=a.late.length?'超期，退回':ok?'本批通过':'缺记录，补测';
      return {
        prompt:'一批独立任务应有 5 次，编号 1～5。上限 '+deadline/10+' ms，等于上限合格。逐次响应（ms）为 '+values.map(t=>t==null?'缺失':t/10).join('、')+'。'+(theory?'计算实录均值和最慢一次的超额。':'任一超期直接退回，无超期仍要核对缺号。'),
        fields:theory?[
          numeric('实录平均响应',round(a.mean),'ms','先把五个响应相加，除以实际记录数。'),
          numeric('最慢一次超出预算的时间，未超填 0',Math.max(0,slow-deadline)/10,'ms','超额只看最大响应与时限的差，不用均值抵消。')
        ]:[
          numeric('首个超期号，没有填 0',a.late[0]||0,'次','从 1 开始编号，等于上限和缺记录都不能登记为超期。'),
          numeric('缺失条数',a.missing.length,'条','检查每个应有的序号，缺失记录没有可供比较的耗时。'),
          choice('验收结论',decision,['超期，退回','本批通过','缺记录，补测'],'逐帧期限优先，然后检查证据完整性。')
        ],
        hint:'在限值上画一条水平线，逐个点比较。没有记录的序号单列。',
        steps:['到场 '+a.count+' 条，缺号 '+fmtList(a.missing)+'。','实录总和 '+round(a.mean*a.count)+' ms，均值 '+round(a.mean)+' ms，最大 '+a.max+' ms。','上限 '+deadline/10+' ms。超期号 '+fmtList(a.late)+'，最大超额 '+Math.max(0,slow-deadline)/10+' ms。'+decision+'。'],
        remedial:'用 1 ms 预算分别判 0.9、1、1.1 ms，再把第三条划掉。此时能确定哪两条按时？'
      };
    }
  };


  /** 交接窗口从通知算起。只有取得独占副本，且最后一次读取可证明排在回写之前才发布。 */
  function handoff(notify,wait,copy,lease,order){
    const start=ticks(notify)+ticks(wait),end=start+ticks(copy),reclaim=ticks(notify)+ticks(lease);
    const slack=reclaim-end;
    const ok=slack>0||(slack===0&&order===1);
    const reason=slack>0?'复制提前结束':slack<0?'复制已经越界':order===1?'有证据证明先读完':order===2?'已知硬件先写':'同刻先后未知';
    return {start:start/10,end:end/10,reclaim:reclaim/10,slack:slack/10,ok,reason};
  }
  const orderNames=['同刻顺序未知','同刻可证明先读完','同刻确定先写入'];
  lessons['8-3']={
    dayBrief: {
      scene: "直接存储器访问（DMA）硬件在 4 ms 写完甲区，通知任务后转写乙区，8 ms 开始重写甲区。任务收到通知后等 2 ms，再用 1 ms 复制甲区。",
      answer: "同一时刻不能说明读写先后。复制结束与硬件回写同时发生时，只有能证明任务先读完才可交付，否则按可能混入新数据处理，拒收并计数。",
      expected: "任务要把甲区的整帧数据复制到独占副本，再交给测速模块。同刻先后未知时，任务必须在硬件 8 ms 回写之前完成最后一次读取。",
      reason: "任务从 4 + 2 = 6 ms 开始复制，在 7 ms 读完。硬件到 8 ms 才重写甲区，安全余量为 8 − 7 = 1 ms，可交付 1 帧。",
      verify: "只把通知后等待从 2 ms 改为 3 ms。复制结束和回写都在 8 ms，余量降至 0 ms，读写先后未知，交付数应降为 0，拒收数增为 1。"
    },
    skill:'dma-read-ownership',name:'回写边界与缓冲所有权',
    question:'复制结束恰逢下一次回写，能提交吗？',
    scene:'直接存储器访问（DMA）在第 4 ms 写好甲区，发出帧 1 的通知后转写乙区，第 8 ms 起回写甲区。任务等 2 ms，再用 1 ms 把甲区复制到独占副本。后续测速只用副本。假定等待和复制时间是可保证的值，回写时间固定。',
    goal:'查出甲区最后一次读取与回写的顺序，给出安全余量、是否发布及拒收代价。',
    recall:'上节在时限处允许等号。把截止事件换成另一个写入者开始改内存，原来那个等号还够用吗？',
    prediction:'任务收到通知后等 2 ms 才开始复制，复制结束距离硬件回写还剩多久？',
    options:['提前 1 ms','恰好同刻','晚了 1 ms'],
    controls:[
      range('wait','通知后等待','ms',0,5,0.1,2),
      range('copy','复制耗时','ms',0.1,3,0.1,1),
      range('lease','通知到回写的间隔','ms',1,6,0.1,4),
      pick('order','读完与回写同刻的保证',orderNames)
    ],
    fault:{wait:3,copy:1,lease:4,order:0},
    run({wait,copy,lease,order}){
      const result=handoff(4,wait,copy,lease,order);
      const {start,end,reclaim,slack,ok,reason}=result;
      // 拒收时保留计划读区间作为反例。并不实际访问可能由硬件持有的内存。
      const events=[{t:4,name:'通知',rank:0},{t:start,name:'预计起读',rank:1},
        {t:end,name:'预计读完',rank:order===1?2:4},{t:reclaim,name:'硬件回写',rank:3}]
        .sort((a,b)=>a.t-b.t||a.rank-b.rank);
      const times=[...new Set(events.map(e=>e.t))];
      const rows=times.map(t=>{
        const names=events.filter(e=>e.t===t).map(e=>e.name);
        const sep=(t===end&&slack===0&&order===0)?'／':' → ';
        const owner=t<reclaim?'任务可读':t===end&&slack===0&&order===0?'交接顺序未知':'硬件接管';
        return [t,names.join(sep),owner,round(Math.max(0,reclaim-t)),round(Math.max(0,end-t))];
      });
      return {
        columns:['时刻 / ms','事件','甲区归属','距回写 / ms','距计划读完 / ms'],rows,
        lines:[series('到回写的剩余时间',rows,3),series('到读完的剩余时间',rows,4)],unit:'ms',
        mark:times.indexOf(Math.min(end,reclaim)),
        verdict:'计划从 '+start+' ms 读到 '+end+' ms，回写在 '+reclaim+' ms。余量 '+slack+' ms。'+reason+'，'+(ok?'交付 1 帧，拒收 0 帧。':'交付 0 帧，拒收 1 帧。'),
        explain:'4 + '+wait+' + '+copy+' = '+end+' ms。回写时刻减去读完时刻，得到 '+reclaim+' − '+end+' = '+slack+' ms。'+
          (slack===0?'同刻只能按已有的交接保证裁决。'+orderNames[order]+'。':'这里两点时刻不同，同刻约定不改变结论。')+
          (ok?'交付后甲区可以改写，测速仍读独占副本。':'表中列出若强行读会遇到的冲突。保守方案不发这份值，记一次缺失。')
      };
    },
    terms:[
      ['缓冲所有权','约定一个时间段内谁可写、谁可读同一块内存。','4～8 ms 甲区供任务读，8 ms 起硬件重新写。','通知到了只说明前一次写入结束，无法阻止下一次回写。'],
      ['快照','把本帧复制到接下来不被覆盖的独立存储区。','512 字节若要在 1 ms 内拷完，有效复制速率至少 512000 字节/秒。','保存地址不保存内容，复制本身跨过回写点也可能混帧。']
    ],
    principle:'中断只传递地址、帧号和完成时刻。任务在实时操作系统调度下实际得到处理器，再读完整块数据。设 L 为从通知到回写的可用时长，W 为通知后等待，C 为读取到独占区的用时，均以 ms 计，L、C 为正且 W 非负。余量 S = L − W − C。S 大于零才能证明时间上分离。S 为零时要看最后一次读取是否已完成且有顺序保证。实机上还要核对缓存一致性、总线争用和计时误差。',
    code:`# Python 3，单位 μs。仅判时间预算，不实际读取内存。
def admissible(wait, copy, lease, read_first_guaranteed=False):
    # wait 和 copy 取可保证的上界，lease 取最早回写间隔
    slack = lease - wait - copy
    return slack > 0 or (slack == 0 and read_first_guaranteed)

for wait in (2900, 3000, 3100):
    print(wait, "μs", "允许" if admissible(wait, 1000, 4000) else "拒收")`,
    trap:'任务优先级再高，也未必能阻止 DMA 写入。仅凭时间戳相同就假定先读完，会把不确定的顺序当成保证。',
    practice:'将等待读数依次调为 2.9、3、3.1 ms，确认哪一条会受同刻约定影响。再提前 0.2 ms 回写，检验原方案。',
    next:'第 4 课把一次拒收记成一拍无新帧。第 12 周还要区分明确拒收与用错帧号交付。',
    variant(track,n){
      const theory=track==='theory';
      const notify=theory?2+n%13:7+n%17;
      const lease=(25+((7*n+Number(theory))%21))/10;
      const copy=(5+(3*n)%12)/10;
      const offset=(theory?[2,0,-3,1]:[0,1,-2,0,0])[n%(theory?4:5)];
      const wait=round(lease-copy+offset/10);
      const order=theory?0:[0,0,1,1,2][n%5];
      const r=handoff(notify,wait,copy,lease,order);
      return {
        prompt:'第 '+notify+' ms 通知，任务等待 '+wait+' ms，再用 '+copy+' ms 读取。第 '+r.reclaim+' ms 硬件回写。'+orderNames[order]+'，无其他开销。'+(theory?'计算计划读完时刻与有符号余量。':'若无法证明完整读取则拒收，不允许发旧值。'),
        fields:theory?[
          numeric('预计读完时刻',r.end,'ms','读完时刻要从通知的绝对时刻开始加等待与复制两段。'),
          numeric('安全余量，允许负数',r.slack,'ms','先写回写时刻，再减去读完时刻。越界时保留负号。')
        ]:[
          choice('处理',r.ok?'发布快照':'拒收并计数',['发布快照','拒收并计数','重复提交旧值'],'先比较最后一次读取和下一次写入，同刻需要额外证据。'),
          choice('判定依据',r.reason,['复制提前结束','复制已经越界','有证据证明先读完','已知硬件先写','同刻先后未知'],'仅当余量恰为零时才需要查看同刻约定。'),
          numeric('本次拒收代价',Number(!r.ok),'帧','本题只有一次交付机会，记录拒收时不要同时登记一次交付。')
        ],
        hint:'先给通知、开始读、读完、回写各画一根竖线。重合的两根需要看额外条件。',
        steps:['从 '+notify+' ms 等待到 '+r.start+' ms，再复制 '+copy+' ms，预计 '+r.end+' ms 完成。','回写余量为 '+r.reclaim+' − '+r.end+' = '+r.slack+' ms。',r.reason+'。'+(r.ok?'按本题的交接保证发布快照，拒收 0 帧。':'拒收 1 帧，同时保留冲突时间。')],
        remedial:'把回写画在 6 ms，读完分别放到 5.9 ms 和 6.1 ms。先看两边，再把两点移到同一刻。'
      };
    }
  };


  /** 定时器按固定节拍输入事件。缺、坏、重复都占一拍且不能刷新位置。
   * 计数先更新，再决定这一拍输出是否有效。恢复期间的一次坏帧立即终止连续段。 */
  function recover(sequence,timeout,need){
    let valid=true,bad=0,good=0,firstLoss=-1,firstBack=-1;
    const rows=[[0,'初始好帧',0,0,'正常','有效']];
    sequence.forEach((event,i)=>{
      const k=i+1;
      if(event==='好'){
        bad=0;
        if(valid)good=0;
        else if(++good>=need){
          valid=true;
          if(firstBack<0)firstBack=k;
        }
      }else{
        good=0;
        if(++bad>=timeout){
          valid=false;
          if(firstLoss<0)firstLoss=k;
        }
      }
      rows.push([k,event,bad,good,valid?'正常':good?'恢复观察':'超时',valid?'有效':'无效']);
    });
    return {rows,firstLoss,firstBack,valid};
  }
  const faultNames=['无插入','坏','重复','缺'];
  lessons['8-4']={
    dayBrief: {
      scene: "接收器在 0 ms 输出正常。定时器每 1 ms 检查一次新帧，每次检查算一拍。起初连续缺 3 帧，随后每拍都收到合法新帧。",
      answer: "通知只能说明硬件发出了接收事件。若复制时原缓冲区可能已被重写，任务就无法确认副本完整，拒收后本拍应计为没有可用新帧。",
      expected: "接收器连续 3 拍没有可用新帧就撤销输出有效标志。失效后必须连续收到 2 帧合法新数据才能恢复，期间出现坏帧要重新计数。",
      reason: "前 3 拍都缺帧，输出在 3 ms 失效。第 4、5 拍连续收到好帧，输出在 5 ms 恢复，从失效到恢复经过 5 − 3 = 2 ms。",
      verify: "只把“在好帧序列中插入”改为“坏”。第 5 拍坏帧将恢复计数从 1 清零，第 6、7 拍才连续收到好帧，恢复时刻从 5 ms 推迟到 7 ms。"
    },
    skill:'recovery-streak',name:'连续好帧与状态恢复',
    question:'好一帧就能恢复正常吗？',
    scene:'第 0 ms 输出正常。定时器每 1 ms 检查一次，连续 3 拍没有可用新帧就令输出无效，随后连续 2 拍收到合法新帧才恢复。上节的拒收也算无可用新帧。暂不引入其他故障判据。',
    goal:'复原失效和恢复时刻，验证坏帧、重复帧能否打断好帧计数。',
    recall:'复制因回写边界不明而拒收时，接收通知完整，为什么还要在本拍记录一次无可用新帧？',
    prediction:'第 1 拍起依次为缺、缺、缺、好、好、好。第几拍首次恢复？',
    options:['第 4 拍','第 5 拍','第 6 拍','未恢复'],
    controls:[
      range('miss','起始连续缺帧','拍',1,5,1,3),
      range('timeout','失效门槛','拍',1,5,1,3),
      range('need','恢复所需连续好帧','拍',1,5,1,2),
      pick('fault','在好帧序列中插入',faultNames),
      range('after','插入前已有好帧','拍',1,5,1,1)
    ],
    fault:{fault:1,after:1},
    run({miss,timeout,need,fault,after}){
      const seq=[...Array(miss).fill('缺'),...Array(after).fill('好'),...(fault?[faultNames[fault]]:[]),...Array(5).fill('好')];
      const {rows,firstLoss,firstBack}=recover(seq,timeout,need);
      const injected=miss+after+1;
      const changes=rows.filter((r,i)=>i&&r[5]!==rows[i-1][5]).map(r=>r[0]+' ms '+r[5]);
      const effect=fault?'在第 '+injected+' 拍插入“'+faultNames[fault]+'”，连续恢复计数由 '+rows[injected-1][3]+' 变为 '+rows[injected][3]+'，此时'+rows[injected][4]+'。':'在前 '+after+' 拍好帧之后没有插入故障。';
      return {
        columns:['时刻 / ms','输入','连续异常 / 拍','恢复好帧 / 拍','状态','输出'],rows,
        lines:[series('连续异常',rows,2),series('恢复好帧',rows,3),{label:'恢复门槛',values:rows.map(()=>need)}],
        unit:'拍',mark:fault?injected:firstLoss,
        verdict:(changes.length?changes.join(' → ')+'。':'全程未触发超时。')+
          (firstLoss<0?'连续异常未满 '+timeout+' 拍。':'首次检出到首次恢复经历 '+(firstBack-firstLoss)+' 拍。'),
        explain:'前 '+miss+' 拍缺帧，失效门槛 '+timeout+' 拍，'+(miss>=timeout?'第 '+timeout+' 拍令输出无效。':'初段仍保留有效标记。')+
          effect+'恢复需要连续 '+need+' 帧。恢复当拍显示达到门槛的计数，恢复后的正常拍不再累计。这里的有效标记只描述失联状态，使用缓存还需另验数据年龄。'
      };
    },
    terms:[
      ['恢复观察','通信重现后暂不立即恢复输出，继续观察有没有足够长的健康段。','周期 1 ms，要求连续 3 次，则第一帧到第三帧相隔 2 ms。','超时到第三帧的时间还包括等待第一帧的时长。'],
      ['连续计数','只保留紧挨当前一拍的同类输入个数。','1 ms 一拍，“好、坏、好”末尾连续好帧只有 1 拍。','删掉坏帧再数好帧会把不连续的两段缝在一起。']
    ],
    principle:'先看是否按时、有新序号且内容有效，再更新状态。D 和 H 分别为正整数的失效与恢复门槛，单位都是拍。处于正常时，连续异常满 D 拍就撤销有效标志。在无效状态，只有连续新帧满 H 拍才恢复，任何一次异常都清空恢复计数。若检测周期为 T ms，首次恢复距失效经过的时间等于两者拍号之差乘 T。定时器独立于消息到达运行，即使完全无消息也要推进。',
    code:`# Python 3。每个节拍输入一次，缺帧也必须走一拍。
D, H, valid = 3, 2, True
good = bad = 0
for tick, event in enumerate("缺缺缺好坏好好", 1):
    fresh = event == "好"  # 实机还要检查内容、年龄及序号
    bad = 0 if fresh else bad + 1
    if valid:
        good = 0
        valid = bad < D
    else:
        good = good + 1 if fresh else 0
        valid = good >= H
    print(tick, event, "连续异常", bad, "恢复计数", good, "有效", valid)`,
    trap:'累计好帧只回答“总共收到几帧”。故障后的恢复门槛关心这一刻之前连续稳定了多久。',
    practice:'先重放缺 3 帧后的恢复，再在第一帧和第二帧好数据中间插入重复帧。锁住这组输入，单独改变恢复门槛，比较首次恢复时刻。',
    next:'下一课在合法新帧判据中补上事务编号。序号重复和旧确认迟到都不能当作本次成功。',
    variant(track,n){
      const theory=track==='theory',D=2+n%3,H=2+(n*7+Number(theory))%3;
      const gap=D+(n%2),before=1+n%(H-1),noise=faultNames[1+(n*5)%3],dt=1+Math.floor(n/3)%4;
      const seq=[...Array(gap).fill('缺'),...Array(before).fill('好'),noise,...Array(H).fill('好')];
      const {rows,firstLoss,firstBack}=recover(seq,D,H),badAt=gap+before+1;
      return {
        prompt:'第 0 拍正常，之后每 '+dt+' ms 一拍。连续异常 '+D+' 拍失效，连续好帧 '+H+' 拍恢复。缺、坏、重复均为异常。第 1 拍起依次为 '+seq.join('、')+'。'+(theory?'分别给出两个状态变化的绝对时刻。':'审计第 '+badAt+' 拍处理后和后一拍的状态。'),
        fields:theory?[
          numeric('首次失效时刻',firstLoss*dt,'ms','从第 1 拍开始连续计缺帧，达到门槛的当拍就撤销标记。'),
          numeric('首次恢复时刻',firstBack*dt,'ms','找最后一次异常后的连续好帧段，绝对拍号要乘检查周期。')
        ]:[
          numeric('第 '+badAt+' 拍后恢复计数',rows[badAt][3],'拍','恢复途中任何无效输入都打断连续好帧。'),
          choice('下一拍的状态',rows[badAt+1][4],['正常','超时','恢复观察'],'下一拍只累计到一帧，先与此次恢复门槛比对。'),
          numeric('失效到恢复持续时间',(firstBack-firstLoss)*dt,'ms','用恢复拍号减去失效拍号再乘周期，起点不重复计一拍。')
        ],
        hint:'给每个事件编号。在异常帧下画竖线，只读竖线后连续的好帧。',
        steps:['前 '+gap+' 拍无新帧，第 '+firstLoss+' 拍即 '+firstLoss*dt+' ms 失效。','第 '+badAt+' 拍输入“'+noise+'”。第 '+(gap+1)+' 拍起的恢复计数为 '+rows.slice(gap+1).map(r=>r[3]).join('、')+'。','第 '+firstBack+' 拍达到 '+H+' 帧，时刻 '+firstBack*dt+' ms，共中断 '+(firstBack-firstLoss)*dt+' ms。'],
        remedial:'假设已超时，依次写下好、重复、好三拍。把“累计收到”和“连续收到”各写一行再比较。'
      };
    }
  };


  // 旧轮迟到、新轮成功、超时按时刻排序。同一刻先超时，再发送，再处理旧确认和新确认。
  // “来源”是离线回放的真值。待测规则仅使用等待状态、编号及可选的轮次标记。
  const checks=['仅看成功标志','核对编号','核对编号和轮次'];
  function replay({send,late,delay,reuse,rule,token=1}){
    const open=ticks(send),close=open+20;
    const b=reuse?token:token+1;
    const events=[
      [0,'发 A · 编号 '+token],[20,'A 超时'],[open,'发 B · 编号 '+b],
      [close,'B 截止'],[ticks(late),'A 的确认 '+token],[open+ticks(delay),'B 的确认 '+b]
    ].map(([t,label],type)=>({t,type,label}));
    const rank=[1,0,1,0,2,3];
    events.sort((a,b)=>a.t-b.t||rank[a.type]-rank[b.type]);
    let waiting=false,actual=0,credited=0,failedAt=-1,acceptedAt=null;
    const rows=events.map(({t,type,label},idx)=>{
      let note='';
      if(type===0)note='等 A';
      if(type===1)note='停止等 A';
      if(type===2){waiting=true;note='等 B'}
      if(type===3){
        note=waiting?'B 超时':'B 已结案';
        waiting=false;
      }
      if(type>=4){
        const stale=type===4;
        if(!stale&&t<close)actual=1;
        if(!waiting)note='无在途 B，忽略';
        else if(stale&&(rule===2||rule===1&&token!==b))note='旧确认，继续等 B';
        else{
          if(stale)failedAt=idx;
          waiting=false;credited=1;acceptedAt=t/10;
          note=stale?'误收为 B 的成功':'确认 B 成功';
        }
      }
      return [t/10,label,note,credited,actual];
    });
    return {rows,failedAt,acceptedAt,close:close/10,b};
  }
  lessons['8-5']={
    dayBrief: {
      scene: "电脑在 0 ms 发出编号 1 的请求 A，等 2 ms 超时，3 ms 发出编号 2 的请求 B。两次都只等 2 ms，A 和 B 的确认分别在 4 ms 和 4.5 ms 到达。",
      answer: "还要确认应答属于正在等待的请求。先核对请求编号，若旧应答可能在编号复用后到达，还要核对双方传送的轮次或推迟编号复用。",
      expected: "电脑应在 3 ms 发出请求 B 后开始等候，5 ms 截止，不含截止时刻。仅当应答编号与 B 一致时，才能按默认规则确认 B 的通信完成。",
      reason: "4 ms 到达的确认编号为 1，来自请求 A，电脑继续等候。B 的确认编号为 2，在 3 + 1.5 = 4.5 ms 到达，距离截止还剩 0.5 ms。",
      verify: "只把编号分配改为“回绕后复用旧号”。B 也使用编号 1，电脑会在 4 ms 把 A 的旧确认算给 B，比 B 自身的确认早 0.5 ms。"
    },
    skill:'reply-correlation',name:'迟到确认的归属',
    question:'上一笔确认迟到了，会替谁完成事务？',
    scene:'电脑在 0 ms 发出写参数请求 A，2 ms 等待超时。3 ms 发出下一次尝试 B，仍只等 2 ms。4 ms 收到 A 的成功确认，4.5 ms 才收到 B 的。两次尝试分别编号 1、2，发送端只允许一笔在途。这次只核对哪笔通信完成，参数是否实际写入另查。',
    goal:'找出第一次错误配对，改变应答顺序和编号复用条件，验证修复是否仍然成立。',
    recall:'消息内容合法、到达及时，还缺什么才能把它算成本次请求的结果？',
    prediction:'接收端处于等待状态时，要求确认编号与当前请求一致，会在什么时候把 B 记为成功？',
    options:['第 4 ms','第 4.5 ms','B 超时'],
    controls:[
      pick('rule','结案规则',checks,1),
      range('late','旧确认到达时刻','ms',2,8,0.1,4),
      range('send','重试 B 发出时刻','ms',2.1,5,0.1,3),
      range('delay','B 自身应答耗时','ms',0.2,2.5,0.1,1.5),
      pick('reuse','编号分配',['换新编号','回绕后复用旧号'])
    ],
    fault:{reuse:1},
    run(p){
      const {rows,failedAt,acceptedAt,close,b}=replay(p);
      const arrival=round(p.send+p.delay);
      const result=failedAt>=0?'在 '+acceptedAt+' ms 把旧确认误配给 B。':acceptedAt==null?'B 超时，没有误收。':'在 '+acceptedAt+' ms 收到 B 自己的确认，配对正确。';
      const inside=p.late>=p.send&&p.late<close&&p.late<=arrival;
      return {
        columns:['时刻 / ms','事件','处理结果','程序称 B 成功','B 自身已按时应答'],rows,
        lines:[series('程序报告',rows,3),series('按来源复核',rows,4)],unit:'标志（0 或 1）',mark:failedAt>=0?failedAt:rows.findIndex(r=>r[2]==='确认 B 成功'||r[2]==='B 超时'),
        verdict:'B 编号 '+b+'，'+checks[p.rule]+'。'+result,
        explain:'有效窗口为 ['+p.send+', '+close+') ms，B 自身的确认到达时刻为 '+p.send+' + '+p.delay+' = '+arrival+' ms。'+
          (inside?'旧确认在等待 B 时先到。'+(failedAt>=0?'它在本规则下也被放行，后续正确确认无法抹掉这次错误。':'规则识别出旧确认，没有关闭 B。'):'旧确认到来时不在等待 B，这次无法检验归属规则能否挡住迟到消息。')+
          '同刻按截止、发送、旧确认、新确认排序。图上 1 表示已经确认，0 表示尚未确认或超时。'
      };
    },
    terms:[
      ['事务','这里把一笔请求和属于它的结果配成一对。','3 ms 发出编号 2，4.5 ms 收到同轮编号 2，往返 1.5 ms。','超时只说明本地未等到确认，无法断定设备没有写入。'],
      ['编号回绕','有限编号耗尽后重新分配，旧消息可能和新请求同号。','每 1 ms 发一笔且只有 4 个编号，则同号可在 4 ms 后重现。','仅在本地加轮次、应答不带轮次，无法据此分开两个同号回复。']
    ],
    principle:'令 s 为 B 的发出时刻，T 为正的等待时长，t 为消息到达时刻，单位均为 ms。先要求仍在等待且 s ≤ t < s + T。然后核对收到的编号与在途编号，若旧消息寿命覆盖了编号复用周期，还须核对双方都传送的轮次并确保这对标识在消息存活期内唯一。不能修改协议时，需有旧消息寿命上界并延后复用。模拟按来源标记真值，正式判断不能偷看这个标记。',
    code:`# Python 3。B 已发出，旧轮与新轮复用编号 1。
pending = (2, 1)  # 轮次和编号
deadline = 5000   # μs
waiting = True
for now, ack in [(4000, (1, 1)), (4500, (2, 1))]:
    if waiting and now >= deadline:
        waiting = False
    if waiting and ack == pending:  # 试着只比较 ack[1] 与 pending[1]
        waiting = False
        print("B 成功", now, "μs")`,
    trap:'两条曲线最后都到 1，程序也可能提前误判。按事件逐条检查第一次分叉，不能只比终态。带轮次只解决配对，重复写的副作用还要单独处理。',
    practice:'切换成核对编号，重放原例。再只改编号分配为回绕，找到第一次分叉。保留同一顺序，再改成核对编号和轮次。',
    next:'周末让确认在提交成功后丢失，重启读回版本。区分本地等待超时与对端保存失败。',
    variant(track,n){
      const theory=track==='theory';
      const send=(26+(n*3)%24)/10;
      const offset=(theory?[6,-1,20,10]:[8,0,3,16,22])[n%(theory?4:5)];
      const late=round(send+offset/10),delay=(12+n%3)/10;
      const token=3+n%11,reuse=theory?n%2:[1,0,1,1,0][n%5],rule=theory?0:[1,1,2,1,0][n%5];
      const {rows,failedAt,acceptedAt,b,close}=replay({send,late,delay,reuse,rule,token});
      const effective=rows.findIndex(r=>r[1].startsWith('A 的确认'));
      const action=rows[effective][2];
      return {
        prompt:'A（编号 '+token+'）在 2 ms 已超时。B（编号 '+b+'，新轮次）在 '+send+' ms 发出，只等 2 ms。旧确认在 '+late+' ms 到达，B 自己的确认在发出后 '+delay+' ms 到达，均成功。按“'+checks[rule]+'”处理。同刻依次处理超时、发送、旧确认、新确认。'+(theory?'重放到旧确认到达时。':'审计程序何时报告 B 成功。'),
        fields:theory?[
          numeric('B 等待截止时刻',close,'ms','把 B 的发送时刻加等待时长。A 的时间不改变 B 的预算。'),
          choice('旧确认到达的处置',action,['无在途 B，忽略','误收为 B 的成功','旧确认，继续等 B'],'在时间轴上先检查是否仍在等 B，再按当前规则处置。'),
          choice('结论依据',failedAt>=0?'正在等待且没有核对归属':'旧确认到达时 B 未发出或已结案',['正在等待且没有核对归属','旧确认到达时 B 未发出或已结案','成功消息一定属于最新请求'],'先检查发送与截止时刻，再看真正的 B 确认是否已经到达。')
        ]:[
          numeric('程序首次报告 B 成功的时刻',acceptedAt,'ms','按到达顺序找首个在等待窗口内、能通过当前规则的确认。'),
          choice('第一次误通过',failedAt>=0?'处理 A 的旧确认时':'本例无误通过',['处理 A 的旧确认时','处理 B 自己的确认时','本例无误通过'],'把消息的真实来源与规则是否放行分开。'),
          choice('若两轮同号且旧确认先到，如何在接收时分开','双方传递并比对未复用的轮次',['再比较相同编号','收到任意成功就结束','双方传递并比对未复用的轮次'],'同号时，单凭编号或本地计数器无法区分两份成功消息。')
        ],
        hint:'按时间给 A 确认和 B 确认排序，每处理一条就更新“是否还在等待”。',
        steps:['B 的有效等待窗口为 ['+send+', '+close+') ms。','旧确认 '+late+' ms，B 的确认 '+round(send+delay)+' ms。处理旧确认时，'+action+'。','程序报告成功在 '+acceptedAt+' ms。'+(failedAt>=0?'此时来源为 A，发生误通过。':'此时来源为 B。若同号迟到，需能核对消息轮次。')],
        remedial:'在纸上只保留发 B、旧确认、B 确认三件事。先让旧确认提前到发 B 之前，再把它放回等待窗口。'
      };
    }
  };


  /** 两个逻辑槽的启动检查。演示只模拟完整一步之间的停电，无版本回绕。
   * 两槽都无效时返回空状态，避免把一个看似合理的默认增益伪装成读回值。 */
  function boot(old,next){
    const inspect=x=>!x||x.check==null?'不完整':!x.done?'未提交':x.version+x.gain!==x.check?'校验失败':'合格';
    const a=inspect(old),b=inspect(next);
    const chosen=b==='合格'&&(a!=='合格'||next.version>old.version)?next:a==='合格'?old:null;
    return {a,b,chosen};
  }
  const faults=['无损坏','仅旧版损坏','仅新版损坏','两份都损坏'];
  const points=['写新内容前','写内容后','写校验后','提交后，确认前','发出确认后'];
  function copies(v,low,high,point,damage){
    const old={version:v,gain:low,check:v+low,done:true};
    const next=point?{version:v+1,gain:high,check:point>=2?v+1+high:null,done:point>=3}:null;
    // 仅在所选断点之后改变增益。保持原校验值不变，便于区分“未完成”和“提交后损坏”。
    if(damage&1)old.gain+=7;
    if(next&&(damage&2))next.gain+=2;
    return {old,next,...boot(old,next)};
  }
  const record=x=>x?[x.version,x.gain,x.check??'空',Number(x.done)].join(' / '):'空槽';
  lessons['8-6']={
    dayBrief: {
      scene: "测速模块的甲槽保留版本 6，增益为 2 倍。乙槽写入版本 7 和 3 倍增益，写完校验值、尚未提交时断电，两槽均无损坏，重启后输入 4 个计数。",
      answer: "电脑超时只能说明没等到确认。设备可能已经提交新版，也可能仍用旧版。需重启后独立读回所选版本和增益，再用已知输入复核输出。",
      expected: "重启时先检查内容是否完整、提交标志是否置位、校验值是否等于版本号加增益，再从合格副本中选版本号最大的记录。两槽均无效时停止计算。",
      reason: "乙槽校验值为 7 + 3 = 10，但提交标志仍为零。甲槽已提交，校验值为 6 + 2 = 8，重启选版本 6，输出 4 × 2 = 8 个计数。",
      verify: "只把断电时刻改为“提交后，确认前”。电脑仍收不到确认，但乙槽已提交，重启选择版本 7，输出 4 × 3 = 12 个计数，比原来多 4 个。"
    },
    skill:'restart-replay',name:'逐断点恢复与证据交付',
    question:'写到一半掉电，重启会读到哪版？',
    scene:'本周将测速模块的增益从 2 改成 3。甲槽保留版本 6，乙槽初始为空。依次写入新版 7 的内容、校验值、提交标志，再向电脑发送确认。校验值暂用版本与增益之和。每次中断只发生在完整步骤之间，模拟输入为 4 个计数。',
    goal:'在各断点重启读回，核对无效状态和合法版本，连同调度时间线、故障序列与恢复判据一起交付。',
    recall:'写入确认丢失时，只靠发送端的超时记录能确认板上存的是哪版吗？还缺哪项独立证据？',
    prediction:'乙槽已写内容和正确校验，提交标志仍为零，此刻断电重启会选哪个增益？',
    options:['2 倍','3 倍','没有可用参数'],
    controls:[
      pick('point','断电时刻',points,2),
      pick('damage','断电后注入增益损坏',faults),
      pick('loss','通信链路',['正常','中断，确认丢失']),
      range('gain','乙槽目标增益','倍',1,8,1,3),
      range('input','复测原始计数','计数',1,20,1,4)
    ],
    fault:{point:3,damage:3,loss:1},
    run({point,damage,loss,gain,input}){
      // 每个写入点都给出“如果现在重启”的可选版本，随后只对当前断点注入故障。
      const rows=[];
      const add=(event,state)=>{
        const {a,b,chosen}=state;
        rows.push([rows.length,event,a,b,chosen?chosen.version:'无',chosen?input*chosen.gain:'无效']);
      };
      for(let i=0;i<=point;i++)add(points[i],copies(6,2,gain,i,0));
      const clean=copies(6,2,gain,point,0),state=copies(6,2,gain,point,damage);
      const {a,b,chosen}=state,ack=point===4&&!loss;
      add('断电 · '+(ack?'已确认':'无确认'),clean);
      add('重启 · '+faults[damage],state);
      const other=copies(6,2,gain,point,damage);
      add('同条件复跑',other);
      const value=chosen?'读回版本 '+chosen.version+'，输出 '+input+' × '+chosen.gain+' = '+(input*chosen.gain)+' 计数。':'两槽均不可用，报告配置无效，停止计算。';
      return {
        columns:['步骤','事件','甲槽','乙槽','可选版本','若重启输出 / 计数'],rows,
        lines:[{label:'可用输出',values:rows.map(r=>r[5]==='无效'?null:r[5])},{label:'目标输出',values:rows.map(()=>input*gain)}],unit:'计数',
        mark:damage?rows.length-2:point+1,
        verdict:points[point]+'断电，电脑'+(ack?'已收到确认。':'未收到确认。')+value,
        explain:'按版本 / 增益 / 校验 / 提交标志记录。甲 '+record(state.old)+'，'+a+'。乙 '+record(state.next)+'，'+b+'。'+
          (chosen?'只在合格副本中选版本较大者。':'两份均不能提供输出，图中空白表示无效。')+
          '本轮复跑使用相同断点和同一损坏方式。'+(point===4?'已发出的应答即使丢失，也不会改写两个槽。':'断电时确认还未发出，通信开关不改变此条件。')+
          (point===0&&(damage&2)?'乙为空，指定的乙槽增益损坏无从注入。':'')
      };
    },
    terms:[
      ['提交标志','写入流程最后才允许置位的可用标记。','增益 3 倍的内容和校验都已写完，但最后一次写入还没有执行。','有标志的记录仍可能在存放期间损坏，需再次验算。'],
      ['断点恢复测试','在不同更新边界切断流程，再独立读取持久状态。','先按每步 1 ms 模拟，在第 2 ms 校验刚写完时重启。','模拟步长不代表闪存实际写入时长，单步内部的撕裂写还要另测。']
    ],
    principle:'一个副本由非负整数版本 v、无量纲增益 g、校验值 c 和提交位 f 组成。题设要求字段齐全、f = 1 且 c = v + g。先筛掉不合格项，再取较大版本。输入 x 为计数，输出 y = g × x。相加校验仅为示教，例如版本加 1 且增益减 1 会保持总和不变。本模型不包含版本回绕、写缓存未落盘、单次写入中途掉电或实际存储介质故障概率。',
    code:`# Python 3，演示两个槽的恢复函数。整套文件测试见本周复跑包。
from collections import namedtuple
Slot = namedtuple("Slot", "version gain check done")
old, new = Slot(6, 2, 8, True), Slot(7, 3, 10, False)

def restore(slots):
    ready = [r for r in slots if r and r.done and
             r.check == r.version + r.gain]
    return max(ready, key=lambda r: r.version, default=None)

active = restore([old, new])
print("输出", active.gain * 4 if active is not None else "无效")`,
    trap:'先按版本选最新再单独判校验，会在新槽损坏时漏掉旧槽。还要检查两槽都不可用时，下游是否误把空值当成零速。',
    practice:'先固定输入，依次复跑五个断点，存下版本与输出。再让确认丢失，比较仅新版损坏和两份都损坏。交付时附上第 1 课抢占时间线、第 4 课失效与恢复拍数、第 5 课迟到确认，注明第 4 周仍待实测的链路余量。',
    next:'给第 9 周速度模型一条漏掉更新的记录。时间照常经过，状态是否推进另记一列。保留启动结果和有效标志，避免把无效配置误当一次有效控制。',
    variant(track,n){
      const theory=track==='theory';
      const v=8+(n*7)%23,low=2+n%3,high=5+n%2,raw=2+n%9;
      const point=theory?[2,3,1,4][n%4]:[3,4,2,3,1][n%5];
      const damage=theory?[0,2,0,1,1][n%5]:[3,2,0,1,1][n%5];
      const {old,next,a,b,chosen}=copies(v,low,high,point,damage);
      const decision=chosen?'版本 '+chosen.version:'配置无效';
      const explains=chosen?(chosen===old?'只有甲槽合格':a==='合格'?'都合格，乙较新':'只有乙槽合格'):'没有合格副本';
      return {
        prompt:'断在“'+points[point]+'”，上位机无成功确认。重启读回（版本 / 增益 / 校验 / 提交位）甲 '+record(old)+'，乙 '+record(next)+'。校验应为版本加增益，提交位 1 表示写完，版本不回绕。原始输入 '+raw+' 计数。按最新合格副本恢复。',
        fields:theory?[
          numeric('乙槽按当前内容应有的校验值',next.version+next.gain,'无量纲','用读回的版本号与读回的增益相加。即使记录不完整也能算理论值。'),
          choice('乙槽审核',b,['不完整','未提交','校验失败','合格'],'按字段齐全、提交、校验的顺序检查，以第一处不满足为准。'),
          choice('启动结果',decision,['版本 '+v,'版本 '+(v+1),'配置无效'],'先筛选合格槽，不能用通信确认代替审核。')
        ]:[
          choice('读回结果',decision,['版本 '+v,'版本 '+(v+1),'配置无效'],'先在每槽独立核对完整性、提交位和校验。'),
          choice('采用依据',explains,['只有甲槽合格','只有乙槽合格','都合格，乙较新','没有合格副本'],'如果两个槽都未通过检查，不允许沿用未验证的值。'),
          choice('交给下游',chosen?chosen.gain*raw+' 计数':'标无效，禁止计算',[old.gain*raw+' 计数',next.gain*raw+' 计数','标无效，禁止计算'],'仅用通过审核的增益乘输入，否则明确发出无效状态。')
        ],
        hint:'先用纸盖住两个版本的大小关系。每一份能否单独用于启动？',
        steps:['甲应有校验 '+(old.version+old.gain)+'，实际为 '+old.check+'，'+a+'。','乙应有校验 '+(next.version+next.gain)+'，实际为 '+(next.check??'空')+'，提交位 '+Number(next.done)+'，'+b+'。',explains+'。'+(chosen?'读回版本 '+chosen.version+'，输出 '+chosen.gain*raw+' 计数。':'置配置无效，不产生计算值。')],
        remedial:'先只看一份（3 / 2 / 5 / 0）。用提交位和校验值分别检查，可以发现两条不同的条件。'
      };
    }
  };


  /** 第 8 周交付包。只写入界面允许的整数参数，不把读者输入的任意文本拼进程序。
   * 固定预期表独立于待验证的恢复函数，故意放宽提交位后能从第一处差异定位错误。 */
  lessons['8-6'].files=(params={})=>{
    const model=lessons['8-6'];
    const values=model.controls.map(c=>{
      const x=params[c.key];
      return Number.isInteger(x)&&x>=(c.min??0)&&x<=(c.max??(c.options.length-1))?x:c.value;
    });
    const [point,damage,loss,gain,input]=values;
    const script=String.raw`#!/usr/bin/env python3
"""用两份 JSON 文件模拟断电和恢复。仅使用 Python 3 标准库，无需开发板。"""
import argparse
import csv
import json
import tempfile
from pathlib import Path

POINT, DAMAGE, LOSS, GAIN, RAW = ${values.join(', ')}
# 每行一个断点。列依次是完好、甲损坏、乙损坏、两份都坏。None 表示不能计算。
EXPECTED = [
    [6, None, 6, None],   # 新内容尚未写入
    [6, None, 6, None],   # 仅有新内容
    [6, None, 6, None],   # 有校验但还没提交
    [7, 7, 6, None],      # 已提交，尚未确认
    [7, 7, 6, None],      # 已发出确认
]


def write_slots(folder, point, damage):
    """每个断点单独建目录。保留写入的先后次序，不接触任何已有项目文件。"""
    folder.mkdir()
    old, new = folder / 'A.json', folder / 'B.json'

    def store(path, fields):
        path.write_text(json.dumps(fields), encoding='utf-8')

    a = dict(version=6, gain=2, check=8, done=True)
    b = dict(version=7, gain=GAIN, check=None, done=False)
    store(old, a)
    if point >= 1:
        store(new, b)
    if point >= 2:
        b['check'] = 7 + GAIN
        store(new, b)
    if point >= 3:
        b['done'] = True
        store(new, b)
    # 校验保持原值。未创建的新槽不可能受到本次修改。
    if damage & 1:
        a['gain'] += 7
        store(old, a)
    if damage & 2 and new.exists():
        b['gain'] += 2
        store(new, b)


def restart(folder, early):
    """重新读文件，不复用写入函数内存。early 为真时模拟漏检提交位。"""
    candidates = []
    for name in ('A.json', 'B.json'):
        path = folder / name
        if not path.exists():
            continue
        data = json.loads(path.read_text(encoding='utf-8'))
        if data['check'] != data['version'] + data['gain']:
            continue
        if not data['done'] and not early:
            continue
        candidates.append(data)
    slot = max(candidates, key=lambda row: row['version'], default=None)
    if slot is None:
        return None, None
    return slot['version'], RAW * slot['gain']


def main():
    parser = argparse.ArgumentParser(description='重启读回与双槽恢复演示')
    parser.add_argument('--early', action='store_true', help='故意忽略提交标志')
    parser.add_argument('--out', type=Path, help='指定尚不存在的结果目录')
    args = parser.parse_args()
    root = args.out
    if root is None:
        root = Path(tempfile.mkdtemp(dir='.', prefix='restart-'))
    elif root.exists():
        parser.error('目录已存在，请换一个新名称，或不传 --out')
    else:
        root.mkdir()
    print('本轮输出', root)
    mismatches = []
    with (root / 'recovery.csv').open('x', newline='', encoding='utf-8-sig') as f:
        writer = csv.writer(f)
        writer.writerow(['断点', '损坏', '通信中断', '收到确认', '预计版本', '读回版本',
                         '预计输出', '实得输出', '复读一致', '符合预期'])
        for point in range(5):
            for damage in range(4):
                for loss in range(2):
                    key = 'p%d-d%d-l%d' % (point, damage, loss)
                    folder = root / key
                    write_slots(folder, point, damage)
                    result = restart(folder, args.early)
                    same = restart(folder, args.early) == result
                    v = EXPECTED[point][damage]
                    target = {None: None, 6: 2 * RAW, 7: GAIN * RAW}[v]
                    ok = same and result == (v, target)
                    ack = point == 4 and not loss
                    row = [point, damage, loss, ack, v, result[0], target, result[1], same, ok]
                    writer.writerow(['无效' if x is None else x for x in row])
                    if not ok:
                        mismatches.append(key)
                    if (point, damage, loss) == (POINT, DAMAGE, LOSS):
                        print('本课设置', key, '收到确认', ack, '版本与输出', result)
    print('共 40 组，差异', len(mismatches), '首处', mismatches[0] if mismatches else '无')
    return int(bool(mismatches))


if __name__ == '__main__':
    raise SystemExit(main())
`;
    return {
      'reboot.py':script,
      'README-zh.txt':`双槽重启复跑 · 第 8 周
把下载包解压到一个新建空目录，在该目录打开终端。只需 Python 3.8 或以上标准库，不需网络。
1. 运行 python reboot.py，自动在当前目录下新建一份 restart- 开头的结果目录，不覆盖已有文件。
2. 查看 recovery.csv。按 5 个断点 × 4 种损坏 × 2 种通信状态，共 40 组，正常程序应全部符合预期。
3. 运行 python reboot.py --early，故意跳过提交标志，应检出 4 处差异，首处 p2-d0-l0，退出码 1。检查该目录的 B.json。
4. 运行 python reboot.py --out retry8，去掉故障开关，预期差异恢复为 0，退出码 0。若 retry8 已存在请换一个目录名。
本次模拟条件为 p${point}-d${damage}-l${loss}，乙增益 ${gain} 倍，原始输入 ${input} 个计数。核对第 8-6 课最后两行。
p0～p4 依次为写内容前、写内容后、写校验后、提交后、发送确认后。
d0～d3 依次为没有损坏、甲损坏、乙损坏、两份都损坏。未写乙时仅有甲文件。
l0～l1 分别表示链路正常、通信中断。确认只能在第 4 步发出，丢失确认不会删除已提交的数据。
先读甲乙两份文件，再看结果中的版本和输出。无效即不计算。两份都坏时也要复测这种保护行为。
把上述表与本包第 8-1 课的调度时间线、第 8-4 和 8-5 课故障序列放在一起。
独立文件模拟只检查步骤间断电，不证明实际单次写入原子性、坏块处理、恢复耗时或生产校验能力。
`
    };
  };

})();
