/* 第一周 · 合成位置帧的端到端判定。演示与独立题分开取样，图、逐拍表与复盘共享同一次计算。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const numeric=(label,answer,unit,why)=>({label,answer,unit,tol:0,why});
  const choice=(label,answer,options,why)=>({label,answer,options,why});
  const pick=(key,label,options,value=0)=>({key,label,options,value});
  const slide=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const line=(label,values)=>({label,values});
  // 角度预算以十分之一度设定。先换成整数微度，避免浮点舍入把恰好达标的时刻排除。
  const ageLimit=(rpm,budget)=>Math.floor(Math.round(budget*1e6)/(6*rpm));
  const lag=(rpm,time)=>rpm*6*time/1e6;
  const fixed=(n,places=3)=>Number(n.toFixed(places));
  // 仅在随堂短测入口解释专用编号。原日课和旧记录可以合法使用相同的六位题号。
  // 只用题号重建公开工况，独立于正文演示的排队时间和用户草稿。
  const quizStart=900000;

  // 以下短测用 signaturePrompt 保留旧版原题标识。只改显示文字和讲解时，
  // 同一工况的历史提示、作答、复练仍归到同一个变式，不能借改写题干重复计分。
  // 首错只标出题面已有的时间区间（μs），不提前画出待求的截止点。
  const span=(field,caption,start,end)=>({...field,caption,range:[start,end]});
  /** 标定残差按最坏方向占用角度预算。余量始终以整数微度比较，
   * 实际等待取整前先判断通信能否完成，不能把负预算改成“允许等 0 μs”。 */
  function angleQuiz(track,index){
    const rpm=1200,rate=6*rpm;
    // 残差（百分之一度）、通信时间、工程题的实际排队时间、通信时限（μs）。
    // 第三组通信本身超时，第四组零排队恰好达标，用同一组选项区分两种边界。
    const cases=[
      [1,120,18,120],[4,120,13,119],[1,140,0,140],[10,125,0,125],
      [10,124,1,124],[2,120,16,121],[6,118,13,117],[8,120,7,119],
      [3,125,9,125],[7,117,12,119],[9,116,11,116],[5,126,5,125]
    ];
    const [hundredths,comm,queue,deadline]=cases[index%cases.length];
    const residue=hundredths*10000,remaining=1000000-residue;
    const maxAge=Math.floor(remaining/rate),maxWait=maxAge-comm;
    const error=wait=>residue+rate*(comm+wait);
    const angle=wait=>(error(wait)/1e6).toFixed(4)+'°';
    const bound=(residue/1e6).toFixed(2);
    const allowance=(remaining/1e6).toFixed(2);
    const turn=`转轴每分钟转 ${rpm} 圈，每秒转 ${rpm} × 360 ÷ 60 = ${rate}°。每秒有 100 万微秒，所以每微秒转 ${rate/1e6}°。`;
    const budgetStep=`扣掉标定残差，可用于转动的角度是 1° − ${bound}° = ${allowance}°。用 ${allowance}° 除以每微秒的转角，向下取整。从采样到使用的总帧龄最多 ${maxAge} μs。`;
    const margin=wait=>{
      const left=1000000-error(wait);
      return left===0?'恰好达到允许上限':(left>0?'还剩 ':'超出 ')+(Math.abs(left)/1e6).toFixed(4)+'°';
    };
    const assumptions='共用同一时钟，不做预测补偿，忽略其他误差。';
    if(track==='practice'){
      const timely=comm<=deadline,usable=error(queue)<=1000000;
      return {
        signaturePrompt:`转轴匀速 ${rpm} 转/分，标定残差上界 ${bound}°。要求通信不超过 ${deadline} μs，使用时最坏同向总误差不超过 1°。采样后 ${comm} μs 收到，再排队 ${queue} μs。两项分别达标吗？`,
        prompt:`模拟转轴以 ${rpm} 转/分匀速正转。控制器在编码器采样后 ${comm} μs 收到数据，再排队 ${queue} μs 才使用。要求通信不超过 ${deadline} μs，使用时总误差不超过 1°。标定残差最大 ${bound}°，按与转动误差同向相加。${assumptions}两项分别达标吗？`,
        fields:[
          span(choice('通信',timely?'及时':'超时',['及时','超时'],comm===deadline
            ?'核对“不超过”的含义。比较采样到收齐的时间与通信时限，留意两者相等时的判定。'
            :'通信计时到控制器收齐数据就结束。先去掉排队时间，再与通信时限比较。'),'从采样到收齐',0,comm),
          span(choice('位置精度',usable?'达标':'超限',['达标','超限'],
            '精度要看控制器使用数据的时刻。把通信和排队时间相加，算出转角，再加上同向的标定残差。'),'从采样到使用',0,comm+queue)
        ],
        hint:'把采样记为 0 μs。分别标出控制器收齐数据、使用数据的时刻，再看两项要求各用哪个时刻。',
        steps:[`从采样到收齐用时 ${comm} μs。${comm} μs ${timely?'≤':'>'} ${deadline} μs，通信${timely?'及时':'超时'}。`,turn,
          `从采样到使用经过 ${comm} + ${queue} = ${comm+queue} μs。总误差为 ${comm+queue} × ${rate/1e6}° + ${bound}° = ${angle(queue)}，${margin(queue)}，位置精度${usable?'达标':'超限'}。`,
          `只让控制任务多等 1 μs，通信仍用 ${comm} μs，总误差会变成 ${angle(queue+1)}。排队只改变使用时刻。`],
        remedial:'保持通信和转速不变，把排队时间加长 1 μs，重新核对两项判定。'
      };
    }
    const hint=`先从 1° 里扣掉标定残差 ${bound}°。剩下的角度才允许转轴在通信和排队期间转过。`;
    const boundary='先按排队 0 μs 计算。把通信期间的转角加上标定残差，检查收齐数据时是否已超过 1°。';
    const field=maxWait<=1
      ?choice('最长排队时间',maxWait<0?'无可行解':`最多排队 ${maxWait} μs`,
        ['无可行解','最多排队 0 μs','最多排队 1 μs'],boundary)
      :numeric('最长排队时间',maxWait,'μs',hint);
    if(maxWait>1)field.hintFor=value=>{
      const x=Number(value);
      if(x===maxAge)return `你算出的是总帧龄，包含通信和排队。先扣除通信已经用掉的 ${comm} μs，再填排队时间。`;
      if(x===Math.floor(1000000/rate)-comm)return hint;
      if(x===maxWait+1||!Number.isInteger(x))return '调度只能等待整微秒。把允许的总时长向下取整，再扣除通信耗时。';
      if(x<0)return '排队时间不能为负。先核对秒与微秒的换算，再从总帧龄中扣除一次通信耗时。';
      return '把填写的排队时间加回通信耗时。按总时长算出转角，再加标定残差，检查能否再多等 1 μs。';
    };
    const steps=[turn,budgetStep,maxWait<0
      ?`通信就要 ${comm} μs，超过允许的总帧龄。排队 0 μs 时总误差已是 ${angle(0)}，${margin(0)}。即刻使用也无可行解。`
      :`最多排队 ${maxAge} − ${comm} = ${maxWait} μs。排队 ${maxWait} μs 时总误差为 ${angle(maxWait)}，${margin(maxWait)}。排队 ${maxWait+1} μs 时为 ${angle(maxWait+1)}，${margin(maxWait+1)}。`];
    // 固定对照放在提交后的解析中。只改变残差，不能把无残差的排队上限用作本题答案。
    if(comm===120){
      const wait=ageLimit(rpm,1)-comm;
      steps.push(`固定对照。只把标定残差改为 0°。排队 ${wait} μs 时转过 ${lag(rpm,comm+wait)}°，排队 ${wait+1} μs 时转过 ${lag(rpm,comm+wait+1)}°。所以无残差时最多排队 ${wait} μs。`);
    }
    return {
      signaturePrompt:`转速仍为 ${rpm} 转/分，通信耗时 ${comm} μs。标定后还有 ${bound}° 的残差上界。按最坏同向叠加，要求总误差 ≤ 1°。调度按整数微秒计，最多还能排队多久？`,
      prompt:`模拟转轴以 ${rpm} 转/分匀速正转。编码器采样后，通信耗时 ${comm} μs。控制器收齐数据后还要排队。标定后还有 ${bound}° 的残差上界，按与转动误差同向相加。${assumptions}使用时总误差不得超过 1°。最多能排队多少个整微秒？`,
      fields:[span(field,'从采样到收齐，已用的通信时间',0,comm)],hint:maxWait<=1?boundary:hint,steps,
      remedial:'从采样到使用的时间包含通信和排队。把计算出的排队时间代回总误差公式，再多加 1 μs 验证边界。'
    };
  }

  /** 相邻差分题只使用合成采样时间。计算题换一个抖动量，避免复述演示的 300、200；
   * 工程题固定异常间隔，单独改变独立发送清单，区分有缺口与能定位原因。 */
  function intervalQuiz(track,index){
    const period=[250,200,400,125,500,300][Math.floor(index/2)%6];
    const stamps=Array.from({length:5},(_,k)=>period*k);
    const list=a=>'['+a.join(', ')+']';
    if(track==='theory'){
      const shift=index%2?-40:25;
      stamps[2]+=shift;
      const delta=stamps.slice(1).map((time,i)=>time-stamps[i]);
      const label=shift>0?'推迟':'提前';
      const fields=[1,2].map(i=>{
        const a=stamps[i],b=stamps[i+1];
        const why=`第 ${i+1} 段从 ${a} μs 到 ${b} μs。用结束时刻减开始时刻，再与计划间隔 ${period} μs 比较。`;
        const field=numeric(`第 ${i+1} 个间隔`,delta[i],'μs',why);
        field.hintFor=value=>{
          const x=Number(value);
          if(x<0)return '相减的方向可能反了。按时间先后，用后一条记录的采样时刻减前一条。';
          if(x===period)return `${period} μs 是计划间隔。第 3 次采样时刻有变化，请用记录的两个端点重新相减。`;
          if(x===stamps[2])return '第 3 条记录写的是采样时刻。两次采样相隔多久，还需要减去起点。';
          if(x===Math.abs(shift))return '填入的数值是采样时刻的改变量。题目要的是相邻两次采样相隔的时间。';
          if(x===delta[3-i])return `第 3 个时刻是第 2 段的终点，也是第 3 段的起点。${label}第 3 次采样后，前后两段的长度变化方向相反。`;
          return why;
        };
        return span(field,`第 ${i+1} 次到第 ${i+2} 次采样`,a,b);
      });
      const versus=x=>`比计划${x>period?'多':'少'} ${Math.abs(x-period)} μs`;
      return {
        signaturePrompt:`采样周期 ${period} μs。只将第 3 个时间戳${label} ${Math.abs(shift)} μs，得到 ${list(stamps)} μs。相邻差分 np.diff 的第 2、3 项各是多少？`,
        prompt:`采集器计划每 ${period} μs 采一次。模拟时只把第 3 次采样${label} ${Math.abs(shift)} μs。记录的采样时刻为 ${list(stamps)} μs。用相邻差分函数 np.diff 求间隔，第 2 段和第 3 段各有多长？`,
        fields,
        hint:'把相邻两次采样之间的时间算作一段。第 3 次采样同时是前一段的终点、后一段的起点。',
        steps:[`第 2 段用第 3 次减第 2 次。按记录计算，${stamps[2]} − ${stamps[1]} = ${delta[1]} μs，${versus(delta[1])}。`,
          `第 3 段用第 4 次减第 3 次。${stamps[3]} − ${stamps[2]} = ${delta[2]} μs，${versus(delta[2])}。`,
          `5 个时刻给出 4 个间隔 ${list(delta)} μs。第 2、4 次采样时刻都没变，所以两段相加仍为 ${2*period} μs。`,
          '核对真实日志时，先确认时间戳记的是采样还是接收。查采样间隔要对照触发记录，查接收间隔还需核对传输排队时间。'],
        remedial:'把第 3 次采样放回计划时刻，再比较前后两个间隔各变了多少。'
      };
    }
    const known=index%2===1,kept=stamps.filter((_,k)=>k!==2);
    const options=['能确认归档少了一条已发送记录','只能确认间隔异常，需核对序号或发送清单','能确认采样硬件漏触发'];
    const field=choice('证据范围',options[known?0:1],options,'先把归档中的前后时刻与采样计划对齐，再找能证明发送端实际发出了哪些记录的证据。');
    field.hintFor=value=>{
      if(value===options[2])return '要判断采样硬件有没有漏触发，需核对触发计数。一个长间隔不能定位故障环节。';
      return known?'题目还给出了独立发送清单。逐条对照同一批次的发送时刻和归档时刻。'
        :'间隔变长可能有多种原因。要确认归档少了一条，先找出能证明那一条确实发过的记录。';
    };
    return {
      signaturePrompt:`标称周期 ${period} μs，归档中的采样时刻为 ${list(kept)} μs。${known?'独立发送清单确认发出了 '+list(stamps)+' μs 的五条记录。':'没有触发序号或发送清单，也无法排除采样抖动。'}能据此得出什么结论？`,
      prompt:`模拟采集器计划每 ${period} μs 采一次。归档中记录的采样时刻为 ${list(kept)} μs。${known?'同一批次的独立发送清单显示，采样时刻为 '+list(stamps)+' μs 的五条记录都已发出。':'没有触发序号或发送清单，采样时刻也可能偏离计划。'}根据已有记录，能确定什么？`,
      fields:[span(field,'归档中第 2 条到第 3 条',kept[1],kept[2])],
      hint:'采样计划只能说明预期时刻。要查证归档是否漏记，哪些记录能证明发送端发过什么？',
      steps:[`归档第 2、3 条相隔 ${kept[2]} − ${kept[1]} = ${kept[2]-kept[1]} μs，比计划多 ${kept[2]-kept[1]-period} μs。`,
        known?`发送清单有 ${stamps[2]} μs 这一条，归档中没有。可确认归档少了一条已发送记录，但无法仅凭清单判定是在传输还是写入时丢失。`:'仅凭一个长间隔不能断定丢帧。采样时间偏移、发送或写入环节漏记都有可能，先核对触发序号与独立发送清单。',
        '实查前先确认时间戳的来源。采样时刻应对照触发记录，接收时刻还受传输队列影响。'],
      remedial:'为每次触发、发送和归档保留相同的采样序号。对齐三份记录，找出最先缺少该序号的位置。'
    };
  }

  lessons['1-1']={
    dayBrief: {
      scene: "电机以 1200 转/分匀速旋转。编码器采下轴角，控制器用 120 μs 收齐数据，又排队 18 μs 才使用。两端共用时钟，不做预测补偿，暂不计其他误差。",
      answer: "排队只推迟控制环使用数据的时刻。收齐到使用、采样到使用两段时间都会增加，采样到收齐仍是 120 μs。",
      expected: "控制环使用位置时，转轴从采样起转过的角度不能超过 1°。排队时间按整微秒设置，要找出仍满足精度的最大整数。",
      reason: "转轴每微秒转 0.0072°。通信 120 μs 后排队 18 μs，滞后为 138 × 0.0072° = 0.9936°，比 1° 少 0.0064°。",
      verify: "只把排队时间从 18 μs 加到 19 μs。滞后变为 1.0008°，超出 0.0008°，所以最多排队 18 μs。保留两位小数会掩盖这次超限。"
    },
    skill:'data-age',name:'从角度反推等待上限',
    question:'校验通过，轴角为什么仍然落后？',
    scene:'电机以 1200 转/分匀速转动。编码器锁存位置后，通信花了 120 μs，控制任务还在排队。允许滞后 1°，等于上限可用。两端共用时钟，不做预测补偿，暂忽略其他误差。',
    goal:'在指定转速下算出最长整数排队时间，并分别判断通信及时性与使用时的位置精度。',
    recall:'把编码器锁存、控制器收到和控制环使用排在一条时间轴上。若只加长任务排队，哪两个时刻之间的间隔会变化？',
    prediction:'同一帧分别排队 18 μs 和 19 μs 时，哪些情况能满足精度？',
    options:['两次都能','只有 18 μs 能','两次都不能'],
    controls:[
      slide('rpm','轴转速','转/分',100,3000,100,1200),
      slide('comm','通信耗时','μs',0,2000,1,120),
      slide('queue','收帧后排队','μs',0,2000,1,18),
      slide('budget','允许滞后','°',0.1,10,0.1,1)
    ],
    fault:{queue:19},
    run({rpm,comm,queue,budget}){
      const omega=6*rpm,maxAge=ageLimit(rpm,budget),maxQueue=maxAge-comm;
      const times=[0,comm,comm+queue,comm+queue+1],stages=['采样','收到','使用','若多等 1 μs'];
      const angles=times.map(t=>lag(rpm,t));
      const rows=times.map((t,i)=>[t,stages[i],angles[i],t<=maxAge?'符合精度':'超出精度']);
      const spare=maxQueue>=0?'最多可排队 '+maxQueue+' μs':'仅通信已超出整数上限 '+(-maxQueue)+' μs，即刻使用仍超限';
      return {
        columns:['采样后 / μs','时刻','轴已转过 / °','判定'],rows,lines:[line('位置滞后',angles)],
        unit:'°',threshold:budget,mark:times.findIndex(t=>t>maxAge),
        verdict:'排队 '+queue+' μs 时，位置滞后 '+angles[2]+'°，'+rows[2][3]+'。再等 1 μs 会变成 '+angles[3]+'°，'+rows[3][3]+'。',
        explain:rpm+' ÷ 60 = '+fixed(rpm/60,5)+' 圈/秒'+(rpm%60?'（约）':'')+'。每圈 360°，每秒转过 '+omega+'°。允许年龄为 '+budget+' ÷ '+omega+' 秒，约 '+fixed(budget*1e6/omega)+' μs。整数上限 '+maxAge+' μs，扣除通信 '+comm+' μs，'+spare+'。实际年龄是 '+comm+' + '+queue+' = '+times[2]+' μs。'
      };
    },
    terms:[
      ['数据年龄','从传感器锁存到本次使用已经过了多久。','通信 200 μs，排队 80 μs，使用时年龄为 280 μs。','读取缓存不会让年龄归零。'],
      ['微秒（μs）','一秒的百万分之一。','2 ms = 2000 μs = 0.002 s。','角速度用度/秒时直接乘微秒数，会把滞后放大一百万倍。']
    ],
    principle:'把采样时刻的指针固定，观察转轴在等待期间扫过的角。n 为转速绝对值（转/分，n > 0），每秒角速度 ω = n × 360 ÷ 60，单位 °/s。A 是非负整数年龄（μs），转角是 ω × A ÷ 10⁶。给定剩余滞后预算 B（°），要求转角 ≤ B，因此 A ≤ B × 10⁶ ÷ ω。向下取整后再减通信耗时。若有标定偏差，先扣除其最坏误差。变速时可用区间内速度绝对值上界作保守估计。静止时该角度约束不再给出有限时限，仍要另查失联。',
    code:`# n 为正整数转速，budget_udeg 为允许的整数微度
def decide(n, budget_udeg, comm_us, waited_us):
    age_us = budget_udeg // (6 * n)
    queue_us = age_us - comm_us  # 负值必须保留
    return age_us, queue_us, 0 <= waited_us <= queue_us

for waited in (18, 19):
    print(decide(1200, 1_000_000, 120, waited))`,
    trap:'向上舍入会把超限点放进来。通信截止线管到达时刻，精度截止线管使用时刻。周末的 1 ms 是另一项独立的接收规则。',
    next:'第 4 课把这条截止线应用到缓存。接收成功之后，核对控制任务真正读取的时刻。',
    practice:'先只改排队时间找出最后一个合格整数。再把转速改为 600 转/分，设通信 200 μs，比较立即使用与再等 1800 μs 的角度差。',
    variant(track,n,scope='day'){
      if(scope==='quiz'&&n>=quizStart)return angleQuiz(track,n-quizStart);
      const theory=track==='theory';
      const rpm=theory?900+((n*7)%20)*100:1200+((n*5)%13)*100;
      const budget=(theory?12+(n*3)%11:5+(n*4)%13)/10;
      const maxAge=ageLimit(rpm,budget),omega=rpm*6;
      if(theory){
        const comm=Math.floor(maxAge*(3+n%5)/10);
        return {
          prompt:'转台匀速 '+rpm+' 转/分，允许滞后 '+budget+'°，通信占用 '+comm+' μs，其他误差为零。截止点可用。按整数微秒排队，该怎样分配时间？',
          fields:[
            numeric('角速度',omega,'°/s','先把每分钟转数除以 60，再把每圈换成 360°。'),
            numeric('最长排队',maxAge-comm,'μs','检查你算的是总年龄还是排队余量。总年龄需向下取整，再扣已用时间。')
          ],
          hint:'先得到每秒扫过多少度，再看一微秒移动多少度。',
          steps:[rpm+' × 360 ÷ 60 = '+omega+'°/s。',budget+' × 10⁶ ÷ '+omega+' ≈ '+fixed(budget*1e6/omega)+' μs，最大整数是 '+maxAge+' μs。',maxAge+' − '+comm+' = '+(maxAge-comm)+' μs。多等一微秒，滞后达到 '+lag(rpm,maxAge+1)+'°。'],
          remedial:'先用 60 转/分检查换算。1 秒一圈，1 ms 转过多少度？再用同样方法算本题的 1 μs。'
        };
      }
      const arrival=n===0?80:Math.max(1,maxAge-10-(n%7));
      const use=n===0?90:maxAge+[1,0,-3,8][n%4];
      const deadline=n===0?500:arrival+[0,5,-1,-2][n%4];
      const timely=arrival<=deadline,usable=use<=maxAge;
      return {
        prompt:'轴匀速 '+rpm+' 转/分，允许滞后 '+budget+'°。采样后 '+arrival+' μs 收到，'+use+' μs 使用，通信时限 '+deadline+' μs，两个上限均允许相等。无其他误差，分别判断两条约束。',
        fields:[
          choice('通信',timely?'及时':'超时',['及时','超时'],'通信只看采样到收到的时长，别加上后续排队。'),
          choice('位置精度',usable?'达标':'超限',['达标','超限'],'以使用时刻而非收帧时刻计算轴转过的角度。'),
          numeric('精度允许的最大整数年龄',maxAge,'μs','先从角度换成秒，再乘一百万换成微秒，不能四舍五入。'),
          choice('精度时限依据','允许角度除以每秒转角',['通信时限减去排队','允许角度除以每秒转角','收到时刻加通信时限'],'画两条截止线。只有一条会随转速改变。')
        ],
        hint:'先标收帧截止线。另一条线由允许的转角决定。',
          steps:['收帧 '+arrival+' μs '+(timely?'≤ ':'> ')+deadline+' μs，通信'+(timely?'及时':'超时')+'。','每秒转 '+omega+'°，年龄上限 '+budget+' × 10⁶ ÷ '+omega+' ≈ '+fixed(budget*1e6/omega)+' μs，取整后 '+maxAge+' μs。','使用时转过 '+lag(rpm,use)+'°，精度'+(usable?'达标':'超限')+'。'],
        remedial:'固定收到时刻，只把使用时刻向后推迟 20 μs。先说哪一个判定一定不变，再回到原题计算。'
      };
    }
  };
  lessons['1-2']={
    dayBrief: {
      scene: "编码器计划每 250 μs 采一次位置。教学程序从 0 μs 起生成九行记录，最后一行是 2000 μs。接收方只有归档文件，起初拿不到独立发送清单。",
      answer: "相邻两次采样时刻相减，得到两次采样之间的时间。单帧年龄则用这帧的使用时刻减去采样时刻，反映控制器用到的数据有多旧。",
      expected: "先检查文件内每个相邻间隔是否都等于 250 μs。要证明整批完整，还要核对预定起止时刻或独立发送清单。",
      reason: "九行的八个间隔均为 250 μs。另看 0、250、550 μs，后两次相隔 300 μs，比计划长 50 μs。先分清采样与接收时刻，再查采集触发或传输队列，不能断言丢帧。",
      verify: "只删除 500 μs 那一行。归档中 750 − 250 = 500 μs，比计划多 250 μs。要区分漏采和漏记，需另查触发记录和发送清单。"
    },
    skill:'sample-continuity',name:'定位归档缺口',
    question:'图上没缺口就一定没丢行吗？',
    scene:'轴在慢速转动。把九次合成锁存按 250 μs 等间隔写进文件，计数从 8190 跨到 0，每圈 8192 格。现在只把删改后的文件交给不知原长度的同事，让他从采样时刻和可选的发送清单判断完整性。',
    goal:'在列出的采样时刻中找出第一个异常间隔，并判断能否证明整批记录完整。',
    recall:'上一次算的是单帧从锁存到使用过去多久。两条相邻记录的采样时刻相减，测的还是同一件事吗？',
    prediction:'如果删掉末尾一行，不给预定终点或发送清单，只看相邻时间差，能得到什么结论？',
    options:['一定出现双倍间隔','能证明整批完整','只能判断剩下的相邻间隔'],
    controls:[
      pick('drop','改动归档',['保留九行','删除 500 μs','删除 1000 μs','删除末行']),
      pick('manifest','独立发送清单',['未提供','提供九个发送时刻'])
    ],
    fault:{drop:1},
    run({drop,manifest}){
      const target=[-1,500,1000,2000][drop];
      const sent=Array.from({length:9},(_,k)=>250*k);
      const kept=sent.filter(t=>t!==target);
      const dt=kept.map((t,k)=>k?t-kept[k-1]:null);
      const gap=dt.findIndex(x=>x!==null&&x!==250);
      const missing=manifest?sent.filter(t=>!kept.includes(t)):[];
      const rows=kept.map((t,k)=>[t,[8190,8191,0][Math.floor(t/1000)],dt[k]??'起点',
        k===gap?'间隔异常':manifest?'清单内':'仅有日志']);
      const mark=gap>=0?gap:missing.length?rows.length-1:-1;
      if(missing.length&&gap<0)rows[mark][3]='后面还有应到记录';
      const finding=gap>=0?'首个异常在 '+kept[gap-1]+' → '+kept[gap]+' μs，跨了 '+dt[gap]+' μs。':'留下的 '+(kept.length-1)+' 个间隔均为 250 μs。';
      const conclusion=manifest?(missing.length?'发送清单有 '+missing[0]+' μs，文件没有。':'发送清单和文件逐条一致。'):
        gap>=0?'有一个采样时隙没有记录，不能确定是哪一环丢失。':'首尾是否缺行，证据不足。';
      return {
        columns:['采样 / μs','位置 / 计数','距前一点 / μs','检查'],rows,
        lines:[line('相邻间隔',dt)],unit:'μs',mark,threshold:250,
        verdict:'文件共 '+kept.length+' 行。'+finding+conclusion,
        explain:'差分图的横坐标取后一行的时间，首行没有前驱。'+(gap>=0?'从 '+kept[gap-1]+' 加 250 应到 '+(kept[gap-1]+250)+' μs。':'最后一个已知采样时刻是 '+kept.at(-1)+' μs。')+
          (manifest?'逐个核对独立清单 0、250、…、2000 μs，可以检查两端。':'仅凭现存文件，最后一个时刻之后没有下一行可供相减。')+
          '位置计数重复或跨零都不能替代时间检查。'
      };
    },
    terms:[['相邻差分','后一条读数减前一条，差的单位与原列相同。','采样时间 0、250、750 μs 得到两个间隔 250、500 μs。','若改用电脑收包时刻，排队抖动也会形成长间隔。']],
    principle:'令 t[k] 表示第 k 行的采样时间（μs），k 从 0 开始，Δt[k] = t[k] − t[k−1] 只对 k ≥ 1 有定义。若固定周期 P > 0 且无抖动、回绕、乱序，Δt 为 P 的整数倍时，中间未记录的时隙数是 Δt/P − 1。末尾缺行没有后继，必须另有批次边界。真实系统要给同一次触发、锁存、发送和写盘带上同一个触发编号，避免凭形状猜故障位置。',
    code:`import numpy as np
# expected 模拟独立发送清单，单位 μs。换自己的文件时应独立获取两列。
expected = np.arange(0, 2001, 250, dtype=np.int64)
t = expected[expected != 500]  # 改成 2000 再看
dt = np.diff(t)
for i in np.flatnonzero(dt != 250):
    print(t[i], t[i+1], dt[i])
if expected is not None:
    print(np.setdiff1d(expected, t))  # 另查首尾，重复行仍要检查 dt`,
    trap:'两行位置都为 8190 可能是轴还没有转过一个计数。直接按相同数值去重会把正常采样删掉。',
    next:'第 3 周做频谱前复用这次间隔检查。只在连续、等间隔且采样率已知的区段上使用原频率轴。',
    practice:'先删 500 μs 看异常标在哪一行，再只删末行。保持文件不动，打开独立发送清单，解释两次能举出的证据有何不同。',
    variant(track,n,scope='day'){
      if(scope==='quiz'&&n>=quizStart)return intervalQuiz(track,n-quizStart);
      const period=80+(n*31)%270,start=1000+n*17;
      if(track==='theory'){
        const miss=[2,0,1,3][n%4],a=start+period,b=a+(miss+1)*period;
        const evidence=miss?'中间有空时隙，环节未知':'所见相邻间隔正常，首尾未知';
        return {
          prompt:'固定周期 '+period+' μs，无抖动和回绕。文件只有三个采样时间 '+start+'、'+a+'、'+b+' μs，批次起止未知。只检查两个可见区间。',
          fields:[
            numeric('最后一个间隔',b-a,'μs','用最后一个时刻减去它紧前的时刻，不能跨过第二行。'),
            numeric('两端之间缺少的时隙',miss,'个','先数经过的周期，再扣除已经到达的末点。'),
            choice('证据范围',evidence,['中间有空时隙，环节未知','所见相邻间隔正常，首尾未知','采样硬件一定丢触发','可以证明整批完整'],'没有独立触发记录和批次边界，无法从文件查到每个环节。')
          ],
          hint:'先在前两个时刻之间画一格，沿相同间距延长。',
          steps:[a+' − '+start+' = '+period+' μs。',b+' − '+a+' = '+(b-a)+' μs，等于 '+(miss+1)+' 个周期。','中间应有 '+miss+' 个未记录的时隙。'+evidence+'。'],
          remedial:'画三个等间隔点，划掉中间的一个。数清可见区间里跨过的周期数和删去的点数差几。'
        };
      }
      const count=4+n%6,end=start+(count-1)*period,extra=[0,1,0,2][n%4],known=n%4!==0;
      const decision=known?(extra?'能确认尾部缺行':'该批次完整'):'尾部证据不足';
      const basis=known?(extra?'有发送记录晚于文件末行':'两份时刻表逐项一致'):'缺少独立终点';
      return {
        prompt:'归档从 '+start+' μs 到 '+end+' μs，含两端，共 '+count+' 行。间隔均为 '+period+' μs，没有抖动。'+(known?'完整发送清单从相同起点按相同周期连续至 '+(end+extra*period)+' μs（含）。':'没有发送清单或结束标记。')+'判断归档相对已发送数据的完整性。',
        fields:[
          choice('结论',decision,['能确认尾部缺行','该批次完整','尾部证据不足'],'只用已知的末行与独立终点比较，不能把文件末行直接当成发送终点。'),
          choice('决定性依据',basis,['缺少独立终点','有发送记录晚于文件末行','两份时刻表逐项一致','曲线没有突跳'],'观察到相邻间隔都相同，仍然需要核对发送侧信息。')
        ],
        hint:'设想文件之外还发过一行，哪一份证据能验证这种可能？',
        steps:['文件内有 '+(count-1)+' 个等间隔。',known?'发送终点比文件终点晚 '+extra*period+' μs，对应 '+extra+' 条。':'删去最后一条并不会在文件中新增一个间隔。',basis+'，所以'+decision+'。'],
        remedial:'只画末尾的两行，旁边再画一张包含结束标记的独立清单。去掉结束标记，判断能否证明没有后续行。'
      };
    }
  };

  // 课件可直接复用 BiSS-C 模型。独立离线核验时使用同一教学向量，便于在没有 DOM 的环境中复算。
  const bitString=(x,width)=>x.toString(2).padStart(width,'0');
  function checksumBits(data,width){
    if(window.RiverBiss)return bitString(window.RiverBiss.crc(data,width),width);
    const mask=(1<<width)-1;
    let r=0;
    for(const c of data){
      const out=(r>>(width-1))^Number(c);
      r=((r<<1)&mask)^(out?3:0);
    }
    return bitString(r^mask,width);
  }
  const posChecks=['允许提交','内容校验失败','设备报错'];
  const readChecks=['事务未完成','应答校验失败','可交付寄存器值'];
  function position(value,flip,error){
    const raw=bitString(value,12)+(error?'01':'11');
    const wire=bitString(value^(flip?4:0),12)+raw.slice(-2);
    const sent=checksumBits(raw,6),computed=checksumBits(wire,6);
    return {sent,computed,wire,status:sent!==computed?1:error?2:0};
  }
  lessons['1-3']={
    dayBrief: {
      scene: "控制器通过 BiSS-C 接口读取编码器。旧位置为 1236 个计数，新帧报告 1237 个计数。另一次寄存器读取需跨帧收齐 16 位应答，目前收到 3 位头和 8 位数据。",
      answer: "帧长正确也要复算循环冗余校验（CRC），再检查设备是否报错。任一检查未通过，就保留原位置。寄存器读取还要独立核对应答是否完整。",
      expected: "位置帧通过校验且设备状态正常才能更新位置。寄存器应答必须收齐 16 位，并通过自身校验和结束标志检查，才可提交读值。",
      reason: "位置校验复算值与帧尾同为二进制 110000，设备正常，位置更新为 1237 个计数。寄存器应答只到第 11 位，仍缺 4 位校验和 1 位停止标志。",
      verify: "只把位置第 10 位设为传输翻位。复算值变为二进制 000000，与帧尾不符，位置保留 1236 个计数。独立的寄存器应答仍只收到 11 位。"
    },
    skill:'position-vs-transaction',name:'分开判定位置与读事务',
    question:'位置有效就代表完整读操作完成了吗？',
    scene:'一次单从站 BiSS-C 教学回放包含位置通道和跨帧读寄存器两条独立记录。位置从 1236 更新到候选 1237。另一笔读请求的应答尾段约定为头 3 位、数据 8 位、校验 4 位、停止 1 位。先单独追踪两份记录，不模拟从站复位等联动。',
    goal:'区分位翻转、设备报错和应答未收齐，指出哪个值可以提交、哪个必须保留旧值。',
    recall:'昨天看到文件里少了记录。如果线路确实传来了完整帧，还有哪些检查会阻止这条记录被发布？',
    prediction:'位置校验通过且设备正常，读应答只收到头和数据共 11 位。此刻能提交什么？',
    options:['位置和寄存器都可提交','只提交位置','只提交寄存器','两者都不能'],
    controls:[
      pick('flip','位置第 10 位',['保持原位','传输翻位']),
      pick('error','设备状态',['正常','设备报错']),
      slide('bits','读回应答的数据位数','位',0,8,1,8),
      pick('badRead','应答尾部',['校验正确且结束','校验错误且结束','尚未到达'],2)
    ],
    fault:{flip:1},
    run({flip,error,bits,badRead}){
      const pos=position(1237,flip,error),value=bitString(2,8);
      const check=checksumBits(value,4);
      const received=bits===8&&badRead!==2;
      const sent=badRead===1?bitString(parseInt(check,2)^1,4):check;
      const read=received?(sent===check?2:1):0;
      // 从对齐好的应答段起算。每个周期只追加一个控制位，不能将已解出的字节提前交付。
      const reply='101'+value.slice(0,bits)+(received?sent+'0':'');
      const rows=Array.from(reply,(_,i)=>{
        const k=i+1,stage=k<=3?'回显与起始':k<=11?'读数据':k<=15?'读校验':'停止';
        return [k,stage,reply.slice(0,k),k===16?readChecks[read]:'等待后续位',k===1?posChecks[pos.status]:'—'];
      });
      return {
        columns:['周期','应答字段','累计控制位','读事务','位置单帧'],rows,
        lines:[line('已收到的应答位',rows.map(row=>row[0])),line('可提交位置的位数',rows.map(()=>pos.status?0:12))],
        unit:'位',threshold:16,mark:pos.status?0:rows.length-1,
        verdict:'位置'+posChecks[pos.status]+'，保留值为 '+(pos.status?1236:1237)+'。控制应答收到 '+reply.length+' / 16 位，'+readChecks[read]+'。',
        explain:'高位先行，位置 '+pos.wire.slice(0,12)+' 解出 '+parseInt(pos.wire.slice(0,12),2)+'。连同状态位 '+pos.wire.slice(12)+' 复算得到 '+pos.computed+'，帧尾为 '+pos.sent+'。'+
          ['两者相符，错误位 nE 为 1。','校验不符，不能采信设备状态位。','校验相符，但 nE 为 0，设备声明测量有错。'][pos.status]+
          (received?'读应答数据 '+value+' 的四位校验应为 '+check+'，收到 '+sent+'，停止位为 0。':'寄存器应答还差 '+(16-reply.length)+' 位，没有独立校验完成的读值。')
      };
    },
    terms:[
      ['循环冗余校验（CRC）','按双方约定的位序对一段数据计算短校验值，接收端重复计算后比对。','本例 12 位位置加 2 位状态共同生成 6 位校验。','校验一致也可能携带一个如实传来的设备错误标志。'],
      ['读事务','从一笔请求发出到对应应答齐全且有效的整个过程。','按每帧一位传送，16 位尾段需要 16 个传送周期。','先拿到 8 位数据，不能代替其后的校验与停止位。']
    ],
    principle:'本例位置 P 为 0～4095 的 12 位计数，nE 是低有效错误位，nW 是低有效警告位。高位在先时第 10 位权重为 2²，翻转前后仍可能落在量程内。位置和两状态位做 6 位校验，先比校验，再查 nE。寄存器应答头 101 已对齐，独立对 8 位数据做 4 位校验。两种教学计算均初值为零，反馈抽头为 0x03，发送前按位取反。选择位数与边界必须按具体通道配置。',
    code:`# 输入已由解析器拆出。回复尾段固定 16 位，两个通道分别提交。
def commit(last, frame, reply):
    position, register = last
    value, crc6_ok, nE = frame
    count, header_ok, crc4_ok, stop_ok, data = reply
    if crc6_ok and nE == 1:
        position = value
    if count == 16 and header_ok and crc4_ok and stop_ok:
        register = data
    return position, register

print(commit((1236, 1), (1237, True, 1), (11, True, False, False, 2)))`,
    trap:'翻位时保留原校验值，设备报错时发送端会重算校验。两者同时发生时，先报告内容损坏，不能从损坏字段推断设备故障。',
    next:'第 4 课把通过内容检查的位置、序号与采样时刻作为整体提交。拒绝的帧不刷新缓存。',
    practice:'分别只改“传输翻位”和“设备报错”，记录发送与复算值。再恢复正常，给应答补上末尾 5 位，找到第一次能交付两份结果的周期。',
    variant(track,n){
      if(track==='theory'){
        const sample=1301+(n*37)%2000,pos=position(sample,n%3===0,n%3===1);
        const candidate=parseInt(pos.wire.slice(0,12),2);
        return {
          prompt:'收到 12 位位置 '+pos.wire.slice(0,12)+'，状态 nE、nW 依次为 '+pos.wire.slice(12)+'。nE 为 0 表示错误。帧尾校验 '+pos.sent+'，独立复算 '+pos.computed+'。上次位置 '+(sample-1)+' 个计数。',
          fields:[
            choice('本次处理',posChecks[pos.status],posChecks,'先比较收到与复算的 6 位校验，再决定能否解释状态。'),
            numeric('处理后缓存位置',pos.status?sample-1:candidate,'计数','解出的候选值和已经提交的值可能不同，拒收不能刷新旧位置。')
          ],
          hint:'先遮住位置值，判断这一行数据能否用于更新。',
          steps:['收到 '+pos.sent+'，复算 '+pos.computed+'。',pos.status===1?'校验不一致，本帧字段均不可信。':'校验相符，nE 为 '+pos.wire[12]+'。','候选 '+candidate+'，'+posChecks[pos.status]+'，缓存为 '+(pos.status?sample-1:candidate)+' 个计数。'],
          remedial:'取一条校验完全相同但 nE 为 0 的记录，分别问“传得对吗”和“设备说位置能用吗”。'
        };
      }
      const len=[11,16,16,14,8][n%5],val=bitString(3+(n*41)%250,8);
      const crc=checksumBits(val,4),sent=n%5===1?bitString(parseInt(crc,2)^1,4):crc;
      const stream=('101'+val+sent+'0').slice(0,len);
      const r=len<16?0:sent===crc?2:1;
      const reasons=['缺少完整尾段','应答校验与复算不符','头尾完整且应答校验一致','位置通道正常即可'];
      return {
        prompt:'位置通道正常。第 '+(n+2)+' 笔读应答已收到 '+stream+'（'+len+' 位）。布局为 3 位头 101、8 位数据、4 位校验、1 位停止 0。'+(len===16?'对 8 位数据独立复算得到 '+crc+'。':'后续位尚未到达。'),
        fields:[
          choice('读事务',readChecks[r],readChecks,'先数应答尾段的总位数。能拼出数据字节仍可能缺少尾部。'),
          choice('直接证据',reasons[r],reasons,'位置的校验范围没有覆盖这笔控制应答。')
        ],
        hint:'给 3、11、15、16 位画边界，核对每段是否齐全。',
        steps:['当前 '+len+' 位，所需总长 3 + 8 + 4 + 1 = 16 位。',len===16?'应答校验 '+sent+'，复算 '+crc+'。':'还缺 '+(16-len)+' 位。',reasons[r]+'，'+readChecks[r]+'。'],
        remedial:'先把应答写成四格，删除最后一格，只根据已有的三格判断能否检查停止位。'
      };
    }
  };
  // 与 feedback_lab.py 的 EVENTS 对齐。发送端对照表可以给坏帧标注编号，
  // 接收端必须先验证完整性，再看序号与时间。到达同刻的先后在本组数据里已固定。
  function events(delay){
    return [[100,10000,200,true],[99,9000,2000,true],[101,11000,200,false],
      [102,12000,delay,true],[103,14000,200,true]];
  }
  const decisions=['接收','拒绝 · 校验失败','拒绝 · 乱序','拒绝 · 超时'];
  function decision(seq,valid,last,age,limit){
    if(!valid)return decisions[1];
    if(last!==null&&seq<=last)return decisions[2];
    if(age<0||age>limit)return decisions[3];
    return decisions[0];
  }
  /** 浏览器复用原时效实验。独立核算时从同一组已知故障输入构造等价的对照表。
   * 拒收只产生诊断，不能刷新最近成功接收的编号、采样时刻或位置。 */
  function replay(rpm,limit,delay){
    if(window.RiverFreshness?.replay){
      return window.RiverFreshness.replay(rpm,limit,delay).map(({fields:f})=>
        [f[5],f[3],f[6],f[7],f[9],f[10],f[11],f[12],f[13]]);
    }
    let last=null,stamp=0;
    return events(delay).map(([seq,sampled,age,ok])=>{
      const now=sampled+age,why=decision(seq,ok,last,age,limit);
      if(why===decisions[0]){last=seq;stamp=sampled}
      const elapsed=last===null?'':now-stamp;
      return [now,seq,age,ok?'通过':'失败',why,last??'',elapsed,
        last===null?'无记录':elapsed>limit?'已过期':'未超龄',
        last===null?'':((Math.floor(rpm*6*stamp/1000)%360000)/1000).toFixed(3)];
    });
  }
  lessons['1-4']={
    dayBrief: {
      scene: "编码器在 12000 μs 采下第 102 帧位置，控制器用 499 μs 收齐，再等 2 μs 才读取缓存。两端共用时钟，转轴以 1200 转/分匀速旋转。",
      answer: "损坏的第 101 帧不能刷新缓存。位置和时间戳都应沿用上次成功接收的第 100 帧，采样时刻仍是 10000 μs。",
      expected: "控制器在收齐和使用时都要检查数据年龄，允许等于 500 μs。控制环使用位置时还要确认角度滞后不超过 5°。",
      reason: "第 102 帧到达时年龄为 499 μs，可以接收。使用时年龄为 499 + 2 = 501 μs，超过时限 1 μs，即使滞后只有 3.6072° 也要标为无效。",
      verify: "只把使用前等待从 2 μs 改为 1 μs。收帧时仍为 499 μs，使用时恰好 500 μs，角度滞后为 3.6°，两项均满足要求。"
    },
    skill:'cached-sample-age',name:'缓存使用资格',
    question:'拒绝坏帧以后还能用缓存吗？',
    scene:'第 100 帧已接收，随后可能来一条迟到的 99 和一条损坏的 101。第 102 帧在 12000 μs 锁存，499 μs 后到达，再等 2 μs 才读取。收帧与使用都受 500 μs 上限约束。另要求 1200 转/分匀速下位置滞后 ≤ 5°，等号有效。',
    goal:'只在接收成功时替换缓存，到控制环取用时再按采样时刻复核年龄和角度。',
    recall:'第 3 课拒收一条内容损坏的位置后，缓存中应留下哪一份时间戳？',
    prediction:'默认条件下，第 102 帧收到时和控制环使用时分别该怎么判？',
    options:['接收且可用','接收但使用时不合格','不接收，旧值可用','不接收，旧值也不可用'],
    controls:[
      slide('delay','第 102 帧通信','μs',0,2000,1,499),
      slide('wait','使用前等待','μs',0,1500,1,2),
      slide('limit','收帧与使用时限','μs',200,3000,1,500),
      slide('budget','允许滞后','°',0.1,10,0.1,5),
      pick('late','第 99 帧',['不插入','插入迟到帧'],1)
    ],
    fault:{delay:501},
    run({delay,wait,limit,budget,late}){
      const angular=ageLimit(1200,budget),usableLimit=Math.min(angular,limit);
      // 99 在 100 之后到达且必被拒收，去掉它不改变其后快照。演示截在 102 的使用时刻，不引入 103。
      const frames=replay(1200,limit,delay).slice(0,4).filter(r=>late||r[1]!==99);
      const tail=frames.at(-1),now=tail[0]+wait,age=tail[6]+wait;
      const rows=frames.map(r=>[r[0],'收到 '+r[1],r[4],r[5],r[6],lag(1200,r[6])]);
      const status=age>limit?'年龄超时':age>angular?'精度超限':'可用';
      rows.push([now,'控制环读取',status,tail[5],age,lag(1200,age)]);
      return {
        columns:['时刻 / μs','事件','判定','缓存帧','缓存年龄 / μs','滞后 / °'],rows,
        lines:[line('缓存年龄',rows.map(r=>r[4])),line('年龄硬上限',rows.map(()=>limit))],
        unit:'μs',threshold:usableLimit,mark:tail[4]===decisions[0]?rows.length-1:rows.length-2,
        verdict:'第 102 帧'+tail[4]+'。控制环读到第 '+tail[5]+' 帧，年龄 '+age+' μs，滞后 '+lag(1200,age)+'°，'+status+'。',
        explain:(late?'第 99 帧比已提交的 100 早，不能覆盖缓存。':'没有插入迟到帧。')+
          '第 101 帧校验失败，继续保留第 100 帧。第 102 帧在 '+tail[0]+' μs 到达，通信耗时 '+delay+' μs，按上限 '+limit+' μs 判定。'+
          '真正取用时按缓存原始采样时间计算，'+now+' − '+(now-age)+' = '+age+' μs。'+budget+'° 只允许 '+angular+' μs，和年龄硬上限取小，最终上限 '+usableLimit+' μs。'
      };
    },
    terms:[['缓存快照','把一次有效测量的值、序号、采样时刻作为整体保存。','在 10000 μs 采下的位置，到 11200 μs 读取时已有 1200 μs。','把采样时刻写成最近一次读取时刻，会把旧位置伪装成新数据。']],
    principle:'设 s 为采样时刻，r 为到达时刻，u 为使用时刻，三者用同一只钟的整数微秒。接收要求内容正确、序号严格递增且 0 ≤ r − s ≤ L。L 是共同年龄上限（μs）。控制环使用的是缓存中最后一次成功提交的 s，要求 0 ≤ u − s ≤ min(L, B × 10⁶ ÷ 7200)，B 为允许角度（°）。序号回绕、复位、并发写入时，还需要独立处理版本和所有权。',
    code:`# 一个快照简写为 (序号, 采样时刻)。拒收后 last 仍可能为空。
def check(last, frame, crc_ok, arrive, now, limit, angle_limit):
    seq, sample = frame
    if crc_ok and (last is None or seq > last[0]) and 0 <= arrive - sample <= limit:
        last = frame
    usable = last is not None and 0 <= now - last[1] <= min(limit, angle_limit)
    return last, usable

print(check((100, 10000), (102, 12000), True, 12499, 12501, 500, 5_000_000 // 7200))`,
    trap:'一条超时帧和一条序号更小的旧帧可能同时违反年龄限制。先查序号可以保留更准确的拒绝原因。即使缓存里有数值，也要向调用者单独返回有效标记。',
    next:'第 5 课把采样和到达分到两颗芯片。只有映射到共同时间轴，才能沿用这里的差值。',
    practice:'在 500 μs 上限下让等待为 0，依次试 499、500、501 μs。再将允许滞后从 5° 改成 1°，只改精度，观察收帧判决是否变化。',
    variant(track,n){
      if(track==='theory'){
        const stamp=11000+37*n,delay=100+(17*n)%220,wait=[2,0,5,20][n%4],limit=delay+[1,0,7,10][n%4];
        const age=delay+wait;
        return {
          prompt:'同一时基，合法新帧在 '+stamp+' μs 采样、'+(stamp+delay)+' μs 到达，随后等 '+wait+' μs 才用。收帧和使用年龄上限同为 '+limit+' μs，等号有效，本题只判年龄。',
          fields:[
            numeric('使用时的缓存年龄',age,'μs','先算到达减采样，再加收帧后等待。'),
            choice('控制环按年龄取用',age<=limit?'允许':'拒绝',['允许','拒绝'],'检查是否把等于截止线也当成超时。'),
            choice('使用时的计龄起点','原始采样时刻',['原始采样时刻','最后复制时刻','收到时刻'],'缓存中的时间必须能追溯到那一次锁存。')
          ],
          hint:'把采样标在 0，再把到达和使用分别放在右侧。',
          steps:['到达年龄 '+(stamp+delay)+' − '+stamp+' = '+delay+' μs。','使用年龄 '+delay+' + '+wait+' = '+age+' μs。','与 '+limit+' μs 比较，'+(age<=limit?'仍可用。':'已经超时。')],
          remedial:'把等待改成零，在纸上让到达时刻刚好踩住上限，再晚一微秒试试。'
        };
      }
      const seq=120+4*n,old=9000+13*n,delta=200+(13*n)%90,age=delta+[0,5,1,30][n%4];
      const budget=[1,3,5,1][n%4],limit=500,angle=ageLimit(1200,budget),ok=age<=angle;
      const earlier=n%2===0;
      return {
        prompt:'缓存帧 '+seq+' 采样于 '+old+' μs。到 '+(old+delta)+' μs 收到'+(earlier?'校验通过的旧帧 '+(seq-1):'校验失败的候选新帧')+'，在 '+(old+age)+' μs 使用。禁止倒序覆盖，年龄上限 500 μs，匀速 1200 转/分只允许滞后 '+budget+'°。',
        fields:[
          numeric('实际使用的候选缓存年龄',age,'μs','从仍在缓存的成功帧算起，不能用被拒帧的到达时刻。'),
          choice('阻止提交的首要原因',earlier?'序号回退':'校验失败',['序号回退','校验失败','年龄超时'],'先验内容，再比序号。旧帧无需靠超时才拒收。'),
          choice('缓存位置控制资格',ok?'可以用':'精度不够',['可以用','精度不够','年龄超过 500 μs'],'先用允许角度算精度时限，再与 500 μs 取小。')
        ],
        hint:'先确定哪一份快照留在内存，再判断快照到使用时是否合格。',
        steps:['拒收后保留第 '+seq+' 帧。','年龄 '+(old+age)+' − '+old+' = '+age+' μs。','精度上限 '+angle+' μs，实际采用 '+Math.min(limit,angle)+' μs，'+(ok?'可用。':'精度不够。')],
        remedial:'把被拒帧从时间线上擦掉。重新圈出缓存记录与使用时刻，试算一次两者之差。'
      };
    }
  };

  function interval(center,error,limit){
    if(center===null)return '偏移未知';
    if(center-error>limit)return '确定超时';
    return center+error<=limit?'确定及时':'证据不足';
  }
  lessons['1-5']={
    dayBrief: {
      scene: "机器人关节板在本地时钟读数 10800 μs 时采样，控制器收帧时读数为 10200 μs。两只钟走速相同，关节板的读数始终比控制器大 800 μs。",
      answer: "直接用到达时间减采样时间，要求两次读数采用同一时间基准和单位。两只钟即使走速相同，只要起点不同，也要先校正偏移。",
      expected: "控制器要确认收到的位置从采样起是否已超过 220 μs。偏移有误差时，只有年龄范围的上界也不超过时限，才能保证及时。",
      reason: "直接相减得到 −600 μs。换到控制器时钟，采样时刻为 10800 − 800 = 10000 μs，年龄为 10200 − 10000 = 200 μs，余量 20 μs。",
      verify: "只把偏移误差上界从 0 改成 50 μs。年龄范围扩至 150～250 μs，跨过 220 μs 时限，无法确定这帧是否及时。"
    },
    skill:'clock-offset',name:'跨芯片的时钟对齐',
    question:'两颗芯片的时间戳能直接相减吗？',
    scene:'关节板锁存的位置带着本地时间 10800 μs，控制器到达时间是 10200 μs。两只钟走速相同，同时读表时关节板比控制器快 800 μs。要求年龄不超过 220 μs。随后可以把已知偏移改成仅有范围或完全未知。',
    goal:'把时间戳换到同一时基，再用误差范围判定及时、超时或证据不足。',
    recall:'上次直接用到达时刻减采样时刻，隐含了哪一个关于时钟的假设？',
    prediction:'给定的两个读数说明了什么？',
    options:['传输耗时为负','校准后能证明及时','即使校准也无法判断','校准后超时'],
    controls:[
      slide('offset','发送钟减接收钟','μs',-1000,1000,10,800),
      slide('delay','合成传输用时','μs',50,800,1,200),
      slide('error','偏移误差上界','μs',0,200,1,0),
      slide('limit','允许年龄','μs',50,800,1,220),
      pick('known','接收方掌握的信息',['偏移未知','偏移已标定'],1)
    ],
    fault:{error:50},
    run({offset,delay,error,limit,known}){
      const sent=10000+offset,arrival=10000+delay,raw=arrival-sent;
      const estimate=known?raw+offset:null;
      // 假设物理上先采样再到达，对误差区间与非负时间取交集。
      const low=known?Math.max(0,estimate-error):null,high=known?estimate+error:null;
      const result=interval(estimate,error,limit);
      const rows=[
        ['直接差',sent,arrival,raw,'时基未对齐'],
        ['最短',known?sent-(offset-error):'未知',arrival,low??'未知',known?'取非负交集':'缺标定'],
        ['标称',known?sent-offset:'未知',arrival,estimate??'未知','按标称偏移'],
        ['最长',known?sent-(offset+error):'未知',arrival,high??'未知',result]
      ];
      if(known&&estimate<error)rows[1][1]=arrival;
      return {
        columns:['假设','采样读数 / μs','到达 / μs','相减 / μs','说明'],rows,
        lines:[line('未校正差值',[raw,raw,raw,raw]),line('校正后年龄',[null,low,estimate,high])],
        unit:'μs',threshold:limit,mark:!known?1:high>limit?3:0,
        verdict:'直接相减 '+raw+' μs。'+(known?'年龄范围 '+low+'～'+high+' μs，'+limit+' μs 时限下'+result+'。':'偏移未知，证据不足，不能给出单程年龄。'),
        explain:'发送端锁存 '+sent+' μs，接收端到达 '+arrival+' μs。'+(known?
          '把锁存换到接收钟，'+sent+' − ('+offset+') = '+(sent-offset)+' μs。标称年龄为 '+estimate+' μs，再计入 ±'+error+' μs，取非负区间。只有上界也符合时限，才能承诺一定及时。':
          '合成传输用时只供造数据，接收方只有两只钟各自的读数。需独立记录同一物理事件在两端的时刻，估计偏移和误差。未同步时即使直接差为正，也不能直接当成单程年龄。')
      };
    },
    terms:[['时钟偏移','同一瞬间两个计时器读数之差，先声明谁减谁。','发送钟 10800 μs，接收钟 10000 μs，按发送减接收定义为 +800 μs。','用报文发送和到达这两个不同瞬间估偏移，会把传输时间一起算进去。']],
    principle:'设 S 是发送钟记录的采样时刻，R 是接收钟记录的到达时刻，δ 是同时读表的发送钟减接收钟，单位均为 μs。发送钟快时 δ 为正。先将 S 平移到接收钟得到 S − δ，年龄 A = R − S + δ。若 δ 的标定误差不超过 E（E ≥ 0），可能年龄为 [A − E, A + E] 与非负时间的交集。上界不超过时限才确定及时，下界严格超过时限才确定超时。若上界也为负，数据与时基假设冲突。两只钟走速不同时还需校正漂移。',
    code:`# 单位均为微秒。offset=None 表示没有独立同步证据
def classify(sent, arrived, offset, err, limit):
    if offset is None:
        return "偏移未知"
    age = arrived - sent + offset
    if age + err < 0:
        return "时基冲突"
    if age - err > limit:
        return "确定超时"
    return "确定及时" if age + err <= limit else "证据不足"

for err in (20, 21, 50):
    print(err, classify(10800, 10200, 800, err, 220))`,
    trap:'不能把负的直接差改成绝对值或钳到零。往返时间可以由同一钟测得，但只有在已知处理开销、上下行近似对称等条件下才能估计单程。',
    next:'周末统一使用同一时钟以隔离接收规则。第 12 周对照回包时，重新检查单程与往返的测量条件。',
    practice:'固定 220 μs 上限和 200 μs 传输，将标定误差从 ±20 改成 ±21 μs，再隐藏偏移。说明每次能向使用方承诺什么。',
    variant(track,n){
      const offset=(n%2?-1:1)*(130+n*23),t=8000+47*n;
      const age=85+(n*29)%160,sent=t+offset,recv=t+age;
      if(track==='theory'){
        return {
          prompt:'同时读表时发送钟比接收钟'+(offset>0?'快':'慢')+Math.abs(offset)+' μs。走速相同，无回绕。发送钟锁存记录 '+sent+' μs，接收钟记录到达 '+recv+' μs。',
          fields:[
            numeric('用接收钟表示的锁存时刻',t,'μs','快钟的读数偏大，换到慢钟应减去偏移。慢钟反过来。'),
            numeric('校正后单程耗时',age,'μs','从接收钟的到达时间里减去已校正的锁存时间。')
          ],
          hint:'先把两只钟的零点对齐。把发送减接收写成带符号的差。',
          steps:['偏移 δ = '+offset+' μs。',sent+' − ('+offset+') = '+t+' μs。',recv+' − '+t+' = '+age+' μs。'],
          remedial:'设某一瞬间接收钟恰好是 0，发送钟读数应是多少？用这个差平移锁存时间。'
        };
      }
      const error=6+n%20,limit=age+[error,error-1,-error-1,0][n%4],known=n%4!==3;
      const status=interval(known?age:null,error,limit);
      const reasons={'偏移未知':'需要同一事件在两端的读数','确定及时':'上界不超过时限','确定超时':'下界严格超过时限','证据不足':'区间跨过时限'};
      return {
        prompt:'发送侧锁存 '+sent+' μs，接收侧到达 '+recv+' μs。时钟走速相同，'+(known?'同时刻发送减接收为 '+offset+' μs，误差不超过 '+error+' μs。':'从未测过时钟偏移。')+'要求年龄 ≤ '+limit+' μs。请将未标定和已标定但区间跨线分开报告。',
        fields:[
          choice('可下的结论',status,Object.keys(reasons),'先检查偏移是否测过，再对比可能年龄的整个范围。若缺少偏移，请选“偏移未知”。'),
          choice('关键依据',reasons[status],Object.values(reasons),'要保证所有可能值都及时，应看最晚的一端。确定超时则相反。')
        ],
        hint:'偏移未知单列。若已经标定，分别将标称偏移加、减它的误差上界。',
        steps:known?['标称值 '+recv+' − '+sent+' + ('+offset+') = '+age+' μs。','年龄落在 '+(age-error)+'～'+(age+error)+' μs。',reasons[status]+'，'+status+'。']:
          ['直接差为 '+(recv-sent)+' μs。','年龄还需加上未知偏移。','先记录同一事件的双端读数与测量误差，才能评估 '+limit+' μs 的约束。'],
        remedial:'把同一条测量记录的偏移分别设为 0 和 +100 μs，算出两个可能的耗时。若其中一个为负，检查该假设是否合理。'
      };
    }
  };
  lessons['1-6']={
    dayBrief: {
      scene: "控制器按到达顺序回放五条合成位置帧，序号依次为 100、99、101、102、103。收发共用时钟，序号不回绕，收到即用。转轴以 600 转/分匀速旋转。",
      answer: "两次结果相同只说明能复现。可先手算第 100 帧，通信耗时 200 μs，转轴转过 0.72°，低于 1° 上限，内容校验通过时应能接收并使用。",
      expected: "先验内容，再要求序号比上次接收的大，最后检查年龄不超过 1000 μs。控制环取用缓存还要满足 1° 精度，逐帧记录判定和保留的帧号。",
      reason: "第 99 帧比已接收的第 100 帧旧，第 101 帧校验失败，第 102 帧耗时 2000 μs，超时 1000 μs。只验内容会多收第 99、102 帧。",
      verify: "只把第 102 帧耗时改为 1000 μs。该帧恰好满足接收时限，但转轴已转过 3.6°，超过 1° 控制限值。对照逐帧接收判定与控制环可用时刻。"
    },
    skill:'frame-replay',name:'位置回放与独立验收',
    question:'五帧里哪些该用，哪些该丢？',
    scene:'这次使用同一只钟、收到即用、序号不回绕。匀速 600 转/分，接收上限改为 1 ms（1000 μs），控制仍限 1°。按到达顺序处理，先查内容，再拒绝不比最近接收序号新的帧，最后检查年龄。等于上限允许接收。以下是五条合成记录，可直接开始。',
    goal:'按原到达顺序提交一份可复跑的 Python 报告，分别识别内容损坏、乱序、超时，并核对接收与使用资格。',
    recall:'若第一份回放与第二份逐行相同，是否能证明两次都判对了？设计一条不依赖待测程序的预期。',
    prediction:'按顺序判断接收结果。第 100 帧耗时 200 μs，99 耗时 2000 μs，101 耗时 200 μs，102 耗时 2000 μs，103 耗时 200 μs。仅 101 的内容校验失败。若只查内容，哪两帧会多收？',
    options:['第 99 与 101 帧','第 99 与 102 帧','第 101 与 102 帧','只会多收第 102 帧'],
    controls:[
      slide('rpm','轴转速','转/分',0,3000,100,600),
      slide('limit','接收年龄上限','μs',0,3000,1,1000),
      slide('delay','第 102 帧耗时','μs',0,2000,1,2000)
    ],
    fault:{delay:1000},
    run({rpm,limit,delay}){
      const rows=replay(rpm,limit,delay);
      const permitted=rows.filter(r=>r[7]==='未超龄'&&lag(rpm,r[6])<=1).map(r=>r[1]);
      const first=rows.findIndex(r=>r[3]==='通过'&&r[4]!==decisions[0]);
      const command='python feedback_lab.py --rpm '+rpm+' --max-age-us '+limit+' --delay-us '+delay+' --csv replay.csv';
      const current=rows[3];
      return {
        columns:['到达 / μs','发送号','耗时 / μs','校验','判定','缓存号','缓存年龄 / μs','缓存状态','位置 / °'],rows,
        lines:[line('候选帧耗时',rows.map(r=>r[2])),line('最近接收帧年龄',rows.map(r=>r[6]===''?null:r[6]))],
        unit:'μs',threshold:limit,mark:first,command,
        verdict:'只查内容与完整规则首次分歧在第 '+rows[first][1]+' 帧。第 102 帧耗时 '+delay+' μs，'+current[4]+'。满足年龄与 1° 限制的取用时刻'+
          (permitted.length?'为收到第 '+permitted.join('、')+' 帧时。':'一个也没有。'),
        explain:'只查内容会多收第 '+rows.filter(r=>r[3]==='通过'&&r[4]!==decisions[0]).map(r=>r[1]).join('、')+' 帧。'+
          '第 102 帧的候选滞后为 '+lag(rpm,delay)+'°。'+(current[5]===''?'此时没有已接收数据。':'此时实际缓存第 '+current[5]+' 帧，年龄 '+current[6]+' μs，滞后 '+lag(rpm,current[6])+'°。')+
          (rpm?'1° 限制给出 '+ageLimit(rpm,1)+' μs 的整数上限。':'轴静止时仍执行接收年龄检查。')+
          '在脚本目录运行同条件回放，逐列核对序号、综合判定和最近接收帧年龄。\n'+command
      };
    },
    terms:[
      ['独立预期','运行待测程序之前，按规格和输入算出应该得到的结果。','上限 500 μs，设计 499、500、501 μs 三个干净有序的样本。','把程序今天的输出直接复制为测试答案，会保留原有缺陷。'],
      ['确定性回放','固定初始缓存、输入顺序、参数和判据，让同一事件序列能重走。','先到 100，后到 99，两帧的采样时刻相差 1000 μs。','按序号重排再跑会消除迟到故障。']
    ],
    principle:'先用纸笔把内容、顺序、年龄三个拒绝原因按优先级分开。第 i 个输入到达时刻 tᵢ = 采样时刻 sᵢ + 通信耗时 dᵢ，全部用 μs。接收才修改缓存。令 k 是最近一次接收下标，取用时的年龄为 tᵢ − sₖ，不能写成当前候选的 dᵢ。重新检查年龄上限与角度预算，过期就显式标无效。这里的校验采用教学字节串，坏帧的编号和耗时仅来自造帧端记录，不代表实测的 BiSS-C 帧。',
    code:`# 放在 feedback_lab.py 同目录。这里固定初始五帧和 1 ms 接收上限。
from feedback_lab import replay
base = replay(600, 1000, 2000)
assert base == replay(600, 1000, 2000)
expect = ["接收", "拒绝 · 乱序", "拒绝 · 校验失败", "拒绝 · 超时", "接收"]
assert [r["综合判定"] for r in base] == expect
assert [r["最近接收序号"] for r in base] == [100,100,100,100,103]
# 只改一处耗时，把 102 压到通信边界，另查 1° 限制
edge = replay(600, 1000, 1000)
assert edge[3]["综合判定"] == "接收"
assert edge[3]["最近接收帧年龄_us"] * 6 * 600 > 1_000_000
print("基线和复跑一致，接收边界与位置精度已分别核对。")`,
    trap:'脚本重跑一致只说明可重复。一定另查已知的三个失败原因。把第 102 帧耗时压到 1 ms 是“收到了就能用”的反例。缓存里 0° 是合法位置，不能拿它代表没有有效值。',
    next:'第 2 周沿用同一批帧，在到达和使用之间追加开始与结束时刻。第 12 周再把相同拒绝规则迁移到振动窗口，重新声明年龄起点。',
    practice:'先按默认值导出基线和相同条件的复跑表，逐行比对。把第 102 帧从 2000 改到 1000 μs，再单独保存第三份。标出第一处不同、接收结果与控制资格，保留复跑命令和时钟假设。',
    variant(track,n){
      const first=210+6*n,stamp=5000+37*n,limit=260+15*(n%12);
      if(track==='theory'){
        const now=stamp+limit+[-1,0,1,66][n%4],bad=!!(n%2);
        const age=now-stamp;
        return {
          prompt:'在 '+stamp+' μs 锁存、耗时 80 μs 的第 '+first+' 帧已接收。现在是 '+now+' μs，收到'+(bad?'校验失败的第 '+(first+1)+' 帧':'校验正确但较早的第 '+(first-1)+' 帧')+'。同一时钟、序号不回绕。年龄上限 '+limit+' μs，等于上限可用，只判年龄。',
          fields:[
            choice('新输入判决',bad?decisions[1]:decisions[2],decisions,'依次查内容、序号、年龄，报告最早不合格的条件。'),
            numeric('处理后缓存年龄',age,'μs','把保留帧的采样时刻从当前时刻中扣除，不能减去它的通信时间。'),
            choice('缓存输出',age<=limit?'可以使用':'保留但标无效',['可以使用','保留但标无效','用 0° 表示无效'],'不能用帧仍在内存中证明它足够新。')
          ],
          hint:'在每一行分出候选和已接收两个位置，先判断已接收位置是否被替换。',
          steps:[(bad?'内容校验失败':'序号回退')+'，仍保留第 '+first+' 帧。',now+' − '+stamp+' = '+age+' μs。','上限 '+limit+' μs，'+(age<=limit?'未过期。':'已经过期，只保留诊断。')],
          remedial:'附加一个不含新帧的读取事件，把读取时刻放到旧样本过期前后各一微秒，检查缓存号是否相同。'
        };
      }
      const order=[first,first-1,first+1,first+2,first+3];
      // 原输入顺序就是到达顺序。内容损坏与年龄边界分配到不同的记录，避免相互遮住。
      const corrupt=n%2?3:2,trial=5-corrupt;
      const ages=[100,800,75,90,80];
      ages[trial]=limit+[1,0,-1,60][n%4];
      const answers=order.map((seq,i)=>i===1?decisions[2]:i===corrupt?decisions[1]:
        ages[i]>limit?decisions[3]:decisions[0]);
      return {
        prompt:'按到达顺序逐帧判定。初始缓存为空，序号不回绕，先查校验，再查是否严格更新，最后查年龄 ≤ '+limit+' μs。五帧的“序号 / 耗时（μs）”依次是 '+order.map((seq,i)=>seq+' / '+ages[i]).join('、')+'，仅第 '+order[corrupt]+' 帧校验失败。',
        fields:answers.map((v,i)=>choice('第 '+order[i]+' 帧',v,decisions,[
          '首帧没有旧序号，但仍要检查校验和时限。','该序号比刚才接收的小。即使同时超时，也先按顺序判定。',
          i===corrupt?'校验失败优先，不能使用已损坏的时间戳。':'不漏掉恰好等于上限的情况。',
          i===corrupt?'校验失败优先，不能使用已损坏的时间戳。':'仅当耗时大于上限才超时。',
          '一次拒收不应阻止合法后续帧恢复。'
        ][i])),
        hint:'将最近接收序号写在纸边。只有接收成功才划掉旧号，写入新号。',
        steps:['首帧 '+first+' 通过，随后 '+(first-1)+' 的序号回退。',order[corrupt]+' 的校验失败。'+order[trial]+' 的耗时 '+ages[trial]+' μs 对照上限 '+limit+' μs，判为'+answers[trial]+'。','末帧 '+order[4]+' 可以恢复。顺序结果为 '+answers.join('、')+'。'],
        remedial:'先只保留前两帧，比较按到达顺序处理和按序号排序后处理的差异，再放回其余三帧。'
      };
    }
  };
})();
