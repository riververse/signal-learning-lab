/* 第 5 周。标定和核验分开计算，所有输入均为可复跑的合成样本。
 * 前两节从码值恢复电压，再把同一套留点方法用到两路信号和温度。 */
(()=>{
  'use strict';
  const lessons=(window.RiverLessons ||= {});
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const round=(x,d=4)=>Number(x.toFixed(d));
  const signed=(x,d=4)=>(round(x,d)>0?'+':'')+round(x,d);
  const range=(key,label,unit,min,max,step,value)=>({key,label,unit,min,max,step,value});
  const mode=(key,label,options,value=0)=>({key,label,options,value});
  const number=(label,answer,unit,why,tol=0)=>({label,answer,unit,why,tol});
  const select=(label,options,index,why)=>({label,options,answer:options[index],why});

  lessons['5-1']={
    dayBrief: {
      scene: "给数字电压表标定时，输入 0 mV 读到 10 码，输入 50 mV 读到 110 码。用两端确定换算直线，另存 60 码对应的 25 mV 作检查。",
      answer: "不能。电压升到转换器量程上限后，继续升高仍输出同一个最大码值。仅凭顶格读数无法分辨输入超出了多少。",
      expected: "一条有效的换算直线须同时通过两个标定点。再输入未参与建模的 60 码，检查换算电压与 25 mV 相差多少。",
      reason: "两端相差 100 码、50 mV，每增加 1 码对应 0.5 mV。10 码对应 0 mV，所以偏置为 −5 mV。60 码换算为 30 − 5 = 25 mV，误差为 0 mV。",
      verify: "只把中点参考值的变化调到 +1 mV。参考值变成 26 mV，端点确定的直线仍报 25 mV，预测减参考得到 −1 mV。"
    },
    skill:'calibration-rank',name:'辨认独立标定条件',
    question:'重复测同一个电压能求出增益和偏置吗？',
    scene:'第 4 周从输入电压算数字码。现在反过来，给电压表写换算公式。合成记录中，10、60、110 码分别对应 0、25、50 mV。先封存中间一行，用首尾两行建模。',
    goal:'从两列输入判断参数能否唯一求出，再用未参与拟合的参考电压验算。',
    recall:'电压还在升高，数字码却已经顶格。同一码值还能唯一对应一个输入电压吗？',
    prediction:'仅有 (10 码, 0 mV) 与 (110 码, 50 mV)，把中间行完全遮住。能同时穿过两端的直线有多少条？',
    options:['只有一条','有许多条','一条也没有'],
    controls:[
      range('lo','第一行读数','码',5,60,5,10),
      range('hi','末行读数','码',60,115,5,110),
      mode('same','首尾参考电压',['0 和 50 mV','均为 25 mV']),
      range('drift','中点参考值相对 25 mV 的变化','mV',-3,3,0.5,0)
    ],
    fault:{lo:60,hi:60,same:1,drift:0},
    run({lo,hi,same,drift}){
      const span=hi-lo,a=same?25:0,b=same?25:50,mid=(lo+hi)/2;
      const k=span?(b-a)/span:0,offset=span?a-k*lo:25;
      // 退化时画出两条穿过观测均值的候选线，避免把某个最小二乘解当作唯一解。
      const codes=[0,lo,mid,hi,120],refs=[null,a,25+drift,b,null];
      const fit=codes.map(x=>round(x*k+offset));
      const alt=codes.map(x=>round(0.5*(x-mid)+25));
      const roles=['延长线','拟合甲','留出','拟合乙','延长线'];
      const rows=codes.map((x,i)=>[x,roles[i],'['+x+', 1]',refs[i]??'—',fit[i],...(span?[]:[alt[i]])]);
      const lines=[{label:'参考电压',values:refs},{label:span?'拟合直线':'候选甲',values:fit}];
      if(!span)lines.push({label:'候选乙',values:alt});
      return {
        columns:['读数 / 码','用途','矩阵行','参考 / mV',span?'预测 / mV':'甲 / mV',...(span?[]:['乙 / mV'])],
        rows,lines,unit:'mV',mark:span?2:3,
        verdict:span?
          `增益 ${round(k,6)} mV/码，偏置 ${round(offset)} mV。留出的 ${mid} 码预测为 ${fit[2]} mV，误差 ${signed(fit[2]-refs[2])} mV。`:
          (same?'两行完全重复，满足它们的参数有无穷多组。':'同为 60 码却分别要求 0 和 50 mV，没有精确解。')+' 这次留出的点也在 60 码，不能检查其他位置。',
        explain:span?
          `把末行减去首行，常数项抵消。斜率为 (${b}−${a}) ÷ (${hi}−${lo})，再用 ${a}−斜率×${lo} 求偏置。两端点之间走一半，预测也走一半。现在才打开中间行，参考为 ${refs[2]} mV。两侧延长线仅用来观察斜率。`:
          `末行减首行得到 0×增益＝${b-a}。取 y＝25 与 y＝0.5x−5，两条线在 60 码都报 25 mV，在 120 码却报 25、55 mV。${same?'重复采样没约束斜率。':'两条线的残差平方和相同，但都无法穿过全部拟合点。先排查量程与通道。'}`
      };
    },
    terms:[['设计矩阵','把每个未知系数前面的乘数排成一行，所有行叠起来。','读数 10 码写作 [10, 1]，分别乘以 0.5 mV/码和 −5 mV，相加为 0 mV。','把 [10, 1] 复制十次，行数增加，独立方向仍然只有一个。'],
      ['满列秩','各列提供彼此不能替代的信息。这里要有两个独立条件，才能分开两个系数。','[10, 1] 和 [110, 1] 相减得到 [100, 0]，单独约束增益。','读数只差 1 码虽可算出斜率，1 码的误差却足以严重改变结果。']],
    principle:'x 是读数（码），y 是参考电压（mV）。在未削顶的线性区，斜率 k 的单位是 mV/码，截距 b 的单位是 mV。每行 y＝kx＋b，相当于 [x, 1] 与 [k, b] 相乘。若两行的读数差 Δx 非零，k＝Δy/Δx，b＝y₁−kx₁。若 Δx＝0，要再看 Δy，区分约束重复和约束冲突。用端点拟合后，预测与参考的差才是留出误差。',
    code:`# x 为码值，y 为 mV。先检查两行是否能区分斜率与截距。
(x1, y1), (x2, y2) = (10, 0), (110, 50)
x_test, y_test = 60, 25
if x2 == x1:
    raise ValueError("重复条件" if y2 == y1 else "参考冲突")
k = (y2 - y1) / (x2 - x1)
b = y1 - k * x1
error = k * x_test + b - y_test
print(k, b, error)`,
    trap:'相同输入上的噪声会让数字码有微小差异。不要把这种抖动当成跨量程标定，应该主动改变参考电压。',
    practice:'把两个读数都拖到 60 码，再切换首尾参考电压。分别指出是约束重复还是参考冲突。最后恢复端点，只改中点参考值，检查参数会不会跟着变。',
    next:'第 5 周第 2 课仍先锁定拟合点。用一组新读数比较不同模型的最大误差，全程保留 mV。',
    variant(track,n){
      const x=12+2*n,y=3+n%7,s=10+5*(n%4),k=[1,2,0.5,1.5][n%4];
      const ref=y+k*s+[-1,1,0,2,-2][n%5],mid=x+s;
      if(track==='theory')return {
        prompt:`校准源给出 (${x} 码, ${y} mV) 与 (${x+2*s} 码, ${y+2*s*k} mV)。只用这两点建直线。另留 ${mid} 码，参考 ${ref} mV。计算中点预测与预测减参考的误差。`,
        fields:[number('中点预测',y+s*k,'mV','检查读数是否恰好在两个端点正中，以及起点是否为零。'),
          number('带符号误差',round(y+s*k-ref),'mV','保留方向，先写预测值，再减去封存的参考值。')],
        hint:'先算留出读数占端点间距的几分之几，再把这个比例用在电压差上。',
        steps:[`横向从 ${x} 走到 ${mid}，占总跨度 ${2*s} 码的一半。`,`电压从 ${y} mV 增加 ${s*k} mV，预测 ${y+s*k} mV。`,`误差 ${y+s*k}−${ref}＝${signed(y+s*k-ref)} mV。`],
        remedial:'在 10 和 30 mV 之间画一条线，把一半处的电压写在图上。若参考为 21 mV，判断误差符号。'
      };
      const type=n%3,x2=type===2?x+s:x,y2=type===0?y:y+s;
      return {
        prompt:`夹具重复标定，已有 (${x} 码, ${y} mV)、(${x2} 码, ${y2} mV)。按精确直线 y＝kx＋b，判断单凭这两行能得到什么。`,
        fields:[select('精确解',['不唯一','无解','唯一'],type,'先判断两次横坐标的差是否为零，再查参考值。'),
          select('判据',['两行给出同一约束','同一码要求两个不同电压','两行相减能单独解出斜率'],type,'重复测量、矛盾记录和独立约束应分别处理。')],
        hint:'把两个等式相减，截距会消失。看斜率前的乘数。',
        steps:[`读数差 ${x2-x} 码，参考差 ${y2-y} mV。`,`两行相减为 ${x2-x}×k＝${y2-y}。`,['只能得到一条约束，增加一个不同电压且能分辨的读数。','零乘任何有限数均为零，先查饱和或记录错配。','斜率为 1 mV/码，截距为 '+(y-x)+' mV。'][type]],
        remedial:'把一次读数写成 [x, 1]，原样抄一行再做减法。试着只改右侧参考值，检查等式是否还能成立。'
      };
    }
  };
  // 所有候选模型只使用偶数序号的六个点。改动其中一次读数时，留出的五个参考电压保持不动。
  function compareFits(bias){
    const voltage=x=>0.5*x+0.001*x*x;
    const xs=seq(6,i=>20*i),ys=xs.map(x=>voltage(x)+(x===40?bias:0));
    const mean=ys.reduce((s,v)=>s+v,0)/ys.length;
    const k=xs.reduce((s,x,i)=>s+(x-50)*(ys[i]-mean),0)/xs.reduce((s,x)=>s+(x-50)**2,0);
    const b=mean-50*k;
    const samples=seq(5,i=>{
      const x=10+20*i,ref=voltage(x);
      return [x,ref,k*x+b,(ys[i]+ys[i+1])/2].map(x=>round(x,6));
    });
    return {k,b,samples};
  }
  const peak=data=>Math.max(...data.map(Math.abs));
  const worstIndex=data=>data.findIndex(e=>Math.abs(e)===peak(data));
  lessons['5-2']={
    dayBrief: {
      scene: "电压表的换算曲线略有弯曲。把读数记作 x，单位为码，参考电压为 (0.5x + 0.001x²) mV。从 0 到 100 码，每隔 20 码取一点建模，区间中点留作验证。",
      answer: "不能。用中点调整直线后，中点误差只能说明直线对已知数据的贴合程度。应另外保留未参与拟合的读数检验预测。",
      expected: "用 10、30、50、70、90 码分别检查直线和分段插值。每种方法都取五个误差的绝对值，最大值不超过 0.2 mV 才合格。",
      reason: "50 码正好在两表项之间，插值得 (21.6 + 33.6) ÷ 2 = 27.6 mV，比参考高 0.1 mV。五点插值误差相同，直线在 50 码偏差最大，约 +1.1667 mV。",
      verify: "只将 40 码的记录偏差调为 +1 mV。30 码和 50 码的插值都取该表项的一半，两处误差均由 +0.1 增至 +0.6 mV，首先在 30 码超限。"
    },
    skill:'holdout-residual',name:'按独立残差选模型',
    question:'拟合误差最小，独立验证也最好吗？',
    scene:'同一电压表的响应略有弯曲。读数 x 从 0 到 100 码，每 10 码有一个参考电压 y＝0.5x＋0.001x² mV。0、20、40、60、80、100 码用来建模，其余五点锁起来，只作最后比较。',
    goal:'用相同的五个留出点比较两种换算方式，保留符号，按最大绝对误差验收。',
    recall:'如果把昨天的中点也用来调直线，还能用它的残差判断新读数是否可靠吗？',
    prediction:'参考电压都准确记录时，一条最小二乘直线与一张分段表，谁在五个留出点上的最坏偏差更小？',
    options:['最小二乘直线','分段线性插值','一样大'],
    controls:[mode('method','本轮验收',['最小二乘直线','分段线性插值'],1),
      range('bias','拟合点 40 码的记录偏差','mV',-5,5,0.5,0),
      range('limit','最大允许绝对误差','mV',0,3,0.1,0.2)],
    fault:{method:1,bias:5},
    run({method,bias,limit}){
      const {k,b,samples}=compareFits(bias);
      const residuals=[0,1].map(j=>samples.map(row=>round(row[j+2]-row[1],6)));
      const selected=residuals[method],names=['直线','插值'],peaks=residuals.map(peak);
      const fail=selected.findIndex(e=>Math.abs(e)>limit+1e-9),worst=worstIndex(selected);
      const rows=samples.map(([x,y,l,t],i)=>[x,y,round(l),round(t),round(residuals[0][i]),round(residuals[1][i])]);
      return {
        columns:['码','参考 / mV','直线 / mV','插值 / mV','直线误差 / mV','插值误差 / mV'],rows,
        lines:[method,1-method].map(i=>({label:names[i]+'误差',values:residuals[i]}))
          .concat([{label:'容许上限',values:seq(5,()=>limit)},{label:'容许下限',values:seq(5,()=>-limit)}]),
        mark:fail<0?worst:fail,unit:'mV',
        verdict:`直线最坏 ${round(peaks[0])} mV，插值最坏 ${round(peaks[1])} mV。本轮${names[method]}${fail<0?'全部留出点通过':'首次越限在 '+rows[fail][0]+' 码'}，判据为 |误差| ≤ ${limit} mV。`,
        explain:`40 码记录为 ${round(21.6+bias)} mV。直线斜率为 ${round(k,6)} mV/码，截距为 ${round(b)} mV。在 50 码处，直线报 ${rows[2][2]} mV，插值取相邻两项的平均 (${round(21.6+bias)}＋33.6)÷2＝${rows[2][3]} mV。减去 27.5 mV 后，本轮${names[method]}的残差是 ${signed(selected[2])} mV。坏表项会牵动相邻区间，直线拟合会让影响分布到其他位置。`
      };
    },
    terms:[['最小二乘','在选定模型中，让拟合点上所有误差的平方之和最小。','两项残差为 +2、−2 mV，平方和为 8 mV²。','平方和最小并不保证留出点上每一项都小于 1 mV。'],
      ['分段线性插值','在相邻两个表项之间，按读数走过的比例估计电压。','20 码为 10.4 mV，40 码为 21.6 mV，25 码走了四分之一段。','直接取两端平均，只适用于正中间的读数。']],
    principle:'用 x（码）和 y（mV）拟合直线。记去均值后的读数和电压为 u、v。让 Σ(v−ku)² 对斜率 k 的导数为零，得 k＝Σuv/Σu²，分母必须大于零。截距 b＝电压均值−k×读数均值。插值则在有序的左右结点之间用比例 r＝(x−x左)/(x右−x左)，范围 0～1。残差 e＝预测−参考，验收用 max |e|，只统计锁定的五行。换模型后还应另外准备未用于选型的测试点。',
    code:`import numpy as np
x = np.arange(0, 101, 20)
y = 0.5*x + 0.001*x*x
y[x == 40] += 0.0  # 改成 5.0 注入记录偏差
k, b = np.linalg.lstsq(np.c_[x, np.ones_like(x)], y, rcond=None)[0]
v = np.arange(10, 100, 20)
ref = 0.5*v + 0.001*v*v
for pred in (k*v+b, np.interp(v,x,y)):
    print(pred-ref, np.max(np.abs(pred-ref)))`,
    trap:'查表节点上插值误差天然为零，只说明能读回表中记录。用这些点做验收，会漏掉表项本身的偏差。',
    practice:'保持 0.2 mV 门槛，分别验收直线和插值。让 40 码多记 5 mV，再尝试 2.2 mV 的门槛，找出谁先超限。',
    next:'第 5 周第 3 课将码值分组改为角度分组，拟合角与验证角错开。采点时先定分组，再计算偏置。',
    variant(track,n){
      if(track==='theory'){
        const a=20+n*10,left=9+n*3,dx=[5,10,15][n%3],v=left+dx*0.6,ref=round(v+[1,-2,0.5,-1][n%4]);
        return {
          prompt:`表项为 (${a} 码, ${left} mV)、(${a+20} 码, ${left+12} mV)。留出的 ${a+dx} 码参考为 ${ref} mV。用分段直线插值，误差按预测减参考。`,
          fields:[number('插值预测',v,'mV','先减掉左端码值再除以整段长度。'),number('带符号误差',round(v-ref),'mV','检查是高报还是低报，勿先取绝对值。')],
          hint:'从左端起，走过多少码，就取得相应比例的电压增量。',
          steps:[`落点占整段 ${dx}÷20＝${dx/20}。`,`在 ${left} mV 上增加 ${dx/20}×12 mV，得 ${v} mV。`,`残差 ${v}−${ref}＝${signed(v-ref)} mV。`],
          remedial:'用 0、20 码对应 0、8 mV 的表，先找半段，再找四分之一段。'
        };
      }
      const scale=n+1,a=[2,-3,1].map(v=>v*scale),b=[1,-1,n%2?4:2].map(v=>v*scale);
      const limit=[2,3,1,4][n%4]*scale,pass=(peak(a)<=limit?1:0)+(peak(b)<=limit?2:0);
      return {
        prompt:`两方案拟合点的最大偏差分别为 ${scale}、0 mV。三处未参与建模的残差依次是甲 [${a}]、乙 [${b}] mV。仅看留出点，各处绝对误差均不得超过 ${limit} mV。`,
        fields:[number('甲最坏偏差',peak(a),'mV','把负偏差也取绝对值。'),number('乙最坏偏差',peak(b),'mV','不把建表节点算入留出集。'),
          select('通过的方案',['都不过','仅甲','仅乙','两者都过'],pass,'逐个与上限比较，恰好等于上限也算通过。')],
        hint:'只比较建模完才打开的三行。某一处超限就不能通过。',
        steps:[`甲的绝对值为 ${a.map(Math.abs).join('、')} mV。`,`乙的绝对值为 ${b.map(Math.abs).join('、')} mV。`,`分别取最大值得 ${peak(a)}、${peak(b)} mV，再与 ${limit} mV 比较。`],
        remedial:'试算 +3、−3 mV 的平均值和最大绝对值，判断哪个可以用于逐点验收。'
      };
    }
  };
  const rad=Math.PI/180;
  const wrap=degrees=>((degrees%360)+360)%360;
  const bearing=(x,y)=>wrap(Math.atan2(y,x)/rad);
  // 半圈只有大小，没有唯一方向。界面和报告必须保留这种不确定性。
  function shortest(d){
    const z=wrap(d);
    return Math.abs(z-180)<1e-9?null:z>180?z-360:z;
  }
  const fixture={bx:0.1,by:-0.05,ax:1.1,ay:0.9};
  function sample(angle,p,phase=0){
    return [p.ax*Math.cos(angle*rad)+p.bx,p.ay*Math.sin((angle+phase)*rad)+p.by];
  }
  function estimate(p){
    const training=seq(12,i=>sample(30*i,p));
    const bounds=j=>{
      const xs=training.map(row=>row[j]),lo=Math.min(...xs),hi=Math.max(...xs);
      return [(lo+hi)/2,(hi-lo)/2];
    };
    const [bx,ax]=bounds(0),[by,ay]=bounds(1);
    return {bx,by,ax,ay};
  }
  const locked=estimate(fixture);
  // 本课输入限定每路幅度至少 0.7，偏置不超过 0.3；投影不会同时为零。
  function observe(angle,p,params,phase=0){
    const [x,y]=sample(angle,p,phase);
    const X=(x-params.bx)/params.ax,Y=(y-params.by)/params.ay;
    const raw=bearing(x,y),fixed=bearing(X,Y);
    return {x,y,X,Y,raw:round(wrap(round(raw))),fixed:round(wrap(round(fixed))),
      rawErr:round(shortest(raw-angle)),err:round(shortest(fixed-angle))};
  }
  lessons['5-3']={
    dayBrief: {
      scene: "转台每转 30° 采一次编码器信号，整圈共 12 点。以额定幅度为 1，余弦路幅度 1.1、偏置 0.1，正弦路幅度 0.9、偏置 −0.05，两路正交且无噪声。",
      answer: "不能。只转 0° 到 90°，看不到余弦路在 180° 的最低值，也看不到正弦路在 270° 的最低值。用这段数据估计中心和幅度都会偏。",
      expected: "用整圈数据校正两路信号，先检查 0° 和 90° 是否分别指向横轴和纵轴，再用未参与标定的 45° 检查两路比例。",
      reason: "余弦路极值为 −1 和 1.2，中点为 0.1，极差的一半为 1.1。两路各减偏置再除以幅度，45° 时坐标约为 (0.7071, 0.7071)，合成角误差为 0°。",
      verify: "只把校正步骤改成「只去偏置」。两路幅度仍相差 0.2，45° 时坐标约为 (0.7778, 0.6364)，合成角仅 39.2894°，比参考低约 5.7106°。"
    },
    skill:'sincos-calibration',name:'双通道增益与偏置',
    question:'两路正余弦为什么画成了偏心椭圆？',
    scene:'让编码器随转台每转 30° 记一对读数，共 12 个点。横路测余弦，纵路测正弦，两列都以额定幅度为 1。理想的指针在 180° 向左，此时实际读到了 (−1, −0.05)。',
    goal:'用整圈极值确定四个参数，恢复坐标，并通过方向角检查校正效果。',
    recall:'如果只截取第一象限，能否确认每一路的最高值和最低值都已经出现？',
    prediction:'原始两路幅度为 1.1 和 0.9，偏置为 0.1 和 −0.05。两路正交，无噪声。用整圈极值做完整校正，参考角为 45° 时，求得的方向会怎样？',
    options:['小于 45°','正好 45°','大于 45°'],
    controls:[
      range('bx','横路偏置','标幺',-0.3,0.3,0.05,0.1),range('by','纵路偏置','标幺',-0.3,0.3,0.05,-0.05),
      range('ax','横路幅度','标幺',0.7,1.3,0.05,1.1),range('ay','纵路幅度','标幺',0.7,1.3,0.05,0.9),
      mode('partial','校正步骤',['完整校正','只去偏置'])
    ],
    fault:{partial:1,ax:1.1,ay:0.9},
    run(p){
      const c=estimate(p),applied=p.partial?{...c,ax:1,ay:1}:c;
      const data=seq(12,i=>observe(i*30,p,applied));
      const before=data.map(r=>r.rawErr),after=data.map(r=>r.err);
      const at45=observe(45,p,applied),q=data[6];
      return {
        columns:['角度 / °','横路 x','纵路 y','校正 X','校正 Y','原角 / °','校正角 / °','残差 / °'],
        rows:data.map((r,i)=>[i*30,round(r.x),round(r.y),round(r.X),round(r.Y),r.raw,r.fixed,r.err]),
        lines:[{label:'原角误差',values:before},{label:'处理后误差',values:after}],unit:'°',
        mark:peak(after)?worstIndex(after):worstIndex(before),
        verdict:`12 个拟合角上的最大绝对误差由 ${peak(before)}° 变为 ${peak(after)}°。另取未参与拟合的 45°，校正点 (${round(at45.X)}, ${round(at45.Y)}) 指向 ${at45.fixed}°。`,
        explain:`横路极值 ${round(c.bx-c.ax)}、${round(c.bx+c.ax)}，中点 ${round(c.bx)}，半极差 ${round(c.ax)}。纵路中点 ${round(c.by)}，半极差 ${round(c.ay)}。在 180° 时，(${round(q.x)}, ${round(q.y)}) 变成 (${round(q.X)}, ${round(q.Y)})。${p.partial?'只去中心后，横纵的幅度比仍为 '+round(c.ax/c.ay)+'。':'再分别除以半极差，两个方向都恢复为单位幅度。'}`
      };
    },
    terms:[['标幺值','把读数除以共同的标尺，去掉物理单位。','以 2 V 为标尺，2.2 V 写作 1.1 标幺。','标幺值可以超过 1，不能据此断定已经削顶。'],
      ['半极差','整圈最大读数与最小读数之差的一半。','一路为 −1 V 到 1.2 V，幅度为 1.1 V。','少扫了一段或削顶时，半极差会低估真实幅度。']],
    principle:'θ 是从正横轴逆时针量的一圈角度，范围 0° 到不足 360°。横路 x＝aₓ cos θ＋bₓ，纵路 y＝aᵧ sin θ＋bᵧ。a 是正幅度，b 是偏置，均以额定幅度为 1。取齐极值后，上下端点为 b±a，相加除以二得 b，相减除以二得 a。先平移再缩放，X＝(x−bₓ)/aₓ，Y＝(y−bᵧ)/aᵧ。atan2(Y, X) 用两个符号保留象限，输出弧度，再乘 180/π。若两路相位关系已经改变，逐路缩放不能恢复全部误差。',
    code:`from math import atan2, degrees, radians, cos, sin
angles = [radians(a) for a in range(0, 360, 30)]
xs = [1.1*cos(t)+0.1 for t in angles]
ys = [0.9*sin(t)-0.05 for t in angles]
x, y = xs[6], ys[6]  # 180° 位置
def normalize(z, lo, hi):
    if hi <= lo:
        raise ValueError("缺少有效跨度")
    return (2*z-hi-lo)/(hi-lo)
X = normalize(x, min(xs), max(xs))
Y = normalize(y, min(ys), max(ys))
if X == Y == 0:
    raise ValueError("零向量无方向")
angle = degrees(atan2(Y, X)) % 360
print(X, Y, angle)`,
    trap:'0°、90° 两处角度正确，不足以说明中间方向也正确。两个轴即使比例不同，坐标轴上的点仍然沿轴。',
    practice:'固定两路偏置，切到只去偏置并拉大横路幅度。对照 0°、30°、45°，再做完整校正。把求出的四个参数写下，注明是否覆盖所有极值。',
    next:'第 5 周第 4 课使用本课初始样本锁定的参数，改用 15° 起每隔 30° 的验证角。不要用验证集重新定中心。',
    variant(track,n){
      const bx=round(0.02*(1+n%11)),by=round(-0.03*(1+n%5)),ax=round(1.2+0.01*(n%20)),ay=round(0.8-0.01*(n%11));
      const X=[0.6,-0.8,-0.6,0.8][n%4],Y=[0.8,0.6,-0.8,-0.6][n%4];
      const x=round(bx+ax*X),y=round(by+ay*Y);
      if(track==='theory')return {
        prompt:`一对新样本 (${x}, ${y})。横、纵偏置分别为 ${bx}、${by}，幅度分别为 ${ax}、${ay}，均为标幺值。求归一化坐标。已知 atan(4/3)≈53.13°，atan(3/4)≈36.87°，按 [0°, 360°) 写出方向角，保留两位小数。`,
        fields:[number('校正横坐标',X,'无量纲','先减横路偏置，再除横路幅度。',0.001),
          number('校正纵坐标',Y,'无量纲','减去负的纵路偏置相当于加回其绝对值。',0.001),
          number('方向角',round(bearing(X,Y),2),'°','先用横纵符号判断象限，最后用纵坐标除以横坐标的比值确定锐角。',0.01)],
        hint:'先把椭圆中心挪回原点。两个轴的缩放倍数不同。',
        steps:[`X＝(${x}−${bx})÷${ax}＝${X}。`,`Y＝(${y}−(${by}))÷${ay}＝${Y}。`,`atan2(${Y}, ${X}) 换成一圈内角度为 ${round(bearing(X,Y),2)}°。`],
        remedial:'只画出点 (−1, 1)，判断它应落在哪个象限。检查仅使用 atan(y/x) 会不会丢失方向。'
      };
      const type=n%3,lo=round(bx-ax),hi=round(bx+ax),yl=type===1?by:round(by-ay),yh=type===1?by:round(by+ay);
      return {
        prompt:`横路极值 [${lo}, ${hi}]，纵路极值 [${yl}, ${yh}]，单位均为标幺。收到 (${type===2?x:bx}, ${type===2?y:by})。假定读数无噪声，先检查标定幅度，再判断校正向量能否提供方向。`,
        fields:[number('横路幅度',ax,'无量纲','先用最大值减最小值，再取一半。',0.001),
          select('本次判定',['拒绝，向量为零','拒绝，标定跨度为零','可以求角'],type,'先查标定分母，再查本次校正向量是否落在原点。'),
          select('支撑证据',['原始点恰好等于两路中点，两个幅度均有效','纵路极值相同','幅度均有效且点偏离中心'],type,'区分零幅度与零坐标。')],
        hint:'极值描述整组输入。把本次原始点与各路中心相减后，才知道方向是否存在。',
        steps:[`横路中点 ${bx}、幅度 ${ax}。`,`纵路中点 ${by}、幅度 ${type===1?0:ay}。`,['两路减中心后都为零，方向不确定。','纵路幅度为零，禁止继续做除法。',`校正后为 (${X}, ${Y})，可恢复方向。`][type]],
        remedial:'试着区分纵路始终为 0 V 与转到 0° 时纵路偶尔为 0 V。哪个情况可以由其他角度的数据恢复幅度？'
      };
    }
  };
  const holdout=seq(12,i=>15+30*i);
  const phaseRows=phase=>holdout.map(t=>observe(t,fixture,locked,phase));
  const peaksAt=(errors,angles)=>angles.filter((_,i)=>Math.abs(errors[i])===peak(errors)).map(t=>t+'°').join('、');
  lessons['5-4']={
    dayBrief: {
      scene: "转台从 15° 起每隔 30° 验证一次编码器。固定两路偏置和幅度校正参数，横路按参考角取余弦，纵路提前 3° 取正弦，检验角度误差是否随位置改变。",
      answer: "减偏置把椭圆中心移到原点，除幅度把两个方向的尺度调成一致。四个参数只描述两路各自的中心和尺度，没有记录两路采样时差。",
      expected: "将校正角减去参考角得到残差。要求 12 个验证角的残差绝对值都不超过 3°，再比较不同位置能否共用同一个补偿角。",
      reason: "纵路提前只改变纵坐标。参考角 15° 时合成角为 17.7404°，误差 +2.7404°，到 75° 时仅偏 +0.1791°。最大绝对误差为 2.8526°，出现在 165° 和 345°。",
      verify: "只把纵路相位偏差从 3° 调到 0°。两路重新按相同参考角取值，12 个验证点的残差都回到 0°，可与提前 3° 的曲线逐点对比。"
    },
    skill:'quadrature-validation',name:'分辨两路相位偏差',
    question:'分别校正两路后，为什么还有周期误差？',
    scene:'固定昨天按整圈极值算出的参数。横、纵偏置为 0.1、−0.05，幅度为 1.1、0.9。独立验证角从 15° 开始，每隔 30° 一点。只让纵路对角度的响应提前或落后，横路保持不变。',
    goal:'比较正交与错相两条残差曲线，检验逐路校正的前提，并判定能否统一减一个角度。',
    recall:'去偏置、除幅度分别改变了图形的什么性质？两路读到的若不是同一时刻，昨天的四个参数包含这个信息吗？',
    prediction:'纵路提前 3°，横路时刻正确。15°、45° 和 75° 三处的校正角误差会一样吗？',
    options:['都为 +3°','都为 0°','随角度变化'],
    controls:[range('phase','纵路相位偏差','°',-8,8,0.5,3),range('limit','允许残差绝对值','°',0,8,0.1,3)],
    fault:{phase:6},
    run({phase,limit}){
      const records=phaseRows(phase),baseline=phaseRows(0).map(r=>r.err);
      const residuals=records.map(r=>r.err),bad=residuals.findIndex(e=>Math.abs(e)>limit+1e-8);
      const lead=records[0],worst=peak(residuals);
      return {
        columns:['验证角 / °','纵路角 / °','横坐标','纵坐标','校正角 / °','正交残差 / °','本轮残差 / °'],
        rows:records.map((r,i)=>[holdout[i],holdout[i]+phase,round(r.X),round(r.Y),r.fixed,baseline[i],r.err]),
        lines:[{label:'正交',values:baseline},{label:'本轮',values:residuals},
          {label:'上限',values:holdout.map(()=>limit)},{label:'下限',values:holdout.map(()=>-limit)}],
        unit:'°',mark:bad>=0?bad:worstIndex(residuals),
        verdict:`纵路相差 ${phase}°，最大绝对残差 ${worst}°（${worst?peaksAt(residuals,holdout):'全部验证点'}）。${bad<0?'这 12 点都在 ±'+limit+'° 内。':'第一个超过 ±'+limit+'° 的位置是 '+holdout[bad]+'°。'}`,
        explain:`参考角 15° 时，用 cos(15°) 与 sin(${15+phase}°) 合成向量 (${round(lead.X)}, ${round(lead.Y)})，得到 ${lead.fixed}°。到 75° 处残差为 ${signed(records[2].err)}°。${phase?'纵路变化在接近纵轴时更多地改变向量长度，不能把纵路偏差整段从合成角减掉。':'两路使用同一个参考角，去掉增益和偏置后恢复了单位圆。'}`
      };
    },
    terms:[['正交','这里指两路基波在一个周期里恰好错开四分之一圈。','周期为 4 ms 的两路同频正弦波，相差四分之一周期就是 1 ms。','两路都在 −1 到 1 之间，并不能说明它们相位正好相差 90°。'],
      ['周期残差','随转轴位置反复出现的有方向偏差。','相隔 180° 的两个方向都多报 0.5°，下一圈同处再现。','仅凭残差重复无法断定是安装误差，同步采样偏差也可能有类似现象。']],
    principle:'令 θ 为同一时刻的参考角，δ 为纵路额外偏移，两者单位均为度，演示中 |δ|≤8°。归一化后 X＝cos θ，Y＝sin(θ＋δ)＝sin θ cos δ＋cos θ sin δ。第二项把横路的分量带到了纵路，单独改变纵路增益不能去掉它。若独立测得稳定 δ，且 cos δ 远离零，可试 (Y−X sin δ)/cos δ 还原正弦，再用新角度检验。若 δ 随转速变化，应另查两路采样时差。',
    code:`from math import radians, sin, cos, atan2, degrees
def residual(theta, phase):
    X = cos(radians(theta))
    Y = sin(radians(theta+phase))
    return (degrees(atan2(Y, X))-theta+180)%360-180
for theta in range(15, 360, 30):
    print(theta, residual(theta, 0), residual(theta, 3))`,
    trap:'固定角偏差会把整体指向一起转动。这里只改变一条坐标，统一减角可能让原本误差很小的点反而越限。',
    practice:'先固定门槛，从 +3° 切到 −3°。记录两个最大误差位置。若怀疑两路采样错开，说明下一轮为什么还要改变转速。',
    next:'把相位偏移和参考角保留为条件列。第 5 周第 5 课换成温度探头时，需要记录的是有效输入范围；周末再回到这组错相残差。',
    variant(track,n){
      const shift=(1+n%10)*(n%2?-1:1),radians=shift*rad;
      if(track==='theory'){
        const x=n%3===2?-1:1,theta=x>0?0:180,Y=round(x*Math.sin(radians),5);
        return {
          prompt:`锁定幅度与偏置。X＝cos θ，Y＝sin(θ＋δ)。θ＝${theta}°，纵路偏差 δ＝${shift}°，已知 sin δ≈${round(Math.sin(radians),5)}。求 Y（四位小数），判断合成角相对参考角的方向。`,
          fields:[number('纵坐标 Y',Y,'无量纲','若横坐标位于负半轴，sin(180°＋δ) 与 sin δ 异号。',0.00006),
            select('最短角差方向',['正向超前','负向落后','没有偏差'],shift>0?0:1,'横坐标在负半轴时，向下偏转对应角度增加。'),
            select('固定参数未消掉的项',['横路分量混入纵路','两路相同的直流偏置','两路幅度同时加倍'],0,'展开正弦和角式，查找含 cos θ 的项。')],
          hint:'在 0° 与 180° 两处 sin θ 都为零，注意 cos θ 的符号。',
          steps:[`X＝${x}，Y＝sin θ cos δ＋cos θ sin δ。`,`Y＝${x}×${round(Math.sin(radians),5)}≈${Y}。`,`相对于参考方向，误差约 ${signed(round(Math.atan2(Y*x,1)/rad,3))}°，来自横路投影。`],
          remedial:'从向左的指针开始，顺次把针尖略微向上、向下挪动，判断哪个方向的读数会超过 180°。'
        };
      }
      const limit=round(Math.abs(shift)*[0.8,0.8,0.1,1.05][n%4],2);
      const angles=[[15,45,75],[105,135,165],[225,255,285]][n%3];
      const errors=angles.map(t=>observe(t,fixture,locked,shift).err);
      const bad=errors.findIndex(e=>Math.abs(e)>limit);
      return {
        prompt:`只让纵路偏移 ${shift}°。按 ${angles.join('°、')}° 依次独立测试，得到残差 [${errors}]°。规定 |残差| ≤ ${limit}°。判断首次超限和下一项应查的误差。`,
        fields:[select('第一处越限',[...angles.map(t=>t+'°'),'三处均未越限'],bad<0?3:bad,'按采集顺序逐一比较绝对值，负数也可能越限。'),
          select('要查的前提',['纵路与横路的正交关系','标定点一定过少','残差一定由直流偏置引起'],0,'本次控制变量只有相位，不能把故障归给未变的幅度或偏置。'),
          select('进一步区分采样时差的方法',['改变转速并测两通道采样时刻','只重复同一个角度','各处统一减掉纵路偏移'],0,'固定的时间差对应的角偏差随转速改变。')],
        hint:'先检查三行的误差大小，再回顾这一轮只改动了哪个量。',
        steps:[`三处误差的大小依次为 ${errors.map(Math.abs).join('、')}°。`,`与 ${limit}° 比较，${bad<0?'三处均通过。':'第一处越限为 '+angles[bad]+'°。'}`,'锁定参数不动，在不同转速下检查相位与两路采样时刻。'],
        remedial:'若恒定时差为 1 ms，速度从 100°/s 变到 200°/s，比较它造成的两次角偏差。'
      };
    }
  };
  lessons['5-5']={
    dayBrief: {
      scene: "温度探头在 0 ℃ 和 50 ℃ 时分别输出 0 码和 100 码。只用两端建立直线，另留 50 码对应的 24 ℃ 验证。超过 100 码后没有参考温度。",
      answer: "错开半格只能说明验证位置没参与标定。两个验证点之间仍可能出现误差峰值，报告中要列出测过的位置，才能判断结论覆盖多大范围。",
      expected: "先检查端点直线在 50 码的预测与独立参考温度相差多少。再区分有参考值可核对的误差和超出标定范围后的估算。",
      reason: "端点温差为 50 ℃，读数相差 100 码，直线每码升温 0.5 ℃。50 码时预测 25 ℃，比参考高 1 ℃。这个误差只在 50 码得到验证。",
      verify: "只把待查读数调为 120 码。超过 100 码后，按每码增加 0.5 ℃ 或 0.3 ℃ 分别算得 60 ℃ 和 56 ℃。两种假设相差 4 ℃，缺少参考值就无法确定真实误差。"
    },
    skill:'calibration-domain',name:'界定换算范围',
    question:'温度探头的中点准确，就能承诺全量程吗？',
    scene:'把角度校正的留点思路迁到温度测量。读数 0、50、100 码对应 0、24、50 ℃。只用两端建模，50 码用作独立检查。现在要评估新输入，超出 100 码时没有参考温度。',
    goal:'区分拟合、独立验证和外推，写出具体能保证到哪一个测试点。',
    recall:'昨天把验证角与标定角错开半个间距，为什么仍然需要交代实际测了哪些位置？',
    prediction:'先不看量程外的读数。用端点直线算 50 码，中点预测相对独立参考偏了多少？',
    options:['偏低 1 ℃','无偏差','偏高 1 ℃'],
    controls:[range('probe','待查读数','码',0,140,5,50),
      range('middle','中点参考温度','℃',22,28,0.5,24),
      range('slope','假设乙的区间外斜率','℃/码',0.1,0.9,0.1,0.3)],
    fault:{probe:120},
    run({probe,middle,slope}){
      // 两支假想探头在 100 码以内共用同一条候选响应，超出后才分叉。中点只评分，不回填直线。
      const x=seq(29,i=>i*5),a=x.map(v=>0.5*v),b=x.map(v=>v<=100?0.5*v:round(50+(v-100)*slope));
      const ref=x.map(v=>v===50?middle:v===0||v===100?v*0.5:null);
      const role=v=>v>100?'外推':v===0||v===100?'拟合':v===50?'留出验证':'区间内未验';
      const i=x.indexOf(probe),gap=Math.abs(round(a[i]-b[i]));
      const claim=probe>100?'没有区间外的参考，不能给出真实误差上限。':
        probe===50?'这一点有独立参考，可报告误差 '+signed(25-middle)+' ℃。':
        probe===0||probe===100?'它参与了拟合，不能计入独立验证。':'位于两端之间，仍缺这一点的独立参考。';
      return {
        columns:['读数 / 码','用途','甲 / ℃','乙 / ℃','参考 / ℃','甲误差 / ℃'],
        rows:x.map((v,j)=>[v,role(v),a[j],b[j],ref[j]??'未测',ref[j]==null?'待测':round(a[j]-ref[j])]),
        lines:[{label:'甲 · 延长直线',values:a},{label:'乙 · 另一假设',values:b},{label:'参考点',values:ref}],
        unit:'℃',mark:i,
        verdict:`${probe} 码为${role(probe)}。甲报 ${a[i]} ℃，乙报 ${b[i]} ℃。${claim}`,
        explain:`端点给出斜率 50÷100＝0.5 ℃/码。50 码预测为 25 ℃，对照 ${middle} ℃ 得 ${signed(25-middle)} ℃。若超出 100 码后，乙改用 ${slope} ℃/码，则在 ${probe} 码两种预测差 ${gap} ℃。两者都是假设，彼此的差不能充当误差界。`
      };
    },
    terms:[['外推','在用于建模的输入区间之外继续套用模型。','到 100 码为止每码平均增加 0.5 ℃，用此关系算 110 码，属于外推。','两种预测恰好重合，仍然可能一起出错。']],
    principle:'x 为数字读数（码），T 为预测温度（℃）。只在 0～100 码用端点确定 T＝0.5x。设区间外斜率为 s（℃/码），对 x＞100，任意 T＝50＋s(x−100) 都能与上端点连续相接。改变 s 并不改变既有三处测试的结果。若要承诺全段精度，还需给出测点间行为的模型依据、参考误差、环境范围和复验方案。',
    code:`def classify(x):
    if not 0 <= x <= 100:
        return "外推，精度待测"
    if x in (0, 100):
        return "用于拟合"
    if x == 50:
        return "有独立参考"
    return "区间内未验"

for x in [0, 50, 75, 100, 120]:
    print(x, 0.5*x, classify(x))`,
    trap:'温度没有一圈回到零的关系，直接算预测减参考。超量程时若程序把所有结果钳到 50 ℃，看起来很稳定，却掩盖了越界。',
    practice:'把中点参考改成 25 ℃，将读数从 100 码拉到 120 码。固定其他条件，只调乙的斜率。写下中点能证明的结论和仍需补测的位置。',
    next:'周末把“拟合、独立验证、尚未测到”写进误差报告。回到角度时要恢复周期边界，不能沿用普通温度差。',
    variant(track,n){
      const upper=80+4*n,temp=upper/2,anchor=upper/2,ref=anchor/2+[0,-1,1,2][n%4];
      if(track==='theory'){
        const extra=5*(1+n%5),s=[0.2,0.4,0.7,0.9][n%4],beta=round(temp+s*extra);
        return {
          prompt:`探头上端点 ${upper} 码对应 ${temp} ℃。之后甲按 0.5 ℃/码延续，乙按 ${s} ℃/码延续。在 ${upper+extra} 码比较两者，尚无额外参考。`,
          fields:[number('乙的预测',beta,'℃','新斜率只乘超出量程的增量，再加回端点温度。'),
            number('甲减乙',round(temp+extra*0.5-beta),'℃','甲与乙的共同端点相消，保留斜率差的方向。'),
            select('这项差值表示',['两种模型预测的差','甲的绝对误差上限','乙的实测漂移'],0,'没有独立参考，无法知道哪条曲线更接近真实响应。')],
          hint:'画出共同端点，只有超出端点的那一小段要另算。',
          steps:[`两者都从 ${temp} ℃ 开始，额外增加 ${extra} 码。`,`乙增加 ${round(s*extra)} ℃ 到 ${beta} ℃，甲增加 ${extra/2} ℃。`,`相差 ${signed(extra*(0.5-s))} ℃，真实误差未知。`],
          remedial:'从 50 ℃ 开始，按 0.2 ℃/码走 5 码，先只算增加量，再算终点。'
        };
      }
      const index=n%4,x=[upper+1,anchor,upper,upper/4][index];
      return {
        prompt:`用 0 和 ${upper} 码对应 0 和 ${temp} ℃ 建直线，只留 ${anchor} 码独立验证，参考为 ${ref} ℃。判断输入 ${x} 码能写进报告的结论。`,
        fields:[select('输入属性',['区间外','范围内留出点','拟合点','范围内未验点'],index,'先与上下端点比较，再查它是否在留出清单。'),
          select('证据范围',['只能外推，需扩展试验','可以给这一个点报告独立误差','只能核对拟合端点','能算区间内预测，缺该点参考'],index,'有预测值不代表已有参考值。'),
          number('留出点的带符号误差',anchor/2-ref,'℃','用真正被留出的那行算预测减参考。')],
        hint:'用来定参数、用来验收、只有输入而没有参考的记录，证据作用各不相同。',
        steps:[`建模区间为 [0, ${upper}] 码，验收表只有 ${anchor} 码一行。`,`${x} 码${['超过上界','是留出点','是拟合端点','没有单独测过'][index]}。`,`留出行误差为 ${anchor/2}−${ref}＝${signed(anchor/2-ref)} ℃。`],
        remedial:'在 0 到 100 码的直线上，分别标出建模端点、检查点 60 和新输入 101。哪一处需要扩展量程？'
      };
    }
  };
  lessons['5-6']={
    dayBrief: {
      scene: "编码器每隔 30° 取一个标定角，错开 15° 取 12 个独立验证角，再让纵路提前 3° 复测。另用参考角 359°、预测角 1° 检查跨零算法，逆时针为正。",
      answer: "标定角用于求两路偏置和幅度，验证角用于检验参数在新位置的效果。混在一起报告会看不出误差峰值来自标定位置还是独立验证位置。",
      expected: "跨零测试应保留最短转动方向并单独记录。用同一批验证角分别检验两路正交和纵路提前 3° 的情况，对比最大绝对误差及峰值位置。",
      reason: "预测减参考为 1° − 359° = −358°，加一圈得最短角差 +2°。纵路提前 3° 破坏了两路正交关系，验证误差峰值从 0° 增至 2.8526°，出现在 165° 和 345°。",
      verify: "只把探针差值算法改为「直接相减」。跨零读数从 +2° 变成 −358°，独立验证峰值仍为 2.8526°，说明探针未参与标定评分。"
    },
    skill:'angle-residual',name:'跨零误差与标定报告',
    question:'误差曲线为何突然跳了近一圈？',
    scene:'周末复用本周的合成转台数据。每 30° 取一个拟合点，错开 15° 取独立验证点，再测试纵路提前 3° 的情况。另用两个跨零方向检查误差算法，探针数据不参加标定评分。',
    goal:'交付四个校正参数、独立残差图与峰值位置，能识别半圈歧义并保留失败样本。',
    recall:'拟合角和验证角分别用来做什么？把两组混在一起报告会丢掉什么信息？',
    prediction:'角度逆时针递增，参考角 359°，预测角 1°。按预测减参考，沿最短弧应该记多少？',
    options:['+2°','−2°','−358°'],
    controls:[range('ref','独立探针参考角','°',0,359,1,359),range('pred','探针预测角','°',0,359,1,1),
      mode('direct','探针差值算法',['最短角差','直接相减']),range('phase','复测纵路相位偏差','°',-6,6,0.5,3)],
    fault:{phase:5,direct:1},
    run({ref,pred,direct,phase}){
      const normal=phaseRows(0),trial=phaseRows(phase);
      const norm=normal.map(r=>r.err),error=trial.map(r=>r.err);
      const gap=pred-ref,short=shortest(gap),ambiguous=short===null;
      const peaks=peak(error)?peaksAt(error,holdout):'全部并列';
      // 主表保留独立验证角的原始值和校正值。探针故意经过零点，单列为算法自测。
      const probes=seq(13,i=>{
        const a=wrap(ref+i-6),d=pred-a,s=shortest(d);
        return [i-6,a,pred,d,s===null?'半圈待判':s];
      });
      const chosen=direct?gap:short;
      const check=ambiguous?'两条弧均为 180°，须查运动先验，方向待判。':
        `当前报 ${signed(chosen)}°。${chosen!==short?'直接相减绕远了，最短弧为 '+signed(short)+'°。':'与最短弧一致。'}`;
      const action=ambiguous?'正反路径等长，直接差的符号不能用来判断方向。':
        Math.abs(gap)>180?(direct?'直接差保留了长弧，把过零误读成超过半圈的偏差。':'修正一整圈后，方向和距离都沿短弧计算。'):'两种算法在这一点给出相同的差值。';
      return {
        columns:['独立角 / °','正交原角 / °','正交校正 / °','正交误差 / °','复测原角 / °','复测校正 / °','复测误差 / °'],
        rows:holdout.map((a,i)=>[a,normal[i].raw,normal[i].fixed,norm[i],trial[i].raw,trial[i].fixed,error[i]]),
        lines:[{label:'正交验证',values:norm},{label:'错相复测',values:error}],unit:'°',mark:worstIndex(error),
        verdict:`探针 ${ref}° → ${pred}°，${check} 独立验证最大绝对误差 ${peak(norm)}°，纵路偏 ${phase}° 后为 ${peak(error)}°（${peaks}）。`,
        explain:`锁定横、纵偏置 ${round(locked.bx)}、${round(locked.by)}，幅度 ${round(locked.ax)}、${round(locked.ay)}，单位为标幺。0° 起每隔 30° 的 12 个拟合位置只用于求参数。纵路偏移 ${phase}° 时，在相同的 12 个留出角上逐行算最短角差，再取绝对值，峰值为 ${peak(error)}°（${peaks}）。探针单独算 ${pred}−${ref}＝${gap}°，本轮选择${direct?'直接相减':'最短角差'}。${action}`,
        aux:{
          title:'独立探针 · 横轴为参考角相对设置值的变化，0 是当前设置',
          columns:['相对移动 / °','参考 / °','预测 / °','直接差 / °','最短角差 / °'],rows:probes,
          lines:[{label:direct?'当前 · 直接相减':'当前 · 最短角差',values:probes.map(row=>direct?row[3]:Number.isFinite(row[4])?row[4]:null)}],
          mark:6,unit:'°'
        }
      };
    },
    terms:[['最短角差','先固定正方向，再看沿哪条弧到达目标更短。','从 2° 退到 358° 是 −4°。','两点相差 180° 时，不能只凭这两个角度选方向。'],
      ['独立验证峰值','逐行对残差取绝对值，找最大者并保留原始方向与位置。','+2° 和 −2° 的均值为 0°，两行的绝对误差却都是 2°。','已采角度上的峰值不等于未采角度的理论上界。']],
    principle:'参考角 r、预测角 p 都已归到 [0°,360°)。设 d＝p−r，d 落在 (−360°,360°)。当 d＞180° 时减 360°，当 d＜−180° 时加 360°，其余保留原值。恰差 180° 时只报告大小，方向单列待判。先以正交验证集控制基线，再保持校正参数不变，改变纵路相位。图中每个点对应一个留出角，探针曲线只负责检查跨零算法。',
    code:`def shortest(p, r):
    d = (p - r) % 360
    if d == 180:
        return None   # 无法仅凭两点指定方向
    return d - 360 if d > 180 else d

assert shortest(1, 359) == 2
assert shortest(359, 1) == -2
assert shortest(181, 1) is None`,
    trap:'直接用平均有符号误差验收会让正负偏差相互抵消。误差可以取最短弧，但从相邻两拍推断真实位移还需要每拍转角小于半圈的保证。',
    practice:'固定预测为 1°，比较参考为 359° 和 181° 两次结论。交换为参考 1°、预测 359°，再切到直接差。最后把纵路相位从 0° 恢复到 3°，保存参数、误差图和两处最坏样本。',
    next:'第 6 周把参考与预测换成前后两拍，再补上每拍最大位移假设。第 7 周把错相峰值与正反跨零样本作为 C 程序的独立测试向量。',
    variant(track,n){
      const a=1+n%80,b=2+n%70;
      if(track==='theory'){
        const ref=n%2?b:360-a,pred=n%2?360-a:b,raw=pred-ref,out=shortest(raw);
        return {
          prompt:`参考 ${ref}°，预测 ${pred}°。按预测减参考分别算直接差和带方向的最短角差。正号为角度增加。`,
          fields:[number('直接差',raw,'°','先按规定顺序相减，不要提前加一圈。'),
            number('带方向的最短角差',out,'°','超过半圈时向相反方向修正整整 360°，不要只取绝对值。')],
          hint:'从参考角到零点，再从零点到预测角，两段相加后判断是前进还是后退。',
          steps:[`直接差为 ${pred}−${ref}＝${raw}°。`,`其绝对值大于 180°，${raw<0?'加':'减'} 360°。`,`最短角差为 ${signed(out)}°。`],
          remedial:'从 350° 出发，在圆盘上沿角度增加方向经过零到 5°，将两段弧长写下来。'
        };
      }
      const worst=3+n%20,small=1+n%2,i=n%2;
      // 单独给出较大的拟合偏差，检验报告是否区分训练点和留出点。
      const hold=[[360-small,small],[40+worst+2,40]];
      if(i)hold.reverse();
      const e=hold.map(([r,p])=>shortest(p-r)),j=worstIndex(e);
      return {
        prompt:`拟合点有 +30° 残差。独立验证两行 (参考, 预测) 分别为 (${hold[0][0]}°, ${hold[0][1]}°)、(${hold[1][0]}°, ${hold[1][1]}°)。另有一行方向测试 (${a}°, ${a+180}°)，不参与评分。只对留出点按最短角差验收。`,
        fields:[number('最大绝对误差',peak(e),'°','排除拟合点和方向测试，先做跨零处理再取绝对值。'),
          number('最坏位置的参考角',hold[j][0],'°','按最大绝对值找行，填这一行的参考角。'),
          select('单独方向测试',['确定正向','确定反向','两条弧等长，方向待判'],2,'等长的两条弧不能凭角度本身决定方向。')],
        hint:'留出点只有两行。求出最短差的正负号后，再按大小排序。',
        steps:[`两行最短角差为 ${signed(e[0])}°、${signed(e[1])}°。`,`峰值 ${peak(e)}°，对应参考角 ${hold[j][0]}°。`,'另一个样本差 180°。没有方向先验，只能报告大小。'],
        remedial:'将拟合、留出、自测各写成一列。只在留出列内圈出一行最大绝对偏差。'
      };
    }
  };
})();
