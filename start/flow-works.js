/* 「百川汇流」从过去的知识点、实践记录、已存复盘组合成工具。
 * 与课程共用的教学模拟另作参考。这里不读取笔记正文，不用日历轮换工程。 */
(function(root,create){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=create();
  else root.RiverWorks=create();
})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  const home='/signal-learning-lab/start/';
  // 每项都明确两条互补的基础。其余来源用于实现和检验，不把辅助阅读算成已实践。
  const projects={
    timer:{
      label:'定时器',title:'核对槽号和版本号，挡住迟到的定时消息',
      intro:'定时器到点了，消息队列却满了。等队列腾出位置，原来的定时器已经取消，同一个位置又建了新的。新旧定时器的槽号相同，版本号不同。执行前核对两项，才能识别迟到的旧消息。',
      task:'做一套定时器与队列联测工具',
      bridge:'定时器决定什么时候发，队列决定什么时候送到。把两份记录按同一个编号对齐，就能查出取消后误执行的消息。',
      basis:[
        ['osal/系统时基与定时器','记下启动、到期和取消时刻。用 8 位计数器重现从 255 回到 0 的那一步。'],
        ['osal/消息队列与重试','队满时保留待发消息。空出位置后重试，保留原来的定时器版本。'],
        ['design/状态机与事件','同一个槽位重新启用时换版本，让旧回调和新回调可以区分。'],
        ['debug/复现条件与证据','保存出错顺序，再让改过的实现逐步重跑。']
      ],
      extras:['libraries/单元测试与日志','algorithm/队列与环形缓冲区','rtos/队列与任务通知'],
      stages:['复现误执行','只等到期','核对版本'],
      steps:['给时钟一个可控的计数值。第 254 拍让第 7 版到期却发不出去，第 255 拍取消并重建。记录回绕后执行的是哪一版。','把旧消息留到新定时器到期再交付。即使此刻时间合适，它也是新定时器发出的吗？','建定时器时分配新版本，消息携带发出时的版本。对调两条消息的到达顺序，再测取消后不重建的情况。'],
      check:'旧版本执行 0 次，新版本恰好 1 次。把这组事件和断言存成每次改动后能自动运行的测试。',
      counter:'如果编号也会回绕，旧消息尚未清空时再次用到同一个编号，仍会误判。'
    },
    journal:{
      label:'断写恢复',title:'从最后一条完整日志后续写',
      intro:'第 43 条只写了开头就掉电。重启后发送方从第 42 条开始重发。先确认第 42 条完整，去掉末尾的残留字节。重发的第 42 条可以跳过，第 43 条要从头写入。',
      task:'做一个能断点续写的日志恢复器',
      bridge:'文件系统能读回已经写下的字节，队列还会重发没收到确认的记录。把文件末尾和待发序号放在一起，才知道该补哪一条。',
      basis:[
        ['libraries/FatFs 与存储驱动','找到最后一条完整记录的结尾，区分已保存的数据和残留字节。'],
        ['osal/消息队列与重试','重启时允许上一条再次送达，让恢复程序自己识别重复项。'],
        ['c/类型与内存布局','先约定序号和内容在一条记录里各占几字节，按同一布局读写。'],
        ['libraries/单元测试与日志','把一次写入拆到不同字节位置，逐个中断，再比较恢复后的完整序列。']
      ],
      extras:['design/状态机与事件','debug/复现条件与证据','linux/文件描述符'],
      stages:['留下残尾','检查重发','验证去重'],
      steps:['在电脑上建一个普通文件。每条占 8 字节，先完整写入 41、42，再只写 43 的前 3 字节。关闭文件后尝试直接续写。','先将文件缩到完整记录边界，再写 42、43。逐条读出编号，看完整的记录里有没有重复。','在同一批次按序号去重。将断写点从 0 到 8 字节逐个移动，每次重启两次，保存输入与最终序列。'],
      check:'每个断写位置恢复后都只有 41、42、43 各一条，内容一致。第二次恢复不再改变文件。',
      counter:'长度恰好是 8 的倍数也可能有损坏。这个模拟只覆盖尾部断写，真实介质还要验证内容完整性和落盘顺序。'
    },
    port:{
      label:'驱动移植',title:'驱动封装开销也要核对峰值负载',
      intro:'驱动多绕一层，每次可能只多花几十个时钟周期。把调用集中到最忙的 1 毫秒，看看哪些地方还能保留通用接口。',
      task:'做一张可复用的驱动移植预算表',
      bridge:'桥接接口让不同芯片共用业务代码。把完整调用多出的周期换算成时间，再乘上最忙时的调用次数，就能定位需要单独优化的路径。',
      basis:[
        ['design/桥接与观察者','固定同一个业务动作，分别走通用接口和直接调用，比较完整路径。'],
        ['mcu/启动与时钟','用本次计时的时钟频率，把新增周期数换成微秒。'],
        ['osal/任务与平台移植','保留同一串调用顺序，只替换平台实现，便于横向比较。'],
        ['engineering/分层与变化范围','只让超出预算的高频路径直接调用，其余模块保持可移植。']
      ],
      extras:['tools/版本与构建','tools/日志与实时追踪','core/中断与现场保存'],
      stages:['量完整调用','换个平台','找最小改动'],
      steps:['把完整调用的周期差、计时频率和每秒调用次数填进表。再加一列“最忙的 1 毫秒调用多少次”，比较两种占比。','保留调用时刻，换一组平台频率和周期差。看是平台差异还是业务突发让预算超限。','只在突发窗口内绕开一部分封装。逐步减少直接调用的次数，找到恰好能满足预算的边界。'],
      check:'这组模拟要求每秒新增占比不超过 2%，任意 1 毫秒窗口不超过 5%。报表要能指出超预算的窗口。',
      counter:'一次完整调用已经包含了内部跳转开销。把两者再相加会重复计费。算出的占比也不能替代板上响应时间。'
    },
    wake:{
      label:'唤醒首帧',title:'外设就绪时，首个新样本可能还没到',
      intro:'休眠前的读数还留在内存里。唤醒后接口已经能读，外设也报告就绪，但第一次新采样可能还没完成。',
      task:'做一个唤醒后首帧有效性检查器',
      bridge:'唤醒流程告诉你外设何时就绪，接收流程告诉你数据是哪一次采的。把两条时间线合在一起，才能排除上次留下的值。',
      basis:[
        ['power/芯片模式与状态保留','列出休眠期间还会保留的变量，在模拟中故意留下旧数据。'],
        ['protocol/接口与数据接收','给每轮采集编号，分清读到了数据和收到了本轮数据。'],
        ['power/内核休眠与唤醒','分别标记处理器唤醒和外设就绪时刻，测量中间的等待。'],
        ['mcu/触发与采样','记录第一次新采样的完成时刻，检查接收端有没有提前放行。']
      ],
      extras:['equipment/逻辑分析与协议时序','osal/系统时基与定时器','design/状态机与事件'],
      stages:['留下旧值','只等就绪','核对批次'],
      steps:['保留上一轮的缓存，唤醒后立即读取。记录读数的批次，查它是在什么时候产生的。','把读取推迟到外设就绪。让采样再晚一点结束，检查此时拿到的还是不是旧数据。','同时核对采集批次和完成标志。再模拟一次采样一直不完成，要求超过等待上限后明确报告超时。'],
      check:'旧值被接受 0 次，本轮首帧只交付 1 次。把唤醒、就绪、采样和交付画在同一条时间线上。',
      counter:'物体静止时两轮读数可以相等。用数值有没有变化来判新旧，会把正确的新样本也丢掉。'
    }
  };
  // 旧练习与新版主线不是同一套编号。这里只按明确的实验用途取回结论，不解析手写内容。
  const links={
    timer:[[2,'把对象写入动作换成定时消息，检查重试是否导致重复执行。'],[12,'复用验证方案，让取消和重试的先后顺序每次都能重现。']],
    journal:[[11,'沿用之前的异常恢复判据，这次再检查重发后是否重复落盘。'],[1,'把原来的数据检查脚本用于复核恢复后的记录序号。']],
    port:[[10,'复用计时条件，分开核算整秒和最忙时段的开销。'],[7,'拿同一个补偿函数作固定负载，比较两种调用路径。']],
    wake:[[9,'从采样条件确定唤醒后最早可能完成转换的时刻。'],[4,'沿用原来的波形对照方法，把就绪与第一次有效读数画在一起。'],[8,'给唤醒后的测速数据加批次号，防止把上次的位置当成新起点。'],[3,'拿通信波形区分唤醒后的首次应答和首次有效样本。'],[5,'按采样窗检查唤醒后有没有混进旧样本。'],[6,'回看滤波器要保留哪些历史值，区分历史状态和本轮新输入。']]
  };
  // 比较要交付的功能。只共享某个基础概念（例如“队列”），仍有可能是不同的工程。
  const overlap={
    timer:/定时.{0,14}(取消|重建|队列联测)|取消.{0,10}(重试|定时器)/,
    journal:/(掉电|断写|断电).{0,16}(恢复|去重|续写|日志)|日志.{0,10}(去重|断写|续写)/,
    port:/驱动.{0,14}(移植预算|封装开销|分层预算)|移植.{0,10}(开销表|预算表)/,
    wake:/(休眠|唤醒).{0,12}(首帧|旧值|读数|首个样本)/
  };
  const supplement={
    timer:['让自动测试检查已取消的第 7 版一次也没有执行。','把槽号和版本号一起放进环形队列，复用槽位时保留原始版本。','把消息改成任务通知后再试一次，检查通知是否保留当时的版本。'],
    journal:['给写入、等待确认、重发各定义一个状态，按断电位置恢复。','保存断写位置和重发顺序，确认恢复程序第二次运行不再改动文件。','换用电脑文件描述符写入，模拟只写入部分字节就停止。'],
    port:['固定工具链和编译选项，比较封装与直调的同一组调用。','从时间线截出最忙的 1 毫秒，复核那个窗口里的调用次数。','单独记录中断发生的时刻，避免把发生抢占的时间都算成封装开销。'],
    wake:['用两条信号分别标记外设就绪和采样完成，测量两者相隔多久。','在唤醒时启动超时计时器，等不到新样本就报告超时。','把外设就绪和首个样本完成分别设为两个事件，只有后者允许上报。']
  };
  const practice={
    timer:[['#course-7-4','计时器回绕','把回绕前建的定时器放到回绕后重试。'],['#py-pytest','自动化测试','把每个事件顺序写成一条断言。'],['/mcu-software-lab/#clock','时间戳','用模拟时钟制造计数回绕。']],
    journal:[['#course-2-5','归档策略','把每条记录都要保存的约束放进断写测试，检查丢失与重复。'],['/mcu-software-lab/#replay','事件回放','把故障发生前后的写入按原顺序重新执行。'],['#py-pandas','日志筛选','按编号统计恢复后的重复项。']],
    port:[['/mcu-software-lab/#budget','执行预算','用短窗口再次检查开销。'],['#course-7-5','移植计时','把实测的完整周期差带入预算表。']],
    wake:[['#course-1-4','数据有效期','给新一轮采样单独设等待上限，超时也不再沿用旧值。'],['#freshness','数据时效','对照采样与交付时刻，检验首帧新鲜度。'],['/hardware-learning-lab/#sampling','电路采样','从采样完成条件推算首帧最早放行时刻。']]
  };
  function forPoint(topic,title){
    return Object.entries(projects).flatMap(([id,p])=>{
      const b=p.basis.find(([key])=>key===topic+'/'+title);
      return b?[{id,label:p.task,why:b[1]}]:[];
    });
  }

  /** 以匹配到的原始材料构造候选，不用新课、收藏或未解决问题推断已有能力。
   * 来源类型分开显示。只返回可公开的标题、入口和状态，不复制任何用户输入。 */
  function select({topics=[],records=[],stored=[],reflections=[],days=[],busy=[],active='',finished=[]}={}){
    const index=new Map(),archive=new Set(stored),history=new Map(),reviewed=new Set(reflections);
    for(const t of topics) t.points.forEach(([name],i)=>{
      const key=t.key+'/'+name;
      index.set(key,{key,name,href:'note.html#topic/'+t.key+'/'+i});
    });
    for(const day of days)if(/^(?:[1-9]|1[0-2])-[1-6]$/.test(day))history.set('#course-'+day,1);
    for(const record of records){
      if(!record||typeof record.url!=='string')continue;
      const url=record.url.startsWith(home)?record.url.slice(home.length):record.url;
      const stage=record.proof?.stage;
      const level=stage==='field'?4:stage==='solo'?3:!record.proofOnly&&['done','resolved'].includes(record.state)?2:0;
      if(level>0)history.set(url,Math.max(level,history.get(url)||0));
    }
    function source(note,role){
      const level=history.get(note.href)||0;
      const local=archive.has(note.key);
      const status=['','已做练习','自评看懂','独立完成记录','实测记录'][level]||(local?'已有笔记':'天见其明');
      return {...note,role,status,level,local,score:level===4?9:level===3?7:level===2?3:level===1?2:local?1:0};
    }
    const plans=[];
    for(const [id,p] of Object.entries(projects)){
      const refs=p.basis.map(([key,role])=>index.has(key)&&source(index.get(key),role)).filter(Boolean);
      const extra=[];
      for(const [week,role] of links[id])if(reviewed.has(week))extra.push({name:'原练习 '+week,href:'#reflection-'+week,role,status:'已存实验结论',score:6});
      for(const [href,name,role] of practice[id])if(history.has(href))extra.push(source({href,name},role));
      for(const key of p.extras)if(index.has(key)&&history.has(index.get(key).href)){
        const note=index.get(key);
        extra.push(source(note,supplement[id][p.extras.indexOf(key)]));
      }
      // 匹配不到所需的原文时只保留手工查看入口，不能拿其他标题顶替。
      const eligible=refs.length===p.basis.length;
      const support=[...refs,...extra].filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
      const score=support.slice(0,4).reduce((n,x)=>n+x.score,0);
      const conflict=busy.some(text=>typeof text==='string'&&(overlap[id].test(text)||[p.task,p.title,'#confluence-'+id].some(x=>text.includes(x))));
      const archived=finished.includes(id);
      plans.push({id,skills:refs,refs:[...refs,...extra],support,eligible,archived,conflict,
        priority:active===id?4:archived||conflict||!eligible||support.length<2?0:3,score});
    }
    return plans.sort((a,b)=>b.priority-a.priority||b.score-a.score);
  }
  return {projects,select,forPoint};
});
