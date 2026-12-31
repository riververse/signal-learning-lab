/* 第 2 周。时间计算在整数微秒内完成，展示和答题使用毫秒。
 * 所有事件均为合成教学记录。控件参数与题目种子是唯一输入，刷新、复盘和导出不另抽样。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const range=(key,label,value,min,max,step=1,unit='ms')=>({key,label,value,min,max,step,unit});
  const select=(key,label,options,value=0)=>({key,label,value,options});
  const number=(label,answer,unit,why)=>({label,answer,unit,tol:0,why});
  const choice=(label,options,index,why)=>({label,answer:options[index],options,why});
  const series=(label,values)=>({label,values});
  const us=ms=>Math.round(1000*ms);
  const ms=u=>u/1000;

  /** 单服务者、无抢占。slots 只数等待位置；前一帧在同一微秒释放资源时先出队再入队。
   * 在每次到达时求仍未完成的已接收帧，第一条正在执行，其余占用等待位。
   * 满队时丢新帧，不得把被丢帧的处理时间加到后续完成时刻。 */
  function schedule(count,interval,cost,slots=Infinity,extra=0,arrivals=null){
    let pending=[];
    return Array.from({length:count},(_,i)=>{
      const arrive=arrivals?arrivals[i]:i*us(interval);
      pending=pending.filter(t=>t>arrive);
      const waiting=Math.max(0,pending.length-1);
      const row={frame:i+1,arrive:ms(arrive),waiting};
      if(pending.length&&waiting>=slots)return {...row,drop:true,wait:null};
      const begin=Math.max(arrive,pending.at(-1)||0);
      const end=begin+us(cost)+(i===0?us(extra):0);
      pending.push(end);
      return {...row,wait:ms(begin-arrive),begin:ms(begin),end:ms(end),response:ms(end-arrive),drop:false};
    });
  }
  lessons['2-1']={
    dayBrief: {
      scene: "接收器从 0 ms 开始，每隔 1 ms 收到一帧位置数据，共五帧。一个任务按到达先后逐帧检查，每帧耗时 1.5 ms，检查期间没有中断，队列足够大。",
      answer: "帧龄从传感器锁存位置的时刻算到控制任务使用的时刻。加入队列后，要把通信、排队和处理耗时相加，再和原来的时限比较。",
      expected: "若希望每帧一到就能开工，上一帧必须在下一帧到达前或到达时完成。逐帧比较到达和开始时刻，单独计算排队时间。",
      reason: "第 2 帧在 1 ms 到达，首次等待 0.5 ms。第 5 帧在 4 ms 到达，前四帧要到 6 ms 才检查完，所以第 5 帧等了 2 ms，到 7.5 ms 才完成。",
      verify: "只把每帧处理耗时降到 1 ms。核对第 5 帧在 4 ms 到达并立即开始，5 ms 完成。等待降为 0 ms，处理仍需 1 ms。"
    },
    skill:'queue-wait',name:'等待与执行',
    question:'计算很快，为什么第五帧还在等？',
    scene:'第 1 周收到即用。现在先让一个任务按到达顺序逐条检查同一批五帧，坏帧也占检查时间。先把输入改为从 0 ms 起每 1 ms 到一帧，每帧用 1.5 ms。队列足够大，任务不中断。之后可切回第 1 周原始到达节奏。',
    goal:'分别算出首个积压时刻、第五帧的等待时间与交付时刻。',
    recall:'上一周的帧年龄从哪一刻算起？在接收回调和控制任务之间加一个队列，原来的截止线还够用吗？',
    prediction:'第五帧从到达至开始计算，需要等多久？',
    options:['0 ms','1.5 ms','2 ms','3.5 ms'],
    controls:[select('timing','输入节奏',['等间隔','第 1 周五帧原时刻']),range('interval','等间隔模式的到达间隔',1,.25,3,.25),range('cost','每帧处理耗时',1.5,.25,3,.25),range('extra','仅首帧多用',0,0,4,.25)],
    fault:{cost:.75,extra:1.5},
    run({interval,cost,extra,timing}){
      // 按周载入时第 1 周可能只有目录元数据。模型就绪才复算，否则沿用同一组合成向量。
      const source=lessons['1-6']?.run?.({rpm:600,limit:1000,delay:2000})?.rows||
        [[10200,100,200],[11000,99,2000],[11200,101,200],[14000,102,2000],[14200,103,200]];
      const arrivals=timing?source.map(r=>r[0]-source[0][0]):null;
      const a=schedule(5,interval,cost,Infinity,extra,arrivals),k=a.findIndex(x=>x.wait>0),last=a.at(-1);
      const pace=timing?'原记录各时刻统一减去首个到达时刻 10200 μs，保留原先的先后和间隔。':cost>interval?'以后每帧多积压 '+ms(us(cost)-us(interval))+' ms。':cost===interval?'后续每帧都刚好占满一个周期，若已有积压便没有余量追回。':'后续每个周期最多追回 '+ms(us(interval)-us(cost))+' ms，空闲不能累存。';
      return {
        columns:['到达顺序','到达 / ms','开始 / ms','完成 / ms','等待 / ms','响应 / ms','原发送号','采样至完成 / ms'],
        rows:a.map((x,i)=>[x.frame,x.arrive,x.begin,x.end,x.wait,x.response,source[i][1],ms(source[i][2]+us(x.response))]),
        lines:[series('到达',a.map(x=>x.arrive)),series('开始',a.map(x=>x.begin)),series('完成',a.map(x=>x.end))],
        unit:'ms',mark:k,
        verdict:`${k<0?'这五帧均未排队':'第 '+(k+1)+' 帧在 '+a[k].arrive+' ms 首次等待'}。第 5 帧等 ${last.wait} ms，到 ${last.end} ms 交付。`,
        explain:`上帧结束在 ${a[3].end} ms，第 5 帧到达在 ${last.arrive} ms。取较晚的 ${last.begin} ms 开始，等待 ${last.begin} − ${last.arrive} = ${last.wait} ms。从到达到交付共 ${last.wait} + ${cost} = ${last.response} ms。${pace}末列再加各帧原通信耗时，仅表示检查结束时的年龄，不能据此认定坏帧可用。`
      };
    },
    terms:[['响应时间','从任务收到这一帧，到完成处理所经历的墙钟时间。','等 0.5 ms，算 1 ms，响应是 1.5 ms。','从传感器采样算起还要补上传输时间。']],
    principle:'横轴是帧号，纵轴为同一时钟的毫秒数。第 i 帧到达、开始和结束分别记为 aᵢ、sᵢ、fᵢ，均非负，处理时间 cᵢ > 0。开始必须同时满足帧已到、任务已空闲，所以 sᵢ = max(aᵢ, fᵢ₋₁)，fᵢ = sᵢ + cᵢ。两条曲线“开始”和“到达”的竖直距离就是等待 sᵢ − aᵢ。若任务被打断，需把中断占用另记一段。',
    code:'free = 0  # 微秒，同一时钟\nfor arrival, cost in records:\n    begin = max(arrival, free)\n    wait = begin - arrival\n    free = begin + cost\n    print(arrival, begin, free, wait)',
    trap:'把第五帧的完成时刻减到达时刻当成等待。这会多算一段本帧执行时间。首帧也应该有一行零等待记录。',
    practice:'把每帧耗时降到 0.75 ms，只给首帧增加 1 ms。先估最后一帧有没有追上，再用开始和到达两列相减确认。',
    next:'把五行结果当第 2 课长回放的前缀。改变缓存容量前先固定到达间隔和处理耗时。',
    variant(track,n){
      const t=track==='theory';
      const interval=[1.25,2,.75,1.5,1,2.5,.5,1.75][n%8];
      const cost=[1.75,1.5,.75,.75,1.25,2,.75,1.75][n%8];
      const extra=[0,1.5,0,.5,0,1,.25,.25][n%8];
      const offset=2+Math.floor(n/8)*3+(t?0:1),count=t?4:6;
      const a=schedule(count,interval,cost,Infinity,extra),k=a.findIndex(x=>x.wait>0),x=a.at(-1);
      const origin=`第一帧在 ${offset} ms 到达，初始空闲，以后每 ${interval} ms 一帧。单任务按到达顺序连续处理，每帧 ${cost} ms，首帧额外用 ${extra} ms，不抢占、不丢帧。`;
      return {
        prompt:origin+(t?'判断第 4 帧的等待和响应。':'前 6 帧哪一帧最早排队？同时计算末帧交付时刻。'),
        fields:t?[
          number('第 4 帧的等待',x.wait,'ms','对比第 4 帧到达与上一帧结束，空闲时间不能算负等待。'),
          number('第 4 帧的响应',x.response,'ms','响应还包括这帧自己的计算时间。')
        ]:[
          choice('最早的排队事件',['首帧','第二帧','全程未排队'],k<0?2:1,'首帧到达时任务空闲，比较它的完成时刻和下一次到达。'),
          number('首次积压的到达时刻（未积压填 0）',k<0?0:a[k].arrive+offset,'ms','从给定起点加上已过的间隔。积压始于帧到达，不能用它开始执行的时刻。'),
          number('第 6 帧完成的时刻',x.end+offset,'ms','逐行取开始时间，只有第一帧额外增加耗时。')
        ],
        hint:'把第二帧到达与第一帧完成画在同一条轴上，重合时可以立即开工。',
        steps:[`第一帧于 ${offset+a[0].end} ms 结束。第二帧在 ${offset+interval} ms 到达，等 ${a[1].wait} ms。`,
          `依次列出等待（ms）为 ${a.map(y=>y.wait).join('、')}。`,
          `第 ${count} 帧在 ${x.arrive+offset} ms 到达，${x.begin+offset} ms 开始，${x.end+offset} ms 完成，响应 ${x.response} ms。`],
        remedial:'一帧在 5 ms 到达，任务在 4 ms 已空闲。先画出这 1 ms 空档，再标这帧最早何时能开始。'
      };
    }
  };
  const capacities=[Infinity,0,1,2,4,8];
  lessons['2-2']={
    dayBrief: {
      scene: "记录器从 0 ms 起每隔 1 ms 收到一帧，共 100 帧。一个任务逐帧写入，每帧占用 0.8 ms，首帧没有额外开销，等待位不设上限。",
      answer: "若任务在新帧到达前已经空闲，且没有更早的帧排队，新帧从到达时刻就能开始处理，等待为 0 ms。空闲时间不能抵扣未来的处理耗时。",
      expected: "连续写入要跟得上每秒 1000 帧的到达速度。比较首帧和末帧的等待时间，确认任务能否在下一帧到达时腾出执行位置。",
      reason: "每帧写完到下帧到达还剩 1 − 0.8 = 0.2 ms。第 100 帧在 99 ms 到达并开始写，99.8 ms 写完。全程最长等待为 0 ms，没有丢帧。",
      verify: "保持等待位不限，只把每帧处理耗时改为 1.5 ms。每帧比前一帧多等 0.5 ms，第 100 帧应等待 99 × 0.5 = 49.5 ms，不含自身的写入时间。"
    },
    skill:'queue-capacity',name:'有限队列与丢弃',
    question:'扩大队列能消除长期积压吗？',
    scene:'把昨天的五帧扩成 100 帧。第 1 帧在 0 ms 到达，随后每 1 ms 一帧。每帧占用 0.8 ms，先让等待位不限。切换有限队列时只有一个执行位置，等待位另算，同刻先释放再接收，等待位满就丢新帧。',
    goal:'在同一条回放里找出首次等待、首次丢弃和最长等待，判定容量能否应对持续输入。',
    recall:'如果一个任务在新帧到达前就空闲，下一帧该继承多少等待？',
    prediction:'每 1 ms 到一帧，每帧占用 0.8 ms。没有额外打断，第 100 帧会等多久？',
    options:['0 ms','0.2 ms','0.8 ms','19.8 ms'],
    controls:[range('interval','到达间隔',1,.5,3,.1),range('cost','每帧处理耗时',.8,.5,3,.1),
      select('slots','等待位',['不设上限','0 个','1 个','2 个','4 个','8 个']),range('extra','首帧额外耗时',0,0,3,.1)],
    fault:{cost:1.5,slots:3},
    run({interval,cost,slots,extra}){
      const cap=capacities[slots],a=schedule(100,interval,cost,cap,extra),b=schedule(100,interval,cost,Infinity,extra);
      const first=a.findIndex(x=>x.wait>0),drop=a.findIndex(x=>x.drop),limit=a.findIndex(x=>x.wait>=4);
      const accepted=a.filter(x=>!x.drop),last=a.at(-1),max=Math.max(...accepted.map(x=>x.wait));
      const locate=i=>i<0?'未出现':'第 '+(i+1)+' 帧';
      return {
        columns:['帧号','到达 / ms','到达前等待数','开始 / ms','结束 / ms','等待 / ms','无限队列等待 / ms'],
        rows:a.map((x,i)=>[x.frame,x.arrive,x.waiting,x.begin??'丢弃',x.end??'—',x.wait??'—',b[i].wait]),
        lines:[series('无限队列等待',b.map(x=>x.wait)),series('当前等待',a.map(x=>x.wait))],unit:'ms',threshold:4,mark:drop<0?first:drop,
        verdict:`首次等待${locate(first)}，首次丢弃${locate(drop)}。100 帧丢 ${100-accepted.length} 帧，最长等待 ${max} ms；第 100 帧${last.drop?'被丢弃':'等 '+last.wait+' ms'}。`,
        explain:`每秒约来 ${(1000/interval).toFixed(1)} 帧，稳定处理能力约 ${(1000/cost).toFixed(1)} 帧/秒。${cost>interval?'持续运行会填满任何有限队列。':'后续输入没有超过处理速率，但仍需核对首帧突发。'}${drop>=0?'第 '+(drop+1)+' 帧到来时，正在执行 1 帧，另有 '+cap+' 帧等待。本帧被丢弃，曲线留空。':'在本轮中每帧都能入队。'}等待达到 4 ms 的首帧${locate(limit)}。无限队列末帧等 ${b.at(-1).wait} ms。`
      };
    },
    terms:[['积压','有工作到达但还轮不到它开始。','每 1 ms 到一帧，耗时 1.25 ms，若不丢帧，每轮净增 0.25 ms 等待。','只看见一次峰值，无法证明持续供过于求。'],
      ['溢出','到达时执行位置和所有等待位都被占用。','2 个等待位加 1 个执行位，第四个同时到达的任务会被本例拒收。','被丢帧没有等待时间，填 0 会假造“立即执行”。']],
    principle:'相邻到达间隔 T > 0 和处理耗时 C > 0 均用 ms。无限队列下等待 Wᵢ₊₁ = max(0, Wᵢ + Cᵢ − T)。有限队列的等待位数 K ≥ 0，先数完成时刻仍大于本次到达时刻的帧数 N。若 N ≥ K + 1 就丢弃本帧，后续计算不为该帧预留时间。这里不含并行处理、抢占和上游限流。',
    code:'from collections import deque\nends = deque()  # 已接收但尚未结束的完成时刻，整数微秒\nfor frame, arrival, cost in records:\n    while ends and ends[0] <= arrival:\n        ends.popleft()\n    if len(ends) >= slots + 1:\n        print(frame, "DROP")\n        continue\n    begin = ends[-1] if ends else arrival\n    ends.append(begin + cost)\n    print(frame, begin - arrival)',
    trap:'队列满时，已经开始处理的那一帧通常不占本模型的等待位。移植到真实环形缓冲区时先核实读指针何时推进，再写容量不等式。',
    practice:'先把耗时设为 1.5 ms，保留无限等待位，核对第 5、100 帧。再切 2 个等待位，解释为何出现较低的等待曲线和缺号。',
    next:'第 3 课把等待与 DMA 重用时间比较。周末保存队列时序时标明等待位数、同刻顺序、拒收策略。',
    variant(track,n){
      const theory=track==='theory',interval=[1,2,1.5,1,.5,1.25,2,.75][n%8];
      const cost=theory?[1.25,1,1.5,.75,1,2,1.5,.5][n%8]:[1.5,3,2.5,1,.75,2,1.5,1.75][n%8];
      const extra=theory?[0,2,0,1,0,0,2,1][n%8]:0;
      const cap=theory?Infinity:[1,0,2,1,1,2,0,1][n%8],count=8+n;
      const a=schedule(count,interval,cost,cap,extra),first=a.findIndex(x=>x.drop),drops=a.filter(x=>x.drop).length;
      return {
        prompt:`初始空闲，从 0 ms 起每 ${interval} ms 一帧，共 ${count} 帧。每帧占用 ${cost} ms，首帧额外用 ${extra} ms。单任务，${theory?'等待位不限。':'执行位之外还有 '+cap+' 个等待位，同刻先释放，满就丢新帧。'}`,
        fields:theory?[
          number('第 2 帧等待',a[1].wait,'ms','只把首帧额外耗时算一次，扣除一个到达间隔。'),
          number('最后一帧等待',a.at(-1).wait,'ms','从第 2 帧再递推，空闲时等待归零。'),
          choice('积压随时间的趋势',['持续增长','保持现有等待','有机会逐步追回'],cost>interval?0:cost===interval?1:2,'比较长期处理耗时和到达间隔，不看偶发峰值。')
        ]:[
          number('首次丢弃的帧号（无丢弃填 0）',first+1,'帧','每次到达前先删去已完成的帧，再数运行与等待总数。'),
          number('共丢几帧',drops,'帧','丢弃不占用处理时间。碰到完成与到达同刻，先释放。'),
          choice('持续输入，若把等待位增加到 10 个',['终将丢帧','可全部接收'],cost>interval?0:1,'处理速率不变，比较每一周期到底是多了工作还是多了空闲。')
        ],
        hint:'画一列截至当前尚未完成的时刻。每一行只对成功接收的帧新增一个完成时刻。',
        steps:[`第一帧在 ${a[0].end} ms 完成，第 2 帧在 ${interval} ms 到达，${a[1].drop?'到达时已满':'等待 '+a[1].wait+' ms'}。`,
          `前 8 帧的等待（ms）为 ${a.slice(0,8).map(x=>x.wait??'丢').join('、')}。`,
          theory?`末帧等待 max(0, ${a[1].wait} + ${count-2} × (${cost} − ${interval})) = ${a.at(-1).wait} ms。`:`本轮${first<0?'无丢弃':'首次丢第 '+(first+1)+' 帧，共丢 '+drops+' 帧'}。长期每帧耗时 ${cost} ms${cost>interval?' 超过':' 不大于'}到达间隔 ${interval} ms。`],
        remedial:'执行用 2 ms，每 1 ms 到一帧。分别给 0、1 个等待位，手画前三帧去向，特别标出 2 ms 的同时到达和完成。'
      };
    }
  };

  /* A 区先写第 f 帧，下次写 f+2。从开始覆写到写完都不能承诺读到一帧完整内容。
   * 本题假设单次读取瞬时完成。版本检查同时读忙标志；快照占独立内存，复制也消耗时间。 */
  function ownership(read,copy,start,end,f){
    const returned=read<start?f:read<end?null:f+2;
    const direct=returned===f?'正确':returned===null?'内容不定':'错配';
    const guarded=returned===f?'正确':'拒收';
    const snap=copy>read?'尚未就绪':copy>=start?'拒收':'正确';
    return {returned,direct,guarded,snap};
  }
  lessons['2-3']={
    dayBrief: {
      scene: "直接存储器访问（DMA）控制器轮流写甲、乙两区，每帧用 4 ms。第 1 帧在 4 ms 写完并通知任务，独立副本在 7 ms 复制完。任务到 13 ms 才处理通知。",
      answer: "队列只保留第 1 帧的通知、地址和帧号。等待 4 ms 后，DMA 已可重新写甲区。保存地址不会锁住原数据，只有另存的独立副本由接收任务保管。",
      expected: "按第 1 帧通知取数时，应交付完整的第 1 帧。核对实际帧号，再比较复制完成与甲区重新开始写入的时刻，分别统计交付、错配和拒收。",
      reason: "甲区在 8 ms 开始重写，12 ms 写完第 3 帧。13 ms 直接读地址会错配，核对版本会拒收。副本在 7 ms 就已复制完，比重写早 1 ms，仍能交付第 1 帧。",
      verify: "只把副本完成时刻从 7 ms 改为 8 ms。复制结束与重写开始同刻，无法证明先后，快照应从交付 1 帧变为拒收 1 帧。"
    },
    skill:'buffer-ownership',name:'双缓冲所有权',
    question:'地址还在，原来的帧还在吗？',
    scene:'直接存储器访问（DMA）每 4 ms 写完一帧。甲区第 1 帧在 4 ms 写完，随后写乙区，8 ms 起重新写甲区，12 ms 写完第 3 帧。任务到 13 ms 才按第一条通知取数。另一路从 4 ms 复制独占副本，7 ms 复制完。只追这一次交付。',
    goal:'同时报告交付、错配和拒收，并用回写开始时刻验证快照的时间边界。',
    recall:'上一课把等待拖长到 4 ms 后，队列中还保存着哪些东西？通知和采样内容分别归谁所有？',
    prediction:'13 ms 直接按地址读甲区，任务会拿到什么？',
    options:['第 1 帧','第 2 帧','第 3 帧','正在写，内容不定'],
    controls:[range('read','任务读取时刻',13,4,20,.5),range('copy','副本完成时刻',7,4.5,16,.5),
      select('pause','乙区完成后',['立即回写甲区','暂停 4 ms 再回写','暂停到实验结束'])],
    fault:{copy:8,read:8,pause:0},
    run({read,copy,pause}){
      const start=[8,12,Infinity][pause],end=start+4;
      const x=ownership(read,copy,start,end,1);
      const times=[...new Set([0,4,8,start,end,read,copy].filter(Number.isFinite))].sort((a,b)=>a-b);
      const rows=times.map(t=>{
        const events=[];
        if(t===0)events.push('开始写甲');
        if(t===4)events.push('通知 1，开始复制');
        if(t===8)events.push('写完乙');
        if(t===start)events.push('回写甲');
        if(t===end)events.push('写完甲');
        if(t===copy)events.push('复制结束');
        if(t===read)events.push('任务读取');
        const frame=t<4?'写 1':t<start?'帧 1':t<end?'写 3':'帧 3';
        return [t,events.join('、'),frame,t<4?'—':t<copy?'复制中':copy<start?'帧 1':'无效',t===read?x.direct:'—',t===read?x.guarded:'—',t===read?x.snap:'—'];
      });
      const cutoff=Number.isFinite(start)?start+' ms':'实验结束后';
      const report=v=>v==='正确'?'交付 1':v==='错配'?'错配 1':v==='拒收'?'拒收 1':v+'，正确交付 0';
      return {
        columns:['时刻 / ms','事件','甲区','副本','地址','查版本','快照'],rows,
        lines:[series('甲区完整帧号',times.map(t=>t<4?null:t<start?1:t<end?null:3)),
          series('就绪副本帧号',times.map(t=>t>=copy&&copy<start?1:null))],unit:'帧号',
        mark:times.indexOf(Math.min(read,start)),
        verdict:`只存地址 · ${report(x.direct)}。核对版本 · ${report(x.guarded)}。独立快照 · ${report(x.snap)}。`,
        explain:`甲区在 ${cutoff} 开始改写。读时刻 ${read} ms，${x.returned===null?'硬件正写入，不能推断字节属于哪一帧':'区内是第 '+x.returned+' 帧'}。${copy>read?'读取时副本还没准备好':copy>=start?'复制结束没有严格早于回写，本例丢弃副本':'副本在 '+copy+' ms 就绪，读到的是原来的第 1 帧'}。即使读对，原帧从写完到使用仍经过 ${read-4} ms。`
      };
    },
    terms:[['所有权','某一时段谁能合法读写这块内存。','4 ms 写完，8 ms 重用，软件只有不足 4 ms 的独占余量。','8 ms 还能看到旧字节，不能据此断言整帧没变。'],
      ['版本检查','对照记录的帧号与当前缓冲内容的身份，并确认没有写入进行中。','13 ms 读到第 3 帧，通知仍指向第 1 帧。','版本不同就拒收，这能阻止错交，却没有把旧帧找回来。']],
    principle:'令 b 为硬件下次开始写甲区的时刻，c 是独立副本完成时刻，r 是任务读时刻，均为同一时钟下非负毫秒数。安全交付副本要求 c < b 且 c ≤ r。同刻次序未证明时保守拒收。图中空段表示无法保证有完整帧。真实读取也占时间，需在整段复制内保护所有权，并核对缓存一致性、版本回绕和副本池容量。',
    code:'// 仿真只读一瞬。真实系统应锁住这段读操作或执行前后校验。\nif (busy || observed != expected) return REJECT;\n// 快照的时间戳仍取自采样，不能用复制时间替换。\nready = copy_end < reuse_start && copy_end <= read_at;',
    trap:'把“没有误交”记成“全部交付”。拒绝取错的那一帧只修复了身份问题，归档可能仍缺一行。',
    practice:'让复制结束从 7.5 ms 移到 8 ms。只改回写暂停时间，找回能交付的条件。再把读取移到复制完成前，记录第一处变化。',
    next:'第 2 周第 4 课把参数版本和采样一起保存。第 8 周再处理复制与回写同刻的次序，第 12 周用整批交付数验收。',
    variant(track,n){
      const f=11+n*2,span=2+n%4,start=10+n*3+span,end=start+span;
      const theory=track==='theory';
      const read=[end+1,start,start-1,end,start+1,end+2,start-1,end][n%8];
      const copy=[start-1,start-1,start-1,start,start+1,start-2,start-.5,start-1][n%8];
      const x=ownership(read,copy,start,end,f);
      const fields=theory?[
        choice('只存地址，读到了什么',['原帧','第 '+(f+2)+' 帧','回写中，无法确定'],x.returned===f?0:x.returned===null?2:1,'把读时刻依次与回写的两个端点比较。'),
        choice('依据',['读时还没开始回写','读时正在写，数据可能混合','后一次回写已经完成'],read<start?0:read<end?1:2,'看甲区的写入区间，不看通知在队里停留了几次。')
      ]:[
        choice('查忙标志及版本',['交付原帧','拒收'],x.guarded==='正确'?0:1,'地址正确还要同时满足版本匹配和硬件空闲。'),
        choice('快照策略',['交付原帧','拒收，不保证完整','未就绪'],x.snap==='正确'?0:x.snap==='拒收'?1:2,'先看读取时有没有完成复制，已经完成再核对是否撞上回写。'),
        number('回写开始减去复制结束的余量',start-copy,'ms','余量为负时要保留负号，同刻按无余量处理。')
      ];
      return {
        prompt:`甲区第 ${f} 帧在 ${start-span} ms 写完。第 ${f+2} 帧从 ${start} ms 开始写甲，${end} ms 刚好写完。任务在 ${read} ms 瞬时读第 ${f} 帧。${theory?'':'独立快照在 '+copy+' ms 完成，完成时刻必须早于回写开始，否则拒收。'}`,
        fields,hint:'把“写甲”涂成一段左闭右开的区间，再落下读时刻。',
        steps:[`甲区第 ${f} 帧的稳定区间是 [${start-span}, ${start}) ms。`,
          `${read} ms 读到${x.returned===null?'写入中的甲区':'第 '+x.returned+' 帧'}，直接读的结果为${x.direct}。`,
          theory?`在 [${start}, ${end}) ms 内只能确认正在改写，写完以后才有完整的新帧。`:`版本检查会${x.guarded==='正确'?'交付':'拒收'}。余量 ${start} − ${copy} = ${start-copy} ms，快照${x.snap==='正确'?'可按时交付':x.snap}。`],
        remedial:'只考虑 8～12 ms 改写甲区，分别把读点放在 7.5、8、12 ms，逐个标出稳定帧号或未知。'
      };
    }
  };
  /** 在一拍里分别追踪用于运算的版本与对外报告的版本。即便数值相同，也可复现错标。 */
  function commit(raw,oldGain,newGain,version,order,mode){
    const fresh=mode===1||(mode===0&&order===1);
    const used=version+Number(fresh),gain=fresh?newGain:oldGain;
    const value=raw*gain;
    return {used,gain,value,expected:raw*newGain,good:fresh};
  }
  lessons['2-4']={
    dayBrief: {
      scene: "仪表第 5 次采样得到 6 格，同时收到增益更新，从第 7 版的 1 mV/格改为第 8 版的 2 mV/格。产品要求新参数当次生效，程序却按回调先后立即处理，采样先到。",
      answer: "单独保存原始读数还不足以恢复当时的电压。必须同时记录换算所用的增益，或保留能查到对应增益的参数版本，才能复算并核对结果。",
      expected: "第 5 次换算按约定应使用第 8 版，输出 6 格 × 2 mV/格 = 12 mV。即使交换采样和更新回调的执行顺序，版本与电压也应相同。",
      reason: "采样回调先执行时，新参数尚未提交，程序沿用第 7 版，得到 6 格 × 1 mV/格 = 6 mV，比约定少 6 mV。更新回调先执行时才得到 12 mV。",
      verify: "只将生效方式改为「收齐后先提交，再计算」。比较第 5 次的实际输出和反序输出，两列都应为 12 mV，所用版本应为第 8 版。"
    },
    skill:'sample-version',name:'参数与采样的提交点',
    question:'参数更新恰好撞上采样，哪版生效？',
    scene:'约定同拍收到的更新作用于本拍。第 5 拍原始读数为 6 格，增益由第 7 版的 1 mV/格改为第 8 版的 2 mV/格。两条回调都在本拍收齐，但执行先后未定。实验记录第 5 拍前后各两拍，原始值保持不变。',
    goal:'交换回调顺序后，逐拍核对输出、实际使用的参数版本和产品约定。',
    recall:'独立副本保存了采样内容。如果换算参数稍后变了，能否从这份副本恢复当时的物理值？',
    prediction:'采样回调先到并立即换算，更新回调后到。第 5 拍留在记录里的结果是哪一组？',
    options:['6 mV，第 7 版','6 mV，第 8 版','12 mV，第 7 版','12 mV，第 8 版'],
    controls:[range('raw','原始读数',6,0,10,1,'格'),range('gain','新增益',2,0,4,1,'mV/格'),
      select('order','同拍回调顺序',['采样先到','更新先到']),select('mode','生效方式',['回调到达即处理','收齐后先提交，再计算','从下一拍开始用新值'])],
    fault:{mode:0,order:0,raw:0},
    run({raw,gain,order,mode}){
      const x=commit(raw,1,gain,7,order,mode),other=commit(raw,1,gain,7,1-order,mode);
      const rows=[3,4,5,6,7].map(k=>{
        const v=k===5?x.used:k<5?7:8;
        return [k,raw,v,v===7?raw:raw*gain,k<5?7:8,k<5?raw:raw*gain,k===5?other.value:k<5?raw:raw*gain];
      });
      return {columns:['拍号','输入 / 格','所用版本','实际 / mV','约定版本','约定 / mV','反序 / mV'],rows,
        lines:[series('实际输出',rows.map(r=>r[3])),series('约定输出',rows.map(r=>r[5])),series('交换顺序',rows.map(r=>r[6])),
          {label:'记录版本',unit:'版号',values:rows.map(r=>r[2])},{label:'期望版本',unit:'版号',values:rows.map(r=>r[4])}],
        unit:'mV',mark:2,
        verdict:`第 5 拍用第 ${x.used} 版，得到 ${x.value} mV。反序用第 ${other.used} 版，得到 ${other.value} mV。${x.good&&other.good?'两种顺序都符合约定。':'至少一种顺序未按约定生效。'}`,
        explain:`${raw} 格 × ${x.gain} mV/格 = ${x.value} mV。产品要求本拍使用第 8 版，应得 ${x.expected} mV。${x.value===x.expected&&!x.good?'数值一致掩盖了版本失配。':mode===1?'先收齐，再提交一次，把版本与读数一起发布。':mode===2?'推迟到下一拍也能消除顺序依赖，却违背了本拍生效的约定。':'若采样先到，立即计算的回调用不到还未到达的更新。'}`
      };
    },
    terms:[['提交点','所有符合这一拍的输入收齐后，统一决定本拍可见的配置。','采样周期 1 ms，在第 5 拍末提交第 8 版，再换算本拍样本。','提前修改全局增益，让每个回调自己读取，无法保证同一拍可复现。']],
    principle:'原始读数 x 以格计（此处为 0～10 的整数），增益 g 以 mV/格计，输出 y = xg，单位 mV。同一拍同时保存 (x, g 的版本, y)。约定同拍生效时，先暂存，等接收窗口关闭后应用这拍的更新，再换算。迟到的更新明确转入下一拍或报告过期。本例只有一笔更新，实际多笔更新还需确定优先顺序和原子发布方式。',
    code:'// 本拍窗口关闭后调用。零值合法，用有效标记区分未收到。\nif (pending.valid) active = pending.config;\nrecord.raw = sample;\nrecord.version = active.version;\nrecord.mv = sample * active.gain;\npublish(record);',
    trap:'记录在换算时用旧增益，发送时却从全局再取新版本。数值相同的样本也可能被错误标注。',
    practice:'先用 6 格交换顺序，再把原始值设成 0 格。比较立即执行、同拍提交、下一拍提交各自能不能满足“本拍生效且与回调顺序无关”。',
    next:'第 5 课分发时保留这一拍的参数版本。第 3 周分析谱峰前，先排查录制中途有无增益切换。',
    variant(track,n){
      const old=1+n%3,updated=(old+2)%5,ver=10+n*2,raw=[0,3,5,0,4,0,9,8][n%8];
      const order=n%2,mode=[0,2,1,0,2,1,0,1][n%8],x=commit(raw,old,updated,ver,order,mode);
      const theory=track==='theory';
      const description=['按到达顺序立即处理','两条事件收齐，先提交再换算','推迟到下一拍才生效'][mode];
      return {
        prompt:`要求同拍更新先于本拍换算生效。第 ${ver} 版增益 ${old} mV/格，更新为第 ${ver+1} 版的 ${updated} mV/格。原始值 ${raw} 格，零值也合法。${order?'更新':'采样'}先到，程序${description}。${theory?'求实际所用版本和输出。':'给这拍做验收，版本记录真实。'}`,
        fields:theory?[
          number('实际采用的版本号',x.used,'版','找到换算执行前最后一次有效提交，不能按最后发送的版本倒推。'),
          number('实际输出',x.value,'mV','先取实际版本对应的增益。读数为零时不能跳过版本核对。')
        ]:[
          number('按产品约定应得到的值',x.expected,'mV','算预期时必须用本拍要生效的新配置。'),
          choice('当前顺序下的验收',['通过','数值正确但版本错','数值和版本都错'],x.good?0:x.value===x.expected?1:2,'确认实际版本，再比较结果。只看乘积会漏掉零值反例。'),
          choice('怎样保证两种顺序都符合要求',['每个回调独立处理','先收齐本拍，提交更新后计算并绑定版本','全部推迟到下一拍'],1,'约定同时规定生效拍与顺序无关，两个要求都需满足。')
        ],
        hint:'先写下“应该用哪版”，再按事件顺序写“实际上用了哪版”。',
        steps:[`按约定应取第 ${ver+1} 版，输出 ${raw} × ${updated} = ${x.expected} mV。`,
          `实际${description}，本拍用第 ${x.used} 版，算出 ${raw} × ${x.gain} = ${x.value} mV。`,
          `${x.good?'当前顺序通过。':'当前顺序下版本不符。'}要让两种顺序都通过，必须在计算前先确定同拍配置。`],
        remedial:'给 0 格分别乘 1、2 mV/格。暂时遮住算式，只留乘积，判断能否区分两个版本。'
      };
    }
  };

  /** 第 first 帧至第 last 帧期间消费者停读。恢复时先读，再在下一帧到达前清空积压。
   * 只留最新覆盖旧值；顺序队列满时丢新值。两条链路各自独立存储。 */
  function recover(first,count,period,lag,latest,capacity){
    const last=first+count-1,ids=Array.from({length:count},(_,i)=>first+i);
    const kept=latest?[last]:ids.slice(0,capacity),lost=latest?ids.slice(0,-1):ids.slice(capacity);
    const resume=(last-1)*us(period)+us(lag);
    return {first:kept[0],age:ms(resume-(kept[0]-1)*us(period)),lost,resume:ms(resume)};
  }
  lessons['2-5']={
    dayBrief: {
      scene: "传感器从 0 ms 起每隔 1 ms 采一帧，共 10 帧。仪表和记录器读完第 3 帧后停读，到 7.5 ms 恢复。仪表只留最新帧，记录器按顺序暂存 5 帧，恢复后能在下帧到来前读完。",
      answer: "把采集端应有的首尾帧号和总数与存档逐行比对，再查相邻帧号是否连续。缺号只能说明记录不完整，还需结合队列丢弃计数或写入日志确认是否被覆盖。",
      expected: "恢复时，仪表应优先显示最近一次采样，记录器应保留第 1 至第 10 帧。用恢复时刻减去首屏采样时刻算年龄，另列存档缺号。",
      reason: "第 8 帧在 7 ms 采到，恢复时首屏年龄为 7.5 − 7 = 0.5 ms。停读期间第 4 至第 8 帧正好占满 5 个空位，记录器最终保存 10 帧，没有缺号。",
      verify: "只把顺序队列容量从 5 帧减到 3 帧。记录器先存第 4 至第 6 帧，丢掉第 7、8 帧，最终只存 8 帧。仪表仍显示第 8 帧，首屏年龄仍为 0.5 ms。"
    },
    skill:'display-archive',name:'显示时效与归档完整性',
    question:'显示恢复流畅就表示归档完整吗？',
    scene:'从 0 ms 起每 1 ms 采一帧，一共 10 帧，采完立即可读。两端读完第 3 帧后暂停，积下第 4～8 帧，7.5 ms 恢复，下一帧到来前能清空积压。显示与归档分别选策略。顺序队列满时保留先到的帧，丢弃后来的帧。',
    goal:'分别按采样时刻和连续帧号检查恢复后的首屏年龄、存档缺号与最小容量。',
    recall:'如果归档保留了每行读数和增益版本，怎么进一步验证这一段有没有被覆盖过？',
    prediction:'显示只留最新，归档另有 5 个等待位，按顺序保留。恢复后第一条显示的年龄和归档缺失的数量各是多少？',
    options:['0.5 ms，0 帧','0.5 ms，4 帧','4.5 ms，0 帧','5 ms，5 帧'],
    controls:[range('count','停读期间到达',5,1,7,1,'帧'),range('period','采样周期',1,1,5),range('capacity','每条顺序队列容量',5,1,7,1,'帧'),
      select('display','显示',['只留最新','顺序排队']),select('archive','归档',['只留最新','顺序排队'],1)],
    fault:{archive:0,count:5},
    run({count,period,capacity,display,archive}){
      const x=recover(4,count,period,.5,!display,capacity),y=recover(4,count,period,.5,!archive,capacity);
      const info=(a,k)=>a.lost.includes(k)?'缺失':k===a.first?'恢复首帧':'保留';
      const rows=Array.from({length:10},(_,i)=>[i+1,period*i,info(x,i+1),info(y,i+1)]);
      const kept=a=>rows.map(([k])=>k-a.lost.filter(id=>id<=k).length);
      return {columns:['帧号','采样 / ms','显示路径','归档路径'],rows,
        lines:[series('应有帧数',rows.map(r=>r[0])),series('显示最终保留',kept(x)),series('归档最终保留',kept(y))],
        unit:'帧',mark:(y.lost[0]??x.first)-1,
        verdict:`${x.resume} ms 恢复时先显示第 ${x.first} 帧，年龄 ${x.age} ms。归档${y.lost.length?'缺第 '+y.lost.join('、')+' 帧':'完整'}，共保存 ${10-y.lost.length} 帧。`,
        explain:`恢复在第 ${3+count} 帧采完后 0.5 ms。显示年龄 = ${x.resume} − ${period*(x.first-1)} = ${x.age} ms。归档恢复首帧是第 ${y.first} 帧，年龄 ${y.age} ms。要在本次停读期间不缺号，顺序队列至少留 ${count} 个空位，恢复后还得赶在下一帧前读完。图按原序号累计最终保留下来的帧数。`
      };
    },
    terms:[['归档缺号','拿预期的序号清单逐条核对最终文件。','每 1 ms 一帧，读到第 3 帧后直接读第 8 帧，中间少了四条。','相邻帧的测量值相同仍可能是两次有效采样。']],
    principle:'第 k 帧采样时刻 tₖ = (k − 1)T，周期 T > 0，单位 ms。恢复时刻 r 等于暂停末帧的采样时刻加 0.5 ms。首条年龄是 r − tₖ，显示越新这个差越小。停读期间收到 N 帧，若只留最新就覆盖前 N − 1 帧，若顺序存放，空位 K 不够时丢最后 max(0, N − K) 帧。只适用于初始已排空、恢复后能赶上的本次回放。',
    code:'age_ms = resume_ms - first_display.sample_ms\nmissing = sorted(set(expected_ids) - set(archive_ids))\n# 缺号、重复、顺序需要分别验证\ncomplete = archive_ids == expected_ids',
    trap:'用文件行数或最后一帧的时间戳代替完整性。重复写入一行可以填平行数，却补不回被覆盖的样本。',
    practice:'先让显示只留最新，归档顺序保留 5 帧，再将容量缩到 3。记录缺失的是头两帧还是尾两帧。保持容量不变，只切换显示策略。',
    next:'用归档表里的原始序号核对周末请求与应答，再把缺号、采样时刻与配置版本交给第 3 周检查频谱的输入。',
    variant(track,n){
      const first=5+n,period=1+n%3,count=3+n%5,last=first+count-1;
      const cap=[count-1,count,count-2,count+1][n%4],latest=n%2===0,archive=n%3===1;
      const x=recover(first,count,period,.5,latest,cap),y=recover(first,count,period,.5,archive,cap);
      const theory=track==='theory';
      return {
        prompt:`第 1 帧在 0 ms 采样，每 ${period} ms 一帧。第 ${first}～${last} 帧期间停读（含两端），在 ${x.resume} ms 恢复并于下一帧到达前读完。显示${latest?'只留最新':'顺序排队'}，归档${archive?'只留最新':'顺序排队'}。每条顺序队列有 ${cap} 个空位，满则丢新。`,
        fields:theory?[
          number('首条显示的帧号',x.first,'帧','显示只留最新就选末帧，顺序排队就选暂停时最早到达的帧。'),
          number('该帧显示年龄',x.age,'ms','第 1 帧对应时刻 0，按帧号减一后再乘周期。')
        ]:[
          number('首条显示的年龄',x.age,'ms','按显示策略找到首帧的采样时刻，从恢复时刻扣除。'),
          number('归档的首个缺号（无缺号填 0）',y.lost[0]??0,'帧','只留最新丢旧值，顺序队列满时丢后续新值，两个方向相反。'),
          number('归档缺失总数',y.lost.length,'帧','首尾都算在暂停区间内，再减去归档路径保留的数量。')
        ],
        hint:'先把暂停区间的帧号列全，给两个消费者各画一排保留位。',
        steps:[`停读期间到达 ${last} − ${first} + 1 = ${count} 帧。`,
          `第一条显示第 ${x.first} 帧，年龄 ${x.resume} − (${x.first} − 1) × ${period} = ${x.age} ms。`,
          `归档从第 ${y.first} 帧开始读，${y.lost.length?'缺第 '+y.lost.join('、')+' 帧，共 '+y.lost.length+' 帧':'本次没有缺号'}。`],
        remedial:'用纸写下第 4、5、6 帧，模拟只有一个位置。分别执行一次“新值覆盖旧值”和“满时拒绝新值”。'
      };
    }
  };

  /** 模拟参数写事务。预期状态只按规格推进，不能拿实际读回覆盖下一步的基准。
   * 迟到应答以旧交易的副本模拟；编号是测试台的关联元数据，不能当作总线帧字段。 */
  function replay(lo,hi,initial,requests,lateAt,mode){
    let expected=initial,actual=initial;
    return requests.map((request,i)=>{
      const legal=request>=lo&&request<=hi;
      if(legal)expected=request;
      const accepted=legal||mode===2;
      if(accepted&&!(mode===3&&i===requests.length-1))actual=request;
      const stale=i===lateAt;
      const wrongId=stale&&mode===1;
      const response=wrongId||accepted?'成功':'拒绝';
      const expectedReply=legal?'成功':'拒绝';
      const issue=wrongId?'误认旧应答':response!==expectedReply?'应答错误':actual!==expected?'读回不符':'通过';
      return {request,expected,actual,expectedReply,response,issue,stale,wrongId};
    });
  }
  lessons['2-6']={
    dayBrief: {
      scene: "测试台向模拟的 CANopen 参数表依次写入 5、1、10、11、0 格，再恢复原值 4 格。合法范围为 1～10 格，含两端。第 4 笔请求发出后，先收到第 3 笔的成功应答。",
      answer: "按模拟测试台的请求编号核对应答来源，再对照本笔应答类别和参数读回值。实际接口若无法区分应答归属，应标为待核实，不能凭到达先后认定写入成功。",
      expected: "合法值应写入并读回，越界请求应被拒绝且读回值保持不变。恢复操作也要单独读回原值，六笔请求逐笔核对，不能只看终值。",
      reason: "第 3 笔写入上限 10 格。测试台隔离迟到的成功应答，第 4、5 笔的 11 格和 0 格都越界，均被拒绝并读回 10 格。第 6 笔恢复后读回 4 格，六笔均通过。",
      verify: "只将故障模型切为「把旧应答当作本笔」。第 4 笔误用第 3 笔的成功应答，虽仍读回 10 格，应答类别却与预期的拒绝不符，检查应当失败。"
    },
    skill:'parameter-readback',name:'参数写入回归',
    question:'收到应答就说明参数生效了吗？',
    scene:'本周用 CANopen 教学对象字典接收参数，纯模拟。整数范围 1～10 含两端，原值 4。依次写 5、1、10、11、0，最后恢复为 4。越界须拒绝并保留原值。第 4 笔期间又收到上一笔的成功应答。测试台知道每条应答来自哪笔请求。',
    goal:'分清旧应答、合法写入、越界拒绝和恢复读回，交付请求记录和队列时序图。',
    recall:'把“通知存在”“版本一致”“保存成功”分开。上一课用序号查缺行，这次还要怎样查错配？',
    prediction:'写 11 时先收到第 3 笔的成功应答，测试台下一步该做什么？',
    options:['判写 11 成功','隔离旧应答，等本笔结果再核对读回','直接判设备已拒绝 11'],
    controls:[range('original','测试前原值',4,1,10,1,'格'),range('candidate','第 4 笔写入',11,0,12,1,'格'),
      select('late','迟到成功应答',['不注入','第 3 笔期间出现','第 4 笔期间出现'],2),
      select('mode','故障模型',['按规格执行','把旧应答当作本笔','越界仍更新','恢复时只回成功'])],
    fault:{late:2,candidate:11,mode:1},
    run({original,candidate,late,mode}){
      const a=replay(1,10,original,[5,1,10,candidate,0,original],[-1,2,3][late],mode);
      const k=a.findIndex(x=>x.issue!=='通过'),restored=a.at(-1).actual===original;
      const rows=a.map((x,i)=>[i+1,x.request,x.stale?'第 '+i+' 笔成功'+(x.wrongId?'被误用':'已隔离'):'—',
        x.expectedReply,x.response,x.expected,x.actual,x.issue]);
      const r4=a[3];
      return {columns:['笔号','写入 / 格','旧应答','应有应答','采用应答','预期 / 格','读回 / 格','检查'],rows,
        lines:[series('请求',a.map(x=>x.request)),series('预期读回',a.map(x=>x.expected)),series('实际读回',a.map(x=>x.actual)),
          {label:'本次请求',unit:'笔号',values:a.map((_,i)=>i+1)},{label:'采用应答的来源',unit:'笔号',values:a.map((x,i)=>x.wrongId?i:i+1)}],
        unit:'格',mark:k,
        verdict:`${k<0?'6 笔均符合预期':'第 '+(k+1)+' 笔首先出现'+a[k].issue}。原值 ${original} 格，恢复后读回 ${a.at(-1).actual} 格，${restored?'终值一致':'恢复失败'}。`,
        explain:`第 3 笔把值设为上限 10 格。第 4 笔写 ${candidate} 格，按规格应${r4.expectedReply}，读回 ${r4.expected} 格。第 5 笔写 0 越界，按规格仍应读回 ${a[4].expected} 格。${k<0?'越界被拒且旧值保持，也算该测试通过。':'即使最终恢复成功，也要保留首个失败事件。'}${mode===3&&restored?'恢复前已经是原值，单靠本次读回无法检出漏写。换一个不同的原值复测。':''}`
      };
    },
    terms:[['对象字典','按索引和子索引组织设备里的参数及其访问属性。','教学参数允许 1～10 格，写入 11 格时应拒绝且保持旧值。','该范围与处理规则仅供模拟，不能外推到真实设备的对象。'],
      ['读回','写操作后单独读出参数，与独立预期进行比较。','先写 5 格再写 1 格，第二次要读到 1 格。','写前与写后恰好同值时，读回一致不能证明写动作发生。']],
    principle:'设 x 为写入请求，L、H 是含端点的整数下限和上限，旧值 v 与 x 同单位。先冻结预期：L ≤ x ≤ H 时应成功且新值为 x，越界时应拒绝且值仍为 v。再分别检查应答归属、应答类别和本笔读回。最后用测试前保存的值恢复并复读。测试编号只在模拟器里存在；若真实接口不能确认归属，记录“待核实”，不要从到达顺序猜。',
    code:'expected = original  # 教学回放，保持与被测对象独立\nfor i, x in enumerate(requests, 1):\n    valid = low <= x <= high\n    if valid:\n        expected = x\n    reply = matching_reply(i)  # 超时单独记为未确认\n    ok = reply is not None and reply.accepted == valid\n    actual = readback(i)\n    log(i, x, expected, actual, ok and actual == expected)',
    trap:'把“读回与写入相等”用作唯一规则。越界测试中，拒绝并维持旧值才算通过。若直接拿观测状态覆盖参考值，连续故障会被掩盖。',
    practice:'先保存第 2 课在 1 ms 到达、1.5 ms 处理、2 个等待位下的时序。再跑本课正常回放与迟到应答故障，保留两份记录。改一次原值，单独注入恢复漏写，复查最后一行。',
    next:'第 3 周把采样时刻、帧号、配置版本带入频谱分析。第 8 周给同一套参数检查增加重试和请求编号回绕。',
    variant(track,n){
      const theory=track==='theory',lo=2+n,hi=lo+5+n%3,initial=lo+2;
      const test=[hi+1,lo,hi,lo-1,hi-1][n%5],mode=theory?0:[1,3,2,0][n%4];
      const table=replay(lo,hi,initial,[hi,test,lo-1,initial],1,mode);
      const b=table[1],bad=table.findIndex(x=>x.issue!=='通过'),last=table.at(-1);
      const observed=table.map((x,i)=>`第 ${i+1} 笔采用应答 ${x.wrongId?i:i+1}（${x.response}），读回 ${x.actual} 格`).join('；');
      return {
        prompt:`模拟参数范围 ${lo}～${hi} 格，含端点，原值 ${initial} 格。依次写 ${hi}、${test}、${lo-1}、${initial} 格，越界要拒绝且不改值。第 2 笔先等到第 1 笔的重复成功应答。${theory?'请按规格给预期。':'观察记录（应答编号代表来源请求）为 '+observed+'。归属、应答与读回都必须正确。'}`,
        fields:theory?[
          choice('第 2 笔应如何判定',['沿用第 1 笔成功应答','隔离旧应答，期待本笔成功','隔离旧应答，期待本笔拒绝'],b.expectedReply==='成功'?1:2,'先按来源隔离旧应答，再按含边界的范围判本笔。'),
          number('第 3 笔后的预期值',table[2].expected,'格','越界不改变已接受的参数，找出最近一次合法写入。')
        ]:[
          number('第一个未通过的笔号（全通过填 0）',bad+1,'笔','先核对应答来自哪一笔，再按已冻结的预期逐笔比对。'),
          choice('首个问题的依据',['应答来自别笔','接受越界写入','成功应答但读回错误','归属、应答、读回均符合'],['误认旧应答','应答错误','读回不符','通过'].indexOf(bad<0?'通过':table[bad].issue),'旧应答不能代替本笔，即便恰好给出了同样的结果。'),
          number('按规格最终要恢复为',initial,'格','恢复值取自测试开始前的独立记录，不能拿最后一条观测作基准。')
        ],
        hint:'先做一列规格预期，再拿另一列逐行核对，别拿读回当作下一行的预期起点。',
        steps:[`写上限 ${hi} 格应成功。第 2 笔不能用第 1 笔应答，写 ${test} 格应${b.expectedReply}，期望 ${b.expected} 格。`,
          `第 3 笔低于下限，预期保留 ${table[2].expected} 格，第 4 笔恢复 ${initial} 格。`,
          theory?'单独核对成功、越界拒绝、恢复三种情形。':`${bad<0?'本轮均通过':'首错在第 '+(bad+1)+' 笔，'+table[bad].issue}。最终读回 ${last.actual} 格。`],
        remedial:'预先记下范围 2～6 格，原值 3 格。手算写 6、写 7、恢复 3 后的三条读回，再插入上一笔应答。'
      };
    }
  };
})();
