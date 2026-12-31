/* 第 7 周。表中“程序”均为浏览器模拟读取第 6 周的轨迹；不执行读者代码。
 * 保留数据、接口行为和独立预期三层，避免移植错误同时污染验收依据。 */
(() => {
  'use strict';
  const lessons = window.RiverLessons ||= {};
  const N = 8192, MAX = 2147483647, PERIOD = 2 ** 32, SCALE = 60000000;
  const reason = ['首帧', '有效', '时间重复', '半圈歧义'];
  const slide = (key,label,unit,min,max,value,step=1) => ({key,label,unit,min,max,value,step});
  const pick = (key,label,options,value=0) => ({key,label,options,value});
  const num = (label,answer,unit,why,tol=0) => ({label,answer,unit,tol,why});
  const choice = (label,options,answer,why) => ({label,answer,options,why});
  const curve = (label,values) => ({label,values});
  const show = (v,places=9) => v == null ? '—' : Number(v.toFixed(places));
  const wrap = d => d > N/2 ? d-N : d < -N/2 ? d+N : d;
  const stamp = sample => sample.p+' 格 @ '+sample.t+' μs';

  /** 逐行模拟第 7 周的 C 接口。参数 old 为本轴上一次有效记录，s 为当前样本。
   * 先拒绝重复时刻，再判半圈；拒绝行不覆盖历史。fault 只作用在待测侧。
   * JS 不模拟 C 有符号溢出的结果；此处乘积范围已知可由安全整数表示。 */
  function step(old,s,fault=0) {
    const dt = old ? (s.t-old.t+PERIOD)%PERIOD : null;
    const d = old ? wrap(s.p-old.p) : null;
    const status = !old ? 0 : !dt ? 2 : Math.abs(d)===N/2 ? 3 : 1;
    const history = status<2 || fault===2 ? s : old;
    const rpm = status===1 ? ((fault===1 ? 6000000 : SCALE)*d)/(N*dt) : null;
    return {dt,d,status,history,rpm};
  }

  // 按一次乘法在 C 中实际采用的类型判定；越界时只展示数学真值，不预测溢出后的值。
  function product(a,b,useWide){
    const raw=a*b, bits=useWide?64:32;
    const min=-(2**(bits-1)),limit=useWide?2**63:MAX+1;
    return {raw,bits,ok:raw>=min && raw<limit};
  }
  lessons['7-1'] = {
    dayBrief: {
      scene: "编码器每圈 8192 格，1000 μs 内前进 36 格。测速程序用有符号 32 位整数分别计算两个乘积，再存入 64 位变量相除。",
      answer: "每圈 8192 格，格数沿正向递增。已知两次采样间的实际位移小于半圈，才能排除反向走 8191 格，把 8191 格到 0 格解释为前进 1 格。",
      expected: "每分钟有 60000000 μs。先检查这个换算系数与格数差的乘积，再检查每圈格数与时间差的乘积。正数乘积均不得超过 2147483647。",
      reason: "分子 60000000 × 36 = 2160000000，比上限多 12516353。分母 8192 × 1000 = 8192000，仍在范围内。乘后扩大类型救不回已越界的分子。",
      verify: "保持间隔 1000 μs，只把位移从 36 格调到 35 格。分子降为 2100000000，两个乘积都能用有符号 32 位整数表示。"
    },
    skill:'product-width', name:'中间乘积的位宽',
    question:'最终速度很小，中间乘法会溢出吗？',
    scene:'把上周的测速原型移到 C。每圈 8192 格，1000 μs 走了 36 格。转速用 60000000 × 格数差 ÷（8192 × 时间差）计算。假定原操作数均为 32 位有符号整数，上限 2147483647，下限 −2147483648。',
    goal:'分开检查两次乘法，并决定在哪里扩大类型才能保住计算。',
    recall:'第 6 周在哪个假设下，8191 格到 0 格可以解释为前进一格？',
    prediction:'两次乘法做完才把结果存入 64 位变量。哪一侧先出问题？',
    options:['只有分子','只有分母','两边都越界','两边都能表示'],
    controls:[slide('dp','有向位移','格',-4095,4095,36),slide('dt','间隔','μs',1,300000,1000),
      pick('wide','扩大到 64 位的时机',['两边都在乘前','只有分子在乘前','只有分母在乘前','两边都在乘后'],3)],
    fault:{dp:4095,dt:262144,wide:1},
    run({dp,dt,wide}){
      const a=product(SCALE,dp,wide===0||wide===1), b=product(N,dt,wide===0||wide===2);
      const mark=!a.ok?0:!b.ok?1:-1;
      const amount=[a,b].map(v=>100*Math.abs(v.raw)/(v.raw<0?MAX+1:MAX));
      return {
        columns:['检查点','参与乘法','数学乘积','实际位宽','是否可表示'],
        rows:[['分子','60000000 × '+dp,a.raw,a.bits,a.ok?'是':'越界'],['分母','8192 × '+dt,b.raw,b.bits,b.ok?'是':'越界']],
        lines:[curve('相对原 32 位同号界限',amount)],unit:'%',mark,threshold:100,
        verdict:(mark<0?'两侧均能表示，速度 '+show(a.raw/b.raw,6)+' 转/分。':
          (!a.ok&&!b.ok?'两侧都越界':!a.ok?'分子越界':'分母越界')+'。不输出 C 程序速度。')+
          ' 分子用 '+a.bits+' 位，分母用 '+b.bits+' 位。',
        explain:'图中 100% 表示原 32 位的界限。分子乘积 '+a.raw+'，分母乘积 '+b.raw+'。'+
          (a.ok&&b.ok?'先把分子转浮点再除，才能保留小数。':'有符号乘法一旦越界，随后再扩大存储也无法兜底。')+
          ' 把位移改到 35 格再加一格，或让间隔从 262143 μs 增到 262144 μs，观察哪条界限被越过。'
      };
    },
    terms:[['中间量','为了得到最终输出，运算中必须先算出的量。','每分钟 60000000 μs 乘 35 格得到 2100000000。','最终商能装下，不能推出乘积也能装下。'],
      ['有符号溢出','有符号运算的数学结果超出了它能表示的范围。','32 位有符号乘法上限为 2147483647，8192 × 262144 已越界。','不可假设有符号溢出后总能得到固定负数。']],
    principle:'设 d 为相邻位置的有向差（−4095 至 4095 格），t 为正时间差（μs）。每格占 1/8192 圈，故 d/8192 圈除以 t/60000000 分钟得到转速。若按 32 位有符号整数运算，正向 d 的安全上限是 ⌊2147483647/60000000⌋，t 的安全上限是 ⌊2147483647/8192⌋。反向要和负下界比较。C 根据参与运算的两个操作数确定乘法类型；下列 LL 使乘积采用至少 64 位。更换每圈格数、时间单位或有无符号混用时，须重新分析。',
    code:'// dp、dt 已分别验证位移范围和时间差非零\nlong long num = 60000000LL * dp;\nlong long den = 8192LL * dt;\ndouble rpm = (double)num / den;',
    trap:'写成 (long long)(8192 * dt) 时，括号内的乘法已经做完。分母用无符号类型还要单独检查是否回绕。',
    next:'把分子、分母各自的最后安全值与第一个越界值冻结成明天的参考样本。',
    practice:'分别测试 35、36、4095 格，再把时间差调至 262144 μs。只改变类型提升位置，找到两个乘积都安全的写法。',
    variant(track,n){
      const count=[4096,16384,32768,2048,1024,5000,2500,10000][n%8]+2*(Math.floor(n/8)%256);
      const last=Math.floor(MAX/count);
      if(track==='theory'){
        const tick=[1,2,5,10][n%4], k=SCALE/tick;
        return {
          prompt:'新编码器每圈 '+count+' 格，计时器每 '+tick+' μs 加一。分子为“每分钟计时刻度数 × 正向格数差”，分母为“每圈格数 × 经过刻度数”。只考察乘积在 32 位有符号上限 2147483647 内的正整数范围，允许用计算器。',
          fields:[num('分子的最大正向格数差',Math.floor(MAX/k),'格','先求每分钟有多少计时刻度，再用上限整除它。'),
            num('分母的最长安全间隔',last*tick,'μs','乘法里用的是刻度数，提交前还要换成微秒。')],
          hint:'写出两个乘积各自不能超过的数，向下取整后再做单位换算。',
          steps:['每分钟刻度数 60000000 ÷ '+tick+' = '+k+'。','2147483647 整除 '+k+' 得 '+Math.floor(MAX/k)+' 格。','分母至多 '+last+' 刻度，对应 '+last*tick+' μs。'],
          remedial:'把上限缩为 99，每次乘以 12。找出最后一个能放下的正整数，再检查下一个。'
        };
      }
      const d=[-36,35,40,-12][n%4], t=last+[-1,1,2,0][n%4];
      const check=(label,k,v)=>choice(label,['能表示','越界'],product(k,v,false).ok?'能表示':'越界','将 '+k+' 与 '+v+' 相乘，再比较相应正上限或负下限。');
      return {
        prompt:'每圈 '+count+' 格，位移 '+d+' 格，间隔 '+t+' μs。分子 60000000 × 位移，分母为每圈格数乘间隔。两次乘法都按有符号 32 位执行，范围 −2147483648 至 2147483647，之后才转宽。',
        fields:[check('分子',SCALE,d),check('分母',count,t),choice('若要保护两边的全部输入，应如何改写？',['在两边各提升一个操作数再乘','只把商改成浮点数','乘完用宽变量接收'],'在两边各提升一个操作数再乘','表达式求值早于赋值。')],
        hint:'把除号暂时挡住，两边的范围分别检查。',
        steps:['分子数学值是 '+SCALE*d+'。','分母数学值是 '+count*t+'。','先扩大操作数的位宽，再计算两侧的乘积。'],
        remedial:'只保留 1 格位移，算一遍分母的最大安全时间差，然后将间隔再增加 1 μs。'
      };
    }
  };

  lessons['7-2'] = {
    dayBrief: {
      scene: "编码器每圈 8192 格。位置每隔 1000 μs 从 8191 格变到 0 格再回到 8191 格，每段位移都小于半圈。测试程序另加一次时间戳重复的采样。",
      answer: "不能恢复。C 程序若先做有符号 32 位乘法，乘积超出范围就会引发未定义行为。要在乘法前把至少一个操作数转成足够宽的类型。",
      expected: "先用纸笔算出正反两段转速，再分别核对 Python 和 C 的模拟输出。速度允许相差 0.01 转/分，重复时刻必须报错且不输出速度。",
      reason: "正向一格占 1/8192 圈，用时 1/60000 分钟，转速为 7.32421875 转/分。反向一格取负值。第三段间隔为 0 μs，无法相除，三段的模拟结果均符合预期。",
      verify: "把实现方式切到“两端共用十分之一系数”。首段两端都报 0.732421875 转/分，互相比差值为零，和手算值相比却都少了 6.591796875 转/分。"
    },
    skill:'independent-oracle', name:'冻结独立预期',
    question:'两份程序算得一样，就一定正确吗？',
    scene:'每圈 8192 格，采样间隔 1000 μs。位置从 8191 走到 0 再回到 8191，每段不到半圈。两端程序都由同一份公式移植而来。在看结果前，先用纸笔给第 1 段冻结一个速度，单位为转/分。',
    goal:'用手算的预期和有效性标记，检出参考程序与移植程序共有的错误。',
    recall:'若整数乘法已超出原类型，存入宽变量能恢复结果吗？',
    prediction:'第 1 段的手算值应落在哪一项？',
    options:['约 +7.3242 转/分','约 −7.3242 转/分','约 +0.7324 转/分','读到 0 格，速度为零'],
    controls:[pick('bug','实现方式',['按原单位计算','两端共用十分之一系数','两端把重复时刻报成静止','仅 C 端速度加偏差']),
      slide('offset','C 端试加偏差（仅末项）','转/分',0,0.02,0.011,0.001)],
    fault:{bug:1},
    run({bug,offset}){
      // 参考列独立冻结；两端的数值由不同计算顺序得到。只在展示时缩短小数。
      const expected=[7.32421875,-7.32421875,null],py=[],c=[];
      let mark=-1;
      const rows=[[60,1,1000],[110,-1,1000],[60,1,0]].map(([x,d,dt],i)=>{
        const speed=expected[i], k=bug===1?6000000:SCALE;
        const a=dt ? (d/N)*(k/dt) : bug===2?0:null;
        const b=dt ? k*d/(N*dt)+(bug===3?offset:0) : bug===2?0:null;
        py.push(a);c.push(b);
        const stateOk=(a===null)===(speed===null)&&(b===null)===(speed===null);
        const pass=stateOk&&(speed===null||Math.max(Math.abs(a-speed),Math.abs(b-speed))<=0.01+1e-12);
        if(!pass&&mark<0)mark=i;
        const cell=v=>v==null?'时间重复':show(v);
        return [i+1,x+' → '+(x/2-5),d,dt,cell(speed),cell(a),cell(b),pass?'通过':stateOk?'速度超差':'状态错误'];
      });
      return {
        columns:['段号','原始 → 标定','格差','间隔 μs','冻结值','Python','C','判据'],rows,
        lines:[curve('手算',expected),curve('模拟 Python',py),curve('模拟 C',c)],unit:'转/分',mark,
        verdict:(mark<0?'三段都通过。':'第 '+(mark+1)+' 段首次失败，'+rows[mark][7]+'。')+
          (bug===3?' C 端偏移 '+offset+' 转/分。':' 两端输出相同。'),
        explain:'第 1 段 1/8192 圈 ÷ (1000/60000000) 分钟 = 7.32421875 转/分。'+[
          '反向一格取负号。第 3 段同刻，速度栏留空，标定仍输出 0.5 × 60 − 5 = 25。',
          '两端都只算出 '+show(py[0])+' 转/分，互相比较误差为零，却都偏离独立预期 '+show(expected[0]-py[0])+' 转/分。',
          '第 3 段的时间差为零，两个程序却都交回了有效的零速度。只比较速度大小会漏掉这个状态错误。',
          'C 端第 1 段得到 '+show(c[0])+' 转/分。对照允许偏差 0.01 转/分，先用原值判，再四舍五入显示。'
        ][bug]
      };
    },
    terms:[['测试向量','把一行输入、应答和判据预先配为一组。','1000 μs 前进 1 格，期望约 +7.3242 转/分且状态有效。','让被测程序重写预期文件会把错误也收进答案。'],
      ['绝对容差','允许实际值和参考值偏离的最大幅度，与被测量同单位。','允许差 0.01 转/分时，差 0.0108 转/分不合格。','把误差先保留两位再比会误放行。']],
    principle:'位置差 d 以格为单位，已按最短路径展开；相隔 t 微秒。仅当 0 < t 且方向唯一时才比较速度 v。冻结独立值 r，先验状态，再比较 |v−r| ≤ 0.01 转/分。标定读数 x 与时间无关，本例继续计算 0.5x−5。浏览器给十进制边界留 10⁻¹² 转/分的浮点舍入余量。',
    code:'def accepts(expected, actual):\n    if expected.status != actual.status:\n        return False\n    if expected.status != 1:\n        return actual.rpm is None\n    return abs(actual.rpm - expected.rpm) <= 0.01',
    trap:'两个程序拿到同一个错误单位时，彼此差异仍然为零。保留一行用圈数和分钟手算的预期。',
    next:'下一课把每段的轴号放回表头，检查交替调用时，实际使用的上一行属于哪条轨迹。',
    practice:'先复算 0 → 8191 的方向。再切换两端共用错误系数和重复时刻报静止，指出单纯比较两个速度会漏掉什么。',
    variant(track,n){
      if(track==='theory'){
        const counts=[1200,2000,2500,3000][n%4], dt=[1000,2000,4000][n%3],d=(n%2?1:-1)*(1+n%13);
        const rpm=d*SCALE/(counts*dt), x=24+n%100;
        return {
          prompt:'新设备每圈 '+counts+' 格，位置从 '+(d<0?0:counts-1)+' 变为 '+(d<0?counts+d:d-1)+' 格，实际转过不到半圈，相隔 '+dt+' μs。两端都使用标定式 0.5x−5，输出单位为 mm，本段 x = '+x+'。在看程序结果前手算独立预期。',
          fields:[num('有向位移',d,'格','先跨过零点找到较短路径，注意方向。'),num('预期速度',rpm,'转/分','用有向格差换成圈数，再除以经过的分钟数。',0.000001),
            num('预期标定值',x*0.5-5,'mm','标定输入是 x，不是位置格差。')],
          hint:'画出零点两侧各 15 格，沿短路数一遍。',
          steps:['修正后的差为 '+d+' 格。','('+d+' ÷ '+counts+') × (60000000 ÷ '+dt+') = '+rpm+' 转/分。','独立计算 0.5 × '+x+' − 5 = '+(x/2-5)+'。'],
          remedial:'先在 16 格圆盘上从 0 退到 15，再把 15 换成新编码器最大读数。'
        };
      }
      const r=4+(n%73),delta=[11,10,9,-12][n%4], v=r+delta/1000;
      return {
        prompt:'第 1 行冻结速度为 '+r+' 转/分，两端都报 '+v+' 转/分且状态有效。第 2 行前后时间相同，两端都报有效零速。速度容差 0.01 转/分，含等号。用十进制原值比较。',
        fields:[num('第 1 行对冻结值的绝对偏差',Math.abs(delta)/1000,'转/分','用其中一端减冻结值，别把两端相减。',0.00001),
          num('首次失败的行号',Math.abs(delta)>10?1:2,'行','第 1 行只在越过上限时失败，第 2 行需另判时间。'),
          choice('第 2 行应报什么？',['有效静止','时间重复','位置反向'],'时间重复','没有经过时间就不能定义区间速度。')],
        hint:'先看首行是否超过容差，再核对下一行的状态。',steps:['两端之差为零。','对冻结值的偏差为 '+Math.abs(delta)/1000+' 转/分，第 1 行'+(Math.abs(delta)>10?'超差':'合格')+'。','第 2 行分母为零，返回有效速度必定错误。'],
        remedial:'给重复时间和相隔 1 ms 的同位置读数各写一个状态，看看哪些情况可以报零速。'
      };
    }
  };

  lessons['7-3'] = {
    dayBrief: {
      scene: "同一测速函数轮流接收甲、乙两轴的位置，每轴每圈 8192 格，每 1000 μs 采一次。甲轴从 10 格起每次前进 1 格，乙轴晚 500 μs 开始，从 70 格起每次后退 1 格。",
      answer: "先看有效标志。首帧缺少同轴的上次位置，只建立历史。已有同轴历史、时间差为正且排除整圈漏计后，位移为零才表示这段平均转速为零。",
      expected: "每根轴分别保存位置和采样时刻。两轴第一次调用都应报首帧，第二次调用的时间差都应是 1000 μs，甲轴速度为正，乙轴速度为负。",
      reason: "甲轴第二帧读到本轴的 10 格，位移为 11 − 10 = 1 格。乙轴位移为 69 − 70 = −1 格。两段用时相同，转速分别为正、负 7.32421875 转/分。",
      verify: "只把历史存放位置改成“全局一份”。第 2 行乙轴首帧就会误报有效。第 3 行甲轴会拿乙轴的 70 格作起点，算出 11 − 70 = −59 格，方向反了。"
    },
    skill:'axis-isolation',name:'独立轴状态',
    question:'同一接口轮流接两条轴会串数据吗？',
    scene:'甲轴 0 μs 报 10 格，乙轴 500 μs 报 70 格。甲轴在 1000 μs 报 11 格，乙轴在 1500 μs 报 69 格。两根轴都每圈 8192 格，采样间转过不到半圈。',
    goal:'在交替调用时，查明每根轴的首帧、位移方向与历史归属。',
    recall:'若接口交回 0 转/分，怎样区分静止与没有可用历史？',
    prediction:'若函数只保存全局最近一帧，甲轴第二次调用会从哪一条记录开始计算？',
    options:['甲轴 0 μs 的 10 格','乙轴 500 μs 的 70 格','从零位开始','完全没有历史'],
    controls:[pick('shared','历史存放位置',['每轴一份','全局一份']), slide('gap','乙轴滞后','μs',0,900,500,100),
      slide('stride','每拍沿各自方向移动','格',1,8,1),pick('zero','轨迹起点',['甲 10 格，乙 70 格','甲 8191 格，乙 0 格'])],
    fault:{shared:1},
    run({shared,gap,stride,zero}){
      const states=[],base=[],actual=[],expected=[];
      let mark=-1;
      const rows=Array.from({length:6},(_,i)=>{
        const axis=i%2,k=Math.floor(i/2);
        const p=((zero?[8191,0]:[10,70])[axis]+(axis?-1:1)*k*stride+N)%N;
        const s={p,t:k*1000+axis*gap,axis:'甲乙'[axis]};
        const key=shared?0:axis, old=states[key], r=step(old,s), ref=step(base[axis],s);
        states[key]=r.history;base[axis]=ref.history;
        if(mark<0 && (r.status!==ref.status||r.rpm!==ref.rpm))mark=i;
        actual.push(r.rpm);expected.push(ref.rpm);
        return [i+1,s.axis+' '+stamp(s),old?old.axis+' '+stamp(old):'空',r.dt??'—',
          r.status===1?r.d:'—',reason[r.status],show(r.rpm),show(ref.rpm)];
      });
      return {
        columns:['行号','输入','读取的历史','间隔 μs','位移 格','状态','程序 转/分','同轴预期 转/分'],rows,
        lines:[curve('每轴独立',expected),curve('实际输出',actual)],unit:'转/分',mark,
        verdict:mark<0?'两轴各自建立历史，甲每拍 +'+stride+' 格，乙每拍 −'+stride+' 格。':
          '第 '+(mark+1)+' 行首次不符。乙轴首次调用就报“'+rows[mark][5]+'”。',
        explain:'甲轴第 2 帧读到 '+rows[2][2]+'，相隔 '+rows[2][3]+' μs，算出 '+rows[2][4]+' 格。'+
          (shared?'乙轴首次调用时错误读取了甲的历史。即使某个速度碰巧正确，首帧状态仍会暴露问题。':'把乙轴滞后调到 0 μs。不同轴同刻报数，各自的时间差仍为 1000 μs。')
      };
    },
    terms:[['状态所有权','约定某条历史属于哪一个对象，哪次调用可以替换它。','甲轴上次的位置和微秒时刻必须成对保存。','只按最新时间选上一帧，另一轴也可能更近。']],
    principle:'设 i 为轴号（0 或 1），p[i] 为上次位置（0 至 8191 格），t[i] 为上次有效采样时刻（μs）。第一次调用只存 p、t。第二次先查同一 i，再求本次位置减 p[i] 的最短有向差和本次时间减 t[i] 的差。参数可以只读共享，历史按轴提交。相同时间戳只在同一轨迹内比较。',
    code:'// C 片段。两轴初始化各一次，在两次调用之间保留历史。\nState states[2] = {0};\n// 每次调用前校验轴号，再将对应状态传给 step。\nif (id < 0 || id >= 2) return BAD_AXIS;\nOut out = step(param, &states[id], x, p, tick);',
    trap:'首帧时位置为 0 也完全合法，不能拿“位置为 0”代替是否初始化的标志。',
    next:'下一课往同一根轴插入重复时间和半圈跳变，追查异常行能否改写历史。',
    practice:'停在乙轴首行，再看甲轴第二行。切换两种历史存法，分别记下状态、间隔和方向。',
    variant(track,n){
      const mode=track==='practice',start=12+n%97,b=start+40+n%23,delta=1+n%8,offset=100+(n%8)*100;
      const shared=mode && n%2===0;
      const end=(mode?1000:1200)+50*(n%11);
      const d=shared?start+delta-b:delta, time=shared?end-offset:end;
      return {
        prompt:'每圈 8192 格。甲在 0 μs 报 '+start+' 格，乙在 '+offset+' μs 报 '+b+' 格，随后甲在 '+end+' μs 报 '+(start+delta)+' 格。启动时历史为空。'+(shared?'模拟错误实现，所有轴共用一个历史槽，成功后都覆盖。':mode?'审查修复后的实现，每条轴的历史保存在各自的槽内。':'按每轴独立历史的正确约定执行。'),
        fields:[choice('乙首次返回',['仅建历史','输出有效速度','时间重复'],shared?'输出有效速度':'仅建历史','先看乙进入时，它用的那个槽里有没有数据。'),
          num('最后一次调用实际用的有向位移',d,'格','新位置减实际读取的那条历史。'),
          num('最后一次调用实际采用的时间差',time,'μs','位置和时间必须从同一槽位读取。')],
        hint:'把每次调用返回后槽里保存的轴号写出来。',
        steps:['甲先存 '+start+' 格和 0 μs。',shared?'乙读到甲的旧值并覆盖共享槽。':'乙只初始化自己的槽，甲不变。',
          '甲随后取到 '+(shared?b:start)+' 格，位移为 '+d+' 格，间隔为 '+time+' μs。'],
        remedial:'画两个槽，把甲、乙各放一次。再擦掉分隔线，只留下最后一条记录，比较第三次调用的起点。'
      };
    }
  };

  lessons['7-4'] = {
    dayBrief: {
      scene: "32 位无符号计时器每微秒加一，读数从 4294967290 变到 4。期间没有复位，间隔短于计时器一整轮。编码器每圈 8192 格，位置由 8191 格变到 0 格，实际位移不到半圈。",
      answer: "用同一轴最近一次被接受的位置和时刻作起点。遇到重复时刻或恰好半圈的位移，拒绝该样本并保留原起点，不能只更新位置或只更新时间。",
      expected: "计时器读数变小后，先按完整计数周期还原间隔。跨零段前进 1 格，下一段用 20 μs 前进 2 格，核对两段算出的转速是否相同。",
      reason: "计时器还需 4294967296 − 4294967290 = 6 步归零，再走 4 步，共 10 μs。两段每格都用 10 μs，转速同为 732.421875 转/分。",
      verify: "只把中间的异常样本改成“重复时刻”。第 3 行应报时间重复，历史仍为 4 μs 时的 0 格。末行仍按 20 μs 前进 2 格计算，速度不变。"
    },
    skill:'counter-rollover',name:'回绕与历史提交',
    question:'计数器变小就一定是时间倒退吗？',
    scene:'计时器无符号 32 位，每微秒加一。单轴时刻由 4294967290 变为 4，位置从 8191 到 0 格。每圈 8192 格，按序采样，未复位，间隔短于一整轮计时周期，实际位移不到半圈。',
    goal:'换算跨零的时间差，分辨重复时刻和半圈歧义，确定哪条记录可替换历史。',
    recall:'拒绝一条无效样本后，下一条速度应从哪条历史开始计算？',
    prediction:'计时器归零那一步也算在内，这一段经过多少时间？',
    options:['9 μs','10 μs','11 μs','只有倒退一种可能'],
    controls:[slide('left','起点到归零','μs',1,32,6),slide('end','归零后读数','μs',0,32,4),
      pick('inject','中间的异常样本',['无','重复时刻','半圈跳变','先重复再跳半圈']),
      pick('policy','提交时机',['只提交有效历史','拒绝时也覆盖'])],
    fault:{inject:3,policy:1},
    run({left,end,inject,policy}){
      const samples=[{p:N-1,t:PERIOD-left},{p:0,t:end}];
      if(inject===1||inject===3)samples.push({p:1,t:end});
      if(inject===2||inject===3)samples.push({p:N/2,t:end+10});
      samples.push({p:2,t:end+20});
      let old=null,ref=null,mark=-1;
      const actual=[],standard=[];
      const rows=samples.map((s,i)=>{
        const a=step(old,s,policy?2:0),b=step(ref,s);
        old=a.history;ref=b.history;
        if(mark<0&&(old!==ref||a.rpm!==b.rpm||a.status!==b.status))mark=i;
        actual.push(a.rpm);standard.push(b.rpm);
        return [i+1,stamp(s),a.dt??'—',reason[a.status],old===s?'写入':'保留',stamp(old),show(a.rpm)];
      });
      return {
        columns:['行号','本次样本','间隔 μs','状态','动作','结束时的历史','转/分'],rows,
        lines:[curve('保留有效历史',standard),curve('程序输出',actual)],unit:'转/分',mark:mark<0?1:mark,
        verdict:'跨零耗时 '+(left+end)+' μs。'+(mark<0?'历史符合预期。':'第 '+(mark+1)+' 行首次错误覆盖历史。')+
          ' 最后一行得到 '+show(actual.at(-1))+' 转/分，期望 '+show(standard.at(-1))+' 转/分。',
        explain:'旧读数 '+(PERIOD-left)+' 距 '+PERIOD+' 还差 '+left+' 步，归零后再走 '+end+' 步。'+
          (mark>=0?'拒绝后，程序仍改存 '+rows[mark][5]+'，下条记录从错误起点计算。':
            '按约定，最后一次有效计算从第 2 行的位置 0 格出发，20 μs 前进 2 格。')+
          (inject===3?' 重复时刻和半圈样本接连出现，按两行分别检查。':'')
      };
    },
    terms:[['模差','在一个会归零的计数环上求相隔步数。','8 位计时器每 μs 一步，253 到 2 是 5 步。','没有单周期上限时，同样的读数也可能相隔 261 μs。'],
      ['半圈歧义','只看两次位置，正、反两个方向恰好一样远。','每圈 8192 格，0 到 4096 格有两条等长路径。','把结果固定为正半圈并不能证明正转。']],
    principle:'设 t₀、t₁ 为旧、新时刻，均是 0 至 4294967295 的计数值。计时周期 M = 2³² μs，经过时间为 (t₁ − t₀ + M) 对 M 取余。它仅在计时未复位、数据有序且实际间隔小于 M 时唯一。先检查时间差是否为零，再查位置差的绝对值是否为 4096 格。位置取最短有向差还要求两次有效读数之间的真实位移不到半圈。故障后若已无法保证这一点，须重建历史。',
    code:'// 前置条件已在采集层确认。uint32_t 转换保留低 32 位。\nuint32_t dt = (uint32_t)(now - old.t);\nif (!dt) return DUP_TIME;\nint d = pos - old.p;\nif (d == 4096 || d == -4096) return HALF_TURN;\n// 只有通过检查才更新 old。',
    trap:'设备重启后时间也会变小。未核对启动代号前，模差只能给候选间隔。',
    next:'测中断等待和执行时间前，先确认三个测点使用同一个时钟且没有复位。',
    practice:'固定起点，先后插入两种异常，再比较提交策略。找出哪一行首次篡改了历史，哪一行首次报错速度。',
    variant(track,n){
      const bits=[8,16,32][n%3],m=2**bits,a=3+n%22,b=1+(n*3)%25;
      if(track==='theory'){
        const known=n%4<2;
        return {
          prompt:'计时器 '+bits+' 位，每 μs 加一，同次启动，按序从 '+(m-a)+' 到 '+b+'。'+(known?'已知实际间隔短于一个计时周期。':'不知道中间是否多走了整轮。')+'求最短可能间隔及它是否唯一。',
          fields:[num('最短可能间隔',a+b,'μs','别漏掉最大读数前进至 0 的一次跳变。'),
            choice('能否认定这是实际间隔？',['唯一','证据不足'],known?'唯一':'证据不足','检查是否有实际经过时间小于一整轮的保证。')],
          hint:'归零前后分两段，再想多走一整轮是否改变读数。',
          steps:['每轮有 '+m+' 步。','距归零 '+a+' 步，再走 '+b+' 步，共 '+(a+b)+' μs。',(m+a+b)+' μs 也给出相同表盘读数，题设'+(known?'排除了':'未排除')+'这种情况。'],
          remedial:'在 8 个刻度的环上从 7 走到 1。分别走 2 步和 10 步，再比较终点。'
        };
      }
      const base=7+n%78,repeat=n%3!==1,half=n%3!==0,dt=12+n%91;
      return {
        prompt:'位置每圈 8192 格。上次有效记录为 '+base+' 格、'+b+' μs。下一帧为 '+(base+(half?4096:1))+' 格、'+(b+(repeat?0:5))+' μs。程序先查时间再查半圈，异常时保留旧历史。最后一帧为 '+(base+4)+' 格、'+(b+dt)+' μs。本批数据按序，未复位，间隔短于一轮，异常位置视为坏数据。',
        fields:[choice('中间帧首先报告',['时间重复','半圈歧义','有效'],repeat?'时间重复':'半圈歧义','若两个条件都碰到，按程序检查次序给出第一个。'),
          num('中间帧结束后保存的位置',base,'格','只有完整通过的样本可以替换历史。'),num('末帧计算采用的时间差',dt,'μs','末帧从保存的位置对应的时刻起算。')],
        hint:'遇到拒绝时先划去这行输入，再判断下一拍从何处开始。',
        steps:['中间帧时间差为 '+(repeat?0:5)+' μs。','首先遇到'+(repeat?'重复时间':'半圈歧义')+'，保留 '+base+' 格与 '+b+' μs。','末帧间隔为 '+(b+dt)+' − '+b+' = '+dt+' μs。'],
        remedial:'先让中间帧只有时间重复，看看删除该行能否得到一样的下一拍输出。'
      };
    }
  };

  lessons['7-5']={
    dayBrief: {
      scene: "传感器触发后，中断要在 20 μs 内退出。空闲时触发、进入、退出的模拟时刻分别是 0、4、14 μs，直接存储器访问（DMA）繁忙时分别是 0、9、21 μs。",
      answer: "先确认三个测点来自同一计时器、单位相同、对应同一次触发，顺序为触发、进入、退出。若计数器回绕，还要排除复位并确认间隔短于一整轮。",
      expected: "用进入时刻减触发时刻求等待时间，用退出时刻减进入时刻求处理时间。两段之和不得超过 20 μs，再比较两段各增加了多少。",
      reason: "空闲时等待 4 μs、处理 10 μs，共 14 μs。繁忙时等待 9 μs、处理 12 μs，共 21 μs，超时 1 μs。增加的 7 μs 中有 5 μs 来自等待。",
      verify: "仅把负载改成“等待 +1 μs，处理 +8 μs”。等待变成 5 μs，处理变成 18 μs，总长 23 μs。处理段增加更多，但两组样本仍不能证明最坏上界。"
    },
    skill:'latency-budget',name:'响应时间分解',
    question:'慢在等待还是慢在算法？',
    scene:'总预算从传感器触发到中断退出，共 20 μs。空闲时触发、进入、退出分别为 0、4、14 μs。直接存储器访问（DMA）繁忙时三点为 0、9、21 μs。所有时间戳来自同一计时器。',
    goal:'按相同测点拆分等待和处理增量，核对时限，保留未实测的边界。',
    recall:'在比较两个时间戳前，要确认哪几条时钟和排序假设？',
    prediction:'从空闲换到搬运繁忙时，哪一段增加得更多？',
    options:['触发到进入','进入到退出','两段增加一样多','两段都没变'],
    controls:[slide('start','空闲触发时刻','μs',0,12,0),slide('enter','空闲进入时刻','μs',0,24,4),
      slide('exit','空闲退出时刻','μs',0,48,14),slide('overhead','处理段空测开销','μs',0,6,0),
      pick('busy','负载附加等待与处理',['无附加','等待 +5 μs，处理 +2 μs','等待 +1 μs，处理 +8 μs','两段各 +3 μs'],1),
      slide('limit','总预算','μs',5,60,20)],
    fault:{busy:2,overhead:2},
    run({start,enter,exit,overhead,busy,limit}){
      const [lag,extra]=[[0,0],[5,2],[1,8],[3,3]][busy];
      const timeline=[[start,enter,exit],[start,enter+lag,exit+lag+extra]];
      const wait=[],process=[],total=[];
      let invalid=-1;
      const rows=timeline.map(([a,b,c],i)=>{
        const w=b-a,t=c-b,ok=w>=0&&t>=0;
        if(!ok&&invalid<0)invalid=i;
        wait.push(ok?w:null);process.push(ok?t:null);total.push(ok?c-a:null);
        return [i?'加负载':'空闲',a,b,c,ok?w:'—',ok?t:'—',ok&&t>=overhead?t-overhead:'不可估',ok?c-a:'顺序错误',ok?limit-(c-a):'—'];
      });
      const late=total.findIndex(t=>t!=null&&t>limit);
      return {
        columns:['工况','触发','进入','退出','等待','处理','扣开销估计','总长','余量'],rows,
        lines:[curve('等待',wait),curve('处理',process),curve('总长',total)],unit:'μs',threshold:limit,
        mark:invalid>=0?invalid:late,
        verdict:invalid>=0?'第 '+(invalid+1)+' 组测点顺序不成立。暂停两组比较。':
          '观测最大响应 '+Math.max(...total)+' μs，预算 '+limit+' μs，'+(late<0?'两组都未超期。':'第 '+(late+1)+' 组起超期。')+
          (lag===extra?'两段增量相同。':lag>extra?'等待增量更大。':'处理增量更大。'),
        explain:invalid>=0?'触发 '+start+'、进入 '+enter+'、退出 '+exit+' μs。模型未安排计数回绕，应先恢复触发 ≤ 进入 ≤ 退出。':
          '表中时间单位均为 μs。空闲时 '+wait[0]+' + '+process[0]+' = '+total[0]+'，负载下 '+wait[1]+' + '+process[1]+' = '+total[1]+'。等待增加 '+lag+'，处理增加 '+extra+'。'+
          (overhead>process[0]?'空测开销超过空闲处理时间，先查测点。':'扣除 '+overhead+' μs 空测开销仅用于估计处理段。')+'按记录的完整响应验收。'
      };
    },
    terms:[['空测开销','撤去业务逻辑，用原测量路径记录计时动作自身耗时。','处理段 12 μs，空测 2 μs，可初估剩余为 10 μs。','若测点位置改变或抢占不同，直接相减可能失真。'],
      ['观测最大值','本次样本中出现过的最大耗时。','两次总长为 14、21 μs，观测最大值为 21 μs。','未覆盖的负载组合仍可能更慢。']],
    principle:'记 a、b、c 为触发、进入、退出时刻（同一计时基准，单位 μs），按顺序应有 a ≤ b ≤ c。等待为 b−a，处理段经过时间为 c−b，两者之和就是 c−a。对照两次运行时先固定输入与测点，再比较两段的增量。处理段含抢占和测量开销，不能仅凭一次变慢就归因于算法。',
    code:'def timing(a, b, c, budget):\n    if not a <= b <= c:\n        raise ValueError("请核对测点顺序")\n    wait, work = b - a, c - b\n    return wait, work, budget - (wait + work)',
    trap:'把两次运行各自最大的等待与处理相加，可能得到从未观测到的响应。先逐行算总长，再求样本最大值。',
    next:'保存负载、三测点、空测、时限和版本。第 8 周会在处理区间内插入抢占，分开看经过时间与实际执行时间。',
    practice:'保持触发时刻不变，分别模拟等待增加和处理增加。给出下一次应插在哪个位置的测点，并说清现有数据还不能证明什么。',
    variant(track,n){
      const a=100+7*(n%99),w=3+n%6,s=8+n%5;
      if(track==='theory'){
        const cost=1+n%3;
        return {
          prompt:'某帧触发、进入、退出分别为 '+a+'、'+(a+w)+'、'+(a+w+s)+' μs，无回绕或抢占。处理段包含稳定的 '+cost+' μs 空测开销。按原始记录验收，另估净处理耗时。',
          fields:[num('等待',w,'μs','用进入减触发。'),num('估算净处理时间',s-cost,'μs','空测只从处理段扣一次。'),num('用于验收的响应',w+s,'μs','按题设从触发算起，保留测量开销。')],
          hint:'先画出两段原始宽度，另起一行估计净处理时间。',steps:['等待 '+w+' μs。','处理段 '+s+' μs，扣空测后约 '+(s-cost)+' μs。','完整响应 '+(w+s)+' μs。'],
          remedial:'将三个时刻同时减去触发时刻，观察哪些差值保持不变。'
        };
      }
      const dw=1+n%5,ds=5-n%5,margin=n%7-3,deadline=w+s+dw+ds+margin;
      return {
        prompt:'空闲等待 '+w+' μs，处理 '+s+' μs。负载下记录触发、进入、退出为 '+a+'、'+(a+w+dw)+'、'+(a+w+dw+s+ds)+' μs。总时限为 '+deadline+' μs，正余量表示提前。',
        fields:[choice('哪一段增量大？',['等待','处理','相同'],dw===ds?'相同':dw>ds?'等待':'处理','比较两段分别比空闲多了多久，不是比较当前段长。'),
          num('负载下余量',margin,'μs','总预算减退出与触发之间的时间差。'),choice('这两组能直接报告什么？',['观测最大响应','所有负载的最坏上界','算法独占时间'],'观测最大响应','还未排除其他负载和处理段内的抢占。')],
        hint:'把忙、闲两次分别写成等待加处理，按列相减。',steps:['等待增加 '+dw+' μs。','处理增加 '+ds+' μs。','样本最大响应 '+(w+s+dw+ds)+' μs，余量 '+margin+' μs，未证明全局上界。'],
        remedial:'先固定处理段恒为 10 μs，只把进入时刻向后挪 3 μs 并同步推迟退出，算一次总长变化。'
      };
    }
  };

  // 独立手算的答案随测试向量冻结。模型的错误系数和错误状态不能反向修改此表。
  const fixed = [
    // x, 位置, 时间, 标定值, 状态, 速度, 本次调用结束后应保存的行号
    [10,8191,0,0,0,null,1], [60,0,1000,25,1,7.32421875,2],
    [110,8191,2000,50,1,-7.32421875,3], [60,0,2000,25,2,null,3],
    [60,4095,3000,25,3,null,3], [60,0,3000,25,1,7.32421875,6]
  ];
  lessons['7-6'] = {
    dayBrief: {
      scene: "测速程序移植到 C 后，回放每圈 8192 格的编码器记录。位置依次为 8191、0、8191、0、4095、0 格，时刻为 0、1000、2000、2000、3000、3000 μs。",
      answer: "第 4 行与第 3 行同为 2000 μs。检查第 4 行结束时的历史行号，应仍为 3。第 5 行相对第 3 行恰差 4096 格，方向无法确定，也应拒绝。",
      expected: "先逐行对照标定值、状态和保存的历史行号，三项均须吻合。只在应输出速度的行比较数值，绝对误差不超过 0.01 转/分才合格。",
      reason: "第 4、5 行被拒后，末行仍从第 3 行的 8191 格算起。1000 μs 内前进 1 格，转速为 7.32421875 转/分。原实现六行都通过，有效行最大速度误差为零。",
      verify: "只把待测程序切到“速度系数少一位”。第 2 行速度从 7.32421875 降至 0.732421875 转/分，第 2、3、6 行均超差。恢复原实现后再检查六行。"
    },
    skill:'port-trace', name:'逐行回归与首错定位',
    question:'移植后第一处差异出现在哪一拍？',
    scene:'交付一段能脱离开发板运行的测速代码。输入每圈 8192 格，位置依次为 8191、0、8191、0、4095、0 格，时刻为 0、1000、2000、2000、3000、3000 μs。今天会把换算系数从每分钟 60000000 μs 改小十倍。',
    goal:'对照标定、状态、历史与速度，指出首次不一致的位置，复跑故障版和恢复版。',
    recall:'第 4 行与前一行时刻相同。怎样检查它有没有悄悄改掉下一帧的计算起点？',
    prediction:'只把换算系数改小十倍，其他逻辑正确。第一处差异应出现在哪行？',
    options:['第 1 行','第 2 行','第 4 行','不会出现差异'],
    controls:[pick('bug','待测程序',['原实现','速度系数少一位','拒绝行仍写历史','标定偏置多 1','把半圈错报为时间重复']),
      slide('tol','速度容差','转/分',0,0.1,0.01,0.005)],
    fault:{bug:1},
    run({bug,tol}){
      let history=null;
      const ref=[],actual=[],errors=[],fail=[];
      const rows=fixed.map(([x,p,t,y,code,target,refRow],i)=>{
        const r=step(history,{p,t,row:i+1},bug);
        history=r.history;
        const value=x*0.5-5+(bug===3?1:0);
        const status=bug===4 && r.status===3 ? 2 : r.status;
        const delta=target!==null && r.rpm!==null ? Math.abs(target-r.rpm) : null;
        const mismatch=[];
        if(value!==y)mismatch.push('标定');
        if(status!==code)mismatch.push('状态');
        if(history.row!==refRow)mismatch.push('历史');
        if((target===null)!==(r.rpm===null))mismatch.push('速度有效性');
        if(delta>tol)mismatch.push('速度超差');
        ref.push(target);actual.push(r.rpm);errors.push(delta);
        if(mismatch.length)fail.push(i);
        return [i+1,x+' / '+p+' / '+t,y+' → '+value,reason[code]+' → '+reason[status],
          refRow+' → '+history.row,show(target)+' → '+show(r.rpm),mismatch.join('、')||'通过'];
      });
      const mark=fail[0]??-1;
      const explain=[
        '第 2 行用 +1 格和 1000 μs 得到 60000000 ÷ 8192000。第 4、5 行被拒，最后一行仍从第 3 行出发。',
        '第 2 行的分子由 60000000 降至 6000000。第 3 行方向相反，也要比较绝对误差。恢复原实现，再看首次偏差是否消失。',
        '第 4 行虽然仍报时间重复，历史却已写成位置 0。第 5 行由此得到 +4095 格，绕过了本应触发的半圈检查。',
        '首帧速度为空，标定仍要算。原始量 10 按 0.5 × 10 − 5 得到 0，待测程序返回 1。',
        '第 5 行时间已前进 1000 μs，位置相差半圈。两个程序都拒绝并不保证错误码相同。'
      ][bug];
      return {
        columns:['行号','原始量 / 格 / μs','标定','状态','历史行','速度（转/分）','核对'],rows,
        lines:[curve('冻结预期',ref),curve('程序输出',actual),curve('偏离预期的绝对值',errors)],
        unit:'转/分',mark,
        verdict:(mark<0?'6 行全部通过':'第 '+(mark+1)+' 行首次不同（'+rows[mark][6]+'），共 '+fail.length+' 行不通过')+
          '。可对比的有效行最大速度误差为 '+show(Math.max(...errors.filter(v=>v!==null)))+' 转/分。',
        explain:'表中左边为冻结预期，右边为模拟输出。'+explain+' 速度允许相差 '+tol+' 转/分，状态和历史都须完全吻合。'
      };
    },
    terms:[['回归测试','换一版程序，重跑曾证明行为的输入和独立预期。','同一行允许速度差 0.01 转/分。','速度都为空也可能报错原因不同。'],
      ['首个差异','按原输入顺序最先与预期不符的地方。','若第 4 行写错位置，第 5 行才可能出现几千转/分的速度误差。','最大误差所在行未必是根因。']],
    principle:'先按轴号和行号核对数量、缺失与重复，再检查标定值、状态和下一次要读的历史。仅当预期与实际速度都有效时，令 v 为实算、r 为参考（转/分），ε ≥ 0 为允许绝对误差（转/分）。通过条件为 |v−r| ≤ ε。首次异常行用于排查，最大误差只描述偏离程度。本例标定值是精确的半格倍数。',
    code:'// 复跑时先核对行号、状态、标定和历史，再检查速度。\nassert got.ids == ref.ids\nfor a, b in zip(got.rows, ref.rows):\n    assert (a.status, a.y, a.history) == (b.status, b.y, b.history)\n    if b.status == 1:\n        assert abs(a.rpm - b.rpm) <= 0.01\n    else:\n        assert a.rpm is None',
    trap:'若只取两边都有的有效行，漏算、误拒和重复都会逃过验收。先比编号与有效性。',
    next:'给第 8 周留一份逐行报告、一份确认能失败的输入和触发、进入、退出的记录模板。主机复跑与板上实测分列。',
    practice:'切换到“拒绝行仍写历史”，记下先错的是状态、历史还是速度。恢复原实现后对照第 6 行。按原课命令用本地编译器再跑一次。',
    variant(track,n){
      const first=1+n%3, tol=10+Math.floor(n/3)%7;
      if(track==='theory'){
        const errors=[0,0,0,0,0];
        errors[first-1]=tol;errors[first]=tol+1+n%4;errors[4]=tol+20+n%11;
        return {
          prompt:'五行均有效。速度绝对误差依次为 '+errors.join('、')+'，单位均为 0.001 转/分。容差为 '+tol+' 个相同单位，允许等于容差。行号从 1 起。',
          fields:[num('首次超差行号',first+1,'行','找第一个严格大于容差的数，等于容差仍合格。'),
            num('最大速度误差',errors[4]/1000,'转/分','把最大读数的计量单位换成转/分。',0.00001)],
          hint:'把等于上限的行先划为通过，再往后看。',
          steps:['第 '+first+' 行正好为 '+tol+'，仍在容差内。','第 '+(first+1)+' 行的 '+errors[first]+' 首次越限。','第 5 行最大，'+errors[4]+' × 0.001 = '+errors[4]/1000+' 转/分。'],
          remedial:'只看误差 9、10、11 和上限 10，分别标通过或拒绝，再写下第一条拒绝行号。'
        };
      }
      const pos=15+n%83, reject=2+n%3, wrong=pos+1+n%5;
      return {
        prompt:'第 '+(reject-1)+' 行有效，位置 '+pos+' 格。第 '+reject+' 行时间重复、位置 '+wrong+' 格，两端均拒绝，但移植版仍把它写入历史。第 '+(reject+1)+' 行到达时位置 '+(pos+4)+' 格，时间已前进。所有更早记录均通过，要求同时核对状态、历史和速度。',
        fields:[num('首个差异行号',reject,'行','检查拒绝退出前是否有写入，不能只看下一行速度。'),
          num('移植版下一行采用的位移',pos+4-wrong,'格','按实际被覆盖的历史位置求有符号差。'),
          choice('修复后的历史策略',['拒绝前提交','拒绝时清空全部','通过校验后才提交'],'通过校验后才提交','保留最近一条有效位置和时间这对记录。')],
        hint:'把调用结束后存的格数写在每一行末尾。',
        steps:['原历史为 '+pos+' 格。','第 '+reject+' 行退出时错误提交 '+wrong+' 格，已和参考分叉。','下一行实算 '+(pos+4)+' − '+wrong+' = '+(pos+4-wrong)+' 格。修复后应从有效历史算出 +4 格。'],
        remedial:'两格纸分别记输出状态和保存位置，模拟一次先写后拒绝的调用。'
      };
    }
  };
})();
