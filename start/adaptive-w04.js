/* 第 4 周。沿用原课的合成输入，先分离噪声与阶跃，再把前端、采样和交付放回同一链路。
 * 计算函数不读写页面或学习记录，导出、单步、锁定基线与考题使用同一计量口径。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const r=(x,d=6)=>Number(x.toFixed(d));
  const range=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const mode=(key,label,options,value=0)=>({key,label,options,value});
  const number=(label,answer,unit,why,tol=0)=>({label,answer,unit,tol,why});
  const select=(label,options,i,why)=>({label,options,answer:options[i],why});
  const series=(label,values)=>({label,values});
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const sum=a=>a.reduce((acc,x)=>acc+x,0);

  // 由 NumPy 的 np.random.default_rng(42).normal(0,1,200) 产生，保留 12 位有效数字。
  // 在浏览器断网时也用同一个噪声实现，换物理量后按噪声输入比例缩放为毫米。
  const seed42=[
    0.304717079754, -1.03998410624, 0.750451195806, 0.940564716391, -1.95103518865, -1.30217950686, 0.127840403167, -0.316242592344,
    -0.0168011575043, -0.853043927574, 0.879397974863, 0.777791935429, 0.0660306975612, 1.12724120697, 0.467509342252, -0.859292462883,
    0.368750784082, -0.958882600829, 0.878450301307, -0.0499259109863, -0.184862363545, -0.680929544404, 1.22254133867, -0.154529482069,
    -0.428327822163, -0.352133550488, 0.532309185553, 0.365444064364, 0.412732611596, 0.430821003008, 2.14164760087, -0.406415016385,
    -0.512242729072, -0.813772728248, 0.615979422575, 1.12897229272, -0.113947457655, -0.840156476963, -0.824481215691, 0.650592787825,
    0.743254171203, 0.543154268305, -0.665509707289, 0.232161323067, 0.116685809141, 0.218688596729, 0.871428777948, 0.223595548775,
    0.678913563072, 0.0675790694889, 0.28911939869, 0.631288225839, -1.45715581986, -0.319671216357, -0.470372654293, -0.638877848243,
    -0.275142251227, 1.49494131123, -0.865831115693, 0.968278354591, -1.68286977162, -0.334885029986, 0.162753065105, 0.586222331359,
    0.711226579793, 0.7933472352, -0.348725072248, -0.462351792665, 0.857975881257, -0.191304324882, -1.27568632334, -1.133287214,
    -0.919452286002, 0.497160744054, 0.142425736071, 0.690485354068, -0.427252646337, 0.158539691077, 0.625590393967, -0.30934653972,
    0.456775237557, -0.661925941067, -0.363053846565, -0.381737893998, -1.19583964559, 0.486972480786, -0.469402340203, 0.0124941187277,
    0.480746658906, 0.44653117603, 0.665385108973, -0.0984854845094, -0.423298312044, -0.0797182109064, -1.68733443396, -1.44711247242,
    -1.32269961235, -0.997246827601, 0.399774226723, -0.90547905536, -0.378162554039, 1.29922829779, -0.356263971061, 0.737515568467,
    -0.93361768001, -0.205437557868, -0.950022054911, -0.339033075901, 0.840308137457, -1.72732042319, 0.434423643546, 0.237735602332,
    -0.594149955697, -1.44605785439, 0.0721295077139, -0.529492709064, 0.232676211355, 0.0218521455234, 1.60177889132, -0.239355627473,
    -1.02349749262, 0.179275634956, 0.219996683972, 1.35918757524, 0.835111245915, 0.35687105915, 1.46330289122, -1.18876305432,
    -0.63975153275, -0.926575941406, -0.389809803156, -1.37668614756, 0.635150946814, -0.222222697099, -1.4708062945, -1.01557908121,
    0.31351384745, 0.838126567894, 1.99673089169, 2.91386246601, 0.414409433276, -0.989538120032, -2.13204628073, 0.267711462344,
    -0.81294109531, -0.41535726018, -0.61209679906, -0.140790886416, 1.06598023079, 0.157048567445, -0.158634837039, -1.03565375283,
    -1.6746829447, -0.486307909073, -0.0537825508183, 1.76792991358, 0.130274521473, 0.982739511023, -0.499295598539, -1.18494376642,
    -0.965116762232, -0.725226064536, 2.12846973244, -0.821386679224, 0.838489203736, -0.902927178087, 0.931573012874, 0.384950966106,
    -0.156637897658, -0.0407625261354, -0.654787695429, 0.446072201482, -0.454983480341, -1.22560576377, -1.27793757432, 0.172587917722,
    1.57909125641, 0.159991613573, -0.11863832611, 0.285826139603, 1.30600174171, 0.219382501364, -0.410927230834, 1.10628871006,
    0.428756438462, 1.535755992, 0.183234437222, -1.22446903172, -1.36815919925, 1.65092793223, 1.72366572078, -0.179519213283,
    -0.383187321136, 1.46144429224, -1.10704568204, -0.894727018956, 0.643326794689, -0.39460512286, -0.00512186672007, -0.163442898525
  ];
  function sigma(samples){
    const a=samples.slice(10),mean=sum(a)/a.length;
    return Math.sqrt(sum(a.map(x=>(x-mean)**2))/a.length);
  }
  // 仅用于零均值静止偏差。先把不足 N 的历史视为零，再统一舍弃最初十点。
  function average(a,N){
    let total=0;
    return a.map((v,i)=>{total+=v-(i>=N?a[i-N]:0);return total/N});
  }
  const onset=N=>Math.ceil(9*N/10)-1;
  /**
   * 理想阶跃的唯一计量入口，供日课、读本、实验图和短测在各自的条件下调用。
   * points 为等权平均点数，period 为相邻采样间隔（毫秒），step 从 1 起。
   * 返回按旧到新排列的读数、未舍入的显示位置与相对上次更新的增量（毫米），
   * 以及从首次采到 200 mm 起算的经过时间、九成门槛和第一次达标的次数与时间。
   * 固定例题传入自身的周期，调用不会读取或改写用户正在操作的实验断点。
   */
  function filterWindow({points,period,step}){
    if(!Number.isSafeInteger(points)||points<1||points>1024||
      !Number.isFinite(period)||period<=0||!Number.isSafeInteger(step)||step<1)
      throw new RangeError('请使用正整数点数和采样次数，采样周期应大于 0 ms。');
    const old=100,current=200,changed=Math.min(points,step),firstStep=onset(points)+1;
    const samples=seq(points,i=>i<points-changed?old:current);
    return {points,period,step,samples,changed,firstStep,
      mean:((points-changed)*old+changed*current)/points,
      delta:step<=points?(current-old)/points:0,threshold:old+0.9*(current-old),
      time:(step-1)*period,t90:(firstStep-1)*period};
  }
  window.RiverFilterWindow=filterWindow;
  const limit=(v,b)=>v<=b+1e-10;
  const noiseFor=(taps,scale)=>sigma(average(seed42,taps))*scale;
  // 窗口按旧到新排列，当前样本系数放在最后，其他四项共同分配余下权重。
  const weights=w=>[(1-w)/4,(1-w)/4,(1-w)/4,(1-w)/4,w];
  const weighted=(a,w)=>{
    const coefficients=weights(w);
    return r(sum(a.map((v,i)=>v*coefficients[i])));
  };
  lessons['4-1']={
    dayBrief: {
      scene: "电子秤每 1 ms 称一次，把最近五个读数各乘 0.2 后相加。此前四次都读到 0 g，放上 1 g 砝码后保持不动，第一次读到 1 g 记为第 0 拍。",
      answer: "不能。正常五个读数从首到尾隔 4 ms。如果中间漏了两次采样，留下的五个读数就跨了 6 ms。需要先查采样时刻，才能把点数换成时间。",
      expected: "砝码放稳后，传感器原始读数保持 1 g。逐次检查显示值何时首次达到 0.9 g，再看显示值最终能否稳定在 1 g。",
      reason: "每次用 1 g 换掉一个 0 g，显示值增加 1 × 0.2 = 0.2 g。第 3 拍只有 0.8 g，到第 4 拍才显示 1 g，首次达到九成，共用 4 ms。",
      verify: "只把输入切成脉冲，让传感器仅在第 0 拍读到 1 g。查看五个读数，显示值应连续五次为 0.2 g，到第 5 拍才归零。"
    },
    skill:'fir-window',name:'用历史与权重推一拍',
    question:'五个乘加为什么让阶跃变慢？',
    scene:'第 3 周归档的称重记录有两种突变。一次只持续 1 ms，另一次放上砝码后保持不动。把变化量换算成 1 g，每毫秒采一个值。先设此前四拍均为 0 g，五个权重各为 0.2，判断跳变会在输出里留多久。',
    goal:'按时间顺序排五个值，算一次加权求和，用脉冲和阶跃验证起始历史与权重顺序。',
    recall:'第 3 周有一种数据缺口会破坏等间隔假设。若缺掉中间两点，用最近五个数还能代表固定长度的时间窗吗？',
    prediction:'输入从 0 g 升至 1 g 并保持，首拍记为第 0 拍。首次达到变化量九成会在哪一拍？',
    options:['第 0 拍','第 2 拍','第 4 拍','第 5 拍'],
    controls:[mode('pulse','输入',['阶跃 · 维持新值','脉冲 · 只跳一拍']),range('current','当前值权重','倍',0,1,0.05,0.2),range('past','每个历史值','g',0,2,0.25,0)],
    fault:{pulse:1,past:0,current:0.6},
    run({pulse,current,past}){
      const w=weights(current).map(x=>r(x)),a=Array(5).fill(past);
      const rows=seq(8,k=>{
        const v=Number(!pulse||k===0);
        a.shift();a.push(v);
        return [k,v,weighted(a,current),a.join(' '),a.map((x,i)=>x+'×'+w[i]).join(' + ')];
      });
      const threshold=pulse?undefined:r(past+0.9*(1-past));
      const mark=pulse?rows.findIndex((a,k)=>k>0&&a[2]===0):
        past===1?-1:rows.findIndex(a=>past<1?a[2]>=threshold:a[2]<=threshold);
      const phrase=pulse?'最后一个非零输出之后首次归零':past===1?'前后值相同，九成时间无定义':'首次走完变化量九成';
      return {columns:['时间 / ms','输入 / g','输出 / g','旧 → 新 / g','本拍乘加 / g'],rows,
        lines:[series('输入',rows.map(a=>a[1])),series('五点加权',rows.map(a=>a[2]))],
        unit:'g',mark,...(mark!==-1&&!pulse?{threshold}:{}),
        verdict:`首拍输出 ${rows[0][2]} g。${phrase}${mark<0?'':'在 '+mark+' ms'}。`,
        explain:`首拍有四个 ${past} g 和一个 1 g，故 4 × ${past} × ${w[0]} + 1 × ${current} = ${rows[0][2]} g。下一拍窗口变成 [${rows[1][3]}]，输出 ${rows[1][2]} g。${pulse?'跟踪那次 1 g 从最新位移到最旧位，再离开。若初始历史非零，前几拍还带有旧值。':past===1?'把历史改成不同的值才能看到动态响应。':'九成门槛 '+threshold+' g，按变化方向判断首次跨线。'}`};
    },
    terms:[
      ['有限冲激响应（FIR）','一次单位脉冲单独引起的输出，有限拍后会归零。','1 g 脉冲乘当前系数 0.4，首拍贡献 0.4 g。','若此前还残留 5 g，首拍的总输出不一定是 0.4 g。'],
      ['卷积','固定一组权重，让它沿输入序列逐拍移动，每一拍相乘求和。','权重按新到旧为 0.7 和 0.3，新值 2 g、旧值 1 g，输出 1.7 g。','把权重颠倒会得到 1.3 g。完全等权的测试看不出这一错误。']
    ],
    principle:'k 是从 0 开始的拍号，x[k] 是当前读数，y[k] 是输出，都用 g。令当前权重 w 在 0～1 之间，其余四项各占 (1−w)/4。于是 y[k] = w x[k] + (1−w)(x[k−1]+…+x[k−4])/4。所有系数加起来为 1，常值填满后才保证输出还原。先用脉冲检查每个位置的系数，再用阶跃检查从旧值到新值的速度。采样间隔变化时，拍数无法直接当作毫秒数。',
    code:`def push(history, value, w):
    # history 保留先前四个读数，队首最旧。在改历史前先算完这一拍。
    output = value*w + sum(history)*(1-w)/4
    return output, history[1:] + [value]

history = [0] * 4
for k, value in enumerate([1, 0, 0, 0, 0, 0]):
    y, history = push(history, value, 0.2)
    print(k, round(y, 3))  # 再用 0.6 检查权重顺序`,
    trap:'只用常值测不出系数倒序。若把不足五项的历史直接丢掉，再除以实际项数，就改变了启动定义。',
    next:'第 4 周第 2 课把 0→1 的阶跃缩放到实际位移。保持同样的采样起点与历史填充值，否则窗口快慢无法公平对照。',
    practice:'切换到脉冲，令当前权重 0.6，核对第 0 至 5 拍。再将历史改成 0.5 g，说明哪一拍起两组输出相同。',
    variant(track,n){
      const w=[0.4,0.6,0.2,0.8,0.5][n%5],h=1+n%9,x=h+3+n%7;
      const a=[h,h+1,h+2,h+3],v=weighted([...a,x],w),v2=weighted([...a.slice(1),x,x],w);
      const wt=r((1-w)/4);
      if(track==='theory')return {
        prompt:`四个历史为 [${a.join('，')}] g，按旧到新。之后连续两拍读到 ${x} g。当前值权重 ${w}，剩余权重均分给之前四拍。求两次输出，最多保留四位小数。`,
        fields:[number('第一拍',v,'g','先把剩余权重平分给四项，不能把每项都乘当前权重。',0.00005),number('第二拍',v2,'g','去掉最旧项，让刚读过的值进入历史，重新算一次。',0.00005)],
        hint:'每拍都先冻结历史，再更新。用一张五格纸向左平移一格。',
        steps:[`历史系数 (1 − ${w}) / 4 = ${wt}。`,`第一拍 ${sum(a)} × ${wt} + ${x} × ${w} = ${v} g。`,`第二拍四项历史之和 ${sum(a.slice(1))+x} g，输出 ${v2} g。`],
        remedial:'退回两点平均。旧值 2 g 后连续来两个 4 g，分别在什么时刻丢掉旧值？'
      };
      const old=[h,h,h,h],target=weighted([...old,x],w);
      return {
        prompt:`秤稳定在 ${h} g，首个新值 ${x} g。当前权重 ${w}，旧四项均分剩余权重。实现启动时把历史清零。要与连续处理一致，预期首拍是多少，该修哪一项？`,
        fields:[number('连续处理首拍',target,'g','先把历史初值对齐，四项旧值共同占剩余权重。',0.00005),select('如何恢复',['带入前四次有效读数','用首个新值填满五项','把输出除以实际输入数'],0,'复跑前后的数据窗口应逐项一致。')],
        hint:'比较两条链路在首个新值之前分别记住了什么。',
        steps:[`连续处理时旧值合计贡献 ${r((1-w)*h)} g。`,`新值贡献 ${r(w*x)} g，合计 ${target} g。`,'清零漏掉了旧值的贡献。带回这四次读数，再验首拍。'],
        remedial:'把当前权重临时设成 0。若两个实现给出不同结果，差异只能来自哪一段输入？'
      };
    }
  };

  // 短测与原长课共用 onset、limit 和静止噪声模型。两条轨道分别判题，
  // 因而工程选窗失误不会改写数学结论。题号只还原条件，不读取实验页的进度。
  const quizStart=900000;
  function responseQuiz(index){
    const period=[1,0.5,2,0.25,1.5,0.75,1.25,1.75,2.5,3][index%10];
    const taps=5,rows=seq(taps,i=>filterWindow({points:taps,period,step:i+1}));
    const {firstStep,threshold,t90,delta}=rows[0],k=firstStep-1;
    const axis=rows.map(v=>v.time),outputs=rows.map(v=>v.mean);
    const origin=`你把第一次采到 200 mm 也算成了一个间隔。第一次更新记为 0 ms，试着数出达标前经过了几个 ${period} ms。`;
    const field=number('首次达标时刻',t90,'ms',`每次显示都取最近五个读数的平均值。先找出第一次达到或超过 ${threshold} mm 的更新，再从 0 ms 起计算间隔。`);
    field.hintFor=value=>{
      const t=Number(value);
      if(t===taps*period)return origin;
      if(t===(taps-1)*period/2)return `你填的是窗口中心相对最新读数的延迟。此时屏幕显示 ${outputs[2]} mm，尚未达到 ${threshold} mm。再往后检查每次更新。`;
      if(t===threshold||t===outputs.at(-1))return '你填的是位置读数，单位是毫米。请改填屏幕首次达标时已经经过的毫秒数。';
      return field.why;
    };
    return {
      signaturePrompt:`位移从 100 跳到 200 mm，窗口历史全为 100 mm。首个新样本在 0 ms，之后每 ${period} ms 采一次。五点等权平均何时首次达到 190 mm？`,
      prompt:`本题固定每 ${period} ms 采样一次。读头先停在 100 mm，连续五次读数都是 100 mm。读头在两次采样之间移到 200 mm 后保持不动。仪表每次显示最近五个读数的平均值。第一次采到 200 mm 记为 0 ms，只计平均造成的延迟。屏幕首次达到或超过 ${threshold} mm 时，已经过多久？`,
      fields:[field],axis,period,
      hint:`第一次更新只替换最早的一个 100 mm。此后每换进一个 200 mm，平均值再增加 (200 − 100) ÷ 5 = ${delta} mm。`,
      steps:[`位置变化量的九成对应 100 + 0.9 × (200 − 100) = ${threshold} mm。第一次更新时，原始读数已是 200 mm，最近五个读数为 ${rows[0].samples.join('、')} mm。平均值为 ${outputs[0]} mm，比原始读数少 ${200-outputs[0]} mm。`,
        `每次用 200 mm 替换一个 100 mm，显示值增加 ${delta} mm。经过 ${axis.join('、')} ms，屏幕依次显示 ${outputs.join('、')} mm。`,
        `第 ${firstStep} 次更新首次达标。第一次记为 0 ms，只相隔 ${k} 个周期，用时 ${k} × ${period} = ${t90} ms。窗口中心相对最新读数的延迟叫群延迟，等于 ${(taps-1)*period/2} ms。它描述波形的整体延迟，不能代替首次达到九成的时间。`],
      remedial:origin
    };
  }
  function deadlineQuiz(){
    const budget=3,cost=0,period=1;
    const {t90,threshold,mean,changed,points}=filterWindow({points:5,period,step:1+Math.floor((budget-cost)/period)});
    const timely=limit(t90,budget-cost);
    return {
      signaturePrompt:`位移从 100 跳到 200 mm，旧历史填满。首个新样本在 0 ms，采样周期 ${period} ms。五点等权平均必须在 ${budget} ms 内达到 190 mm，其余耗时为零。这套方案满足时限吗？`,
      prompt:`本题固定每 ${period} ms 采样一次。仪表显示最近五个读数的平均值。原先五次读数均为 100 mm，读头移到 200 mm 后保持不动。从第一次采到 200 mm 的 0 ms 起，屏幕必须在 ${budget} ms 内达到或超过 ${threshold} mm。其他环节耗时为零。五点方案能按时达标吗？`,
      fields:[select('五点方案',['满足时限','超过时限'],timely?0:1,`请比较屏幕首次达到 ${threshold} mm 的时刻与 ${budget} ms 时限。只看传感器的原始读数，无法判断屏幕能否按时达标。`)],
      hint:`从 0 ms 起到 ${budget} ms 为止，仪表共更新几次？检查最后五个读数里还有几个 100 mm。`,
      steps:[`截止到 ${budget} ms，仪表已读到 ${changed} 个 200 mm，最近五个读数里还剩 ${points-changed} 个 100 mm。屏幕显示 ${mean} mm，离 ${threshold} mm 还差 ${threshold-mean} mm。`,
        `屏幕首次达到九成变化量用时 ${t90} ms，可用时间为 ${budget-cost} ms。${timely?'五点方案按时达标。':`五点方案超时 ${t90-budget+cost} ms。`}`],
      remedial:'沿时间轴找到截止线，再看首次达到 190 mm 的点落在哪一侧。'
    };
  }

  lessons['4-2']={
    dayBrief: {
      scene: "读头原来停在 100 mm，传感器连续五次都读到 100 mm。读头移至 200 mm 后保持不动，仪表每 1 ms 更新一次最近五次读数的平均值，首次测得新位置记为 0 ms。",
      answer: "每收到一个新读数就移出最早的一个旧读数，第五次更新后旧读数全部移出。把从 0 升到 1 的阶跃响应乘以 100 mm，再加起点 100 mm，就得到显示位置。",
      expected: "固定练习只计滤波时间。显示位置要在 3 ms 内达到 100 + 0.9 × (200 − 100) = 190 mm。另用 200 个静止读数，去掉前 10 个再比较标准差。",
      reason: "每换入一个 200 mm，平均值增加 (200 − 100) ÷ 5 = 20 mm。3 ms 时只显示 180 mm，第五次更新在 4 ms 才显示 200 mm，比时限晚 1 ms。",
      verify: "保持 1 ms 采样间隔，只把窗口从五点改成九点。核对同一段静止数据，标准差从约 0.3977 mm 降到 0.2605 mm，首次达到 190 mm 的时间从 4 ms 增至 8 ms。"
    },
    skill:'filter-step-budget',name:'平滑度与响应预算',
    question:'更平滑的窗口一定更好吗？',
    scene:'位移从 100 mm 跳到 200 mm。历史全为 100 mm，第一个新样本在 0 ms，之后每隔 1 ms 采一次。五点平均要在 3 ms 内首次走完变化量的九成。另给同一段 200 点静止噪声，比较两种窗口能压低多少波动。',
    goal:'从首个新样本计时，按噪声和时限两条约束选窗口。写清没有合格方案时放弃的理由。',
    recall:'旧值何时离开五点窗口？第一课的单位阶跃，如何换算成带 100 mm 底数的读数？',
    prediction:'固定练习每 1 ms 采一次。五点平均第一次达到或超过 190 mm，是从首个 200 mm 读数起的第几毫秒？',
    options:seq(10,i=>i+' ms'),
    controls:[
      range('taps','窗口长度','点',1,11,1,5),
      range('period','采样周期','ms',0.25,3,0.25,1),
      range('noise','静止噪声尺度','mm',0,4,0.25,1),
      range('budget','总时限','ms',0,15,0.25,3),
      range('cost','其他环节已用','ms',0,10,0.25,0)
    ],
    fault:{taps:9,budget:5,cost:0,period:1},
    run({taps:N,period:T,noise,budget,cost}){
      const input=seed42.map(x=>x*noise),out=average(input,N);
      const rawSigma=sigma(input),s=sigma(out),deadline=r(budget-cost);
      const rows=seq(12,k=>{
        const {time,mean,samples}=filterWindow({points:N,period:T,step:k+1});
        return [r(time),200,r(mean,4),samples.join(' '),r(input[10+k],4),r(out[10+k],4)];
      });
      const {firstStep,t90}=filterWindow({points:N,period:T,step:1}),mark=firstStep-1;
      const verdict=limit(t90,deadline)?'在时限内':'超过时限';
      const choices=[5,9].filter(v=>limit(onset(v)*T,deadline));
      const compare=[5,9].map(v=>`${v} 点标准差 ${r(noiseFor(v,noise),4)} mm，九成用 ${r(onset(v)*T)} ms`).join('。');
      return {
        columns:['时刻 / ms','新样本 / mm','平均 / mm','窗口（旧 → 新）/ mm','静止偏差 / mm','滤后偏差 / mm'],
        rows,lines:[series('阶跃输入',rows.map(a=>a[1])),series(N+' 点平均',rows.map(a=>a[2]))],
        unit:'mm',threshold:190,mark,deadline,t90,sigma:s,rawSigma,
        verdict:`${N} 点${verdict}。首次到九成是 ${t90} ms，可用 ${deadline} ms。静止时原始标准差为 ${r(rawSigma,4)} mm，滤后为 ${r(s,4)} mm。`,
        explain:`门槛是 100 + 0.9 × (200 − 100) = 190 mm。窗口要有 ${mark+1} 个新值。第 1 个在 0 ms，第 ${mark+1} 个只隔 ${mark} 段，经过 ${mark} × ${T} = ${t90} ms。预算 ${budget} − ${cost} = ${deadline} ms。${compare}。只看时限，五点与九点中${choices.length?'可用 '+choices.join('、')+' 点':'两者都不满足'}。表中静止偏差另取种子 42 第 10 至 21 号样本，统计使用第 10 至 199 号。`
      };
    },
    terms:[
      ['九成响应时间','让输入突然跳变，记录输出第一次走完总变化量九成的时间。','从 20 mm 到 50 mm，九成线为 20 + 0.9 × 30 = 47 mm。','把终值直接乘 0.9 得到 45 mm，会忘记原来的 20 mm。'],
      ['总体标准差','把每个读数减掉均值，差值平方取平均后开平方，量纲回到原单位。','99、101 mm 的均值 100 mm，两点各偏 1 mm，标准差 1 mm。','恒定多报 3 mm 也能有零标准差，稳定不能替代校准。']
    ],
    principle:'窗口点数 N 是用于平均的读数个数。相邻两次采样间隔 T 毫秒。更新次数 k 从 1 起，第 k 次更新时经过了 (k−1)T 毫秒。历史为 100 mm，新读数为 200 mm。窗口内已有的新读数个数 m = min(k, N)，即 k 和 N 中较小的一个。显示位置为 [(N−m) × 100 + m × 200] ÷ N 毫米。达到九成至少需要 ⌈0.9N⌉ 个新读数，符号 ⌈ ⌉ 表示向上取整。首次达标时间为 (⌈0.9N⌉−1)T 毫秒。改用十点平均，第九次就显示 190 mm，还剩一个 100 mm。这里测的是无噪声阶跃，静止波动另用固定序列。第一次新读数之前的采样等待和之后的传输耗时要另算。',
    code:`import numpy as np
def compare(N, T_ms, noise_mm=1.0):
    # 静止段只量总体标准差。与读本相同，先滤波，再统一去掉开头十点。
    x = np.random.default_rng(42).normal(0, 1, 200) * noise_mm
    h = np.ones(N) / N
    y = np.convolve(x, h)[:len(x)]
    # 先算零历史的单位阶跃，再按旧位移和位移差还原毫米。
    s = np.convolve(np.ones(max(12, N)), h)[:max(12, N)]
    # 数组下标从 0 起，更新次数从 1 起。先转成次数，再换算经过的间隔数。
    k = np.flatnonzero(s >= 0.9 - 1e-12)[0] + 1
    return x[10:].std(), y[10:].std(), 100 + 100*s, (k-1)*T_ms

for N in (5, 9):
    before, after, y, t90 = compare(N, 1)
    print(N, round(before, 4), round(after, 4), t90, "ms")
    print(np.round(y[:N], 2))`,
    trap:'若你给第一个新值写了 1 ms，把首列改成 0、1、2…再数间隔。若只看标准差，把到达九成的时刻和时限线放在一起。换窗口前保持噪声种子、取样区间和采样周期不变。',
    next:'第 4 周第 3 课沿用单位阶跃与 t=0 起点。把平均窗口换成递推，再测首个达标时刻。到第 5 课还要把其他耗时加回去。',
    practice:'锁定五点基线，只把窗口改成九点。记录各自标准差和九成时间，再分别试 3、5、10 ms 时限。把已占用时间调到 1.5 ms，圈出因这项开销而改变的结论。',
    variant(track,n,scope='day'){
      // 复练先给同一噪声下的 5 ms 和 4 ms 两个预算，之后复用长课变式。
      // 5 ms 的既有题干、字段与签名完全保留，切换入口不能多算一次独立通过。
      const short=scope==='quiz'&&n>=quizStart,shorter=short&&n===quizStart+2;
      if(short){
        if(track==='theory')return responseQuiz(n-quizStart);
        if(n===quizStart)return deadlineQuiz();
        n=Math.max(0,n-quizStart-2);
      }
      if(track==='theory'){
        const N=[7,6,10,4,8,11,3,5,9][n%9],T=[0.5,2,1.5,0.25,1.25][n%5],a=20+5*(n%17),b=a+40+10*(n%4);
        const k=onset(N),q=a+0.9*(b-a);
        return {
          prompt:`探头从 ${a} mm 阶跃到 ${b} mm，历史都为旧值。第一个新值在 0 ms，等间隔 ${T} ms。用 ${N} 点等权平均，首次达到变化量九成的门槛和时刻是多少？`,
          fields:[number('门槛',q,'mm','把位移变化量乘九成，再加回起点。'),number('首次达标',k*T,'ms','第一个新样本在 0 ms。第 m 个新值只隔了 m−1 段。')],
          hint:'先把总变化分成与窗口一样多的等份。首次达到九成时，已换进几个新值？',
          steps:[`门槛 = ${a} + (${b} − ${a}) × 0.9 = ${q} mm。`,`至少要 ⌈0.9 × ${N}⌉ = ${k+1} 个新值。前一拍只有 ${k}/${N}。`,`第一个在 0 ms，跨过 ${k} 段才到目标，${k} × ${T} = ${k*T} ms。`],
          remedial:'先在纸上按 0、2、4 ms 排三个样本。一个手指标时间戳，另一个手指数间隔。第三点之前共过去几段？'
        };
      }
      const total=shorter?4:[5,10,6,10,8,12,7,5,9][n%9],cost=[0.5,1,2.5,1.5,0,1,1.5,1,2][n%9],T=[1,1,1,1,0.75,1.25][n%6];
      const max=[0.42,0.32,0.45,0.42,0.22][n%5],scale=[1,0.75,1.25,1][Math.floor(n/5)%4],allowed=total-cost;
      const candidates=[5,9].map(N=>({N,t:onset(N)*T,s:r(noiseFor(N,scale),3)}));
      const good=candidates.filter(v=>limit(v.t,allowed)&&limit(v.s,max));
      const options=['都不满足','只选五点','只选九点','两者均满足'];
      const choice=good.length===2?3:good.length===0?0:good[0].N===5?1:2;
      return {
        prompt:`新产品总时限 ${total} ms，采样与发送共用 ${cost} ms。周期 ${T} ms，首个新值出现在 0 ms，旧历史填满。要求九成响应不晚于剩余时限，且静止标准差 ≤ ${max} mm。本次合成数据中，五点与九点的标准差分别是 ${candidates[0].s}、${candidates[1].s} mm。哪些窗口同时达标？`,
        fields:[number('滤波可用时间',allowed,'ms','总时限里还包含已经花掉的采样与发送时间。'),select('可用窗口',options,choice,'逐行同时比较响应时间与噪声。越平滑的方案也可能先在时间上被排除。')],
        hint:'先列两列，经过的间隔数和静止波动。每列各划去超限者，保留两列都合格的行。',
        steps:[`剩余 ${total} − ${cost} = ${allowed} ms。`,...candidates.map(v=>`${v.N} 点需要 ${onset(v.N)} × ${T} = ${v.t} ms，标准差 ${v.s} mm。${good.includes(v)?'两项都通过。':(!limit(v.t,allowed)?'时限不通过。':'')+(!limit(v.s,max)?'波动不通过。':'')}`)],
        remedial:'拿 3 ms 预算，看一个静止波动仅 0.1 mm 却要等 4 ms 的方案。先不管第二列，只看第一列能不能保留它。'
      };
    }
  };


  // 递推状态是上一拍输出。先独立计算整段，再按指定切点执行两段，不能只比最终值。
  function recursive(xs,d,cut=-1,reset=false){
    let y=0;
    return xs.map((v,k)=>{
      if(k===cut&&reset)y=0;
      y+=(v-y)/d;
      return y;
    });
  }
  lessons['4-3']={
    dayBrief: {
      scene: "电子秤每 1 ms 采样一次，第 0 拍起读数由 0 g 变为 1 g 并保持。显示值从 0 g 起，每次补上与读数之差的三分之一。设备从第 4 拍起另开一批处理。",
      answer: "第 0 拍就是第一个新样本。经历五个间隔后到第 5 拍，共收到六个新样本。每个间隔 1 ms，所以经过了 5 ms。",
      expected: "第二批接着第一批的末值计算。把两批结果与连续计算的结果逐拍相减，检查交接处的差值是否为 0 g、首次达到 0.9 g 的时刻是否相同。",
      reason: "第 3 拍输出约 0.80247 g。第 4 拍补上剩余差距的三分之一，得到约 0.86831 g。两种处理方式起点相同，第 5 拍都达到约 0.91221 g。",
      verify: "只把第二批的初始值改成 0 g。第 4 拍分批输出降为约 0.33333 g，比连续计算少约 0.53498 g。对照前一拍，确认偏差从交接处开始。"
    },
    skill:'recursive-state',name:'递推与跨块状态',
    question:'把数据切成两段处理，接缝为何会跳？',
    scene:'归档回放按整段计算，设备按两批处理。沿用 1 ms 一拍、t=0 首个新值的约定，输入从 0 跳到 1 g 保持。每次向当前读数靠近差距的三分之一，初始输出为 0 g。第二批从第 4 拍开始。',
    goal:'在接缝定位分段输出第一次偏离整段的时刻，找出跨块必须保存的量。',
    recall:'昨天用九成时间量阶跃。从第 0 拍起，经历五个间隔时到了第几个样本？',
    prediction:'两批各自以 0 g 初始化。与整段计算相比，第一次不同会在哪里？',
    options:['第 0 拍','第 3 拍','第 4 拍','不会不同'],
    controls:[range('divisor','步进分母 d（每次走 1/d）','倍',1,6,1,3),range('cut','第二块首拍','拍',1,12,1,4),mode('reset','第二块初始化',['承接上块末值','重新清零'])],
    fault:{divisor:3,cut:4,reset:1},
    run({divisor:d,cut,reset}){
      const xs=Array(20).fill(1),full=recursive(xs,d),split=recursive(xs,d,cut,reset);
      const first=full.findIndex((v,k)=>Math.abs(v-split[k])>1e-10),hit=full.findIndex(v=>v>=0.9);
      const rows=xs.map((v,k)=>[k,v,r(full[k]),r(split[k]),r(split[k]-full[k]),k===cut?'第二块起点':'']);
      const prev=reset?0:full[cut-1];
      return {columns:['时刻 / ms','输入 / g','整段 / g','分段 / g','分段 − 整段 / g','边界'],rows,
        lines:[series('整段',full),series('分段',split)],unit:'g',threshold:0.9,mark:first<0?cut:first,
        verdict:`整段第 ${hit} 拍首次到九成。${first<0?'两条输出一致':'第 '+first+' 拍首次不同，分段比整段少 '+r(full[first]-split[first])+' g'}。`,
        explain:`第 ${cut-1} 拍整段输出 ${r(full[cut-1])} g。第二批用 ${r(prev)} g 起步，首拍 ${r(prev)} + (1 − ${r(prev)}) / ${d} ≈ ${r(split[cut])} g，整段为 ${r(full[cut])} g。${d===1?'系数为 1 时直接输出输入，无法检出清零错误。':reset?'清零制造了第二次启动。误差随后衰减，只看末尾容易漏掉。':'在处理下一批前保存上一拍输出，即可复现整段。'}`};
    },
    terms:[['递推','每一拍拿上一次的结果算新结果。','上次输出 6 g，本次输入 12 g，只走差距的三分之一，新输出 8 g。','若第二块先清零，首个新输出会是 4 g。']],
    principle:'k 是拍号，x[k] 是本次输入，y[k−1] 是上次输出，单位 g。令 d 为正数，这里取 1 至 6，系数 α=1/d。先算差距，再走其中一部分，y[k]=y[k−1]+α(x[k]−y[k−1])。对于由 0 跳到 1 的输入，剩余差距每拍乘 1−α，故第 k 拍输出为 1−(1−α)^(k+1)。0<α<1 时，一次脉冲的影响在数学上不会有限拍归零，称一阶无限冲激响应滤波器（IIR）。一个通道只需存自己的上次输出。',
    code:`def block(xs, previous, d=3):
    samples = []
    for value in xs:
        previous += (value-previous)/d
        samples.append(previous)
    return samples, previous  # 下次调用使用第二项，空块也保留状态

x = [1] * 12
whole, _ = block(x, 0)
first, last = block(x[:4], 0)
for initial in (0, last):
    second, _ = block(x[4:], initial)
    rows = zip(whole, first+second)
    print(next((k for k,(a,b) in enumerate(rows) if abs(a-b)>1e-9), "一致"))`,
    trap:'末端数值接近不能证明接缝无错。用 α=1 或接缝前输出恰好为零的样本测试，清零缺陷会隐藏。',
    next:'第 5 课比较递推与平均窗口的响应预算。第 7 周移植 C 版时把末值放进每路独立的状态结构。',
    practice:'选重新清零，把第二块起点前后各一行复制到对照表。只改初始化为承接末值，复查首个差异。再把 d 调为 1，构造一个测不出故障的输入。',
    variant(track,n){
      const d=[4,2,5,3][n%4],v=6+n%13,x=v+d*(1+n%5),next=v+1+n%5,cut=2+n%8;
      if(track==='theory')return {
        prompt:`上块最后输出 ${v} g，下块首个输入 ${x} g，每拍只走差距的 1/${d}。正确接续与错误清零的首拍输出各是多少？非整数最多保留五位小数。`,
        fields:[number('承接末值',next,'g','差距除以分母是增加量，别漏了原有读数。'),number('清零后',r(x/d,5),'g','清零要同时替换旧基数与差距中的旧值。',0.00001)],
        hint:'把旧输出单列成一个变量。两次只改这个变量。',
        steps:[`正确旧值 ${v} g，差距 ${x-v} g。`,`向前走 ${(x-v)/d} g 后得到 ${next} g。`,`清零后从 0 起算，${x}/${d} = ${r(x/d,5)} g。`],
        remedial:'先取上一拍 10 g，输入 10 g。差距为 0 时新输出应该是多少？'
      };
      return {
        prompt:`第 0 拍起输入恒为 ${x} g，从零启动，每次走差距的 1/${d}。前 ${cut} 个样本属于 A 块，其余给 B 块。B 块又从零启动。找第一处偏差，如何让批处理对齐？`,
        fields:[number('首个不同的拍号',cut,'拍','第一块最后的编号比它包含的样本数小 1。'),select('B 块初值',['A 块最后一次输出','A 块最后一次输入','B 块首个输入'],0,'差距由前一拍已经走到的位置决定。')],
        hint:'先画竖线分隔两批，再看右侧的第一个编号。',
        steps:[`A 块覆盖第 0 至 ${cut-1} 拍。`,`A 末值约为 ${r(x*(1-(1-1/d)**cut),4)} g，大于零。`,`清零让第 ${cut} 拍回到 ${r(x/d,5)} g。用 A 末值初始化即可消掉这次偏差。`],
        remedial:'第一块只保留一个非零样本，第二块保持相同输入。比较清零和保留末值各自下一步走多远。'
      };
    }
  };


  // 输入以 Hz、nF 为单位。前端假定无额外负载，数字谱只标记已知分量的理论落点。
  const gainAt=(f,cap)=>1/Math.hypot(1,2*Math.PI*f*15800*cap*1e-9);
  const folded=(f,fs)=>Math.abs(f-Math.round(f/fs)*fs);
  lessons['4-4']={
    dayBrief: {
      scene: "采集板让 100 Hz 有用信号和 2 kHz 干扰先通过 15.8 kΩ 电阻与 33 nF 电容组成的低通电路。两路输入峰值各为 100 mV，正弦信号稳定后按 8000 Hz 采样。",
      answer: "不能。若两路信号在全部采样时刻的读数相同，处理同一串数字无法辨认来源。可以改变采样率再采一段，比较干扰和有用信号的频率变化。",
      expected: "希望保留 100 Hz 信号并削弱 2 kHz 干扰。记录两路信号通过电路后的峰值，再检查采样后能否按频率区分两个分量。",
      reason: "电阻乘电容得到时间常数 521.4 μs。低通电路对高频衰减更强，100 Hz 峰值剩 95.03 mV，2 kHz 只剩 15.09 mV。两种频率都低于采样率的一半。",
      verify: "只把电容增至 100 nF，核对有用信号损失从 4.97% 增至 29.03%，干扰峰值从 15.09 mV 降至 5.03 mV。采样率不变，两处峰的频率不变。"
    },
    skill:'analog-alias',name:'采样前的频率取舍',
    question:'哪些噪声进入 ADC 后已无法分开？',
    scene:'第 3 周的归档里有 100 Hz 有用信号，另有 2 kHz 干扰，两者进入低通前峰值都为 100 mV。模数转换器（ADC）前串 15.8 kΩ 电阻，电容接地。先假定输入端阻抗很高、连续正弦已稳定，之后均匀采样。',
    goal:'同时报告有用信号的损失和干扰采样后的频率，指出需要回到采样之前处理的情况。',
    recall:'若两个连续信号在每个采样点都恰好相同，单看这份记录能否区分它们？',
    prediction:'把电容从 33 nF 换到 100 nF，保持 8000 Hz 采样。假定干扰在低通之前进入，哪个观测量会改变？',
    options:['只改干扰峰位置','只改两种分量的幅度','幅度与峰位置一起变','都不变'],
    controls:[range('cap','低通电容','nF',1,150,1,33),range('fs','采样率','Hz',1000,8000,20,8000),mode('after','干扰注入点',['低通之前','低通之后'])],
    fault:{cap:100,fs:1900,after:0},
    run({cap,fs,after}){
      const f=folded(2000,fs),loss=100*(1-gainAt(100,cap)),amp=after?100:100*gainAt(2000,cap);
      const freqs=[0,20,50,100,150,200,250,300,400,500,600,700,800,900,1000,1250,1500,1750,2000,2250,2500];
      const rows=freqs.map(x=>[x,r(100*gainAt(x,cap),3),folded(x,fs),x===100?'有用分量':x===2000?'干扰频率':'扫频']);
      const bins=[...new Set([0,fs/2,...[100,f].flatMap(x=>[Math.max(0,x-5),x,Math.min(fs/2,x+5)])])].sort((a,b)=>a-b);
      const peaks=bins.map(x=>[x,x===100?r(100-loss,3):0,x===f?r(amp,3):0]);
      return {columns:['输入频率 / Hz','模拟幅度保留 / %','折回频率 / Hz','用途'],rows,
        lines:[series('低通幅频',rows.map(a=>a[1]))],mark:rows.length-3,unit:'%',
        aux:{title:'按已知来源标记的理论谱线，重合时只能观测到合成值',columns:['采样后 / Hz','有用 / mV','干扰 / mV'],rows:peaks,
          lines:[series('有用分量',peaks.map(a=>a[1])),series('干扰分量',peaks.map(a=>a[2]))],mark:bins.indexOf(f),unit:'mV'},
        verdict:`主信号幅度损失 ${r(loss,2)}%。干扰分量峰值为 ${r(amp,2)} mV，折回 ${f} Hz。${f===100?'两者同频，单通道数字滤波无法按来源拆分。':'两者落点不同，还需检查记录时长与滤波器过渡带。'}`,
        explain:`电阻与电容乘积为 ${r(15.8*cap)} μs。${after?'干扰绕过低通，因此不受电容控制。':'将 2000 Hz 代入幅频式，幅度剩 '+r(amp,2)+'%。'}最近的采样率倍数是 ${Math.round(2000/fs)} × ${fs} Hz，差的绝对值 ${f} Hz。图上把两项单独画出，实际观测还要按相位叠加。${f===0||f===fs/2?'落在直流或奈奎斯特频率时，图示取同相上界，换采样相位甚至可全为零。':''}`};
    },
    terms:[['混叠','同一列样本可能来自不同频率的连续波。','采样率 900 Hz 时，800 Hz 的余弦与 100 Hz 的余弦在相同零相位下采样相同。','数字低通若削掉这条 100 Hz 谱线，会同时伤及同频信号。'],['幅频响应','逐个改变输入正弦的频率，比较稳态输出与输入的振幅比。','100 mV 变为 70 mV，幅度保留 70%。','幅度保留 70% 与功率保留 70% 含义不同。']],
    principle:'f 是输入频率，fs 是每秒采样数，单位均为 Hz，fs>0。R 为电阻（Ω），C 为电容（F），均为正。1 nF=10⁻⁹ F。对一阶电阻电容低通，电容阻抗幅值为 1/(2πfC)，与电阻相位差 90°，分压幅度比为 1/√(1+(2πfRC)²)。先算保留比例，再取 1 减去它才是损失。均匀采样实余弦只看 0 到 fs/2 的落点，取 f 与最近的 fs 整数倍之差的绝对值。两个过程分别改变幅度与频率标记。',
    code:`from math import pi, hypot
def front_end(f_hz, sample_hz, cap_nf):
    rc_s = 15800 * cap_nf * 1e-9
    retained = 1 / hypot(1, 2*pi*f_hz*rc_s)
    peak_hz = abs(f_hz-round(f_hz/sample_hz)*sample_hz)
    return retained, peak_hz

for fs in (8000, 1980, 1940, 1900):
    for f in (100, 2000):
        ratio, peak = front_end(f, fs, 33)
        print(fs, f, round(100*ratio, 2), "%", peak, "Hz")`,
    trap:'只换采样率不能改变采样前已经损失的幅度。干扰若在低通之后耦入，加大这颗电容只会让有效信号损失更多。',
    next:'把信号保留比例和干扰落点写回第 3 周的干扰表。周末把实际注入点和截止频率标到链路上。',
    practice:'锁定 33 nF 的基线，改为 100 nF。再固定电容，依次将采样率设成 1980、1940、1900 Hz。对比两张图里哪个量跟着变化。',
    variant(track,n){
      const signal=50+10*(n%8),noise=1600+100*(n%11);
      const f=n%3===1?signal+30:signal,fs=noise+(n%2?f:-f),same=signal===f;
      const theory=track==='theory';
      const cap=20+5*(n%13),ret=100*gainAt(signal,cap);
      return {
        prompt:theory?`有效分量 ${signal} Hz，模拟干扰 ${noise} Hz，均匀采样 ${fs} Hz。在单通道、不掌握两者相位时，干扰折回哪里？按落点能否分开？`:
          `输入 ${signal} Hz 的 100 mV 正弦，15.8 kΩ 与 ${cap} nF 构成一级无负载低通。2 kHz 干扰在低通${n%2?'前':'后'}叠加。求有效信号峰值，保留两位小数，并判断加大该电容对干扰的作用。`,
        fields:theory?[number('折回频率',folded(noise,fs),'Hz','取与最近的采样率整数倍之间的距离。'),select('单通道判断',['同频，来源无法靠频率区分','落点不同，还需核对分辨率','超过半采样率就会消失'],same?0:1,'先对比两个采样后的频率，再考虑识别条件。')]:
          [number('有效峰值',r(ret,2),'mV','把 nF 换成 F，再用输入峰值乘保留比例。',0.005),select('干扰幅度',['加大电容会减弱该干扰','干扰绕过电容，幅度不变','电容改变干扰的输入频率'],n%2?0:1,'从注入点往下游看，电容是否在这条路径上？')],
        hint:theory?'对照有效信号和干扰与采样率的差值。':'先画信号路径和干扰路径，再代入幅频关系。',
        steps:theory?[`最接近 ${noise} Hz 的采样率倍数为 ${fs} Hz。`,`|${noise} − ${fs}| = ${f} Hz。`,same?'落在同一频率。换采样率或在采样之前处理。':'位置不同。再检查观察时长能否分开这两个峰。']:
          [`RC = ${r(15.8*cap)} μs。`,`100 / √(1+(2π × ${signal} × ${r(15.8*cap)} × 10⁻⁶)²) ≈ ${r(ret,2)} mV。`,n%2?'干扰先进入电路，也会被衰减。':'干扰在电容后加入，需追查该段耦合。'],
        remedial:'画三点，分别写信号源、电容、采样器。将干扰箭头放在电容前后，圈出它实际经过的元件。'
      };
    }
  };

  // 取统一时间零点。三个候选的响应时间按样本序号计算，其他开销只算不重叠的时段。
  function responses(period){
    const input=Array(16).fill(1),slow=recursive(input,3);
    return [onset(5),onset(9),slow.findIndex(v=>v>=0.9)].map(k=>r(k*period));
  }
  const names=['五点平均','九点平均','一阶递推'];
  const deviations=[noiseFor(5,1),noiseFor(9,1),sigma(recursive(seed42,3))];
  lessons['4-5']={
    dayBrief: {
      scene: "电子秤和关节控制器都每 1 ms 采样一次，从物理量突变到交付九成响应的期限分别为 10 ms 和 5 ms。等待首个新样本用 1 ms，末次计算和传输各用 0.25 ms。",
      answer: "模拟电路从输入变化到输出稳定的时间要在采样前测量。先标出输入突变和模拟输出满足误差要求的时刻，再对齐首个有效采样，避免把重叠的等待算两次。",
      expected: "暂不计模拟电路的建立时间。先扣除采样等待、计算和传输，电子秤留给滤波 8.5 ms，关节只剩 3.5 ms。按时的方案再比较静止波动。",
      reason: "五点平均、九点平均和一阶递推分别用 4、8、5 ms。加上 1.5 ms 后，电子秤三种都按时，九点平均的静止波动最小。关节最快也要 5.5 ms，超时 0.5 ms。",
      verify: "只把首个新样本的等待时间降至 0.5 ms。五点平均的总耗时变为 0.5 + 4 + 0.25 + 0.25 = 5 ms，刚好满足关节时限，没有剩余时间。"
    },
    skill:'latency-allocation',name:'端到端时间预算',
    question:'电子秤的参数能搬到关节反馈吗？',
    scene:'用同一批归一化静止噪声和单位阶跃比较三个滤波器。电子秤允许 10 ms，关节反馈只给 5 ms。统一从物理量突变开始计时，各段串行。模拟前端建立时间先设为零，最后留给整链实测。',
    goal:'先扣除等待采样、计算与传输，再比较三个滤波器，在合格者中按波动挑选。',
    recall:'上一课测的是模拟幅度变化。若前端响应也变慢，应在采样前还是采样后记录这段时间？',
    prediction:'五点平均每毫秒取一个样本，另等采样 1 ms、计算 0.25 ms、传输 0.25 ms。只按时间，哪些产品可用？',
    options:['两者都可用','只适用于电子秤','只适用于关节','两者都不行'],
    controls:[range('wait','等到首个新样本','ms',0,1,0.25,1),range('compute','最后一拍计算','ms',0,2,0.25,0.25),
      range('send','传输与交付','ms',0,4,0.25,0.25),range('scale','电子秤总时限','ms',5,15,0.5,10),range('joint','关节总时限','ms',2,10,0.5,5)],
    fault:{wait:1,compute:1,send:4,scale:9,joint:5},
    run({wait,compute,send,scale,joint}){
      const spent=r(wait+compute+send),cost=responses(1);
      const rows=cost.map((t,i)=>[names[i],wait,t,compute,send,r(spent+t),r(scale-spent-t),r(joint-spent-t),r(deviations[i],4)]);
      const best=b=>{
        const ok=rows.filter(a=>limit(a[5],b)).sort((a,b)=>a[8]-b[8]);
        return ok.length?'选'+ok[0][0]+'，标准差 '+ok[0][8]:'没有按时方案';
      };
      return {columns:['方法','等采样 / ms','滤波 / ms','计算 / ms','传输 / ms','总计 / ms','秤余量 / ms','关节余量 / ms','归一化标准差'],rows,
        lines:[series('总耗时',rows.map(a=>a[5])),series('秤时限',cost.map(()=>scale)),series('关节时限',cost.map(()=>joint))],
        unit:'ms',mark:rows.findIndex(a=>a[6]<0||a[7]<0),
        verdict:`其余环节占 ${spent} ms。电子秤${best(scale)}。关节${best(joint)}。`,
        explain:`采样等待 ${wait} + 计算 ${compute} + 传输 ${send} = ${spent} ms。留给数字滤波的上限分别为 ${scale-spent} 和 ${joint-spent} ms。五点、九点、每拍追三分之一的递推从首样本起各用 ${cost.join('、')} ms。负余量表示超时。静止标准差取第 2 课同一批偏差，单位化后舍去前十点。`};
    },
    terms:[['时间余量','期限扣除完整响应所剩的时间。','5 ms 扣去 4.5 ms，余量为 0.5 ms。','零余量只说明这一组假设刚好压线，不能承诺实机不会超时。']],
    principle:'T 为采样周期，这里固定 1 ms。首样本等待 w 在 0 至 T 之间，c 是末拍计算时间，s 是传输时间，单位均为 ms。t₉₀ 从首个新样本计到输出过线所在的采样时刻。如果每拍能及时处理且没有积压，整链耗时为 w+t₉₀+c+s。给定期限 D，先检查 t₉₀≤D−w−c−s，再比较静止标准差。前面各拍的计算若已经包含在拍距内，不能重复累加。若计算本身超过周期，须另验排队，此处只演示最后一拍额外耗时。',
    code:`def pick(candidates, budget, wait, final_cpu, transfer):
    left = budget - wait - final_cpu - transfer
    valid = [row for row in candidates if row["t90"] <= left]
    return min(valid, key=lambda row: row["std"], default=None)

# 同一组噪声计算的标准差，已按原始读数单位归一化。
data = [{"name": name, "t90": t, "std": sd}
        for name,t,sd in [("五点",4,0.3977),("九点",8,0.2605),("递推",5,0.3918)]]
for deadline in (10, 5):
    print(deadline, pick(data, deadline, 1, 0.25, 0.25))`,
    trap:'只量算法耗时会遗漏测量起点之前的等待。多级动态系统的九成时间也不能简单相加，模拟前端有显著响应时应直接测整链阶跃。',
    next:'周末把电压量程和时间余量放到同一份报告。第 8 周再让等待和计算时间变化，专查超期样本。',
    practice:'固定关节 5 ms，从 0 开始增加采样等待。找出五点平均最后一次能按时交付的等待值，再增加 0.25 ms 检查。',
    variant(track,n){
      const w=(n%4+1)/4,c=(1+n%3)/4,s=(2+n%5)/4,b=[6,10,5,7,12,8,9][n%7];
      const spare=b-w-c-s,t=[4,8,5][n%3],left=spare-t;
      const decisions=['没有方案','五点平均','九点平均','一阶递推'];
      const scores=[0.40,0.26,0.45],a=responses(1).map((t,i)=>({t,i})).filter(x=>x.t<=spare).sort((a,b)=>scores[a.i]-scores[b.i]);
      const choice=a.length?a[0].i+1:0;
      const math=track==='theory';
      return {
        prompt:`时限 ${b} ms，非重叠的等待、末拍计算、发送分别为 ${w}、${c}、${s} ms。${math?names[n%3]+' 的九成时间是 '+t+' ms。计算滤波上限和选用它之后的总余量。':'在另一批合成测试中，五点平均、九点平均、一阶递推依次需要 4、8、5 ms，归一化标准差为 0.40、0.26、0.45。在所有按时交付者中找出最稳的一种，允许无解。'}`,
        fields:[number('滤波上限',spare,'ms','核对起点，等待、计算、传输三个数都要扣。'),math?number('最终余量（可负）',left,'ms','从剩余的滤波预算里扣掉所选方案的响应。'):select('选择',decisions,choice,'先删除每个超时的方案，再比较幸存者的标准差。')],
        hint:'把总时限写在纸上，按时间顺序每经过一段就减掉它的耗时。',
        steps:[`非滤波时间合计 ${w+c+s} ms。`,`还可用 ${b} − ${w+c+s} = ${spare} ms。`,math?`余量 ${spare} − ${t} = ${left} ms。`:`按时的有 ${a.length} 项。按静止标准差从小到大排列，结论为${decisions[choice]}。`],
        remedial:'一条链路只有计算和通信两段。总时限 2 ms，发送占 0.4 ms，留给计算多少？再多插入一段等待试试看。'
      };
    }
  };


  /** 依照题设端点映射，不把量程外输入钳位成有效满码。电压先限于十进制控件的精度。 */
  function convert(x,gain,offset,full){
    const amplified=r(x*gain),v=r(amplified+offset);
    const valid=v>=0&&v<=full;
    // 控件给出的电压小数位不超过四位。放大为整数后再舍入，避免半码处浮点跨界。
    const code=valid?Math.round(Math.round(v*1e4)*4095/Math.round(full*1e4)):'越界';
    return [x,amplified,v,v,code,r(Math.min(v,full-v))];
  }
  lessons['4-6']={
    dayBrief: {
      scene: "台架依次输入 0、0.5、1 和 1.5 V。放大器将电压放大两倍再加 0.5 V 偏置。低通电路稳定后，12 位模数转换器把 0～3.3 V 映射到 0～4095 码。",
      answer: "数字滤波的九成响应从首个新样本算起，整条链路的交付时间从物理量突变算起。模拟电路削顶会让不同峰值留下相同读数，数字平均无法还原原峰值。",
      expected: "假设放大器未饱和、低通电路稳定后不改变直流电压。先检查每个电压是否在量程内，再把合格电压除以 3.3 V、乘以 4095 并四舍五入。",
      reason: "前三点得到 0.5、1.5、2.5 V，对应 620、1861、3102 码。第四点为 2 × 1.5 + 0.5 = 3.5 V，超出上限 0.2 V。保留失败记录，标定时排除该点。",
      verify: "只把第四个输入调到 1.40 V，稳态电压恰好为 3.30 V，对应 4095 码。再把同一输入增至 1.45 V，电压升到 3.40 V，应标记越界并停止换算。"
    },
    skill:'adc-headroom',name:'采样链路验收',
    question:'标定能救回已经削顶的读数吗？',
    scene:'周末交付一页链路图和三条滤波曲线。台架用合成电压 0、0.5、1 V 做三点复核，另加一个可调输入。先做两倍放大，加 0.5 V 偏置，再经一级低通，最后由 12 位模数转换器取样。量程 0～3.3 V，端点分别为 0 和 4095 码。假定运放未饱和。',
    goal:'逐级核查有效范围，保留首个失败样本与待测条件。带三条九成响应曲线和合法稳态点进入标定。',
    recall:'前一天的九成时间从哪一刻算起？若模拟级已削顶，数字平均还能恢复原来的峰值吗？',
    prediction:'第四个输入为 1.5 V。要从这些读数反推一条标定直线，应该怎样用这一行？',
    options:['与前三行一起拟合','先按量程判断再决定','一律按 4095 码拟合'],
    controls:[range('input','补充测试点','V',0,2,0.05,1.5),range('gain','增益','倍',0.5,4,0.25,2),range('offset','偏置','V',-1,1,0.05,0.5),
      range('full','量程上限','V',1.5,5,0.1,3.3),range('cap','低通电容','nF',1,150,1,33)],
    fault:{input:1.5,gain:3,offset:0.5,full:3.3},
    run({input,gain,offset,full,cap}){
      const rows=[0,0.5,1,input].map(v=>convert(v,gain,offset,full)),mark=rows.findIndex(a=>a[4]==='越界');
      const lo=r(-offset/gain,5),hi=r((full-offset)/gain,5),fc=r(1/(2*Math.PI*15800*cap*1e-9),2);
      const chain=['传感器','× '+gain,'偏置 '+offset+' V',`15.8 kΩ、${cap} nF（${fc} Hz）`,`0～${full} V 转 12 位码`];
      const step=Array(12).fill(1),curves=[average(step,5),average(step,9),recursive(step,3)];
      const data=step.map((v,k)=>[k,...curves.map(c=>r(c[k]))]),hits=responses(1);
      const last=rows[3];
      return {columns:['输入 / V','放大 / V','偏置后 / V','低通稳态 / V','ADC 码','最近端点余量 / V'],rows,
        lines:[series('放大后',rows.map(a=>a[1])),series('低通稳态',rows.map(a=>a[3]))],unit:'V',threshold:full,mark,chain,
        aux:{title:'滤波独立对照 · 首样本 0 ms，1 ms 一拍，零历史单位阶跃',columns:['时间 / ms','五点','九点','一阶递推'],rows:data,
          lines:curves.map((c,i)=>series(names[i],c)),unit:'归一化',threshold:0.9,mark:hits[0]},
        verdict:`${mark<0?'四行均在量程内':'第 '+(mark+1)+' 行首次越界，低通稳态 '+rows[mark][3]+' V'}。补充点 ${input} V → ${last[3]} V → ${last[4]==='越界'?'拒绝换算':last[4]+' 码'}。`,
        explain:`${chain.join(' → ')}。按 0 ≤ ${gain} × 输入 + (${offset}) ≤ ${full} 反解，理论输入范围约 [${lo}, ${hi}] V。余量为零也需检查漂移。低通直流增益设为 1，换电容只改变截止频率和动态过程。数字级单测的三条曲线依次在 ${hits.join('、')} ms 过九成线。整链建立时间、运放摆幅和参考源漂移须另测。`};
    },
    terms:[['削顶','输入超过允许范围，后面的读数无法再区分超出的幅度。','上限 3.3 V 的理想限幅器可能把 3.4 V 和 3.6 V 都压成 3.3 V。','4095 码也可能恰好来自合法端点。单个满码不能判定已经过压。']],
    principle:'x 为输入电压，G>0 是放大倍数，b 为偏置电压，F>0 为上限，电压均用 V。低通稳定后 v=Gx+b。先检验 0≤v≤F，再用 round(4095v/F) 取最近整数。此处按题设端点映射，真实器件需另查转换特性。若 v 越界，只能保留失败输入，不能补造有效码。低通截止频率 1/(2πRC) 用 Ω 和 F 计算，单位 Hz。三条对照曲线从数字端注入单位阶跃，单独比较滤波器，未计入模拟建立时间。',
    code:`def check(v_in, gain, offset, full):
    from decimal import Decimal, ROUND_HALF_UP
    x, g, b, f = map(lambda x: Decimal(str(x)), (v_in, gain, offset, full))
    out = g*x+b
    if f <= 0 or not 0 <= out <= f:
        return out, None  # 保留电压，禁止把坏行当有效码
    return out, int((out*4095/f).to_integral_value(rounding=ROUND_HALF_UP))

for x in (0, 0.5, 1, 1.4, 1.5):
    volts, code = check(x, 2, 0.5, 3.3)
    print(x, volts, "越界" if code is None else code)`,
    trap:'拟合过程不能反推出已经被压平的差别。上、下端都要验；ADC 之前若运放先饱和，应在更早一级判错。',
    next:'第 5 周只带入有效电压与码值，留一个未参与拟合的中点做验证。另带失败样本，检查反算程序是否把量程外输入标为无效。',
    practice:'把补充点设在 1.40 V 和 1.45 V 分别复跑。再改变增益使前者也越界，记录第一处失效。导出有效三点、反例、低通参数和三条曲线，列出尚需板测的整链响应。',
    variant(track,n){
      const gain=[2.5,3,2,1.5][n%4],offset=[0.25,0.5,0.1][n%3],edge=r(0.7+0.05*(n%9)),full=r(gain*edge+offset);
      const x=r(edge+[0,0.05,-0.1,0.1,-0.05][n%5]),row=convert(x,gain,offset,full);
      const math=track==='theory',valid=row[4]!=='越界',gap=r(full-row[2]);
      return {
        prompt:`增益 ${gain}，偏置 ${offset} V，稳态通带增益 1，模数转换输入范围 0～${full} V。测试 ${x} V，端点允许。${math?'求传感器允许的最大输入和本次离上限的余量，超出时用负值。':'计算转换前电压，再判断这一行能否用于标定。'}`,
        fields:math?[number('最大输入',edge,'V','上限先减偏置再除增益。',0.00001),number('上端余量',gap,'V','从转换上限减去放大和偏置后的稳态电压。',0.00001)]:
          [number('转换前电压',row[2],'V','先放大，再加偏置。低通稳定后增益已假设为 1。',0.00001),select('记录处理',['有效，有上端余量','合法端点，余量为零','标记越界，排除拟合'],valid?(gap===0?1:0):2,'比的是转换前电压与量程，不要先把读数钳成满码。')],
        hint:'画输入和输出两根电压轴。先把右侧端点反投到输入轴，再看测试点在哪边。',
        steps:[`允许的输入上限 (${full} − ${offset}) / ${gain} = ${edge} V。`,`稳态输出 ${gain} × ${x} + ${offset} = ${row[2]} V，余量 ${gap} V。`,valid?`能换算为 ${row[4]} 码。${gap===0?'正好压线，没有上端余量。':'保留有效。'}`:'输入超界，保留失败行但不送入拟合。'],
        remedial:'先把增益设为 1，偏置设为 0。对 3.3 V 上限分别输入 3.3 和 3.4 V，标出哪个值能代表合法满码。'
      };
    }
  };

})();
