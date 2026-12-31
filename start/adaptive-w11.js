/* 第 11 周。窗、频率和报警代价均为合成条件，模型只计算数值，不访问学习记录。
 * 表中的 A、B 是两个实验类别；B 要提醒，A 不提醒，不推断真实故障。 */
(()=>{
  'use strict';
  const lessons=window.RiverLessons ||= {};
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const rms=a=>Math.sqrt(sum(a.map(x=>x*x))/a.length);
  const round=(v,d=5)=>Number(v.toFixed(d));
  const number=(label,answer,unit,why,tol=0)=>({label,answer,unit,why,tol});
  const choice=(label,answer,options,why)=>({label,answer,options,why});
  const slider=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const modes=(key,label,options,value=0)=>({key,label,options,value});
  const line=(label,rows,i)=>({label,values:rows.map(row=>row[i])});
  const TAU=2*Math.PI, FS=1024, EPS=1e-12;

  /** 按第 3 周的实数谱定义做指定频点的投影。输入频率为 Hz，幅值为 g，
   * 返回未缩放的幅值平方。与课中 rfft 的正频点同尺度，不把单边幅度当原始系数。 */
  function wave(f,a,b,count=256){
    return seq(count,i=>{
      const t=TAU*f*i/FS;
      return a*Math.sin(t)+b*Math.sin(2*t);
    });
  }
  function spectrum(x,hz){
    const mean=sum(x)/x.length;
    return hz.map(f=>{
      let re=0,im=0;
      for(let i=0;i<x.length;i++){
        const phase=TAU*f*i/FS;
        re+=(x[i]-mean)*Math.cos(phase);
        im-=(x[i]-mean)*Math.sin(phase);
      }
      return re*re+im*im;
    });
  }
  const inBand=(f,center,radius=8)=>Math.abs(f-center)<=radius;
  const power=(hz,spec,center,radius=8)=>sum(spec.filter((_,j)=>inBand(hz[j],center,radius)));
  const ratio=(a,b)=>a+b>EPS?100*b/(a+b):null;
  const pct=x=>x===null?'无效':round(x,4)+'%';
  const showEnergy=x=>x===0?'0':x<1e-5?x.toExponential(2):String(round(x,4));

  lessons['11-1']={
    dayBrief: {
      scene: "模拟风扇加速度计以 1024 Hz 采样，每 256 点为一窗。A 窗只有幅度 1 g 的 64 Hz 正弦波，B 窗叠加了 0.8 g 的 64 Hz 波和 0.6 g 的 128 Hz 波。",
      answer: "频点间隔等于采样率除以窗长。1024 Hz ÷ 256 = 4 Hz，64 Hz 和 128 Hz 分别落在第 16 和第 32 格，整窗恰好容纳 16 和 32 个周期。",
      expected: "只希望 B 窗触发提醒。把加速度读数逐个平方、取平均再开方，检查得到的均方根能否用 0.70 g 这条提醒线分开两窗。",
      reason: "整窗内两个正弦分量的乘积之和为零。A 窗均方为 1² ÷ 2，B 窗为 (0.8² + 0.6²) ÷ 2，均为 0.5 g²。两窗均方根都约为 0.7071 g，A 窗被误报。",
      verify: "只把提醒阈值升到 0.75 g。两窗的均方根均低于阈值，A 窗不再误报，B 窗却出现漏报。"
    },
    skill:'rms-counterexample',name:'强度阈值反例',
    question:'两段振动强度相同，为什么听起来不同？',
    scene:'从第 10 周控制一台电机，转到比较两段风扇振动。对照时固定采样率 1024 Hz 和窗长 256 点。A 只有幅度 1 g 的 64 Hz 正弦，B 把它换成 0.8 g 的 64 Hz 与 0.6 g 的 128 Hz 之和。g 是重力加速度单位。只要求 B 触发提醒。',
    goal:'构造一对强度阈值分不开的波形，用采样值和频谱同时核对原因。',
    recall:'第 3 周把一段信号拆成频率分量。要让两个频率都恰好落在频点上，采样率和窗长怎样配合？',
    prediction:'规定均方根超过 0.70 g 才提醒。两窗分别会怎样？',
    options:['只提醒 B','只提醒 A','两窗都提醒','两窗都不提醒'],
    controls:[modes('view','对照视图',['前 32 个点','频谱局部']),slider('harmonic','B 的二次谐波幅度','g',0,1,0.05,0.6),
      modes('balance','B 的基频幅度',['保持总强度','固定 0.8 g']),slider('limit','提醒阈值','g',0.4,1.1,0.01,0.70)],
    fault:{balance:0,harmonic:0.8,limit:0.75,view:1},
    run({view,harmonic:h,balance,limit}){
      const a=balance?0.8:Math.sqrt(Math.max(0,1-h*h));
      const A=wave(64,1,0),B=wave(64,a,h);
      const ra=rms(A),rb=rms(B),hz=seq(25,i=>48+i*4);
      const ma=spectrum(A,hz).map(x=>Math.sqrt(x)/128),mb=spectrum(B,hz).map(x=>Math.sqrt(x)/128);
      const rows=view?hz.map((f,i)=>[f,round(ma[i]),round(mb[i])]):seq(32,i=>[round(1000*i/FS,4),round(A[i]),round(B[i])]);
      const mark=rows.findIndex(r=>r[1]!==r[2]);
      const alarm=x=>x>limit?'提醒':'不提醒';
      const verdict=ra>limit?(rb>limit?'A 误报':'A 误报、B 漏报'):(rb>limit?'两窗恰好分开，但换幅度需复验':'B 漏报');
      return {columns:[view?'频率 / Hz':'时间 / ms',view?'A 幅度 / g':'A 读数 / g',view?'B 幅度 / g':'B 读数 / g'],rows,
        lines:[line('A',rows,1),line('B',rows,2)],unit:'g',mark,
        verdict:'A 为 '+round(ra,4)+' g，'+alarm(ra)+'。B 为 '+round(rb,4)+' g，'+alarm(rb)+'。阈值 '+limit+' g，'+verdict+'。',
        explain:'第 2 号点，A 为 '+round(A[2],4)+' g，B 为 '+round(B[2],4)+' g。B 在 64 Hz 和 128 Hz 的幅度分别是 '+round(mb[4],4)+' g 和 '+round(mb[20],4)+' g。整窗两分量的乘积和为零，B 的均方为 ('+round(a*a,4)+' + '+round(h*h,4)+') ÷ 2 = '+round(rb*rb,5)+' g²。'+
          (mark<0?'这次波形重合。增大谐波并保持总强度，再找差别。':
            '图上首次差别在 '+rows[mark][0]+(view?' Hz':' ms')+'。'+(Math.abs(ra-rb)<1e-9?'均方根相同，任意单一强度门槛都只能给相同决定。':'这次改变了总强度，不能据此证明分出了频率。'))};
    },
    terms:[['均方根','读数平方、取平均、再开平方，正负振动不会相互抵消。','两个读数 +2 g、−2 g 的均方根为 2 g。','同样的均方根不限定峰值、形状或频率。'],
      ['二次谐波','一个基频周期内再重复两次的正弦分量。','64 Hz 的二次谐波为 128 Hz。','频谱上第二高的峰不一定是二次谐波。']],
    principle:'n 从 0 到 255，t = n / 1024 秒。令 θ = 2π × 64 × t 弧度，a、b 为基频与二次谐波幅度，单位 g。将 (a sin θ + b sin 2θ)² 展开。本窗恰含 16 圈和 32 圈，交叉项平均为 0，两个正弦平方的均值均为 1/2。故均方根为 √((a²+b²)/2)。固定 a²+b²=1 g² 就能改变频率组成而不改变强度。未满整周期、存在偏置或削顶时要重新按样本计算。',
    code:'import numpy as np\nt = np.arange(256) / 1024\na = np.sin(2*np.pi*64*t)\nb = 0.8*a + 0.6*np.sin(2*np.pi*128*t)\nfor x in (a,b):\n    print(np.sqrt(np.mean(x*x)), np.abs(np.fft.rfft(x))[[16,32]]/128)',
    trap:'图只截取 32 点，强度按完整 256 点计算。听感变化是问题线索，未做声音或故障实测。',
    next:'下一课固定这两窗，检查 56～72 Hz 与 120～136 Hz 的频谱平方和。',
    practice:'固定总强度，把谐波从 0 推到 0.8 g。切到频谱观察 128 Hz，再将提醒线拉过两窗的均方根。记录误报和漏报发生的条件。',
    variant(track,n){
      const s=1+(n%29)*0.1, amp=round(0.5*s,2), first=round((n%2?0.3:0.4)*s,2), h=round((n%2?0.4:0.3)*s,2);
      const r=amp/Math.SQRT2,cut=round(r+(n%2?0.03:-0.03),2),active=r>cut;
      const base='两根正弦都整周期且频率不同，乘积平均为零。A 只有 '+amp+' g 的基频。B 基频幅度为 '+first+' g。';
      if(track==='theory')return {
        prompt:base+'B 另有 '+h+' g 的二次谐波。两窗均无偏置。计算 B 的均方根，保留三位小数，并与 A 比较。',
        fields:[number('B 的均方根',round(r,3),'g','先加两个平方，再除以 2，最后才开方。',0.00051),
          choice('两窗强度关系', '相等',['A 更大','相等','B 更大'],'比较幅度的平方和，不能把两个幅度直接相加。')],
        hint:'先求每个正弦分量的均方值。',steps:['A 的均方为 '+round(amp*amp/2,6)+' g²。','B 的均方为 ('+first+'² + '+h+'²) / 2 = '+round((first*first+h*h)/2,6)+' g²。','两者开根号后都为 '+round(r,3)+' g。'],
        remedial:'把 +1 g、−1 g 平方再平均。检查为何直接取平均得不到强度。'};
      return {
        prompt:base+'补一个正幅度二次谐波，使 B 与 A 均方根相等，保留两位小数。只希望 B 提醒，规则为均方根大于 '+cut+' g 就提醒。',
        fields:[number('应补幅度',h,'g','从目标幅度平方中扣去已用的基频幅度平方，再开方。',0.005),
          choice('运行后果',active?'两窗都提醒，误报 A':'两窗都安静，漏报 B',['两窗都提醒，误报 A','两窗都安静，漏报 B','只提醒 B'],'门槛读入的是均方根，先换算后比较。')],
        hint:'从 A 倒推总平方，再求 B 缺少的平方项。',steps:['两窗幅度平方和都要达到 '+round(amp*amp,5)+' g²。','剩余平方开根号得 '+h+' g。','共同均方根 '+round(r,4)+' g，'+(active?'高于门槛，A 被误报。':'未越过门槛，B 被漏掉。')],
        remedial:'先把门槛调成 0，再调到两窗都达不到的数，分别数清谁被误报、谁被漏判。'};
    }
  };


  lessons['11-2']={
    dayBrief: {
      scene: "模拟风扇振动由 64 Hz、128 Hz 两个正弦分量叠加，幅度分别为 0.8 g、0.6 g。以 1024 Hz 采 256 点作为 B 窗，整窗读数乘以 0.5 后去均值并计算频谱。",
      answer: "均方根只反映整窗的总强度。只有 64 Hz 分量的 A 窗和同时含有 64 Hz、128 Hz 分量的 B 窗可以同样强，单看均方根无法知道强度分布在哪些频率。",
      expected: "分别累加 56～72 Hz 和 120～136 Hz 内的频谱幅值平方。两带总和大于 10⁻¹² g² 时，核对高频带所占比例是否随整窗幅度减半而改变。",
      reason: "振动幅度减半，两带平方和都缩到原来的四分之一。高频带占比为 1474.56 ÷ (2621.44 + 1474.56) = 36%，共同的缩放倍数在相除时抵消。",
      verify: "只把整窗幅度倍率从 0.5 调到 1。低、高两带平方和分别升至 10485.76 g² 和 5898.24 g²，核对高频占比仍为 36%。"
    },
    skill:'band-feature-validity',name:'频带特征与拒判',
    question:'取哪一段频带才看得出差异？',
    scene:'沿用 1024 Hz、256 点的合成风扇读数。先减去均值，再观察每隔 4 Hz 一格的频谱。低频带固定为 56～72 Hz，高频带可移动。两段都包含端点，若两带平方和之和不超过 10⁻¹² g²，先拒绝这次判断。',
    goal:'从一窗读数算出两带的平方和与高频占比，分清占比为零和占比无效。',
    recall:'只比较均方根会丢失上一对波形的哪种信息？',
    prediction:'给 B 窗的每个数乘以 0.5，两根峰仍在带内。高频占比会怎样？',
    options:['变为原来一半','变为原来四分之一','保持不变','无法再计算'],
    controls:[modes('sample','合成输入',['B 窗','A 窗','全零窗','原幅度的十亿分之一']),
      slider('center','高频带中心','Hz',100,160,4,128),slider('width','左右各取','Hz',0,12,4,8),
      slider('scale','整窗幅度倍率','倍',0.25,2,0.25,0.5)],
    fault:{sample:2},
    run({sample,center,width,scale}){
      const gain=[1,1,0,1e-9][sample]*scale;
      const x=wave(64,(sample===1?1:0.8)*gain,(sample===1?0:0.6)*gain);
      const hz=seq(32,k=>48+k*4),s=spectrum(x,hz);
      const one=power(hz,s,64),two=power(hz,s,center,width),r=ratio(one,two);
      const rows=hz.map((f,j)=>{
        const band=inBand(f,64)?1:inBand(f,center,width)?2:0;
        return [f,f/4,band?['','低频带','高频带'][band]:'带外',showEnergy(Math.sqrt(s[j])),showEnergy(s[j]),band?showEnergy(s[j]):'0'];
      });
      const marked=hz.indexOf(128);
      // 柱长显示未归一化谱的平方值。仅把取整误差量级的带外噪声压到零，阈值判断永远使用未舍入值。
      const columns=['频率 / Hz','格号','归属','幅值 / g','平方 / g²','计入 / g²'];
      const ref=Math.max(...s)*1e-24;
      const lines=[{label:'整段谱线',values:s.map(v=>v<ref?0:v)},
        {label:'带内取值',values:s.map((v,i)=>rows[i][2]==='带外'||v<ref?0:v)}];
      return {columns,rows,lines,unit:'g²',mark:marked,
        verdict:'低频带 '+showEnergy(one)+' g²，高频带 '+showEnergy(two)+' g²。'+(r===null?'总和未越过有效下限，未判。':'高频占比 '+pct(r)+'。'),
        explain:'高频带为 '+(center-width)+'～'+(center+width)+' Hz，包含第 '+((center-width)/4)+'～'+((center+width)/4)+' 格。'+
          (inBand(128,center,width)?'第 32 格在带内。':'第 32 格落在带外，检查频带有没有漏峰。')+
          (r===null?'两带合计 '+showEnergy(one+two)+' g²。先查原始波形和接线，再查频带位置，不能把无效窗填成 0%。':
            '分母 '+showEnergy(one+two)+' g²。高频占比 = '+showEnergy(two)+' ÷ '+showEnergy(one+two)+' ≈ '+pct(r)+'。只有信号与干扰同步缩放、两带仍有效时，倍率才会抵消。')};
    },
    terms:[['频带能量','这里特指选定频带内各频点的幅值平方和。','两根频谱幅值为 3 g、4 g，这段带内合计 25 g²。','本题的数字依赖窗长与变换归一化，不能直接当成焦耳。'],
      ['有效下限','分母小到不宜做除法时，返回未判。','本例约定两带合计 10⁻¹² g² 时也拒收。','真实仪器需要按噪声底和量程重定门槛。']],
    principle:'N 是一窗样本数，k 是从 0 开始的频点编号，k = 0…N/2。第 k 格频率为 k × 1024 / N Hz。X[k] 取去均值后的实数快速傅里叶变换结果，未除以 N。带内 E 为各格 |X[k]|² 之和，单位 g²。令 E₁、E₂ 对应两段。仅在总和有效时取 q = E₂ / (E₁ + E₂)，q 在 0～1 内。两段以外的能量没有进入分母，谱峰移走后必须检查原始平方和。',
    code:'x = np.asarray(x, dtype=float)  # 256 点，g\np = abs(np.fft.rfft(x-x.mean()))**2\nf = np.fft.rfftfreq(x.size, 1/1024)\ne1 = p[abs(f-64) <= 8].sum()\ne2 = p[abs(f-128) <= 8].sum()\nq = e2/(e1+e2) if e1+e2 > 1e-12 else None',
    trap:'把 128 Hz 恰好移到边界时仍要计入。全零窗和只有低频的有效窗需要不同状态。',
    next:'训练两类中心前检查 q 是否有效。保留 E₁、E₂ 与带宽，换转速时可以回查原始原因。',
    practice:'先恢复整窗幅度，再把频带中心移至 136 Hz、140 Hz 比一比。最后切换全零窗与 A 窗，检查这两类窗口应交给下一步什么值。',
    variant(track,n){
      const a=3+n%17,b=1+(n*3)%11,mul=n%2?2:0.5;
      const low=a*a+4,high=b*b+1,q=round(100*high/(low+high),2);
      if(track==='theory')return {
        prompt:'低频带的两个非零频谱幅值为 '+a+'、2 g，高频带为 '+b+'、1 g。把全部幅值再乘以 '+mul+'。计算调整后的高频带平方和与它在两带中的占比，均保留两位小数。',
        fields:[number('高频带平方和',high*mul*mul,'g²','每一格先缩放再平方；增益也要平方。',0.005),
          number('高频占比',q,'%','分母为同一倍率下的两带之和，最后转换成百分数。',0.005)],
        hint:'写出一列幅值和一列幅值平方，再按频带分开加。',steps:['原始低频、高频两带为 '+low+' 和 '+high+' g²。','两者同时乘 '+mul+'²，高频带为 '+high*mul*mul+' g²。','公共倍率抵消，'+high+' ÷ '+(low+high)+' ≈ '+q+'%。'],
        remedial:'只留一根 2 g 的谱线，减半后它的平方值还剩原来的几分之几？'};
      const unit=10+n, factor=[0,1,2,1,3][n%5], total=unit*factor;
      const upper=n%4===2?0:Math.floor(total*0.35),lower=total-upper;
      const valid=total>unit;
      return {
        prompt:'另一台设备以 '+unit+' g² 为最低界，要求两带合计严格高于此值。本窗低频带 '+lower+' g²，高频带 '+upper+' g²。若有效，以占比超过 20% 才报 B。',
        fields:[number('两带总和',total,'g²','两项已经是平方和，无需再平方。'),
          choice('应交给下游',valid?(100*upper>20*total?'B':'A'):'未判',['A','B','未判'],'先查总和是否严格过线，分母有效时才判断占比。'),
          choice('判定依据',valid?'总和过线，可比较占比':'总和未过线，禁止除法',['总和过线，可比较占比','总和未过线，禁止除法','只要分子为零就判 A'],'分子为零不能说明分母是否足够大。')],
        hint:'先找出最早可以退出函数的地方。',steps:['两带合计 '+total+' g²。',valid?'高于 '+unit+' g²，下游可用。':'不超过 '+unit+' g²，标无效。',valid?'占比 '+pct(100*upper/total)+'，按 20% 判 '+(100*upper>20*total?'B':'A')+'。':'留空比值，单独记录未判。'],
        remedial:'固定高频带为 0 g²，把低频带从下限减一、等于下限改为加一。何时允许输出 0%？'};
    }
  };

  /** 以百分数表示高频特征，距离、保护带均用百分点。两个绝对距离相等时禁止按遍历顺序选类。 */
  function nearest(x,a,b,margin=0){
    if(x===null||Math.abs(a-b)<1e-9||Math.abs(x-(a+b)/2)<=margin+1e-9)return '未判';
    return Math.abs(x-a)<Math.abs(x-b)?'A':'B';
  }
  lessons['11-3']={
    dayBrief: {
      scene: "风扇监测程序用高频带占比区分 A、B 两类振动。训练窗中，A 类占比为 1% 和 3%，B 类为 33% 和 35%。程序收到一窗占比 19% 的新数据。",
      answer: "两带平方和都为零时，占比无定义。若误把这窗当作 0% 加进 A 类训练样本，中心就会从 (1% + 3%) ÷ 2 = 2% 降到约 1.33%。",
      expected: "比较两条规则。一条把新窗分给平均占比更接近的类别，等距时暂不判断。另一条只在占比超过 20% 时判为 B 类。",
      reason: "训练均值分别为 2% 和 34%。19% 距两个中心分别为 17 和 15 个百分点，所以最近中心法判 B。19% 未超过 20%，固定阈值法判 A。",
      verify: "只把新窗占比从 19% 降到 18%。新窗距两类中心都是 16 个百分点，最近中心法应返回未判，固定阈值法仍判 A。"
    },
    skill:'nearest-centre',name:'最近中心与待判区',
    question:'只用两个中心能分出两类吗？',
    scene:'每批训练窗各给一个有效高频占比。两批 A 分别为 1%、3%，B 分别为 33%、35%。先取每类的平均占比作中心，再用一维距离分类。两边一样近时留给人工复查。验证窗和盲测窗都不参与求平均。',
    goal:'从训练窗算出两个中心，核对分界两侧与中心重合时的返回状态。',
    recall:'若有一窗两带都为零，把它当作 0% 放进训练平均会怎样偏移中心？',
    prediction:'新窗口占比为 19%，按最近中心与固定的“超过 20% 才报 B”两条规则，会得到相同结果吗？',
    options:['两者都报 B','两者都判 A','中心法报 B，固定门槛判 A','中心法待判'],
    controls:[slider('sample','新窗占比','%',0,50,1,19),
      modes('train','训练批',['整数教学批','噪声批 11、12','两类中心重合','二者顺序反转']),
      slider('margin','分界两侧各留','百分点',0,5,1,0)],
    fault:{train:2,sample:25},
    run({sample:x,train,margin}){
      // 11、12 批取原课以固定种子生成后保留四位小数的占比，两类各取两个值。
      const [ea,eb]=[[[1,3],[33,35]],[[0.0187,0.1558],[36.0699,35.9952]],[[14,22],[16,20]],[[33,35],[1,3]]][train];
      const a=sum(ea)/2,b=sum(eb)/2,boundary=(a+b)/2;
      const xs=[...new Set([...seq(26,i=>i*2),x,round(boundary,6)])].sort((u,v)=>u-v);
      const rows=xs.map(v=>[v,round(Math.abs(v-a),6),round(Math.abs(v-b),6),nearest(v,a,b,margin),v>20?'B':'A']);
      const mark=xs.indexOf(x),row=rows[mark];
      return {columns:['占比 / %','距 A / 百分点','距 B / 百分点','中心法','固定门槛'],rows,lines:[line('距 A',rows,1),line('距 B',rows,2)],unit:'百分点',mark,
        verdict:'样本 '+x+'%，离 A、B 分别为 '+row[1]+'、'+row[2]+' 个百分点。中心法'+(row[3]==='未判'?'未判':'判 '+row[3])+'，固定门槛判 '+row[4]+'。',
        explain:'训练中心 A = ('+ea.join(' + ')+') ÷ 2 = '+round(a,6)+'%，B = ('+eb.join(' + ')+') ÷ 2 = '+round(b,6)+'%。'+
          (a===b?'两条距离线完全重合，所有点都等距，换到另一种特征再训练。':'交点在 '+round(boundary,6)+'%。离中点不超过 '+margin+' 个百分点时未判，其他点按距离较小的一侧决定。')};
    },
    terms:[['类中心','把同一类训练样本的特征放在数轴上求平均。','占比 2%、6% 的中心是 4%。','把验证窗也放进平均，验证就失去独立性。'],
      ['待判区','对过于接近分界的输入保留不确定性。','若中点为 15%，左右各留 1 个百分点，则 14% 到 16% 均待判。','待判不能记成正确，复查也需要资源。']],
    principle:'x 为一窗占比，a、b 是两类训练中心，均取 0～100%。两条折线是 dA = |x−a| 和 dB = |x−b|，距离单位为百分点。a ≠ b 时，两距离相等的位置 m = (a+b)/2。保护宽度 w ≥ 0，|x−m| ≤ w 时返回未判。若中心重合，整个数轴都等距；若中心次序反转，较大的占比反而可能更靠近 A。',
    code:'def decide(x, a, b, margin=0):\n    if x is None or abs(a-b) < 1e-9:\n        return None\n    if abs(x-(a+b)/2) <= margin+1e-9:\n        return None\n    return "A" if abs(x-a) < abs(x-b) else "B"',
    trap:'不能把 20% 固定门槛写进中心法，也不要在相等时默认返回第二类。噪声批沿用原课四舍五入后的占比。',
    next:'下一课先把形成中心的原始采集批隔离，再换转速，检查特征本身还是否有效。',
    practice:'把新窗拖到两条距离线交叉处，再移动 1 个百分点。打开 1 个百分点的待判带，随后把训练批换成“二者顺序反转”。',
    variant(track,n){
      const a=4+n%23,b=a+20+(n%5)*2,m=(a+b)/2,x=m+[1,-3,0,5][n%4];
      if(track==='theory')return {
        prompt:'两批训练中，A 占比为 '+(a-2)+'%、'+(a+2)+'%，B 为 '+(b-4)+'%、'+(b+4)+'%。另有 70% 的验证窗。只按最近中心判定 '+x+'% 的新窗，等距待判，不留额外保护带。',
        fields:[number('两中心中点',m,'%','先剔除验证窗，只对每类训练值各求一次平均。'),
          number('新窗离 B 的距离',Math.abs(b-x),'百分点','取样本与 B 中心的差的绝对值，不除以 B 中心。'),
          choice('输出',nearest(x,a,b),['A','B','未判'],'分别核对两个距离，等距必须未判。')],
        hint:'把两中心和新样本画在一条百分数轴上。',steps:['训练给出 '+a+'% 和 '+b+'%，验证窗不入表。','中点 '+m+'%，两距离依次为 '+Math.abs(x-a)+' 和 '+Math.abs(x-b)+' 个百分点。','比较距离后返回 '+nearest(x,a,b)+'。'],
        remedial:'把样本暂时放在 B 中心，检查 dB 为零时 dA 应是多少。'};
      const A=n%4===2?b:a,B=n%4===0?a:n%4===2?a:b,X=m+[3,0,4,-5][n%4];
      const reason=A===B?'两中心重合':Math.abs(A-X)===Math.abs(B-X)?'只有该点等距':'该点有唯一较近中心';
      return {
        prompt:'重新训练后 A 中心为 '+A+'%，B 中心为 '+B+'%。一窗占比 '+X+'%。零保护带，等距返回未判。怎样输出？只移动样本有没有机会得到一个唯一类别？',
        fields:[choice('当前结果',nearest(X,A,B),['A','B','未判'],'到两个中心的距离都要取绝对值。'),
          choice('依据',reason,['两中心重合','只有该点等距','该点有唯一较近中心'],'比较中心是否相同，再检查样本位置。'),
          choice('移到某个位置能唯一判定吗',A===B?'不能':'能',['能','不能'],'若整条距离曲线重合，移动不会改变平局。')],
        hint:'先看两个中心能否彼此区分，再看新样本。',steps:['当前距离分别为 '+Math.abs(X-A)+' 和 '+Math.abs(X-B)+' 个百分点。',reason+'，返回 '+nearest(X,A,B)+'。',A===B?'任意样本都等距，应换特征或重做训练。':'把样本移到 A 中心即可唯一判 A。'],
        remedial:'分别把 A 中心与 B 中心当输入，两次距离对有没有区别？'};
    }
  };


  lessons['11-4']={
    dayBrief: {
      scene: "风扇换速后，验证程序以 1024 Hz 采 256 点。合成 B 窗的基频从 64 Hz 升到 80 Hz，二次谐波频率始终为基频的两倍。程序仍统计 56～72 Hz 和 120～136 Hz。",
      answer: "用第 11、12 批训练样本求中心和分界，用第 13 批验证。若查看第 14 批盲测结果后才改阈值，原结果只描述旧规则，新规则必须换一批未参与调参的数据再测。",
      expected: "B 窗应触发提醒。先核对两个频带能否覆盖换速后的谱峰，再检查高频带占两带总量的比例是否超过 20%。",
      reason: "两根谱峰在 80 Hz 和 160 Hz，分别高出原频带上限 8 Hz 和 24 Hz。两带平方和之和低于 10⁻¹² g²，占比无效，程序只能返回未判。",
      verify: "只把取带方式改成跟随基频与二次谐波。频带移到 72～88 Hz 和 152～168 Hz 后，两根谱峰都落入带内，高频占比为 36%，程序应报 B。"
    },
    skill:'batch-split',name:'按批留出与换速验证',
    question:'验证这么准，换转速为何失效？',
    scene:'训练批 11、12，验证批 13，盲测批 14。每窗 256 点，采样率 1024 Hz。验证时用独立合成的 B 窗改变转速，基频 64 Hz，二次谐波 128 Hz。先固定 56～72 Hz 和 120～136 Hz 两带，以高带占比超过 20% 触发提醒。',
    goal:'核对批次隔离和共享采样点数，定位换速后的频带偏移，选出仍可独立评分的数据。',
    recall:'分类边界可以从哪批样本求出？若第一次看见盲测结果后才改阈值，这批结果还能说明什么？',
    prediction:'基频换成 80 Hz，谐波随之移动，仍用原两带。无噪声、整周期的 B 窗会怎样？',
    options:['判 A','判 B','特征无效','只需降低门槛'],
    controls:[modes('view','核对内容',['验证谱峰','按批对照']),slider('hz','验证基频','Hz',56,92,4,80),
      modes('follow','取带方式',['固定 64、128 Hz','跟随基频与二次谐波']),
      modes('split','切分方案',['按原始批次','把训练邻窗分给验证','用盲测批选频带']),
      slider('hop','相邻窗移位','点',32,256,32,128)],
    fault:{split:1,view:1},
    run({hz:f,follow,split,hop,view}){
      const bins=seq(45,i=>28+i*4),s=spectrum(wave(f,0.8,0.6),bins);
      const c=follow?f:64,lo=power(bins,s,c),hi=power(bins,s,2*c),q=ratio(lo,hi);
      const shared=split===1?256-hop:0;
      // 批次检查与换速试验分开。若验证与训练同批，图上的两条占用线只表示数据来源。
      const overlap=seq(16,i=>{
        const start=i*32,last=start+31,training=start<256,second=start>=hop&&start<hop+256;
        return [start,last,training?32:0,second?32:0,split===1&&training&&second?32:0,
          training?'11':'—',second?(split===1?'11':'13'):'—'];
      });
      const status=split===1?'验证复用训练批，跨组共享 '+shared+' 点，不能当独立验证。':
        split===2?'14 批参与选带，必须另留盲测批。':'11、12 训练，13 验证，14 尚未打开。';
      const rows=view?overlap:bins.map((freq,i)=>{
        const amp=round(Math.sqrt(s[i])/128),band=inBand(freq,c)?'低频带':inBand(freq,2*c)?'高频带':'带外';
        return [freq,amp,band==='带外'?0:amp,band];
      });
      return {columns:view?['局部起点','局部终点','训练点','验证点','跨组共用点','训练批','验证批']:['频率 / Hz','单边幅度 / g','带内幅度 / g','归属'],rows,unit:view?'点':'g',
        lines:view?[line('训练',rows,2),line('验证',rows,3),line('跨组共用',rows,4)]:[line('验证谱峰',rows,1),line('带内谱峰',rows,2)],
        mark:view?(shared?hop/32:rows.findIndex(r=>r[3]>0)):bins.indexOf(2*f),
        verdict:status+' 换速试算所得占比'+pct(q)+'，'+(q===null?'未判':q>20?'报 B':'判 A')+'。',
        explain:'两段局部编号分别为 0～255 与 '+hop+'～'+(hop+255)+'。'+(split===1?'同批交集有 '+shared+' 点，零交集也要按批隔离。':'不同批的编号可以相同。')+
          '独立换速试算中，两峰移到 '+f+'、'+2*f+' Hz（第 '+f/4+'、'+f/2+' 格）。统计带为 '+(c-8)+'～'+(c+8)+' Hz 和 '+(2*c-8)+'～'+(2*c+8)+' Hz，平方和分别为 '+showEnergy(lo)+' 与 '+showEnergy(hi)+' g²。'+
          (q===null?'均落空，改分类边界无法补回波形。':'先看高带有没有接到谐波，再给分类结果下结论。')};
    },
    terms:[['批次泄漏','同一次原始采集的数据跨越训练和评估，模型可能记住这次采集的特性。','256 点窗每次移动 64 点，同批邻窗共享 192 点。','换窗号或打乱行号都不能产生一次独立的采集。']],
    principle:'N 是窗长，H 是相邻起点差，单位都是采样点。同批邻窗重复 max(0, N−H) 点。切分时先分原始批，再切窗。转速改变造成基频 f 移动时，二次谐波移动到 2f Hz；只在验证批比较固定带与跟踪带。跟踪实验假定能从独立测速通道获得基频，实机还要测频率误差。',
    code:'train, valid, test = {11,12}, {13}, {14}\nassert not (train & valid or train & test or valid & test)\n# 仅在验证组挑频带方案，盲测前锁定\ncenters = (f,2*f) if follow else (64,128)\nmasks = [abs(freq-c) <= 8 for c in centers]',
    trap:'盲测批一旦参与选择规则，就只能当开发数据。图中每行展示 32 点，两个不同批次在同一横坐标上出现，不表示共用采样值。',
    next:'冻结频带、待判和分类规则之后，才对未开封的批次计误报、漏报及未判。',
    practice:'先只改变基频，再改成跟踪带。最后切到按批对照，把验证换成同批邻窗，拖动步长，解释频谱分得开为何仍不能报告盲测。',
    variant(track,n){
      const N=64*(2+n%9),H=32*(1+n%5),same=n%3!==1,count=same?Math.max(0,N-H):0;
      if(track==='theory')return {
        prompt:'训练取批次 22 的前 '+N+' 点。验证从批次 '+(same?'22':'23')+' 的第 '+H+' 号点开始取等长窗。下标从 0 起，两批独立采集。按原始批隔离要求复核。',
        fields:[number('跨组共用采样',count,'点','先查批号，相同才求编号交集。'),
          choice('能作为独立验证吗',same?'不能':'能',['能','不能'],'窗口独立性要看原始来源，不能只看共享点数。'),
          choice('理由',same?'批号相同':'来自不同批次',['批号相同','来自不同批次','两窗长度相同'],'长度不决定数据来源。')],
        hint:'分别在批号和采样编号两列定位交集。',
        steps:['训练记录为 22 批第 0～'+(N-1)+' 点。','验证来自 '+(same?'22':'23')+' 批第 '+H+'～'+(N+H-1)+' 点。',same?'交集 '+count+' 点。同批不能独立评估。':'无共用点，可用于独立验证。'],
        remedial:'先用同一批的 0～3、2～5 两组点列出重复编号，再换第二组的批号。'};
      const f=60+4*(n%13),fixed=n%2===0,origin=64+(n%3)*4,seen=n%3===0;
      const hit=inBand(2*f,2*(fixed?origin:f));
      return {
        prompt:'独立验证时基频为 '+f+' Hz。高频带中心'+(fixed?'固定为 '+2*origin+' Hz':'按实测基频的两倍移动')+'，左右各 8 Hz，包含端点。14 批'+(seen?'已经用于比较两个方案':'从未打开且与开发批独立')+'。规则已锁定。',
        fields:[number('二次谐波位置',2*f,'Hz','每一基频周期重复两次。'),
          choice('峰的位置',hit?'带内':'带外',['带内','带外'],'比较二次谐波与中心的绝对频差。'),
          choice('可用于最终盲测',seen?'另留新批':'14 批',['14 批','另留新批'],'用来比较方案的批次会影响决策。')],
        hint:'把选带与测试批资格分成两个判断。',steps:['谐波位于 '+2*f+' Hz。','它与带中心相差 '+(fixed?Math.abs(2*f-2*origin):0)+' Hz，在'+(hit?'带内。':'带外。'),seen?'14 批已经参与开发，需另留一批。':'14 批保留完整，可开封盲测。'],
        remedial:'先固定中心于 128 Hz，检查 136 Hz 和 140 Hz 哪一根能计入。'};
    }
  };


  // 只读回放一份冻结的盲测特征表。按 flow-compare.js 的 vibration 模式 1 和 2 各取
  // 24 对测试窗的第 5 列占比，配对号 12～35，每对依次 A、B。训练所得中点已锁定。
  const heldOut=[
    [2.11814605,32.62882414,2.72396928,33.84874549,3.00645373,34.37597832,3.38738321,35.14831563,3.9011812,35.97180693,4.21651158,36.51220892,4.88782496,37.35815287,1.01732163,29.69412218,1.30366349,30.86350677,1.42902851,30.79106421,1.8422541,32.16770661,2.3405008,33.24493409,2.60204971,33.76997326,2.98836038,34.46687652,3.51099158,35.40399202,3.89114179,36.17081881,4.34983546,36.80349351,5.04454066,37.83298249,5.53568444,38.63601712,1.20398543,30.27702556,1.52893335,31.3667316,1.90357346,32.14602312,2.19425162,32.78404782,2.53609651,33.44757392],
    [0.00926881,0.00635261,0.00402336,0.00272508,0.0054464,0.00367991,0.00337099,0.00227186,0.00359627,0.00239447,0.00382746,0.00254636,0.00286091,0.00187346,0.00409952,0.00290198,0.00252478,0.00177902,0.00438528,0.00305117,0.00340702,0.0023601,0.00301576,0.00207011,0.00288896,0.00197119,0.00091575,0.0006206,0.00132098,0.00088255,0.00448635,0.00298264,0.00540533,0.00356252,0.00842564,0.00552267,0.00380539,0.00249641,0.00361815,0.00254658,0.00455706,0.00317582,0.00660264,0.00457709,0.00335919,0.002301,0.00600054,0.00408496]
  ];
  const methods=['强度','固定占比','最近中心'];
  const blank=()=>({fp:0,fn:0,na:0});
  function score(stats,label,output){
    if(output==='未判')stats.na++;
    else if(output!==label)stats[label==='A'?'fp':'fn']++;
  }
  const counts=s=>s.fp+'/'+s.fn+'/'+s.na;
  const loss=(s,fp,fn,na)=>s.fp*fp+s.fn*fn+s.na*na;

  lessons['11-5']={
    dayBrief: {
      scene: "风扇监测器处理基频 96 Hz 的合成振动，A、B 各 24 窗，只需提醒 B 类。每窗 128 点，采样率 1024 Hz。比较均方根、固定频带占比和最近中心三种规则。",
      answer: "验证批已用于选频带，沿用同一批验收会偏向调过的规则。只有训练批可用于计算类别中心。频带、中心和阈值确定后，再用未参与选型的盲测批比较损失。",
      expected: "误报一次计 1 分，漏报一次计 5 分，未判需复查计 2 分。对同一批 48 窗逐项计数，按总损失从低到高排列三种方案。",
      reason: "二次谐波为 192 Hz，落在 152～168 Hz 带外。两种频谱规则各漏报 24 窗，损失 120 分。均方根法误报和漏报各 12 窗，损失 12 × 1 + 12 × 5 = 72 分。",
      verify: "只把每次误报的代价调到 6 分。均方根法变为 12 × 6 + 12 × 5 = 132 分，两种频谱规则都没有误报，损失仍为 120 分。"
    },
    skill:'classification-cost',name:'错误成本与未判',
    question:'同一个分类器，换产品还合适吗？',
    scene:'本次换用百川汇流的 128 点合成测试窗。采样率 1024 Hz，真值 A、B 各 24 窗。对照均方根超过 0.70 g、高频占比超过 20%、训练中心分界 18.1704604% 三条规则。高频占比改用 152～168 Hz 平方和除以全谱平方和。误报会增加排查工作，漏报会错过提醒。',
    goal:'逐窗核对三种方案的误报、漏报、未判和总损失，按使用方的代价重选方案。',
    recall:'为什么验证时改过频带后，需要另留盲测批？哪一批可以用于计算中心？',
    prediction:'基频升到 96 Hz，二次谐波移出固定频带。若漏报每窗计 5 分，误报只计 1 分，哪一类规则可能损失更低？',
    options:['均方根','频带两种规则','三种规则相同'],
    controls:[modes('speed','测试基频',['80 Hz','96 Hz'],1),slider('fp','每次误报','分',1,10,1,1),slider('fn','每次漏报','分',1,10,1,5),
      slider('review','复查一窗','分',1,8,1,2),modes('invalid','故障注入',['样本完整','首对缺频谱','首对缺采样'])],
    fault:{speed:1,fp:5,fn:1,invalid:1},
    run({speed,fp,fn,review,invalid}){
      const stats=methods.map(blank),cost=s=>loss(s,fp,fn,review);
      const rows=seq(24,i=>{
        const seed=i+12,amp=round(0.47+0.02*((seed*5)%24),2);
        const pair=heldOut[speed].slice(i*2,i*2+2),results=methods.map(()=>[]);
        pair.forEach((q,k)=>{
          const predictions=[amp>0.70?'B':'A',q>20?'B':'A',q===18.1704604?'未判':q>18.1704604?'B':'A'];
          predictions.forEach((y,j)=>{
            if(!i&&(invalid===2||invalid===1&&j>0))y='未判';
            score(stats[j],k?'B':'A',y);results[j].push(y);
          });
        });
        return [seed,...stats.map(cost),!i&&invalid===2?'缺':amp,!i&&invalid?'缺':pair.map(v=>round(v,5)).join(' / '),...results.map(x=>x.join(' / '))];
      });
      const totals=stats.map(cost),win=methods.filter((_,j)=>totals[j]===Math.min(...totals));
      const explanation=stats.map((s,j)=>methods[j]+' '+counts(s)+'，共 '+cost(s)+' 分').join('。');
      return {columns:['配对号','强度累计 / 分','占比累计 / 分','中心累计 / 分','均方根 / g','占比 A/B / %','强度判 A/B','占比判 A/B','中心判 A/B'],rows,
        lines:methods.map((s,j)=>line(s,rows,j+1)),unit:'分',mark:rows.findIndex(r=>r.slice(6).some(x=>x!=='A / B')),
        verdict:'损失最低为'+win.join('、')+'，'+Math.min(...totals)+' 分。A、B 各 24 窗，按误报 / 漏报 / 未判计数。'+explanation+'。',
        explain:'基频 '+(speed?96:80)+' Hz，二次谐波 '+(speed?192:160)+' Hz，'+(speed?'在固定带外，全谱仍有能量。':'落入固定带内。')+
          '逐对解封，累计损失 = 误报数 × '+fp+' + 漏报数 × '+fn+' + 未判数 × '+review+'。固定占比一栏得到 '+stats[1].fp+' × '+fp+' + '+stats[1].fn+' × '+fn+' + '+stats[1].na+' × '+review+' = '+totals[1]+' 分。'+
          (invalid===1?'首对缺频谱，只有强度可用。':invalid===2?'首对缺采样，三个方案均须复查。':'本轮无缺失。')};
    },
    terms:[['未判成本','证据不足时，为得到结论而支付的复查代价。','两窗转人工，每窗 3 分，共加 6 分。','不计未判可能让全拒绝的规则看起来最省。']],
    principle:'真实为 A 却报 B 叫误报，真实为 B 却报 A 叫漏报。每窗只能落在正确、误报、漏报、未判中的一项。为后三项分别乘上每窗代价并相加，得到本批总损失，单位为分。三种规则用完全相同的窗和真值。这里配对保留强度，改变基频；占比分母含带外能量，所以谐波移出时即使占比接近 0，特征也可能有效。',
    code:'def tally(rows, fp, fn, review):\n    # rows 为 (真实类别, 输出)，None 表示未判\n    return sum(review if y is None else\n               0 if label == y else\n               fp if label == "A" else fn\n               for label, y in rows)',
    trap:'这批数据用于复查冻结结果。若看完结果才决定改频带或阈值，需要用另一批样本验收。也不能把这里的全谱分母直接带到两带任务。',
    next:'周末回到 256 点与两带分母，继续保留误报、漏报和未判三列，再加时间和内存预算。',
    practice:'保持 96 Hz，先交换误报和漏报的代价，再只让首对缺少频谱，记录最低损失的方案是否更换。',
    variant(track,n){
      const d=n%17,fp=n%2?2+d:1,fn=n%2?1:3+d,na=1+n%4;
      const a={fp:2+d,fn:1,na:n%3},b={fp:1,fn:2+d,na:(n+1)%4};
      const one=loss(a,fp,fn,na),two=loss(b,fp,fn,na),win=one===two?'相同':one<two?'甲':'乙';
      const label='每次误报、漏报、未判分别计 '+fp+'、'+fn+'、'+na+' 分。';
      if(track==='theory')return {
        prompt:'A、B 各 32 窗。A 中有 '+a.fp+' 窗报 B，另有 '+a.na+' 窗未判。B 中有 1 窗判 A，另有 '+b.na+' 窗未判。其余正确。'+label,
        fields:[number('误报数',a.fp,'窗','对照真实 A 的行。'),number('合计未判',a.na+b.na,'窗','两行未判都要计入。'),
          number('总损失',one+b.na*na,'分','漏报计一次，所有未判单独计复查代价。')],
        hint:'按真值写两行，各留未判一列。',steps:['误报 '+a.fp+'、漏报 1。','两行未判 '+a.na+' + '+b.na+' = '+(a.na+b.na)+'。','损失 '+a.fp+' × '+fp+' + '+fn+' + '+(a.na+b.na)+' × '+na+' = '+(one+b.na*na)+' 分。'],
        remedial:'先数一窗真实 B 却没有输出，该记到漏报还是未判？'};
      return {
        prompt:'甲乙对同一批 A、B 各 32 窗盲判。以误报 / 漏报 / 未判列计数，甲 '+counts(a)+'，乙 '+counts(b)+'。'+label+'只比较这三类损失。',
        fields:[number('甲损失',one,'分','不要把未判和漏报混在一起。'),number('乙损失',two,'分','乙的代价也要使用相同口径。'),
          choice('损失更低',win,['甲','乙','相同'],'先把总损失算完再比较。')],
        hint:'每种方案写三个乘积，单位都是分。',steps:['甲 '+a.fp+'×'+fp+' + '+fn+' + '+a.na+'×'+na+' = '+one+'。','乙 '+fp+' + '+b.fn+'×'+fn+' + '+b.na+'×'+na+' = '+two+'。',win==='相同'?'总分相同，按题设并列。':win+'损失更低。'],
        remedial:'先把三项代价都设为 1，核对总分是否等于不正确与未判的总窗数。'};
    }
  };


  /** 与周末下载包采用相同的训练、盲测频率和幅度。这里用零初相做独立对照，
   * 下载包按批次改变初相；整周期下比较幅值和判定，不要求逐点波形相同。 */
  function testBatch(N){
    const bins=seq(N/2+1,k=>FS*k/N).filter(f=>inBand(f,64)||inBand(f,128));
    const feature=r=>{
      const x=r===null?Array(N).fill(0):wave(64,Math.sqrt(1-r),Math.sqrt(r),N);
      const p=spectrum(x,bins),a=power(bins,p,64),b=power(bins,p,128);
      return [rms(x),a,b,ratio(a,b)];
    };
    const center=shares=>sum(shares.map(r=>feature(r)[3]))/shares.length;
    const A=center([0.01,0.02,0.03]),B=center([0.33,0.34,0.35]),stats=methods.map(blank);
    const blind=[0,0.16,0.19,0.36,0.17,0.21,null].map((share,i)=>{
      const [level,a,b,q]=feature(share);
      const out=q===null?Array(3).fill('未判'):[level>0.7?'B':'A',q>20?'B':'A',nearest(q,A,B)];
      const truth=i<3?'A':i<6?'B':'无效';
      out.forEach((y,j)=>score(stats[j],truth,y));
      return [i+9,truth,round(level),round(a),round(b),q===null?null:round(q),...out];
    });
    return {stats,blind};
  }
  const space=N=>4*(3*N+N/2+1);
  lessons['11-6']={
    dayBrief: {
      scene: "风扇监测器以 1024 Hz 采样，取最近 256 点分类，每增加 128 点更新一次。模拟单个任务串行处理，每窗耗时 70 ms，允许排队。另用 7 个独立盲测窗核对分类。",
      answer: "准确率无法还原未判窗数和复查成本，需另列误报、漏报、未判。用全谱平方和作分母与只用两带平方和作分母，所得占比不能直接套用同一门槛。",
      expected: "检查连续 8 窗能否在下一窗就绪前处理完，并清点输入、频谱计算和平方谱的数组空间。独立盲测另报分类结果，实机耗时留待上板测量。",
      reason: "更新间隔为 128 ÷ 1024 秒，即 125 ms。每窗处理后余下 55 ms，连续 8 窗均无需等待。四个数组共用 1024 + 2048 + 516 = 3588 字节，未计采集缓冲和栈。",
      verify: "只把滑动步长减到 64 点。更新间隔缩短到 62.5 ms，比处理时间少 7.5 ms。第 2 窗开始等待，第 8 窗的等待时间为 7 × 7.5 = 52.5 ms。"
    },
    skill:'window-deadline',name:'滑窗实时验收',
    question:'窗口还没算完，下一窗已经来了怎么办？',
    scene:'切回 1024 Hz、256 点的两带占比，滑动 128 点就更新。7 个独立盲测窗只核对分类；另用一条连续记录模拟采集、缓冲交接、去均值、频谱、分类。假设单任务串行，每次处理 70 ms，允许无损排队。实机另测所有权与耗时。',
    goal:'交付三条规则的盲测与错误表，再核对更新期限、内存和最早积压窗，明确待测项。',
    recall:'若只带走准确率，未判成本还能复核吗？周五的全谱分母与今天的两带分母能直接比较吗？',
    prediction:'按 128 点的更新步长，每次耗时 70 ms。第 2 个窗就绪时上个窗是否已结束？',
    options:['已提前结束','恰好结束','仍在处理'],
    controls:[modes('size','每窗点数',['128 点','256 点','512 点'],1),slider('hop','滑动步长','点',32,128,32,128),
      slider('cost','模拟每窗耗时','ms',0,180,0.5,70),modes('view','核对内容',['连续流时间线','独立盲测窗'])],
    fault:{hop:64,cost:70,view:0},
    run({size,hop,cost,view}){
      const N=[128,256,512][size],period=1000*hop/FS,mem=space(N);
      const {stats,blind}=testBatch(N);
      let done=0;
      const flow=seq(8,i=>{
        const start=1000*i*hop/FS,end=start+(N-1)*1000/FS,begin=Math.max(done,end);
        done=begin+cost;
        return [i+1,start,end,begin,done,begin-end,done-end];
      });
      const backlog=flow.findIndex(r=>r[5]>0),rows=view?blind:flow;
      const columns=view?['批号','真值','均方根 / g','E₁ / g²','E₂ / g²','占比 / %','强度','固定','中心']:
        ['窗号','窗首 / ms','窗末就绪 / ms','处理开始 / ms','处理结束 / ms','等待 / ms','窗末年龄 / ms'];
      const lines=view?[line('高频占比',rows,5)]:[line('等待',rows,5),line('窗末年龄',rows,6)];
      return {columns,rows,lines,unit:view?'%':'ms',threshold:view?20:period,
        mark:view?blind.findIndex(r=>r[7]!==r[1]):backlog,
        verdict:'每 '+period+' ms 来一窗，模拟余量 '+(period-cost)+' ms。'+(backlog<0?'八窗无积压。':'第 '+(backlog+1)+' 窗开始等待，第八窗等 '+flow[7][5]+' ms。')+
          '四数组 '+mem+' 字节，板上最慢耗时待测。',
        explain:'输入 '+(4*N)+'、实虚工作区 '+(8*N)+'、平方谱 '+(4*(N/2+1))+' 字节，另计采集缓冲与栈。窗末在第 '+(N-1)+' 个采样间隔，滑动周期 '+hop+' ÷ 1024 × 1000 = '+period+' ms。'+
          '独立盲测 A、B 各 3 窗，另 1 窗全零。按误报 / 漏报 / 未判核对，'+methods.map((m,j)=>m+' '+counts(stats[j])).join('，')+
          '。第 11 批落在两个频谱规则的分界之间。待判窗不补零。',blind,flow,
        summary:{N,hop,period,memoryBytes:mem,boardMaxMs:null,scores:stats}};
    },
    terms:[['滑动步长','发布新结果时增加的采样点数。','每秒 1024 点，每增加 64 点就处理一次，周期为 62.5 ms。','256 点一窗并不意味着每 256 点才计算一次。'],
      ['工作区','计算中必须和原始输入同时存在的临时数组。','256 个 32 位浮点数需要 1024 字节。','四个数组合计仍未覆盖栈、对齐和采集缓冲。']],
    principle:'N 为偶数窗长，H 为步长，单位为点，0 < H ≤ N。采样率 Fs 单位 Hz。相邻就绪间隔为 1000H/Fs ms，一窗首末间隔为 1000(N−1)/Fs ms。每窗开始取就绪与上次结束时刻的较大值。每次固定耗时等于更新间隔时模拟无积压，实际没有抖动余量。四个 32 位浮点数组共 4×(3N+N/2+1) 字节。训练中心 2%、34%，固定占比门槛 20%，强度门槛 0.70 g。先拒两带总和过小的无效窗，再分别判定。时间线和独立盲测来自不同批次。',
    code:'// C 示意，p 为未缩放的正频点幅值平方，n 为窗长\nfloat e1 = 0, e2 = 0;\nfor (int k=0; k<=n/2; ++k) {\n    float f = 1024.0f*k/n;\n    if (f>=56 && f<=72) e1 += p[k];\n    if (f>=120 && f<=136) e2 += p[k];\n}\nif (e1+e2<=1e-12f) return -1;\nreturn e2/(e1+e2)>0.20f;',
    trap:'切换盲测视图看到的是独立采集批。8 个连续更新窗另算延迟，不能把它们当成 8 个独立盲测批次。模拟耗时不代替板上测量。',
    next:'把连续流表的窗首、窗末、使用时刻与同一时钟声明带进第 12 周。先约定年龄起点，再和位置帧对照。',
    practice:'把步长从 128 改到 64 点，定位第一窗等待。下载并复跑同一配置，核对第 11 与 13 批的分类，再把 C 的固定门槛调错，检查自动对照是否能定位首错。',
    variant(track,n){
      const N=[128,256,512][n%3],H=16*(1+n%8),Fs=[2048,1024,512][n%3],T=1000*H/Fs;
      if(track==='theory')return {
        prompt:'每秒 '+Fs+' 点，每窗 '+N+' 点，更新步长 '+H+' 点。输入、实部、虚部都各存完整一窗，另存 0 到 N/2 格的平方谱，均为 4 字节浮点，互不共用。请给出精确值。',
        fields:[number('更新间隔',T,'ms','每次只等待步长的新样本，换算为毫秒。'),
          number('四数组合计',space(N),'字节','平方谱同时保留第 0 和第 N/2 格。')],
        hint:'画出前两个窗，分别数新增点与同时存活的数组。',steps:['每增加 '+H+' 点就更新，周期 '+T+' ms。','三个整窗加 '+(N/2+1)+' 个谱值。','4 × ('+(3*N)+' + '+(N/2+1)+') = '+space(N)+' 字节。'],
        remedial:'只存一个 16 点实数输入和配套平方谱，写出首尾格号核对点数。'};
      const cost=T+[2,0,-1][n%3],wait=Math.max(0,cost-T);
      return {
        prompt:'采样率 '+Fs+' Hz，窗长 '+N+' 点，滑动 '+H+' 点。单任务每窗固定耗时 '+cost+' ms，首窗就绪立即处理。就绪与结束同刻可直接交接。没有任何板上记录。',
        fields:[number('第 2 窗等待',wait,'ms','从前窗结束减去本窗就绪，负值截到零。'),
          choice('模拟调度',cost>T?'持续积压':cost===T?'无积压但无余量':'有正余量',['持续积压','无积压但无余量','有正余量'],'区分等于期限与提前结束。'),
          choice('板上最慢耗时', '待测',['待测','填写模拟单窗耗时','填写更新间隔'],'没有实测不可把预算当证据。')],
        hint:'把首窗就绪记为 0，第二窗何时就绪？',steps:['就绪间隔 '+H+' × 1000 ÷ '+Fs+' = '+T+' ms。','第 2 窗等待 max(0, '+cost+' − '+T+') = '+wait+' ms。','余量 '+round(T-cost)+' ms，板测仍待完成。'],
        remedial:'把计算时间设为就绪间隔，连画三窗的开始与结束，检查是否还能容纳一次额外抢占。'};
    }
  };
})();
