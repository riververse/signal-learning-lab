/* 同一根轴的十个信号处理问题。所有数值由独立的教学模型生成，
 * 调整参数不会改写自评；模型导出给 Node 测试，网页仅负责呈现。 */
(function () {
  'use strict';
  const tau = 2 * Math.PI;
  const series = (n, fn) => Array.from({ length:n }, (_, i) => fn(i));
  const fixed = (v, d=2) => Number(v.toFixed(d));
  const wrap = deg => deg - 360 * Math.floor((deg+180)/360);
  const mit = ['麻省理工 · 信号与系统', 'https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/video_galleries/video-lectures/'];

  // 计算所选频段的单边振幅谱。这里只看正频率内点，直流和奈奎斯特频点不参与翻倍。
  // 信号恰好覆盖整数周期，实际采样若不相干，需另行处理频谱泄漏和窗函数增益。
  function spectrum(samples, end) {
    const n = samples.length;
    return series(end+1, k => {
      let re=0, im=0;
      samples.forEach((x,j) => {
        re += x*Math.cos(tau*k*j/n);
        im -= x*Math.sin(tau*k*j/n);
      });
      return Math.hypot(re,im)*(k===0 || k===n/2 ? 1 : 2)/n;
    });
  }

  // input 按标签、单位、最小值、最大值、步长、初值排列。
  // calc 返回曲线、坐标范围、数值结果和随参数改变的物理解释。
  const chapters = [
    {
      id:'sample', title:'采样与混叠', question:'轴一直正转，采样点为何看起来在倒退？',
      scene:'轴以 600 转/分匀速转动，每转输出一个正弦周期。降低采样率，看蓝点如何同时落在两条不同频率的波上。',
      input:['采样率','Hz',12,60,2,16],
      calc(fs) {
        const apparent=10-Math.round(10/fs)*fs;
        const wave=(f,t) => Math.sin(tau*f*t);
        return {
          lines:[series(361,j=>wave(10,j/720)),series(361,j=>wave(apparent,j/720))],
          dots:series(fs/2+1,i=>wave(10,i/fs)), range:[-1,1],
          legend:'0 至 0.5 秒 · 灰线为原波，蓝线为按最短相位差解释的波',
          result:'每次转过 '+fixed(3600/fs,1)+'°　·　'+(fs===20?'恰好半圈，方向不定':'折叠频率 '+apparent+' Hz'),
          explain:fs===20?'这一相位下各点都在零线上。临界值不能用来保证还原。':fs<20?'若另有正交相位通道，按最短弧会判成反向。仅凭单路实数正弦，旋转方向本来就不唯一。':'此时两条线重合。已知信号带限时，每周期多于两个点才有机会还原。'
        };
      },
      idea:'把角度按整圈折回，单步 225° 和 −135° 会落在同一个点。采样后已无法仅靠这组点排除另一种解释。',
      formula:'f = 600 / 60 = 10 Hz　　每步相位 = 360° × f / fₛ',
      mcu:'用定时器给采样打时间戳。按最高转速和每圈电周期数算出最高信号频率，并为模拟抗混叠滤波留出过渡带。',
      check:['采样率从 16 Hz 提到 24 Hz，哪一项消失了？','每步从 225° 降至 150°，这一个正交单频分量的最短弧不再翻转。更高次谐波仍要单独检查。'],
      more:['去看相位解绕','./#encoder-speed']
    },{
      id:'complex', title:'复数与相位', question:'两路电压怎样合成一根角度指针？',
      scene:'把两路理想、归一化的正余弦输出作为横坐标 I 和纵坐标 Q。拖过 180°，留意角度读数和指针是否同时跳变。',
      input:['机械角','°',0,360,1,135],
      calc(angle) {
        const x=Math.cos(angle*tau/360), y=Math.sin(angle*tau/360);
        return {
          vector:[x,y], legend:'横轴 I · 纵轴 Q · 圆半径为 1',
          result:'I = '+fixed(x)+'　Q = '+fixed(y)+'　相位 '+fixed(Math.atan2(y,x)*360/tau,1)+'°',
          explain:angle>180?'角度被写成负值，实际指针仍连续。求相邻两帧之差时要把差值先折回半圈以内。':'正负号一起决定象限。只计算 Q 除以 I 会丢失象限，还可能除以零。'
        };
      },
      idea:'虚数单位 j 把两路数放在互相垂直的轴上。单位圆上一点的横纵坐标恰好是余弦和正弦，反过来用两者求出相角。',
      formula:'z = I + jQ = cos θ + j sin θ　　θ = atan2(Q, I)',
      mcu:'先去掉两路零偏、校正增益。幅值过小的帧先标无效，再对有效帧调用 atan2f(Q, I)，其结果是弧度。',
      check:['135° 与 315° 为什么不能只看斜率？','两者的 Q/I 都是 −1，但横纵坐标的符号都相反，方位差了 180°。'],
      more:['调节相位与复平面','notes-transforms.html#fourier-two-comparisons']
    },{
      id:'fourier', title:'傅里叶与阶次', question:'编码器匀速旋转，为什么算出的速度周期性波动？',
      scene:'把一秒的速度读数减去均值，再拆成不同频率。这里模拟每转一次、两次的波动和固定的 50 Hz 干扰。把转速从 600 提到 900 转/分，观察哪根峰没动。',
      input:['给定转速','转/分',360,1440,60,600],
      calc(rpm) {
        const f=rpm/60;
        const samples=series(256,n=>[f,f*2,50].reduce((s,h,i)=>s+[6,3,4][i]*Math.sin(tau*h*n/256),0));
        const amp=spectrum(samples,60);
        return {
          bars:amp, labels:[f,2*f,50], range:[0,7],legend:'0 至 60 Hz · 单边幅值（转/分）· 橙峰频率固定',
          result:'一阶 '+f+' Hz · 二阶 '+(2*f)+' Hz · 固定 50 Hz',
          explain:'每转一次的波动幅值为 '+fixed(amp[f])+' 转/分，两次为 '+fixed(amp[2*f])+' 转/分。固定峰在此转速下相当于 '+fixed(50/f)+' 阶。峰跟着转速走只是排查线索，不能单凭它断言偏心。'
        };
      },
      idea:'一阶表示每转重复一次。把 256 个样点分别投影到各频率的正弦、余弦上，两个投影合成该频点的幅值。这里采样率为 256 Hz，记录长 1 秒，正好包含各分量的整数个周期。',
      formula:'X[k] = Σ x[n]·exp(−j2πkn/N)　　阶次 = 峰频率 / (转速 ÷ 60)',
      mcu:'用同一时钟记录角度与时间戳。保持采样率，分两档稳速各截一段，比较频率和阶次。实测时注意泄漏、窗口增益和混叠。段内明显变速时，可先按等角度重采样。',
      check:['600 转/分时 50 Hz 也是整数阶，怎样区分？','先看 900 转/分。若随转速升到 75 Hz，才支持五阶假设；仍在 50 Hz 则优先检查固定频率干扰。本图只显示前 60 Hz。'],
      more:['变速时如何重采样','engineering-cases.html#ni-order-angle-resampling'],
      source:['MathWorks · 转速与阶次谱','https://www.mathworks.com/help/signal/ref/rpmordermap.html']
    },{
      id:'laplace', title:'拉普拉斯变换', question:'传感器输入已经变了，电压为何还没到位？',
      scene:'把前端简化成一个电阻和一个电容。从 0 V 突然切到 1 V，沿时间轴走 10 毫秒，看蓝点能爬到哪里。',
      input:['时间常数 τ','ms',1,20,1,5],
      calc(t) {
        const y=ms=>1-Math.exp(-ms/t);
        return {lines:[series(161,j=>y(j/4))],mark:[.25,y(10)],range:[0,1],legend:'0 至 40 ms · 纵轴 0 至 1 V · 标记在 10 ms',
          result:'10 ms 后 '+fixed(y(10),3)+' V　·　截止频率 '+fixed(1000/(tau*t),1)+' Hz',
          explain:'时间常数越大，响应越慢。到达最终值的 95% 约需 '+fixed(-t*Math.log(.05),1)+' ms。'};
      },
      idea:'列出一阶电路方程 τ·dy/dt + y = x。初始电压为零时，拉普拉斯变换把求导换成乘 s，整理得到输入到输出的比值。对单位阶跃再反变换，就得到蓝线。',
      formula:'τ = RC　　H(s) = 1/(1+τs)　　y(t) = 1−exp(−t/τ)',
      mcu:'用 GPIO 记录通道切换时刻，用采样时间戳量出等待间隔。若误差预算是满阶跃的 5%，先用约 3τ 估计，再用实测核对。',
      check:['等一个 τ 后就能读到 1 V 吗？','只能读到约 0.632 V。把 τ 调成 10 ms，看看标记落点。'],
      more:['调整 RC 时间常数','transforms.html#laplace']
    },{
      id:'z-transform', title:'Z 变换', question:'连续曲线换成每次采样更新，历史值该留多少？',
      scene:'固定上一节的时间常数为 5 ms。改变采样间隔，看同一条 1 V 阶跃响应上还剩多少个离散点。',
      input:['采样间隔 T','ms',1,10,1,2],
      calc(t) {
        const a=Math.exp(-t/5);
        const samples=series(Math.floor(30/t)+1,k=>1-a**k);
        return {lines:[series(181,i=>1-Math.exp(-i/30))],dots:samples,dotStep:t/30,range:[0,1],legend:'0 至 30 ms · 纵轴 0 至 1 V · 蓝点是离散输出',
          result:'历史权重 '+fixed(a,3)+'　·　首次更新 '+fixed(1-a,3)+' V',
          explain:'间隔变长，每次走得更远。若改采样周期却沿用旧系数，按真实秒数衡量的响应时间就会改变。'};
      },
      idea:'每个采样间隔内把输入 x[k] 保持不变。未追上的差值会缩小到原来的 a 倍。把递推式写成当前输出与上一拍的关系，零初值时延迟一拍对应 z⁻¹。',
      formula:'a = exp(−T/τ)　　y[k+1] = a·y[k] + (1−a)·x[k]　　H(z) = (1−a)z⁻¹/(1−az⁻¹)',
      mcu:'初始化时统一 T 与 τ 的单位，预算系数。块边界保留 y[k]，并明确记录的是更新前还是更新后的输出。',
      check:['改成 5 ms 更新一次，更新两次是多少？','10 ms 时约为 0.865 V，和连续模型在相同时刻一致。'],
      more:['调整递推系数','transforms.html#ztransform']
    },{
      id:'filter',title:'数字滤波',question:'速度更平稳，为什么停机读数也晚了？',
      scene:'每毫秒读一次。第 10 毫秒速度从零跳到 100 转/分，蓝线用最近 M 点平均。试着把窗口调长。',
      input:['窗口长度 M','点',1,21,1,9],
      calc(m){
        const x=series(41,i=>i>=10?100:0);
        return {lines:[x,x.map((_,i)=>100*Math.max(0,Math.min(1,(i-9)/m)))],range:[0,100],legend:'0 至 40 ms · 灰线为原始速度，蓝线为输出',
          result:'群延迟 '+(m-1)/2+' ms　·　阶跃后 '+(m-1)+' ms 到位',
          explain:'旧值要逐个挤出窗口。对于通带内的正弦波，延迟为窗口跨度的一半，和阶跃完全到位的时间不同。'};
      },
      idea:'窗口覆盖本拍及前 M−1 拍，等权平均的时间中心在中间。每次从和中扣掉最旧样本，再加入新样本。',
      formula:'sum[k] = sum[k−1] + x[k] − x[k−M]　　y[k] = sum[k] / M',
      mcu:'环形缓冲存旧值，先读后覆盖。确认最大采样值乘以 M 不溢出，再约定启动阶段的填充规则。',
      check:['想让群延迟不超过 2 ms，最多可选几点？','5 点。若控制周期只有 1 ms，就要重新预算整个信号链的时延。'],
      more:['比较滑动平均波形','simulation.html?scenario=pressure&algorithm=fir']
    },{
      id:'state',title:'状态空间',question:'丢了一帧角度，下一刻指针该在哪里？',
      scene:'从 10° 出发，上次估计速度为 90°/秒。蓝线假设匀速，灰线模拟实际存在 200°/秒² 的加速度。拉长预测时间，观察两者逐渐分开。',
      input:['距上次采样','ms',10,200,10,100],
      calc(ms){
        const t=ms/1000, pos=x=>10+90*x;
        return {lines:[series(41,i=>pos(i/200)+100*(i/200)**2),series(41,i=>pos(i/200))],mark:[ms/200,pos(t)],range:[10,32],legend:'0 至 200 ms · 角度 10 至 32° · 点为当前预测',
          result:'预测 '+fixed(pos(t))+'°　·　少估 '+fixed(100*t*t,3)+'°',
          explain:'丢帧后仍可短时外推。忽略的加速位移等于加速度乘时间平方的一半，间隔翻倍会让偏差变成四倍。'};
      },
      idea:'把角度和角速度两项一起保存，作为描述运动的状态。匀速模型用第一行更新角度，第二行保留速度。',
      formula:'[θ′, ω′]ᵀ = [[1, Δt], [0, 1]] · [θ, ω]ᵀ',
      mcu:'使用相邻时间戳算实际 Δt，先转换为秒。超出允许外推时间后输出无效标志，另存最后一次真实采样时刻。',
      check:['只保存角度能预测方向吗？','不能。相同角度可能正转也可能反转，需要角速度或更多历史样点。'],
      more:['跟踪位置与速度','simulation.html?scenario=motion&algorithm=alphabeta'],
      source:['状态预测','https://www.kalmanfilter.net/stateextrap.html']
    },{
      id:'kalman',title:'卡尔曼滤波',question:'预测是 10°，传感器却报 14°，该信谁？',
      scene:'取预测角的方差 P 为 4 平方度。调大测量噪声标准差 σ，看看这次观测还能把预测拉动多少。这里只做独立、无偏误差下的一次标量更新。',
      input:['测量标准差 σ','°',.5,6,.5,2],
      calc(s){
        const update=v=>10+16/(4+v*v), k=4/(4+s*s);
        return {lines:[series(111,i=>update(.5+i/20))],mark:[(s-.5)/5.5,update(s)],range:[10,14],legend:'横轴 σ 从 0.5 至 6° · 纵轴为更新后的角度 10 至 14°',
          result:'增益 '+fixed(k,3)+'　·　更新后 '+fixed(update(s))+'°',
          explain:'测量方差 R = '+fixed(s*s)+' 平方度。更新后角度的方差为 '+fixed((1-k)*4)+' 平方度。'};
      },
      idea:'按比例 K 引入测量，更新误差的方差为 (1−K)²P + K²R。对 K 求导并令其为零，得到最小方差权重。',
      formula:'K = P / (P + R)　　θ新 = θ预测 + K · (θ观测 − θ预测)',
      mcu:'不要把标准差直接写成方差。每次更新后保留新的 P，下一拍按模型预测并加上过程噪声。跨零角度需处理环绕。',
      check:['什么时候恰好取中点 12°？','当 σ = 2°，测量方差和预测方差相同，K = 0.5。'],
      more:['调节卡尔曼模型','simulation.html?scenario=pressure&algorithm=kalman'],
      source:['标量估计与增益','https://www.kalmanfilter.net/kalman1d.html']
    },{
      id:'pll',title:'锁相环',question:'跟踪相位时，每次追上多少才合适？',
      scene:'锁相环（PLL）让本地相位跟随输入。先假设频率已知且一致，输入突然领先 30°。每拍按比例修正，观察相位误差。',
      input:['比例增益 K','',.1,1.9,.1,.4],
      calc(k){
        const errors=series(13,i=>30*(1-k)**i);
        return {lines:[errors],dots:errors,range:[-30,30],legend:'0 至 12 拍 · −30° 至 30° · 中线为零误差',
          result:'第一拍剩 '+fixed(errors[1])+'°　·　第六拍剩 '+fixed(errors[6])+'°',
          explain:k>1?'每次修正越过目标，正负交替。此模型中增益接近 2 时振荡衰减很慢。':k===1?'一步到位依赖理想无噪声条件。真实测角的抖动也会一起传进去。':'同一方向逐拍逼近。增益调小，修正越温和，跟踪越慢。'};
      },
      idea:'同频时，两边原本每拍前进量相同。用相差 e 再修正本地相位 K·e，下一拍剩下原来的 1−K 倍。这是简化的一阶相位环。',
      formula:'e[k+1] = (1−K)·e[k]　　|1−K| < 1 时误差收敛',
      mcu:'先把相差折回半圈内。若存在持续频差，还需要考虑频率估计、限幅与失锁重捕，不能照搬这里的增益范围。',
      check:['359° 到 1° 的最短相差是多少？','正向 2°。直接相减得到的 −358° 会把纠偏方向弄反。'],
      more:['读锁相环原理','knowledge.html?topic=pll'],
      source:['MathWorks · 锁相环结构','https://www.mathworks.com/help/msblks/gs/DesignAndEvaluateSimplePLLModel.html']
    },{
      id:'measure',title:'编码器测速',question:'轴匀速转动，为什么测速值总在跳？',
      scene:'理想编码器每转有 1024 个有效计数。轴恒定为 10 转/分，按不重叠时间窗数脉冲，看量化本身就能造成多大的波动。',
      input:['计数窗 T','ms',1,50,1,5],
      calc(ms){
        const unit=60000/(1024*ms), total=i=>Math.floor(i*1024*ms/6000);
        const speed=series(24,i=>(total(i+1)-total(i))*unit);
        return {lines:[series(24,()=>10),speed],dots:speed,range:[0,Math.max(15,...speed)],legend:'连续 24 窗 · 灰线为 10 转/分 · 蓝点为估计值',
          result:'每计数 '+fixed(unit)+' 转/分　·　读数 '+fixed(Math.min(...speed))+' 至 '+fixed(Math.max(...speed)),
          explain:'每窗平均 '+fixed(10/unit,3)+' 个计数，实际只能读整数。时间窗越长，每一格对应的转速越小，但更新会变慢。'};
      },
      idea:'计数差除以每圈计数得到圈数，再按窗口长度换成每分钟的圈数。此处使用连续累计计数，已知起点正好落在刻线上。',
      formula:'转/分 = Δ计数 × 60 000 / (1024 × T毫秒)',
      mcu:'同步锁存计数和时间戳，核对倍频设置、计数器回绕及时间基准。低速可改测脉冲间隔，但要给停转留超时判据。',
      check:['调窗后还有固定阶次波动，该查什么？','回到第 3 步分档变速，比较阶次与固定频率；再对照同步时间戳、安装偏心和角度误差，逐项验证。'],
      more:['比较逐帧与首尾差分','./#encoder-speed']
    }
  ];
  if(typeof document==='undefined'){module.exports=chapters;return}
  const article=document.querySelector('main article'), menu=document.getElementById('math-menu');
  const navy='#204f8e', copper='#a34620', grey='#788b9f';
  const ord=i=>String(i+1).padStart(2,'0');
  const small=matchMedia('(max-width:800px)');
  menu.open=!small.matches;
  small.addEventListener('change',()=>{menu.open=!small.matches});
  menu.querySelector('nav').innerHTML=chapters.map((c,i)=>`<a href="#${c.id}"><i>${ord(i)}</i>${c.title}</a>`).join('');
  const settings=new Map();

  // 绘制时使用真实容器宽度，横竖屏切换只重画曲线，不重置滑块或学习记录。
  function draw(model) {
    const svg=article.querySelector('#trace');
    const w=Math.max(180,svg.clientWidth),h=svg.clientHeight||160;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    let art='';
    function line(x,y,u,v,col,thick=1){
      art+=`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${col}" stroke-width="${thick}"/>`;
    }
    function dot(x,y,r,col){art+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`}
    function label(x,y,t,col=navy){art+=`<text x="${x}" y="${y}" text-anchor="middle" fill="${col}" font-size="12">${t}</text>`}
    if(model.vector){
      const [i,q]=model.vector,r=Math.min(w,h)/2-12, x=w/2,y=h/2;
      art+=`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${grey}"/>`;
      line(x-r,y,x+r,y,grey);line(x,y-r,x,y+r,grey);
      line(x+i*r,y,x+i*r,y-q*r,copper);line(x,y-q*r,x+i*r,y-q*r,copper);
      line(x,y,x+i*r,y-q*r,navy,2.5);dot(x+i*r,y-q*r,5,copper);
      label(x+r+9,y+4,'I');label(x,y-r-3,'Q');
    }else{
      const [min,max]=model.range;
      const X=x=>36+x*(w-47), Y=y=>h-19-(y-min)/(max-min)*(h-33);
      for(const v of [min,(min+max)/2,max]) {
        line(X(0),Y(v),X(1),Y(v),v===0?grey:'#ced8de');
        label(16,Y(v)+4,fixed(v,1),grey);
      }
      if(model.bars){
        for(let k=0;k<=60;k+=10)label(X(k/60),h-2,k,grey);
        for(const k of model.labels){
          const x=X(k/60), y=Y(model.bars[k]),color=k===50?copper:navy;
          line(x,Y(0),x,y,color,3);dot(x,y,4,color);label(x,y-10,k,color);
        }
      }
      model.lines?.forEach((arr,n)=>{
        const points=arr.map((v,i)=>X(i/(arr.length-1))+','+Y(v)).join(' ');
        art+=`<polyline fill="none" points="${points}" stroke="${n===model.lines.length-1?navy:grey}" stroke-width="2"/>`;
      });
      model.dots?.forEach((v,i)=>dot(X(i*(model.dotStep||1/(model.dots.length-1))),Y(v),3,navy));
      if(model.mark)dot(X(model.mark[0]),Y(model.mark[1]),5,copper);
    }
    svg.innerHTML=art;
  }

  // 一个片段地址对应一个独立自评。切换后让公共模块按新 article.id 绑定反馈按钮。
  let activeModel;
  function openStep(move=false){
    const idx=Math.max(0,chapters.findIndex(c=>c.id===location.hash.slice(1)));
    const c=chapters[idx], [name,unit,min,max,step,initial]=c.input;
    const next=chapters[idx+1],source=c.source||mit;
    document.title=c.title+' · 信号处理数学路线';
    menu.querySelector('span').textContent=ord(idx)+' / 10';
    menu.querySelectorAll('a').forEach((el,i)=>i===idx?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
    if(small.matches)menu.open=false;
    article.id=c.id;
    article.innerHTML=`
      <p class="series">第 ${ord(idx)} 步　/　${c.title}</p>
      <h1 tabindex="-1">${c.question}</h1>
      <p>${c.scene}</p>
      <section class="bench" aria-label="教学模拟">
        <label for="dial" class="adjust">${name}<output for="dial"></output></label>
        <input type="range" id="dial" min="${min}" max="${max}" step="${step}" value="${settings.get(c.id)??initial}">
        <div class="ruler"><span>${min} ${unit}</span><span>${max} ${unit}</span></div>
        <figure><svg id="trace" aria-hidden="true"></svg><figcaption><span></span><button type="button">恢复初值 ↺</button></figcaption></figure>
        <p class="result" aria-live="polite"></p><p class="interpret"></p>
      </section>
      <section class="method"><h2>怎么算出来的</h2><p>${c.idea}</p><p class="formula">${c.formula}</p></section>
      <section><h2>写进单片机程序</h2><p>${c.mcu}</p></section>
      <details class="check"><summary>自测　${c.check[0]}</summary><p>${c.check[1]}</p></details>
      <nav class="jump"><a href="${c.more[1]}">${c.more[0]} ↗</a>
        ${next?`<a href="#${next.id}">下一步 · ${next.title} →</a>`:'<a href="./">回到信号实验室 →</a>'}
      </nav>
      <p class="sources">教学模型，数据均为模拟　<a href="${source[1]}">参考 · ${source[0]} ↗</a></p>`;
    const dial=article.querySelector('#dial');
    function update(){
      const v=dial.valueAsNumber;
      settings.set(c.id,v);
      activeModel=c.calc(v);
      article.querySelector('output').textContent=v+' '+unit;
      article.querySelector('figcaption span').textContent=activeModel.legend;
      article.querySelector('.result').textContent=activeModel.result;
      article.querySelector('.interpret').textContent=activeModel.explain;
      draw(activeModel);
    }
    dial.oninput=update;
    article.querySelector('.bench button').onclick=()=>{dial.value=initial;update()};
    update();
    if(move){
      window.scrollTo(0,0);
      article.querySelector('h1').focus({preventScroll:true});
      document.dispatchEvent(new Event('learning-topic-change'));
    }
  }
  openStep();
  addEventListener('hashchange',()=>openStep(true));
  addEventListener('resize',()=>draw(activeModel));
})();
