/* 第 6 周。读数回绕、数据缺失与时间异常分开处理。所有曲线均由合成轨迹逐点生成。
 * 表里给人读的“—”对应图表中的 null。无效、预热和已测得的零速度不能混用。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const counts=8192;
  const mod=(x,m)=>((x%m)+m)%m;
  const signed=x=>x>0?'+'+x:String(x);
  const round=(x,k=4)=>Number(x.toFixed(k));
  const series=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const range=(key,label,unit,min,max,value)=>({key,label,unit,min,max,step:1,value});
  const choice=(key,label,options,value=0)=>({key,label,options,value});
  const num=(label,answer,unit,why,tol=0)=>({label,answer,unit,why,tol});
  const sel=(label,options,index,why)=>({label,options,answer:options[index],why});
  const line=(label,values)=>({label,values});
  // 预设“在两个有效点间转动严格小于半圈”才可用此规则。同距时没有唯一解。
  function arc(start,end,m){
    const forward=mod(end-start,m);
    return forward===m/2?null:forward<m/2?forward:forward-m;
  }
  function rpm(delta,us,m=counts){
    return us>0&&delta!==null?round(delta*60000000/(m*us)):null;
  }

  lessons['6-1']={
    dayBrief: {
      scene: "单圈编码器每圈 8192 格，正转时读数递增，过 8191 格就回到 0 格。控制器相邻两次读到 8191 格和 1 格，已知轴在两次采样之间转过不到半圈。",
      answer: "从 359° 到 1°，直接相减得到 −358°。若已知转角小于半圈，就给差值加一圈，得到跨过零点的最短角差 +2°。",
      expected: "半圈是 4096 格。把两个采样位置沿正、反方向分别连起来，检查哪一条路径的长度严格小于 4096 格。",
      reason: "从 8191 格正转，经过 0 格到 1 格，共走 2 格。反转要走 8190 格，超过半圈，所以控制器应报告净位移 +2 格。",
      verify: "只把终点改为 4095 格。正反两条路径都长 4096 格，与不到半圈的约束冲突，应标记方向有歧义并复查采样。"
    },
    skill:'encoder-signed-arc',name:'跨零与方向歧义',
    question:'过零的一瞬间是正转还是反转？',
    scene:'第 5 周用两点的最短角差评价标定。现在这两点来自相邻采样。单圈编码器每转 8192 格，正向沿刻度增加，过 8191 就回到 0。控制器只拿到 8191 和 1，另知两次采样间转动不到半圈。',
    goal:'用两个位置给出带方向的位移，指出何时必须暂缓报方向。',
    recall:'标定时将 359° 和 1° 作差，你用什么办法绕开零点处的跳变？',
    prediction:'在上述约束下，控制器应当报告哪段位移？',
    options:['正向 2 格','反向 8190 格','方向待定'],
    controls:[range('start','起点','格',0,8191,8191),range('end','终点','格',0,8191,1),
      choice('bound','运动约束',['已确认每拍小于半圈','没有速度上界'])],
    fault:{end:4095},
    run({start,end,bound}){
      const f=mod(end-start,counts),r=f-counts,selected=arc(start,end,counts);
      const reason=selected===null?'恰好相隔半圈，两条弧等长，检查采样约束与外部方向信号。'
        :bound?'没有运动上界，两个端点不能确定走了哪条弧，也可能多绕了整圈。'
        :'转角严格小于 4096 格，只有 '+signed(selected)+' 格符合。'+(selected===0?'净位移为零，途中仍可能往返。':'');
      // 两条线只展示两个可能的弧程，不把插值称为采样轨迹。
      const rows=series(9,i=>[i*12.5,f*i/8,r*i/8,mod(start+f*i/8,counts),mod(start+r*i/8,counts)]);
      return {columns:['弧程 / %','正向位移 / 格','反向位移 / 格','正向刻度','反向刻度'],rows,
        lines:[line('沿正向',rows.map(x=>x[1])),line('沿反向',rows.map(x=>x[2]))],
        unit:'格',mark:8,verdict:start+' → '+end+' 格。'+reason,
        explain:'直接相减为 '+signed(end-start)+' 格。把圆周沿起点摊开，朝增加方向走 '+f+' 格，反向可走 '+(-r)+' 格。两个终点在圆盘上重合。图中等分的是候选路程，只有起点与终点来自采样。'+(f===0?'同一点还可能对应整圈运动。':'')};
    },
    terms:[['模数','圆盘每转一圈重复一次的格数。','8192 格/圈时，第 8192 格与第 0 格重合。','最高读数 8191 是最后一格的编号，拿它当模数会少一格。']],
    principle:'设 M 为每圈格数，a、b 是 0 到 M−1 的计数。正向距离 f 是 b−a 除以 M 的非负余数。反向位移为 f−M。若最高速度为 R 转/分，有效点实际相隔 Δt 秒，则 R×Δt/60 必须小于 0.5 圈，才有资格选短弧。相差恰好半圈与此前提冲突，记录歧义并复查采样。',
    code:'def displacement(a, b, M, bounded):\n    f = (b - a) % M  # Python 保证这里余数非负\n    if not bounded or 2 * f == M:\n        return None\n    return f if 2 * f < M else f - M',
    trap:'把差归一化到左闭右开区间会让正负半圈都变成负半圈。先单独检查平局。',
    practice:'交换起点和终点，看两条候选弧如何互换。再把终点放到正对面，撤去速度上界。分别写下哪些情况能交付有符号增量。',
    next:'把方向与有效标志一同送进差分窗口。窗口拉长或漏采后，需要按新的实际跨度复核半圈条件。',
    variant(track,n){
      const m=[1024,4096,2048,16384][n%4],a=mod(m-4-17*n,m);
      if(track==='theory'){
        const d=(n%2?-1:1)*(9+mod(n*31,Math.floor(m/3))),b=mod(a+d,m),f=mod(b-a,m);
        return {prompt:'每圈 '+m+' 格。相邻两次读数从 '+a+' 变到 '+b+'，只知每拍转动严格小于半圈。按计数增加为正，给出两种距离中的正向候选和最终带符号结果。',
          fields:[num('沿正向到达的格数',f,'格','负的原始差要加一圈才是正向距离。'),num('取舍后的带符号净位移',d,'格','比较两条弧的绝对长度，再保留所选方向的符号。')],
          hint:'从起点出发一直增加刻度，数到终点。另一条弧比这个结果少整整一圈。',
          steps:['后值减前值为 '+(b-a)+' 格。','正向为 '+f+' 格，反向为 '+(f-m)+' 格。','半圈是 '+m/2+' 格，合格的是 '+signed(d)+' 格。'],
          remedial:'在 8 格圆盘上算 7 到 1 的两种走法，给每个结果写上方向。'};
      }
      const d=[m/2,7,-5,19,15,-12,18,-15][n%8],b=mod(a+d,m),
        dt=[2,10,3,6,12,4,3,14][n%8],r=[3000,3000,2000,1400,3600,1600,2700,2400][n%8];
      const reason=d===m/2?0:r*dt>=30000?1:2;
      return {prompt:'一圈 '+m+' 格，从 '+a+' 走到 '+b+'，最高转速 '+r+' 转/分，间隔 '+dt+' ms。接口规定，必须能保证每拍小于半圈且读数符合约束才输出方向。若两弧等长，优先报歧义。',
        fields:[sel('应输出', ['半圈歧义','约束未满足','正向','反向'],reason===2?(d>0?2:3):reason,'先看两条弧是否等长，再查速度上界。'),
          sel('最直接的依据',['两种方向各走半圈均到达终点','最大可能转角已达半圈或更多','运动上界排除了长弧'],reason,'把最高转速乘实际间隔，化成圈数后与 0.5 比较。')],
        hint:'半圈平局与采样频率不够是两个不同的拒绝理由。',
        steps:['两条弧分别为 '+mod(b-a,m)+' 格和 '+(mod(b-a,m)-m)+' 格。','最高速度每秒约 '+round(r/60)+' 圈，间隔内至多转 '+r*dt/60000+' 圈。',reason===0?'出现同距且违反运动上界，拒绝判向。':reason===1?'不满足接口所要求的严格上界，需更密采样或额外方向依据。':'长弧被排除，取 '+signed(d)+' 格。'],
        remedial:'先求 3000 转/分时走半圈需要几毫秒，再逐行比较间隔。'};
    }
  };

  // 位置每 period 拍才跳一格，模拟慢速、固定相位的理想量化器；起始刻度靠近过零处。
  const sample=(k,period)=>mod(counts-2+Math.floor(k/period),counts);
  function estimate(i,period,span){
    if(i<span)return null;
    return rpm(arc(sample(i-span,period),sample(i,period),counts),250*span);
  }
  lessons['6-2']={
    dayBrief: {
      scene: "控制器每 250 μs 读取一次每圈 8192 格的编码器。轴从 8190 格开始匀速正转，每隔 4 次采样才跨过一格，格内移动时读数不变。",
      answer: "先修正跨零的计数差。已知两次读数间转动不到半圈，从 8191 格到 0 格，位移为 0 − 8191 + 8192 = +1 格。",
      expected: "轴匀速时每 1 ms 走一格。分别用最近 1 个和 4 个采样间隔的位移除以时间，检查哪种算法每次都能给出相同的转速。",
      reason: "相邻两次读数相差 0 或 1 格，转速在 0 与 29.2969 转/分之间跳变。每 4 段恰好走 1 格，所以满窗后恒为 60 ÷ (8192 × 0.001) ≈ 7.3242 转/分。",
      verify: "只把位置更新改为每 3 拍加一格。4 段窗口有时跨一格，有时跨两格。核对 1500 μs 那一行，转速应从 7.3242 升至 14.6484 转/分。"
    },
    skill:'velocity-quantization',name:'量化与差分窗口',
    question:'匀速时速度为何在零和大数之间跳？',
    scene:'沿用过零计数表，控制器每 250 μs 读一次，每圈 8192 格。合成匀速轨迹从 8190 格开始，每 4 个采样间隔跨一格。位置在两次跨格之间保持原读数。比较同一行结束的两个窗口。',
    goal:'由真实端点计算两种窗口的速度，换更新节奏后找出波动与等待的取舍。',
    recall:'从 8191 格走到 0 格时，开始做除法前先要修正哪一项？',
    prediction:'把窗口从 1 个间隔改为 4 个，从首个满窗开始，哪条速度曲线会一直保持同一个值？',
    options:['相邻差分','四间隔差分','两条都保持','两条都跳动'],
    controls:[range('period','位置每隔几拍加一格','拍',2,8,4),range('span','差分窗口','间隔',1,8,4)],
    fault:{period:3},
    run({period,span}){
      const one=series(17,i=>estimate(i,period,1)),long=series(17,i=>estimate(i,period,span));
      const rows=long.map((v,i)=>[i*250,sample(i,period),one[i]??'—',i<span?'—':(i-span)*250,
        i<span?'—':sample(i-span,period),v??'窗口未满']);
      const first=span, jump=long.findIndex((v,i)=>i>span&&v!==long[first]);
      const values=long.slice(span),p=rpm(1,period*250);
      return {columns:['结束 / μs','终点 / 格','相邻 / 转每分','窗口起点 / μs','起点 / 格','窗口 / 转每分'],rows,
        lines:[line('相邻差分',one),line('跨 '+span+' 段',long)],unit:'转/分',mark:jump<0?first:jump,
        verdict:'输入平均 '+p+' 转/分。跨 '+span+' 段后，输出范围 '+Math.min(...values)+' 到 '+Math.max(...values)+' 转/分。'+
          (jump<0?'每次窗口刚好覆盖完整的更新周期。':'第一次相对首个满窗变值在 '+jump*250+' μs。'),
        explain:'首窗从 0 到 '+span*250+' μs，首尾为 8190 和 '+sample(first,period)+' 格。解开回绕，共 '+Math.floor(span/period)+' 格，算得 '+long[first]+' 转/分。每 '+period*250+' μs 加一格，窗口每增加 1 段，首次有效输出就多等 250 μs。'+
          (jump<0?'改动加格节奏，再检查等长窗口里有几次更新。':'数一数窗口覆盖的跳格边沿。两个相邻窗口可能相差整整一格。')};
    },
    terms:[['差分窗口','用哪两个采样点之间的行程除以经过的时间。','5 个等间隔点跨 4 段，间隔 250 μs 时共 1 ms。','按 5×250 μs 做分母，会把同一段速度低估 20%。'],
      ['量化','传感器只报告有限格数，格内的微小位移看不见。','每圈 8192 格，一格约为 0.044°。','连续两拍没跳格，不能据此排除格内运动。']],
    principle:'M 是每圈格数，Δc 是带符号的净位移，Δt 是两点实际相隔的微秒数，必须为正。Δc/M 给出圈数，除以 Δt/1000000 秒，再乘 60 得转/分。先确保整窗未跨半圈，或逐拍解开后再相加。仅在位置更新周期固定且步幅恒定时，整周期窗口才消除这里的跳动。',
    code:'def speed_us(dc, dt_us, M=8192):\n    if dc is None or dt_us <= 0:\n        return None\n    return 60_000_000 * dc / (M * dt_us)',
    trap:'曲线变平可能只是窗口恰好对齐了更新节奏。增大窗长还会让变速时混入更多旧样本。',
    practice:'先逐拍读 750、1000、1250 μs 三行。把跳格周期改为 3 拍，只改窗长，找到既能消除波动又最早出结果的选择。',
    next:'把同一对窗口带到第 5 课，换成速度突变的轨迹，再测完全跟上的时刻。',
    variant(track,n){
      const k=3+n%6,t=[100,125,200,250,400][n%5],m=[1024,2048,4096,8192][n%4];
      if(track==='theory'){
        const width=k+(n%3)-1,end=2*k+(n%2),start=end-width;
        const dc=Math.floor(end/k)-Math.floor(start/k),dt=width*t,v=round(60000000*dc/(m*dt),2);
        return {prompt:'每圈 '+m+' 格，0 拍从 0 格出发，每 '+k+' 拍增加 1 格，读数在整倍数拍立即更新。每拍间隔 '+t+' μs。按第 '+start+' 到第 '+end+' 拍的读数计算，速度保留两位小数。',
          fields:[num('窗口经过时间',dt,'μs','相减得到间隔数，端点不要多算一次。'),num('窗口净位移',dc,'格','分别找起止两拍各有几次更新，再相减。'),num('估计速度',v,'转/分','微秒化成秒，格数化成圈数，结果保留两位小数。',0.000001)],
          hint:'第 i 拍的位置是 i 除以更新拍数的整数部分。先求两端位置，不要把均速直接填上去。',
          steps:['共 '+width+' 段，经过 '+dt+' μs。','起点 '+Math.floor(start/k)+' 格，终点 '+Math.floor(end/k)+' 格，净走 '+dc+' 格。','60000000 × '+dc+' ÷ ('+m+' × '+dt+') ≈ '+round(v,2)+' 转/分。'],
          remedial:'画 0、1、2、3 四个时刻，标出包含了几个间隔。'};
      }
      const budget=(k+[0,-1,2,1][n%4])*t;
      return {prompt:'每 '+t+' μs 采一帧，固定每 '+k+' 个间隔前进一格。要让持续匀速时每个满窗的格数都相同，且第一帧到首次估速最多等 '+budget+' μs。只考虑整数间隔的滑动差分。',
        fields:[num('完全消除这种跳动的最短窗口',k,'间隔','找一个无论起点在哪都只覆盖一次更新的窗口。'),
          sel('在首报预算内',['有可用窗口','没有可用窗口'],budget>=k*t?0:1,'首次输出需先攒满窗口，比较窗长乘采样周期与首报时限。'),
          sel('成立依据',['等长窗口每次刚好覆盖一次跳格','窗口必须含奇数个读数','只要增加窗口就一定稳定'],0,'若窗口移动一拍，留意进出窗口的更新边沿。')],
        hint:'检查跳格前一拍结束、刚跳格就结束的两扇窗，比较它们跨了几格。',
        steps:['短于 '+k+' 段的窗能完全落在两个边沿之间。','跨 '+k+' 段恰好含一次更新。','最早要等 '+k*t+' μs，'+(budget>=k*t?'满足':'超出')+'时限。'],
        remedial:'先按 00112233 的序列，列出相邻差和隔两段的差。'};
    }
  };

  lessons['6-3']={
    dayBrief: {
      scene: "上位机每 1 ms 采一对角度传感器电压。余弦通道中心 1.6 V、幅度 1.2 V，正弦通道中心 1.7 V、幅度 0.8 V，转轴从 358° 起每次前进 1°。",
      answer: "两路电压都等于各自的中心值，减去中心后横、纵坐标均为 0。指针没有长度，无法判断象限，应标记角度无效并保留上次有效方向。",
      expected: "连续记录 4 次采样，检查上位机能否保留跨零时的转动方向。轴每毫秒正转 1°，连续位置也应每毫秒增加 1°。",
      reason: "校正电压后求出的单圈角依次为 358°、359°、0°、1°。从 359° 到 0° 的最短角差是 +1°，连续角因此依次为 358°、359°、360°、361°。",
      verify: "只在 2 ms 时让两路电压同时回到中心值。该点应无效。1 ms 到 3 ms 最多转 2°，仍小于半圈，可从 359° 续算至 361°。"
    },
    skill:'phase-validity',name:'角度展开与无效向量',
    question:'单圈角怎样累积为连续角？',
    scene:'第 5 周标定的两路电压对应横、纵坐标。模拟余弦通道中心 1.6 V、幅度 1.2 V，正弦通道中心 1.7 V、幅度 0.8 V。每毫秒采一点，从 358° 起每拍增加 1°。要让上位机记录跨过零点后的连续位置。',
    goal:'从校正坐标恢复方向，在出现无效点时决定是否还能接上原轨迹。',
    recall:'一对电压都落在各自的中心点时，校正后的指针能指向哪个象限？',
    prediction:'从第 0 拍到第 3 拍，一直正转且没有故障。连续角最后应是多少？',
    options:['1°','361°','−359°','无效'],
    controls:[range('start','起始角','°',0,359,358),range('step','每拍有符号转角','°',-90,90,1),
      choice('zeroAt','将两通道置于中心',['不注入','第 1 拍','第 2 拍','第 3 拍'])],
    fault:{zeroAt:2},
    run({start,step,zeroAt}){
      const wrapped=[],continuous=[];
      let history=start,last=0,total=start,cut=false;
      const rows=series(4,i=>{
        const phi=(start+i*step)*Math.PI/180,bad=zeroAt!==0&&i===zeroAt;
        const u=1.6+1.2*(bad?0:Math.cos(phi)),v=1.7+0.8*(bad?0:Math.sin(phi));
        const x=(u-1.6)/1.2,y=(v-1.7)/0.8;
        const angle=Math.hypot(x,y)===0?null:mod(round(Math.atan2(y,x)*180/Math.PI,7),360);
        if(angle!==null&&!cut){
          const diff=arc(history,angle,360);
          // 本课把已知的每拍位移绝对值当作上界。缺失区间整体也必须满足严格的半圈约束。
          if(diff===null||Math.abs(step)*(i-last)>=180)cut=true;
          else {total+=diff;history=angle;last=i}
        }
        wrapped.push(angle);continuous.push(angle===null||cut?null:total);
        return [i,round(u),round(v),round(x),round(y),angle??'无效',continuous[i]??(cut?'需重定位':'零向量')];
      });
      const cross=wrapped.findIndex((v,i)=>i>0&&v!==null&&wrapped[i-1]!==null&&Math.abs(v-wrapped[i-1])>180);
      return {columns:['t / ms','余弦 / V','正弦 / V','横坐标','纵坐标','单圈 / °','连续 / °'],rows,
        aux:{title:'先看指针的两根分量，失效时两者同时归零',unit:'归一化幅度',
          columns:['t / ms','校正余弦','校正正弦'],rows:rows.map(r=>[r[0],r[3],r[4]]),
          lines:[line('校正余弦',rows.map(r=>r[3])),line('校正正弦',rows.map(r=>r[4]))]},
        lines:[line('单圈角',wrapped),line('连续角',continuous)],unit:'°',mark:zeroAt||(cross<0?3:cross),
        verdict:(zeroAt?'第 '+zeroAt+' 拍没有方向。':'四拍坐标均有效。')+(cut?'缺口跨越的角度上界达到半圈，暂停累加，等待重新定位。':continuous[3]===null?'末拍不可交付。':'末拍连续角为 '+total+'°。'),
        explain:'首拍坐标约为 ('+rows[0][3]+', '+rows[0][4]+')，对应 '+start+'°。以它为锚点，只累加有效指针之间的有符号短弧。'+
          (zeroAt&&zeroAt<3?'跨过缺口的两拍合计上界为 '+2*Math.abs(step)+'°，'+(cut?'无法确认短弧。':'仍小于 180°，可从上个有效点续算。'):'有效相邻点转角的上界取 '+Math.abs(step)+'°。')};
    },
    terms:[['角度展开','每次累加相对上一有效方向的变化，保留越过零点的圈数。','单圈角 2° 反向走 5°，连续角到 −3°。','只有第一帧的单圈读数，无法得知上电前已经转过多少圈。'],
      ['零向量','校正后两个方向分量同时为零，指针长度为零。','本例两通道同时为 1.6 V 和 1.7 V 时没有方向。','余弦为零但正弦为正仍有方向，指向 90°。']],
    principle:'U、V 为两路电压。先各减去中心再除以正幅度，横坐标 x、纵坐标 y 无量纲，理想值在 −1 到 1 之间。用 atan2(y,x) 求方向，弧度乘 180/π 转为度，再归到 [0°,360°)。只在跨有效点的转角上界小于半圈时，取带符号的最短角差累加。例中只查严格零，实机需按噪声和最小可信幅度设置门限。',
    code:'from math import hypot, degrees, atan2\n\ndef angle(u, v):\n    x, y = (u-1.6)/1.2, (v-1.7)/0.8\n    if hypot(x,y) == 0:\n        return None  # 不更新历史角度\n    return degrees(atan2(y,x)) % 360',
    trap:'某些库给 atan2(0,0) 一个可打印数字。若把该数字写成新角度，就会制造一个不存在的位移。',
    practice:'起点改为 1°，每拍改为 −1°，中间插一个零向量。先找上一有效方向，再把每拍转角幅度加到 90°，核对恢复条件。',
    next:'把角度有效标记、原始采样时刻和连续角一起存下。跨过坏点时，下一课需要用两次有效采样的真实间隔。',
    variant(track,n){
      if(track==='theory'){
        const offset=3+n%40,dir=n%2?-1:1,first=dir>0?360-offset:offset;
        const change=dir*(offset+7+n%91),last=first+change,wrapped=mod(last,360);
        return {prompt:'单圈量程为 [0°,360°)。已知连续角从 '+first+'° 起，下一拍读 '+wrapped+'°，两拍之间转动小于半圈。',
          fields:[num('带符号变化量',change,'°','先算两次单圈读数之差，必要时补回或扣掉一圈。'),num('新连续角',last,'°','把短弧加在旧连续角上，最终结果保留圈数。')],
          hint:'用读数差以及相差一整圈的候选量比较绝对值。',
          steps:['直接差为 '+(wrapped-first)+'°。','短弧是 '+signed(change)+'°。','从 '+first+'° 沿此弧到 '+last+'°。'],
          remedial:'在纸上展开 −10° 到 10°，把 −4° 对应的单圈值写在刻度下。'};
      }
      const last=350-n%50,now=mod(last+24,360),bound=[50,90,105,20,85,65,95,120][n%8];
      return {prompt:'上次有效连续角 '+last+'°。下一拍校正坐标 (0,0)，再下一拍单圈读 '+now+'°。每拍最多走 '+bound+'°，只能按“跨有效点总上界严格小于半圈”这条规则续算。',
        fields:[sel('遇到 (0,0) 时',['报无效并保留上次有效点','按零度更新','沿用旧角并标实测有效'],0,'必须先检查指针长度。'),
          num('两次有效点间转动上界',2*bound,'°','中间坏了一拍，实际跨两个间隔。'),
          sel('能否沿原轨迹续算',['能','需重定位'],2*bound<180?0:1,'按总上界检查，恰好半圈也不满足严格小于。')],
        hint:'跳过一行记录，并不会让两点间经过的时间缩短。',
        steps:['零向量没有方向，历史停在 '+last+'°。','两拍最多转 '+2*bound+'°。',2*bound<180?'满足上界，沿正向 24° 续到 '+(last+24)+'°。':'按指定保守规则暂停累加，先恢复方向或圈数锚点。'],
        remedial:'设每拍最大转角为 60°，分别试缺一拍、缺两拍。哪一种恰好达到半圈？'};
    }
  };
  lessons['6-4']={
    dayBrief: {
      scene: "编码器每圈 8192 格，采样时刻为 0、1、3、4 ms，位置依次为 0、1、2、3 格。测速程序每 1 ms 运行一次，采样时钟没有回绕。",
      answer: "用上一次有效位置和本次有效位置各自的采样时刻。若 1 ms 与 3 ms 的位置有效、2 ms 的角度无效，位移就要除以完整的 2 ms。",
      expected: "比较控制器按固定 1 ms 计算的转速与按实际采样间隔计算的转速。重点核对从 1 格到 2 格这段行程的起止时刻。",
      reason: "第一段 1 ms 走 1 格，转速约为 7.3242 转/分。第二段同样走 1 格，却用了 2 ms，转速只有 3.6621 转/分。固定除以 1 ms 会高估一倍。",
      verify: "只把末段时长从 1000 μs 改成 0 μs。最后两帧的采样时刻都为 3 ms，分母为零，应拒绝计算并保留上一有效点，不能报告静止。"
    },
    skill:'velocity-timebase',name:'时间戳与速度有效性',
    question:'位置差相同，速度一定相同吗？',
    scene:'从第 3 课改为读取带采样时间戳的整数计数，每圈 8192 格。计时器在这一小段不回绕，位置间隔都小于半圈。程序按 1 ms 节拍运行，但两帧采样未必真的隔了 1 ms。',
    goal:'按实际间隔测速，区分零净位移、时间异常与没有可用历史。',
    recall:'中间一帧没有有效角度，下一次求速度应当配哪两个时刻？',
    prediction:'0、1、3、4 ms 分别读到 0、1、2、3 格。第 2 段与第 1 段的平均速度有什么关系？',
    options:['一样','变为一半','变为两倍','无法计算'],
    controls:[range('dt','第二段时长','μs',250,4000,2000),range('last','末段时长','μs',-250,3000,1000),range('delta','每段有符号位移','格',-5,5,1)],
    fault:{last:0},
    run({dt,last,delta}){
      const intervals=[0,1000,dt,last],fixed=[null],actual=[null];let t=0;
      const rows=intervals.map((us,i)=>{
        t+=us;
        if(i){fixed.push(rpm(delta,1000));actual.push(rpm(delta,us))}
        return [i,t,mod(i*delta,counts),i?us:'—',fixed[i]??'—',actual[i]??'—',
          !i?'建立历史':us===0?'重复时间':us<0?'时间倒退':delta?'有效':'净位移零'];
      });
      return {columns:['采样序号','时刻 / μs','位置 / 格','间隔 / μs','固定周期 / 转每分','实际周期 / 转每分','状态'],rows,
        aux:{title:'沿采样时间轴看同一组计数增量',unit:'格',columns:['采样时刻 / μs','累计位移 / 格'],
          rows:rows.map((r,i)=>[r[1],i*delta]),lines:[line('从首帧起的位移',rows.map((_,i)=>i*delta))]},
        lines:[line('固定 1 ms',fixed),line('实时间隔',actual)],unit:'转/分',
        mark:last<=0?3:fixed.findIndex((x,i)=>x!==actual[i]),
        verdict:'第二段平均 '+actual[2]+' 转/分。末段'+(last>0?'为 '+actual[3]+' 转/分。':last===0?'时间重复，拒绝本次计算。':'时间倒退，检查顺序或时钟。'),
        explain:'第二段从 1000 到 '+(1000+dt)+' μs，实际经过 '+dt+' μs。60000000 × ('+delta+') ÷ (8192 × '+dt+') ≈ '+actual[2]+' 转/分。末段 Δt 为 '+last+' μs，'+
          (last<=0?'时间没有前进，保留上一有效历史，当前输出无效。':delta===0?'经过了有效时间，净位移为零。仍不能据此证明轴从未运动。':'用末段自己的时间差重新做除法。')};
    },
    terms:[['采样时间戳','记录传感器在什么时候取到这个位置。','两点在 1 ms 和 3 ms 采下，间隔为 2 ms。','若在 4 ms 和 5 ms 收到这两帧，收包间隔只有 1 ms，夹带了等待时间的变化。']],
    principle:'设同一时钟的前后采样时刻为 t₀、t₁，单位 μs。Δt=t₁−t₀，必须严格为正。设 Δc 为同一对有效点的带符号位移，单位格。速度等于 60000000×Δc/(8192×Δt) 转/分。首次采样只建立历史，时间异常的行不参与下一次差分。真实计时器可能回绕，第 7 周再单独验证。',
    code:'def update(previous, sample):\n    if previous is None:\n        return sample, None\n    t, count = sample\n    dt = t - previous[0]\n    if dt <= 0:\n        return previous, None\n    dc = displacement(previous[1], count, 8192, True)\n    return sample, speed_us(dc, dt)',
    trap:'只查位移会把两个同一时刻的相同读数报告成零速度。先检查时间，再解释零位移。',
    practice:'把末段拉到 0 μs，随后把每段位移调成 0。保持位移不动，让末段时间恢复前进，核对状态和速度栏一同变化。',
    next:'把时间异常作为单独的测试向量，周末检查长窗口会不会把内部重复时间掩盖掉。',
    variant(track,n){
      const dt=[750,1500,2000,1250,500][n%5],dc=(1+n%7)*(n%2?-1:1),t0=500+n*11;
      if(track==='theory'){
        const wait=100+n%8*50,estimate=round(60000000*dc/(counts*dt),2);
        return {prompt:'每圈 8192 格，净位移 '+signed(dc)+' 格。两次采样时刻分别为 '+t0+'、'+(t0+dt)+' μs，接收时刻为 '+(t0+60)+'、'+(t0+dt+60+wait)+' μs。均来自同一时钟。用采样时刻求平均速度，保留两位小数。',
          fields:[num('应使用的时间差',dt,'μs','不把传输等待算入轴的采样间隔。'),num('有符号平均速度',estimate,'转/分','位移与时间使用同一对采样，注意方向，结果保留两位小数。',0.000001)],
          hint:'先只圈出两个采样时刻，将两个接收时刻遮住。',
          steps:['采样相隔 '+dt+' μs。','接收相隔 '+(dt+wait)+' μs，两次等待相差 '+wait+' μs。','60000000 × ('+dc+') ÷ (8192 × '+dt+') ≈ '+round(estimate,2)+' 转/分。'],
          remedial:'同一组位置从相隔 1 ms 改为 2 ms，算两次速度的比值。'};
      }
      const interval=[0,dt,-100,dt][n%4],inc=n%3?0:dc;
      const invalid=interval<=0;
      return {prompt:'上次有效采样为 '+t0+' μs、100 格，新采样为 '+(t0+interval)+' μs、'+(100+inc)+' 格。同一时钟，无回绕，跨度不到半圈。时间异常不推进历史。',
        fields:[sel('本次分类',['时间异常','有效，净位移为零','有效，有位移'],invalid?0:inc===0?1:2,'先检查时间差，再检查位移。'),
          num('下一次使用的历史采样时刻',invalid?t0:t0+interval,'μs','拒绝时不能把异常点写成新的历史。')],
        hint:'检查新点的时间是否严格大于上次有效点。时间没前进时，位移为零也不能相除。',
        steps:['时间差 '+interval+' μs，净位移 '+inc+' 格。',invalid?'分母不满足严格为正。':inc?'两点可求有符号速度。':'有效时间内测得零净位移。','下一次从 '+(invalid?t0:t0+interval)+' μs 的位置接着算。'],
        remedial:'两帧位置相同。先令两次采样相隔 1 ms，再令间隔为 0，分别写出分母。'};
    }
  };

  lessons['6-5']={
    dayBrief: {
      scene: "关节控制器每 1 ms 读一次位置，用最近 4 个间隔的平均速度跟踪转轴。采完 8 ms 的位置后，转轴立即从每毫秒走 1 格变成走 4 格。",
      answer: "窗口向前移动一个采样间隔，移出最早一段，加入最新一段，仍保留 3 段旧行程。画出 4 段行程需要 5 个采样点。",
      expected: "关节要求变速后 4 ms 内完全跟上，允许恰好达到时限，暂不计传输和运算耗时。分别记录速度首次变化和稳定在 4 格/ms 的时刻。",
      reason: "9 ms 时，窗口内有 3 段各走 1 格，另有 1 段走 4 格。共走 7 格，平均速度为 1.75 格/ms。到 12 ms 才全部换成新行程，耗时 4 ms，恰好达标。",
      verify: "只把窗口从 4 段改成 6 段。首次变化仍在 9 ms，完全跟上推迟到 14 ms，响应耗时 6 ms，比允许的 4 ms 多了 2 ms。"
    },
    skill:'velocity-window-budget',name:'跟踪预算与选窗',
    question:'最稳的速度曲线追得上加速吗？',
    scene:'第 2 课的窗口在匀速时很平稳。现在时间戳严格每毫秒前进一次。采完 8 ms 那一帧立即变速，每毫秒从走 1 格变为走 4 格。关节控制要求变速后 4 ms 内完全跟上，等于时限可接受。',
    goal:'区分首次变化与完全跟上，按响应预算选出可用的最长窗口。',
    recall:'一个跨四个间隔的窗口，滑动一拍会保留多少个旧间隔？',
    prediction:'用四间隔平均速度，在 9 ms 读到第一段新行程。输出会是多少格/毫秒？',
    options:['1','1.75','2.5','4'],
    controls:[range('span','差分窗口','间隔',1,8,4),range('newRate','变速后速度','格/ms',2,8,4),range('budget','完全跟踪时限','ms',1,8,4)],
    fault:{span:6},
    run({span,newRate,budget}){
      const pos=series(17,i=>i<=8?i:8+(i-8)*newRate);
      const one=pos.map((x,i)=>i?x-pos[i-1]:null),long=pos.map((x,i)=>i<span?null:(x-pos[i-span])/span);
      const hit=long.findIndex((v,i)=>i>8&&v===newRate);
      const rows=pos.map((x,i)=>[i,x,one[i]??'—',i<span?'—':x-pos[i-span],long[i]===null?'预热':round(long[i]),
        i===8?'开始变速':i===hit?'完全跟上':i===9?'首次变化':i===8+budget?'到达时限':'—']);
      return {columns:['t / ms','位置 / 格','相邻 / 格每毫秒','窗口位移 / 格','窗口速度 / 格每毫秒','事件'],rows,
        lines:[line('相邻差分',one),line('跨 '+span+' 段',long)],unit:'格/ms',mark:hit,deadline:8+budget,
        verdict:'9 ms 首次变化，'+hit+' ms 完全跟上。响应耗时 '+(hit-8)+' ms，'+(hit-8<=budget?'满足':'超过')+' '+budget+' ms 限制。',
        explain:'9 ms 的窗口里保留 '+(span-1)+' 段旧行程，加入一段 '+newRate+' 格的新行程。合计 '+(span-1+newRate)+' 格，除以 '+span+' ms 得 '+round(long[9])+' 格/ms。第 '+span+' 段新行程进入时，窗口才全部换新。'};
    },
    terms:[['完全跟踪时间','从真实速度发生跳变，到报告值首次等于并持续保持新速度所需的时间。','从 8 ms 发出变化，到 10 ms 完全跟上，耗时 2 ms。','曲线刚开始抬头，只说明看到了一部分新行程。']],
    principle:'每隔 T 毫秒采一次，差分跨度 N 为正整数。变速前后为 v₀、v₁ 格/ms，窗口已满。新行程进入 j 段后，输出为 [(N−j)v₀+jv₁]/N，其中 0≤j≤N。首次变化耗时 T，完全跟上耗时 NT。若已有处理开销 L，必须满足 NT+L≤总时限。本例无额外开销，速度恰好在采样边界跳变。',
    code:'def longest_window(budget_us, cost_us, period_us):\n    if period_us <= 0:\n        return None\n    n = (budget_us - cost_us) // period_us\n    return n if n >= 1 else None',
    trap:'四个间隔要用五个端点。变速从旧样本刚采完时开始，到第一个新样本已经过了一拍，不能把首次响应的时间当作零。',
    practice:'只改跟踪时限为 3 ms。在 1、3、4 段中选择刚好不超时的最长窗，再回第 2 课检查它能不能消除每四拍才更新一次的跳动。',
    next:'在同一条轨迹上把加速换成反转。方向判对的时间可能早于数值完全跟上的时间，两项分别登记。',
    variant(track,n){
      const width=3+n%6,old=1+n%3,now=old+2+n%5,period=[250,500,750,1000][n%4];
      if(track==='theory'){
        const k=1+n%(width-1),distance=(width-k)*old+k*now;
        return {prompt:'每 '+period+' μs 采一点，窗口跨 '+width+' 个间隔且已经填满。刚采完一帧时，每段位移从 '+old+' 格突变到 '+now+' 格。之后第 '+k+' 个新间隔刚结束。',
          fields:[num('此时窗口内总位移',distance,'格','总段数固定，已有的新段要从旧段数量中扣除。'),num('还需多久完全跟上',(width-k)*period,'μs','问的是剩余时间，已走完的新段不再计入。')],
          hint:'把旧段和新段分别画成空格与实格，两种格子合起来等于窗长。',
          steps:['旧段剩 '+(width-k)+' 个，新段已有 '+k+' 个。','累计 '+(width-k)+' × '+old+' + '+k+' × '+now+' = '+distance+' 格。','再换 '+(width-k)+' 段，需要 '+(width-k)*period+' μs。'],
          remedial:'画三个间隔，旧段走 1 格，新段走 2 格，只替换一段后重新数总格数。'};
      }
      const cost=(n%4+1)*60,budget=cost+(n%10)*period+((n%3)*100);
      const count=Math.floor((budget-cost)/period),candidates=[1,2,4,8],best=candidates.filter(x=>x<=count).pop();
      return {prompt:'可选窗口跨 1、2、4、8 段。采样间隔 '+period+' μs，处理和传输合计 '+cost+' μs。变化刚好发生在采样后，要求 '+budget+' μs 内完全跟上并送达，允许相等。满足时限的方案中优先最长窗。',
        fields:[num('差分可占用的时间',budget-cost,'μs','先从总时限里扣掉已有开销。'),
          sel('选择窗口',['全部不满足','1 段','2 段','4 段','8 段'],candidates.indexOf(best)+1,'按整数间隔向下取整，再从给定集合选。')],
        hint:'验收的是全部跟上，混合窗口首次变化的时刻不够。',
        steps:['可用 '+(budget-cost)+' μs。','最多容纳 '+count+' 个完整间隔。',best?'选 '+best+' 段，包括已有开销共 '+(best*period+cost)+' μs。':'连相邻差分的首次有效值都来不及。'],
        remedial:'若总时限只有一拍，处理还需 1 μs，相邻差分能否按时送达？'};
    }
  };

  // 盲测的测量通道只取到合成计数与时间。真值在估算结束后才参与评分。
  // 拒绝重复时间，不让错误行覆盖之前的参考点。窗口跨度按有效间隔数计算。
  function replay(span,faultMode,reveal){
    const duplicate=faultMode===1||faultMode===3,freeze=faultMode>=2;
    const valid=[],one=[],long=[],truth=[],rows=[];
    const direction=values=>values.findIndex((v,i)=>i>8&&v!==null&&v<0);
    const errors=[[],[]],reverseCounts=[0,0];
    for(let i=0;i<=16;i++){
      const t=duplicate&&i===9?8:i;
      const v=i<=8?2:-2;
      const location=counts-6+2*Math.min(i,8)-2*Math.max(i-8,0);
      const count=freeze&&i>8?10:mod(location,counts);
      const rejected=valid.length&&t<=valid.at(-1).t;
      const measure=(width,channel)=>{
        if(rejected||valid.length<width)return null;
        const previous=valid.at(-width),delta=arc(previous.count,count,counts);
        if(delta===null)return null;
        const speed=delta/(t-previous.t);
        if(i<=8||previous.i>=8)errors[channel].push(Math.abs(speed-v));
        if(previous.i>=8)reverseCounts[channel]++;
        return round(speed);
      };
      one.push(measure(1,0));long.push(measure(span,1));truth.push(i?v:null);
      if(!rejected)valid.push({i,t,count});
      rows.push([i,t,count,one[i]??'—',long[i]??'—',
        rejected?'时间重复，拒绝':!i?'建立历史':long[i]===null?'长窗预热':one[i]===0?'读数未变':'有效',
        ...(reveal?[truth[i]??'—']:[])]);
    }
    const lag=values=>direction(values)<0?'观察期未报负':(direction(values)-8)+' ms';
    const stats=errors.map((list,k)=>{
      if(!list.length)return '无满窗';
      return round(list.reduce((s,x)=>s+x,0)/list.length)+' 格/ms（'+list.length+' 窗，'+
        (reverseCounts[k]?'其中反转后 '+reverseCounts[k]+' 窗':'反转后缺有效满窗，误差待验证')+'）';
    });
    const first=direction(long);
    return {columns:['帧号','记录时刻 / ms','位置 / 格','相邻差分','跨窗差分','状态',...(reveal?['参考速度']:[])],
      rows,unit:'格/ms',mark:duplicate?9:first<0?9:first,
      lines:[line('相邻',one),line('跨 '+span+' 段',long),...(reveal?[line('合成真值',truth)]:[])],
      verdict:'以 8 ms 为换向指令时刻。相邻窗首次报负延迟 '+lag(one)+'，跨 '+span+' 段窗为 '+lag(long)+'。时间异常 '+(duplicate?1:0)+' 帧。'+
        (reveal?'两种窗的匀速段平均绝对误差依次为 '+stats.join('、')+'。':'揭晓前只能比较报告，不能确认实际运动。'),
      explain:(duplicate?'第 9 帧时间仍为 8 ms，拒收，下一帧从第 8 帧继续。':'第 9 帧时间前进 1 ms，')+
        (freeze?'后续位置留在 10 格。只有位置和时钟，无法区分冻结与真实停转，需查更新序号与独立位置记录。':
          '第 '+(duplicate?10:9)+' 帧相邻估算是 '+one[duplicate?10:9]+' 格/ms。长窗会保留旧方向的位移，首次负值出现在第 '+first+' 帧。')+
        (reveal?'参考轨迹在 8 ms 后由 +2 改为 −2 格/ms。只在起止点同属一个匀速段的有效窗口统计误差。':'先记录首个负值、缺失行和疑点，再打开参考轨迹。')};
  }
  lessons['6-6']={
    dayBrief: {
      scene: "模拟台架每 1 ms 读取一次每圈 8192 格的编码器。轴从 8186 格起每毫秒前进 2 格。台架在 8 ms 采完位置后发出等速反转指令，先隐藏参考轨迹。",
      answer: "窗口内净位移为零，不能证明轴已停转。例如先前进 2 格再后退 2 格，起点和终点重合，但两段行程中轴都在转动。",
      expected: "从 8 ms 发出指令开始计时，对比相邻两帧和跨 4 段的窗口首次报告负速度的延迟。先记下两项结果，再用独立参考轨迹核对实际换向时刻。",
      reason: "相邻窗在 9 ms 首次报负，延迟 1 ms。4 段窗在 10 ms 两正两反相抵，11 ms 净位移为 2 − 3 × 2 = −4 格。长窗延迟 3 ms，比相邻窗慢 2 ms。",
      verify: "只让第 9 帧重复第 8 帧的时间戳。第 9 帧应被拒绝，相邻窗首次报负推迟至 10 ms，4 段窗仍在 11 ms 首次报负。"
    },
    skill:'velocity-blind-replay',name:'反转盲测与故障定位',
    question:'反转后几拍才能可靠判对方向？',
    scene:'沿用每圈 8192 格的编码器。合成台架每 1 ms 采一帧，正向行程从 8186 格起，每拍 2 格。在 8 ms 采完样后下发等速反向指令。先按短窗与长窗各报一次反转时刻，参考轨迹暂时隐藏。不要从下发指令推定轴已执行。',
    goal:'交付正反转、过零和变速对照表，列出方向延迟、匀速误差、无效行与待补证据。',
    recall:'加速时首次变化和完全跟上是两件事。把新行程改成反向时，窗口净位移为零能证明停转吗？',
    prediction:'假如指令立即执行，满窗跨四段。哪一帧会第一次报告严格负的速度？',
    options:['第 9 帧','第 10 帧','第 11 帧','第 12 帧'],
    controls:[range('span','长窗口','间隔',2,8,4),
      choice('faultMode','故障注入',['不注入','第 9 帧重复时刻','反转后位置冻结','重复时刻且位置冻结']),
      choice('reveal','独立参考',['隐藏真值','揭晓并计算误差'])],
    fault:{faultMode:1},
    run({span,faultMode,reveal}){return replay(span,faultMode,reveal)},
    terms:[['盲测','先定算法和判据，再对未参与调参的一批轨迹算分。','同一反转输入，比较首报负值的延迟，单位 ms。','看过真值后改窗长再挑最好的一段，只能记调参结果。'],
      ['方向抵消','同一窗口内前进和后退的净位移正好为零。','前进 2 格再后退 2 格，2 ms 内平均速度为 0 格/ms。','只看两端相同，不足以证明中间没有运动。']],
    principle:'用帧号对齐独立记录。设 t₀ 为换向时刻，t₋ 为第一个报告严格负速度的时刻，延迟为 t₋−t₀，单位 ms。没有负值时标记未检测。匀速误差只统计窗口完整且未跨换向边界的行，先把估计与真值相减取绝对值，再除以参与统计的窗口数。时间异常单列，预热不算丢帧。',
    code:'def first_reverse(records, change_ms):\n    for t, v in records:\n        if t > change_ms and v is not None and v < 0:\n            return t - change_ms\n    return None  # 观察期内未检出',
    trap:'时间戳还在前进，不代表位置通道也在更新。发送序号能帮助确认新旧数据，证明轴是否真的静止还要独立测量。',
    practice:'先锁定四间隔基线，保留未揭晓时的首负帧预测。揭晓后记录误差，分别插重复时刻和位置冻结，导出对照表并给无效行写明理由。',
    next:'第 7 周把过零、反向、重复时间与半圈样本固定成测试向量，逐拍核对 C 输出、有效标记和历史是否更新。',
    variant(track,n){
      const span=3+n%6,positive=1+n%3,negative=1+Math.floor(n/2)%4;
      const first=Math.floor(span*positive/(positive+negative))+1;
      if(track==='theory'){
        const net=k=>(span-k)*positive-k*negative;
        return {prompt:'已填满的窗口跨 '+span+' 段。变向前每毫秒前进 '+positive+' 格，变向后每毫秒后退 '+negative+' 格。间隔均为 1 ms，无故障。从切换瞬间开始计时。',
          fields:[num('首次报告负速度的延迟',first,'ms','净位移必须严格为负，零值不算反向。'),
            num('首次报负时窗口净位移',net(first),'格','用剩余正向段数乘旧步长，再减反向位移总量。')],
          hint:'每替换一段，窗口会少走一段正向位移，再多走一段反向位移。',
          steps:['窗口起初净走 '+span*positive+' 格。','每过 1 ms 净位移减少 '+(positive+negative)+' 格。','第 '+(first-1)+' 拍还剩 '+net(first-1)+' 格，第 '+first+' 拍变为 '+net(first)+' 格。'],
          remedial:'用四段各前进 1 格的窗口，逐个换成后退 1 格，列出经过 0、1、2、3 拍的净位移。'};
      }
      const duration=4+n%9,count=120+7*n,sequence=n%2===1;
      const reference=n%3,states=['没有独立的位置记录','独立高分辨率仪器全程测到正向运动','独立仪器全程未检出超过其分辨率的运动'];
      return {prompt:'连续 '+duration+' ms 每毫秒收到一帧，时间前进，位置始终为 '+count+' 格。采样序号'+(sequence?'逐帧递增':'也一直没变')+'。'+states[reference]+'。只讨论本次观测范围。',
        fields:[sel('能够交付的结论',['单靠本路无法确认停转','轴仍在动','独立仪器分辨率内未见运动'],reference,'把位置不变与有没有独立运动证据分开。'),
          sel('序号能提供的线索',['警惕重复发送旧样本','有新采样编号，仍须检查是否跨格'],sequence?1:0,'采样序号反映更新线索，不直接反映物理运动。')],
        hint:'一列查样本新旧，另一列查真实运动。分别回答这两件事。',
        steps:['该通道的净变化是 0 格。',sequence?'编号在变，仍可能发生格内运动。':'编号冻结，应核对新样本是否到达。',states[reference]+'，'+['运动状态待核实。','因此本路读数没有反映这次运动。','结论仅限仪器的时间和空间分辨率。'][reference]],
        remedial:'画一段小于 1 格的往返轨迹，比较保持同一数字输出与完全不动时的区别。'};
    }
  };
})();
