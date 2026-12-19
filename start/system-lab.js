/* 课内推演。横坐标、曲线、结果和导出表由同一个模型生成，便于把结果
 * 带进后续的 Python / C 对照。所有参数在当前页生效，不读写学习记录。 */
(() => {
  'use strict';
  const { PI, sin, cos, exp, abs, sqrt, hypot, max, min, ceil, round, floor, log10 } = Math;
  const tau = 2 * PI;
  const series = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  const sum = a => a.reduce((s, v) => s + v, 0);
  const squares = a => sum(a.map(v => v*v));
  const fmt = (v, k = 3) => String(+v.toFixed(k));
  const pct = v => fmt(v * 100, 2) + '%';
  const fold = (f, fs) => abs(f - round(f/fs)*fs);
  const sine = (n, f, fs = 1024) => series(n, i => sin(tau*f*i/fs));
  const labels = (...names) => names;
  const scipy = (title, fn) => ['SciPy · ' + title, 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.' + fn + '.html'];
  const fourier = ['NumPy · 离散傅里叶变换','https://numpy.org/doc/stable/reference/routines.fft.html'];
  const sample = ['ADI 教程 · 采样与抗混叠','https://www.analog.com/media/en/training-seminars/tutorials/MT-002.pdf'];
  const mit = ['麻省理工 · 信号与系统讲义','https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/pages/lecture-notes/'];

  /** 在指定频率求有限记录的复投影模。输入 samples 已完成可选的加窗。
   * positions 可给出缺行前的原始采样序号。这里直接求和，便于比较任意网格，
   * 省略补零序列中的零也得到相同结果。调用者负责单边谱及窗增益归一。 */
  function project(samples, f, positions) {
    const phase = tau*f / 1024;
    let re = 0, im = 0;
    if (positions) {
      // 缺样后相位仍按原始编号走。按数组位置累加会无意中压紧这段数据。
      for (let i=0; i<samples.length; i++) {
        const angle = phase * positions[i];
        re += samples[i] * cos(angle);
        im -= samples[i] * sin(angle);
      }
    } else {
      // 等间隔数据每拍只需把单位向量旋转同一个角度，避免手机上每次
      // 调整窗长调用数百万次三角函数。定期重新锚定相位，约束累积舍入误差。
      const c=cos(phase), s=sin(phase);
      let a=1,b=0;
      for (let i=0; i<samples.length; i++) {
        if (i && i%256===0) {a=cos(phase*i);b=sin(phase*i)}
        re+=samples[i]*a;
        im-=samples[i]*b;
        const next=a*c-b*s;
        b=b*c+a*s;
        a=next;
      }
    }
    return hypot(re, im);
  }

  // 给定采样率 1 kHz。矩形权重的连续频率响应，直流处取极限。
  function movingGain(size, hz) {
    const phase = PI * hz / 1000;
    return hz===0 ? 1 : abs(sin(size*phase)/(size*sin(phase)));
  }
  // 第一个元素是第 0 拍更新后的输出，每次实验重新从零状态开始。
  function recurrent(count, alpha, quantize = value => value, limit = 1) {
    let y = 0;
    return series(count, () => y += quantize(alpha*(limit-y)));
  }
  /** 同一台虚拟电机，500 拍固定步长。控制器读取第 k 拍或更早的观测，
   * 更新次序依次是算指令、更新积分、更新下一拍状态。屏幕与导出都保留第 0 拍。 */
  function controlled(kind, gain) {
    let integral = 0;
    const speed = [0];
    for (let i=0; i<500; i++) {
      const observed = kind===1 ? speed[i-3]??0 :
        kind===2 ? sum(series(5, j=>speed[i-j]??0))/5 : speed[i];
      const error = .4-observed, u = max(-1,min(1,gain*error+integral));
      integral += .1*error;
      speed.push(speed[i]+.1*(u-speed[i]));
    }
    return speed;
  }
  /** 用第 3 周的投影核重算一窗 256 点的单边谱。只需两个统计带与局部频谱。
   * 中心频率来自外部给定的仿真参考转速，不用真实类别调参。 */
  function feature(f, center, amp, a, b, interference = 0) {
    const raw = series(256,i => amp*(a*sin(tau*f*i/1024) + b*sin(tau*2*f*i/1024)) +
      interference*sin(tau*124*i/1024));
    const mean = sum(raw)/raw.length, signal = raw.map(v=>v-mean);
    const x = series(41, k=>32+4*k);
    const y = x.map(hz=>project(signal,hz)/128);
    // 曲线以单边幅度展示。判据与同日 Python 的 rfft 保持同一尺度，否则
    // 虽然分子分母的比例不变，判定低能量无效窗的下限却会相差 128² 倍。
    const energy = c=>squares(y.filter((_,i)=>abs(x[i]-c)<=8))*128**2;
    const one = energy(center), two = energy(2*center), total = one+two;
    const ratio = total<=1e-12 ? null : two/total;
    const scale=max(...y)>.1 ? 1 : .025;
    return {x,axis:'频率 / Hz',unit:'单边幅度',lines:[['256 点谱',y]],stems:true,extent:[0,scale],
      bands:[center,2*center].map(c=>[c-8,c+8]),inspect:f,
      stats:[['基频带 E₁',fmt(one,5)],['二倍频带 E₂',fmt(two,5)],['二倍频占比',ratio===null?'无效':pct(ratio)]],
      note:(scale<1?'纵轴放大 40 倍，读数仍是原幅度。':'')+'阴影标出以 '+center+' 和 '+2*center+' Hz 为中心、各向左右扩 8 Hz 的两带。将图中幅度乘以 128 再平方求和，得到与课内代码一致的 E。'+(ratio===null?
        '两带平方和不超过示例下限 10⁻¹²，特征无效，先待判。':
        '按本周固定门槛法，占比超过 20% 判 B，否则判 A。'+(ratio>.2?'本次判 B。':'本次判 A。'))};
  }
  const lessons = {
    '3-1': {
      theme:'采样与可辨识性', title:'只换初相，重合的两列点就能分开吗？',
      intro:'同一个 80 Hz 峰有两个解释。先让两路余弦从峰顶出发，再把低频初相固定为 +45°，只改高频初相。图中圆点才是仪器能看到的数据。',
      controls:[labels('采样率','1024 Hz','1200 Hz'),labels('两路初相','都为 0°','都为 +45°','+45° 与 −45°')],
      rule:'cos(2π(fₛ−f)n/fₛ + φ) = cos(2πfn/fₛ − φ)',
      reason:'n 是整数。去掉整圈 2πn 后，频率折回时初相也翻转。某一对相位能区分，仍可能有另一对给出完全相同的样本。',
      test:'先让第三组在 1024 Hz 下重合，再切到 1200 Hz。只有改变采样条件后仍符合预测，才能继续排查干扰来源。',
      source:sample,
      run(rate, mode) {
        const fs = [1024,1200][rate], x = series(25, n => n);
        const y = x.map(n=>cos(tau*80*n/fs + (mode ? PI/4 : 0)));
        const z = x.map(n=>cos(tau*944*n/fs + [0,1,-1][mode]*PI/4));
        const delta = max(...x.map(i=>abs(y[i]-z[i])));
        return {x, axis:'采样序号', unit:'读数', lines:[['80 Hz',y],['944 Hz',z]], dots:true, extent:[-1,1],
          stats:[['高频折回',fold(944,fs)+' Hz'],['最大差值',fmt(delta,5)]],
          note:delta<1e-10 ? '两列读数重合。重建算法只拿到同一列数，无法唯一反推出是哪一种振动。' :
            rate ? '高频在 1200 Hz 采样下折回 256 Hz，低频仍在 80 Hz。原来两个候选现在可区分。' :
            '两者频率都映到 80 Hz，但对应相位相反。此时只比谱峰的频率和高度，仍会漏掉差异。'};
      }
    },
    '3-2': {
      theme:'频谱与能量', title:'单根谱线变矮，振动真的变弱了吗？',
      intro:'保持直流 2、正弦幅度 0.1。只改采样长度或把频率偏移半赫兹。频谱画出局部，能量核算用全部频点。采样率始终为 1024 Hz。',
      controls:[labels('有效点数','1024','256'),labels('振动频率','80 Hz','80.5 Hz')],
      rule:'时域均方 = (|X₀|² + |Xₙᐟ₂|² + 2Σ|Xₖ|²) / N²',
      reason:'先减本段均值。X 是未经归一化的离散傅里叶变换结果，N 是点数。实信号正负频率对称，求和取第 1 到 N/2−1 格并乘二。直流和采样率一半处各算一次。这就是帕塞瓦尔能量关系。',
      test:'把时域与频域的均方根核对到小数点后五位。用最大单格反推幅度时，另记下它偏离 0.1 多少。',
      source:fourier,
      run(size, shift) {
        const n = [1024,256][size], step = 1024/n;
        const raw = sine(n,80+shift/2).map(v=>2+.1*v);
        const mean = sum(raw)/n, trace = raw.map(v=>v-mean);
        const spectrum = series(n/2+1, k=>project(trace, k*step));
        const energy = (spectrum[0]**2 + spectrum[n/2]**2 + 2*squares(spectrum.slice(1,-1)))/n**2;
        const x = series(32/step+1,i=>64+i*step);
        const y = x.map(f=>2*spectrum[f/step]/n);
        return {x,axis:'频率 / Hz',unit:'单边幅度',lines:[['去均值后',y]],stems:true,extent:[0,0.11],
          stats:[['峰值幅度',fmt(max(...y),5)],['时域均方根',fmt(sqrt(squares(trace)/n),5)],['频域均方根',fmt(sqrt(energy),5)]],
          note:'相邻格间隔 '+step+' Hz。'+(shift?'频率落在两格之间，能量分散到了邻格。截取的波形不是整周期，均值和均方根也可能略变。':'恰好截取整数个周期，幅度 0.1 集中在一格。均方根为 0.1 ÷ √2。')};
      }
    },
    '3-3': {
      theme:'加窗与分辨率', title:'补零以后，谱峰变准和分开两条谱线是同一件事吗？',
      intro:'以 1024 Hz 采集 80.5 Hz 正弦。可再添一条 81.5 Hz、同相起振的等幅正弦。对照两种窗，纵轴为各自峰值归一后的分贝，最低显示到 −60 dB。',
      controls:[labels('观察时长','1 秒','2 秒','4 秒'),labels('变换长度','原长','补到 8 倍'),labels('输入','单频','相隔 1 Hz 的双频')],
      rule:'频率网格 = fₛ / 变换长度　　真实记录时长 T = 有效点数 / fₛ',
      reason:'汉宁窗把两端压低，减少远端泄漏，代价是单峰主瓣变宽。这里用周期窗，余弦分母是 N，课内 np.hanning 对称窗用 N−1。矩形窗主瓣两侧第一零点相隔约 2/T，周期汉宁窗约 4/T。这个宽度有别于半高宽，图中半高对应 −6.02 dB。补零只加密网格。',
      test:'固定补零 8 倍，先比较单频的宽度和远端，再打开双频并加长记录。两峰间凹陷还受相位影响，不能只数最高的两格。',
      source:scipy('周期汉宁窗','windows.hann'),
      run(duration, pad, pair) {
        const t = 2**duration, n = 1024*t, grid = t*(pad?8:1);
        const a = sine(n,80.5), b = sine(n,81.5);
        const raw = a.map((v,i)=>v+pair*b[i]);
        const hann = raw.map((v,i)=>v*(1-cos(tau*i/n))/2);
        const x = series(12*grid+1, i=>75+i/grid);
        function spectrum(trace) {
          const values = x.map(f=>project(trace,f)), peak = max(...values);
          return values.map(v=>20*log10(max(v/peak,.001)));
        }
        return {x,axis:'频率 / Hz',unit:'相对峰值 / dB',lines:[['矩形窗',spectrum(raw)],['汉宁窗',spectrum(hann)]],dots:grid<=4,extent:[-60,0],inspect:80.5,
          stats:[['有效点数',n],['变换格距',1/grid+' Hz'],['汉宁单峰零点间距',4/t+' Hz']],
          note:'变换长度 '+1024*grid+'。'+(!pad?'图上的折线只连接变换格。补零后再观察格与格之间藏着的峰形。':pair?'两频率相距 1 Hz。保持两路起始相位和幅度不变，加长记录才能比较分辨能力。':t===1?'补零把半赫兹位置也纳入采样网格，峰顶更容易定位。再比较前后主瓣的零点距离。':'这次原始变换格已经包含 80.5 Hz。补零后峰位不变，旁瓣形状却更清楚了。')};
      }
    },
    '3-4': {
      theme:'非均匀采样', title:'同样缺四点，错把余下的数据接起来会丢掉多少幅度？',
      intro:'从 1024 Hz 采样的一秒正弦里去掉第 510 至 513 点。同一批保留值，一次按原时间作投影，一次把序号重新连排。两次都直接在原频率上估幅，不取变换后最接近的那一格。',
      controls:[labels('信号','128 Hz','80 Hz','256 Hz'),labels('漏记','4 点','1 点','0 点')],
      rule:'A(f) = 2 |Σ xᵢ exp(−j2π f tᵢ)| / 有效点数',
      reason:'每个读数都按自己的时刻 tᵢ 旋转后相加。把后半段整体左移 m 拍会引入 360° × f × m / 1024 的相位错位。保留时刻可以避免这个错误，但缺口本身仍会改变频谱，图中投影不能代替完整波形恢复。',
      test:'对比 128 Hz 和 256 Hz。后者碰巧整圈对齐，幅度没掉也不能证明没有缺样。把首周的时间戳检查放在计算前。',
      source:scipy('非等间隔数据的另一种估计','lombscargle'),
      run(which, gap) {
        const f = [128,80,256][which], missing = [4,1,0][gap];
        const times = series(1024,i=>i).filter(i=>i<510||i>=510+missing);
        const raw = times.map(i=>sin(tau*f*i/1024));
        const x = series(65,i=>f-4+i/8);
        const correct = x.map(k=>2*project(raw,k,times)/raw.length);
        const packed = x.map(k=>2*project(raw,k)/raw.length);
        const angle = 360*f*missing/1024;
        return {x,axis:'频率 / Hz',unit:'投影幅度',lines:[['原始时间',correct],['压紧序号',packed]],extent:[0,1.05],
          stats:[['错位角',fmt(angle)+'°'],['原时刻幅度',fmt(correct[32])],['压紧后幅度',fmt(packed[32])]],
          note:missing?'跨缺口间隔变为正常的 '+(missing+1)+' 倍。'+(angle===180?'后半段反相，真峰几乎抵消。':angle===360?'后半段恰巧旋转一整圈，两种计算重合。':'主峰受损，邻近频点还可能冒出额外的峰。'):'无缺口时两种时标一致。这里密集取频点只是为了看清峰形。'};
      }
    },
    '3-5': {
      theme:'阶次跟踪', title:'固定在 50 Hz 的干扰，什么时候也像轴的二阶振动？',
      intro:'把每转发生两次的振动和 50 Hz 固定干扰叠在一张图上。假定各档转速都稳定。低采样率时，两条候选曲线会再次相交。',
      controls:[labels('采样率','1024 Hz','120 Hz'),labels('轴速','1500 转/分','900 转/分','2100 转/分','2400 转/分')],
      rule:'二阶频率 = 2 × 转速 / 60　　观测频率 = |f − 最近的整数倍采样率|',
      reason:'阶次是振动频率与每秒转数之比。必须先排除折叠，才能把频率除以转频。单一转速下两个候选可能给出完全相同的结果。',
      test:'固定 2100 转/分，先用 120 Hz 采样，再换 1024 Hz。第 11 周划谐波统计带时，先确认谐波没有折回。',
      source:sample,
      run(rate, speed) {
        const fs = [1024,120][rate], rpm = [1500,900,2100,2400][speed];
        const freq = rpm/30, seen = fold(freq,fs);
        const x = series(41,i=>600+i*60);
        return {x,axis:'转速 / 转每分',unit:'观测频率 / Hz',lines:[['每转两次',x.map(v=>fold(v/30,fs))],['固定干扰',x.map(()=>50)]],cursor:rpm,extent:[0,100],
          stats:[['真实二阶',freq+' Hz'],['观测值',seen+' Hz'],['表观阶次',fmt(seen*60/rpm,2)]],
          note:seen===50?(freq===50?'真实频率相同。改变转速，找出随转速移动的那一条。':'真实二阶为 70 Hz，但在此采样率下折回 50 Hz。先提高采样率再看。'):'候选频率已分开。若实测多档转速都接近预测曲线，才有理由继续查与转动同步的激励。'};
      }
    },
    '4-1': {
      theme:'线性与时不变性', title:'测完一次脉冲响应，能推算所有输入吗？',
      intro:'把单独的 10 克和 5 克脉冲分别送入五点平均。将第二份输出平移，再与第一份相加。比较这个预测和两次扰动一起作用的实际计算。',
      controls:[labels('输出处理','不限制','封顶 2 克'),labels('脉冲间隔','1 拍','3 拍','5 拍')],
      rule:'线性系统 F 满足 F(x₁+x₂) = F(x₁)+F(x₂)，且 F(ax) = aF(x)',
      reason:'若系数不随时间改变，输入推迟几拍，输出也推迟几拍。再加上零初始状态与线性，就能用平移、缩放后的脉冲响应叠加成卷积。输出限幅会破坏叠加性。',
      test:'开启封顶，再把间隔改为 5 拍。找到一个叠加测试通过、系统却仍然非线性的反例。只做小信号实验也可能漏掉这种限制。',
      source:mit,
      run(cap, pause) {
        const d = 1 + 2*pause, x = series(12,i=>i);
        const clip = v=>cap?min(v,2):v, h = k=>(k>=0&&k<5) ? .2 : 0;
        const a = x.map(i=>clip(10*h(i))+clip(5*h(i-d)));
        const b = x.map(i=>clip(10*h(i)+5*h(i-d)));
        const errors = x.filter(i=>a[i]!==b[i]);
        return {x,axis:'采样序号',unit:'输出 / 克',lines:[['分别算再相加',a],['一起算',b]],extent:[0,3],dots:true,inspect:d,
          stats:[['不一致',errors.length+' 拍'],['最大差',max(...a.map((v,i)=>v-b[i]))+' 克']],
          note:errors.length?'单独响应都未超过 2 克，重叠时的 3 克却被压到 2 克。差异来自限幅。':cap?'两个脉冲影响的时间段没有交叠，刚好避开了上限。换回 1 拍就能暴露非线性。':'两条曲线重合。用同一组固定权重算两列再相加，与先相加再算相同。'};
      }
    },
    '4-2': {
      theme:'噪声增益与零点', title:'窗口更长，为什么反而漏过了 200 Hz 干扰？',
      intro:'每秒采 1000 点。用同一对滑动平均器处理白噪声和一根固定频率的谱线。图上读幅度比，竖线对应本次干扰。',
      controls:[labels('干扰频率','200 Hz','50 Hz','110 Hz','350 Hz')],
      rule:'白噪声标准差比 = 1/√M　　单频幅度比 = |sin(Mπf/fₛ) / (M sin(πf/fₛ))|',
      reason:'M 个不相关、同方差的样本相加，方差相加，再除以 M²。单频各点却有关联，要把 M 个不同相位的向量相加。刚好绕满一圈且各向量不全同向时，它们彼此抵消。',
      test:'分别按白噪声标准差和 200 Hz 残余选择窗口。若只能留一个方案，先说明现场误差由哪一种主导，再说明能承担的响应延迟。',
      source:scipy('数字滤波器频率响应','freqz'),
      run(choice) {
        const f = [200,50,110,350][choice], x = series(251,i=>i*2);
        const line = n => [n+' 点平均',x.map(k=>movingGain(n,k))];
        const a = movingGain(5,f), b = movingGain(9,f);
        return {x,axis:'输入频率 / Hz',unit:'幅度比',lines:[line(5),line(9)],extent:[0,1],cursor:f,
          stats:[['五点残余',pct(a)],['九点残余',pct(b)]],
          note:'理想白噪声下，五点和九点分别保留 '+pct(1/sqrt(5))+' 与 '+pct(1/3)+' 的标准差。但对 '+f+' Hz 的单频，'+(a<b?'五':'九')+'点的抑制更强。'};
      }
    },
    '4-3': {
      theme:'递推与极点', title:'一次到达九成，足以证明滤波器能稳定吗？',
      intro:'沿用 27 克阶跃，改递推系数 α。横线是正确终值，每拍更新后的输出从第 0 点画起。把 α 推过 1 和 2 两道边界。',
      controls:[labels('系数 α','1/3','1','1.5','2','2.05')],
      rule:'y[n] = αx[n] + (1−α)y[n−1]　　偏差 e[n] = (1−α)e[n−1]',
      reason:'固定输入时，每拍剩余偏差都乘以 p = 1−α。这个乘数是递推的极点。负号让误差换边，绝对值小于 1 才让初始误差不断缩小。',
      test:'比较 α=1.5 和 2 两组。写下第一次达到九成的点和最后一次离开 ±10% 带的点。观察结束仍越界的，不能报已稳定。',
      source:scipy('差分方程与初始状态','lfilter'),
      run(which) {
        const alpha = [1/3,1,1.5,2,2.05][which], p = 1-alpha;
        const y = recurrent(21,alpha,v=>v,27), x = series(y.length,i=>i);
        const outside = x.filter(i=>abs(y[i]-27)>2.7);
        const last = outside.length ? outside[outside.length-1] : -1;
        return {x,axis:'更新序号',unit:'读数 / 克',lines:[['递推输出',y],['终值目标',x.map(()=>27)]],dots:true,extent:[min(0,...y),max(30,...y)],
          stats:[['极点 p',fmt(p)],['首次过九成','第 '+y.findIndex(v=>v>=24.3)+' 点'],['留在 ±10% 内',last===20?'未观察到':'从第 '+(last+1)+' 点起']],
          note:p===-1?'偏差只换符号，大小不变。输出在 54 和 0 之间反复跳动。':p< -1?'每次摆动的幅度还在增大。提高更新强度使原本稳定的读数发散。':p<0?'输出左右摆动，但误差每拍都缩小。':p===0?'完全跟随本次输入。噪声也会原样通过。':'单调收敛。分两段运算时，必须把前一段最后一个 y 留给下一段。'};
      }
    },
    '4-4': {
      theme:'模拟频响与频率折叠', title:'100 Hz 和 2 kHz 最后会落在同一条谱线上吗？',
      intro:'有用信号与干扰各 100 毫伏。先过 15.8 千欧和可变电容组成的一阶低通，再采样。图上描出模拟幅频曲线，读数表另算采样后的位置。',
      controls:[labels('采样率','2100 Hz','2600 Hz','5000 Hz'),labels('电容','33 nF','10 nF','100 nF'),labels('干扰叠加点','低通之前','低通之后')],
      rule:'f꜀ = 1/(2πRC)　　|H(f)| = 1 / √(1+(f/f꜀)²)',
      reason:'先用干扰原本的 2000 Hz 计算模拟衰减，再算离散记录里能看见的频率。若两条谱线重合，采样后只能看到合成结果，合成幅度还取决于它们的相对相位。',
      test:'要求主信号保留至少 90%，干扰不超过 20 毫伏。逐档试电容，再将干扰接到低通之后。合不合格要按进入链路的位置判断。',
      source:sample,
      run(rate, cap, bypass) {
        const fs = [2100,2600,5000][rate], fc = 1/(tau*15800*[33,10,100][cap]*1e-9);
        const output = f=>100/hypot(1,f/fc), seen = fold(2000,fs);
        const signal = output(100), noise = bypass ? 100 : output(2000), x = series(221,i=>10*i);
        return {x,axis:'模拟频率 / Hz',unit:'输出 / 毫伏',lines:[['低通对 100 毫伏输入的响应',x.map(output)]],extent:[0,100],cursor:2000,
          stats:[['截止频率',round(fc)+' Hz'],['主信号',fmt(signal,1)+' mV'],['干扰',fmt(noise,1)+' mV']],
          note:'干扰落在 '+seen+' Hz，'+(seen===100?'与主信号重合。':'与主信号分开。')+(bypass?'干扰从后级加入，绕过了图中的衰减。':signal>=90&&noise<=20?'两项幅度预算均通过。':'未通过的项目是'+(signal<90?'主信号衰减过大':'干扰残留过大')+'。')};
      }
    },
    '4-5': {
      theme:'相位与群延迟', title:'都说慢两拍，为什么两种滤波器不能直接互换？',
      intro:'每毫秒一拍。把五点平均与 α=1/3 的递推放在一起，先看低频，再把关注频率推高。曲线描述窄带波包的包络延迟。',
      controls:[labels('关注频率','0 Hz','20 Hz','80 Hz','150 Hz','200 Hz')],
      rule:'群延迟 = −dφ/dω　　ω = 2πf/fₛ',
      reason:'φ 是滤波器的连续相位。五点对称权重的时间中心是 2 拍，在增益不为零处群延迟为 2 拍。递推极点 p=2/3，代入 (p cosω−p²)/(1−2p cosω+p²) 可见它随频率变。群延迟、阶跃达到九成、程序执行耗时各自回答不同的问题。',
      test:'从 0 调到 80 Hz，把两种幅度比与延迟都记下。再到 200 Hz，解释为什么不能给被消掉的那条谱线报告 2 毫秒延迟。第 10 周用真实模型速度检验反馈效果。',
      source:scipy('群延迟定义和零点边界','group_delay'),
      run(choice) {
        const f = [0,20,80,150,200][choice], p = 2/3, x = series(201,i=>i);
        const den = v=>1-2*p*cos(tau*v/1000)+p*p;
        const group = v=>(p*cos(tau*v/1000)-p*p)/den(v);
        return {x,axis:'频率 / Hz',unit:'群延迟 / ms',lines:[['五点平均',x.map(v=>v===200?null:2)],['一阶递推',x.map(group)]],extent:[-.5,2.1],cursor:f,
          stats:[['五点群延迟',f===200?'无定义':'2 ms'],['递推群延迟',fmt(group(f))+' ms']],
          note:'五点、递推分别保留 '+pct(movingGain(5,f))+' 和 '+pct((1-p)/sqrt(den(f)))+' 的幅度。'+(group(f)<0?'负群延迟不代表能预知未来。波形同时受到幅度和相位的重塑。':'它们的阶跃达到九成分别要 4 和 5 毫秒，从第一个新样本起算。')};
      }
    },
    '6-2': {
      theme:'差分器的带宽', title:'跨四拍看起来平稳，会不会把真实速度也抹掉？',
      intro:'采样间隔沿用 250 微秒。现在让位置按正弦规律变化，对比观测速度振幅和连续轨迹的真实导数振幅。先不加量化与丢帧，隔离差分本身的影响。',
      controls:[labels('跨越间隔','4 拍','1 拍','8 拍'),labels('振动频率','500 Hz','100 Hz','1000 Hz','1500 Hz')],
      rule:'估计速度 = (x[n]−x[n−M]) / (MT)　　幅度比 = |sin(πfMT) / (πfMT)|',
      reason:'M 拍差分等价于在 MT 秒内对真实速度取平均，时间中心在 MT/2 之前。与第 4 周的滑动平均一样，窗口能抵消周期分量。这里纵轴的分母是连续速度幅度，零频处画的是低频极限。',
      test:'让四拍窗口遇到 1000 Hz。虽满足每周期四次采样，两个端点的位置却相同。写出允许的幅度损失，再反求可以用多长的窗口。',
      source:mit,
      run(width, choice) {
        const span = [4,1,8][width]/4000, f = [500,100,1000,1500][choice];
        const gain = v=>v===0?1:abs(sin(PI*v*span)/(PI*v*span));
        const x = series(201,i=>10*i);
        return {x,axis:'轨迹频率 / Hz',unit:'幅度比',lines:[['相对理想微分',x.map(gain)]],extent:[0,1],cursor:f,
          stats:[['保留幅度',pct(gain(f))],['窗口中心滞后',span*500+' ms'],['首个零点',1/span+' Hz']],
          note:gain(f)<1e-10?'端点覆盖整数个周期，差分结果恒为零。测速输出为零仍可能有真实运动。':'这段窗口覆盖 '+fmt(f*span)+' 个周期。图上只画幅度，越过首个零点后还要检查相位翻转。'};
      }
    },
    '7-2': {
      theme:'定点误差与死区', title:'浮点能跟上，移植到 C 后为什么永远少两格？',
      intro:'复用第 4 周的一阶递推。每拍把剩余差距缩短三分之一，比较浮点参考和只存整数的实现。输入可为正也可为负。',
      controls:[labels('阶跃幅度','27 格','−27 格','2 格'),labels('内部精度','整格','1/16 格','1/256 格')],
      rule:'s ← s + trunc((Qx−s)/3)　　输出 y = s/Q',
      reason:'Q 是每格对应的内部单位数。C 的整数除法向零截断，因此 |Qx−s| 小于 3 时更新量恒为零。理论死区上限为 2/Q 格。用 Python 核对负数时不能直接拿 // 代替向零截断。',
      test:'把容差设为 0.01 格，比较最终误差与理论上限。再把阶跃改成负数。增加保留位前还要证明 Qx 和减法的中间量放得下。',
      source:['C11 委员会草案 · §6.5.5','https://open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf#page=110'],
      run(level, precision) {
        const amp = [27,-27,2][level], q = [1,16,256][precision];
        const x = series(30,i=>i);
        const a = recurrent(30,1/3,v=>v,amp);
        const b = recurrent(30,1/3,v=>Math.trunc(v),amp*q).map(s=>s/q);
        const errors = b.map((v,i)=>v-a[i]);
        return {x,axis:'更新序号',unit:'格',lines:[['整数输出减浮点参考',errors],['整数输出减目标',b.map(v=>v-amp)]],dots:true,inspect:29,
          stats:[['第 29 点输出',fmt(b[29],6)],['剩余差距',fmt(abs(amp-b[29]),6)],['死区上限',fmt(2/q,6)]],
          note:'此处先用足够宽的整数排除溢出，只考察舍入。'+(2/q<=.01?'死区上限已小于 0.01 格，但这并不约束每一拍的瞬态误差。':'按最坏死区不能保证 0.01 格。只多跑几拍也消不掉截断误差。')};
      }
    },
    '9-4': {
      theme:'离散化与稳定域', title:'换了求解步长，怎么判断是模型失稳还是算法失稳？',
      intro:'时间常数 τ 固定为 10 毫秒，输入保持为 1。从同一零状态出发，把零阶保持下的精确解和前向欧拉近似画在相同的采样时刻。再加一条第 4 周的递推作对照。',
      controls:[labels('更新步长 T','15 ms','20 ms','25 ms','1 ms')],
      rule:'H(z) = (1−p) z⁻¹ / (1−p z⁻¹)　　精确 p = exp(−T/τ)，欧拉 p = 1−T/τ',
      reason:'指令到下一拍才改变速度，故分子多一个 z⁻¹。第 4 周递推的 α 取 T/τ，再把输出推迟一拍，就与欧拉法逐点相同。零初值下的稳定边界取决于极点 p 是否严格落在单位圆内。',
      test:'比较 15、20、25 毫秒，分别辨认衰减振荡、等幅往返和发散。再回到 1 毫秒，记录第 10 毫秒两种方法相差多少。',
      source:scipy('零阶保持与欧拉离散化','cont2discrete'),
      run(choice) {
        const step = [15,20,25,1][choice], p = 1-step/10, z = exp(-step/10);
        const x = series(11,i=>i*step);
        const exact = x.map(t=>1-exp(-t/10)), euler = x.map((_,i)=>1-p**i);
        return {x,axis:'时间 / ms',unit:'归一化速度',lines:[['精确解',exact],['前向欧拉',euler],['递推延后一拍',[0,...recurrent(10,step/10)]]],dots:true,
          stats:[['精确极点',fmt(z,4)],['欧拉极点',p],['第十步偏差',fmt(euler[10]-exact[10],5)]],
          note:'欧拉与递推曲线重合。'+(p===-1?'误差符号交替，幅度不缩小。':p< -1?'精确解仍在收敛，发散来自步长过大的近似。':'极点模小于 1，误差趋零。稳定也不保证瞬态准确。')};
      }
    },
    '10-3': {
      theme:'滤波与闭环', title:'第一次进入合格区间，能提前多少拍误报稳定？',
      intro:'沿用每毫秒缩小 10% 差距的电机。目标 0.4，积分每拍累加 0.1 倍误差，指令限在 ±1。虚线为目标，两侧阴影是 ±2% 允许带，横轴画真实模型速度所在的时刻。',
      controls:[labels('送回控制器','延迟 3 拍','五点平均','即时读数'),labels('比例增益','2','3','4'),labels('显示时间','前 100 ms','全部 500 ms')],
      rule:'e = 目标 − 观测速度　　u = 限幅(Kₚ e + I)　　y[k+1] = 0.9y[k]+0.1u[k]',
      reason:'积分在本拍算完 u 后再更新。这里判定的是模型真实速度，不能把延迟读数或平均读数当成真值。从第 500 拍往前找最后一次越界，它的下一拍才是记录里持续达标的起点。',
      test:'保持比例增益 2，让延迟三拍和五点平均互换。记录超调与持续达标时间，核对第 4 周的群延迟能否直接当成闭环稳定时间。结论只限本次仿真范围。',
      source:mit,
      run(kind, gain, all) {
        // 选项按对照顺序排列。模型 0 是即时反馈，1 是纯延迟，2 是滑动平均。
        const y = controlled([1,2,0][kind],gain+2), now = controlled(0,gain+2);
        const x = series(all?501:101,i=>i);
        const ok = v=>abs(v-.4)<=.008;
        const first = y.findIndex(ok);
        const settle = 1+y.reduce((last,v,i)=>ok(v)?last:i,-1);
        return {x,axis:'时间 / ms',unit:'真实速度',lines:[['即时参照',now.slice(0,x.length)],['本次方案',y.slice(0,x.length)],['目标',x.map(()=>.4)]],
          horizontal:[.392,.408],extent:[min(0,...y),max(.46,...y,...now)],cursor:settle,inspect:first>=0?first:0,
          stats:[['首次入带',first<0?'未进入':first+' ms'],['持续到末拍',settle>500?'未保持':settle+' ms'],['超调',pct(max(0,max(...y)/.4-1))]],
          note:'指标按完整 500 拍计算。'+(settle>500?'末拍仍在区间外。':settle===first?'本次进入后未再越界。':'只找第一次达标会提前 '+(settle-first)+' 毫秒。')+(settle<=x[x.length-1]?'竖虚线标出持续达标的起点。':'')+'导出表只包含当前显示范围。'};
      }
    },
    '11-2': {
      theme:'频带特征与有效性', title:'信号缩小一百倍，谐波占比还能保持不变吗？',
      intro:'每秒采 1024 点，每窗 256 点。A 只有 64 Hz，B 另有 128 Hz 分量。加一根幅度固定为 0.02 的 124 Hz 干扰，它和二次谐波都在高频统计带内。',
      controls:[labels('输入','B 类','A 类'),labels('有效信号倍率','1','0.01','0'),labels('固定干扰','关闭','开启')],
      rule:'频带内 E = Σ|Xₖ|²　　特征 = E₂/(E₁+E₂)',
      reason:'先去均值，再按第 3 周的方法做变换。两个频带都来自同样长的记录，算占比时公共缩放因子会抵消。若只有有效信号被缩小而干扰不变，分子分母不再同步缩放。',
      test:'选 A 类，开启干扰后将有效信号缩到 0.01 倍。解释误判原因。再把有效输入设成零，比较开关干扰。能做除法远不足以证明特征可用。',
      source:fourier,
      run(kind, power, noise) {
        return feature(64,64,[1,.01,0][power],kind?1:.8,kind?0:.6,noise*.02);
      }
    },
    '11-4': {
      theme:'转速迁移与验证', title:'换一个转速，预测为什么会从 B 变成 A？',
      intro:'固定 B 类输入，两条正弦的幅度仍为 0.8 与 0.6。基频不断上移，二倍频移动得更快。固定方案沿用 64 和 128 Hz，跟踪方案按外部转速参考调整中心。',
      controls:[labels('真实基频','72 Hz','64 Hz','80 Hz'),labels('频带策略','固定中心','准确跟踪','基频低估 8 Hz')],
      rule:'统计带 = [中心频率 − 8, 中心频率 + 8] Hz　　两带中心为 f̂ 与 2f̂',
      reason:'第 3 周的阶次判断现在决定哪些格子被计入特征。基频估低 8 Hz，二倍频中心就低了 16 Hz。这是前级估计误差向分类器传播的路径。',
      test:'固定 72 Hz 依次测试三种方案，再换 80 Hz。保留误判和无效两种反例。用独立验证批次定策略，冻结后再评价留出的测试批。',
      source:fourier,
      run(which, mode) {
        const f = [72,64,80][which];
        return feature(f,[64,f,f-8][mode],1,.8,.6);
      }
    }
  };
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  // 刻度采用 1、2、2.5、5、10 之间的合适步长。纵轴优先保留 0，横轴避免在手机上挤到一起。
  function ticks(lo, hi, count) {
    const scale = (hi-lo) / count;
    const unit = 10 ** floor(Math.log10(scale));
    const step = unit * [1,2,2.5,5,10].find(s => s*unit >= scale);
    const first = ceil(lo/step - 1e-8);
    const last = floor(hi/step + 1e-8);
    return series(last-first+1, i => +((first+i)*step).toFixed(7));
  }

  /** 图中的线、点和下载表使用同一批数，不在插值位置伪造读数。
   * 参考竖线钉住选定的实验条件，独立读数游标还可以查看其余位置。
   * 宽度变化时只重排坐标和刻度，保留游标，不重新计算傅里叶投影。 */
  function plot(figure) {
    const head = node('div','sys-axis');
    const chart = svg('svg',{class:'sys-plot',role:'slider',tabindex:'0','aria-label':'移动游标读数'});
    const readout = node('div','sys-values');
    const hint = node('div','sys-hint','轻触或拖动读数，也可用方向键逐点查看');
    figure.append(head,chart,readout,hint);
    let model, point, left, right, width, cursor, coordinate;
    const tone = i => ['#65e2c2','#ffc277','#d1b3ff'][i];
    function seek(target) {
      point = max(0,min(target,model.x.length-1));
      const x = model.x[point], px = coordinate.x(x);
      const marks = [svg('line',{x1:px,x2:px,y1:coordinate.top,y2:coordinate.base,stroke:'#fffbe5','stroke-width':1.1})];
      function pair(label, text, color) {
        const group = node('span','sys-pair');
        if (color) group.style.setProperty('--series',color);
        group.append(node('span','',label),node('b','',text));
        return group;
      }
      const cells=[pair(model.axis,fmt(x,6))];
      model.lines.forEach(([label,data],i)=>{
        const y=data[point];
        if (y!==null) marks.push(svg('circle',{cx:px,cy:coordinate.y(y),r:4+(model.lines.length-1-i)*2.6,fill:'#0d3842',stroke:tone(i),'stroke-width':2.25}));
        cells.push(pair(label,y===null?'无定义':fmt(y,6),tone(i)));
      });
      cursor.replaceChildren(...marks);
      readout.replaceChildren(...cells);
      chart.setAttribute('aria-valuenow',x);
      chart.setAttribute('aria-valuetext',cells.map(el=>el.textContent).join('，')+'，纵轴'+model.unit);
    }
    function layout() {
      if (!model || !figure.clientWidth) return;
      width=max(230,round(chart.clientWidth));
      const height = width<425?188:225;
      const top=10, base=height-27;
      const {x,lines,extent,stems,dots,bands,horizontal}=model;
      const first=x[0],last=x[x.length-1],all=lines.flatMap(l=>l[1]).filter(v=>v!==null);
      const [lo,hi]=extent||[min(...all,0),max(...all,0)];
      const yt=ticks(lo,hi,5);
      left=max(30,...yt.map(v=>String(v).length*7.5+10));
      right=width-18;
      const X=v=>left+(v-first)/(last-first)*(right-left);
      const Y=v=>base-(v-lo)/(hi-lo)*(base-top);
      coordinate={x:X,y:Y,top,base};
      chart.setAttribute('viewBox',[0,0,width,height].join(' '));
      chart.setAttribute('aria-valuemin',first);
      chart.setAttribute('aria-valuemax',last);
      const axes=svg('g',{class:'sys-grid'});
      for (const v of yt) {
        const y=Y(v);
        axes.append(svg('line',{x1:left,x2:right,y1:y,y2:y,opacity:v===0 ? .45 : .17}),svg('text',{x:left-7,y:y+4,'text-anchor':'end'},v));
      }
      for (const v of ticks(first,last,max(3,min(9,floor((right-left)/48))))) {
        const pos=X(v);
        axes.append(svg('line',{x1:pos,x2:pos,y1:top,y2:base,opacity:.14}),svg('text',{x:pos,y:base+20,'text-anchor':'middle'},v));
      }
      for(const [a,b] of bands||[]) axes.append(svg('rect',{x:X(a),width:X(b)-X(a),y:top,height:base-top,fill:'#65e2c2',opacity:.14}));
      if(horizontal) axes.append(svg('rect',{x:left,width:right-left,y:Y(horizontal[1]),height:Y(horizontal[0])-Y(horizontal[1]),fill:'#e4fd92',opacity:.25}));
      if(model.cursor>=first && model.cursor<=last){
        axes.append(svg('line',{x1:X(model.cursor),x2:X(model.cursor),y1:top,y2:base,'stroke-width':1.2,'stroke-dasharray':'3 4',opacity:.85}));
      }
      const traces = svg('g',{class:'sys-traces'});
      lines.forEach(([,ys],k)=>{
        const color=tone(k), drawable=svg('g',{stroke:color,fill:'none'});
        let d='';
        ys.forEach((v,i)=>{
          // 增益为零处群延迟无定义，曲线在这一点断开。图中不给空值补零。
          if(v===null)return;
          const a=fmt(X(x[i]),2),b=fmt(Y(v),2);
          d+=stems?'M'+a+' '+Y(0)+'V'+b:(i&&ys[i-1]!==null?'L':'M')+a+' '+b;
          if (stems||dots) drawable.append(svg('circle',{cx:a,cy:b,r:stems?2.8:k?2.4:3.8,fill:k||stems?color:'#0d3842','stroke-width':1.4}));
        });
        drawable.prepend(svg('path',{d,'stroke-width':stems?1.8:2.1,'stroke-dasharray':['none','7 4','2 4'][k],'stroke-linecap':'round','stroke-linejoin':'round'}));
        traces.append(drawable);
      });
      cursor=svg('g',{});
      chart.replaceChildren(axes,traces,cursor);
      seek(point);
    }
    function touch(event) {
      const rect = chart.getBoundingClientRect();
      if (!rect.width) return;
      const pos=(event.clientX-rect.left)*width/rect.width;
      seek(round((pos-left)/(right-left)*(model.x.length-1)));
    }
    chart.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      chart.setPointerCapture(e.pointerId);touch(e);
    });
    chart.addEventListener('pointermove',e=>{if(chart.hasPointerCapture(e.pointerId))touch(e)});
    chart.addEventListener('keydown',e=>{
      const skip=max(1,floor(model.x.length/10));
      const selected={ArrowLeft:point-1,ArrowRight:point+1,ArrowUp:point+1,ArrowDown:point-1,Home:0,End:model.x.length-1,PageUp:point+skip,PageDown:point-skip}[e.key];
      if(selected!==undefined){e.preventDefault();seek(selected)}
    });
    if ('ResizeObserver' in window) new ResizeObserver(()=>{
      if (figure.clientWidth && width!==max(230,round(chart.clientWidth))) layout();
    }).observe(figure);
    return result=>{
      model=result;
      const pts=model.x;
      // 初始读数优先落在实验指定位置，越出当前显示范围时只取最接近的端点。
      const aim=model.inspect??model.cursor??pts[floor(pts.length/2)];
      point=pts.reduce((ii,t,i)=>abs(t-aim)<abs(pts[ii]-aim)?i:ii,0);
      head.replaceChildren(node('span','',model.unit),node('span','',model.axis+' →'));
      layout();
    };
  }

  function saveCurve(key,lesson,choices,model) {
    const labels=[model.axis,...model.lines.map(([name])=>name+'（'+model.unit+'）'),...lesson.controls.map(c=>c[0])];
    const settings=lesson.controls.map((c,i)=>c[choices[i]+1]);
    const escape=v=>'"'+String(v??'').replaceAll('"','""')+'"';
    const rows=model.x.map((x,i)=>[x,...model.lines.map(([,data])=>data[i]),...settings]);
    const csv=[labels,...rows].map(row=>row.map(escape).join(',')).join('\r\n');
    const a=node('a','');
    a.download='signal-'+key+'-'+choices.join('-')+'.csv';
    a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }

  /** 由 course-reader 在首次进入日课时调用，week 和 day 从 1 开始。
   * 没有配套推演的日课保留空容器。切换题目时不写入学习进度。 */
  function mount(week,day,host) {
    const key=week+'-'+day,lesson=lessons[key];
    if (!host||!lesson||host.childElementCount) return;
    const box=node('section','sys-lab');
    const caption=node('div','sys-kicker');
    caption.append(node('strong','','信号与系统 · '+lesson.theme),node('small','','教学仿真'));
    const title=node('h5','',lesson.title);
    title.id='sys-'+key;box.setAttribute('aria-labelledby',title.id);
    box.append(caption,title,node('p','sys-intro',lesson.intro));
    const settings=node('div','sys-setup');
    const choices=lesson.controls.map(()=>0);
    const buttons=lesson.controls.map(([name,...options],i)=>{
      const group=node('div','sys-group');
      group.setAttribute('role','group');group.setAttribute('aria-label',name);
      const bar=node('div','sys-switch');
      group.append(node('span','',name),bar);
      settings.append(group);
      return options.map((text,j)=>{
        const b=node('button','',text);b.type='button';
        b.onclick=()=>{if(choices[i]!==j){choices[i]=j;run()}};
        bar.append(b);return b;
      });
    });
    const figure=node('div','sys-figure');
    const results=node('div','sys-results'),stats=node('div','sys-stats'),note=node('p','sys-note');
    results.setAttribute('aria-live','polite');results.setAttribute('aria-atomic','true');
    results.append(stats,note);
    const rule=node('div','sys-rule');
    rule.append(node('div','sys-equation',lesson.rule),node('p','',lesson.reason));
    const test=node('p','sys-test');test.append(node('b','','换个条件'),lesson.test);
    const tail=node('div','sys-tail'),source=node('a','',lesson.source[0]+' ↗');
    source.href=lesson.source[1];source.target='_blank';source.rel='noopener noreferrer';
    const reset=node('button','','复位'),download=node('button','','导出图中数据 CSV ↓');
    reset.type=download.type='button';
    tail.append(source,reset,download);
    box.append(settings,figure,results,rule,test,tail);
    host.append(box);
    let model;
    const draw=plot(figure);
    function run() {
      buttons.forEach((group,i)=>group.forEach((b,j)=>b.setAttribute('aria-pressed',String(choices[i]===j))));
      model=lesson.run(...choices);
      draw(model);
      stats.replaceChildren(...model.stats.map(([name,value])=>{
        const pair=node('div','');
        pair.append(node('small','',name),node('strong','',value));
        return pair;
      }));
      note.textContent=model.note;
      reset.disabled=choices.every(i=>i===0);
    }
    reset.onclick=()=>{choices.fill(0);run()};
    download.onclick=()=>saveCurve(key,lesson,choices,model);
    run();
  }
  window.RiverSystems={mount};
})();
