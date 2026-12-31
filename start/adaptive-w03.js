/* 第三周从原始时间戳出发，依次改变采样率、记录长度、时钟连续性与转速。
 * 所有输入均为合成信号。图、表、判据和导出共享同一批读数，不上传用户文件。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const tau=2*Math.PI;
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const round=(x,d=5)=>Number(x.toFixed(d));
  const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  const std=x=>{const m=mean(x);return Math.sqrt(mean(x.map(v=>(v-m)**2)))};
  const fold=(f,fs)=>Math.abs(f-fs*Math.round(f/fs));
  const number=(label,answer,unit,why,tol=0)=>({label,answer,unit,tol,why});
  const choice=(label,options,j,why)=>({label,options,answer:options[j],why});
  const knob=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const select=(key,label,options,value=0)=>({key,label,options,value});
  const trace=(label,values)=>({label,values});
  const sin=(i,hz,fs=1024)=>Math.sin(tau*hz*i/fs);
  const peak=xs=>xs.indexOf(Math.max(...xs));
  // 只计算屏幕上需要的频点。与对实数信号做离散傅里叶变换的同一格等价。
  // times 为原采样序号，仅缺行实验使用；传入时得到单频投影，不承诺重建缺失记录。
  function project(xs,f,fs,times){
    const w=tau*f/fs;
    let re=0,im=0;
    for(let i=0;i<xs.length;i++){
      const angle=w*(times?times[i]:i);
      re+=xs[i]*Math.cos(angle);
      im-=xs[i]*Math.sin(angle);
    }
    return Math.hypot(re,im)/xs.length;
  }

  lessons['3-1']={
    dayBrief: {
      scene: "振动传感器可能输出 80 Hz 或 944 Hz 的余弦信号，两者都从 1 V 波峰开始。采集器每秒均匀取 1024 点，先忽略模拟滤波和时钟误差。",
      answer: "还缺传感器实际采样的时刻。要把采样时间戳与任务收到同一帧的时刻对齐，才能分清采样间隔变化和传输延迟。",
      expected: "从同一个波峰开始，逐行比较两路采样电压。只要有一对同一时刻的读数不同，就有依据区分这两个候选频率。",
      reason: "每次采样间，两个余弦分别转过 28.125° 和 331.875°。两角相加恰为一圈，所以每次采样的电压都相同，944 Hz 也会显示为 1024 − 944 = 80 Hz。",
      verify: "只把采样率调到 1200 Hz。80 Hz 的峰不动，944 Hz 的峰移到 1200 − 944 = 256 Hz。对照第一个采样间隔结束时的读数，约为 0.914 V 和 0.228 V。"
    },
    skill:'alias-candidates',name:'用两档采样率排除候选',
    question:'两个振动为什么采出了相同波形？',
    scene:'第 2 周的归档已经逐帧核对。现在要查一根振动谱线的来源。两个候选都是从波峰起振、峰值 1 V 的余弦，一个是 80 Hz，另一个是 944 Hz。采样时钟理想，每秒取 1024 点。这里只比较信号，先不引入模拟滤波。',
    goal:'用两档采样率核对同一信号，指出还能成立的候选，以及什么情况下证据不够。',
    recall:'如果上一周只记下了每帧到达任务的时刻，还缺哪条时间轴才能知道传感器何时采样？',
    prediction:'把采样率从 1024 Hz 改到 1200 Hz。80 Hz 源仍然在 80 Hz，944 Hz 源在单边谱里会落在哪里？',
    options:['80 Hz','256 Hz','600 Hz','944 Hz'],
    controls:[
      knob('fs','采样率','Hz',768,2048,8,1024),
      select('view','读图方式',['只连采样点','放大拍间波形'])
    ],
    fault:{fs:1200,view:0},
    run({fs,view}){
      const high=fold(944,fs),stride=view?5:1;
      const t=series(view?31:17,i=>i/(stride*fs));
      const wave=f=>t.map(v=>round(Math.cos(tau*f*v),6));
      const a=wave(80),b=wave(944);
      const rows=t.map((v,i)=>[round(v*1000,6),i%stride?'拍间示意':'采样 '+(i/stride),a[i],b[i]]);
      const mark=a.findIndex((v,i)=>i%stride===0&&Math.abs(v-b[i])>1e-5);
      const verdict=high===80?'两路都落在 80 Hz，所有采样点重合。这档采样率无法区分两个候选。':
        '80 Hz 与 '+high+' Hz 已经分开。第 1 个间隔结束时，两路为 '+a[stride]+' V 和 '+b[stride]+' V。';
      return {columns:['时刻 / ms','来源','80 Hz / V','944 Hz / V'],rows,
        lines:[trace('80 Hz 源',a),trace('944 Hz 源',b)],unit:'V',mark,verdict,
        explain:'每隔 '+round(1000/fs,6)+' ms 取一次值。两路每拍转过 '+round(360*80/fs,3)+'° 与 '+round(360*944/fs,3)+'°。944 Hz 距最近的采样率整数倍 '+Math.round(944/fs)*fs+' Hz 相差 '+high+' Hz。'+
          (view?'每拍间再画四个示意点，只有标为采样的行进入记录。':'折线只连接记录值。切到拍间波形，把第 0 拍到第 1 拍之间放大。')};
    },
    terms:[['混叠','采样把不同的连续振动变成了相同的离散记录。','每秒采 800 点，从波峰开始的 710 Hz 与 90 Hz 余弦逐点重合。','测到 90 Hz 不能直接断定轴只在 90 Hz 振动。']],
    principle:'设 f 为原振动频率、fₛ 为采样率，单位均为 Hz 且 fₛ > 0。第 n 次采样的时刻为 n/fₛ 秒，n 从 0 起。余弦每步转过 360° × f/fₛ。正走和倒走相同角度，从波峰出发读到的高度相同。把 f 到最近整数倍 fₛ 的距离记成 f观，它一定在 0 到 fₛ/2 之间。这个折回算法能预测单边谱位置，逐点重合还要求幅度和相位匹配。',
    code:'import numpy as np\nfs = 1024  # 再试 1200\nt = np.arange(16) / fs\nx = np.cos(2*np.pi*80*t)\ny = np.cos(2*np.pi*944*t)\nprint(np.flatnonzero(~np.isclose(x, y, atol=1e-10, rtol=0)))',
    trap:'改变采样率时还改了转速，就无法判断峰移动是采样造成还是振源发生了变化。固定转速和模拟链再比较。',
    next:'下一课把 f观 换算为频率格号。到第 4 周，再判断重叠的信号要在哪一级分开。',
    practice:'把采样率依次设成 1024、864、1200 和 2048 Hz。先试 864 Hz，猜一下换了时钟是否就一定能分开。每档保留首次不同的采样序号，再找能直接观察 944 Hz 的一档。',
    variant(track,n){
      const fs=800+80*(n%13)+40*(Math.floor(n/13)%11),low=50+5*(n%9)+Math.floor(n/13)%4;
      const high=fs-low,mode=n%4;
      const second=mode===1?fs/2:mode===3?2*fs:fs+120;
      const alt=fold(high,second);
      if(track==='theory'){
        return {prompt:'固定一个 '+high+' Hz 的余弦源。先以 '+fs+' Hz 采样，再以 '+second+' Hz 采样。两次都从波峰起振。分别算单边谱折回后的频率。',
          fields:[number('第一档频率',low,'Hz','先找离信号最近的采样率整数倍。'),number('第二档频率',alt,'Hz','第二次要重新选最近整数倍，可能是 0 倍或 2 倍。')],
          hint:'列出 0、1、2 倍采样率，与源频率作差取绝对值。',steps:['第一档最近的倍频为 '+fs+' Hz。','第一档相距 '+low+' Hz。','第二档最近的是 '+Math.round(high/second)*second+' Hz，相距 '+alt+' Hz。'],
          remedial:'在纸上标出 0、400、800 Hz，找离 730 Hz 最近的刻度，核对距离是否不超过 200 Hz。'};
      }
      const obs=mode===2?low:alt,ambiguous=alt===low;
      return {prompt:'稳定余弦源只有 '+low+' Hz 或 '+high+' Hz 两种可能。以 '+fs+' Hz 采样看到 '+low+' Hz，再以 '+second+' Hz 采样看到 '+obs+' Hz。测量精确，比较单边谱。',
        fields:[number('高频候选在第二档的位置',alt,'Hz','先按第二档的采样率算高频候选会折到哪。'),
          choice('能留下哪个候选？',['仅低频源','仅高频源','两者仍可能'],ambiguous?2:obs===low?0:1,'只有同时解释两次读数的候选才能留下。')],
        hint:'先用候选预言读数，再去对照记录。',steps:['第一档两种候选均落在 '+low+' Hz。','第二档低频源仍在 '+low+' Hz，高频源在 '+alt+' Hz。',ambiguous?'第二次仍重合，需换另一档。':'只有 '+(obs===low?low:high)+' Hz 能解释两次观察。'],
        remedial:'把候选写在表格左边，两档采样率写在上边。每格只填折回后的频率，再逐行筛选。'};
    }
  };


  // 真实记录长度与频率网格分开保存。下面的单边幅值计算均避开直流与半采样率两格。
  const lengths=[256,512,1024,2048];
  lessons['3-2']={
    dayBrief: {
      scene: "传感器在 2 V 直流电压上叠加了 80 Hz、峰值 0.1 V 的正弦波。采集器从正弦波过零上升时开始，以 1024 Hz 均匀采样，先分析前 256 点，不补零。",
      answer: "增加同一采样率下的点数不够。以 1024 Hz 采样时，从波峰开始的 80 Hz 与 944 Hz 等幅余弦逐点相同，延长记录也无法分辨。",
      expected: "先算平均电压并从每个样本中扣除，再找波动的最大谱峰。格号从直流的第 0 格起算，换算后的峰位应与输入的 80 Hz 一致。",
      reason: "256 点覆盖 0.25 s，每格相差 1024 ÷ 256 = 4 Hz。去掉均值 2 V 后，第 20 格对应 80 Hz，峰值为 0.1 V，总体标准差约 0.071 V。",
      verify: "只把真实点数改为 1024 点。观察时间增至 1 s，每格间隔降至 1 Hz。峰从第 20 格移到第 80 格，换算后仍是 80 Hz。"
    },
    skill:'spectrum-bin',name:'把谱格换成频率',
    question:'谱峰落在第几格才是 80 Hz？',
    scene:'传感器输出稳定在 2 V 附近，叠加峰值 0.1 V、频率 80 Hz 的正弦。仍以 1024 Hz 均匀采样。记录从正弦分量过零上升处开始，无缺口，不补零，直流格编号为 0。',
    goal:'同时报告有效点数、窗口时长、每格间隔和峰值频率，核对去均值前后的波动。',
    recall:'若昨天 80 Hz 和 944 Hz 仍不能区分，今天仅增加同一档采样率下的点数够吗？',
    prediction:'把一秒记录截到前 256 点。这个正弦分量的最大谱峰会落到第几格？',
    options:['第 20 格','第 40 格','第 80 格','第 320 格'],
    controls:[select('size','真实点数',lengths.map(n=>n+' 点'),0),select('view','读图方式',['频谱峰附近','开头的 24 个样本'])],
    fault:{size:2,view:0},
    run({size,view}){
      const fs=1024,n=lengths[size],t=n/fs,step=fs/n;
      const x=series(n,i=>2+0.1*sin(i,80)),m=mean(x),ac=x.map(v=>v-m);
      const k=series(17,i=>80/step+i-8);
      const amplitudes=k.map(i=>round(2*project(ac,i*step,fs),7));
      const iPeak=peak(amplitudes),bin=k[iPeak];
      const time=series(24,i=>[round(1000*i/fs,6),i,round(x[i]),round(ac[i])]);
      return {columns:view?['t / ms','样本号','原值 / V','去均值 / V']:['频率 / Hz','格号 k','单边幅值 / V'],
        rows:view?time:k.map((v,i)=>[v*step,v,amplitudes[i]]),
        lines:view?[trace('原值',time.map(r=>r[2])),trace('去均值',time.map(r=>r[3]))]:[trace('去均值后',amplitudes)],
        unit:'V',mark:view?0:iPeak,
        verdict:n+' 个样本覆盖 '+t+' s 的分析窗，间隔 '+step+' Hz。第 '+bin+' 格 × '+step+' Hz = '+bin*step+' Hz，幅值 '+amplitudes[iPeak]+' V。',
        explain:'前两点相隔 '+round(1000/fs,6)+' ms，第一点读数 '+x[0]+' V，第二点 '+round(x[1])+' V。全段平均 '+round(m)+' V，总体标准差 '+round(std(x),6)+' V。去掉均值后，窗口正好含 '+bin+' 圈。'+(view?'图里只画开头 24 点，统计仍用全部 '+n+' 点。':'只画峰顶附近 17 格，格号从直流算起。')};
    },
    terms:[['频率格','把同一段记录与不同转速的正弦、余弦比较，格号表示该候选在分析窗里走了几圈。','0.5 s 窗里走 10 圈对应 20 Hz。','第 10 格只有在网格间隔为 1 Hz 时才代表 10 Hz。'],['总体标准差','每个值减去平均，再将差平方取平均，最后开方。','读数 1.9 V 和 2.1 V 的均值为 2 V，总体标准差为 0.1 V。','峰值 0.1 V 的正弦并非每一点都偏离均值 0.1 V。']],
    principle:'N 是真实样本数，fₛ 是采样率（Hz），两者均为正。离散傅里叶变换把 N 个点看作一段可重复的记录，每次重复相隔 T = N/fₛ 秒。末点时刻为 (N−1)/fₛ 秒，要再过一个间隔才进入下一段。第 k 格有 k 圈，所以 fₖ = k/T。实数的单边谱取 k 从 0 到 ⌊N/2⌋。X[k] 是第 k 格的复数变换结果，竖线表示取模。用矩形窗观察恰好落在内部整格的正弦，正负频率各分到一半幅值，所以单边幅值为 2|X[k]|/N。直流格与偶数长度记录的半采样率格不翻倍。',
    code:'import numpy as np\nfs, N = 1024, 256\nt = np.arange(N) / fs\nx = 2 + 0.1*np.sin(2*np.pi*80*t)\nf = np.fft.rfftfreq(N, d=1/fs)\na = abs(np.fft.rfft(x - x.mean())) / N\na[1:-1] *= 2  # 此例 N 为偶数，端点不翻倍\nk = a.argmax()\nprint(x.mean(), x.std(), k, f[k], a[k])',
    trap:'去均值前直接找最大格，2 V 的直流会压过 0.1 V 波动。只抄格号还可能把同一振动误认成另一种频率。',
    next:'下一课把 80 Hz 改成 80.5 Hz，检查窗口内不再走整数圈时，峰值和格号怎样解释。',
    practice:'从 256 点切换到 512 点，先记下均值与峰值格号，再用时长换算频率。用 Python 核对一次。',
    variant(track,n){
      const index=n%4,N=256*(2**index),df=[2,5,4,1,8][Math.floor(n/2)%5];
      const k=12+n%41+Math.floor(n/41)%30,fs=N*df,hz=k*df;
      const theory=track==='theory';
      return {prompt:theory?'连续采 '+N+' 点，采样率 '+fs+' Hz，不补零。去掉均值后第 '+k+' 格最高，格号从 0 起。':'以 '+fs+' Hz 连续采 '+N+' 点，内部正弦峰在第 '+k+' 格。改采 '+(2*N)+' 个真实点，输入、时钟均不变，正弦恰好在整格。两次都不补零。',
        fields:theory?[number('格间隔',df,'Hz','用采样率除以变换长度。'),number('主峰频率',hz,'Hz','格号需要乘每格的频率间隔。')]:
          [number('第二次峰值格号',2*k,'格','时长翻倍，同频信号在窗内走的圈数也翻倍。'),number('第二次峰值频率',hz,'Hz','核对新格号与新间隔的乘积。')],
        hint:'先在第一行写下每秒多少点和一共采了多少点，再为每段单独换算格间隔。',
        steps:[fs+' ÷ '+N+' = '+df+' Hz。','第 '+k+' 格对应 '+hz+' Hz。',theory?'反查 '+hz+' × '+(N/fs)+' s，窗内共 '+k+' 圈。':'第二次间隔 '+(df/2)+' Hz，峰格 '+(2*k)+'，频率仍为 '+hz+' Hz。'],
        remedial:'一段记录恰有 0.25 s。试把窗内的 3 圈换算成一秒的圈数，再和第 3 格对应。'};
    }
  };

  lessons['3-3']={
    dayBrief: {
      scene: "频谱仪以 1024 Hz 采集 1 s 的 80.5 Hz 单一正弦波。仪器给每个样本相同的权重，称为矩形窗。分析时再在末尾补入 1024 个零。",
      answer: "不补零时，1 s 记录的相邻频率格相差 1 Hz。80.5 Hz 位于 80 Hz 和 81 Hz 正中，离两格各差 0.5 Hz。",
      expected: "分别检查相邻格的频率差和峰顶两侧最近零点之间的宽度。后者叫主瓣宽度，能帮助判断相邻两个峰是否容易混在一起。",
      reason: "补零后每格相差 1024 ÷ 2048 = 0.5 Hz，最高格在 80.5 Hz。实际只采了 1 s，矩形窗主瓣宽度仍约为 2 ÷ 1 = 2 Hz，补零只加密了计算网格。",
      verify: "只把变换长度改成补零至 4 倍。每格间隔从 0.5 Hz 减至 0.25 Hz，主瓣宽度仍约为 2 Hz，不能据此断定能分开更近的频率。"
    },
    skill:'window-leakage',name:'区分网格与主瓣宽度',
    question:'多补几个零能分开两个近峰吗？',
    scene:'采样率仍是 1024 Hz。先观察一个 80.5 Hz 的正弦，再加入一根相距 1 Hz 的等幅同相正弦。只改一项，比较谱线之间的凹陷和远处残留。每条曲线分别把观察频带内的最高格归一为 1。',
    goal:'把真实时长、补零倍数和窗函数分开记录，判断哪些变化真正改变了区分近峰的能力。',
    recall:'一秒记录内正弦走 80.5 圈，哪两个整数格离它最近？',
    prediction:'同一秒的 1024 点后补 1024 个零，矩形窗单峰两侧第一零点之间的频率跨度会怎样？',
    options:['减半','不变','翻倍'],
    controls:[select('offset','第一根频率',['80 Hz','80.5 Hz'],1),select('pair','输入',['单根','另加高 1 Hz 的正弦']),
      select('window','对照窗',['矩形','周期汉宁'],0),select('pad','变换长度',['原点数','补零至 2 倍','补零至 4 倍'],1),
      select('duration','真实采样时长',['1 s','2 s','4 s'])],
    fault:{pair:1},
    run({offset,pair,window:win,pad,duration}){
      const f=80+offset/2,T=2**duration,n=1024*T,mul=2**pad,M=n*mul;
      const x=series(n,i=>sin(i,f)+(pair?sin(i,f+1):0));
      const weighted=win?x.map((v,i)=>v*(1-Math.cos(tau*i/n))/2):x;
      // 100% 真实格点。密网格时只缩窄视野，不把绘图插值充作傅里叶结果。
      const step=1024/M,half=Math.min(15,Math.round(6/step));
      const center=Math.round((f+pair/2)/step);
      const freqs=series(2*half+1,i=>(center+i-half)*step);
      const spectrum=v=>{
        const a=freqs.map(hz=>2*project(v,hz,1024));
        const top=Math.max(...a);
        return a.map(y=>round(y/top,6));
      };
      const a=spectrum(x),b=win?spectrum(weighted):a;
      const label=win?'周期汉宁':'矩形复测';
      const width=(win?4:2)/T;
      return {columns:['频率 / Hz','矩形相对幅值',label+'相对幅值'],rows:freqs.map((hz,i)=>[hz,a[i],b[i]]),
        lines:[trace('矩形',a),trace(label,b)],unit:'相对幅值',mark:peak(b),
        verdict:'真实 '+n+' 点，变换 '+M+' 点，格间隔 '+step+' Hz。'+label+'的单峰主瓣宽约 '+width+' Hz。'+(pair?'两源相距 1 Hz，须看实际峰形。':'最高格之一在 '+freqs[peak(b)]+' Hz。'),
        explain:(pair?'当前叠加 '+f+' Hz 和 '+(f+1)+' Hz 两根正弦，峰间距为 1 Hz。':'当前只有 '+f+' Hz 这一根正弦。')+
        '第一根频率在真实时长 T = '+T+' s 里走了 '+(f*T)+' 圈。'+(mul===1?'每格对应窗内一圈。':'添 '+(M-n)+' 个零后，每格对应真实窗内 '+1/mul+' 圈，真实圈数不变。')+
        '矩形窗单峰主瓣宽约 2/T = '+(2/T)+' Hz，补零不改变这个跨度。'+
        (win?'周期汉宁窗压低两端，远端泄漏一般减弱，但单峰主瓣变宽到约 4/T = '+width+' Hz。':'两条曲线都用矩形窗，重合作为基线。')+
        '图中只画 '+freqs[0]+' 到 '+freqs.at(-1)+' Hz 的真实变换格，各自归一，不能用来比较绝对幅值。'};
    },
    terms:[['频谱泄漏','在有限时间里截下一段，单个正弦的投影也可能散布到邻格。','80.5 Hz 采 1 s，首尾接成周期时少了半圈的对齐。','邻格有读数不等于现场多了另一台振源。'],['主瓣和旁瓣','一个频率在窗函数作用下展开的中央峰及两侧较低的小峰。','矩形窗真实采 2 s，单峰左右首零点跨度约 1 Hz。','把变换长度翻倍不一定把这个跨度缩小。']],
    principle:'T 是实际分析时长（s），N 是正的真实点数，M ≥ N 是包含补零的变换点数，fₛ 为采样率（Hz）。网格间隔 fₛ/M 决定在哪里读图。矩形窗单根谱线两侧首零点相距约 2/T Hz，周期汉宁窗约 4/T Hz。这是窗本身的尺度，不能当作两根任意强弱、相位不同的谱线必然可分的保证。先乘窗，再补零。',
    code:'import numpy as np\nfrom scipy.signal.windows import hann\nfs, N = 1024, 1024\nt = np.arange(N)/fs\nx = np.sin(2*np.pi*80.5*t)\nfor w in (np.ones(N), hann(N, sym=False)):\n    a = abs(np.fft.rfft(x*w, n=2*N))\n    a /= a.max()\n    print(a[158:165])',
    trap:'把“格间距更小”写成“两个真实源已分开”，会把窗引起的波纹当成第二根信号。换相位或强弱后要重新验证。',
    next:'下一课先审时间戳。仅凭文件总行数，无法断定每个点真的占用相同的采样间隔。',
    practice:'固定半格偏移与双频输入，对照 1 秒补零至 2 倍和 2 秒不补零。两次都用 2048 点变换，分别记录峰顶、峰间低谷和主瓣宽度。',
    variant(track,n){
      const T=[0.25,0.5,1,2,4][n%5],mul=2**(1+Math.floor(n/2)%3),fs=800+80*(n%37);
      const win=n%2,label=win?'周期汉宁':'矩形',width=(win?4:2)/T,step=1/(mul*T);
      const theory=track==='theory';
      return {prompt:'以 '+fs+' Hz 采 '+T+' s，采用'+label+'窗，方案甲补零至 '+mul+' 倍。'+(theory?'按单根谱线窗函数的两侧首零点估算主瓣宽度。':'方案乙在相同采样率下重新连续采 '+(T*mul)+' s，用相同窗且不补零。以更小的首零点跨度为目标。'),
        fields:theory?[number('甲的格间隔',step,'Hz','变换长度含补零。'),number('甲的单峰主瓣宽度',width,'Hz','首零点位置看真实时间与窗种类。')]:
          [choice('哪个方案的主瓣更窄？',['甲','乙','一样宽'],1,'主瓣尺度取决于真实观测时间。'),
           number('乙的格间隔',step,'Hz','乙用真实点数作为变换长度，先算它与甲的变换长度相差多少。'),
           number('乙的单峰主瓣宽度',width/mul,'Hz','换用更长的真实时长。'),
           choice('远端旁瓣相对主峰的一般趋势',['周期汉宁比矩形低','两种窗完全相同','周期汉宁比矩形高'],0,'比较相同真实时长、同一单频输入下的窗响应。')],
        hint:'分别列一行真实点数、一行变换点数，认清两个分母。',steps:['甲有 '+(T*fs)+' 个真实点，变换点数 '+(mul*T*fs)+'。','格间隔 '+step+' Hz，甲的单峰主瓣约 '+width+' Hz。',theory?'窗函数决定首零点系数，本题用 '+(win?4:2)+' 除以真实秒数。':'乙的首零点跨度约 '+width/mul+' Hz。汉宁窗抑制远端旁瓣，通常需要接受更宽的主瓣。'],
        remedial:'同样用 1024 点变换，分别写出 1024 个实点和 512 个实点加 512 个零对应的真实秒数，设采样率 1024 Hz。'};
    }
  };


  lessons['3-4']={
    dayBrief: {
      scene: "记录仪每秒采 1024 点，输入是 128 Hz、峰值 1 V 的正弦波。先检查完整的 1 s 日志，原序号从 0 起，每行都有可信的采样时间戳。",
      answer: "两种截取都能保留原采样时刻。只截短末尾，保留的样本仍等间隔。删除中间一段后，相邻两行可能跨过多个采样周期，不能按行号重新计时。",
      expected: "先逐行相减，检查每对相邻采样时刻是否都相差 1 ÷ 1024 s。只有间隔一致，才能直接按原采样率做等间隔频谱分析。",
      reason: "完整记录中，1024 个时间戳给出 1023 个间隔，每个都是 976.5625 μs。没有异常间隔，按原时刻估算的 128 Hz 信号幅值为 1 V。",
      verify: "只把连续缺失改成 4 点。原序号 509 到 514 跨过 5 个周期，即 4882.8125 μs，检查应拦截。若把后段提前 4 个周期拼接，128 Hz 波形会错开半圈。"
    },
    skill:'sample-gap-gate',name:'缺口与频谱准入',
    question:'删掉几行后还能沿用原频率轴吗？',
    scene:'沿用第 1 周的时间间隔检查。原档从 0 号点起，每秒 1024 点，恰好一秒。先看完整的 128 Hz、峰值 1 V 的正弦，再删去从 510 号起的若干行。删除只发生在日志里，保留下来的时刻仍可信。',
    goal:'定位第一个异常间隔，算出缺行数，决定能否让记录进入等间隔频谱计算。',
    recall:'昨天缩短了真实采样时间。今天保留文件首尾，只删中间一段。两种操作还共用哪条时间轴吗？',
    prediction:'删去 510 至 513 号共四行。若把两段直接接紧再按原采样率分析，128 Hz 正弦在接缝后的相位会错开多少？',
    options:['0°','90°','180°','360°'],
    controls:[knob('gap','连续缺失','点',0,8,1,0),select('signal','合成输入',['128 Hz','80 Hz','256 Hz']),
      select('gate','检查策略',['按时间间隔拦截','绕开检查，观察错谱'])],
    fault:{gap:4},
    run({gap,signal,gate}){
      const hz=[128,80,256][signal],fs=1024,dt=1e6/fs;
      const times=series(1024,i=>i).filter(i=>i<510||i>=510+gap);
      const raw=times.map(i=>sin(i,hz));
      const j=times.findIndex((v,i)=>i>0&&v-times[i-1]!==1);
      const accepted=j<0;
      const delta=accepted?1:times[j]-times[j-1];
      const actual=round(2*project(raw,hz,fs,times),6);
      const packed=round(2*project(raw,hz,fs),6);
      const angle=round(360*hz*(delta-1)/fs);
      const status=accepted?'允许常规变换':gate?'强行接紧，只作反例':'已拦截等间隔变换';
      // 横轴使用归档后的行号，表里另列原序号，避免把缺失后的下一行误写成第 510 号样本。
      const rows=series(15,k=>{
        const i=503+k,seq=times[i];
        return [i,seq,round(seq*dt,4),round((seq-times[i-1])*dt,4),round(raw[i],4)];
      });
      return {columns:['保留行号','原序号','时刻 / μs','距上点 / μs','信号 / V'],rows,
        lines:[trace('实际间隔',rows.map(r=>r[3])),trace('正常间隔',rows.map(()=>dt))],unit:'μs',mark:accepted?-1:j-503,
        verdict:status+'。'+(accepted?'1024 个时间戳等间隔。':'原序号 '+times[j-1]+' 到 '+times[j]+' 之间隔了 '+delta+' 拍，缺 '+(delta-1)+' 行。')+
          (gate?'接紧后在 '+hz+' Hz 投影的幅值为 '+packed+' V。':''),
        explain:'正常间隔 '+dt+' μs，最长 '+round(delta*dt,4)+' μs。按原时刻在 '+hz+' Hz 投影估幅，得到 '+actual+' V。'+
          (accepted?'原时间与重排行号对齐。':('若压紧缺口，后段整体提前 '+(delta-1)+' 拍，相位错开 '+angle+'°。'+
           (gate?(angle%360===0?'恰好转了整圈，幅值碰巧没变，时间仍是错的。':'对照两次数值，此差异来自换了时标。'):'保留两段，分开验收或使用明确支持非均匀时刻的方法。')))};
    },
    terms:[['相位','一轮周期里走到的位置，用角度表示。','125 Hz 信号一个周期 8 ms，错开 4 ms 就差半圈。','两段恰好错开一圈时，幅值可能不变，不能据此断言记录连续。']],
    principle:'令 Δt 为正常采样周期、D 为相邻保留行的时间差，两者用同一单位。只有固定采样、准确时间戳且 D 是 Δt 的正整数倍时，才可由 D/Δt−1 推出缺失数 m。把保留点重排会让后一段提前 mΔt，频率为 f Hz 的信号错相 360°×f×mΔt，代入时 Δt 要换成秒。这里的单频投影按每点真实时刻求正、余弦相关，再用两倍合成模除以有效点数。缺口也会改变投影估幅，不能当作完整数据恢复。',
    code:'import numpy as np\nseq = np.delete(np.arange(1024), np.s_[510:514])\nt = seq / 1024\nbad = np.flatnonzero(~np.isclose(np.diff(t), 1/1024, atol=1e-10, rtol=0))\nif bad.size:\n    print("禁止直接变换，断点", seq[bad[0]:bad[0]+2])\nelse:\n    print(np.fft.rfftfreq(len(t), 1/1024))',
    trap:'补齐四行零也引入了人为突变。若缺的是发送端尾部，还要拿发送清单核对，单查相邻差无法发现尾部丢行。',
    next:'下一课只截取采样间隔一致、转速稳定且配置版本相同的片段，才比较不同转速下的峰位。',
    practice:'先删 4 行，确认频谱入口被拦截。再绕开检查，比较 128 Hz 和 256 Hz。找出幅度碰巧不变但仍应拦截的样本。',
    variant(track,n){
      const dt=[200,125,250,100,500][n%5],gap=1+(n*3)%8,delta=(gap+1)*dt;
      const hz=100+(n%7)*100;
      const type=n%4,repeat=type===1,clean=type===2,jitter=type===3;
      const observed=repeat?0:clean?dt:jitter?dt*1.2:delta;
      const stamp=dt*(20+n%79);
      if(track==='theory'){
        const deg=round(360*hz*gap*dt/1e6,6);
        return {prompt:'采样周期严格为 '+dt+' μs，记录仅遗漏内部若干行。两个相邻保留时刻相距 '+delta+' μs。对 '+hz+' Hz 分量，按原周期接紧会错开多少角度？取累计角度，不折回，保留两位小数。',
          fields:[number('少了几行',gap,'行','先得出跨过几拍，右端点仍在。'),number('累计错相',deg,'°','把遗漏的总时间从微秒换为秒。',0.005001)],
          hint:'接紧前后相差的是缺失的行所占的时长。',steps:[delta+' ÷ '+dt+' = '+(gap+1)+' 个间隔。','缺少 '+gap+' 行，接紧让后段提前 '+(gap*dt)+' μs。','错开 360° × '+hz+' × '+(gap*dt)+'/1000000 = '+deg+'°。'],
          remedial:'在时间轴写 0、1、2、3、4 ms。删 1、2、3 后，右端点经过几段？少了几行？'};
      }
      return {prompt:'记录以 '+dt+' μs 为正常周期，时间戳无量化误差，无回绕，仅可能漏记。两行依次是 '+stamp+' μs、'+round(stamp+observed)+' μs，其余各行间隔均正常。若和假设矛盾，应重新检查时间来源。判断整段能否按原周期直接变换。',
        fields:[number('第二行的预期时刻',stamp+dt,'μs','以第一行为基准向后推进一个正常周期。'),
          choice('处理',['可直接变换','阻止并核查'],clean?0:1,'整段必须逐项满足标称正间隔。'),
          choice('最先发现的证据',['跨过多个完整周期','重复时间戳','间隔都符合','不是整数倍，条件矛盾'],type,'先做后时刻减前时刻，再与标称间隔比较。')],
        hint:'算出时间差与标称周期的比值，先判断它是否合法。',steps:['下一时刻原应为 '+(stamp+dt)+' μs，实际时间差为 '+round(observed)+' μs。','与标称周期之比为 '+round(observed/dt)+'。',clean?'全段相邻差一致，可按原周期变换。':repeat?'零间隔不能解释成漏行，先查时标。':jitter?'比值不是整数，不能声称跳过了整数个点。':'跨过 '+(gap+1)+' 个周期，须先处理断点。'],
        remedial:'在原时刻后只加一个标称周期，列出本该出现的下一个时刻。'};
    }
  };

  const orderHz=(rpm,order)=>rpm*order/60;
  lessons['3-5']={
    dayBrief: {
      scene: "振动仪以 1024 Hz 采样。轴速从 600 提到 900 转/分后，一根峰从 20 Hz 移到 30 Hz，另一根始终在 50 Hz。让转轴再稳定在 1500 转/分，保持安装不变。",
      answer: "先查两段时间戳是否等间隔、增益和采样配置是否一致。各取一段已稳速的记录，核对实际转速和转速波动，避开加减速过程。",
      expected: "把峰值频率除以每秒转数，算出每转发生几次。检验随轴变化的峰是否保持每转两次，并检查第三档转速能否把两根峰分开。",
      reason: "1500 转/分等于每秒 25 转。每转两次的振动频率为 25 × 2 = 50 Hz，与固定峰相差 0 Hz。单看峰位无法判断有几个来源。",
      verify: "只把第三档转速降到 1200 转/分。每转两次的峰应降至 40 Hz，固定峰仍在 50 Hz，两峰相差 10 Hz。还要另查固定峰的来源。"
    },
    skill:'speed-order',name:'转速与阶次',
    question:'这个峰跟着转轴走吗？',
    scene:'同一根轴在 600 和 900 转/分分别稳速。两份完整记录里，一根谱线由 20 Hz 移到 30 Hz，另一根均在 50 Hz。先用 1024 Hz 采样。保持安装和采样链不变，为第三档转速预测峰位。',
    goal:'分清每转次数与固定频率，识别两个假设落在同一格、需要额外复测的转速。',
    recall:'开始对比前要先核对时间戳、增益版本和哪些稳速条件？',
    prediction:'第三档为 1500 转/分。若两种规律都延续，单靠峰的位置可以区分它们吗？',
    options:['两根会重合','轴相关峰在 25 Hz','固定峰会移到 75 Hz'],
    controls:[knob('rpm','第三档转速','转/分',660,2400,60,1500),select('rate','采样率',['1024 Hz','120 Hz'])],
    fault:{rpm:1200},
    run({rpm,rate}){
      const fs=rate?120:1024,f=orderHz(rpm,2),obs=fold(f,fs);
      const rows=series(31,i=>{
        const speed=600+i*60,real=orderHz(speed,2),seen=fold(real,fs);
        return [speed,real,seen,50,round(seen*60/speed,3),round(50*60/speed,3)];
      });
      const same=obs===50;
      return {columns:['转速 / 转每分','二阶原频 / Hz','二阶观测 / Hz','固定峰 / Hz','表观阶次','固定峰折算阶次'],rows,
        lines:[trace('每转两次的观测峰',rows.map(r=>r[2])),trace('固定干扰',rows.map(r=>r[3]))],unit:'Hz',mark:(rpm-600)/60,
        verdict:rpm+' 转/分时二阶源为 '+f+' Hz，观察到 '+obs+' Hz。'+(same?'与 50 Hz 重合，单靠位置无法拆开。':'与固定 50 Hz 相距 '+Math.abs(obs-50)+' Hz。'),
        explain:'每秒转 '+rpm/60+' 圈，每转两次对应 '+rpm/60+' × 2 = '+f+' Hz。'+
        (f>fs/2?'超过半采样率 '+fs/2+' Hz，折到 '+obs+' Hz，算出的 '+round(obs*60/rpm,3)+' 阶只是表象。':'当前频率在半采样率以内，轴相关峰是 2 阶。')+
        '固定干扰若按转数去除，得到 '+round(50*60/rpm,3)+' 阶。'+(same?'在 1200 转/分再取一段，比较两根的走向。':'轴相关只能作为候选，还要检查激励和测量路径。')};
    },
    terms:[['阶次','把每秒重复次数除以每秒转数，得到每转重复几次。','720 转/分即 12 转/秒，36 Hz 波动对应 3 阶。','阶次不随转速变，也不能凭一条谱线锁定具体损坏部件。']],
    principle:'设轴速 r 为正数，单位转/分，则转频为 r/60 Hz。若每转出现 q 次，真实频率 f = q × r/60 Hz。反算 q = 60f/r。要先排除混叠并确认稳速。若 r 接近零，估计对转速误差极其敏感。快速升降速时应考虑按转角重采样或缩短分析段。图上中间转速是逐档稳速的合成预测。',
    code:'import numpy as np\nrpm = np.array([600, 900, 1500])\nf = 2*rpm/60\nfs = 1024\nseen = abs(f - np.rint(f/fs)*fs)\nprint(np.column_stack((rpm, seen, 60*seen/rpm, 60*50/rpm)))',
    trap:'真峰与固定峰可能直接重合，也可能折回后才重合。测到 50 Hz 不足以认定是电源干扰。',
    next:'周末把改速前后的谱线与线路时序并排留档。后续做振动分类时，转速变化还可能把目标峰移出统计频带。',
    practice:'固定 2100 转/分，将采样率从 120 Hz 改为 1024 Hz。写下两档峰位及表观阶次，解释这次为何只改采样时钟。',
    variant(track,n){
      const q=3+n%5,r1=8+n%11,r2=r1+4,r3=r2+2+n%3;
      const fixed=q*(n%2?r3+3:r3),moving=q*r3;
      const theory=track==='theory';
      return {prompt:'稳速 '+r1*60+' 与 '+r2*60+' 转/分，轴相关峰分别在 '+q*r1+' 和 '+q*r2+' Hz，另有固定的 '+fixed+' Hz 干扰。采样率 2048 Hz，排除折叠。换至 '+r3*60+' 转/分，假定轴相关峰保持同一阶次。'+(theory?'求阶次和第三档峰位。':'先预测，再判断第三档只按频率位置能否区别两者。假设恰落在整格，非重合均可分。'),
        fields:[...(theory?[number('轴相关阶次',q,'阶','除以每秒转数，不能直接除以每分钟转数。')]:[]),
          number('第三档轴相关峰',moving,'Hz','用同一阶次乘以第三档每秒转数。'),
          ...(!theory?[choice('判据',['不同频率，可以区分','两者重合，需要改速对照','固定峰也按比例移动'],moving===fixed?1:0,'比较预测频率，不要将固定峰同步缩放。')]:[])],
        hint:'先列每秒转数，再检验两次每转次数是否相等。',
        steps:['前两档每秒 '+r1+' 圈、'+r2+' 圈。','两次频率除以转频都为 '+q+' 阶。','第三档应在 '+moving+' Hz，'+(moving===fixed?'恰与固定干扰撞在同一格。':'距固定峰 '+Math.abs(fixed-moving)+' Hz。')],
        remedial:'若每秒转 10 圈，每转出现两次，先数一秒能经过多少次，再把过程反过来。'};
    }
  };


  // 只改变转速的两段合成记录。保留相同的直流、同一列背景干扰和同一采样时钟，
  // 把停轴段作为下一周滤波实验的参考。谱线的单位仍是 V，不对每幅图单独归一。
  function capture(rpm,N){
    const x=series(N,i=>2+0.1*sin(i,80)+0.025*sin(i,50)+
      (rpm?0.16*sin(i,orderHz(rpm,2)):0));
    const center=mean(x),ac=x.map(v=>v-center);
    const df=1024/N,freq=series(1+Math.floor(100/df),k=>k*df);
    const levels=freq.map(f=>round((f===0?1:2)*project(ac,f,1024),6));
    return {freq,levels,hz:freq[peak(levels)],sigma:round(std(ac),6)};
  }
  lessons['3-6']={
    dayBrief: {
      scene: "振动仪在 600 和 960 转/分时各以 1024 Hz 采 1 s。另在控制器端用 1 MHz 时钟比较 1 m 和 5 m 差分线，两端接线条件相同，终端电阻均为 120 Ω。",
      answer: "只改轴速，固定采样率、安装位置和线路。若峰位随每秒转数同比变化，每转出现的次数就保持不变，支持峰与转轴有关的假设。",
      expected: "分别核对两档谱峰和线路时序。以时钟第二个上升沿为起点，量到返回数据首次下降沿，再用长线读数减短线读数，检查能否追溯到同一工况。",
      reason: "频谱每格 1 Hz，20 Hz 和 32 Hz 均对应每转两次。长线比短线多用 0.48 − 0.30 = 0.18 μs，即 180 ns。两类记录分别生成，无法证明线长造成了谱峰变化。",
      verify: "只把档 B 转速调到 1200 转/分。档 B 主峰应从 32 Hz 移到 40 Hz，档 A 仍为 20 Hz。两条线的时序读数未改，时间差仍为 180 ns。"
    },
    skill:'spectrum-timing-report',name:'谱线与边沿的对照验收',
    question:'一个频谱峰能说明线路故障吗？',
    scene:'回放两次稳速采样与两次差分线路测量，四份记录独立生成。采样为 1024 Hz，档 A 为 600 转/分。线路在控制器端取同一时基的差分时钟和返回数据，时钟 1 MHz，比较 1 m 与 5 m 两种线长。两组起始终端均为 120 Ω。以时钟第二个上升沿为零，测到数据首次下降沿。所有读数均为合成。',
    goal:'交付可复查的干扰分析表，分列两次峰位、频率间隔、边沿时间差和不能据此认定的原因。',
    recall:'上一次两个候选在同一频率出现。只改哪一个量能检验“它随轴转速走”这个假设？',
    prediction:'同一测点的两次边沿间隔为 0.30 μs、0.48 μs，另有谱峰随转速移动。能凭这些读数认定线缆造成该谱峰吗？',
    options:['能，线变长同时边沿变晚','不能，需固定转速单独改变线路条件','能，改速后有峰移动'],
    controls:[select('view','对照图',['两次稳速频谱','同一时基的边沿']),knob('rpm','档 B 转速','转/分',720,1440,120,960),
      select('size','每次真实点数',['512 点','1024 点','2048 点'],1),
      knob('a','短线游标','ns',200,400,20,300),knob('b','长线游标','ns',280,600,20,480),
      select('termination','长线终端',['120 Ω','另换 100 Ω，混入第二个因素'])],
    fault:{view:1,termination:1},
    run({view,rpm,size,a,b,termination}){
      const n=512*(2**size),df=1024/n;
      const first=capture(600,n),second=capture(rpm,n),still=capture(0,n);
      const delta=b-a;
      // 低频区只保留偶数 Hz 的显示刻度，此处三根已知谱线均位于整数频率格。
      // 查峰始终使用 0~100 Hz 的全部傅里叶格，避免稀疏显示替代测量。
      const spec=series(51,i=>[2*i,first.levels[2*i/df],second.levels[2*i/df]]);
      const edge=series(33,i=>{
        const t=i*20-20;
        return [t,t>=0&&t<500?1:0,t<a?1:0,t<b?1:0];
      });
      const lines=view?[trace('时钟',edge.map(r=>r[1])),trace('短线',edge.map(r=>r[2])),trace('长线',edge.map(r=>r[3]))]:
        [trace('档 A',spec.map(r=>r[1])),trace('档 B',spec.map(r=>r[2]))];
      const summary='采 '+n+' 点，时长 '+n/1024+' s，格间隔 '+df+' Hz。600 与 '+rpm+' 转/分的主峰为 '+first.hz+'、'+second.hz+' Hz。短线 '+round(a/1000,2)+' μs，长线 '+round(b/1000,2)+' μs，长减短为 '+delta+' ns。';
      return {columns:view?['时刻 / ns','时钟','1 m 数据','5 m 数据']:['频率 / Hz','档 A / V','档 B / V'],rows:view?edge:spec,lines,
        unit:view?'逻辑值':'V',mark:view?edge.findIndex(r=>r[0]===Math.min(a,b)):spec.findIndex(r=>r[0]===second.hz),
        verdict:summary+(termination?'终端也变了，线长对照被混杂。':'两类记录分开采集，尚未建立谱线与线长的关联。'),
        explain:(view?'以 20 ns 为一格。游标取逻辑值从 1 变 0 的第一点；折线斜边只帮助读图，不代表模拟下降沿。':'两档主峰都是每转两次。图中每 2 Hz 显示一格，查峰用 0 至 100 Hz 的全部变换格。')+
          '两次总体标准差为 '+first.sigma+'、'+second.sigma+' V。另用同条件停轴段测得 '+still.sigma+' V，保留该段给第 4 周。'+
          (termination?'先恢复相同终端。':'时序差包含驱动、线路、接收与测量路径。')+'固定转速和测点，仅换线长，重复同步记录谱峰和边沿。'};
    },
    terms:[['边沿游标','在同一时基上标记指定的电平转换，再相减读出时间。','第一点 0.20 μs，第二点 0.55 μs，相隔 350 ns。','若两次触发参考沿不同，游标差会混入额外的时钟周期。'],['混杂因素','想知道一个条件的影响，却同时改变了别的条件。','线长从 1 m 变成 5 m，终端也从 120 Ω 换到 100 Ω。','重复很多次同一组混杂测量也不能单独认定线长贡献。']],
    principle:'设 A、B 两条链路各自的间隔 t 为返回数据下降时刻减去时钟指定上升时刻，单位 ns。用 t长−t短 得到有符号差，1 μs = 1000 ns。对稳速记录，令 N 为有效点数，采样率 fₛ 为 Hz，矩形窗不补零时格间隔为 fₛ/N。两种量对应不同测量对象，时间差不能直接当作谱峰成因。当前模拟固定采样通道增益与时钟，游标可手动移动，终端标签并不构成电路仿真。',
    code:'import numpy as np\nfs, N = 1024, 1024\nt = np.arange(N)/fs\nfor rpm in (600, 960, 0):\n    x = 2 + .1*np.sin(2*np.pi*80*t) + .025*np.sin(2*np.pi*50*t)\n    x += .16*np.sin(2*np.pi*(rpm/30)*t)\n    k = np.argmax(abs(np.fft.rfft(x - x.mean())))\n    print(rpm, fs/N, k*fs/N, x.std())\nprint("长减短 ns", 480 - 300)',
    trap:'两根峰分别为 20 Hz 与 32 Hz，可能只与轴速有关。用另一次接线试验的时间差解释这两根峰，缺少同转速的配对测量。',
    next:'第 4 周先复用本周停轴段的采样率和波动，再把输入换成无噪声阶跃单测响应。若改采样率，须重新核对频率轴。',
    practice:'第一段保留两档稳速的原始条件和结果，第二段切到边沿图核对长减短。第三段把终端换成 100 Ω，写下要恢复的对照条件。最后导出两次图表，另列未测的振铃、探头误差和板上时钟。',
    variant(track,n){
      const a=220+10*(n%11),b=340+20*(n%13),delta=b-a;
      const fs=[800,1200,1600][n%3],N=200*(1+(n%2)),df=fs/N,k=7+n%20;
      const mode=n%3,condition=['换线时还把终端从 120 Ω 改成了 100 Ω','线长对照中其余条件固定，两组频谱却来自不同转速','换线时还把数据测点由接收端移到发送端'][mode];
      if(track==='theory'){
        return {prompt:'各段以 '+fs+' Hz 均匀采 '+N+' 点，不补零。主峰在第 '+k+' 格，格号从 0 开始。另测短线间隔 '+(a/1000)+' μs、长线间隔 '+(b/1000)+' μs。给出表中三项实数。',
          fields:[number('变换格间隔',df,'Hz','由实际采样率和点数得到。'),number('峰值频率',k*df,'Hz','频率格编号从零起。'),number('长减短',delta,'ns','先相减，核对微秒与纳秒的倍率。')],
          hint:'将频率、时间分别计算，保持长减短的方向。',steps:[fs+' ÷ '+N+' = '+df+' Hz。',k+' × '+df+' = '+k*df+' Hz。',b+' − '+a+' = '+delta+' ns，仍应另列测量条件。'],
          remedial:'分别把 0.1 μs 换成 ns，把 100 点、1000 Hz 的变换间隔换成 Hz。'};
      }
      return {prompt:'短线间隔 '+a+' ns，长线间隔 '+b+' ns，'+condition+'。要检验线长是否改变干扰峰，其他因素均可控制。选择下一次单变量复测最先需补齐的条件。',
        fields:[number('观测间隔长减短',delta,'ns','先报告实读差，不扣除未经测量的传播时间。'),
          choice('只能据此写出什么？',['仅报告所测的总间隔差','已得到线缆单程传播时间','已经证明谱峰由线长造成'],0,'线路总时序、传播延时和振动源归属的证据范围不同。'),
          choice('补齐哪一项？',['固定相同终端再换线','同一转速下配对换线','还原同一个数据测点'],mode,'找到这次随线长一起变化的另一项。')],
        hint:'时序观察与归因分开写。圈出两次试验发生变化的条件。',
        steps:['总间隔差为 '+b+' − '+a+' = '+delta+' ns。','现有对照存在以下限制。'+condition+'。',['固定终端再换线。','固定转速并同步采集。','先统一数据测点。'][mode]+'保留原始样本和失败对照。'],
        remedial:'把每次试验的线长、转速、测点和终端列为四列。再设计只有线长一列不同的一行。'};
    }
  };
})();
