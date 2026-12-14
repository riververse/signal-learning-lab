/* 例题各自列出可重复的输入、推算和反例。静态推算与可拖动实验共存，
 * 不读取用户参数，也不会因为展开答案把题目标成完成。 */
(()=>{
  'use strict';
  const courses={
    'course-title':['2 Hz 到底有多快？','赫兹（Hz）表示每秒重复的次数。只看 2 Hz 的那条正弦波，从一个波峰到下一个波峰要多久？','1 秒 ÷ 2 = 0.5 秒。幅度管上下起伏多高，频率管相邻两个波峰隔多久。','把 2 Hz 的幅度减到零，再点看频谱。6 Hz、14 Hz 仍在，消失的是最慢的那一项。'],
    'wave-lab':['两条波的峰值能直接相加吗？','只看同一时刻的竖线。两路分量此刻是 +0.8 和 −0.3，第三路先取 0，合成线落在哪里？','+0.8 − 0.3 = +0.5。同号叠加，异号抵消。两路各自的最大值可能出现在不同的时刻。','调低其中一条分量。若它原本正在抵消另一条，局部的合成幅度反而可能更大。'],
    'encoder-speed':['3600 跳到 400，怎么还能是正转？','每电周期 4000 格，每转 20 个电周期。两帧相隔 1 ms，起点 3600，终点 400。','直接相减得 −3200。绕过零点只需向前走 800 格，折成机械转速是 800 ÷ (4000 × 20) × 1000 × 60 = 600 转/分。','最短路径法要求每步小于半个电周期。把速度调到 1500 转/分，正反方向都能走到对面的 2000 格，单凭两帧无法选择。'],
    'lesson-1':['先把抖动单独拿出来','砝码固定在 100 克。把游标放在 0 ms，电机开时是 106 克，关时是 100 克。这里的干扰量是多少？','106 − 100 = +6 克。这个差值在别的时刻可能为负。单看最大的一次读数，无法区分加重和振动。','把游标移到 150 ms 开关电机。此时两种振动都在低谷，读数从 94 克回到 100 克。'],
    'lesson-2':['窗口为什么叫“滑动”？','先拿 98、99、100、101、102 这五个整数试算。下一笔是 105，保持五点窗口，新平均是多少？','旧和为 500。去掉最早的 98，加上 105，得到 507。新平均为 101.4 克，只上升 1.4 克。','如果忘掉移出最老值，和就会越积越大。回到图上逐点播放，比较相邻窗口共用了哪四笔。'],
    'lesson-3':['20 ms 里为什么能读到三笔？','0 ms 已经读到第一个 100 克，后面每隔 10 ms 再读一次，之前的读数全为 0。到 20 ms 时，五点平均会过半吗？','0、10、20 ms 共三笔 100 克，五点窗口另外两笔为 0。300 ÷ 5 = 60 克，已过半。九点平均只有 300 ÷ 9 ≈ 33.3 克。','逐点走到 40 ms，九点窗口里已有五笔 100 克。它此刻才达到约 55.6 克。若砝码刚好在两次读数之间落下，延迟还要算上等下一笔的时间。'],
    transforms:['什么时候该用哪一种变换？','一段信号里叠加了 50 Hz 干扰，模拟电路接通后会缓慢爬升，单片机又用上一拍更新输出。三个问题分别问什么？','找重复频率用傅里叶变换。研究连续系统从接通到稳定的过程可用拉普拉斯变换。研究逐拍递推与延迟可用 Z 变换。','先说出你想求的量。问“50 Hz 有多强”与问“50 Hz 为什么被衰减”，需要的输入分别是信号记录与系统模型。'],
    fourier:['3 Hz 的正弦峰值是 2，均值却能为零？','连续看完整 1 秒的 2 sin(2π × 3t)。它有三个完整周期，正负面积相抵。怎样看见这个分量？','同频同相的正弦与它相乘得到 2 sin²(2π × 3t)，一秒平均为 1。在这种实正弦投影约定下再乘 2，就还原了峰值 2。','若信号换成同频余弦，只乘正弦会得到零。要同时检查两种投影，不能据一个零判定没有该频率。'],
    laplace:['时间常数换成一半，曲线怎样变？','一阶低通在输入从 0 跳到 1 后，输出为 1 − exp(−t/τ)。τ 是时间常数，exp 是指数函数。','在 t = 10 ms，若 τ 为 10 ms，输出约 0.632。把 τ 改为 5 ms，同一时刻输出约 0.865。','两条曲线最后都到 1。系统的极点 −1/τ 由 −100 变到 −200，变化的是接近目标的速度。'],
    ztransform:['z⁻¹ 为什么读成“上一拍”？','考虑从零开始、输入依次为 4、8、0 的序列。把它延迟一次，输出前三笔是什么？','0、4、8。把序列的每个元素往后挪一位，变换表达式里的每一项就多乘一个 z⁻¹。开头补零来自这里的初始条件。','如果每拍 1 ms，延迟一次就是 1 ms。把采样间隔改成 2 ms，z⁻¹ 仍代表一拍，实际等待时间却翻倍。'],
    'iir-fir':['只敲一下，哪种滤波器还记得？','把输入设成 1、0、0、0，之前的值全为零。甲取最近两点平均，乙把上次输出和这次输入各取一半。','甲输出 0.5、0.5、0、0，影响在两拍后结束，属于有限冲激响应（FIR）。乙为 0.5、0.25、0.125、0.0625，理想精度下仍保留更早的影响，属于无限冲激响应（IIR）。','把输入改成持续的 1，两者最终都接近 1。只看最终值，看不出它们记忆输入的方式。'],
    kalman:['为什么测得 110，融合后只到 102？','预测为 100、方差 1，独立测量为 110、方差 4。方差描述不确定度，越大越分散。这里取一维、直接测量、无偏差模型。','测量权重为 1 ÷ (1 + 4) = 0.2。先算测量与预测的差 10，再只修正其中两成，100 + 0.2 × 10 = 102。','交换两个方差，测量权重升至 0.8，得到 108。若传感器长期偏高，先解释偏差来源，降低随机方差无法消除固定偏差。'],
    control:['偏了两度，要调多少？','设目标 30°，当前 28°。比例控制器每差 1° 就给 0.5 个驱动单位，暂不考虑饱和。','偏差按目标减读数计算，为 +2°，控制量为 +1。若读到 31°，偏差改成 −1°，控制量变成 −0.5。','先核对正驱动是否真的让读数增加。方向接反会放大偏差。增益调大还会放大延迟对稳定性的影响。'],
    transfer:['输入翻倍，输出也翻倍吗？','某线性低通在 10 Hz 的幅度比是 0.8。用 1 V 峰值正弦作输入，等启动过程过去。','同频稳定输出的峰值为 0.8 V。换成 2 V 峰值，若仍在线性区，输出峰值为 1.6 V。传递函数还携带相位关系。','若电路只能摆动到 1 V 峰值，第二次就会削顶。此时小信号传递函数不能完整预报波形。'],
    pll:['锁相环怎么知道自己慢了？','数字锁相环（PLL）让内部振荡器跟踪输入。输入 50 Hz，本地 49 Hz，起初同相。0.1 秒后差多少？','输入走过 5 圈，本地走过 4.9 圈，相差 0.1 圈即 36°。相位检测器产生偏差信号，环路滤波后用于调整本地节拍。','若每隔整整 1 秒才看一次，两者又会落在同一角度。一次相位相等不能证明已经锁定。'],
    spectrum:['两条很近的谱峰，先加点数还是延长记录？','采样率 1000 Hz，连续采 100 点，一共记录 0.1 秒。快速傅里叶变换（FFT）的相邻频点隔多远？','1000 ÷ 100 = 10 Hz。若改为实采 1000 点，记录延至 1 秒，频点间隔变成 1 Hz。能分开多近的峰还取决于窗口和噪声。','把 100 点补零至 1000 点只能把同一段记录的频谱画得更密。对比延长实采时间，观察邻峰之间能否出现清楚的谷。'],
    'filter-families':['通带里允许多少起伏？','输入 1 V 峰值，应用要求保留频段内输出至少为 0.98 V。若某设计最深衰减是 0.5 dB，够吗？','幅值比为 10^(−0.5/20) ≈ 0.944，不够。最低 0.98 对应衰减上限约 0.175 dB。','巴特沃斯低通追求低频附近幅度平坦，第一类切比雪夫允许通带起伏换取更急的过渡。先写出通带容差，再比较相同阶数的曲线。'],
    engineering:['把整段处理改成分块，为什么会冒出尖峰？','连续输入四个 10，用当前点和上一点的平均值输出，起始历史补零。现在每两笔调用一次函数。','保持历史时输出 5、10｜10、10。若每次调用都把历史清零，输出变成 5、10｜5、10，块首凭空多一个凹口。','用同一输入分别整段跑与随机分块跑，逐点比较。若差值总出现在块首，先查状态保存，再查系数。'],
    'hardware-filters':['同样是滤掉 900 Hz，先后顺序会改变结果吗？','假设只需要 100 Hz，却混入 900 Hz 干扰。每秒采 1000 点，900 Hz 每步前进 0.9 圈。','从相邻采样点看，前进 0.9 圈等价于后退 0.1 圈，干扰也落到 100 Hz。两个来源已经重叠，单靠采样后的频率筛选无法分离。','采样前先用模拟低通衰减 900 Hz，或在合适的模拟带宽下提高采样率。比较采样后 100 Hz 处的幅度变化。'],
    frequency:['为什么两点平均刚好消掉某一种振动？','每秒采 100 次。若 50 Hz 干扰在采样时依次为 +2、−2、+2、−2，叠加到恒定的 100 上，读数就成了 102、98、102、98。','每相邻两笔的平均都等于 100。因为每步正好走半个周期，当前点和上一点的干扰互为相反数。','把干扰移到 45 Hz，相邻两点就不再严格相反。消掉一个特定频率不能推断附近全都消失。'],
    simulation:['看实验结果，先保留哪三个数字？','假设稳定时显示值在 99 到 101 之间。目标从 100 变成 110 后，显示在 30 ms 时首次到 105，最后稳定在 109。','稳态峰峰差是 2，跨过一半变化量用时 30 ms，最终偏差是 −1。它们分别回答抖得多大、跟得多快、最后准不准。','固定同一段输入，一次只换一个参数。若噪声也随机重抽，单次峰峰差就可能误导比较。'],
    pressure:['压力忽然变大，滤波后会晚多久？','假设每 10 ms 采一次，稳定压力从 20 跳到 30，取最近四笔平均。','第一笔窗口为 20、20、20、30，输出 22.5。后续为 25、27.5、30。从首次采到变化到完全跟上，经过三个间隔即 30 ms。','改变窗口时分别记录过半时刻与完全跟上时刻，同一条曲线用两个标准会得到不同延迟。']
  };
  const examples={
    'nxp-magnetic-calibration':['只看均值能校准磁力计吗？','转一圈后，某轴最小为 −30、最大为 +50 μT。先假定只有固定偏移。','中心为 (−30+50)/2 = 10 μT。两端减去 10，就回到 ±40 μT。','换姿态复核。若只转过短弧，当前最大和最小值未必覆盖真实全幅。'],
    'adi-vibration-chain':['频率上限先看哪一级？','要看 3 kHz 的振动，每秒只采 4000 点。','每个样本前进 0.75 圈，与反向走 0.25 圈等价，3 kHz 会折到 1 kHz。','提高采样率时也检查传感器和模拟电路的带宽，并留出抗混叠滤波的过渡空间。'],
    'ti-ultrasonic-level':['为什么往返时间要除以二？','声速假设为 340 m/s，发射后 2 ms 收到回波。','声波走了 340 × 0.002 = 0.68 m。到液面再回来走了两程，探头距液面 0.34 m。','假设探头距底部 1 m，则液面高度为 0.66 m。核对坐标起点和温度对声速的影响。'],
    'ti-fixed-point-fft':['谱峰小了八倍，是信号变弱了吗？','假设固定字长的快速傅里叶变换连续三级都将结果除以 2。','三次缩小后只剩 1/8。若读到 100，恢复到缩放前的标度约为 800。','先记录每一级的缩放，再统一比较相同归一化下的峰值。若中途已饱和，乘回来也补不回失真。'],
    'arm-biquad-state-precision':['为什么小尾巴消失得过早？','假设每拍状态减半，只能保留 0.1 的整数倍，正数向下截断。从 0.3 开始。','理想状态是 0.15、0.075，保存后却是 0.1、0。舍入误差进入下一拍运算。','分别增加状态精度和输出精度，观察尾部。只把最终显示多写几位，无法恢复已截掉的状态。'],
    'amd-cic-decimation-contract':['抽取之后每秒还有多少点？','积分梳状滤波器（CIC）用于改变采样率。输入每秒 64000 点，按 8 倍抽取。','每 8 笔得到一个新结果，稳态输出每秒 8000 点，间隔 125 μs。','稳态间隔不等于首次有效输出延迟。用单个脉冲检查首点位置和增益。'],
    'ni-psd-window-normalization':['谱密度怎么还原成频带内的均方值？','假设单边功率谱密度在连续 5 个频格上都为 2 V²/Hz，每格宽 0.5 Hz。','频带内均方值约为 5 × 2 × 0.5 = 5 V²。再开方得到有效值约 2.24 V。','频格宽度改变时比较同一物理频带的面积。直接把纵轴数值相加会漏掉 Hz。'],
    'px4-innovation-gating-contract':['同样差 6，为什么一次接受一次拒绝？','新息指测量减预测。假设以三倍新息标准差为门限，两次标准差分别为 1 和 3。','第一次 6 大于 3，第二次 6 小于 9。偏差需要结合预期的随机散布判断。','持续被拒绝时，检查模型和时间对齐。仅放宽门限会同时放过更多异常测量。'],
    'nxp-allan-averaging-contract':['相邻两段的平均值差多大？','把采样分成同样长度的三段，段均值为 10、12、10。','相邻差为 +2、−2，平方后平均为 4。按这种不重叠分段，艾伦方差再除以 2 得 2，偏差约为 1.41。','增大分段长度后重新计算，观察偏差趋势。三段只能示范算法，不能据此识别噪声类型。'],
    'adi-sampling-jitter-budget':['同样的时间抖动，什么时候影响更大？','1 V 峰值正弦在过零处斜率最大。采样时刻偏了 1 μs，比较 100 Hz 与 1 kHz。','用斜率乘小时间差估算，误差分别约为 2π × 100 × 0.000001 = 0.63 mV 和 6.28 mV。','换到波峰附近，局部斜率接近零。此处估算的是过零处单点误差，不能直接当作整段噪声。'],
    'ti-sincos-angle-interpolation':['什么时候只算正切会差半圈？','两个正余弦向量的横纵坐标为 (1,1)、(−1,−1)。','两者纵横比都是 1。保留两个符号后，双参数反正切 atan2 才能区分 45° 与 225°。','按四个象限各取一点，再查跨零点。电角度还需结合周期编号才能换成完整机械位置。'],
    'intel-median-stream-contract':['中值滤波为什么能去掉孤立尖峰？','窗口为 9、100、11。先把三个数从小到大排列。','中间数为 11。若取平均却得到 40，单个极端值拉高了输出。','换成 9、100、101，新的中值为 100。连续两个异常值已占多数。'],
    'microchip-lockin-continuity':['分块后相位从头开始会怎样？','锁相检测把输入乘参考再平均。假设输入为 +1、−1、+1、−1、+1、−1，每三笔一组。','同相参考相乘每项都是 +1。若第二块的参考又从 +1 开始，那一块乘积全为 −1，两块平均变成零。','保持参考相位贯穿分块，并用奇数长度的块检验连续性。'],
    'adi-interleaving-randomization':['两路轮流工作会留下什么规律？','输入恒定 100，两路转换器各有 +1、−1 的固定偏差。','交替输出为 101、99、101、99，每两点重复。偏差集中成采样率一半处的周期分量。','改变分配顺序可以打散规律，但偏差的能量不会因此自动消失。比较尖峰和整段误差。'],
    'ti-dtmf-validation-contract':['有两个频率峰就能判按键吗？','双音多频按键用一条低频组分量和一条高频组分量编码。假设检测到 697 Hz 与 770 Hz。','这两个频率都在低频组，无法组成标准的一行一列。','再用 697 Hz 和 1209 Hz 做对照。还需验证持续时间、幅度比例及附近频率的干扰。'],
    'ti-aec-double-talk-freeze':['暂停学习权重等于关掉消回声吗？','假设已有模型预估回声为 3，麦克风收到 8。近端说话时冻结参数更新，但继续使用当前模型。','仍然可以从 8 减去 3 得到 5。冻结的是系数的学习过程。','分别记录滤波输出和系数变化。只看最终音量无法确认系数有没有更新。'],
    'adi-rational-src-phase-contract':['从 8 kHz 到 12 kHz 要多几笔？','在 1 ms 内输入 8 笔，目标输出 12 笔。','速率比为 3/2。概念上先把速率乘 3 到 24 kHz，滤波后再每两笔取一笔。','分块时若每块只有一笔输入，每次都把 1.5 向下取整会越走越慢。保留余下的相位进度。'],
    'adi-vibration-velocity-band':['相同加速度，对应的速度相同吗？','正弦加速度峰值为 1 m/s²，频率分别为 10 Hz 和 100 Hz。','速度峰值为加速度峰值除以 2πf，分别约为 15.9 和 1.59 mm/s。','稳恒偏置积分后会持续累积。对照相同频带及相同峰值或有效值口径。'],
    'scipy-forward-backward-contract':['滤波来回各一次后还剩多少？','单次滤波在目标频率的幅度比为 0.8。对同一长记录再反向滤一次，取远离边界的稳定部分。','幅值比相乘得到 0.64。相位相消，幅度衰减却叠加了。','反向处理需要后续样本。在线系统不能把这种离线结果当成零等待输出。'],
    'ni-order-angle-resampling':['同一转动特征为何频率会跑？','每转出现三次冲击，轴从 600 转/分变到 1200 转/分。','每秒由 10 圈升至 20 圈，冲击频率从 30 Hz 升到 60 Hz。按转数归一后都为 3 阶。','把记录按相同角度间距重采样。转速基准若缺脉冲，换到角度域也可能产生假峰。'],
    'mathworks-fft-block-convolution':['为什么四个输入点要留六个位置？','四点输入与三点滤波核做线性卷积。最后一笔输入也会影响后面两个输出。','完整输出长度是 4+3−1=6。仅使用四点变换相乘再反变换，尾部可能绕回开头。','补零到至少六点再比较。连续分块时还需把上一块的尾部接到下一块。'],
    'ni-frf-coherence-acceptance':['相干度高就代表增益正确吗？','若输出通道误乘了 2，而且每次都稳定地乘了 2。','输入与输出仍可完全线性相关，相干度接近 1，读出的幅值比却多了一倍。','用已知幅值比的直通路径核对量程和单位，并保证有足够独立平均。'],
    'arm-fir-q15-headroom':['每个乘积都不到 1，为什么合起来溢出？','Q15 用有符号定点数表示约 −1 至小于 1 的小数。两个乘积都为 0.6。','累加为 1.2，即使中间累加器放得下，最终换回 Q15 仍会超范围。','用同号大输入检查最坏情况。保留累加位宽，同时核对输出缩放与饱和策略。'],
    'adi-static-tilt-calibration':['正放和反放能分离零点吗？','同一轴朝上读 +1.06 g，朝下读 −0.98 g，假设重力沿轴且没有其他加速度。','两值平均为 +0.04 g，估计固定偏差。两值之差的一半为 1.02 g，反映比例。','用第三个已知姿态验证。在运动中，额外加速度也会混入倾角估算。'],
    'ti-eqep-speed-freshness':['速度值没变，说明轴还在转吗？','上一次边沿间隔是 10 ms，此后已经 80 ms 没有新边沿。','按旧间隔算出的速度代表过去那一段。到现在它已经八个旧间隔没有更新。','同时记录读数年龄和信号有效性，区分低速、停转与输入中断。'],
    'mathworks-bearing-envelope-band':['为什么要先找载波附近的频带？','每秒 20 次冲击，每次激起短暂的 2000 Hz 振铃。','2000 Hz 是每次振铃内部的快变化。把振铃幅度随时间的外轮廓提出来，可能看到 20 Hz 的重复规律。','在相邻频带也做一次包络分析，检查结果是否只来自无关载波。'],
    'adi-harmonic-gain-compensation':['所有谐波能共用同一个补偿倍数吗？','基波经过系统后保留 0.9，三次谐波保留 0.6。','按基波统一除以 0.9，三次谐波仍只剩原来的 0.6/0.9 ≈ 67%。','按频率分别核对幅度和相位。幅度接近零的频段强行放大会同时抬高噪声。'],
    'arm-q15-biquad-unit-pole':['反馈系数刚好到 1 会怎样？','用一阶递推隔离这个现象，初始值 1，之后没有输入，每拍只将上次输出乘以反馈系数。','若系数为 0.99，100 拍后约剩 0.366。若有效系数变为 1，初值会一直留下。','对实际二阶节应从量化后的系数重新求极点。这个简化例子只说明边界附近为何敏感。'],
    'two-point-calibration-generation':['两次标定的参数能混用吗？','旧换算为 (原码 − 10)/2，新换算为 (原码 − 20)/4。取原码 60。','整套旧参数给 25，整套新参数给 10。若用旧零点搭新斜率则得到 12.5，两套都对不上。','把参数成对保存并带版本号，在块边界切换，复算时记录使用的是哪一版。'],
    'beckhoff-el5131-timestamp-epoch':['计时器回零一次，间隔怎么求？','用 8 位计数器演示，前值 250，后值 4。假设时间单调前进且间隔小于 256 拍。','绕回零点还要走 6 拍，再走 4 拍，共 10 拍。也就是 (4−250+256) mod 256。','如果间隔可能超过一圈，266 拍也给相同读数。先验证时间来源与间隔上界。'],
    'st-fmac-fir-output-age':['计算已经完成，控制为什么还在等？','采样起点记为 0 μs，硬件滤波在 12 μs 完成，控制任务只在 10、30、50 μs 取数。','10 μs 时结果还没好，要到 30 μs 才被读取。算完后仍在等 18 μs。','分别记录采样、结果就绪和实际使用时刻。把计算缩短至 11 μs 仍赶不上第一轮。']
  };
  /** 先保留条件供读者自己推算，再按需核对过程。题面使用纯文本，避免公式受页面解析器影响。 */
  function build(key,[title,given,answer,compare]){
    const make=(tag,text='',cls='')=>{
      const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;
    };
    const card=make('div','','quick-proof');
    card.dataset.proof=key;
    const label=make('div','','proof-caption');
    label.append(make('span','试算'),make('b',title));
    const reveal=make('details');
    reveal.append(make('summary','看推算与验证'),make('div',answer,'proof-answer'),make('div',compare,'proof-next'));
    card.append(label,make('div',given),reveal);
    return card;
  }

  /** 当前页面保留多个隐藏专题，只给正在读的专题插题。
   * 电子秤三节在同一个容器中翻页，换课要同时丢弃上一节已展开的答案。 */
  function attach(){
    const root=document.getElementById('knowledge-overview');
    const topic=document.querySelector('.topic-panel:not([hidden])');
    const key=topic?.dataset.topic||root.dataset.screen;
    if(!Object.hasOwn(courses,key))return;
    const target=topic||root.querySelector(':scope > :not([hidden])');
    if(!target)return;
    const old=target.querySelector(':scope > .quick-proof');
    if(old?.dataset.proof===key)return;
    old?.remove();
    const before=target.querySelector(':scope > :is(.course-route,.lesson-foot,.knowledge-body,.rv-study)');
    const card=build(key,courses[key]);
    if(key==='wave-lab')card.classList.add('wrap');
    target.insertBefore(card,before);
  }
  const main=document.querySelector('main');
  if(!main||new URLSearchParams(location.search).get('embed')==='1')return;
  if(document.getElementById('knowledge-overview')){
    // 保持公式里的正负号、近似号与读屏描述不变。所有表头使用同一量程，
    // 条形以零线为中心，方向和长度直接来自波形绘图器这一刻的带符号读数。
    const wave=main.querySelector('.course-wave');
    const caption=wave?.querySelector('.mix-caption>span');
    if(caption){
      const names=['14 Hz','6 Hz','2 Hz','合成'];
      const instrument=document.createElement('div');
      instrument.className='plot-header';
      const mode=document.createElement('span'),guide=document.createElement('span');
      instrument.append(mode,guide);
      wave.prepend(instrument);
      const unfold=wave.querySelector('.course-unfold'),frequency=wave.querySelector('.wave-frequency');
      // 表头中的小窗共享同一条时间轴和满量程。中央的点对应下方读数，
      // 左右各留 125 ms，超出原图范围的时间留空，避免把缺失数据读成零。
      const strip=document.createElement('canvas');
      strip.className='sample-strip';
      strip.setAttribute('aria-hidden','true');
      caption.parentElement.append(strip);
      const pen=strip.getContext('2d');
      const amplitude=document.getElementById('river-amplitude');
      let pending=0;
      function scheduleStrip(){
        if(!pending)pending=requestAnimationFrame(drawStrip);
      }
      function drawStrip(){
        pending=0;
        const plot=document.querySelector('.mix-plot');
        const active=caption.children.length===4&&caption.classList.contains('live-sum');
        strip.hidden=!active;
        if(!active||!plot||!amplitude||!pen)return;
        const frame=strip.getBoundingClientRect();
        if(!frame.width)return;
        const dpr=Math.min(2,devicePixelRatio||1);
        const width=Math.round(dpr*frame.width),height=Math.round(dpr*frame.height);
        if(strip.width!==width||strip.height!==height){strip.width=width;strip.height=height}
        pen.setTransform(dpr,0,0,dpr,0,0);
        pen.clearRect(0,0,frame.width,frame.height);
        const ms=Number(plot.getAttribute('aria-valuenow'));
        const a=Number(amplitude.value);
        const cols=['#267467','#af562b','#2459ac','#193553'];
        Array.from(caption.children).forEach((label,i)=>{
          const box=label.getBoundingClientRect();
          const half=Math.min(58,Math.floor(box.width/2)-3);
          if(half<1)return;
          const x=box.x-frame.x+box.width/2,y=box.y-frame.y+16;
          const col=cols[i];
          pen.fillStyle=col+'32';pen.fillRect(x-half,y,2*half,1);pen.fillRect(x-.5,y-13,1,26);
          pen.beginPath();
          let value=0;
          for(let j=-half;j<=half;j++){
            const t=ms+j*125/half;
            if(t<0||t>1000)continue;
            const p=Math.PI*t/500;
            const v=.18*Math.sin(p*14),u=.35*Math.sin(p*6),s=a*Math.sin(p*2);
            const dy=6.4*(i===0?v:i===1?u:i===2?s:v+u+s);
            if(!j)value=dy;
            pen.lineTo(x+j,y-dy);
          }
          pen.strokeStyle=col;pen.lineWidth=1.6;pen.stroke();
          pen.beginPath();pen.arc(x,y-value,3.2,0,Math.PI*2);
          pen.fillStyle=col;pen.fill();pen.strokeStyle='#fff';pen.lineWidth=1;pen.stroke();
        });
      }
      new ResizeObserver(scheduleStrip).observe(caption);
      amplitude?.addEventListener('input',scheduleStrip);
      const timePlot=document.querySelector('.mix-plot');
      if(timePlot)new MutationObserver(scheduleStrip).observe(timePlot,{attributes:true,attributeFilter:['aria-valuenow']});
      function syncMode(){
        const flat=unfold?.getAttribute('aria-pressed')==='true';
        const spectrum=!flat&&frequency?.getAttribute('aria-pressed')==='true';
        wave.dataset.lens=spectrum?'spectrum':flat?'flat':'time';
        scheduleStrip();
        mode.textContent=spectrum?'频域':flat?'分量对齐':'三路正弦波';
        guide.textContent=spectrum?'横轴是频率，线高是幅度':flat?'同一时刻，三路读数相加':'横拖任一曲线，同步读数';
      }
      function syncMeters(){
        scheduleStrip();
        if(caption.children.length!==4)return;
        Array.from(caption.children).forEach((node,i)=>{
          const n=Number(node.textContent.replace(/[=≈+\s]/g,'').replace('−','-'));
          if(!Number.isFinite(n))return;
          if(!node.dataset.band)node.dataset.band=names[i];
          // 2 Hz 上限 1.5，另两项为 0.35 与 0.18。满量程对应三项之和。
          node.style.setProperty('--relative',String(Math.min(1,Math.max(-1,n/2.03))));
        });
      }
      const state=new MutationObserver(syncMode);
      for(const el of [unfold,frequency])if(el)state.observe(el,{attributes:true,attributeFilter:['aria-pressed']});
      new MutationObserver(syncMeters).observe(caption,{childList:true,subtree:true,characterData:true});
      syncMeters();syncMode();
    }
    attach();
    document.addEventListener('learning-topic-change',attach);
    return;
  }
  const file=location.pathname.split('/').pop().replace(/\.html$/,'');
  if(file==='engineering-cases'){
    for(const article of main.querySelectorAll('article.case-study[id]')){
      const item=examples[article.id];
      if(item)article.querySelector('.case-meta')?.after(build(article.id,item));
    }
  }else if(file==='transforms'){
    for(const panel of main.querySelectorAll('section[role="tabpanel"]')){
      const item=courses[panel.id];
      if(item)panel.prepend(build(panel.id,item));
    }
  }else{
    const key=file.replace(/^notes-/,'');
    if(!Object.hasOwn(courses,key))return;
    const card=build(key,courses[key]);
    const intro=main.querySelector(':scope > :is(section,article,.lab)');
    if(intro?.classList.contains('simulation-workspace')||intro?.classList.contains('hw-intro'))intro.after(card);
    else main.insertBefore(card,intro);
  }
})();
