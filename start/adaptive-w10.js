/* 第 10 周。条件、预期和练习均由合成数据构造，量纲与课内读本对齐。
 * 第 9 周的离散对象保留在这里，反馈、积分和执行器分开存，避免一列速度同时充当真值与读数。
 * 只在出题或读者动手时计算。不读取个人资料，不与电机、驱动器或外部脚本通信。 */
(() => {
  'use strict';
  const book = (window.RiverLessons ||= {});
  const f = (x, decimals = 6) => Number(x.toFixed(decimals));
  const range = (key, label, unit, min, max, step, value) => ({key, label, unit, min, max, step, value});
  const choose = (key, label, options, value = 0) => ({key, label, options, value});
  const number = (label, answer, unit, why, tol = 0) => ({label, answer, unit, why, tol});
  const option = (label, answer, options, why) => ({label, answer, options, why});
  const plot = (label, records, get) => ({label, values: records.map(r => {
    const value = get(r);
    return value == null ? null : f(value);
  })});
  const speedUnit = '满速比';
  const clamp = x => Math.min(1, Math.max(-1, x));
  const signs = ['偏高','偏低','一致'];
  const compare = (x, y) => Math.abs(x-y) < 1e-10 ? signs[2] : x > y ? signs[0] : signs[1];
  const band = .02;

  /** 模拟 1 ms 一拍的调速器。初始历史全零，积分系数已乘周期。
   * 每行是第 k 拍的完整事务，末行只用来读 y[steps]。先读反馈，再算指令、
   * 记录积分变化，最后推进真实对象。缺测时只使用上一拍实际指令向前预估。
   * 输入 load 表示恒定等效阻力，启用后仅施加在真实对象上，不偷偷喂给估计器。 */
  function motor({target=.4, kp=2, ki=.1, steps=500, delay=0, average=false,
                  early=false, protect=false, cut=0, high=1.5, load=0, loss=-1} = {}) {
    const data = [];
    let y = 0, integral = 0, forecast = 0;
    for (let k=0; k<=steps; k++) {
      const ref = k < cut ? high : target;
      let measured = delay ? (data[k-delay]?.y ?? 0) : y;
      if (average) {
        measured = y;
        for (let j=1; j<5; j++) measured += data[k-j]?.y ?? 0;
        measured /= 5;
      }
      if (k===loss) measured = null;
      const observed = measured ?? forecast;
      const error = ref - observed;
      const delta = ki*error;
      const raw = kp*error + integral + (early ? delta : 0);
      const u = clamp(raw);
      // 触及限幅但增量指向内部时仍允许释放，等号处也禁止继续向外积。
      const frozen = protect && ((raw>=1 && delta>0) || (raw<=-1 && delta<0));
      const nextI = frozen ? integral : integral + delta;
      const nextY = y + .1*(u-load-y);
      data.push({k,ref,y,measured,observed,error,integral,raw,u,nextI,nextY,frozen});
      forecast = observed + .1*(u-observed);
      y = nextY;
      integral = nextI;
    }
    return data;
  }

  /** 在给定起点后的模型真值上验收。比较未舍入数，含允许带的两个边界。
   * 恢复场景将起点移至降目标的时刻，输出是相对用时，未保持用 null 表示。 */
  function metrics(data, start=0) {
    const series = data.slice(start);
    const target = series[0].ref;
    const inBand = r => Math.abs(r.y-target) <= target*band + 1e-12;
    const peak = Math.max(...series.map(r=>r.y));
    const first = series.findIndex(inBand);
    const last = series.reduce((off,r,i)=>inBand(r) ? off : i,-1);
    const settled = last===series.length-1 ? null : last+1;
    return {peak,first,settled, overshoot:Math.max(0,(peak-target)*100/target)};
  }
  const when = t => t===null || t<0 ? '观察期内未达到' : t+' ms';
  const maxWait = t => t===null ? '观察期内未保持' : t+' ms';
  const stamp = (rows,k) => rows.findIndex(r=>r[0]===k);

  book['10-1'] = {
    dayBrief: {
      scene: "模拟风扇从静止追到满速的 40%，每 1 ms 调速一次。指令取两倍速度误差加积分，积分从零开始，每次增加误差的十分之一。比较先发指令和先加积分两种顺序。",
      answer: "从下一行开始。每行先记录调速前的速度，再发指令。0 ms 发出的指令在接下来的 1 ms 内起作用，速度变化要看 1 ms 那一行。",
      expected: "把满速记作 1。按先发指令的顺序，首拍只用初始积分，新增积分留到下一拍。核对两行指令，检查电机每拍是否缩小了指令与当前速度之差的十分之一。",
      reason: "首拍指令为 2 × 0.4 + 0 = 0.8，随后积分增加 0.04。到 1 ms，速度为 0.08，新指令为 2 × (0.4 − 0.08) + 0.04 = 0.68。",
      verify: "只把积分时机切到「先累加积分」。0 ms 的指令提前加上 0.04，变为 0.84。核对 1 ms 的速度是否从满速的 8% 变为 8.4%。"
    },
    skill:'pi-update-order', name:'闭环更新顺序',
    question:'控制器先算输出还是先改积分？',
    scene:'上周给虚拟电机一条固定指令。现在让风扇每 1 ms 读一次速度，自动追到满速的四成。初始速度和累积量都为零。旧代码用拍初累积量，新代码先加上本拍误差的十分之一。两者都加上两倍当前误差，电机每拍追上指令与速度差的十分之一。',
    goal:'独立补齐前两拍，把换序引起的第一处输出变化和随后的速度变化分开。',
    recall:'第 9 周的一阶模型把新指令施加在本拍起点。速度从哪一行开始受影响？',
    prediction:'按默认目标 0.4，先累加再发指令，第一拍实际发出的值相对原程序怎样变化？',
    options:['变大','变小','相同'],
    controls:[range('target','目标速度',speedUnit,.1,.5,.05,.4),choose('order','积分时机',['先发指令','先累加积分'])],
    fault:{order:1},
    run({target,order}) {
      const run = motor({target,steps:8,early:!!order}).slice(0,-1);
      const ref = motor({target,steps:8,early:!order}).slice(0,-1);
      const a=run[0], b=run[1], alt=ref[0];
      const mark=run.findIndex((r,i)=>Math.abs(r.u-ref[i].u)>1e-10);
      return {
        columns:['t / ms','目标','读数','误差','拍初积分','指令','拍末积分','下一拍速度','换序后指令'],
        rows:run.map((r,i)=>[r.k,r.ref,r.observed,r.error,r.integral,r.u,r.nextI,r.nextY,ref[i].u].map(x=>f(x))),
        lines:[plot('本次指令',run,r=>r.u),plot('换序指令',ref,r=>r.u),plot('实速',run,r=>r.y)],
        unit:speedUnit,mark,
        verdict:'本次首拍发出 '+f(a.u)+'，换序后发出 '+f(alt.u)+'。'+(mark<0?'两次指令在观察期内相同。':'首个指令分歧在 '+mark+' ms，速度到 '+(mark+1)+' ms 才不同。'),
        explain:'首拍误差为 '+f(a.error)+'，积分增加 '+f(a.nextI)+'。本次把 '+(order?'新':'旧')+'积分 '+f(order?a.nextI:a.integral)+' 加到比例项 '+f(2*a.error)+' 上，限至 ±1。速度从 0 到 '+f(a.nextY)+'。第 1 ms 读到它，误差变成 '+f(b.error)+'，发出 '+f(b.u)+'。'+(target===.5?'首拍两个方案都触及上限，限幅暂时盖住了换序差别。':'两条曲线均从拍初对齐，表里另列下一拍速度。')
      };
    },
    terms:[['比例积分控制（PI）','比例项处理眼下的差距，积分项记住每个差距持续了多久。','误差 0.2 持续 1 ms，积分系数 100/s，则积分增加 0.02。','把 1 ms 当作 1 s，积分增量会放大一千倍。']],
    principle:'速度、指令和积分均按满速归一化。目标 r 与反馈 y 是满速比，指令 u 限在 −1 至 1，拍号 k 从 0 起。比例增益取 2，积分系数为 100/s，周期 T 为 0.001 s。先在表里同一行取差 e＝r−y[k]，再算 u[k]＝限幅(2e＋I[k])。拍末保存 I[k+1]＝I[k]＋0.1e，推进 y[k+1]＝y[k]＋0.1(u[k]−y[k])。若先积再用，本拍未限幅的比例系数等效变为 2.1。约定变化需要重新检查响应。',
    code:'e = target - y        # 拍初反馈\nu = max(-1, min(1, 2*e + I))\nI += 100 * 0.001 * e  # 留给下一拍\ny += 0.1 * (u - y)',
    trap:'只比较拍末积分可能漏掉首个差别。即使积分更新相同，输出使用的积分版本仍可能不同。指令限幅也会遮住差异。',
    next:'第 10 周第 2 课保留 1 ms 和同一对象，关闭积分后对齐相同拍号检查平衡点。',
    practice:'先写两行拍初速度、积分和发出值。切换时机核对首个分歧，再把目标改到 0.5，解释分歧为何推迟。',
    variant(track,n) {
      const practical=track==='practice';
      const target=f((practical?.16:.12)+.02*(n%16));
      const kp=1+((Math.floor(n/16)+(practical?1:0))%2);
      const ki=f(.05*(1+(Math.floor(n/32)%3)));
      const [a,b]=motor({target,kp,ki,steps:2});
      const alt=motor({target,kp,ki,steps:2,early:true})[0];
      const desc='目标 '+target+'，初值 y＝I＝0。每 1 ms 用拍初值算 u＝'+kp+'e＋I，误差 e＝目标−y，再把 '+ki+'e 加入积分。速度每拍走过指令与当前速度之差的 10%。不触及限幅。满速比保留 5 位小数。';
      return {
        prompt:desc+(practical?'复查第 0 和第 1 ms 两行。如果改为先累加再输出，最早哪个对外信号不一样？':'计算第 1 ms 的拍初积分和当拍发出的指令。'),
        fields:practical?[
          number('0 ms 发出的指令',f(a.u),speedUnit,'首个输出仍读拍初积分。',.000005),
          number('1 ms 发出的指令',f(b.u),speedUnit,'第二行先换成 1 ms 的读数和积分。',.000005),
          option('首个对外分歧','0 ms 指令',['0 ms 指令','0 ms 速度','1 ms 指令','1 ms 速度'],'模型必须先收到指令，才会在下次更新表现出速度差。')
        ]:[
          number('1 ms 拍初积分',f(b.integral),speedUnit,'按 0 ms 的误差积一个周期，不能重复乘周期。',.000005),
          number('1 ms 发出的指令',f(b.u),speedUnit,'输入为第一行更新后的速度和积分，不要预加本行增量。',.000005)
        ],
        hint:'分别写出 0 ms 和 1 ms 左边的状态。第二行只能取第一行已经保存的两个值。',
        steps:['0 ms 发出 '+kp+'×'+target+'＝'+f(a.u)+'，速度到 '+f(a.nextY)+'。','1 ms 拍初积分为 '+f(b.integral)+'，指令为 '+kp+'×'+f(b.error)+'＋'+f(b.integral)+'＝'+f(b.u)+'。','先累加会使 0 ms 发出的指令变成 '+f(alt.u)+'。这时两组拍初速度仍都为零。'],
        remedial:'先把积分系数设为零。若目标 0.2、比例为 2，试着写出 0 ms 的指令和 1 ms 的读数。'
      };
    }
  };

  // 每次按完整 500 拍计算判据。窗口只改变呈现的片段，不能在缩略曲线上找峰值。
  const segment = (data, view) => Array.from({length:view===0?31:26}, (_,i)=>data[i*[1,4,20][view]]);
  const screen = () => choose('view','读图范围',['前 30 ms，每 1 ms','前 100 ms，每 4 ms','全程 500 ms，每 20 ms']);

  book['10-2'] = {
    dayBrief: {
      scene: "模拟风扇从静止追到满速的 40%。每 1 ms 发出两倍速度误差加旧积分的指令，指令限于 −1 至 1。对照两次 500 ms 仿真，一次关闭积分，一次每拍累加误差的十分之一。",
      answer: "关闭积分不会改变第一条指令。两组起始积分都为零，都先发出 2 × 0.4 = 0.8。启用积分的一组随后才把 0.04 存给下一拍。",
      expected: "每组各取末尾 50 次的目标速度减实际速度，求平均值。检查开启积分后能否持续维持目标速度，同时核对最高速度有没有超过目标。",
      reason: "开启积分后，积分项逐渐接近 0.4，误差接近零时仍能维持转速。末 50 拍平均误差约为满速的 1.2 × 10⁻⁹，峰值约为满速的 40%，没有超调。",
      verify: "只关闭积分。稳速时指令必须等于速度，纯比例需保留 0.4 ÷ (1 + 2) ≈ 0.1333 的误差。检查最终转速是否只到满速的 26.67%。"
    },
    skill:'pi-residual',name:'平衡残差与峰值',
    question:'比例控制为什么可能一直差一点？',
    scene:'风扇目标仍是满速的 40%。指令和速度都按满速归一化，指令限制在 ±1。每毫秒，电机缩小十分之一的指令差。控制器在发出两倍速度误差加旧积分之后，选择累加十分之一误差或一直关闭积分。每次都从静止和零积分重跑 500 拍。',
    goal:'在同一个目标下用末段均值和全程峰值，判断是否值得开启积分。',
    recall:'沿用昨天的时序，关闭积分会立即改变第一条指令吗？',
    prediction:'在默认目标和比例增益下，开积分和关积分两组，哪组的末 50 拍平均误差更接近零？',
    options:['开积分','关积分','两组一样'],
    controls:[choose('enabled','积分开关',['关闭','开启'],1),range('target','目标速度',speedUnit,.1,.9,.05,.4),range('gain','比例增益','倍',1,4,1,2),screen()],
    fault:{enabled:0},
    run({target,gain,enabled,view}) {
      const a=motor({target,kp:gain,ki:enabled?.1:0});
      const b=motor({target,kp:gain,ki:enabled?0:.1});
      const sample=segment(a,view), other=segment(b,view);
      const tail=d=>d.slice(-50).reduce((sum,r)=>sum+r.ref-r.y,0)/50;
      const residual=target/(1+gain), m=metrics(a);
      const on=!!enabled;
      return {
        columns:['t / ms','本次速度','目标误差','拍初积分','指令','切换后的速度'],
        rows:sample.map((r,i)=>[r.k,r.y,r.error,r.integral,r.u,other[i].y].map(x=>f(x))),
        lines:[plot(on?'开积分':'关积分',sample,r=>r.y),plot(on?'关积分':'开积分',other,r=>r.y),plot('目标',sample,r=>r.ref)],
        unit:speedUnit,threshold:target,mark:sample.findIndex((r,i)=>Math.abs(r.y-other[i].y)>1e-10),
        verdict:'本次末 50 拍平均误差 '+f(tail(a),10)+'，切换后 '+f(tail(b),10)+'。本次峰值 '+f(m.peak)+'，相对目标最大超调 '+f(m.overshoot,3)+'%。',
        explain:'假设已到目标 '+target+'，纯比例会发出 0，下一拍变成 '+f(.9*target)+'。要让速度不动，指令必须等于速度。纯比例下还差 '+target+'÷(1＋'+gain+')＝'+f(residual)+'。本次第 500 拍积分为 '+f(a[500].integral)+'。'+(on?'积分能在误差很小时维持指令，还要复核触顶和超调。':'保持风扇转动需要非零指令，比例项靠持续的正误差提供它。')+' 不论读图范围，峰值和均值都从逐拍记录计算。'
      };
    },
    terms:[['稳态误差','经过过渡过程后仍然存在的目标差。','若风扇希望 600 转/分而长期停在 560 转/分，残差为 40 转/分。','刚起步就看到 40 转/分的差，不能立即称作稳态。'],
      ['超调','阶跃后真值高出目标的最大部分。','目标 600 转/分，峰值 630 转/分，超调为 5%。','终值等于目标也可能在起步时严重超调。']],
    principle:'目标 r、速度 y 和指令 u 以满速为 1，比例增益 K 为正数。稳定无载时 y[k+1]＝y[k]，从对象更新式得到 u＝y。纯比例未限幅时 u＝K(r−y)，移项得 y＝Kr/(1＋K)，残差为 r/(1＋K)。加入积分后，若稳定且未受限，积分不再变化要求误差为零。只有模型平衡且目标可达时才能这样推。末段均值小还要看逐点波动。',
    code:'errors = [target - v for v in speed[451:501]]\nmean_error = sum(errors) / len(errors)\npeak = max(speed)\novershoot = max(0, peak-target) / target * 100  # 正目标',
    trap:'峰值可能出现在中途。若只留下末拍，已经无法追溯超调。放大比例增益也会放大噪声和延迟问题。',
    next:'第 10 周第 3 课固定目标和系数，只改变反馈年龄。保留所有 501 个采样时刻，仍用真值验收。',
    practice:'先关闭积分，按比例增益和目标预测平衡速度。再开积分，比较末 50 拍平均误差和峰值。把目标调到 0.9，找出触顶的起始行。',
    variant(track,n) {
      // 两条轨道分配不同输入，避免同序号的理论题直接泄露工程题的中间值。
      if (track==='practice') n += 11;
      const kp=[2,4,1,3][n%4], percent=33 + (n*7)%53;
      const target=percent/100, residual=target/(kp+1), speed=target-residual;
      const budget=f(residual*(n%2?.8:1.2),3);
      const acceptable=residual<=budget;
      const desc='目标为满速的 '+percent+'%，比例增益 '+kp+'。无负载，已稳定且指令未限幅，对象保持速度要求指令等于速度。按满速为 1 的比例作答，数值保留 4 位小数。';
      return {
        prompt:desc+(track==='theory'?'只开比例时，给出平衡速度和剩余误差。':'只开比例时要求残差不超过 '+budget+'，若不达标可加积分。忽略起步，判定当前方案并说明验证代价。'),
        fields:track==='theory'?[
          number('平衡速度',f(speed,4),speedUnit,'不要把目标当作平衡值。先令比例指令等于速度。',.000051),
          number('目标减平衡速度',f(residual,4),speedUnit,'速度和剩余差距之和必须回到目标。',.000051)
        ]:[
          number('残差',f(residual,4),speedUnit,'从稳态指令和速度相等推出残差，不能直接用目标除以增益。',.000051),
          option('仅按残差判定',acceptable?'通过':'不通过',['通过','不通过'],'用未舍入残差和上限比较。'),
          option('若开积分还要检查什么','起步峰值和受限后的恢复',['只核对最终值','起步峰值和受限后的恢复','只测空载稳态'],'降低稳态残差并不能直接证明瞬态也合格。')
        ],
        hint:'把平衡速度和目标之差写成误差 e。目标等于 e 加上维持转速的比例指令。',
        steps:['目标换成满速比为 '+f(target)+'。','平衡条件是 '+kp+'e＋e＝'+target+'，所以残差约 '+f(residual,4)+'。','速度为 '+f(speed,4)+'。'+(track==='practice'?'残差'+(acceptable?'未超':'超过')+'上限，开积分还要检查超调和饱和。':'目标非零时，去掉全部比例误差会使驱动指令掉到零。')],
        remedial:'设比例增益为 1、目标为 0.6，找到一个速度，使剩余差距与当前速度一样大。'
      };
    }
  };

  book['10-3'] = {
    dayBrief: {
      scene: "模拟风扇每 1 ms 调速一次，目标是满速的 40%，比例增益为 2。控制器收到的是 3 ms 前的速度，启动前的读数按零处理。另存每毫秒的实际模型速度，到 500 ms 结束。",
      answer: "五点平均用本次读数和前四次读数。若每 1 ms 采一次，最早的值已是 4 ms 前的速度。风扇加速时，旧读数会把平均值拉低。",
      expected: "把满速记作 1，目标上下各允许偏差 2%，合格范围为 0.392 至 0.408。比较实际模型速度首次进入范围的时间和持续合格到 500 ms 的起始时间。",
      reason: "7 ms 首次达标。8 ms 时实速已达 0.402837，反馈仍为 0.347804，误差方向已反。10 ms 实速降至 0.386333，到 61 ms 才开始持续达标。",
      verify: "只把反馈路径改为「即时反馈」。核对实际速度首次达标和保持达标的时刻，两者均为 68 ms。与延迟组对比，首次达标虽晚，却没有再次越界。"
    },
    skill:'feedback-age-band',name:'延迟与持续达标',
    question:'读到的是过去的速度，还应该继续加力吗？',
    scene:'沿用 1 ms 一拍的风扇。目标 0.4，速度在目标的 ±2% 内持续到 500 ms 才算保持。传感器返回当前值、旧样本或最近五点均值，起步历史补零。调整反馈路径，其他条件保持相同。',
    goal:'沿同一时间轴区分反馈与真值，用峰值和最后越界时刻复核控制效果。',
    recall:'第 4 周的滑动平均保存了几拍历史？为什么程序当前读到的值可能描述过去？',
    prediction:'比例增益 2，反馈晚 3 ms。真值第一次进入允许带后，还会离开吗？',
    options:['会再次越界','此后一直达标','全程不会入带'],
    controls:[choose('source','反馈路径',['延迟读数','五点平均','即时反馈']),range('delay','延迟路径的时长','ms',0,10,1,3),range('gain','比例增益','倍',2,4,1,2),screen()],
    fault:{source:0,delay:9},
    run({source,delay,gain,view}) {
      const a=motor({delay:source===0?delay:0,average:source===1,kp:gain});
      const sample=segment(a,view), m=metrics(a), hi=.4*(1+band), lo=.4*(1-band);
      const divergent=sample.findIndex(r=>(r.y-.4)*(r.observed-.4)<0);
      const enter=sample.findIndex(r=>Math.abs(r.y-.4)<=.008);
      const mark=divergent>=0?divergent:enter;
      const event=mark>=0?sample[mark]:null;
      return {
        columns:['t / ms','模型实速','反馈','指令','真值判定'],
        rows:sample.map(r=>[r.k,f(r.y),f(r.observed),f(r.u),Math.abs(r.y-.4)<=.008?'带内':'带外']),
        lines:[plot('真值',sample,r=>r.y),plot('反馈',sample,r=>r.observed),plot('指令',sample,r=>r.u),plot('上界',sample,()=>hi),plot('下界',sample,()=>lo)],
        unit:speedUnit,mark,threshold:.4,
        verdict:'真值峰值 '+f(m.peak)+'，超调 '+f(m.overshoot,3)+'%。首次入带 '+when(m.first)+'，'+(m.settled===null?'观察期内未保持。':'从 '+m.settled+' ms 起持续达标。'),
        explain:(event ? event.k+' ms 时真值 '+f(event.y)+'、读数 '+f(event.observed)+'、指令 '+f(event.u)+'。'+(divergent>=0?'两种速度分处目标两侧，按读数算出的误差方向已反。':'这是图中第一处真值进入允许带的采样点。') : '当前图中未捕捉到首次入带或误差反向。')+' 逐毫秒核对 0 至 500 ms，容许带 0.392～0.408。'+(m.settled===null?'末拍仍越界，不能给出稳定时间。':'最后越界在 '+(m.settled-1)+' ms。只看首次进入会早报 '+(m.settled-m.first)+' ms。')
      };
    },
    terms:[['稳定时间','从阶跃开始，真值进入约定范围并持续保持所需的时间。','每拍 2 ms，最后一次越界是第 8 拍，后续保持，则从 18 ms 起达标。','第一次穿过目标的时间可能远早于最后一次越界。']],
    principle:'t 是经过的毫秒数，每拍间隔 T＝1 ms，纯延迟 d 为非负整数拍。旧反馈为 y[k−d]，五点平均需同时保留当前和前四个读数。反馈送入控制器后会改变未来的真实速度，因此不能把闭环响应简单平移。目标 r＝0.4，带宽半径 0.02r。相对超调只取 max(0, 最高真实速度−r)/r。观察末拍仍越界就只记录未保持，不能外推出稳定时刻。',
    code:'bad = [k for k,v in enumerate(speed) if abs(v-r) > 0.02*r]\nfirst_hold = bad[-1]+1 if bad else 0\nsettled_ms = first_hold*T_ms if first_hold < len(speed) else None',
    trap:'不要用平均后的读数验收电机，也不要把平滑器的群延迟直接填入闭环稳定时间。缩略图还可能跳过短峰。',
    next:'周末用同一目标 ±2% 的真值判据验收。换到百川汇流示例前把拍数乘以对应周期。',
    practice:'固定增益 2 和目标 0.4，依次重跑即时、三拍延迟、五点平均。先写首次入带，再按最后越界重算持续达标时间。',
    variant(track,n) {
      if (track==='practice') n += 8;
      const T=[2,5,3,1][n%4], r=500+25*(n%31);
      const k=2+(n%3), mismatch=n%4===2;
      const speeds=Array.from({length:7},(_,i)=>i===0?0:i===k?r+Math.ceil(.03*r):i===6&&mismatch?r-Math.ceil(.03*r):r);
      const over=100*(Math.max(...speeds)/r-1);
      const last=mismatch?6:k;
      const deadline=(k+1+(n%2?-1:0))*T;
      const timing=mismatch?'观察期内未保持':(k+1)*T>deadline?'保持过晚':'按时保持';
      const desc='目标 '+r+' 转/分，真值允许 ±2%。从 t＝0 起每 '+T+' ms 一拍，真值依次为 '+speeds.join('、')+' 转/分。末拍为观察终点。';
      return {
        prompt:desc+(track==='theory'?'算出最后越界时刻和相对超调，百分数保留两位。':'最晚要在 '+deadline+' ms 进入并保持。反馈比真值晚 '+k+' 拍，分别核对反馈年龄和真值是否按时保持。'),
        fields:track==='theory'?[
          number('最后一次越界时刻',last*T,'ms','从末尾倒查，下降越过下限也算越界。'),
          number('最大相对超调',f(over,2),'%','取超过目标的最大正差，除以目标后转换为百分数。',.0051)
        ]:[
          number('反馈年龄',k*T,'ms','每拍的时长已改变，延迟拍数要乘以周期。'),
          option('保持判定',timing,['按时保持','保持过晚','观察期内未保持'],'截止点取等合格，若最后一个样本还在带外就没有持续达标记录。'),
          number('最后一次真值越界',last*T,'ms','判真值时不再加反馈年龄。索引从零起。')
        ],
        hint:'用目标乘 0.98 和 1.02 画出两条线，再从最右往回找越界点。',
        steps:['允许速度为 '+f(.98*r)+'～'+f(1.02*r)+' 转/分。峰值 '+Math.max(...speeds)+' 转/分，相对超调 '+f(over,2)+'%。','最后越界是第 '+last+' 拍，即 '+last*T+' ms。'+(mismatch?'末拍仍在带外。':'下一拍为 '+(last+1)*T+' ms，之后记录都在带内。'),track==='practice'?'反馈年龄 '+k+'×'+T+'＝'+k*T+' ms。按真实轨迹判为'+timing+'。':'超调看正峰，保持时间要同时看上、下界。'],
        remedial:'把每个样本下方写上经过的毫秒数，圈出所有越界点，再问最后一个圈右边是否还有点。'
      };
    }
  };


  book['10-4'] = {
    dayBrief: {
      scene: "模拟风扇每 1 ms 调速一次，满速记作 1，实际指令限制在 ±1。目标先设为 1.5，100 ms 时降至 0.4。指令达到上限或下限后，只暂停会使超限更严重的积分增量。",
      answer: "积分项会累积过去的速度误差。即使反馈已经没有延迟，降目标前累积的正积分仍可能抵消当前的负误差，使电机继续收到正指令。",
      expected: "在 100 ms 读出积分，比较两倍速度误差加积分所得的指令与电机实收指令。再找实收指令首次严格处于 −1 和 1 之间的时刻，降目标当拍计作第 1 拍。",
      reason: "降目标前，向上累加的积分一直被暂停。100 ms 时积分为零，指令约为 2 × (0.4 − 1) = −1.2，实发 −1。101 ms 实发约 −0.8，第 2 拍脱离限幅。",
      verify: "只改为「持续积分」。100 ms 时积分接近 6，抵消了约 −1.2 的比例项，实发仍为 1。核对 164 ms 才退出限幅，即降目标后的第 65 拍。"
    },
    skill:'windup-exit',name:'受限后的积分释放',
    question:'目标降回来了，输出为何仍在顶格？',
    scene:'恢复即时读数，电机只接收 −1 到 1。先把目标设为 1.5，100 ms 后降到 0.4。程序每毫秒先算两倍误差加旧积分，再考虑是否积入十分之一误差。看降目标后的第一拍和完全脱离上下限的那一拍。',
    goal:'在相同反馈时序下区分累积与延迟，判断向外和向内的积分各应怎样处理。',
    recall:'前一课是读数滞后。如果把延迟清零，还有哪一个状态可能保留过去的误差？',
    prediction:'初始积分为零，触顶且积分继续向外推时就暂停积分。降低目标后的第一拍，电机实际收到什么指令？',
    options:['仍在上限','回到两限之间','切到下限'],
    controls:[choose('guard','积分处理',['只暂停向外的积分','持续积分']),range('cut','降目标时刻','ms',40,140,10,100),
      range('low','回落目标',speedUnit,.2,.6,.1,.4),choose('view','时间窗口',['降目标前后','首次脱离限幅前后','全程概览'])],
    fault:{guard:1},
    run({guard,cut,low,view}) {
      const opts={cut,target:low};
      const a=motor({...opts,protect:!guard});
      const b=motor({...opts,protect:!!guard});
      const exit=d=>d.findIndex(r=>r.k>=cut && Math.abs(r.u)<1);
      const out=exit(a), other=exit(b), at=a[cut];
      const first=view===0?cut-2:view===1?Math.max(0,out-2):0;
      const sample=Array.from({length:view===2?26:20},(_,i)=>a[first+i*(view===2?20:1)]);
      const mark=stamp(sample,view===0?cut:out);
      return {
        columns:['t / ms','目标','速度','误差','旧积分','计算值','实发值','新积分','状态'],
        rows:sample.map(r=>[r.k,...[r.ref,r.y,r.error,r.integral,r.raw,r.u,r.nextI].map(x=>f(x)),r.frozen?'暂停':'更新']),
        lines:[plot('本次速度',sample,r=>r.y),plot('对照速度',sample,r=>b[r.k].y),plot('目标',sample,r=>r.ref),plot('实发值',sample,r=>r.u)],
        unit:speedUnit,mark,threshold:1,
        verdict:'降目标时积分为 '+f(at.integral)+'。本次在降目标后第 '+(out-cut+1)+' 拍完全退出限幅，对照为第 '+(other-cut+1)+' 拍。此前共受限 '+(out-cut)+' 拍。',
        explain:cut+' ms 时读到 '+f(at.y)+'，原始指令为 2×('+low+'−'+f(at.y)+')＋'+f(at.integral)+'＝'+f(at.raw)+'，实际发送 '+f(at.u)+'。'+(at.frozen?'误差还会把输出往下限外推，本拍暂停积分。':'本拍积分变化 '+f(at.nextI-at.integral)+'。')+' 完全脱离限幅时 t＝'+out+' ms，发出 '+f(a[out].u)+'。降目标后第一拍算第 1 拍，拍号比已过毫秒数多 1。'
      };
    },
    terms:[['积分饱和','执行器已经到顶，误差却还在给积分加量。','输出上限 1，正误差 0.2 连续 10 ms，每毫秒多积 0.02，累计多出 0.2。','实际只发出 1，不代表内部积分也被限制在 1。']],
    principle:'本课无传感器延迟，速度和指令归一化。e 是目标减速度，I 是旧积分，v＝2e＋I 是候选值，u 是把 v 截在 ±1 后实际发出的值。增量 ΔI＝0.1e。若 v≥1 且 ΔI>0，或 v≤−1 且 ΔI<0，就保留旧 I。反向增量要放行。回落并不保证已退出下限，须逐拍核对 −1<u<1。',
    code:'v = 2*e + I\nu = max(-1, min(1, v))\nif not ((v >= 1 and e > 0) or (v <= -1 and e < 0)):\n    I += 0.1 * e',
    trap:'只要限幅就冻结，会拦住向内释放的增量。判断不能只看指令绝对值。',
    next:'第 10 周第 5 课沿用实际发出的 u 做状态预测，保存受限那一行用于缺帧对照。',
    practice:'先切持续积分，定位降目标后首次脱离限幅的那一行。再换条件积分，判断减速和退出限幅是否同时发生。',
    variant(track,n) {
      if (track==='practice') n += 10;
      const sign=n%2?-1:1, inward=n%4<2;
      const e=f((inward?-1:1)*sign*(.05+.01*(n%19)));
      const I=f(sign*(1.6+.01*(n%11))),raw=f(2*e+I), next=f(I+(inward?.1*e:0));
      const direction=inward?'指向可用区':'继续向外推';
      return {
        prompt:'上下限 ±1，候选值 v＝2e＋I，先发限幅指令，再按条件积分决定是否累加 0.1e。拍初 I＝'+I+'，e＝'+e+'。'+(track==='theory'?'计算候选值，判断积分方向。':'核对实际指令和应保存的状态。')+'满速比保留 3 位小数。',
        fields:track==='theory'?[
          number('候选值 v',raw,speedUnit,'先求未限幅的候选值。',.0005),
          option('增量作用',direction,['指向可用区','继续向外推','没有增量'],'看当前触及哪侧边界，再判断误差的方向。')
        ]:[
          number('实际发出的指令',clamp(raw),speedUnit,'区分内部计算值与执行器允许的指令。',.0005),
          number('下一拍使用的积分',next,speedUnit,'向内时仍要更新，向外时保持当前积分。',.0005),
          option('依据',direction,['指向可用区','继续向外推','限幅一律停积'],'结合误差符号和受限方向，不能一律暂停。')
        ],
        hint:'画出 −1 到 1 的线段，在候选值上标一根方向与误差相同的箭头。',
        steps:['候选值 2×('+e+')＋('+I+')＝'+raw+'。','实发 '+clamp(raw)+'，增量 '+f(.1*e)+'，'+direction+'。','所以'+(inward?'放行':'暂停')+'更新，下一拍 I＝'+next+'。'],
        remedial:'在数轴上标出 1.2，并试着向左走 0.01。即使仍超过 1，这一步是否有利于退出？'
      };
    }
  };

  /** 标量估计。输入方差和速度量纲分开；超时后保留先验及方差，避免当作一次校正。 */
  function estimate(prior,z,P,R,valid) {
    const gain=valid?P/(P+R):0;
    return {gain,x:prior+gain*(z-prior),variance:(1-gain)*P};
  }
  book['10-5'] = {
    dayBrief: {
      scene: "风扇测速器在 19 ms 有一帧有效读数。20 ms 的模型预测为 10 转/分，传感器候选值为 14 转/分，两项误差方差分别为 1 和 3 (转/分)²。比较按时到达和超时两种情况。",
      answer: "下一拍预测要用执行器实收的指令 1。控制器算出的 1.3 超过上限，超出的 0.3 没有作用到电机，按 1.3 推算会高估速度。",
      expected: "在 20 ms 核对速度估计、数据来源和最近一次实测时刻。模拟器保留的真值为 11 转/分，只用于计算估计误差，控制器不能用真值做校正。",
      reason: "按时收到读数时，校正比例为 1 ÷ (1 + 3) = 0.25。估计为 10 + 0.25 × (14 − 10) = 11 转/分，来源为预测加校正，最近实测在 20 ms。",
      verify: "只将通信改成「超时一拍」。20 ms 的实测列应为空，估计保留预测值 10 转/分，比真值低 1 转/分。最近实测仍在 19 ms，样本年龄为 1 ms。"
    },
    skill:'estimate-provenance',name:'缺帧校正与数据来源',
    question:'缺了一帧，预测值可以当实测值用吗？',
    scene:'把第 9 周模型的速度换成转/分。19 ms 时最后一次有效测量已到达，20 ms 的预测为 10，预测误差方差为 1。测量候选值为 14，噪声方差为 3。实验额外保存 20 ms 的模型真值 11，控制器看不到它。',
    goal:'手算一次校正，并在缺帧时保留正确的测量来源、有效时刻与估计误差。',
    recall:'控制器算出 1.3，执行器只能收到 1。下一拍预测该用哪个量？',
    prediction:'20 ms 这一帧按时到达。当前估计的来源和最近实测时刻应如何填写？',
    options:['仅预测，19 ms','预测加校正，20 ms','直接照抄测量，20 ms'],
    controls:[choose('loss','20 ms 起的通信',['每拍有效','超时一拍','超时三拍','连续超时']),range('R','测量噪声方差','(转/分)²',1,12,1,3),
      range('P','首拍预测方差','(转/分)²',1,8,1,1),range('z','首拍候选读数','转/分',6,18,1,14)],
    fault:{loss:1},
    run({loss,R,P,z}) {
      let prior=10,trueY=11,last=19,variance=P;
      const data=[];
      for(let k=0;k<7;k++) {
        const valid=k>=[0,1,3,7][loss];
        const measurement=k===0?z:trueY+[0,-1,2,-2,1,0,-1][k];
        const update=estimate(prior,measurement,variance,R,valid);
        if(valid)last=20+k;
        data.push({t:20+k,prior,trueY,valid,z:valid?measurement:null,last,P:variance,...update});
        // 速度对象每拍追近实际等效指令 15 转/分的一成，独立过程误差方差取 0.25。
        trueY=.9*trueY+1.5;
        prior=.9*update.x+1.5;
        variance=.81*update.variance+.25;
      }
      const a=data[0];
      return {
        columns:['t / ms','真值','预测','先验方差','测量','增益','估计','来源','最后实测 / ms','年龄 / ms'],
        rows:data.map(r=>[r.t,f(r.trueY),f(r.prior),f(r.P),r.valid?f(r.z):'空',r.valid?f(r.gain):'跳过',f(r.x),r.valid?'预测＋校正':'预测',r.last,r.t-r.last]),
        lines:[plot('真值',data,r=>r.trueY),plot('预测',data,r=>r.prior),plot('实测',data,r=>r.z),plot('估计',data,r=>r.x)],
        unit:'转/分',mark:0,
        verdict:'20 ms 估计 '+f(a.x,4)+' 转/分，来源为'+(a.valid?'预测加测量校正':'预测')+'，最近实测 '+a.last+' ms。估计减真值为 '+f(a.x-a.trueY,4)+' 转/分。',
        explain:(a.valid?'校正比例 '+P+'÷('+P+'＋'+R+')＝'+f(a.gain,4)+'。把 '+(z-10)+' 转/分的差乘这个比例，加回预测 10。':'20 ms 时没有有效帧。跳过校正，也不缩小本拍的先验方差。')+' 下一拍用等效指令 15 转/分推进预测，得到 0.9×'+f(a.x,4)+'＋1.5≈'+f(data[1].prior,4)+' 转/分。26 ms 的最近实测时刻为 '+last+' ms。'
      };
    },
    terms:[['卡尔曼增益','在这个标量模型中，决定把预测到测量之间的差距收回几成。','同一时刻预测 20 转/分、测量 24 转/分，增益 0.5，则估计 22 转/分。','增益大也无法把迟到的旧测量直接当成本拍新证据。'],
      ['方差','描述误差围绕均值的波动，等于标准差的平方。','标准差 3 转/分，方差为 9 (转/分)²。','在方差相加的地方直接加标准差会改变权重。']],
    principle:'速度以转/分计。先验估计 x 和同刻测量 z 的误差独立、零均值，方差 P 和 R 均为正，单位为 (转/分)²。估计取 x＋K(z−x)，方差为 (1−K)²P＋K²R。展开后令关于 K 的斜率为零，得到 K＝P/(P＋R)，范围 0 至 1。校正后方差为 (1−K)P。每 1 ms 速度预测按 0.9 倍旧估计加 0.1 倍实发指令，方差乘 0.9² 再加独立过程方差 0.25。七拍合成样本只验证流程，不保证统计性能。',
    code:'x, var = pred, P\nif valid and sample_t == now:\n    K = P / (P + R)\n    x, var, last = pred + K*(z-pred), (1-K)*P, now\nage = now - last',
    trap:'预测准确也没有新增实测。超时后不得把缺测填成零，也不能把估计值写回传感器原始列。',
    next:'周末给两套控制器同时注入一次缺帧，验证估计如何参与控制，并保留真实失效时刻。',
    practice:'保持方差不变，依次选择每拍有效、超时一拍和连续超时。逐拍检查缺失处读数、估计、最后实测时刻及年龄。',
    variant(track,n) {
      if (track==='practice') n += 9;
      const x=12+n%17, z=x+(n%2?-1:1)*(3+n%6), P=2+n%4, sd=1+n%5;
      const now=35+n%29, age=2+n%6, valid=track==='theory'||n%3===1;
      const {gain,x:value}=estimate(x,z,P,sd*sd,valid);
      return {
        prompt:'当前 '+now+' ms，先验 '+x+' 转/分、方差 '+P+' (转/分)²，测量噪声标准差 '+sd+' 转/分。两路误差独立且均值为零。上一有效样本在 '+(now-age)+' ms。'+(valid?'本拍有效测量 '+z+' 转/分。':'本拍超时，缓存里仍有旧值 '+z+' 转/分。')+'估计速度保留两位小数。',
        fields:[
          number('当前估计',f(value,2),'转/分','先判断本拍读数有效性，再按方差比例校正。',.0051),
          ...(track==='theory'?[number('测量方差',sd*sd,'(转/分)²','标准差需要平方，预测方差已给，不要再平方。')]:
          [number('最近实测时刻',valid?now:now-age,'ms','只有同拍有效测量才更新实测时刻。'),
           option('估计来源',valid?'预测加校正':'仅预测',['仅预测','预测加校正','直接抄缓存'],'检查缓存对应时刻，禁止重复使用旧帧。')])
        ],
        hint:'先在时间轴上标出有效帧。若能校正，检查输入给的是标准差还是方差。',
        steps:['测量方差为 '+sd+'²＝'+sd*sd+' (转/分)²。',valid?'增益 '+P+'÷('+P+'＋'+sd*sd+')≈'+f(gain,5)+'。':'超时跳过校正，最后实测时间仍是 '+(now-age)+' ms。','估计为 '+(valid?x+'＋K×('+(z-x)+')≈':'')+f(value,2)+' 转/分，来源为'+(valid?'预测加校正':'仅预测')+'。'],
        remedial:'将两条误差方差都设成 1。预测 8 转/分，若同刻读数是 12 或根本没收到，分别应落在数轴何处？'
      };
    }
  };


  /** 一份验收规格同时约束两套参数。降目标时本就超过新目标，只从降目标起算恢复；
   * 其他场景兼查全程超调与持续达标。仅在两个条件都满足时，才保留候选方案。 */
  function qualify(data, start, limit, deadline) {
    const stats=metrics(data,start);
    const errors=[];
    if (!start && stats.overshoot>limit+1e-10) errors.push('峰值超限');
    if (stats.settled===null) errors.push('观察期内未保持');
    else if (stats.settled>deadline) errors.push('恢复过晚');
    return {...stats,errors,pass:errors.length===0};
  }
  const decision = (a,b)=>a?(b?'两套均通过':'仅甲通过'):(b?'仅乙通过':'两套均不通过');

  book['10-6'] = {
    dayBrief: {
      scene: "模拟风扇每 1 ms 调速一次，目标为满速的 40%。甲持续积分，乙限制超出指令范围的积分。两套方案各跑六组，延迟组反馈晚 3 ms，负载组等效阻力为满速的 12%。",
      answer: "直接检查「甲实速」或「乙实速」列。用实际模型速度的峰值减目标，再除以目标计算相对超调。延迟读数、估计值和实发指令都不能代替实速。",
      expected: "每组须在 100 ms 内进入满速的 39.2% 至 40.8% 并保持到 500 ms。除饱和回落组外，超调不得超过 3.5%。回落组从降目标时重新计时，六组都合格才通过。",
      reason: "延迟组两套方案都合格。饱和回落时，目标在 100 ms 降低，甲到 279 ms 才持续达标，用时 179 ms，超时 79 ms。乙用时 53 ms，六组均合格。",
      verify: "只把延迟组的反馈年龄从 3 ms 改成 12 ms。核对延迟组甲、乙超调分别约为 105.13% 和 90.72%，到 500 ms 都未能持续达标。"
    },
    skill:'loop-acceptance',name:'闭环交付判据',
    question:'两套控制参数，如何选出能交付的一套？',
    scene:'虚拟风扇每拍 1 ms，指令限制 ±1，末拍 500 ms。目标 0.4，允许带 ±2%。方案甲比例系数为 2，每拍持续积分 0.1 倍误差。方案乙比例系数为 1.5，每拍条件积分 0.14 倍误差。对照一次只换一套参数，分别记录无扰动、延迟、负载、二者叠加、饱和回落和单次缺帧。',
    goal:'定量筛选通过全部场景的方案，并交付含阈值、负载、反馈条件、首个失败和恢复时间的复跑报告。',
    recall:'前几课分别记录了实速、反馈、估计与实际发出的指令。哪一列可以直接用来判定模型超调？',
    prediction:'要求超调不超过 3.5%，最晚 100 ms 保持。饱和回落只查恢复时间，默认延迟 3 ms、负载 0.12。预测谁能通过六项模拟？',
    options:['仅甲通过','仅乙通过','两套均通过','两套均不通过'],
    controls:[range('limit','最大超调','%',0,40,.5,3.5),range('deadline','保持时限','ms',20,250,5,100),
      range('delay','延迟组反馈年龄','ms',0,12,1,3),range('load','负载组等效阻力',speedUnit,0,.3,.02,.12),
      choose('scenario','逐拍核对',['无扰动','延迟','负载','负载加延迟','饱和回落','第 5 ms 缺帧'],1)],
    fault:{delay:12,scenario:1},
    run({limit,deadline,delay,load,scenario}) {
      const names=['无扰动','延迟','负载','负载加延迟','饱和回落','单次缺帧'];
      const cases=[{},{delay},{load},{delay,load},{cut:100},{loss:5}];
      const simulate=tuning=>cases.map(c=>{
        const data=motor({...c,...tuning});
        return {data,stats:qualify(data,c.cut||0,limit,deadline)};
      });
      const A=simulate({kp:2,ki:.1}), B=simulate({kp:1.5,ki:.14,protect:true});
      const a=A[scenario], b=B[scenario], start=cases[scenario].cut||0;
      const firstFail=d=>d.findIndex(t=>!t.stats.pass);
      const rejectA=firstFail(A), rejectB=firstFail(B);
      const failure=(d,i)=>i<0?'六组均通过':names[i]+'先失败（'+d[i].stats.errors.join('、')+'）';
      const summary=(t)=> (start?'仅验恢复':'超调 '+f(t.overshoot,2)+'%')+'，'+maxWait(t.settled)+'，'+(t.pass?'通过':t.errors.join('、'));
      // 保留首个超限、峰值、降目标前一拍和两侧稳定点，长记录中间只抽样供读图。
      const moments=new Set([0,...Array.from({length:12},(_,i)=>start+i),start+15,start+20,start+30,start+40,start+60,start+80,start+100,start+150,300,400,500]);
      if (start) moments.add(start-1);
      let first=-1;
      for (const run of [a,b]) {
        const peak=run.data.findIndex(r=>r.k>=start&&r.y===run.stats.peak);
        moments.add(peak);
        if (run.stats.settled!==null) moments.add(start+run.stats.settled);
        if (!run.stats.pass) {
          const crossing=start?-1:run.data.findIndex(r=>r.y>.4*(1+limit/100)+1e-12);
          const at=crossing<0?start+deadline:crossing;
          moments.add(at);
          if(first<0||at<first)first=at;
        }
      }
      const ticks=Array.from(moments).sort((x,y)=>x-y);
      const detail=r=>[f(r.y),r.measured===null?'缺测':f(r.measured),f(r.observed),f(r.u)];
      const trace=(label,d)=>plot(label,ticks,k=>d.data[k].y);
      const all=A.map((r,i)=>{
        const value=t=>t.settled===null?'未保持':t.settled;
        const result=t=>t.pass?'通过':t.errors.join('、');
        const over=t=>i===4?'不验峰值':f(t.overshoot,3);
        return [names[i],over(r.stats),value(r.stats),result(r.stats),over(B[i].stats),value(B[i].stats),result(B[i].stats)];
      });
      return {
        columns:['t / ms','目标','甲实速','甲测量','甲反馈','甲指令','乙实速','乙测量','乙反馈','乙指令'],
        rows:ticks.map(k=>[k,a.data[k].ref,...detail(a.data[k]),...detail(b.data[k])]),
        lines:[trace('甲 · '+names[scenario],a),trace('乙 · '+names[scenario],b),plot('目标',ticks,k=>a.data[k].ref),
          trace('甲 · 无扰动',A[0]),trace('乙 · 无扰动',B[0])],
        unit:speedUnit,mark:ticks.indexOf(first<0?start:first),threshold:start ? .408 : f(.4*(1+limit/100)),deadline:start+deadline,
        aux:{title:'各工况保持时间 · 空点表示观察期内未保持',
          columns:['工况','甲超调 / %','甲用时 / ms','甲结论','乙超调 / %','乙用时 / ms','乙结论'],
          rows:all,lines:[plot('甲',A,r=>r.stats.settled),plot('乙',B,r=>r.stats.settled)],threshold:deadline,
          mark:scenario,unit:'ms'},
        verdict:'六项合并，'+decision(rejectA<0,rejectB<0)+'。甲'+failure(A,rejectA)+'，乙'+failure(B,rejectB)+'。仅适用于这组仿真条件。',
        explain:'当前为'+names[scenario]+'。甲'+summary(a.stats)+'。乙'+summary(b.stats)+'。'+(start?'前 100 ms 目标为 1.5，降到 0.4 后从 100 ms 重新计时。':scenario===5?'5 ms 缺帧，实测列留空，反馈用上一条实发指令推算。':'除专门的回落实验，均从 0 ms 起算。')+' 逐拍判定，图中保留峰值与关键时刻。超调上限 '+limit+'%，保持时限 '+deadline+' ms。'
      };
    },
    terms:[['恢复时间','一次扰动结束后，真值重回要求区间并持续到记录结束所用的时间。','100 ms 降目标，279 ms 起持续合格，恢复用了 179 ms。','把全程时间戳当作恢复耗时，会重复计入扰动之前的 100 ms。']],
    principle:'沿用 1 ms 模型。负载 L 是每拍从等效指令减去的恒定阻力，范围 0～0.3，y[k+1]＝0.9y[k]＋0.1(u[k]−L)。反馈延迟 d 表示当前读取 d 毫秒前的真值。仅单次缺帧组用预测补反馈。验收时看真实状态，非饱和组的峰值上限为目标乘以 1 加超调比例，全部组都要在时限内进入 0.392～0.408 并保持到末拍。多项必须同时过关，未保持不能按 0 ms 算。换到百川汇流时每拍 5 ms，延迟四拍是 20 ms，控制律和对象也改变，不能直接套用本例参数。',
    code:'last_bad = [k for k in range(start, len(y)) if abs(y[k] - 0.4) > 0.008]\nhold = last_bad[-1] + 1 if last_bad else start\nok = hold < len(y) and hold - start <= deadline_ms\nif start == 0:\n    ok = ok and max(y) <= 0.4 * (1 + limit_pct / 100)',
    trap:'两套参数的比例、积分和保护策略都不同，不能从两条曲线直接归因。先在同一方案里单改延迟或负载，检查首个差异。末拍仍越界必须标记未保持。',
    next:'第 11 周换成独立振动记录。沿用先定判据、隔离单个变量和保留未通过样本的做法，另设误报、漏报与时间预算。',
    practice:'先固定超调与保持时限，切换六种工况。找到首个阻止交付的条件，单独重测它，再重放全部场景。保留曲线、参数、判据和未实测限制。',
    variant(track,n) {
      if (track==='practice') n += 9;
      const T=[5,2,4,3][n%4], start=20+n%11, lag=2+n%8;
      const elapsed=8+n%9, end=start+elapsed;
      const deadline=T*elapsed;
      const limit=3+n%6;
      const late=n%4===1, unsteady=n%4===3;
      const overA=limit+(n%2?1:-1), overB=limit+(n%4===2?2:0);
      const yesA=overA<=limit&&!late, yesB=overB<=limit&&!unsteady;
      const options=['仅甲通过','仅乙通过','两套均通过','两套均不通过'];
      const intro='另一台设备每拍 '+T+' ms，第 '+start+' 拍切换至新目标。要求超调不大于 '+limit+'%，并在 '+deadline+' ms 内持续回到允许带。';
      const entryA=end+Number(late);
      return {
        prompt:intro+(track==='theory'?'反馈延后 '+lag+' 拍，第 '+entryA+' 拍真值进入并保持。读数年龄和相对切换时刻的恢复时间分别是多少？':
          '甲超调 '+overA+'%，第 '+entryA+' 拍起保持。乙超调 '+overB+'%，'+(unsteady?'到末拍仍越界。':'第 '+end+' 拍起保持。')+'这两项都满足才可交付。'),
        fields:track==='theory'?[
          number('读数年龄',lag*T,'ms','反馈延迟按自身拍间隔换算。'),
          number('恢复用时',(entryA-start)*T,'ms','绝对时刻先减切换时刻，切换当拍经过时间为零。'),
          option('仅按时间判',late?'超时':'及时',['超时','及时'],'刚好到时限仍合格。')
        ]:[
          option('选参结论',decision(yesA,yesB),options,'逐套核对峰值和时限，任一超限都不能通过。'),
          number('甲恢复用时',(entryA-start)*T,'ms','先算经过多少拍，再乘每拍毫秒数。'),
          option('乙的决定性依据',unsteady?'末拍仍越界':overB>limit?'超调超限':'两项均压线通过',['末拍仍越界','超调超限','两项均压线通过'],'观察期没有保持点时不能把用时留空后判通过。')
        ],
        hint:'给每套方案分列写峰值和时间。先把恢复的时间原点移到切换时刻。',
        steps:['每拍 '+T+' ms，'+(track==='theory'?'反馈晚 '+lag+' 拍即 '+lag*T+' ms。':'峰值上限 '+limit+'%，甲为 '+overA+'%，乙为 '+overB+'%。'),
          '第 '+entryA+' 拍相对切换点已过 '+(entryA-start)+' 拍，即 '+(entryA-start)*T+' ms。',
          track==='theory'?(late?'已超时。':'等于时限，时间通过。'):(unsteady?'乙在观察期内未保持。':'乙在时限上保持。')+'合并判据为'+decision(yesA,yesB)+'。'],
        remedial:'切换点为第 10 拍、首次稳定为第 12 拍，每拍 5 ms。先算持续时间，再核对刚好 10 ms 是否通过。'
      };
    }
  };

})();
