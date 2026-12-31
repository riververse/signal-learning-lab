/* 第 12 周。显示数据只用本次构造的教学样本，实例序号不依赖访问时钟。
 * 两条验收路径共用同一组判定函数，能从错因回到出现分歧的第一行。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const select=(key,label,options,value=0)=>({key,label,options,value});
  const slider=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const choose=(label,options,answer,why)=>({label,options,answer,why});
  const number=(label,answer,unit,why,tol=0)=>({label,answer,unit,tol,why});
  const line=(label,values)=>({label,values});
  const item=(prompt,fields,hint,steps,remedial)=>({prompt,fields,hint,steps,remedial});
  const fix=x=>Number(x.toFixed(3));
  const span=(count,hz)=>1000*(count-1)/hz;
  const clockIssues=['同钟、单位已知','两钟偏移未知','使用列单位缺失'];
  const references=['窗末','窗首'];

  lessons['12-1']={
    dayBrief: {
      scene: "控制器在 10.2 ms 使用 10 ms 采到的位置。振动仪从 0 ms 起按 1024 Hz 连采 256 点，控制器在 253 ms 使用分类结果。采集和使用共用一只时钟。",
      answer: "第一个点给出起点，每增加一个点才多一个间隔。共采 N 个点，首末之间有 N−1 个间隔，256 点对应 255 个间隔。",
      expected: "控制器要求使用时最新样本的年龄不超过 4 ms。位置从采样时刻算起，振动须等整窗到齐，再从最后一个采样点算起。",
      reason: "位置年龄为 10.2−10＝0.2 ms。振动末点在 255×1000÷1024≈249.023 ms，使用时已过约 3.977 ms，距上限只剩约 0.023 ms。",
      verify: "只把分类结果使用时刻改为 254 ms。振动窗末年龄增加 1 ms，变成约 4.977 ms，超过上限约 0.977 ms，位置年龄仍为 0.2 ms。"
    },
    skill:'window-reference',name:'时间基准与窗口年龄',
    question:'一条位置和一窗振动的年龄从哪算？',
    scene:'取第 1 周的位置 #100，10 ms 采样、10.2 ms 使用。第 11 周的振动窗从 0 ms 起按 1024 Hz 取 256 点，程序在 253 ms 使用分类结果。两份输入共用时钟。使用方只关心最近一次采样有多旧，规定不超过 4 ms。',
    goal:'对齐单点、首末样本和使用时刻，按使用方约定验收。条件不全时指出缺的依据。',
    recall:'一窗有 N 个采样点，从第一点到最后一点经过几个完整的采样间隔？',
    prediction:'按最近采样算，253 ms 的振动结果能满足 4 ms 限制吗？',
    options:['能','不能','没有计算所需的时间信息'],
    controls:[select('anchor','振动年龄起点',references),slider('use','分类结果使用时刻','ms',245,270,1,253),
      slider('limit','允许的最大年龄','ms',1,10,1,4),select('clock','使用列元数据',clockIssues)],
    fault:{clock:1},
    run({anchor,use,limit,clock}){
      const end=span(256,1024);
      const cause=clock===1?'两只钟的偏移未知':clock===2?'使用列没有时间单位':use<end?'使用时末样本尚未到齐':'';
      const marks=[['位置 #100',10,10.2],['振动窗首',0,use],['振动窗末',end,use]];
      const ages=marks.map(([,start,finish],i)=>clock||(i>0&&cause)?null:fix(finish-start));
      const picked=anchor?1:2,age=ages[picked];
      const rows=marks.map(([name,start,finish],i)=>[i+1,name,fix(start),clock===2?'单位待补':clock===1?'异钟 '+finish:finish,ages[i]??'未知',i===picked?'本次口径':i?'另一口径':'单点']);
      return {columns:['序','参考','采样 / ms','使用 / ms','年龄 / ms','用途'],rows,
        lines:[line('起点',marks.map(([,start])=>fix(start))),line('同钟使用',marks.map(([, ,t])=>clock?null:t)),line('数据年龄',ages)],
        unit:'ms',mark:picked,
        verdict:cause?`不能判振动年龄，${cause}。`:`位置年龄 ${ages[0]} ms。振动按${references[anchor]}为 ${age} ms，${age<=limit?'满足':'超过'} ${limit} ms 限制。`,
        explain:`首点编号 0，末点 255。首末间隔 255 × 1000 ÷ 1024 ≈ ${fix(end)} ms。${clock?'采样侧仍能算出间隔。先补'+(clock===1?'时钟映射及其误差。':'时间单位与倍率。'):cause?'要等到末点才具备整窗输入，不能用负年龄冒充及时。':'同一使用时刻 '+use+' ms 减首点为 '+ages[1]+' ms，减末点约为 '+ages[2]+' ms。前者衡量最旧历史，后者衡量最新采样。'}`};
    },
    terms:[['时间基准','规定时钟、零点和时间单位，让两个时刻可以相减。','甲钟 10 ms 到乙钟 12 ms，若乙钟快 1 ms，经过时间为 1 ms。','两列都写 ms，仍可能计时零点不同。']],
    principle:'先画两条线，位置是一个点，振动是从首到末的一段。采样频率 f > 0，单位 Hz。N 为正整数点数。首点时刻 s、末点时刻 e、使用时刻 u 都以 ms 计。等间隔无缺口时，e = s + 1000 × (N−1)/f。最新年龄为 u−e，最旧年龄为 u−s。若使用方要看窗口中点，必须另立定义。首次判定时先检查 u ≥ e，比较时限时保留全精度。',
    code:`# 输入在适配层统一为同一时钟下的毫秒
last = first + (n - 1) * 1000 / hz
age = None
if aligned and units_ok and used >= last:
    age = used - (first if oldest else last)`,
    trap:'把 256 个采样周期当作首末跨度，会把最后一点向后挪一个采样间隔。遇到丢行还要核对实际时间戳。',
    next:'把样本编号、时钟、单位、首末时刻、使用时刻和有效标记交给 12-2 的检查器。原位置值按度保留，振动的分类标签单列。',
    practice:'固定使用时刻，先后计算两种年龄；再把使用时刻移到 249 ms，说明为何无法交付整窗。',
    variant(track,n){
      const start=12+3*(n%17),count=6+n%9,hz=[500,1000,2000][n%3];
      const elapsed=span(count,hz),end=start+elapsed,wait=2+n%5,use=end+wait,anchor=n%2;
      if(track==='theory'){
        return item(`首点 ${start} ms，采样率 ${hz} Hz，等间隔 ${count} 点，使用时刻 ${use} ms。共用时钟，约定从${references[anchor]}计龄。`,[
          number('末点时刻',end,'ms','首点时刻已经有第一个点，先数间隔。'),
          number('使用方关心的年龄',use-(anchor?start:end),'ms','同一使用时刻分别减两个端点，然后按约定选一列。')
        ],'先画两个端点，首点写 0。',[
          `采样间隔为 ${1000/hz} ms。`,`末点落在 ${start} + ${count-1} × ${1000/hz} = ${end} ms。`,
          `从${references[anchor]}起算，年龄 ${use} − ${anchor?start:end} = ${use-(anchor?start:end)} ms。`
        ],'在 2、4、6 ms 取三点，8 ms 使用。分开标首末年龄，再数两个点之间的间隔。');
      }
      const issue=(n+1)%3,limit=2+n%4,age=wait+(anchor?elapsed:0);
      return item(`采集钟记录一窗从 ${start} 到 ${end} ms。使用列为 ${use}${issue===2?'（单位未记）':' ms'}，${clockIssues[issue]}。约定${references[anchor]}年龄不超过 ${limit} ms。`,[
        choose('能给出的结论',['达标','超限','证据不足'],issue?'证据不足':age<=limit?'达标':'超限','单位换算和时钟对应关系缺一不可。'),
        choose('关键依据',['可按约定端点直接相减','还需两只钟之间的映射','先查使用列时间单位'],['可按约定端点直接相减','还需两只钟之间的映射','先查使用列时间单位'][issue],'不能从显示位数猜时钟或单位。'),
        number('可确认的首末时间差',elapsed,'ms','首末都来自采集钟，可以先核对这一侧。')
      ],'区分采集端内部的时间差和跨端时间差。',[
        `采集钟一侧跨度是 ${end} − ${start} = ${elapsed} ms。`,clockIssues[issue]+'。',issue?'标为待核对，不能直接给出年龄。':`约定年龄 ${age} ms，${age<=limit?'达标':'超限'}。`
      ],'把相同原始数字分别当作毫秒和微秒，判断是否仍能唯一确定年龄。');
    }
  };

  const damage=['正常','缺行','迟到','内容损坏','合法重复值'];
  const failures=['正常','缺号','超时','坏记录','正常'];
  /** 缺失从独立发送清单发现，收到的坏行仍按发送侧编号记账。
   * 这里只比较各自的使用年龄，位置的速度和振动的类别不走同一算法。 */
  function inspect(kind,error,target){
    const start=kind?1:99,limit=kind?6000:1000;
    const list=Array.from({length:5},(_,i)=>{
      const age=kind?(i%2?5976.5625:3976.5625):200;
      const value=kind?['A','B','A','B','A'][i]:36+i;
      return {id:start+i,age,value,valid:true};
    });
    const row=list[target-1];
    if(error===1)list.splice(target-1,1);
    if(error===2)row.age=limit+1;
    if(error===3)row.valid=false;
    if(error===4)row.value=list[target-2].value;
    return Array.from({length:5},(_,i)=>{
      const id=start+i,r=list.find(x=>x.id===id);
      const status=!r?'缺号':!r.valid?'坏记录':r.age>limit?'超时':'正常';
      return {id,status,label:!r||!r.valid?'—':String(r.value)+(kind?'':'°'),age:r?fix(r.age):null};
    });
  }
  lessons['12-2']={
    dayBrief: {
      scene: "归档程序要核对编码器的 99～103 号位置帧和振动仪的 1～5 号窗口。两路按序接收，重点检查第 2、3 窗都判为 B 类时，归档程序怎样处理。",
      answer: "先约定用振动窗内最后一个样本的采样时刻作为起点。两类记录都用使用时刻减采样时刻，统一成微秒后分别比较各自的时限。",
      expected: "按发送清单逐号查找，再检查内容和年龄。位置帧的年龄上限为 1000 μs，振动窗为 6000 μs，恰好等于上限仍可用。",
      reason: "位置帧年龄均为 200 μs。第 2、3、4 窗虽同为 B 类，窗号各不相同，最大年龄约 5976.563 μs，仍在限内。两张表各有 5 条有效记录。",
      verify: "保持注入项为第 3 项，只把振动表从「合法重复值」改为「缺行」。核对报告应指出缺第 3 窗，位置表的 101 号帧仍有效。"
    },
    skill:'trace-adapters',name:'跨输入核对',
    question:'同一个检查器能读两类数据吗？',
    scene:'用第 1 周的位置字段和第 11 周的窗末年龄，各造 5 条受控记录。发送清单分别为 99～103 和 1～5，位置最多等 1000 μs，窗口最多等 6000 μs，等号允许。相邻两窗都判成 B 类，但编号不同且在限内。这里把使用年龄超限叫作迟到，先假设接收顺序正常。',
    goal:'用相同规则检查两份发送清单，报出第一个失败的编号和原因，保留合法的相同读数。',
    recall:'振动记录必须先约定哪一个时间起点，才能和位置帧共用时限比较？',
    prediction:'要核对归档完整性，两个相邻 B 类窗口应留下几行？',
    options:['只留第一行','保留两行','两行都标为损坏'],
    controls:[select('pos','位置表',damage),select('win','振动表',damage,4),slider('index','注入清单第几项','项',2,5,1,3)],
    fault:{pos:1,win:3,index:3},
    run({pos,win,index}){
      const a=inspect(0,pos,index),b=inspect(1,win,index);
      const bad=r=>r.status!=='正常';
      const describe=arr=>{const r=arr.find(bad);return r?'首个失败 #'+r.id+' '+r.status:'5 条有效'};
      const rows=a.map((x,i)=>[i+1,x.id,x.label,x.age??'—',x.status,b[i].id,b[i].label,b[i].age??'—',b[i].status]);
      return {columns:['项','位置号','角度','年龄 μs','位置判定','窗号','类别','窗龄 μs','窗口判定'],rows,
        lines:[line('位置通过数',a.map((_,i)=>a.slice(0,i+1).filter(r=>!bad(r)).length)),line('窗口通过数',b.map((_,i)=>b.slice(0,i+1).filter(r=>!bad(r)).length))],
        unit:'条',mark:a.findIndex((x,i)=>bad(x)||bad(b[i])),
        verdict:`位置表 · ${describe(a)}。振动表 · ${describe(b)}。`,
        explain:`第 ${index} 项分别对应位置 #${a[index-1].id}（${damage[pos]}）和窗 #${b[index-1].id}（${damage[win]}）。先按发送清单查存在性，再看内容标记，最后把年龄与各自上限比较。图画累计通过数；${pos===4||win===4?'即使值相同，编号不同就要分别保留。':'缺行没有使用年龄，损坏记录仍在接收清单里。'}`};
    },
    terms:[['适配层','把每种输入翻译成统一字段，保留原始来源和编号。','位置晚到 1.001 ms，统一列写 1001 μs。','不能把角度 36° 和分类 B 都转成一个“相等就删”的键。']],
    principle:'冻结发送清单 E；在这组每个编号至多出现一次的实验中，用来源和原编号索引收到的记录。E 中缺失的编号才是缺行。其余按有效性和年龄筛选，年龄和时限都取非负微秒。位置年龄从采样点算起，振动年龄从末样本算起，比较使用未舍入值。若系统允许重试，先保留原始到达顺序，额外核对重复编号和批次，再生成索引。',
    code:`# 发送清单来自独立记录，rows 已按来源分表并确认编号唯一
for seq in expected:
    row = rows.get(seq)
    if row is None: result = "缺号"
    elif not row.valid: result = "坏记录"
    elif row.age_us > limit_us: result = "超时"
    else: result = "正常"
    report.append((seq, result))`,
    trap:'按载荷去重会把静止的两次独立测量合成一次。按收到的首尾号推断发送清单也查不出末行丢失。',
    next:'下一课把清单换成待回复的请求表。编号仍要保留，时间差改成同一发送端测得的往返时间。',
    practice:'先让两张表都缺第 3 项，记录两个不同的失败编号，再把其中一份改成损坏和合法重复，检查首错是否更新。',
    variant(track,n){
      const pos=40+n%27,win=10+n%13,i=n%4+1,type=n%4+1;
      if(track==='theory'){
        const limit=1000+n%11*100,age=limit+[-1,0,1,0][n%4],damaged=n%4===3;
        const state=damaged?'坏记录':age>limit?'超时':'正常';
        return item(`位置 #${pos} 和 #${pos+1} 是两次采样，发送侧都记为 20°。两号均已收到，前一条有效。后一条${damaged?'校验失败':'校验通过'}，发送端独立量得年龄 ${age} μs，允许 ≤ ${limit} μs。`,[
          choose('后一条如何归档',['缺号','坏记录','超时','正常'],state,'存在、内容有效和未超时要分别核对。'),
          number('可参与测速的记录数',state==='正常'?2:1,'条','先按编号保留，再剔除无效或晚到的样本。'),
          choose('核对缺号的依据',['独立发送清单和接收编号','去重后的角度','第一条和末条角度'],'独立发送清单和接收编号','静止时连续测量可能完全相同。')
        ],'先查收到了几号，再看哪几号可用。',[
          '收到两个独立编号，没有缺行。',`后一条${damaged?'内容校验失败':age+' μs 与 '+limit+' μs 比较'}，判为${state}。`,
          `保留 ${state==='正常'?2:1} 条可用记录。`
        ],'间隔 1 ms 连测两次都为 20°，对比保留两点和只保留一点时能否计算速度。');
      }
      const other=i%4+1,kind=type===4?1:4;
      const first=type===4?win+other:pos+i;
      const arrival=(id,change)=>['',`唯一未到的是 #${id}`,`#${id} 校验通过但年龄 1001 μs`,`#${id} 已收到但校验失败`,`#${id} 与上一条数值相同，均校验通过且在限内`][change];
      return item(`两表都要求年龄 ≤ 1000 μs。位置应收 ${pos}～${pos+4}，${arrival(pos+i,type)}。振动应收 ${win}～${win+4}，${arrival(win+other,kind)}。其他记录正常。`,[
        number('第一个失败的原始编号',first,'号','定位到来源表里的原编号，不要填写当前行号。'),
        choose('失败类型',['缺号','超时','坏记录','正常'],failures[type===4?kind:type],'合法的相同值仍然保留，查另一份表。'),
        choose('应修复的输入',['位置','振动'],type===4?'振动':'位置','用来源与清单定位，不把窗号和位置号混在一起。')
      ],'两张表各有一次改动，其中一种不会破坏有效性。',[
        `位置 #${pos+i} 判为${failures[type]}。`,`振动 #${win+other} 判为${failures[kind]}。`,`报告定位到 #${first}，保留另一张表的全部 5 行。`
      ],'用三行不同编号、相同角度的记录，分别删掉末行和仅改末行校验标记，比较两份缺号清单。');
    }
  };

  /** 请求编号在本批内唯一。先按到达时刻排序，再分别执行两种配对。
   * 超时回复保留作追查，原事务不能被改写为成功。 */
  function echo(sent,received,limit){
    return received.map((time,i)=>({time,i})).sort((a,b)=>a.time-b.time||a.i-b.i)
      .map(({i,time},j)=>({i,j,time,wrong:time-sent[j],rtt:time-sent[i],late:time>sent[i]+limit}));
  }
  lessons['12-3']={
    dayBrief: {
      scene: "发送端在 10、12、17 ms 分别发出 3、4、5 号请求，记录到同号回复分别在 18、15、21 ms 抵达。收发都用本机时钟计时，每笔最长允许 6 ms。",
      answer: "发送侧要保留本轮唯一的请求编号和发送时刻。收到回复后按编号找到原发送时刻，才能计算这笔请求的往返时间。",
      expected: "每个回复只能结束同一编号的请求。往返不超过 6 ms 才算完成，超过时限的回复单独记录，不交给其他请求。",
      reason: "4 号先到，往返为 15−12＝3 ms。3 号用时 18−10＝8 ms，超时 2 ms。5 号用时 4 ms。按到达次序配对会把前两笔错算成 5 ms 和 6 ms。",
      verify: "只把 3 号返回时刻提前到 16 ms。3 号往返恰为 6 ms，三笔都能完成，4 号仍先到，按次序配对仍会错配两笔。"
    },
    skill:'transaction-correlation',name:'回包配对',
    question:'回包顺序改变，测到的还是同一笔吗？',
    scene:'第 3、4、5 笔请求分别在 10、12、17 ms 发出，对端将原编号放进回复。它们在 18、15、21 ms 回到发送端，限时各 6 ms，等号允许。发送和接收共用本机时钟，对端处理和单程传播未知。',
    goal:'对照顺序配对和编号配对，指出哪一笔超时、哪一笔还能完成，并给出能报告的时间范围。',
    recall:'昨天的接收清单只查“有没有”。要查“哪一笔迟到”，发送侧还得保留哪两列？',
    prediction:'15 ms 到的第一份回包应该结束哪一笔计时？',
    options:['第 3 笔','第 4 笔','第 5 笔','三笔都不能结束'],
    controls:[slider('third','3 号返回','ms',13,25,1,18),slider('fourth','4 号返回','ms',13,25,1,15),
      slider('limit','单笔最长往返','ms',3,12,1,6)],
    fault:{third:22,fourth:18,limit:6},
    run({third,fourth,limit}){
      const sent=[10,12,17],pairs=echo(sent,[third,fourth,21],limit);
      const late=pairs.filter(r=>r.late).map(r=>r.i+3);
      const rows=pairs.map(r=>[r.j+1,r.time,r.j+3,r.wrong<0?'尚未发出':r.wrong,r.i+3,sent[r.i],r.rtt,r.late?'迟到，剔除':'完成']);
      const first=pairs.find(r=>r.i!==r.j||r.late)||pairs[0];
      return {columns:['到达次序','收到 ms','顺配号','顺配 ms','原号','发送 ms','往返 ms','按编号判定'],rows,
        lines:[line('顺序配对',pairs.map(r=>r.wrong<0?null:r.wrong)),line('编号配对',pairs.map(r=>r.rtt))],
        unit:'ms',threshold:limit,mark:pairs.findIndex(r=>r.i!==r.j||r.late),
        verdict:`按编号完成 ${3-late.length}/3 笔，${late.length?'迟到编号 '+late.join('、'):'均在限内'}。顺序配错 ${pairs.filter(r=>r.i!==r.j).length} 笔。`,
        explain:`${first.time} ms 收到 ${first.i+3} 号，往返 ${first.time} − ${sent[first.i]} = ${first.rtt} ms，限时 ${limit} ms，${first.late?'只留迟到记录':'完成原笔'}。按次序会配给 ${first.j+3} 号。相同时刻按编号升序显示。往返包含两段传播和对端处理，不足以推出单程。`};
    },
    terms:[['往返时间','一次请求从发出到同号回复抵达的总时长。','同一只钟上 3 ms 发，10 ms 收，往返 7 ms。','若对端处理了 3 ms，就不能拿 3.5 ms 当单程实测。']],
    principle:'请求表用本轮唯一编号 i 查找发出时刻 sᵢ 和截止时刻 dᵢ，单位 ms。限时 L ≥ 0，dᵢ = sᵢ + L。收到同号应答时，本地时刻 rᵢ ≥ sᵢ，若仍在等待且 rᵢ ≤ dᵢ 才完成。两次相减可消去本机时钟零点，不能消去对端处理或判断路径是否对称。若编号会回绕，应加轮次并约束旧回复的最长生存期。',
    code:`# pending 只保留未结束的同轮请求
req = pending.pop((epoch, reply_id), None)
if req is None: log("迟到或重复")
elif now > req.deadline: timeout(req)
else: complete(req, now - req.sent)`,
    trap:'两笔互换后，总耗时可能不变。用平均值验收会漏掉单笔超时。',
    next:'12-4 把“待回复编号和实际回复”换成“待取的帧号和槽内的帧号”，从空队列重放最早分歧。',
    practice:'固定 4 号回包为 15 ms，把 3 号从 16 拖到 17 ms。对照截止线，找出实际改变的事务。',
    variant(track,n){
      const a=(track==='theory'?21:55)+n%23,b=a+2,back=b+2+n%5,slow=back+1+n%3,limit=slow-a+(n%3-1);
      if(track==='theory'){
        return item(`发送端同钟。甲在 ${a} ms 发，乙在 ${b} ms 发，乙的回复在 ${back} ms 先回到发送端，甲在 ${slow} ms 回来。对端未同步，处理时长未知。`,[
          number('乙的往返时间',back-b,'ms','先把第一份回复放回乙所在行。'),
          choose('单程时间',['只能报告往返','等于往返的一半','等于首个回复减甲发出时刻'],'只能报告往返','两段传播和对端处理尚未分开。')
        ],'把编号写在时间轴两端，连线时允许交叉。',[`乙在 ${b} ms 发出。`,`乙的往返为 ${back} − ${b} = ${back-b} ms。`,'两地时钟未同步，也没有对端处理和路径依据。'],'画出两个总时长同为 8 ms 的过程，将去程、处理、回程分别分为 1、2、5 和 4、1、3 ms。');
      }
      const yes=slow-a<=limit;
      return item(`甲在 ${a} ms 发，乙在 ${b} ms 发，乙于 ${back} ms 回，甲于 ${slow} ms 回。两笔限时 ${limit} ms，含等号。丙于 ${slow-1} ms 发出，尚未收到同号回复。`,[
        number('甲的截止时刻',a+limit,'ms','截止时刻要从甲自己的发出时刻起算。'),
        choose('甲回复到达时',['完成甲','仅记录迟到','转给丙'],yes?'完成甲':'仅记录迟到','到达与截止比较，不能按当前队首认领。'),
        choose('丙的状态',['等待同号回复','已完成','已超时'],'等待同号回复','核对经过的时间和编号，旧应答不能结束新请求。')
      ],'按编号补全发出、截止和收到三列。',[`甲截止 ${a} + ${limit} = ${a+limit} ms。`,`甲于 ${slow} ms 到达，${yes?'在限内':'已超时'}。`,'丙只等了 1 ms 且没有同号回复。'],'在发送记录旁添一列截止，把到达恰好相等和晚 1 ms 分开判一次。');
    }
  };
  const schemes=['只存地址','读前验版本','写完留快照'];
  const specs=['逐帧正确交付','可显式拒交 1 帧'];
  const accepted=(correct,wrong,miss,allow,total)=>wrong===0 && miss<=allow && correct+miss===total;

  /** 使用百川汇流中的实际事件顺序。单独运行课程脚本时重建同一组 32 帧合成输入。
   * early 仅改变第 17 帧读取的相对次序；其余读写不重新编号成新的帧。 */
  function fullTrace(early){
    let events;
    if(window.RiverFlowModel?.run){
      events=window.RiverFlowModel.run('dma',0).rows.map(([,action,,frame])=>[action==='写',frame]);
    }else{
      events=[];
      for(let frame=1;frame<=32;frame++){
        events.push([true,frame]);
        if(frame===19)events.push([false,17],[false,18]);
        if(frame!==17&&frame!==18)events.push([false,frame]);
      }
    }
    if(early)events.splice(34,0,...events.splice(35,1));
    return events.map(([write,id],i)=>({write,id,step:i+1,slot:id%2?'A':'B'}));
  }

  /** 回放从空槽和空队列开始，显式区分输入无效与读到错误版本。
   * 读取条件只依赖写入的副本和当前版本。预期编号只供验收方独立核对。 */
  function replay(events,mode){
    const mem={A:null,B:null},q=[],rows=[];
    let correct=0,wrong=0,miss=0,failed='',invalid=false,peak=0;
    for(const {write,id,step,slot} of events){
      let out=null,reason='通知入队';
      if(write){
        mem[slot]=id;
        q.push({slot,id,copy:mode===2?mem[slot]:null});
        peak=Math.max(peak,q.length);
      }else{
        const head=q.shift();
        if(!head||head.slot!==slot||head.id!==id){
          reason='缺少对应通知';invalid=true;
        }else if(mode===1&&mem[slot]!==head.id){
          reason='拒交并报无效';miss++;
        }else{
          out=mode===2?head.copy:mem[slot];
          if(out===id){reason='正确交付';correct++}
          else{reason='错交 '+out;wrong++;failed||=slot+id+' → '+out}
        }
      }
      rows.push([step,(write?'写 ':'取 ')+slot+id,mem.A??'—',mem.B??'—',q.length,out??'—',reason]);
      if(invalid)break;
    }
    return {correct,wrong,miss,rows,failed,invalid,peak};
  }
  lessons['12-4']={
    dayBrief: {
      scene: "直接存储器访问（DMA）交替写入 A、B 两个缓冲槽。回放程序从空队列开始，依次向 A 写第 17 帧、向 B 写第 18 帧、向 A 写第 19 帧，再处理第 17 帧的读取通知。",
      answer: "还要核对 A 槽实际数据的帧号与通知编号是否相符。通知只说明写入完成时的帧号，队列中的地址可能已指向后一次写入的数据。",
      expected: "缩短记录时要保留原来的请求号与错交号，并确保每次读取仍有对应通知。修复是否合格，要再用完整的 32 帧检查逐帧交付。",
      reason: "只存地址时，第 19 帧在读操作前覆盖了 A 槽的第 17 帧。第 33～36 步足以复现请求 17 却收到 19 的错配。完整回放正确 31 帧、错交 1 帧。",
      verify: "只把交付策略切到「写完留快照」。读取通知改用写完时保存的独立副本，第 17 帧可正确交付，模拟中 32 帧全对。复制时限仍需实测。"
    },
    skill:'trace-reduction',name:'保留故障特征',
    question:'能把偶发错帧缩成几步吗？',
    scene:'直接存储器访问（DMA）轮流写 A、B 两槽，每次写完排入一条通知。先写 A17、B18、A19，再按队首通知取第 17 帧。把写和读各看作不可分的一步。仅保存地址、读前比较版本、每次写完立即保留副本，交付会有什么差别？',
    goal:'截出能从空状态复现同一错配的最短连续片段，再对照完整 32 帧决定修复是否达标。',
    recall:'昨天回包要核对事务编号。今天收到 17 号通知，除了这条编号，还得核对哪一处数据？',
    prediction:'若要求每一帧都交对，哪些方案能交回第 17 帧？',
    options:['三种都能','验版本和快照都能','仅独立快照','三种都不能'],
    controls:[select('mode','交付策略',schemes),slider('trim','第 31～36 步从头删','步',0,4,1,2),
      select('allow','验收约定',specs),select('early','取 17 的顺序',['写 19 后','写 19 前'])],
    fault:{trim:3,mode:0,early:0},
    run(p){
      const events=fullTrace(p.early),slice=events.slice(30+p.trim,36);
      const ref=replay(events,0),shortRef=replay(slice,0),full=replay(events,p.mode),short=replay(slice,p.mode);
      const same=!!ref.failed&&ref.failed===shortRef.failed&&!shortRef.invalid;
      const state=shortRef.invalid?'过删，片段缺通知':!ref.failed?'原顺序已变，基线无错配':
        same?'仍复现 '+ref.failed:'已丢失原错配';
      const {rows}=short;
      const mark=rows.findIndex(r=>r[1]==='取 A17'||r[6]==='缺少对应通知');
      const good=accepted(full.correct,full.wrong,full.miss,p.allow,32);
      const result=short.invalid?'无法验收':rows.find(r=>r[1]==='取 A17')?.[6]||'没有取 17';
      const label=e=>(e.write?'写':'取')+e.slot+e.id;
      return {
        caseData:{events:events.map(label),reduced:slice.map(label),rule:schemes[p.mode]+' · '+specs[p.allow],
          failures:full.rows.filter(r=>r[6].startsWith('错交')||r[6].startsWith('拒交')).map(r=>r[1]+' → '+r[6])},
        columns:['原步骤','动作','A 槽','B 槽','待取数','交付号','本步结果'],rows,
        lines:[line('A 槽',rows.map(r=>r[2]==='—'?null:r[2])),line('B 槽',rows.map(r=>r[3]==='—'?null:r[3])),
          line('交付号',rows.map(r=>r[5]==='—'?null:r[5]))],
        unit:'帧号',mark,
        verdict:`短例 ${slice.length} 步，地址基线${state}。本方案${result}。完整 32 帧${good?'模拟通过':'未通过'}，正确 ${full.correct}/32、错交 ${full.wrong}、拒交 ${full.miss}。`,
        explain:`从空队列执行第 ${31+p.trim}～36 步。取 17 时，完整记录中 A 槽是 ${p.early?17:19}。${short.invalid?'短例的队首已对不上请求。先恢复被删去的写入与通知。':p.early?'读发生在下一次覆盖之前，三种策略都能读到原值。':p.mode===0?'地址指向 A 当前内容。交出了数据也要查交付号。':p.mode===1?'版本不同触发拒交，无效通知不能算进正确交付。':'独立副本在覆盖后仍保有原值。'} 按“${specs[p.allow]}”，错交上限为 0。完整记录峰值积压 ${full.peak} 帧，若每帧 64 字节，逐帧快照需 ${full.peak*64} 字节净载荷。复制必须在同槽改写前完成且不越交付时限，所有权、耗时与内存开销仍须板测。`
      };
    },
    terms:[['失败特征','把失败写成可重复核对的条件，包括预期、实得和失败类型。','请求 A 槽第 5 帧，交回第 7 帧。','没有第 5 帧通知导致读失败，不能算复现了错交。'],
      ['快照','在数据还属于当前写入方时，复制到独立空间并让消费者持有。','3 份 64 字节的副本需要 192 字节净空间。','复制指针只多了一个地址，原存储仍会被覆盖。']],
    principle:'通知描述过去的写入，按地址取数却发生在现在。先固定原策略和失败特征，不能一边缩短输入一边换策略。每次在空队列上回放候选片段，先确认写入和读取仍能配对。双槽严格交替写时，同槽覆盖要经过另一个槽的写入，连续片段因此至少含三次写和一次读。这个下界只适用于这里的连续截取。完整批次再核对 N 个请求，其中正确 C、错交 W、显式拒交 R 均为非负整数帧，C + W + R = N。通过还要求 W 为零，R 不超过约定。未完成的短片段不能充当完整交付统计。',
    code:`# 每次 replay 都新建空队列。空结果与错配必须不同。
signature = replay(original, "地址").first_mismatch
keep = signature is not None and replay(part, "地址").first_mismatch == signature
# 交付判据重新使用完整输入
ok = (correct + wrong + rejected == total and wrong == 0 and rejected <= allowed)`,
    trap:'删掉通知后出现的“队列为空”来自不完整输入。它不能替代请求与交付编号不同的原故障。',
    next:'保留第 33～36 步、完整批次、交付规格与待测的复制时限，去百川汇流的双缓冲回放复核。',
    practice:'保持写入次序不动，试删 0 至 4 步。每次从空队列开始，记录是否仍能复现。注意，单删一次写入与同时删掉它和配对读取有何区别？选出最短有效片段，再切换版本与快照。',
    variant(track,n){
      const id=5+n%29,slot=id%2?'A':'B',other=slot==='A'?'B':'A';
      if(track==='theory'){
        const extra=n%4+1,hit=extra>=2,actual=id+2*Math.floor(extra/2);
        const run=Array.from({length:extra+1},(_,k)=>'写'+(k%2?other:slot)+(id+k));
        run.push('取'+slot+id);
        return item(`两槽从空开始，只按地址交付。${run.join('、')}。目标特征是取 ${slot}${id} 时交回另一帧。只允许截取连续片段。`,[
          number('这次实际交付的编号',actual,'帧号','从读操作向前找最后一次写入同一槽。'),
          choose('截取结论',['原序列未错交','必须保留整段才能复现','删去第一次写入也能复现'],hit?'必须保留整段才能复现':'原序列未错交','先确认错配存在，再检查起始写入和取操作是否都保留。')
        ],'一行写 A 的历史，另一行写 B 的历史。',[
          `队首要取的是 ${slot}${id}。`,`最近一次写 ${slot} 的编号是 ${actual}，按地址读出 ${actual}。`,
          hit?'头尾分别是生成通知和消费通知，两端缺一不可。':'另一槽写入没有覆盖目标槽。'
        ],'只写 A1、B2 就读 A1，画出手里的通知和两槽内容，再加一次写 A3。');
      }
      const count=20+n%17,allow=n%2,mode=(n+1)%3;
      const pass=mode===2||(mode===1&&allow===1);
      return item(`共 ${count} 帧。只有第 ${id} 帧在读取前被第 ${id+2} 帧同槽覆盖，其余均正确。方案为${schemes[mode]}，版本不符会显式拒交，快照均提前完成。要求${specs[allow]}。`,[
        number('正确交付',count-Number(mode!==2),'帧','读请求返回、拒绝、正确交付是三件事。'),
        choose('异常记录',['错交一帧','显式拒交一帧','全部正确'],['错交一帧','显式拒交一帧','全部正确'][mode],'看实际读的是原槽还是独立副本，是否在读取前核对版本。'),
        choose('本批逻辑验收',['通过','不通过'],pass?'通过':'不通过','规格允许的拒交数不能抵扣错交。')
      ],'先追一次被覆盖的读请求，再加上其他正确请求。',[
        `正常部分有 ${count-1} 帧。`,['只看地址，交出新帧，错交一次。','版本变化，拒交一次并报无效。','原副本独立保存，这一帧也交对。'][mode],
        `拒交上限 ${allow} 帧，错交上限 0 帧，${pass?'通过':'不通过'}。未验证板上时限。`
      ],'画两列，左侧写“交了什么”，右侧写“应交什么”，把拒绝交付单列一行。');
    }
  };
  lessons['12-5']={
    dayBrief: {
      scene: "采集程序最多积压 3 份输入，存放独立副本的净空间为 2048 字节。位置帧每帧 64 字节，振动窗每窗 256 点、每点 4 字节，各份副本不共享样本。",
      answer: "检测到版本改变并明确拒交时，正确交付数和错交数都不增加，拒交数加 1。若要求 32 帧全部交对，即使没有错交也不能通过。",
      expected: "先核对 32 帧是否逐帧交对。再检查峰值副本能否放下，以及不计排队时，单份复制能否在源槽独占的 100 μs 内提前结束。",
      reason: "独立快照模拟交对 32 帧。3 份位置副本占 3×64＝192 字节，还剩 1856 字节。单份复制估计用 60 μs，距可能改写还有 40 μs，尚未验证实机时限。",
      verify: "只把输入换成振动窗，保持复制耗时估值不变。峰值需 3×256×4＝3072 字节，比净空间多 1024 字节，即使交付逻辑正确也放不下。"
    },
    skill:'delivery-feasibility',name:'交付与资源评审',
    question:'换一个行业，原来的修复还算成功吗？',
    scene:'工业位置采集要求 32 帧全部正确交付，每帧 64 字节。另一个场景的振动监测每窗 256 点，每点 4 字节。高峰时等待读取的完整输入有 3 份，净样本空间只有 2048 字节。复用昨天的 32 帧覆盖事件，不共享重叠区。',
    goal:'换产品后重算内存和复制时限，区分交付正确、资源可行和实机验证。',
    recall:'版本检查发现覆盖后返回“无效”。验收时，正确交付数和错交数各应该怎么记？',
    prediction:'两类数据都改用独立快照，哪一类能在现有净空间中存下高峰积压？',
    options:['只够位置帧','只够振动窗','都够','都不够'],
    controls:[select('kind','输入',['位置帧','振动窗']),select('allow','交付约定',specs),
      slider('capacity','快照净空间','字节',256,4096,256,2048),slider('cost','单份复制估值','μs',10,160,10,60),
      slider('hold','源槽独占时间','μs',10,180,10,100)],
    fault:{kind:1,capacity:2048},
    run({kind,allow,capacity,cost,hold}){
      const bytes=kind?256*4:64,events=fullTrace(false);
      const guard=replay(events,1),copy=replay(events,2);
      const ok=accepted(guard.correct,guard.wrong,guard.miss,allow,32);
      const need=bytes*copy.peak,space=need<=capacity,onTime=cost<hold;
      const rows=Array.from({length:copy.peak},(_,i)=>[i+1,(i+1)*bytes,capacity,capacity-(i+1)*bytes,cost,hold,onTime?'早于改写':'不能保证']);
      return {columns:['积压份数','快照字节','预算字节','余量字节','复制 μs','独占 μs','复制条件'],rows,
        lines:[line('快照净载荷',rows.map(r=>r[1])),line('版本检查的额外样本副本',rows.map(()=>0))],unit:'字节',
        mark:rows.findIndex(r=>r[3]<0||!onTime),threshold:capacity,
        verdict:`验版本正确 ${guard.correct}/32、显式拒交 ${guard.miss}，按规格${ok?'通过':'未通过'}。快照逻辑 ${copy.correct}/32，${space?'余 '+(capacity-need):'缺 '+(need-capacity)} 字节，${space&&onTime?'满足这两项估算条件':'不能承诺可用'}。`,
        explain:`${kind?'256 × 4 = ':''}${bytes} 字节 × ${copy.peak} 份 = ${need} 字节。版本检查另外保存编号，不备份样本。快照每份估算 ${cost} μs，独占 ${hold} μs，${onTime?'留出 '+(hold-cost)+' μs':'复制结束不早于可能的回写'}。这只查一次复制的必要条件；板上还须核对最慢调度等待、同槽回写顺序、总交付时限和元数据空间。`};
    },
    terms:[['所有权窗口','这一段时间内只有持有者能改动或稳定读取原样本。','80 μs 后可能回写，预留 10 μs 调度等待，复制必须早于剩下的 70 μs 结束。','结束恰好与回写同时发生，先后未定义，不能保证安全。']],
    principle:'评审时先看交付约定，再查实现条件。每份样本 B 字节，峰值同时持有 P 份，二者为正整数。独立快照的净空间需求为 B × P 字节，允许等于净预算。源槽可独占 H 微秒，等待 W 和复制 C 均非负，若同刻先后未知，则必须 W + C < H。图中时限只演示 W 为零的理想估算。无论交付多少，错交上限都是零。若异常只要求显式标记，还要检查拒交次数和标记能否送达。',
    code:`# 内存按净样本预算核算，开销另计
logic_ok = wrong == 0 and refused <= allowance and delivered + refused == total
space_ok = peak * bytes_each <= capacity
time_ok = wait_us + copy_us < hold_us`,
    trap:'峰值积压可能大于物理槽数。窗口有重叠也不能直接减掉重复部分，必须先证明共享时的生命周期和访问互斥。',
    next:'把可复用的逐号检查、换规格后必须重测的约束、还缺的现场记录分三栏。周末在复跑说明中标出模拟和实测的界线。',
    practice:'把振动预算改到 3072 字节，再把复制时间调到与独占时间相等。分别判断空间和时限，最后只放宽拒交规格。',
    variant(track,n){
      const peak=2+n%4,size=64+16*(n%11),need=peak*size,capacity=need+[-16,0,16][n%3];
      const hold=80+(n%13)*5,wait=10+n%5,copy=hold-wait+[0,1,-1][n%3];
      if(track==='theory'){
        return item(`高峰保留 ${peak} 份独立样本，每份 ${size} 字节，净预算 ${capacity} 字节。回写最早在 ${hold} μs，先等待 ${wait} μs，再复制 ${copy} μs，同刻顺序未知。`,[
          number('快照净空间需求',need,'字节','按峰值同时在用的份数计算。'),
          number('从拿到通知到复制结束',wait+copy,'μs','等待期间也在消耗独占窗口。'),
          choose('哪一项未获保证',['仅空间','仅时限','两项都不能保证','两项均满足给定估算'],need>capacity?(wait+copy>=hold?'两项都不能保证':'仅空间'):(wait+copy>=hold?'仅时限':'两项均满足给定估算'),'容量允许刚好用完，同时读写却没有确定先后。')
        ],'对照两条不等式，分别判断等号。',[`需要 ${peak} × ${size} = ${need} 字节，预算 ${capacity} 字节。`,`复制结束在 ${wait+copy} μs。`,`必须早于 ${hold} μs，${wait+copy<hold?'满足':'不能保证'}。`],'先只画一个槽。用 100 μs 独占期，给 0 μs 和 1 μs 的等待各安排一次 99 μs 的复制。');
      }
      const total=24+n%17,miss=1+n%2,allow=(n+1)%3,wrong=n%4===2?1:0,correct=total-miss-wrong;
      const pass=accepted(correct,wrong,miss,allow,total);
      return item(`新规格要求 ${total} 个请求零错交，最多显式拒交 ${allow} 个。模拟中返回内容的有 ${total-miss} 个，其中 ${wrong} 个编号错配，其余请求全部报告无效。未量板上耗时。`,[
        number('正确交付',correct,'个','返回了内容的请求里仍可能有错交。'),
        choose('对外能承诺什么',['不符合逻辑规格','模拟交付符合，板测待定','可以直接承诺板上实时性'],pass?'模拟交付符合，板测待定':'不符合逻辑规格','逻辑达标要同时满足错交和拒交上限。'),
        choose('哪一项仍缺数据',['最重负载下实际交付时延','模拟正确数','模拟拒交数'],'最重负载下实际交付时延','检查表中是否有设备的时间记录。')
      ],'把所有请求分成三类，计数之和应还原总数。',[`正确 ${total-miss} − ${wrong} = ${correct} 个。`,`错交 ${wrong} 个，拒交 ${miss} 个，拒交上限 ${allow} 个。`,`逻辑${pass?'通过':'未通过'}，实机时限仍未知。`],'同一批 5 个请求，4 个完全正确，第 5 个分别假设交错、拒绝。重新写结论。');
    }
  };

  /** 与周末 replay.py 的两组位置、振动清单和四步片段保持一致。
   * 保存真实编号后再生成两种展示，不能从数量相同推出输入或结论相同。 */
  function reportOf(change,limit){
    const deadline=change===2?(limit>=2000?1000:2000):limit;
    const late=[[100,10000,10200],[102,12000,14000]].filter(([,start,use])=>use-start>deadline).map(([id])=>id);
    const windows=change===1?[1,3,4,5]:[1,2,4,5];
    const missing=[1,2,3,4,5].filter(id=>!windows.includes(id));
    const eventList=fullTrace(change===3).slice(32,36);
    const failure=replay(eventList,0).failed;
    return {deadline,issues:[late,missing,failure?[failure]:[]]};
  }
  lessons['12-6']={
    dayBrief: {
      scene: "验收员复跑一组合成记录。位置帧 100、102 从采样到使用分别经过 200、2000 μs，时限为 1000 μs。振动应收 1～5 窗，实收 1、2、4、5。另按地址回放写 A17、B18、A19 后取 A17。",
      answer: "先按输入和规则手算，避免两份程序重复同一个错误。运行前写下三项预期：位置帧 102 超时、振动缺第 3 窗、请求 A 槽第 17 帧却收到第 19 帧。",
      expected: "从空目录按相同输入、时限和事件顺序重跑两遍。每份报告都应给出超时帧号、缺失窗号及错配前后的帧号，逐项与手算结果核对。",
      reason: "两次模拟都定位到同一组异常。102 号帧超出时限 1000 μs，发送清单中只有第 3 窗未收到，A 槽又在读取前被第 19 帧覆盖。",
      verify: "只把第二遍改为「改缺失窗号」。第二遍收到 1、3、4、5 窗，缺失总数仍为 1，缺号从 3 变为 2。第一处差异应出现在振动缺号一行。"
    },
    skill:'reproducible-audit',name:'复跑与证据交付',
    question:'换一台电脑，别人也能重现你的结论吗？',
    scene:'用公开合成起始包从空目录验收。位置应收 100、102 两号，采样与使用分别为 10000→10200、12000→14000 μs，超过 1000 μs 才超时。振动应收 1～5 窗，实收 1、2、4、5。另带一条只存地址的回放，写 A17、B18、A19 后取 A17。',
    goal:'交付能定位两类输入和错配样本的复跑包，解释差异出在输入、判据还是事件顺序，并保留一项待测问题。',
    recall:'第 7 周如何排除两份实现犯了同一处错？今天要在运行前先写下哪三个独立预期？',
    prediction:'第二遍若把实收振动改为 1、3、4、5，位置和缓冲事件保持不动，能否沿用第一份报告？',
    options:['能，缺行总数相同','不能，失败编号会变化','无法知道发了哪些窗'],
    controls:[select('report','报告粒度',['仅报总数','附失败编号'],1),select('change','第二遍改变',['完全复跑','改缺失窗号','换位置时限','提前取 A17']),
      slider('limit','首遍位置时限','μs',200,2400,100,1000)],
    fault:{change:1,report:1},
    run({report,change,limit}){
      const a=reportOf(0,limit),b=reportOf(change,limit);
      const show=x=>report?x.join('、')||'无':String(x.length);
      const topics=['位置超时','振动缺号','错配特征'];
      const rows=topics.map((title,i)=>[i+1,title,show(a.issues[i]),show(b.issues[i]),show(a.issues[i])===show(b.issues[i])?'相同':'不同']);
      const diff=rows.findIndex(r=>r[4]==='不同');
      const mark=a.issues.findIndex((x,i)=>String(x)!==String(b.issues[i]));
      const counts=r=>r.issues.map(x=>x.length);
      const agreed=mark<0&&report;
      return {columns:['项','核对项','首遍','第二遍','报告对照'],rows,
        lines:[line('首遍异常数',counts(a)),line('第二遍异常数',counts(b)),line('按编号或错配对检出差异',rows.map((_,i)=>Number(String(a.issues[i])!==String(b.issues[i]))))],
        unit:'项',mark,
        verdict:`${diff<0?'两份可见报告一致':'可见首差在'+topics[diff]}。${agreed?'本轮模拟可重复，仍需独立预期核对。':mark<0?'粒度不足，无法定位失败样本。':'原始对照首差在'+topics[mark]+'，还原条件后再复跑。'}`,
        explain:`位置年龄为 200 和 2000 μs。按各自时限 ${a.deadline} 和 ${b.deadline} μs 比较，等于上限仍可用。缺号从 #${a.issues[1][0]} 到 #${b.issues[1][0]}，计数均为 1。地址回放首遍${a.issues[2][0]}，第二遍${b.issues[2][0]||'先读，未错交'}。图中差异按原始编号核验，0 表示相同，1 表示不同。完成两次电脑复跑后，仍需在百川汇流追问“满负载下能否在源槽回写前复制完？”`,
        caseData:{events:fullTrace(false).map(e=>(e.write?'写':'取')+e.slot+e.id),reduced:fullTrace(change===3).slice(32,36).map(e=>(e.write?'写':'取')+e.slot+e.id),
          rule:`位置时限 ${a.deadline} → ${b.deadline} μs，振动 1～5，地址回放`,failures:b.issues.flatMap((list,i)=>list.map(x=>topics[i]+' '+x))}
      };
    },
    terms:[['冻结预期','在运行前写下独立算出的结果，并注明输入版本、单位和判据。','允许 1000 μs 时，让 999、1000、1001 μs 各过一遍。','两次报告都用了错误的比较符，也能逐字相同。']],
    principle:'先用位置的使用时间减采样时间，单位统一为 μs，年龄大于上限才超时。再用发送集合减接收集合得到缺窗编号。错配需要同时记录请求和实际交付。将三种结果按来源、原编号、判据和原因比较，首差处先看输入是否变化，再看阈值和事件顺序。固定样本可重复、逻辑符合独立预期和板上可行是三份不同的证据。',
    code:`# 解压教学包，在干净的目录中打开终端，Python 3 只用标准库
python replay.py --self-test
python replay.py --out run1
python replay.py --out run2
python replay.py --compare run1/report-a.json run2/report-a.json`,
    trap:'只核对“超时 1、缺号 1”会放过不同的失败样本。修改条件的第二遍是对照实验，不能算作原条件重复。',
    next:'把可复跑命令、合成失败序列、验收规则和一个尚未上板验证的问题交给百川汇流。保留第一次结果作下一次改动的基线。',
    practice:'第一段冻结位置、窗口、缓冲三项预期。第二段在空目录两次复跑并比对。第三段故意改缺号，核对能否定位，记录设备时限证据缺口。',
    variant(track,n){
      const base=10+n%21,gap=base+1+n%3,other=n%2?gap+1:gap;
      const limit=800+n%20*50,age=limit+[0,1,-1][n%3];
      const ids=Array.from({length:5},(_,i)=>base+i);
      if(track==='theory'){
        const state=age>limit?'超时':'按时';
        return item(`位置从 5000 到 ${5000+age} μs，时限 ${limit} μs，含等号。窗号应从 ${base} 到 ${base+4}，两遍依次收到 [${ids.filter(i=>i!==gap)}] 和 [${ids.filter(i=>i!==other)}]。`,[
          choose('位置判据',['按时','超时'],state,'先统一单位，再区分等于和超过。'),
          number('第二遍所缺窗号',other,'号','按发送范围排除已收到的原始窗号。'),
          choose('只看这两遍能确认什么',['缺失编号一致','缺失编号变化','已保证板测通过'],gap===other?'缺失编号一致':'缺失编号变化','对照编号集合，不能用计数代替。')
        ],'发送清单抄两份，分别划掉实收项。',[`年龄 ${age} μs，${state}。`,`首遍缺 ${gap}，第二遍缺 ${other}。`,'两遍都缺一窗，不能仅从总数作判断。'],'将同一张 1～3 号清单分别删去 1 或 3，比较缺失个数和缺失集合。');
      }
      const actual=n%3===0?base+2:n%3===1?base:null;
      return item(`基线为取 ${base} 却交回 ${base+2}。新一轮${actual===null?'取相同编号但显式拒交':('取 '+base+' 交回 '+actual)}。要求全部正确交付。两次电脑运行输出一致，没有硬件日志。`,[
        choose('原错配是否复现',['复现','已改变'],actual===base+2?'复现':'已改变','比较预期号、结果号和失败类型。'),
        choose('当前样本结论',['错交','拒交','正确'],actual===null?'拒交':actual===base?'正确':'错交','拒交和交回原值不能计同一个状态。'),
        choose('下一条需补的证据',['板上最重负载的交付时限','已经证明板上可靠','只需多复制一份相同报告'],'板上最重负载的交付时限','电脑重复运行没有测量设备端时序。')
      ],'把故障是否相同和修复是否过关拆开。',[`原特征是 ${base} → ${base+2}。`,`当前为 ${base} → ${actual??'拒交'}，${actual===base?'交回原值':'未满足逐帧正确交付'}。`,'重复运行的证据限于电脑环境。'],'写三行独立预期，分别标出错交、拒交、正确，选出符合逐帧交付的那一行。');
    }
  };
})();
