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
  function step(k,title){
    const h=node('h5');h.append(node('span','','0'+k),title);return h;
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
      {lesson:targetRow.id,step:cursor,top:Math.round(position.top),part:section.dataset.readPart,example:targetRow.querySelector('.ar-example').open}:null;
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
      // 不为迁移旧滚动位置自动打开答案。只有这次阅读明确展开过补充讲解才恢复。
      if(saved.example)targetRow.querySelector('.ar-example').open=true;
      const section=points.find(p=>p.section.dataset.readPart===saved.part)?.section||points[saved.step]?.section;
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
    if(section.matches('.ar-example > summary'))section.parentElement.open=true;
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
    const sub=node('div','cr-progress');
    sub.setAttribute('role','navigation');sub.setAttribute('aria-label','本课阅读位置');
    const waypoint=(section,part,label)=>{
      const button=node('button','',label);
      section.dataset.readPart=part;
      button.type='button';button.onclick=()=>navigate(section);
      sub.append(button);
      return {section,buttons:[button]};
    };
    // 日课内已有六步导航。窄屏不叠加另一条悬浮步骤栏，宽屏只保留四个目的地。
    points=[waypoint(row.querySelector('summary'),'start','回到本课问题'),
      waypoint(body.querySelector('.ar-tutor'),'exercise','当前练习'),
      waypoint(body.querySelector('.ar-example>summary'),'example','补充讲解与例题'),
      waypoint(body.querySelector('.w1-notes'),'practice','记录疑问与实践')];
    const product=node('div','cr-delivery');
    product.append(node('b','','本周交付'),node('p','',weeks[i].output));
    rail.replaceChildren(link('← 十二周总览','#weeks','cr-up'),node('small','','第 '+(i+1)+' 周　/　'+days[j]),node('strong','',guide[i].days[j].tag),sub,product);
    schedule();
  }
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
    quiz.append(step(4,'例题自测 · 不计独立证据'),node('p','',q.quiz),answers,feedback);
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
  /** 第二周起的教材以“正确项在前”保存。两项都是数值时用自然升序，
   * 其他题按课号稳定排列。原编号同时决定正误和本项解释，不能只交换按钮文字。 */
  function exampleQuiz(i,j,d){
    const [question,yes,no,why,hint]=d.quiz;
    const pairs=[[yes,why],[no,hint]],labels=[yes,no];
    const numbers=labels.map(s=>Number(/^(?:第\s*)?([+-]?\d+(?:\.\d+)?)(?:\s*[a-zA-Zμ°℃%/\u4e00-\u9fff]+)?$/
      .exec(s.replace('−','-'))?.[1]));
    const order=numbers.every(Number.isFinite)&&numbers[0]!==numbers[1]?
      (numbers[0]<numbers[1]?[0,1]:[1,0]):
      (window.RiverAdaptive?.optionIds?.(labels,(i+1)+'-'+(j+1)+'/example/0/0/1') || [0,1]);
    return {title:d.question,quiz:question,answers:order.map(k=>pairs[k]),correct:order.indexOf(0)};
  }
  /** 读者主动展开才生成例题、结论和旧实验。例题与独立变式的记录隔离。 */
  function example(i,j,action){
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
        read.append(step(1,heading),node('p','cr-equation',formula),node('p','',reason),background);
      }else read.append(step(1,'原理与适用条件'),node('p','',d.explain));
      const example=node('div','w1-lab');
      example.append(step(2,'对照算例'),node('p','',d.example));
      const work=node('div','w1-work');
      work.append(step(3,task.title));
      if(signal)work.append(node('p','cr-switch',signal[4]));
      work.append(node('p','',d.inline?.task||task.do));
      const check=disclosure('核对原例结果','cw-answer w1-fold');
      check.append(node('p','',task.check));
      action.append(read,example,work);
      if(d.inline?.cases.length)action.append(comparison(d.inline.cases));
      if(i===11&&j===1&&window.RiverCourseReplay){
        const host=node('div','course-use');
        action.append(host);RiverCourseReplay.mount(host);
      }
      action.append(check);
      q=exampleQuiz(i,j,d);
    }
    const from=sourceLink(i,j);
    if(from)(action.querySelector('.cr-brief')||action.querySelector('.w1-lead')).after(from);
    const aim=node('p','cr-aim');
    aim.append(node('b','','本课目标'),node('span','',targets[i][j]));
    action.prepend(aim);
    const take=node('div','course-keep');
    take.append(node('b','','今天留下什么'),node('p','',d.keep));
    if(j===5){
      take.append(node('b','','这一周的方法'),node('p','',w.method),node('b','',i===11?'换个场景再试':'下一周怎么用'),node('p','',w.next),ruleEditor(i,true));
    }
    const systems=node('div','cr-systems');
    action.append(systems,quizBlock(j,q),take);
    window.RiverLessonScenes?.mount(i,j,action);
    window.RiverSystems?.mount(i+1,j+1,systems);
    document.dispatchEvent(new Event('river-course-archive-mounted'));
    refresh();
  }

  /** 目录仅建立轻量容器，课题可检索。日课、原读本与学习反馈分别在需要时挂载。
   * 初始状态没有旧示范的 SVG、末帧读屏说明或 check 文本。 */
  function teach(i,j,action){
    const tutor=node('div','ar-tutor');
    const fold=disclosure((j===5?'综合实践资料':'选做 15 分钟')+' · '+(i?'原例、推导与对照实验':'Python 源码、推导与回放'),'ar-example');
    const notes=node('div','w1-notes');
    notes.append(node('small','','「记实践」保留自己填写的条件与结果。下方勾选只记进度。'));
    action.append(tutor,fold,notes);
    fold.ontoggle=()=>{
      if(!fold.open||fold.querySelector('.ar-reading'))return;
      const reading=node('div','ar-reading');
      fold.append(node('p','ar-context','以下为合成示范，参数以各例为准。先对照输入条件，再读计算结果。'),reading);
      example(i,j,reading);
    };
  }
  const plan=document.querySelector('.plan-fold');
  function mountCurrent(){
    if(!targetRow||plan&&!plan.open||targetRow.closest('[hidden]')||targetRow.closest('.w1-replay'))return;
    const detail=targetRow.querySelector(':scope>details');
    if(!detail.open)return;
    const lessonId=targetRow.id.slice(7);
    const tutor=detail.querySelector('.ar-tutor');
    if(!tutor.hasChildNodes()&&window.RiverLessons?.[lessonId]&&window.RiverTutor){
      window.RiverTutor.mount(tutor,lessonId);
    }
    const notes=detail.querySelector('.w1-notes'),S=window.RiverStudy;
    if(S&&!notes.querySelector('.rv-study')){
      notes.append(S.bar({url:S.home+'#'+targetRow.id,title:'第 '+lessonId.split('-')[0]+' 周 · '+detail.querySelector('summary strong').textContent}));
    }
  }
  plan?.addEventListener('toggle',()=>plan.open?mountCurrent():window.RiverTutor?.stop());
  document.addEventListener('DOMContentLoaded',mountCurrent,{once:true});
  const chapter=document.querySelector('#weeks');
  if(chapter)new MutationObserver(()=>chapter.hidden?window.RiverTutor?.stop():mountCurrent())
    .observe(chapter,{attributeFilter:['hidden']});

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
      const input=row.querySelector(':scope>input[type=checkbox]');
      const detail=row.querySelector(':scope>details');
      detail.ontoggle=()=>{
        if(targetRow!==row)return;
        if(detail.open)mountCurrent();else window.RiverTutor?.stop();
      };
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
    const requested=day>=1&&day<=6;
    let active=requested?day-1:view.active;
    if(!requested&&!keepDay){
      // 指定周次内优先返回建议课，不把已快进但未手动勾选的练习当成欠账。
      const A=window.RiverAdaptive;
      const suggested=A?.recommend()?.lessonId;
      const skipped=A?.read()?.skips||{};
      const preferred=rows.findIndex(row=>row.id==='course-'+suggested);
      active=preferred>=0?preferred:Math.max(0,rows.findIndex(row=>{
        const input=row.querySelector(':scope>input[type=checkbox]');
        return !input.checked&&!skipped[input.value];
      }));
    }
    if(lab||rows[active]!==targetRow)window.RiverTutor?.stop();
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
      annotate(i,active,rows[active]);
      mountCurrent();
    }
  }
  let previousSkips='';
  function progress(){
    const skipped=window.RiverAdaptive?.read()?.skips||{};
    previousSkips=Object.keys(skipped).sort().join(',');
    views.forEach(({rows,tabs})=>rows.forEach((row,j)=>{
      const input=row.querySelector(':scope>input[type=checkbox]');
      const {checked}=input,fast=!!skipped[input.value];
      tabs[j].classList.toggle('w1-done',checked);
      tabs[j].classList.toggle('ar-skipped',fast&&!checked);
      tabs[j].setAttribute('aria-label',days[j]+' '+tabs[j].querySelector('strong').textContent+(checked?'，已完成':fast?'，已快进，未勾选':'，未完成'));
      row.querySelector('label.w1-mark').textContent=checked?'本课已完成':fast?'已快进 · 另记完成':'标记本课完成';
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
    return ['个人填报 · '+(p.stage==='field'?'实机验证':'独立完成')+'　'+p.date,'条件　'+p.conditions,'结果　'+p.result].join('\n');
  }
  function fillProof(slot,proof){
    slot.hidden=!proof;
    slot.textContent=proof?describe(proof):'';
  }
  // 每周单独存一条可修订的判断规则。草稿留在编辑区，明确点保存后才带入后续练习。
  const ruleKey=i=>'river.method.week.v1.'+(i+1);
  const volatileRules=new Map();
  function savedRule(i){
    if(volatileRules.has(i))return volatileRules.get(i);
    try{return localStorage.getItem(ruleKey(i))||''}catch{return ''}
  }
  function ruleEditor(i,inClass=false){
    const note=disclosure('写下我自己的判断规则',inClass?'method-rule w1-fold':'method-rule');
    if(!inClass)note.id='method-rule-'+(i+1);
    const prompt=node('label','','在什么条件下，我先检查什么？遇到什么反例就得换方法？');
    const input=node('textarea'),save=node('button','','保存到本机'),status=node('span');
    input.rows=3;input.maxLength=1000;input.autocomplete='off';
    input.value=editors[i][0]?.input.value??savedRule(i);
    input.placeholder='当……成立时，我先……。如果观察到……，需要改用……。';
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
        volatileRules.delete(i);
      }catch{
        volatileRules.set(i,value);
      }
      for(const item of editors[i]){
        item.input.value=value;item.status.textContent=volatileRules.has(i)?'存储不可用，仅在本页保留。可预览并导出。':value?'已保存，下次回看这周练习时可见。':'已移除规则，实践仍保留。';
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
  // 课前页与复盘页共用课内模型。创建目录时仅读取公开配置，不提前演算或生成独立考题。
  const modelOf=(i,j)=>window.RiverLessons?.[(i+1)+'-'+(j+1)];
  function conditions(m,changes){
    const labels=m?.controls.filter(c=>!changes||Object.hasOwn(changes,c.key)).map(c=>{
      const value=changes?.[c.key]??c.value;
      return c.label+' '+(c.options?.[value]??(value+' '+(c.unit||''))).toString().trim();
    });
    return labels?.join('，')||'以题中给定条件为准';
  }
  /** 复盘和 TXT 共用日课的公开参数与计算，绝不读学员最近一次输入。
   * 仅在有意展开或导出时运行示范，防止初次开页就计算整册 72 课。 */
  const workedExamples=new WeakMap();
  function walkthrough(m){
    if(!m)return [];
    if(!workedExamples.has(m)){
      const base=Object.fromEntries(m.controls.map(c=>[c.key,c.value]));
      const result=m.run(base),contrast=m.run({...base,...m.fault});
      workedExamples.set(m,[
        ['起始结果 · 模拟',result.verdict],
        ['对照结果 · 模拟',conditions(m,m.fault)+'。'+contrast.verdict]
      ]);
    }
    return workedExamples.get(m);
  }
  function article(i,j){
    const task=weeks[i].days[j],d=guide[i].days[j],m=modelOf(i,j);
    const previous=reuse[(i+1)+'-'+(j+1)]||(j?[i+1,j]:i?[i,6]:null);
    const links=[];
    if(previous){
      const [w,k]=previous.map(n=>n-1);
      links.push(['复用第 '+(w+1)+' 周'+days[k]+' · '+guide[w].days[k].tag,id(w,k),conditions(modelOf(w,k))]);
    }
    const a=j===5?i+1:i,b=(j+1)%6;
    if(a<weeks.length)links.push(['下一课 · '+guide[a].days[b].tag,id(a,b),conditions(modelOf(a,b))]);
    else links.push(['进入百川汇流','#confluence','带上未解决的反例和判断标准']);
    return {
      title:days[j]+' · '+d.tag,src:id(i,j),
      question:m?.question||task.title,
      prepare:m?.prediction||d.bridge,
      steps:m?[m.scene,'先独立选一个答案。'+m.options.join(' / '),
        '对照起始输入，改动以下条件，重算并核对原来的判断。'+conditions(m,m.fault)] : [],
      analysis:()=>[
        ['适用条件',m?.scene||d.bridge],['起始输入',conditions(m)],
        ['判断方法',m?.principle||d.explain],...walkthrough(m),['最容易错在哪',m?.trap||d.keep],
        ['如何独立验证',m?[m.practice,m.goal].join(' '):task.check],
        ['下次怎么用',m?.next||guide[i].next]
      ],links
    };
  }
  function lessonStatus(src,snapshot){
    const A=window.RiverAdaptive,code=src.slice(8);
    return ['浏览器模拟','原理 · '+(A?.status(code,'theory',snapshot)||'待验证'),
      '工程判断 · '+(A?.status(code,'practice',snapshot)||'待验证')].join('　');
  }
  /** 选择性组装手册。课前、复盘完全分段，公开链接只含稳定周次和日号。
   * 默认版本不读取个人规则、问答或成绩，输入个人内容必须在本次预览中逐项同意。 */
  function bookText(options){
    const saved=options.practice?proofs():null;
    const snapshot=options.practice?window.RiverAdaptive?.read():null;
    const url=src=>'https://riververse.github.io/signal-learning-lab/start/'+src;
    const before=['江河奔涌 · 十二周方法手册','课前判断　先读问题和步骤，再到原课验证。'];
    const after=['','复盘　以下是通用示范。板上性能须另做实测。'];
    guide.forEach((w,i)=>{
      if(options.week&&options.week!==i+1)return;
      const label=name(i)+'  '+weeks[i].title;
      before.push('',label,'本周交付　'+weeks[i].output);
      after.push('',label,w.from,'本周方法　'+w.method);
      if(options.rules&&savedRule(i))after.push('我的判断规则　'+savedRule(i));
      w.days.forEach((d,j)=>{
        const a=article(i,j);
        before.push('',a.title+'　'+a.question,a.prepare,...a.steps,url(a.src));
        after.push('',a.title+'　'+a.question,url(a.src));
        for(const [field,value] of a.analysis())after.push(field+'　'+value);
        for(const [title,src,terms] of a.links)after.push(title+'　'+terms,url(src));
        if(options.practice){
          const p=saved.get(a.src);
          after.push(lessonStatus(a.src,snapshot),p?describe(p):'个人实践　待验证');
        }
      });
      after.push('继续应用　'+w.next);
    });
    return before.concat(after).join('\n');
  }
  function downloadBook(text){
    const blob=new Blob(['\uFEFF'+text.replace(/\r?\n/g,'\r\n')],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const download=link('',url);download.download='江河奔涌-我的方法手册.txt';download.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function exportPanel(){
    const trigger=document.querySelector('#method-save');
    const panel=node('section','ar-export');
    panel.id='method-preview';panel.hidden=true;
    trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
    const scope=node('select');
    scope.setAttribute('aria-label','导出周次');scope.add(new Option('十二周全册','0'));
    weeks.forEach((w,i)=>scope.add(new Option(name(i)+' · '+w.title,i+1)));
    const choices=node('div','ar-export-controls');
    choices.append(scope);
    const option=(label,key)=>{
      const wrapper=node('label'),box=node('input');
      box.type='checkbox';box.id='method-include-'+key;box.autocomplete='off';
      wrapper.append(box,label);choices.append(wrapper);
      return box;
    };
    const rules=option('加入我的判断规则','rules'),practice=option('加入个人实践与模拟结果','practice');
    const preview=node('textarea');
    preview.setAttribute('aria-label','方法手册 TXT 预览');preview.rows=11;preview.readOnly=true;
    const hint=node('small','','只下载预览中显示的文本。个人记录默认不加入，关闭预览后清空选择。');
    const download=node('button','','下载预览文本 ↓'),close=node('button','','收起');
    download.type=close.type='button';
    const update=()=>{
      preview.value=bookText({week:Number(scope.value),rules:rules.checked,practice:practice.checked});
      preview.scrollTop=0;
    };
    choices.onchange=update;
    const open=(visible,focus=true)=>{
      panel.hidden=!visible;
      trigger.setAttribute('aria-expanded',String(visible));
      rules.checked=practice.checked=false;
      if(visible){update();scope.focus()}
      else{preview.value='';if(focus)trigger.focus()}
    };
    trigger.onclick=()=>open(panel.hidden);
    close.onclick=()=>open(false);
    // 仅保存读者已看见的版本。另一标签页的新记录不会悄悄混入当前预览。
    download.onclick=()=>downloadBook(preview.value);
    panel.append(choices,hint,preview,download,close);
    document.querySelector('#method-tools').after(panel);
    // 通过课次链接离开手册或收起计划时清除选择和快照，不抢走新课焦点。
    const chapter=trigger.closest('.plan-chapter');
    if(chapter)new MutationObserver(()=>{
      if(chapter.hidden&&!panel.hidden)open(false,false);
    }).observe(chapter,{attributeFilter:['hidden']});
    plan?.addEventListener('toggle',()=>{if(!plan.open&&!panel.hidden)open(false,false)});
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
      row.append(node('p','method-input','本周交付　'+weeks[i].output),ruleEditor(i));
      const slots=w.days.map((_,j)=>{
        const a=article(i,j);
        const item=node('div','method-day'),mine=node('div','course-proof');
        const lead=node('div','ar-prepare');
        lead.append(node('strong','',a.question),node('p','',a.prepare));
        if(a.steps.length){
          const prepare=disclosure('题设、选项与步骤','ar-review ar-steps');
          prepare.append(...a.steps.map(text=>node('p','',text)));
          lead.append(prepare);
        }
        const review=disclosure('复盘方法与反例','ar-review');
        const status=node('p','ar-evidence');
        // 只有点击复盘才载入方法与解析，预习列表和读屏顺序都不包含结论。
        review.ontoggle=()=>{
          if(!review.open)return;
          status.textContent=lessonStatus(a.src);
          if(review.querySelector('dl'))return;
          const list=node('dl');
          for(const [field,value] of a.analysis())list.append(node('dt','',field),node('dd','',value));
          for(const [title,src,terms] of a.links){
            const ref=node('dt');
            ref.append(link(title+' ↗',src));
            list.append(ref,node('dd','',terms));
          }
          review.append(list,status,mine);
          refresh();
        };
        lead.append(review);
        item.append(link(a.title,a.src),lead);
        row.append(item);
        return {mine,src:a.src,status,review};
      });
      const pass=disclosure('本周复盘与个人规则','ar-review');
      pass.append(node('p','',w.from),node('p','method-main',w.method),personal,node('p','',w.next));
      row.append(pass,link(i===11?'去百川汇流 →':'接着看第 '+(i+2)+' 周 →',i===11?'#confluence':'#method-week-'+(i+2),'method-final'));
      host.append(row);bookRows.push({slots,count,personal});
    });
    exportPanel();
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
  // 刷新只改读数。不重绘作答区、当前导出文本或尚未保存的规则。
  document.addEventListener('river-adaptive-change',()=>{
    const snapshot=window.RiverAdaptive?.read();
    const skipped=Object.keys(snapshot?.skips||{}).sort().join(',');
    if(skipped!==previousSkips)progress();
    for(const {slots} of bookRows)for(const {review,status,src} of slots){
      if(review.open)status.textContent=lessonStatus(src,snapshot);
    }
  });
  window.addEventListener('storage',e=>{
    if(e.key&&!e.key.startsWith('river.method.week.v1.'))return;
    editors.forEach((items,i)=>{
      if(e.key&&ruleKey(i)!==e.key)return;
      for(const {input,sync,status} of items){
        if(status.textContent==='尚未保存')continue;
        input.value=savedRule(i);status.textContent='已同步';sync();
      }
    });
    refresh();
  });
  window.RiverCourseReader={teach,setup,show,progress,origin,whereFrom};
})();
