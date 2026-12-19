/* 课表与方法手册共用同一组日任务。课文和建议来自公开静态数据，个人实践只在
 * 浏览器中读原有能力档案。阅读、答题、翻周与下载均不会改变原来的勾选和自评。 */
(()=>{
  'use strict';
  const weeks=window.RiverCourse, guide=window.RiverCourseLinks, first=window.RiverFirstWeek;
  if(!guide||!first)return;
  const days=['周一','周二','周三','周四','周五','周末'];
  const guideSize=window.ResizeObserver&&new ResizeObserver(entries=>{
    for(const entry of entries){
      const height=entry.contentRect.height;
      if(height)entry.target.parentElement.style.setProperty('--day-guide',Math.ceil(height)+'px');
    }
  });
  const views=[],bookRows=[],carrySlots=[],editors=weeks.map(()=>[]);
  const id=(i,j)=>'#course-'+(i+1)+'-'+(j+1);
  const name=i=>!i?'第一周':'第 '+(i+1)+' 周';
  const node=(tag,cls='',text='')=>{
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  };
  function link(title,to,cls){
    const a=node('a',cls,title);a.href=to;return a;
  }
  const disclosure=(title,cls='w1-fold')=>{
    const el=node('details',cls);el.append(node('summary','',title));return el;
  };
  function step(k,title,mins){
    const h=node('h5');h.append(node('span','','0'+k),title,node('small','',mins+' 分钟'));return h;
  }
  // 课首只放这一次任务的检验目标。周计划仍用原来的题目、勾选键和实际成果，
  // 静态文字不会把浏览过、选择答案或切换进度条计作完成。
  const targets=[
    ['从 1° 误差预算反推整数时限，找出刚好越界的那 1 μs。','用时间差定位缺行，再造一个时间差查不出的缺口。','分开验证位流完整、设备状态正常、寄存器事务完成三个条件。','让 499、500、501 μs 三帧过同一条规则，再查缓存能否继续用。','计算校准误差下的年龄区间，找出无法判断的一帧。','交付五帧回放报告，区分乱序、数据损坏和过期。'],
    ['把排队和执行时间拆开，预测增加队列容量能多撑多久。','对比单次抢占和持续过载，定位等待首次达到 4 ms 的帧。','用同一份事件记录，区分交付正确、错配和主动拒收。','交换采样与参数提交次序，检查同一帧能否绑定同一版本。','分别为实时显示和完整归档定一条丢帧规则。','给 CANopen 写入注入一次过期应答，再用读回结果验收。'],
    ['构造两种采样等价的振动，只改采样率把它们分开。','改变观察时长，分清频率格号、实际频率和频率间隔。','比较加窗、补零与延长记录，判断相邻谱峰能否分开。','故意删去连续四点，阻止不等间隔输入进入常规频谱计算。','只改转速，预测哪一条谱线保持阶次不变。','把谱峰与线路时延写进同一份报告，列清各自能排除的原因。'],
    ['从脉冲响应推算阶跃响应，定位输出达到终值九成的采样点。','同一段输入试两个卷积核，用标准差和响应时间一起选窗口。','在两段数据接缝处检查一阶递推的状态是否延续。','把模拟低通和采样率分开调，找出数字域已经无法分离的干扰。','用同一条响应曲线复核 10 ms 与 5 ms 两种整机预算。','把增益、偏置、模拟截止频率与数字滤波的代价放在一起验收。'],
    ['用重复测量构造一个无法同时确定增益和偏置的方程组。','在未参与拟合的位置，对比最小二乘直线与分段插值。','分离偏置和幅度误差，再用校正前后的角度残差检验。','故意引入 3° 相位偏差，检查逐路校正的适用边界。','把量程内的独立验证与量程外的外推结论分开。','绘制带符号的最短角误差，找出最大误差对应的验证点。'],
    ['给正反两个跨零样本解方向，再指出半圈处缺少的先验。','用相同时间戳计算两种差分窗口的量化台阶。','先校正椭圆，再把正反向过零的角度序列分别展开。','在同样的计数增量下测试变间隔和重复时间戳。','用速度阶跃定位短窗和长窗都追上真实转速的第一拍。','拿未参与选窗的反转序列，验收误差、延迟和拒收数。'],
    ['给每个中间乘积定范围，找到 32 位有符号整数的第一个越界输入。','冻结带单位、有效标记、容差和反例的参考向量。','让两路数据交错调用同一算法，确认历史状态互不污染。','用回绕、零时间差和半圈角差分别验证计时与位置规则。','用三个测点把中断响应变慢拆成等待和执行两项。','故意改错换算系数，让回归报告指出第一处不一致。'],
    ['按抢占顺序重排时间线，核对任务占用与响应时间的差距。','从一百次执行里找出被均值掩盖的超期帧。','画出缓冲所有权交接，确定复制完成与下一次覆盖之间的边界。','在恢复中途插入坏帧，检查连续好帧的计数是否重置。','让过期应答跨过下一次请求，复核编号复用的风险。','在每个提交点模拟重启，验证旧版、新版与双份损坏三条路径。'],
    ['用时间常数预测三个时刻的阶跃响应，再指出模型假设。','把欧拉步长减半，在相同物理时刻与连续解比较。','从精确递推推到 Z 域，标出输入生效的第一拍。','让步长跨过稳定边界，区分离散误差和对象失稳。','用归一化时间比较两个相差千倍的一阶系统。','在同一条曲线上切换步号与时间，识别漏算的一拍。'],
    ['手算前两拍，检查比例项、积分状态和对象更新的先后顺序。','比较末段平均误差与峰值，判断积分带来的收益。','只改变反馈延迟，按同一容差带比较超调和稳定时间。','看清控制量限幅后积分累积的过程，验证退出限幅的速度。','分别回放观测有效和缺失的一拍，标明估计值的来源。','给超调、恢复时间设界，靠最先出现差异的一列查原因。'],
    ['构造均方根相同、谐波成分不同的一对振动样本。','计算频带能量占比，并检查零能量窗口的无效分支。','分开训练和检验分组，找出最近中心判决的等距点。','保留整个转速批次做验证，查出固定频带失效的位置。','互换误报、漏报的代价，检查方案排名会不会改变。','按新窗口到达间隔定时限，单列样本与变换工作区开销。'],
    ['区分单点年龄、窗首年龄与窗尾年龄，明示时基和单位。','共用一套检查规则，分辨合法重复数值和记录缺失。','用事务编号重排回包，排除迟到应答误认。','缩短失败轨迹，确认复现的仍是同一种错配。','把错交、拒交和未测量的代价分开，判断能否交付。','从空目录运行两次，留下可复现输入、判据与首个失败位置。']
  ];
  const shortTitles=['时间一致性','实时调度','采样与频谱','卷积与滤波','建模与标定','速度估计','算法移植','并发恢复','离散系统','反馈控制','振动分类','迁移验收'];
  const focusWeeks=new Set([3,4,6,7,9,10,11]);
  // 同一堂课的示范、迁移练习与交互推演有各自的输入。先讲模型适用条件，
  // 换数据时在题面给出新条件。原有的直观解释保留在当前段落，随时可回看。
  const reference={
    alias:['采样定理','https://www.dspguide.com/ch3/2.htm'],
    dft:['离散傅里叶变换的约定','https://numpy.org/doc/stable/reference/routines.fft.html'],
    window:['频谱分析中的窗与分辨率','https://www.dspguide.com/ch9/1.htm'],
    order:['变速条件下的阶次跟踪','https://www.mathworks.com/help/signal/ref/ordertrack.html'],
    phase:['频率与相位','https://www.dspguide.com/ch10/2.htm'],
    avg:['移动平均的频率响应','https://www.dspguide.com/ch15/3.htm'],
    noise:['降噪与阶跃响应','https://www.dspguide.com/ch15/2.htm'],
    recursive:['单极点递归滤波器','https://www.dspguide.com/ch19/2.htm'],
    analog:['抗混叠滤波器的选择','https://www.dspguide.com/ch3/5.htm'],
    delay:['群延迟的定义和边界','https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.group_delay.html'],
    adc:['模数转换与量化','https://www.dspguide.com/ch3/1.htm']
  };
  const signals={
    '3-1':[
      '每秒采 1000 点，频谱上有一条 60 Hz 的峰。有人建议加一个数字陷波器。先把振动源换成 940 Hz，假设它和原信号都从波峰开始，原来的采样结果能支持这个决策吗？',
      '采样点完全相同的条件','x[n] = cos(2πfn / s) = cos(2π(s − f)n / s)',
      '这里 s 是采样率，n 是整数。第二个角度比第一个角度的相反数多出 n 个整圈，余弦又是偶函数，所以两列样本逐点相同。若存在初相位，镜像频率应配相反的初相位。这说明只看这列数，后续任何确定性算法都分不清两种来源。',
      '换成 80 Hz 与 944 Hz，先按每秒 1024 点采样，再只把采样率改成每秒 1200 点。','alias'],
    '3-2':[
      '同一台机器，半秒记录的最大交流峰在第 40 格，一秒记录却跑到第 80 格。转速真的翻倍了？判断前先核对采样率、有效点数和变换长度。',
      '格号如何变成物理频率','Δf = s / N　　f[k] = k × Δf　　T = M / s',
      's 是采样率，M 是有效采样点数，N 是离散傅里叶变换的长度，k 从 0 开始。未补零时 N = M，每隔 1/T 赫兹估算一次频率分量。对整周期、矩形窗且不含直流与奈奎斯特频率的单一正弦，默认未归一化的正频率峰值还要乘 2/N 才是振幅。原始格号和峰高都不能直接跨窗比较。',
      '这次每秒采 1024 点，底值 2、振幅 0.1、频率 80 Hz。比较 1024 点与 256 点。','dft'],
    '3-3':[
      '一条峰从 80 Hz 移到 80.5 Hz，旁边忽然出现一排小峰。给同一段记录补零后，峰形更清楚了。要判断是否多出一个振动源，还缺哪组对照？',
      '采样时间和绘图密度分开算','记录时长 T = M / s　　变换网格 Δf = s / N',
      '截取 M 个样本，相当于把原信号乘上一个有限长的窗。频域中每条理想谱线都会被这个窗的频谱展宽。换汉宁窗能压低远处旁瓣，同时会拓宽主瓣。补零增大 N，只让我们在更多频率上观察同一条曲线。若想分辨更近的两个峰，需要比较延长有效记录后的峰形，并确认两者在观察期间足够稳定。',
      '把示范的 40.5 Hz 换成 80.5 Hz，固定有效记录为一秒。两种窗都补到 65536 点。','window'],
    '3-4':[
      '一份波形中间少了几行，绘图软件把剩余记录首尾连在一起。变换仍能给出漂亮的峰。应当在执行变换之前做哪项检查，才能让频率轴仍有物理意义？',
      '缺行会压缩时间轴','丢失 m 点时，跨缺口间隔 = (m + 1) / s　　漏算相位 = 360° × f × m / s',
      '普通快速傅里叶变换只接收有序数列，采样时刻并没有作为独立输入参与计算。删掉中间几个点后把两端直接拼接，相当于强行缩短跨缺口的时间。对固定频率 f，这会在拼接处引入相位偏差。若偏差恰好是整圈，波形甚至看不出异常。时间戳或序号检查应当独立进行。',
      '上面的示范少了三行。本次改为每秒采 1024 点，删掉四行。','dft'],
    '3-5':[
      '三叶风扇旁有一个固定的 45 Hz 干扰源。转到每分钟 900 转时，两者恰好重合。单看这一组频谱，能把 45 Hz 归因于叶片吗？',
      '让两种解释给出不同预测','阶次 q = 60 × 峰频率（Hz） / 转速（转/分）',
      '对于跟轴同步、每圈重复 q 次的激励，改变转速后 q 应近似不变。独立时钟产生的窄带干扰通常保持频率不变。两次记录各自要在近似恒速下采集，峰位变化还要大于频率估计误差。若一窗内持续加速，应先利用转角对齐数据，直接用平均转速可能会把同一阶次摊到多个频率格。',
      '两次观测的峰分别为 20 → 30 Hz 和 50 → 50 Hz，仍取 600 → 900 转/分。先独立预测第三次的结果。','order'],
    '3-6':[
      '两次振动测试的最大频率格相同，示波器看到的返回边沿却相差几百纳秒。哪一组证据能约束通信时延？哪一组只能说明振动的频率范围？',
      '幅度谱不能单独给出延迟','纯延时 τ 对应的相移 Δφ = −2πfτ（弧度）',
      '让一个周期信号整体延迟，若观察完整周期，幅度谱可以完全不变。即使取得同频相位差，单频测量也无法区分相差整数周期的延时。实际测线路应明确起点、终点、阈值和公共时基。一个峰不能代替两道边沿，也不能把收发器等待时间自动从测量中扣掉。',
      '把两次延时换成 0.30 μs 和 0.48 μs，峰位与边沿分列记录。','phase'],
    '4-1':[
      '五点平均既能摊开单拍突跳，也会拖慢真实的重量变化。只测一次单位脉冲，能否事先算出加砝码后第几拍到达目标值的九成？',
      '从脉冲响应得到任意输入的输出','y[n] = Σ h[k] x[n−k]　　k = 0…4，h[k] = 1/5',
      '对线性、时不变且初始静止的系统，每个样本都可以视作一个缩放并推迟的单位脉冲。把对应输出相加就是卷积。单位阶跃从第 0 拍起每拍都有一个单位脉冲，所以阶跃响应是脉冲响应的累加和。若刚上电时程序按实际有效点数做平均，起始几拍的权重随时间变，这个固定核推导就要重算。',
      '实作切换成单位脉冲与单位阶跃。之前四个样本均为零，分母始终取 5。','avg'],
    '4-2':[
      '窗口从 5 点增到 9 点，静止噪声一定按相同比例下降吗？先对交替变化的干扰和独立随机噪声分别作预测，再用同一份记录复核。',
      '只有不相关噪声才能这样估算','方差 var(y) = σ² / M　　标准差 σᵧ = σ / √M',
      '假设 M 个噪声样本互不相关且方差相同，求和后方差变为 Mσ²，除以 M 做平均后方差再除以 M²。由 5 点改为 9 点，理论标准差比例约为 0.745。有固定节奏的干扰不满足这个前提，取决于各拍权重和干扰相位怎样抵消。不能拿一组交替输入代表所有噪声。',
      '实作把交替干扰换成随机噪声，采样周期换成 1 ms。有限样本的统计比例只需比较趋势。','noise'],
    '4-3':[
      '两段相同的数据，整段处理和分块处理的输出在接缝处差了 10 克。是浮点舍入造成的，还是分块接口丢失了滤波器状态？',
      '用递推误差判断接缝原因','y[n] = x[n]/3 + 2y[n−1]/3　　Δy[n] = 2Δy[n−1]/3',
      '让两条路径从不同初值出发，此后喂给它们相同输入。两式相减后，输入项抵消，差值每拍只剩原来的三分之二。若差异只在接缝突然出现，随后按这个比例衰减，先查上次的末值有没有传入。若新一段输入并不相同，就不能直接套用这个判断。',
      '实作用单位阶跃替代 27 克输入，改在三拍后断开。','recursive'],
    '4-4':[
      '有效信号是 100 Hz，干扰是 2000 Hz。采样率若选 1900 Hz，两者会叠在同一格。把滤波器放到采样后，还能保持有用分量并单独去掉干扰吗？',
      '把抑制要求放在正确的位置','一阶低通幅度比 |H(f)| = 1 / √(1 + (2πfRC)²)',
      '理想一阶电阻电容低通只能削弱经过它的信号。先用通带允许的损失约束 RC，再用干扰残量给出反方向的约束。若二者没有交集，需要提高滤波阶数、更改采样率或抑制干扰源。若干扰在低通之后进入，增大电容并不能解决这个耦合点。',
      '实作用实际电阻和电容计算幅度比，示范中的 95% 与 15% 只是用来区分干扰注入位置的假设。','analog'],
    '4-5':[
      '同一个五点平均，算法评审说延迟两拍，阶跃测试却要等四拍才到九成。两个结果可以同时成立。该把哪个数字放进整机验收表？',
      '先指定被测事件，再计算延迟','对称 M 点平均的群延迟 = (M−1)/2 拍　　阶跃九成时间 = (⌈0.9M⌉−1) 拍',
      '群延迟描述频带内包络推迟多少，在响应零点处无定义。阶跃测试关注第一次达到某个阈值。五点平均遇到阶跃后，每拍多出 0.2，首个新样本记为第 0 拍，第 4 拍才到 1。若验收从物理变化时刻开始，还要加等待采样、调度、计算和传输的时间。先定义起点和终点，才能选指标。',
      '本次固定采样和传输合计 1.5 ms，单独比较 10 ms 与 5 ms 两个总时限。','delay'],
    '4-6':[
      '输入端已经顶到量程上限，数字平均却给出一条漂亮的平线。先核对模拟各级的可用摆幅，再判断软件还能保留多少信息。',
      '在量化之前检查可逆性','理想输出电压 = 2 × 输入电压 + 0.5 V　　码值 ≈ round(4095 × 输出电压 / 3.3 V)',
      '这里采用两端点分别对应 0 和 4095 的教学换算。真实的模数转换器应按手册定义的码边界、参考电压和误差核算。超过允许电压的样本先标为越界，不把截断后的码值当成真实测量。若两种输入都压成相同的最大码，后端再多次平均也无法重建超出量程的部分。',
      '实作改用 0、0.5、1 V 三个输入，再加入 1.5 V 作越界对照。','adc']
  };
  /** 给原生周标签补上可读的主题。保留原节点和六格进度指示，避免两套导航
   * 对勾选、浏览器返回或多标签页同步给出不同答案。 */
  function weekIndex(host){
    const nav=host.parentElement.querySelector('.rc-nav');
    const label=node('div','cr-trail');
    label.append(node('b','','信号与系统 · 数字信号处理'),node('span','','沿标记的周次，跟踪一段信号从采样、滤波到估计、控制与分类的全过程。'));
    nav.before(label);
    nav.classList.add('cr-week-index');
    nav.setAttribute('aria-label','十二周学习主题及完成进度');
  }

  // 目录在长课文里只标记“正在读哪里”。不写本机进度，也不为定位制造新的 URL。
  const aside=document.querySelector('.study .reading aside');
  const rail=node('div','cr-rail');
  aside?.prepend(rail);
  let targetRow,points=[],cursor=-1,queued=false;
  function locate(){
    queued=false;
    if(!targetRow?.getClientRects().length)return;
    const threshold=Math.min(190,innerHeight*.27);
    let current=0;
    for(let i=1;i<points.length;i++){
      if(points[i].section.getBoundingClientRect().top>threshold)break;
      current=i;
    }
    if(cursor===current)return;
    points.forEach(({buttons},k)=>buttons.forEach(b=>{
      if(k===current)b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    }));
    cursor=current;
  }
  function schedule(){
    if(queued||!targetRow)return;
    queued=true;requestAnimationFrame(locate);
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  // 页面上方的动态栏目可能在刷新时改变高度。离开时只在当前标签页临时保留在读段落
  // 及其视口偏移，刷新同一课才恢复。浏览器返回、切课和回到工具的行为交由原路由处理。
  const positionKey='river.course.position';
  addEventListener('pagehide',()=>{
    if(!targetRow||location.hash!=='#'+targetRow.id||!targetRow.getClientRects().length)return;
    locate();
    const section=points[cursor]?.section;
    const position=section?.getBoundingClientRect();
    const saved=cursor>0&&position?.height&&targetRow.getBoundingClientRect().bottom>0?
      {lesson:targetRow.id,step:cursor,top:Math.round(position.top)}:null;
    try{
      if(saved)sessionStorage.setItem(positionKey,JSON.stringify(saved));
      else sessionStorage.removeItem(positionKey);
    }catch{}
  });
  addEventListener('pageshow',event=>{
    let saved;
    try{
      saved=JSON.parse(sessionStorage.getItem(positionKey)||'null');
      sessionStorage.removeItem(positionKey);
    }catch{return}
    if(event.persisted||!saved||performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(targetRow?.id!==saved.lesson||location.hash!=='#'+saved.lesson)return;
      const section=points[saved.step]?.section;
      const rect=section?.getBoundingClientRect();
      if(!rect?.height||!Number.isFinite(saved.top))return;
      // 重载时附加推演和“回看”可能恢复为折叠，偏移不能把用户带出当前课文。
      const target=Math.max(Math.min(saved.top,150),Math.min(0,92-rect.height));
      window.scrollBy({top:rect.top-target,behavior:'instant'});
    }));
  },{once:true});
  function navigate(section){
    const main=targetRow.querySelector('details');
    main.open=true;
    if(section.matches('.proof-inset > summary'))section.parentElement.open=true;
    if(!section.matches('summary'))section.setAttribute('tabindex','-1');
    section.focus({preventScroll:true});
    section.scrollIntoView({block:'start',behavior:'instant'});
    schedule();
  }
  /** 课文控件在切换日期后保留。只替换这一课的目录按钮，不能重建实验，
   * 否则会清空已填写的笔记、切换过的输入和刚刚做出的判断。 */
  function annotate(i,j,row){
    if(targetRow===row){schedule();return}
    targetRow=row;cursor=-1;
    const body=row.querySelector('.rc-action');
    const mobile=row.querySelector('.cr-steps')||node('div','cr-steps');
    mobile.setAttribute('role','navigation');mobile.setAttribute('aria-label','本课步骤');
    mobile.replaceChildren();
    row.querySelector('details').before(mobile);
    const sub=node('div','cr-progress');
    sub.setAttribute('role','navigation');sub.setAttribute('aria-label','本课阅读位置');
    const task=weeks[i].days[j];
    const waypoint=(section,small,long)=>{
      const buttons=[node('button','',long),node('button','',small)];
      for(const b of buttons){b.type='button';b.onclick=()=>navigate(section);}
      sub.append(buttons[0]);mobile.append(buttons[1]);
      return {section,buttons};
    };
    points=[waypoint(row.querySelector('summary'),'题目','问题与动态图解')];
    for(const el of body.children){
      if(el.matches('.w1-read'))points.push(waypoint(el,'原理',i?'原理与假设':'原理与推导'));
      if(el.matches('.w1-lab'))points.push(waypoint(el,i?'例题':'实验',i?'对照算例':'交互实验'));
      if(el.matches('.w1-work'))points.push(waypoint(el,'实作','实作与核对'));
      if(el.matches('.cr-systems')&&el.childElementCount)points.push(waypoint(el,'推演','信号与系统推演'));
      if(el.matches('.proof-inset'))points.push(waypoint(el.querySelector('summary'),'推演','系统进阶推演'));
      if(el.matches('.w1-quiz'))points.push(waypoint(el,'自测','自测与记录'));
    }
    const product=node('div','cr-delivery');
    product.append(node('b','','本周交付'),node('p','',weeks[i].output));
    rail.replaceChildren(link('← 十二周总览','#weeks','cr-up'),node('small','','第 '+(i+1)+' 周　/　'+days[j]),node('strong','',task.title),sub,product);
    schedule();
  }
  // 开场直达进阶日课时，附加推演在 DOMContentLoaded 的另一监听器中挂载。
  // 等所有模块各自就位后补一次目录即可，不重建正文或覆盖输入状态。
  document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(()=>{
    if(!targetRow?.querySelector('.proof-inset')||points.some(p=>p.section.matches('.proof-inset > summary')))return;
    const row=targetRow,[,week,day]=row.id.split('-');
    targetRow=null;
    annotate(+week-1,+day-1,row);
  }),{once:true});
  // 用的是上一课的成果或另一周的具体方法，无需补勾任何一周就能直接学习。
  // 索引从 1 开始，对应可分享的周、日书签。第一周的过期反例在后续多次复用。
  const reuse={
    '1-4':[1,1],'1-6':[1,4],'2-3':[1,4],'2-6':[2,4],'3-1':[1,2],'3-4':[1,2],'4-1':[3,3],'4-4':[3,1],
    '4-5':[1,1],'5-6':[5,4],'6-2':[1,2],'6-3':[5,3],'6-4':[1,5],
    '7-2':[5,6],'7-6':[6,6],'8-2':[7,5],'8-5':[2,6],'9-6':[8,1],
    '10-3':[4,5],'10-5':[1,4],'10-6':[9,6],'11-2':[3,2],'11-4':[5,2],
    '11-6':[8,2],'12-1':[1,6],'12-2':[1,6],'12-3':[8,5],'12-4':[2,3],'12-6':[11,6]
  };
  function sourceLink(i,j){
    const previous=reuse[(i+1)+'-'+(j+1)]||(j?[i+1,j]:i?[i,6]:null);
    if(!previous)return;
    const [w,d]=previous,src=id(w-1,d-1);
    const note=disclosure('回看第 '+w+' 周'+days[d-1]+' · '+weeks[w-1].days[d-1].title,'w1-fold course-source');
    const mine=node('div','course-proof'),rule=node('div','course-rule-text');
    note.append(node('p','',guide[w-1].days[d-1].keep),mine,rule);
    carrySlots.push({src,mine,rule,week:w-1});
    return note;
  }
  function quizBlock(j,q){
    const quiz=node('div','w1-quiz');
    const answers=node('div'),feedback=node('p');
    answers.setAttribute('role','group');answers.setAttribute('aria-label','选择答案');
    feedback.setAttribute('role','status');
    quiz.append(step(4,'换个条件，自己判断',j===5?30:10),node('p','',q.quiz),answers,feedback);
    q.answers.forEach(([answer,hint],k)=>{
      const btn=node('button','',answer);btn.type='button';
      btn.setAttribute('aria-pressed','false');
      btn.onclick=()=>{
        const ok=q.correct===k;
        quiz.dataset.pass=String(ok);
        for(const b of answers.children)b.setAttribute('aria-pressed',String(btn===b));
        feedback.textContent=(ok?'答对了。':'再想一步。')+hint;
      };
      answers.append(btn);
    });
    return quiz;
  }
  /** 教材用整行文字解释代码，分开渲染以免复制时夹带正文。只显示，不执行。 */
  function derivation(slot,text){
    const lines=text.split('\n');
    const start=lines.findIndex(s=>/^(?:import |from math |def |#include|int \w+\(|long long |(?:[a-zA-Z_]+,\s*)*[a-zA-Z_]+ = )/.test(s));
    if(start<0||lines.length<4){slot.textContent=text;return}
    const end=lines.findIndex((s,k)=>k>start&&/^[\u4e00-\u9fff]/.test(s));
    const source=lines.slice(start,end<0?lines.length:end).join('\n').trimEnd();
    const pre=node('pre'),code=node('code','',source);
    pre.append(code);
    const copy=node('button','w1-copy','复制代码');
    copy.type='button';copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(source);copy.textContent='已复制'}
      catch{window.getSelection().selectAllChildren(code);copy.textContent='已选中，请手动复制'}
    };
    slot.replaceChildren(lines.slice(0,start).join('\n'),pre,copy);
    if(end>=0)slot.append(node('p','',lines.slice(end).join('\n')));
  }
  /** 在练习原位切换两组教学输入，常驻显示推导和结果。数字来自已算好的对照例，
   * 不是后端实测。只替换文字，不改变焦点、浏览器历史或学习进度。 */
  function comparison(cases){
    const host=node('div','cw-lab'),controls=node('div','cw-options');
    const lines=node('dl');
    controls.setAttribute('role','group');controls.setAttribute('aria-label','切换对照条件');
    lines.setAttribute('aria-live','polite');
    const slots=['输入','推导','结果'].map(label=>{
      const value=node('dd');
      lines.append(node('dt','',label),value);
      return value;
    });
    function select(index){
      [...controls.children].forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===index)));
      slots[0].textContent=cases[index][1];
      derivation(slots[1],cases[index][2]);
      slots[2].textContent=cases[index][3];
    }
    cases.forEach(([label],k)=>{
      const b=node('button','',label);b.type='button';b.onclick=()=>select(k);
      controls.append(b);
    });
    host.append(controls,lines);select(0);
    return host;
  }
  /** 每一课都有明确的输入和交付对象，周末从单点验证转到整周验收。 */
  function teach(i,j,action){
    const w=guide[i],d=w.days[j],task=weeks[i].days[j];
    let q;
    if(i===0){
      q=first.teach(j,action);
      if(d.bridge){
        const background=disclosure('补充 · '+d.tag+'的前提','w1-fold cr-brief');
        background.append(node('p','course-bridge',d.bridge));
        action.querySelector('.w1-lead').after(background);
      }
    }else{
      const long=j===5;
      const signal=signals[(i+1)+'-'+(j+1)];
      action.append(node('p','w1-lead',signal?.[0]||d.bridge));
      const read=node('div','w1-read');
      if(signal){
        const [,heading,formula,reason,,key]=signal;
        const [label,url]=reference[key];
        const background=disclosure('直观解释与公式出处','w1-fold cr-brief cr-prereq');
        const source=link(label+' ↗',url);
        source.target='_blank';source.rel='noopener noreferrer';
        background.append(node('p','',d.bridge),node('p','',d.explain),source);
        read.append(step(1,heading,long?20:10),node('p','cr-equation',formula),node('p','',reason),background);
      }else read.append(step(1,'原理与适用条件',long?20:10),node('p','',d.explain));
      const example=node('div','w1-lab');
      example.append(step(2,'对照算例',long?30:15),node('p','',d.example));
      const work=node('div','w1-work');
      work.append(step(3,task.title,long?70:25));
      if(signal)work.append(node('p','cr-switch',signal[4]));
      work.append(node('p','',d.inline?.task||task.do));
      const check=node('div','cw-answer');
      check.append(node('b','','核对结果'),node('p','',task.check));
      action.append(read,example,work);
      if(d.inline?.cases.length)action.append(comparison(d.inline.cases));
      if(i===11&&j===1&&window.RiverCourseReplay){
        const host=node('div','course-use');
        action.append(host);RiverCourseReplay.mount(host);
      }
      action.append(check);
      const [question,yes,no,why,hint]=d.quiz;
      const answers=[[yes,why],[no,hint]],correct=(i*5+j*3+Math.floor((i+j)/3))%2;
      q={title:d.question,quiz:question,answers:correct?answers.reverse():answers,correct};
    }
    const from=sourceLink(i,j);
    if(from)(action.querySelector('.cr-brief')||action.querySelector('.w1-lead')).after(from);
    const aim=node('p','cr-aim');
    aim.append(node('b','','本课目标'),node('span','',targets[i][j]));
    action.prepend(aim);
    action.dataset.title=q.title;
    const take=node('div','course-keep');
    take.append(node('b','','今天留下什么'),node('p','',d.keep));
    if(j===5){
      take.append(node('b','','这一周的方法'),node('p','',w.method),node('b','',i===11?'换个场景再试':'下一周怎么用'),node('p','',w.next),ruleEditor(i,true));
    }
    const notes=node('div','w1-notes');
    notes.append(node('small','','点「记实践」把你的条件和结果收进方法手册。完成本课后再勾选进度。'));
    action.append(node('div','cr-systems'),quizBlock(j,q),take,notes);
    window.RiverLessonScenes?.mount(i,j,action);
  }

  function setup(i,host){
    const w=guide[i],rows=[...host.querySelectorAll('.rc-days>li')];
    if(i===0)weekIndex(host);
    const tab=host.parentElement.querySelector('.rc-nav').children[i];
    tab.firstChild.replaceWith(node('span','cr-number',String(i+1).padStart(2,'0')));
    tab.append(node('b','',shortTitles[i]));
    if(focusWeeks.has(i+1)){
      tab.classList.add('cr-signal');
      tab.title+=' · 信号与系统、数字信号处理';
    }
    const header=node('div','w1-guide'),bar=node('div','w1-bar');
    const tools=node('div','course-help');
    if(!i)tools.append(link('Python 工具课','#python'));
    if([2,3,6,10].includes(i))tools.append(link('Python 信号分析','#py-signal'));
    tools.append(link('方法手册 →','#method-week-'+(i+1)));
    bar.append(link('第 '+(i+1)+' 周 ↑','#weeks','cr-weeks'),node('b','',shortTitles[i]),tools);
    const nav=node('nav');nav.setAttribute('aria-label',name(i)+'每日课程');
    header.append(bar,nav);
    host.querySelector('.rc-days').before(header);
    guideSize?.observe(header);
    // 保留直接访问整周与当日的两种浏览路径，整周入口展示上下周交接。
    const connect=disclosure('这周接着什么做，成果带到哪里？','course-join');
    connect.append(node('p','',w.from),node('p','',w.next));
    host.querySelector('.rc-output').after(connect);
    const tabs=rows.map((row,j)=>{
      const day=link('',id(i,j),'w1-day');
      day.append(node('small','',days[j]),node('strong','',w.days[j].tag));nav.append(day);
      const input=row.querySelector('input');
      row.querySelector('summary strong').textContent=row.querySelector('.rc-action').dataset.title;
      input.id='done-'+(i+1)+'-'+(j+1);
      const label=node('label','w1-mark');label.htmlFor=input.id;
      const next=j<5?link(days[j+1]+' · '+w.days[j+1].tag+' →',id(i,j+1),'w1-next'):
        i===11?link('复盘十二周 →','#method-book','w1-next'):
        link('进入第 '+(i+2)+' 周 →','#course-'+(i+2),'w1-next');
      const previous=j?link('← '+days[j-1],id(i,j-1),'cr-prev'):i?link('← 第 '+i+' 周末',id(i-1,5),'cr-prev'):link('← 十二周总览','#weeks','cr-prev');
      row.append(input,label,previous,next);
      return day;
    });
    const board=host.querySelector('.rc-bench');
    board.querySelector('summary').textContent='拓展练习 · RZ/N2L 上板对照与场景迁移';
    board.append(...host.querySelectorAll(':scope > p:not(.rc-goal)'));
    // 主线不借助外跳完成。旧有实验链接保留在课后的选读资料，方便回访。
    const extra=disclosure('选读 · 本周原始实验与资料','course-files');
    weeks[i].days.forEach((d,j)=>{
      const label=i?w.days[j].link:['五帧回放','编码器测速表','BiSS-C 完整实验','判断时效','跨时钟测量','五帧报告'][j];
      extra.append(link(days[j]+' · '+label,d.href,'course-ref'));
    });
    if(!i)extra.append(link('NumPy 算时间差','#py-numpy'),link('Matplotlib 画图','#py-matplotlib'));
    board.before(extra);
    const classic=host.querySelector('.rc-cross');
    if(classic){
      classic.querySelector('b').textContent='回看旧版作业';
      if(!i)classic.querySelector('a').textContent='原版 Python 绘图作业与进度 ↗';
    }
    host.classList.add('w1-ready');
    views.push({host,rows,tabs,active:0});
  }
  function show(i,day,lab){
    const view=views[i],{host,rows,tabs}=view;
    // 阅读中的“十二周总览”只将视口带回目录；重新进入整周时再定位第一项未完成的任务。
    const keepDay=location.hash==='#weeks'&&rows.includes(targetRow);
    const active=day>=1&&day<=6?day-1:keepDay?view.active:Math.max(0,rows.findIndex(row=>!row.querySelector('input').checked));
    view.active=active;
    host.classList.toggle('w1-replay',lab);
    host.classList.toggle('cr-reading',day>=1&&day<=6);
    if(!i)host.querySelector('#freshness').hidden=!lab;
    rows.forEach((row,j)=>{
      const on=j===active;
      row.hidden=!on;
      if(on){
        tabs[j].setAttribute('aria-current','step');
        row.querySelector('details').open=true;
      }else tabs[j].removeAttribute('aria-current');
    });
    if(!lab){
      // 首次选中某个日课时再挂载该日的频域或系统响应实验。其他日期保留空节点，
      // 切回同一课时保留实验选择，反复导航不会重绑监听器或触碰练习勾选。
      const row=rows[active],slot=row.querySelector('.cr-systems');
      if(slot&&!slot.hasChildNodes())window.RiverSystems?.mount(i+1,active+1,slot);
      annotate(i,active,row);
    }
  }
  function progress(){
    views.forEach(({rows,tabs})=>rows.forEach((row,j)=>{
      const checked=row.querySelector('input').checked;
      tabs[j].classList.toggle('w1-done',checked);
      tabs[j].setAttribute('aria-label',days[j]+' '+tabs[j].querySelector('strong').textContent+(checked?'，已完成':'，未完成'));
      row.querySelector('label.w1-mark').textContent=checked?'本课已完成':'标记本课完成';
    }));
  }

  // 只沿当前浏览历史传递周、日编号。打开配套章节不改变学习进度。
  const back=node('a','w1-back');
  function resourceOf(target){
    return target.closest('#freshness,#biss-lab,.plan-chapter:not(#weeks):not(#classic)');
  }
  function origin(a,target,previous){
    if(!resourceOf(target))return;
    const host=a.closest('.rc-panel:not(.w1-replay)');
    if(host){
      const i=views.findIndex(v=>v.host===host);
      return id(i,views[i].active);
    }
    if(resourceOf(a))return previous;
  }
  function whereFrom(target,from){
    back.remove();
    const resource=resourceOf(target);
    if(!resource)return;
    const lab=resource.id==='freshness';
    const parts=/^#course-([1-9]|1[012])-([1-6])$/.exec(from);
    const record=target.closest('.method-week');
    if(record)record.open=true;
    if(target.matches('.method-rule'))target.open=true;
    if(lab)window.RiverFreshness?.offerLesson(parts?.[1]==='1'?Number(parts[2]):null);
    if(!lab&&!parts)return;
    const i=parts?Number(parts[1])-1:0,j=parts?Number(parts[2])-1:3;
    back.textContent='← '+(parts?'回到':'学习')+name(i)+' · '+days[j]+' '+guide[i].days[j].tag;
    back.href=id(i,j);
    if(resource.id==='biss-lab')resource.before(back);
    else resource.prepend(back);
    return back;
  }

  /** 手册采用已经存在的「记实践」。只读取 72 个固定 URL 的 proof 字段，
   * 不抄入疑问、其他站点记录、板卡样本或本机文件。撤回和跨标签页更新立即反映。 */
  function proofs(){
    const saved=new Map();
    const S=window.RiverStudy;
    for(const entry of S?.load()||[]){
      if(entry.proof&&entry.url.startsWith(S.home+'#course-')){
        saved.set(entry.url.slice(S.home.length),entry.proof);
      }
    }
    return saved;
  }
  function describe(p){
    return [p.stage==='field'?'实机验证':'独立完成',p.date,p.conditions,p.result].join('\n');
  }
  function fillProof(slot,proof){
    slot.hidden=!proof;
    slot.textContent=proof?describe(proof):'';
  }
  // 每周单独存一条可修订的判断规则。草稿留在编辑区，明确点保存后才带入后续练习。
  const ruleKey=i=>'river.method.week.v1.'+(i+1);
  function savedRule(i){
    try{return localStorage.getItem(ruleKey(i))||''}catch{return ''}
  }
  function ruleEditor(i,inClass=false){
    const note=disclosure('写下我自己的判断规则',inClass?'method-rule w1-fold':'method-rule');
    if(!inClass)note.id='method-rule-'+(i+1);
    const prompt=node('label','','在什么条件下，我先检查什么？遇到什么反例就得换方法？');
    const input=node('textarea'),save=node('button','','保存到本机'),status=node('span');
    input.rows=3;input.maxLength=1000;input.autocomplete='off';input.value=savedRule(i);
    input.placeholder=i?'用自己的例子改写这条方法。'+guide[i].method:'例如，先查时间戳间隔。即使间隔都正常，只要记录比预期少，还要查首尾有没有缺行。';
    status.setAttribute('role','status');
    const sync=()=>{
      note.querySelector('summary').textContent=savedRule(i)?'修改我的判断规则':'写下我自己的判断规则';
      save.textContent=input.value.trim()?'保存到本机':savedRule(i)?'移除这条规则':'保存到本机';
      save.disabled=!input.value.trim()&&!savedRule(i);
    };
    editors[i].push({input,status,sync});
    input.oninput=()=>{
      for(const item of editors[i]){
        item.input.value=input.value;item.sync();item.status.textContent='尚未保存';
      }
    };
    save.type='button';
    save.onclick=()=>{
      const value=input.value.trim();
      try{
        if(value)localStorage.setItem(ruleKey(i),value);
        else localStorage.removeItem(ruleKey(i));
      }catch{
        status.textContent='浏览器拒绝了保存。请先复制这条规则。';return;
      }
      for(const item of editors[i]){
        item.input.value=value;item.status.textContent=value?'已保存，下次回看这周练习时可见。':'已移除规则，实践仍保留。';
        item.sync();
      }
      refresh();
    };
    sync();prompt.append(input);note.append(prompt,save,status);
    return note;
  }
  function refresh(){
    const saved=proofs();
    const rules=weeks.map((_,i)=>savedRule(i));
    let total=0;
    for(const {mine,src,rule,week} of carrySlots){
      fillProof(mine,saved.get(src));
      rule.hidden=!rules[week];
      rule.textContent=rules[week]?'我的判断规则　'+rules[week]:'';
    }
    bookRows.forEach(({slots,count,personal},i)=>{
      let learned=0;
      for(const {src,mine} of slots){
        const p=saved.get(src);
        if(p)learned++;
        fillProof(mine,p);
      }
      personal.hidden=!rules[i];
      personal.textContent=rules[i]?'我的判断规则　'+rules[i]:'';
      count.textContent=learned?learned+' 条实践':rules[i]?'已写规则':'查看方法';
      total+=learned;
    });
    document.querySelector('#method-count').textContent=rules.filter(Boolean).length+' 条个人规则 · '+total+' 条实践';
  }
  function exportBook(){
    const saved=proofs();
    const lines=['江河奔涌 · 我的方法手册','每周的建议与我的实际验证分开列出。'];
    guide.forEach((w,i)=>{
      lines.push('',name(i)+'  '+weeks[i].title,w.from,'方法　'+w.method,'交付　'+weeks[i].output);
      if(savedRule(i))lines.push('我的判断规则　'+savedRule(i));
      w.days.forEach((d,j)=>{
        lines.push(days[j]+'　'+d.tag+'　'+d.keep);
        const p=saved.get(id(i,j));
        if(p)lines.push('我的实践',describe(p));
      });
      lines.push('继续应用　'+w.next);
    });
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
    const download=link('',url);download.download='江河奔涌-我的方法手册.txt';download.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function buildBook(){
    const host=document.querySelector('#method-list');
    const headings=['先判断输入能不能用','再验证算法能否稳定运行','最后换个对象重做一次'];
    guide.forEach((w,i)=>{
      if(i%4===0)host.append(node('h3','','第 '+(i+1)+'–'+(i+4)+' 周　'+headings[i/4]));
      const row=disclosure('','method-week');row.id='method-week-'+(i+1);
      const count=node('small');
      row.firstElementChild.append(node('span','',String(i+1).padStart(2,'0')),node('strong','',weeks[i].title),count);
      const personal=node('div','course-rule-text personal-rule');
      row.append(node('p','method-input',w.from),node('p','method-main',w.method),personal,ruleEditor(i));
      const slots=w.days.map((d,j)=>{
        const item=node('div','method-day'),src=id(i,j),mine=node('div','course-proof');
        item.append(link(days[j]+' · '+d.tag,src),node('p','',d.keep),mine);
        row.append(item);
        return {mine,src};
      });
      const pass=node('div','method-next');
      pass.append(node('p','',w.next),link(i===11?'去百川汇流 →':'接着看第 '+(i+2)+' 周 →',i===11?'#confluence':'#method-week-'+(i+2)));
      row.append(pass);
      host.append(row);bookRows.push({slots,count,personal});
    });
    document.querySelector('#method-save').onclick=exportBook;
  }
  // 方向目录从同一个问题的两组输入开始，复用课表的代码与结果组件。
  const starts={
  "control": [
    [
      "看到当前速度",
      "目标 600，真实速度和读数都为 620 转/分。",
      "target = 600\nseen = 620\nerror = target - seen\nprint(error)",
      "−20。读数已经超过目标，只看这一项，应该减力。"
    ],
    [
      "看到旧速度",
      "真实速度还是 620，传回的读数却是上一段时间的 550 转/分。",
      "target = 600\nseen = 550\nerror = target - seen\nprint(error)",
      "50。程序还以为差 50，反而会加力。接下来用一个简化的电机模型，看这种延迟持续多拍有什么后果。"
    ]
  ],
  "edge-ai": [
    [
      "只有 64 赫兹",
      "在这段整周期信号中，64 赫兹振幅为 1，128 赫兹振幅为 0。",
      "a, b = 1, 0\nrms = ((a*a + b*b) / 2) ** 0.5\nprint(round(rms, 3))\nprint(round(100*b*b/(a*a+b*b)))",
      "0.707 和 0。整体强度约为 0.707，128 赫兹占总能量的 0%。"
    ],
    [
      "混入 128 赫兹",
      "只换两种振动的幅度，分别改为 0.8 和 0.6。",
      "a, b = 0.8, 0.6\nrms = ((a*a + b*b) / 2) ** 0.5\nprint(round(rms, 3))\nprint(round(100*b*b/(a*a+b*b)))",
      "0.707 和 36。强度没变，128 赫兹占总能量的 36%。要分出这两段，先比较频率成分。这个比例本身不能证明机器有故障。"
    ]
  ],
  "protocols": [
    [
      "低位在前",
      "收到 52 和 18。后一个字节每加 1，位置就多 256。",
      "data = bytes([52, 18])\nposition = int.from_bytes(data, \"little\")\nprint(position)\n# 18 × 256 + 52",
      "4660。一个字节可表示 0 到 255。这里 18 代表 18 组 256，52 是零头。"
    ],
    [
      "误按高位在前",
      "收到的仍是同一串字节，只改读取顺序。",
      "data = bytes([52, 18])\nposition = int.from_bytes(data, \"big\")\nprint(position)\n# 52 × 256 + 18",
      "13330。两边都没有丢数据，解释却不同。真实设备还要查字段长度、有无符号、哪个字节在前和每个计数代表多少角度。"
    ]
  ],
  "algorithms": [
    [
      "砝码没动",
      "砝码重 100 克，三次读数为 99、101、100。",
      "samples = [99, 101, 100]\nmean = sum(samples) / len(samples)\nprint(mean)\n# 总重量除以读数个数",
      "100.0。偏大和偏小刚好抵消。若三次都读成 102，平均后仍是 102，得另查固定偏差。"
    ],
    [
      "刚放上新砝码",
      "最后一次称量前加了 30 克。",
      "samples = [101, 100, 130]\nmean = sum(samples) / len(samples)\nprint(round(mean, 1))\n# 旧的两笔还在平均里",
      "110.3。已经是 130 克，显示还落后 19.7 克。判断方法好不好，还要测它多久能跟上变化。"
    ]
  ],
  "plan-hardware": [
    [
      "放大 2 倍",
      "传感器输出 1.2 伏。",
      "volts = 1.2 * 2\nraw = round(volts / 3.3 * 4095)\nprint(volts, min(raw, 4095))\n# min 取两者中较小的数",
      "2.4 伏，理想读数 2978。还有 0.9 伏余量。"
    ],
    [
      "放大 4 倍",
      "保持 1.2 伏输入，假定放大倍数改为 4。",
      "volts = 1.2 * 4\nraw = round(volts / 3.3 * 4095)\nprint(volts, min(raw, 4095))\n# 仅模拟读数触顶",
      "理论输出 4.8 伏，模型读数封顶在 4095。超过量程后，单靠这个数无法还原原始大小。实物实验须先按器件资料核对允许输入范围。"
    ]
  ],
  "firmware": [
    [
      "正常一轮",
      "响应、搬运、计算、发送分别用 10、30、120、60 微秒。",
      "cost = [10, 30, 120, 60]\ntotal = sum(cost)\nprint(total, 250 - total)\n# 输出总耗时、余量",
      "220 和 30。离下一次请求还有 30 微秒。重复测量，检查最忙时的余量。"
    ],
    [
      "多等了 40 微秒",
      "处理器先忙别的事，中断响应变成 50 微秒。",
      "cost = [50, 30, 120, 60]\ntotal = sum(cost)\nprint(total, 250 - total)\n# 负数表示超时",
      "260 和 −10。已经晚了 10 微秒。计算阶段耗时没变，应先定位谁推迟了响应。若数据搬运能和计算同时进行，须按实际开始和结束时间重算。"
    ]
  ],
  "reliability": [
    [
      "保留最新温度",
      "连续收到 18、19、20，先展示最后两次。",
      "values = [18, 19]\nvalues.append(20)\nvalues = values[-2:]\nprint(values)",
      "[19, 20]。最早的 18 已丢弃。只适合明确允许丢失历史的业务。"
    ],
    [
      "保留未执行命令",
      "命令 18、19 尚未执行，命令 20 到达。",
      "jobs = [18, 19]\nif len(jobs) >= 2:\n    print(\"忙，请重试\")\nelse:\n    jobs.append(20)\nprint(jobs)",
      "忙，请重试。队列仍是 [18, 19]。发出方还要保留 20，重试时用同一编号，避免重复执行。"
    ]
  ],
  "practice": [
    [
      "8191 → 0",
      "往前走一格，普通减法得到 −8191。",
      "before, now = 8191, 0\ndelta = (now - before + 4096) % 8192 - 4096\nprint(delta)\n# % 8192 把位置折回一圈",
      "1。把差值先移半圈，再按一圈取余，最后移回来。这样 −8191 就变成 +1。"
    ],
    [
      "0 → 8191",
      "往回走一格，普通减法得到 8191。",
      "before, now = 0, 8191\ndelta = (now - before + 4096) % 8192 - 4096\nprint(delta)\n# 半圈的两种方向无法区分",
      "−1。若差值刚好是 4096，公式也会给出负值，但仅凭两个位置无法推断方向。"
    ]
  ]
};
  for(const host of document.querySelectorAll("[data-lesson-start]")){
    const cases=starts[host.dataset.lessonStart];
    if(cases)host.append(node("small","","Python 3 · 教学算例，可直接核对输出"),comparison(cases));
  }
  buildBook();
  document.addEventListener('DOMContentLoaded',refresh,{once:true});
  document.addEventListener('river-study-change',refresh);
  window.RiverCourseReader={teach,setup,show,progress,origin,whereFrom};
})();
