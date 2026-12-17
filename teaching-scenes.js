/* 可拖动的示教图。坐标使用 320 × 152 的统一画布。
 * 每个步骤是从进度 t（0 到 1）到 SVG 图形的纯函数。数字来自题目中的
 * 模拟条件，不读取上方实验状态。换步骤、倒拖与回放均可重现同一画面。 */
(()=>{
  'use strict';
  const scenes=Object.create(null);
  const ink='#153653', blue='#245aba', green='#057664', rust='#b34a21', muted='#597186', pale='#deebf4';
  const textAt=(x,y,s,c=ink,size=12,anchor='middle')=>
    '<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'">'+
    String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>';
  const line=(x,y,x2,y2,c=muted,w=1,dash='')=>
    '<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'"'+
      (dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const rect=(x,y,w,h,c,rx=3)=>
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+rx+'"/>';
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const path=(d,c=blue,w=2,fill='none')=>
    '<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="'+fill+'"/>';
  const series=(array,x,y,w,h,min,max,c=blue)=>array.length?
    path('M'+array.map((v,i)=>((x+i*w/Math.max(1,array.length-1)).toFixed(2))+','+(y+(max-v)*h/(max-min)).toFixed(2)).join(' '),c):'';
  const span=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');

  // 三种频率的振动都从零开始。图中跟读 125 ms，将同一时刻的三个数投到同一把尺上。
  {
    function superposition(count,t){
      const tau=Math.PI*2, time=.125*t, base=78;
      const components=[[2,1,blue],[6,.35,rust],[14,.18,green]].slice(0,count);
      const at=u=>components.reduce((a,[f,h])=>a+h*Math.sin(tau*f*u),0);
      const x=17+174*t/2, y=base-41*at(time);
      return line(17,base,191,base)+line(17,19,17,133,pale)+
        components.map(([f,h,c],i)=>textAt(251,i*23+32,f+' Hz',c,12,'end')+
          textAt(304,i*23+32,(h*Math.sin(tau*f*time)).toFixed(2),c,13,'end')).join('')+
        series(Array.from({length:141},(_,i)=>at(i/560)),17,base-61.5,174,123,-1.5,1.5,blue)+
        line(x,19,x,131,green,1,'3 3')+dot(x,y,4,rust)+
        textAt(17,145,'0',muted)+textAt(104,145,'125',muted)+textAt(186,145,'250 ms',muted)+
        rect(211,95,102,42,pale,5)+textAt(262,111,Math.round(1000*time)+' ms 合计',ink,11)+textAt(262,130,at(time).toFixed(2),ink,16);
    }
    scenes['course-title']={title:'把传感器读数一层层叠起来',frames:[
      ['慢波','把传感器贴在机器外壳上。假设它只随底座每秒摆动两次，一次往返要 500 毫秒。蓝线画出前半次往返，圆点经过四分之一个周期，恰好到达最高处。',t=>superposition(1,t)],
      ['加入 6 Hz','现在另一部件每秒振动六次。到 125 毫秒，它已经走完四分之三个周期，正朝相反方向压低读数。观察同一条竖线，合计从 1 降到 0.65。',t=>superposition(2,t)],
      ['加入 14 Hz','再叠上一股更快、幅度更小的振动。它在 125 毫秒也到达低谷，于是还要减掉 0.18。把进度往回拖，找找三路读数都为正的瞬间。',t=>superposition(3,t)]
    ]};
    function bars(other,t){
      const delta=other*t, y=124-76*.8, end=y-76*delta;
      return line(16,124,304,124)+textAt(16,119,'0',muted)+
        rect(38,y,44,124-y,blue)+line(82,y,127,y,blue,1,'3 3')+
        rect(127,Math.min(y,end),44,Math.abs(delta*76),other<0?rust:green)+
        line(171,end,220,end,muted,1,'3 3')+rect(220,end,44,124-end,green)+
        textAt(60,y-8,'+0.80',blue,14)+textAt(149,Math.min(y,end)-8,(delta<0?'−':'+')+Math.abs(delta).toFixed(2),other<0?rust:green,14)+
        textAt(242,end-8,(.8+delta).toFixed(2),green,14)+['第一路','第二路','合成值'].map((s,i)=>textAt([60,149,242][i],143,s)).join('');
    }
    scenes['wave-lab']={title:'同一瞬间，第二路往哪边推？',frames:[
      ['往下推','把向上记作正、向下记作负。先沿蓝柱往上走 0.8，再从蓝柱顶端沿橙块往下退 0.3。绿色柱子给出最后的位置，单位与原读数相同。',t=>bars(-.3,t)],
      ['往上推','只把第二路的方向反过来，大小保持 0.3。这一次两路互相加强，最终读到 1.1。比较两幅图，变化了 0.6，因为原先要减掉的 0.3 现在要加上。',t=>bars(.3,t)]
    ]};
  }
  // 圆盘演示电周期内的计数，机械轴每转经过 20 个这样的周期。
  {
    function dial(delta,t){
      const p=(n,r)=>[79+r*Math.sin(n*Math.PI/2000),74-r*Math.cos(n*Math.PI/2000)];
      const now=3600+delta*t, value=(Math.round(now)+4000)%4000;
      const c=delta<0?rust:green;
      return dot(79,74,55,pale)+dot(79,74,42,'#fbfdfe')+
        span(40,i=>line(...p(i*100,i%5?50:46),...p(i*100,54)))+
        path('M'+span(101,i=>p(3600+delta*t*i/100,48).map(n=>n.toFixed(2)).join(',')+' '),c,4)+
        line(79,74,...p(now,47),c,2.4)+dot(...p(3600,48),3.5,blue)+dot(79,74,5,c)+
        textAt(79,14,'0',ink)+textAt(79,144,'2000',ink)+textAt(215,36,'起点 3600',blue,13)+
        textAt(215,71,value+' 格',ink,22)+textAt(215,100,'走了 '+(delta>0?'+':'−')+Math.abs(Math.round(delta*t))+' 格',c,14)+
        textAt(215,127,'一圈代表一个电周期',muted);
    }
    scenes['encoder-speed']={title:'从蓝点出发，两条路都能到 400',frames:[
      ['反向长路','把第一笔读数当成起点。直接用终点减起点，相当于指针逆时针经过下半圈，走了整圈的八成。这条路在数学上说得通，关键是轴能在一毫秒内走这么远吗？',t=>dial(-3200,t)],
      ['正向跨零','如果每毫秒最多走不到半个电周期，就选短的那条路。起点离零点还差 400 格，过零后又前进了 400 格。这 800 格只占机械轴一整圈的百分之一。',t=>dial(800,t)],
      ['刚好半圈','改让指针落到 1600。图中顺时针走了 2000 格，从另一边绕也是 2000 格。此时需增加采样频率，或用独立的方向信息，不能靠两个端点猜。',t=>dial(2000,t)]
    ]};
  }
  // 电子秤的读数与时间点来自课程。砝码和表针仅示意方向，不模拟机械振幅。
  {
    function scale(delta,t){
      const theta=(i)=>Math.PI*i/16;
      const point=(i,r)=>[228+r*Math.sin(theta(i)),106-r*Math.cos(theta(i))];
      const bob=delta?2.5*Math.sin(t*3*Math.PI)*(1-t):0;
      return rect(14,79,118,54,ink,9)+rect(42,69,62,10,muted)+
        rect(12,60+bob,122,9,blue)+rect(43,26+bob,60,34,pale,6)+
        rect(57,16+bob,32,11,pale,4)+textAt(73,48+bob,'100 克',ink,13)+
        rect(29,90,88,31,'#edf9f3',5)+textAt(73,112,(100+delta)+' g',green,18)+
        path('M168 106 A60 60 0 0 1 288 106',pale,7)+
        span(17,i=>line(...point(i-8,i%4?56:52),...point(i-8,62)))+
        [-6,0,6].map(i=>textAt(...point(i,78),100+i,muted)).join('')+
        line(228,106,...point(delta*t,54),delta?rust:green,3)+dot(228,106,5,ink)+
        textAt(228,131,delta?'电机开启':'电机关闭',delta?rust:green,13);
    }
    scenes['lesson-1']={title:'砝码没有换，读数怎么变了？',frames:[
      ['关电机','先留下参照。砝码的已知质量为 100 克，振动停止时秤也显示 100 克。右边的表针画出读数相对 100 克偏了多少，每小格代表 1 克。',t=>scale(0,t)],
      ['开机 · 峰','开启电机，用第 0 毫秒那一笔读数做比较。支架的振动让秤盘受力发生变化，电子秤把它误当作多了 6 克。此处表针用慢动作展示偏差的方向。',t=>scale(6,t)],
      ['开机 · 谷','再看第 150 毫秒那一笔。同一枚砝码在这一刻又显得轻了 6 克。两笔平均恰好是 100 克，但换两个时刻，干扰未必这么巧就能抵消。',t=>scale(-6,t)]
    ]};
    function queue(t){
      const data=[98,99,100,101,102,105];
      return textAt(18,21,'按采集先后排列 · 克',muted,12,'start')+
        rect(15+49*t,36,241,58,pale,7)+
        span(6,i=>rect(20+i*49,42,37,46,i===0&&t>.5?rust:i===5&&t>.5?green:'#fff',4)+
          textAt(38.5+i*49,70,data[i],(i===0||i===5)&&t>.5?'#fff':ink,15))+
        textAt(38,114,t>.5?'移出':'最早',rust)+textAt(283,114,t>.5?'移入':'候补',green)+
        textAt(160,138,t>.5?'507 ÷ 5 = 101.4 克':'500 ÷ 5 = 100 克',blue,16);
    }
    scenes['lesson-2']={title:'看蓝框，它只装得下五笔',frames:[
      ['原来的五笔','拿一条只能露出五个格子的纸框，盖住最右边的 105。露出的五笔以 100 为中心，98 和 102 各相差 2，99 和 101 各相差 1，正负相抵。',()=>queue(0)],
      ['往右移一笔','纸框每前进一格，四笔留在原位。新来的 105 比离开的 98 大 7。五笔一起分摊这 7 克，平均值就增加了 1.4 克。把进度往左拖，检查留下的四笔。',t=>queue(t)]
    ]};
    function windows(ms){
      const count=ms/10+1;
      return textAt(160,19,'加上砝码后 '+ms+' 毫秒 · 已读 '+count+' 笔',muted)+
        [5,9].map((n,row)=>{
          const y=45+row*45;
          return textAt(25,y+8,n+' 点',ink)+span(n,i=>rect(44+21*(9-n+i),y-11,17,28,
            i>=n-count?green:pale,3))+textAt(273,y+8,Number((Math.min(count,n)*100/n).toFixed(1))+' 克',count>n/2?green:ink,14);
        }).join('')+textAt(160,141,'浅色是原来的 0 克，深色是新读到的 100 克',muted);
    }
    scenes['lesson-3']={title:'同一枚砝码，两扇不同宽度的窗',frames:[
      ['刚放上','把放好砝码、正好读到第一笔 100 克的时刻标成 0 毫秒。以前空秤的 0 克也要算进平均，所以五点平均只显示 20 克，九点平均更小。',()=>windows(0)],
      ['20 毫秒','每过 10 毫秒，新的 100 克挤掉一个旧的 0 克。从 0 到 20 毫秒只有两个间隔，却有三个读数。数数深色格，只有上排占了一半以上。',t=>windows(10*Math.round(2*t))],
      ['40 毫秒','旧的 0 克在五点窗口里全都退了出去。九点窗口还有四格是空秤的读数，所以显示值仍没追上 100 克。先问允许等多久，再决定平均几笔。',t=>windows(20+10*Math.round(2*t))]
    ]};
  }
  {
    // 进度只控制观察位置和揭示顺序。每步都能从任意进度重画，直接读终帧也能看见完整推算。
    const marks=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const bound=v=>Math.max(0,Math.min(1,v));
    const reveal=(v,body)=>'<g opacity="'+bound(v)+'">'+body+'</g>';
    const tau=2*Math.PI;
    const curve=(point,c,w=2.2)=>path('M'+marks(145,i=>point(i/144).join(',')+' '),c,w);
    const bracket=(a,b,y,c)=>line(a,y,b,y,c,1.5)+line(a,y-4,a,y+4,c,1.5)+line(b,y-4,b,y+4,c,1.5);

    // 右移一拍时仍保留末笔 0。图中第四格是为解释历史如何保留而展开的下一拍。
    function delayTape(t){
      const chip=(x,y,v,c)=>rect(x-20,y-14,40,28,pale,6)+textAt(x,y+5,String(v),c,16);
      return textAt(35,54,'输入',blue)+textAt(35,109,'输出',green)+
        marks(4,i=>textAt(88+60*i,18,'第'+(i+1)+'拍',muted))+
        marks(3,i=>line(88+60*i,64,148+60*i,90,muted,1,'3 3'))+
        reveal(t,chip(88,104,0,rust))+
        marks(3,i=>chip(88+60*i,50,[4,8,0][i],blue))+
        reveal(3*t,marks(3,i=>chip(88+60*(i+t),50+54*t,[4,8,0][i],green)))+
        textAt(88,141,'初值',rust)+textAt(267,141,'下拍读出',green);
    }

    scenes['transforms']={title:'同一条信号，先想知道什么？',frames:[
      ['找重复','每秒采 100 点。这里的 50 赫兹余弦从峰顶出发，一拍恰好跨半圈。把读数乘上同拍的参考值，负负得正。傅里叶分析就这样找出了重复的成分。',t=>{
        const row=(y,name,v,c)=>textAt(30,y,name,c)+marks(6,i=>textAt(75+43*i,y,i%2?'−'+v:'+'+v,c,14));
        return textAt(160,17,'先对齐前六笔',ink,13)+row(43,'读数',3,blue)+row(69,'参照',1,muted)+
          line(12,81,305,81)+textAt(30,105,'乘积',green)+
          marks(6,i=>reveal(t*6-i,textAt(75+43*i,105,'+3',green,14)))+
          reveal(4*t-3,textAt(160,138,'这一秒的 100 个乘积，平均为 3',green,13));
      }],
      ['看上电过程','把输入从零一下提高到 1，电容上的电压却要慢慢跟上。用拉普拉斯变换分析这个一阶电路，可以算出它走完约六成路程需要多久。',t=>{
        const x=40+67*t,y=117-82*(1-Math.exp(-t));
        return path('M12 117 H40 V35 H305',muted,1.6)+textAt(51,24,'输入跳到 1',muted,12,'start')+
          line(40,117,305,117)+curve(u=>[40+265*u,117-82*(1-Math.exp(-265*u/67))],blue)+
          line(x,117,x,y,green,1.4,'3 3')+dot(x,y,4,green)+bracket(40,x,128,green)+
          textAt(74,146,'一个时间常数',green)+reveal(4*t-3,textAt(126,75,'输出约 0.632',green,13,'start'));
      }],
      ['追上一拍','单片机每次先取出旧值，再存入新值。沿斜线看，第一拍存的 4 要到第二拍才输出。用 Z 变换写这个延迟，只要乘一次 z⁻¹。',delayTape]
    ]};

    // 画每个半波与零线之间的面积。第三步用 2cos × sin = sin(2θ)，故正负交替的频率加倍。
    function projection(t,kind){
      const count=kind===2?12:6,span=270/count;
      const zero=kind===1?111:77;
      const value=u=>kind===0?2*Math.sin(3*tau*u):kind===1?2*Math.sin(3*tau*u)**2:Math.sin(6*tau*u);
      // 第一幅同时容纳正、负两个峰，第二幅只占零线上方，第三幅乘积的峰值为 1。
      const y=u=>zero-(kind===0?20:35)*value(u);
      return textAt(160,18,['三次起伏，峰值为 2','原波 × 同相正弦','换成余弦输入，仍乘正弦'][kind],ink,13)+
        line(27,zero,297,zero)+textAt(16,zero+4,'0',muted)+
        marks(count,i=>{
          const sign=kind===1||i%2===0?blue:rust;
          const extent=bound(count*t-i);
          const d='M'+(27+span*i)+' '+zero+marks(25,j=>{
            const k=i+extent*j/24;
            return ' L'+(27+span*k)+' '+y(k/count);
          })+' V'+zero+' Z';
          return reveal(.2,path(d,sign,0,sign));
        })+
        curve(u=>[27+270*u,y(u)],blue,1.8)+dot(27+270*t,y(t),3.4,ink)+
        (kind===1?line(27,76,297,76,green,1.5,'4 3')+textAt(16,80,'1',green):'')+
        textAt(160,141,['一秒平均为 0','一秒平均为 1，乘 2 得峰值 2','一秒平均为 0，仍有 3 赫兹分量'][kind],ink,13);
    }
    scenes['fourier']={title:'有三个波峰，怎么平均成了零？',frames:[
      ['先看面积','用零线把图分成上下两半。一秒内恰好走完三个周期，蓝色面积和橙色面积一样大。直接求平均时，它们正好抵消，三个波峰也就看不出来了。',t=>projection(t,0)],
      ['同相相乘','让一条峰值为 1 的正弦跟它同起同落，再逐点相乘。两个负数相乘也得正数，六块面积都到了上面。此时平均为 1，按这里的算法乘 2，得到峰值 2。',t=>projection(t,1)],
      ['错开四分之一圈','把原波提前四分之一圈，变成余弦。仍用正弦去乘，正负面积又抵消了。若再拿同频余弦去乘，就能看到刚才漏掉的分量。',t=>projection(t,2)]
    ]};

    // 两个时间常数共用横轴。竖线按同一个时刻取值，两个数值标注分别放在图外。
    function charging(t,both){
      const ms=10*t, x=27+8*ms;
      const response=(u,k)=>1-Math.exp(-u/k);
      const trace=(k,c,cy)=>curve(u=>[27+240*u,117-83*response(30*u,k)],c)+
        dot(x,117-83*response(ms,k),4,c)+textAt(215,cy,k+' 毫秒  ·  '+response(ms,k).toFixed(3),c,13);
      return textAt(160,17,'时间常数与输出',ink,13)+
        line(27,34,272,34,muted,1,'4 3')+textAt(13,38,'1',muted)+
        line(27,117,272,117)+line(27,34,27,117)+textAt(13,121,'0',muted)+
        line(x,30,x,122,ink,1,'3 3')+textAt(x,140,ms.toFixed(1)+' ms',ink)+
        textAt(267,140,'30 ms',muted)+trace(10,blue,99)+(both?trace(5,green,76):'');
    }
    scenes['laplace']={title:'同样等十毫秒，爬到了哪里？',frames:[
      ['等十毫秒','看蓝点沿曲线上升。时间常数取 10 毫秒，等满这段时间，输出就从零走到约 0.632。此后离目标越近，每毫秒能补上的差距就越小。',t=>charging(t,false)],
      ['把常数减半','把时间常数缩短到 5 毫秒。等到 10 毫秒，绿线已经走过两个时间常数，输出约 0.865。沿着曲线向右看，两条线最后都趋近于 1。',t=>charging(t,true)]
    ]};

    scenes['ztransform']={title:'把 4 存起来，哪一拍才能取到？',frames:[
      ['往后挪一格','开头还没存过数据，所以第一拍先读出初值 0。再顺着斜线把 4 和 8 各挪一拍，前三笔输出就是 0、4、8。第三拍存的 0 留到下一拍。',delayTape],
      ['换一把时间尺','两行都把 4 往后送了一拍。上面每拍 1 毫秒，下面每拍 2 毫秒，所以同一个 z⁻¹ 在下面多等了 1 毫秒。看延迟时，记得把拍数换算成时间。',t=>{
        const row=(y,k,c)=>textAt(40,y+4,k+' ms/拍',c)+line(86,y,284,y)+
          marks(1+2/k,i=>dot(88+96*k*i,y,3.2,c))+
          bracket(88,88+96*k,y+18,c)+textAt(88+48*k,y+35,'等 '+k+' 毫秒',c)+
          dot(88+96*Math.min(k,2*t),y,12,c)+textAt(88+96*Math.min(k,2*t),y+5,'4','#fff',14);
        return marks(3,i=>textAt(88+96*i,15,i+' ms',muted))+row(39,1,blue)+row(105,2,green);
      }]
    ]};

    // 同一根脉冲分别送入两个滤波器。两幅图保持相同纵向比例，数值按每拍的实际结果标注。
    function impulse(t,feedback){
      const c=feedback?green:blue;
      let old=0;
      return textAt(33,26,'输入',muted)+textAt(33,105,'输出',c)+line(62,109,308,109)+
        marks(4,i=>{
          const x=86+i*63, input=i===0?1:0;
          const output=(input+old)/2, height=98*output*bound(4*t-i);
          old=feedback?output:input;
          return textAt(x,26,String(input),input?rust:muted,15)+
            reveal(4*t-i,rect(x-10,109-height,20,height,c,2)+dot(x,109-height,2.5,c)+
              textAt(x,99-height,String(output),c,13));
        })+textAt(160,138,feedback?'本拍输入和上拍输出各占一半':'本拍输入和上拍输入各占一半',ink,13);
    }
    scenes['iir-fir']={title:'只敲一下，回声能留几拍？',frames:[
      ['记住上次输入','把相邻两次输入相加再除以 2，开始前的读数取零。那个 1 先当新值，再当旧值，各贡献一次 0.5。到了第三拍，两笔都是零，输出也归零。',t=>impulse(t,false)],
      ['记住上次输出','现在把上一次算出的结果带回来。第一拍仍是 0.5，第二拍只剩它的一半。后面每拍都再减半，理想精度下，这次敲击的影响一直留着。',t=>impulse(t,true)]
    ]};

    // 以十格标示预测和读数的差。移动的是修正后的估计位置，两个来源的位置始终固定。
    function blend(t,p,r){
      const k=p/(p+r), x=30+260*k*t;
      return textAt(60,19,'预测 100',blue,14)+textAt(259,19,'测量 110',rust,14)+
        textAt(60,39,'方差 '+p,blue)+textAt(259,39,'方差 '+r,rust)+
        line(30,69,290,69)+marks(11,i=>line(30+26*i,63,30+26*i,75))+
        line(30,69,x,69,green,4)+dot(30,69,4,blue)+dot(290,69,4,rust)+dot(x,69,5,green)+
        textAt(x,99,(100+10*k*t).toFixed(1),green,16)+
        textAt(160,134,'100 + '+k+' × 10 = '+(100+10*k),ink,15);
    }
    scenes['kalman']={title:'相差十格，新读数能拉动几格？',frames:[
      ['预测更稳','把 100 和 110 之间的距离分成十格。预测方差为 1，测量方差为 4。给新测量的权重是 1 除以 5，绿点从预测值出发，只往右走两格。',t=>blend(t,1,4)],
      ['测量更稳','让两个方差交换位置，测量权重就变成 4 除以 5。读数仍是 110，绿点却能走八格，到达 108。这里假定两边的误差相互独立，都没有固定偏差。',t=>blend(t,4,1)]
    ]};

    // 读数停在原位。上方表示角度差，下方表示驱动量，避免把指令误读成执行器的实际运动。
    function proportional(t,reading){
      const error=30-reading, c=error>0?blue:rust, x=180-error*54, end=160+error*54*t;
      return line(18,42,296,42)+marks(6,i=>line(18+54*i,37,18+54*i,47))+
        textAt(180,21,'目标 30°',green)+dot(180,42,5,green)+dot(x,42,5,c)+
        textAt(x,68,'读到 '+reading+'°',c)+bracket(x,180,32,c)+
        textAt(160,92,'偏差 '+(error>0?'+2°':'−1°')+' × 0.5',ink,13)+
        line(25,112,295,112)+line(160,105,160,119)+line(160,112,end,112,c,5)+
        dot(end,112,5,c)+textAt(160,138,'0',muted)+
        reveal(4*t-3,textAt(end,138,error>0?'驱动 +1':'驱动 −0.5',c,13));
    }
    scenes['control']={title:'目标没变，驱动为什么调头了？',frames:[
      ['还差两度','从目标 30° 减去读数 28°，得到正两度。设每差一度就给半个驱动单位，指令便是正 1。下方的线从零向右伸，表示正向驱动。',t=>proportional(t,28)],
      ['超过一度','这回读到 31°，目标减去读数就成了负一度。比例系数仍是 0.5，驱动变成负 0.5。线段向左伸，长度只有刚才的一半。',t=>proportional(t,31)]
    ]};

    // 只画稳态输出。没有给出相位，故以输出过零点为时间起点，不暗示输入输出之间的相移。
    function gain(t,a,clip){
      const peak=.8*a, signal=u=>peak*Math.sin(2*tau*u);
      const point=u=>[25+270*u,77-30*(clip?Math.max(-1,Math.min(1,signal(u))):signal(u))];
      return textAt(160,17,'10 赫兹　输入峰值 '+a+' 伏',ink,13)+line(25,77,295,77)+
        (clip?reveal(.55,curve(u=>[25+270*u,77-30*signal(u)],muted,1.6))+
          [1,-1].map(v=>line(25,77-30*v,295,77-30*v,rust,1,'4 3')+textAt(13,81-30*v,v>0?'+1':'−1',rust)).join(''):'')+
        curve(u=>point(u*t),clip?rust:blue)+dot(...point(t),3.5,clip?rust:blue)+
        textAt(160,144,clip?'削顶后，输出峰值只剩 1 伏':'稳态输出峰值 '+peak+' 伏',clip?rust:blue,13);
    }
    scenes['transfer']={title:'输入翻倍，波峰还能长高多少？',frames:[
      ['先看一伏','等启动时的变化过去，再量输出波形从中线到波峰的高度。在 10 赫兹，输出峰值与输入峰值之比为 0.8，所以输入峰值 1 伏时，输出峰值是 0.8 伏。',t=>gain(t,1,false)],
      ['把输入翻倍','保持频率不动，把输入峰值提高到 2 伏。在线性范围内，幅度比仍为 0.8。对照上一幅图，中线到波峰的距离也翻倍了，输出峰值达到 1.6 伏。',t=>gain(t,2,false)],
      ['加上限幅','假如输出只能在正负 1 伏之间摆动，灰线超出虚线的部分就会被削平。波峰和波谷都变了形，拿输入峰值乘 0.8 会高估实际峰值。',t=>gain(t,2,true)]
    ]};

    // 跟着输入一起转，只看本地指针相对输入后退了多少。保留累积角度，整圈时轨迹仍然可见。
    function relativeClock(t,seconds){
      const elapsed=seconds*t, deg=360*elapsed;
      const pos=u=>[74-46*Math.sin(tau*u),75-46*Math.cos(tau*u)];
      const [x,y]=pos(elapsed);
      return curve(u=>pos(u),pale,5)+
        marks(12,i=>dot(...pos(i/12),1.5,muted))+
        curve(u=>pos(u*elapsed),rust,3)+line(74,75,74,29,blue,6)+
        line(74,75,x,y,rust,2.5)+dot(x,y,4,rust)+dot(74,75,4,ink)+
        textAt(74,17,'输入 50 赫兹',blue)+textAt(74,144,'本地 49 赫兹',rust)+
        textAt(224,34,'经过 '+elapsed.toFixed(2)+' 秒',muted,13)+
        textAt(224,72,'累计落后 '+Math.round(deg)+'°',rust,15)+
        textAt(224,108,'表盘相差 '+Math.round(deg)%360+'°',ink,14);
    }
    scenes['pll']={title:'两根指针重合，就算跟上了吗？',frames:[
      ['过了零点一秒','跟着输入一起转，蓝针就一直指向正上方。先不调速，输入走了 5 圈，本地只走了 4.9 圈。橙针落后 0.1 圈，也就是 36°。锁相环可以用这个偏差来调速。',t=>relativeClock(t,.1)],
      ['再看整秒','继续保持原来的两个频率。从起点算起，满一秒时输入转了 50 圈，本地只转了 49 圈。橙针正好落后一整圈，表盘上又重合了，途中却一直在漂移。',t=>relativeClock(t,1)]
    ]};
  }
  {
    // 六组图只使用讲稿中的假设和推算值。每步可以直接跳到终点，也能单独重播。
    const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    const clamp=u=>Math.max(0,Math.min(1,u));
    const reveal=(u,svg)=>'<g opacity="'+clamp(u)+'">'+svg+'</g>';
    const span=(a,b,y,c)=>line(a,y,b,y,c,1.5)+line(a,y-4,a,y+4,c,1.5)+line(b,y-4,b,y+4,c,1.5);
    const curve=(n,p,c,w=2)=>path('M'+repeat(n+1,i=>p(i/n).map(v=>v.toFixed(2)).join(',')+' '),c,w);

    // 比较两种三阶模拟低通，分别缩放频率，使两者在通带边缘都恰好保留 98%。
    // 第一类切比雪夫的三阶多项式为 4u³−3u。第一幅曲线仅放大通带，第二幅显示完整纵轴。
    const familyPlot=(t,zoom)=>{
      const end=zoom?1:2,base=zoom?0.975:0;
      const x=u=>44+254*u/end,y=g=>117-80*(g-base)/(1-base);
      const gain=(u,cheb)=>1/Math.sqrt(1+(1/0.98**2-1)*(cheb?4*u**3-3*u:u**3)**2);
      const draw=(cheb,c)=>{
        const u=end*t;
        return curve(100,s=>[x(s*u),y(gain(s*u,cheb))],c)+dot(x(u),y(gain(u,cheb)),3.5,c);
      };
      return textAt(78,17,'巴特沃斯',blue)+textAt(231,17,'第一类切比雪夫',green)+
        rect(x(0),37,x(1)-x(0),80,pale,0)+line(44,37,44,117)+line(44,117,298,117)+
        textAt(36,41,'1 V',muted,11,'end')+textAt(36,zoom?y(0.98)+4:121,zoom?'0.98':'0',muted,11,'end')+
        (zoom?line(44,y(.98),298,y(.98),rust,1,'4 3'):line(x(1),37,x(1),117,muted,1,'4 3'))+
        draw(false,blue)+draw(true,green)+textAt(44,139,'低频',muted)+
        textAt(x(1),139,'通带边缘',ink,12,zoom?'end':'middle')+
        (zoom?'':textAt(298,139,'两倍频率',muted,12,'end'));
    };
    scenes['filter-families']={title:'留住 98% 的幅度，哪条曲线过关？',frames:[
      ['先划底线','输入峰值为 1 伏，输出最低要有 0.98 伏。把 0.5 分贝的衰减换算成幅度，谷底只剩约 0.944 伏。哪怕只有一个频率掉到这里，整段通带也不合格。',t=>{
        const v=10**(-.5*t/20),x=a=>42+250*(a-.92)/.08;
        return textAt(160,19,'放大看输出峰值（伏）',ink,13)+
          rect(x(.98),31,x(1)-x(.98),70,pale,0)+textAt(261,48,'合格区',green)+
          line(x(.98),28,x(.98),104,green,1.5,'4 3')+line(42,83,292,83)+
          repeat(5,i=>line(42+62.5*i,80,42+62.5*i,89)+textAt(42+62.5*i,105,(.92+.02*i).toFixed(2),i===3?green:muted))+
          dot(x(v),83,5,v<.98?rust:blue)+textAt(x(v),71,v.toFixed(3),v<.98?rust:blue,14)+
          textAt(160,136,'衰减 '+(.5*t).toFixed(2)+' 分贝，输出约 '+v.toFixed(3)+' 伏',ink,13);
      }],
      ['放大通带','把两只三阶低通都调到通带边缘刚好输出 0.98 伏。蓝线在低频附近很平，绿线中途先降后升。只要最低点守住底线，两种设计都能过关。',t=>familyPlot(t,true)],
      ['再看带外','把纵轴拉回到零，继续往高频看。相同阶数、相同通带要求下，绿线在边缘外降得更快。这就是允许通带内有一点起伏，换来的好处。',t=>familyPlot(t,false)]
    ]};

    // 两次调用仅改变块首历史值。横向位置是样本序号，竖虚线标出调用边界。
    const blocks=(t,clear)=>{
      const old=clear?0:10,c=clear?rust:green,out=[5,10,(old+10)/2,10];
      const x=i=>91+62*i,y=v=>112-5*v;
      return textAt(122,15,'第一块',muted)+textAt(246,15,'第二块',muted)+
        line(184,6,184,114,muted,1,'3 3')+textAt(32,38,'输入')+textAt(32,79,'输出')+
        repeat(4,i=>textAt(x(i),38,'10',ink,14))+
        rect(191,47,48,67,pale)+line(74,62,298,62,muted,1,'3 3')+
        repeat(4,i=>{
          const a=clamp(t*3.6-i+.4),color=i===2?c:blue;
          return reveal(a,(i?line(x(i-1),y(out[i-1]),x(i-1)+62*a,y(out[i-1])+(y(out[i])-y(out[i-1]))*a,color,2):'')+
            dot(x(i),y(out[i]),4,color)+textAt(x(i),y(out[i])+17,String(out[i]),color,13));
        })+textAt(160,140,'第三笔用 ('+old+' + 10) ÷ 2 = '+out[2],c,14);
    };
    scenes['engineering']={title:'输入一直是 10，第三笔怎么凹下去了？',frames:[
      ['接着上次算','每次拿上一笔和当前这一笔求平均。开头还没有历史，只好用零，所以第一笔是 5。第二块开始时，上一笔仍然是 10，第三笔就能接着输出 10。',t=>blocks(t,false)],
      ['每块都清零','还是同样四笔输入，这次每进一块就把历史改成零。第三笔被当成了全程第一笔，又算出了 5。若每次分块处都多出凹口，先看函数有没有留下上一笔。',t=>blocks(t,true)]
    ]};

    // 同一时刻取两条余弦的纵坐标。先连续画出 3 毫秒，再叠加采样栅格，观察完全重合的读数。
    const aliasPlot=(t,sample)=>{
      const x=ms=>31+86*ms,y=(ms,f)=>70-32*Math.cos(2*Math.PI*f*ms/1000);
      const trace=(f,c)=>curve(150,u=>[x(u*3*(sample?1:t)),y(u*3*(sample?1:t),f)],c);
      return textAt(80,18,'100 赫兹',blue,13)+textAt(236,18,'900 赫兹',rust,13)+
        line(18,70,303,70,muted,1,'3 4')+
        reveal(sample?1-.66*t:1,trace(900,rust)+trace(100,blue))+
        repeat(4,i=>textAt(x(i),143,i+' 毫秒',muted,11)+(sample?reveal(4*t-i,
          line(x(i),30,x(i),111,muted,1,'3 3')+dot(x(i),y(i,100),5,green)+
          textAt(x(i),124,['1.000','0.809','0.309','−0.309'][i],green,12)):line(x(i),111,x(i),118)));
    };
    scenes['hardware-filters']={title:'快了九倍，采到的四个数怎么一样？',frames:[
      ['看连续波','从同一个波峰出发，蓝线每秒转 100 圈，橙线每秒转 900 圈。只给它们 3 毫秒，蓝线才走了三成，橙线却已经走了两圈又七成。',t=>aliasPlot(t,false)],
      ['每毫秒取点','每毫秒看一眼，橙线前进 0.9 圈，和倒退 0.1 圈落点相同。余弦从波峰向两边走相同距离，高度一样。两条线在四个采样时刻都重合了。',t=>aliasPlot(t,true)],
      ['先压低干扰','采样后，900 赫兹的干扰也出现在 100 赫兹，按频率就分不开了。趁它们还分得开，先用模拟低通压低快波，再采样，留下的干扰就小得多。',t=>{
        const pair=(x,y,g)=>line(x,y,x+106,y)+rect(x+13,y-35,9,35,blue,1)+
          rect(x+83,y-35*g,9,35*g,rust,1)+textAt(x+18,y+15,'100',blue)+textAt(x+88,y+15,'900',rust);
        return textAt(68,21,'采样前',ink,13)+textAt(251,21,'模拟低通后',ink,13)+
          pair(15,77,1)+pair(198,77,1-.88*t)+line(132,58,182,58,muted,2)+
          path('M175 52 L182 58 L175 64',muted,2)+textAt(160,118,'频率（赫兹）',muted)+
          textAt(160,140,'柱高仅示意各频率的幅度',muted,11);
      }]
    ]};

    // 两组都从余弦峰值开始。先保留完整精度求平均，最后才把标注四舍五入。
    const pairMeans=(t,f)=>{
      const samples=Array.from({length:4},(_,i)=>100+2*Math.cos(2*Math.PI*f*i/100));
      const x=i=>74+69*i,y=v=>62-14*(v-100),fmt=v=>String(+v.toFixed(2));
      return textAt(160,15,f+' 赫兹干扰 · 每秒采 100 次',ink)+line(50,62,303,62,muted,1,'3 3')+
        textAt(26,66,'100',muted)+textAt(29,122,'平均',green)+
        repeat(4,i=>dot(x(i),y(samples[i]),3.8,blue)+textAt(x(i),y(samples[i])+(i%2?15:-6),fmt(samples[i]),blue))+
        repeat(3,i=>{
          const a=clamp(t*3-i),m=(samples[i]+samples[i+1])/2,mx=x(i+.5);
          return reveal(a,line(x(i),y(samples[i]),x(i+1),y(samples[i+1]),blue,1.5)+
            line(mx,y(m),mx,105,green,1,'3 3')+dot(mx,y(m),4,green)+textAt(mx,122,fmt(m),green,13));
        })+textAt(160,144,'相邻两点连线的中点就是平均值',muted,11);
    };
    scenes['frequency']={title:'两笔一平均，哪种振动刚好抵消？',frames:[
      ['正好半圈','每次采样，50 赫兹的振动刚好走半圈。这笔比 100 多 2，下一笔就少 2。沿蓝线找到每一对的中点，三个绿点都落在 100 上。',t=>pairMeans(t,50)],
      ['少走一点','只把振动改成 45 赫兹，每步走 0.45 圈。第一笔多了 2，下一笔却只少了约 1.90，平均后还多约 0.05。附近的频率只能减弱，没能完全抵消。',t=>pairMeans(t,45)]
    ]};

    // 三幅图共用同一段假设记录；时间零点固定在目标变化处，最后的 109 按题设已稳定。
    const experiment=(t,k)=>{
      const values=[100,99,101,100,102,104,105,109],x=i=>48+35*i,y=v=>113-(v-99)*7;
      const a=k===0?0:k===1?3:7,b=k===0?2:k===1?6:7;
      return textAt(160,16,['稳定段的最高值和最低值','从目标跳变到第一次达到 105','最终显示值减去目标值'][k],ink,13)+
        rect(x(a)-9,27,x(b)-x(a)+18,93,pale)+
        path('M38 106 H153 V36 H303',rust,1.6)+textAt(28,40,'110',rust)+
        line(38,71,303,71,muted,1,'3 3')+textAt(28,75,'105',muted)+textAt(28,110,'100',muted)+
        path('M'+values.map((v,i)=>x(i)+','+y(v)).join(' '),blue,2)+
        repeat(8,i=>dot(x(i),y(values[i]),3.2,blue))+
        (k===0?line(83,113,83,113-14*t,green,3)+line(83,99,118,99,green,1,'3 3')+
          textAt(83,85,'101',green)+textAt(83,127,'99',green):
          k===1?span(153,153+105*t,122,green)+line(258,71,258,120,green,1,'3 3')+
            textAt(145,56,'0 毫秒',rust,11,'end')+textAt(250,60,'30 毫秒',green,11,'end'):
            line(293,36,293,36+7*t,green,3)+textAt(288,61,'109',green)+textAt(247,31,'目标 110',rust,11))+
        reveal(t*2-.5,textAt(160,144,['峰峰差  101 − 99 = 2','3 个间隔 × 10 毫秒 = 30 毫秒','最终偏差  109 − 110 = −1'][k],green,13));
    };
    scenes['simulation']={title:'同一条曲线，怎样看出稳、快、准？',frames:[
      ['看抖动','先看目标还停在 100 的那段。三笔显示值是 100、99、101，最高与最低相差 2，这叫峰峰差。换参数时复用同一段输入，才能公平比较。',t=>experiment(t,0)],
      ['看速度','橙线从 100 跳到 110，把这一刻记作零。蓝线到 105 就走完了一半。每隔 10 毫秒看一次，经历 100、102、104、105，共等了三个间隔。',t=>experiment(t,1)],
      ['看偏差','图里假设最后稳定在 109，而目标停在 110。用显示值减目标值，得到 −1，负号说明偏低。实际实验要多看几笔，确认读数已经稳定。',t=>experiment(t,2)]
    ]};

    scenes['pressure']={title:'四笔平均，为什么只等了三个间隔？',frames:[
      ['替换旧读数','把第一次采到 30 的时刻记成零。此时还有三笔旧的 20，平均只有 22.5。以后每隔 10 毫秒就换掉一笔旧读数，总和多了 10，平均便多 2.5。',t=>{
        return textAt(37,17,'毫秒',muted)+textAt(157,17,'最近四笔',muted)+textAt(279,17,'平均',muted)+
          repeat(4,i=>{
            const y=39+30*i;
            return reveal(4*t-i,textAt(37,y+4,String(10*i))+
              repeat(4,j=>{
                const x=76+43*j,fresh=j>=3-i;
                return rect(x,y-11,36,22,fresh?pale:'#f1f1f1')+textAt(x+18,y+4,fresh?'30':'20',fresh?blue:muted);
              })+textAt(279,y+4,String(22.5+2.5*i),green,14));
          });
      }],
      ['比较两种延迟','从第一笔新读数开始计时，显示值在 10 毫秒时到达 25，走完一半。到 30 毫秒才追上真实值 30。记录延迟时，得说清是到达一半，还是完全跟上。',t=>{
        const x=i=>65+70*i,y=i=>100-20*i;
        return textAt(77,15,'压力读数',rust)+textAt(238,15,'四笔平均',blue)+
          path('M19 120 H65 V40 H300',rust,2)+line(21,80,300,80,muted,1,'3 3')+textAt(29,73,'25',muted)+
          textAt(29,34,'30',rust)+textAt(29,114,'20',rust)+
          line(65,100,65+210*t,100-60*t,blue,2)+
          repeat(4,i=>reveal(4*t-i,line(x(i),y(i),x(i),122,muted,1,'3 3')+dot(x(i),y(i),4,blue)+
            textAt(x(i)+(i===0?16:0),y(i)-8,String(22.5+2.5*i),blue)+
            textAt(x(i),140,10*i+' 毫秒',i%2?green:muted,11)))+
          reveal(4*t-1,textAt(158,112,'一半',green))+reveal(4*t-3,textAt(247,112,'追上',green));
      }]
    ]};
  }
  {
    // 每一帧都由当前进度直接计算，前后切换、跳至终点时不依赖上一帧的绘图状态。
    const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    const phase=(u)=>Math.min(1,Math.max(0,u));
    const fade=(u,art)=>'<g opacity="'+phase(u)+'">'+art+'</g>';
    const tau=2*Math.PI;
    const trace=(f,c)=>path('M'+repeat(101,i=>f(i/100).join(',')+' '),c,2.2);
    const span=(a,b,y,c)=>line(a,y,b,y,c,1.5)+line(a,y-4,a,y+4,c,1.5)+line(b,y-4,b,y+4,c,1.5);
    const signed=n=>n>0?'+'+n:String(n).replace('-','−');

    // 假设仅有固定偏移。指针的水平投影就是该轴读数，读数本身用微特斯拉标注。
    scenes['nxp-magnetic-calibration']={title:'转完一圈，哪一点才是中心？',frames:[
      ['找两端','让磁力计转一整圈，观察指针在横轴上的投影。最左读到 −30，最右读到 +50。两端正中间是 +10 微特斯拉，恰好比零点偏右。',t=>{
        const x=80+46*Math.cos(t*tau),y=73-46*Math.sin(t*tau);
        return line(12,73,146,73)+line(68.5,18,68.5,127,muted,1,'3 4')+
          trace(u=>[80+46*Math.cos(u*t*tau),73-46*Math.sin(u*t*tau)],blue)+
          line(80,73,x,y,blue,2)+line(x,y,x,73,rust,1.5,'3 2')+
          dot(x,y,4,blue)+dot(x,73,3,rust)+dot(80,73,3,green)+
          line(34,73,34,127,muted,1,'3 4')+line(126,73,126,127,muted,1,'3 4')+
          textAt(34,142,'−30')+textAt(126,142,'+50')+textAt(68.5,142,'0',muted)+
          textAt(233,41,'单轴读数 · 微特斯拉',muted)+
          textAt(233,72,'(−30 + 50) ÷ 2',ink,16)+textAt(233,105,'中心在 +10',green,16);
      }],
      ['整体移回','假设磁场只给读数加了固定偏移，就把每笔读数都减去 10。两端一起向左移，间距保持 80。若只扫过一小段弧，漏掉任一端都会算偏。',t=>{
        const row=(y,b,c)=>span(156+2.5*(b-40),156+2.5*(b+40),y,c)+[-40,0,40].map(v=>{
          const x=156+2.5*(b+v);
          return dot(x,y,4,c)+textAt(x,y-11,signed(Math.round(b+v)),c,13);
        }).join('');
        return line(156,12,156,120,muted,1,'3 4')+row(38,10,rust)+row(108,10*(1-t),green)+
          textAt(83,70,'每笔减 10',ink)+textAt(160,141,'零点对齐，量程宽度不变 · 微特斯拉',muted);
      }]
    ]};

    scenes['adi-vibration-chain']={title:'快慢两种振动，怎么留下了同一串数？',frames:[
      ['看转过几圈','每秒采 4000 次。两次采样之间，3 千赫兹的指针正转四分之三圈，1 千赫兹的指针反转四分之一圈。都从右边出发，终点正好重合。',t=>{
        const dial=(x,step,c)=>{
          const point=u=>[x+38*Math.cos(tau*u*step),71-38*Math.sin(tau*u*step)];
          const [a,b]=point(t);
          return line(x-44,71,x+44,71)+line(x,27,x,115)+
            trace(u=>point(u*t),c)+line(x,71,a,b,c,2)+dot(x,71,3,c)+dot(a,b,4,c)+
            textAt(x,17,step>0?'3 千赫兹':'1 千赫兹',c)+textAt(x,139,step>0?'正转 ¾ 圈':'反转 ¼ 圈',c,14);
        };
        return dial(80,.75,blue)+dial(240,-.25,green);
      }],
      ['对齐八次采样','读指针的水平投影，正反转相同角度得到的余弦值一样。看八条竖线，两排圆点依次是 1、0、−1、0，再重复一次。两次采样之间的波峰就这样漏掉了。',t=>{
        const X=n=>58+n*34;
        const wave=(y,f,c)=>line(49,y,308,y)+textAt(26,y+4,f+' kHz',c)+
          trace(u=>[X(u*7),y-19*Math.cos(tau*f*7*u/4)],c)+
          repeat(8,i=>dot(X(i),y-19*Math.cos(tau*f*i/4),3.5*phase(8*t-i),c));
        return repeat(8,i=>line(X(i),12,X(i),120,muted,1,'2 4')+
          textAt(X(i),141,['1','0','−1','0'][i%4],ink,13))+
          wave(36,3,blue)+wave(96,1,green);
      }]
    ]};

    // 探头到底部正好画成 100 个单位，液面位置与示例中的 0.34 米空气间隙严格成比例。
    const tank=()=>rect(57,58,111,66,pale,0)+path('M56 20 V125 H169 V20',ink,2)+
      rect(92,11,40,13,ink)+line(57,58,168,58,blue,2)+
      textAt(112,96,'液体',blue,14)+textAt(113,144,'罐底',muted)+textAt(31,28,'探头');
    scenes['ti-ultrasonic-level']={title:'回波走了多远，液面又有多高？',frames:[
      ['追踪回波','计时从发出声波开始，到探头听见回声才停。按每秒 340 米算，2 毫秒里走了 0.68 米。去程和回程各占一半，所以空气间隙只有 0.34 米。',t=>{
        const depth=1-Math.abs(t*2-1);
        return tank()+line(112,24,112,58,muted,1,'2 3')+
          line(112,24,112,24+34*depth,rust,2)+dot(112,24+34*depth,4,rust)+
          textAt(80,47,'↓',rust,17)+textAt(144,47,'↑',green,17)+
          textAt(244,28,(2*t).toFixed(1)+' 毫秒',rust,16)+
          textAt(244,57,'往返路程',muted)+textAt(244,78,(.68*t).toFixed(2)+' 米',ink,17)+
          fade((t-.65)*3,textAt(244,114,'单程 0.34 米',green,14));
      }],
      ['换到罐底量','把尺子的零点放到罐底。假设探头距罐底 1 米，先从上方量出 0.34 米的空隙，剩下从液面到罐底的 0.66 米才是液位。',t=>{
        const measure=(x,y1,y2,c)=>line(x,y1,x,y2,c,2)+line(x-4,y1,x+4,y1,c)+line(x-4,y2,x+4,y2,c);
        return tank()+measure(41,24,124,ink)+textAt(21,79,'1 米')+
          measure(188,24,58,rust)+textAt(248,45,'空隙 0.34 米',rust)+
          measure(188,124-66*t,124,green)+textAt(248,96,'液位 '+(.66*t).toFixed(2)+' 米',green,14);
      }]
    ]};

    // 长条只表现统一标度下的相对大小，不把各级变换的实际中间结果等同于峰值。
    const scaleSteps=(t,reverse)=>repeat(4,i=>{
      const y=25+i*33,c=i===3?green:blue,q=phase(t*3-i+1);
      const width=174*Math.pow(.5,reverse?3-i:i);
      const label=reverse?String(100*2**i):['1','1/2','1/4','1/8'][i];
      return textAt(15,y+4,i?(reverse?'乘回 2':'除以 2'):(reverse?'读到':'原标度'),muted,12,'start')+
        rect(76,y-6,174,12,pale,2)+rect(76,y-6,width*q,12,c,2)+
        fade(q,textAt(277,y+5,label,c,15));
    });
    scenes['ti-fixed-point-fft']={title:'谱峰只剩八分之一，少掉的数去哪了？',frames:[
      ['连缩三级','定点运算能装下的数有上限。为了给后面的运算留空间，假设每一级都把结果减半。只追踪这三个缩放因子，原来的一整条就只剩下八分之一。',t=>scaleSteps(t,false)],
      ['逐级乘回','如果读到的峰值是 100，把三次减半倒过来，依次得到 200、400、800。这里恢复的是数值标度。若中途已经削顶，丢掉的峰尖就找不回来了。',t=>scaleSteps(t,true)]
    ]};

    // 两列都从各自保存的状态出发，第二列先减半再向下截到十分位。
    const stateBars=(n,t)=>{
      const ideal=[.3,.15,.075],stored=[.3,.1,0];
      const a=ideal[n-1]*(1-t)+ideal[n]*t;
      const b=stored[n-1]*(1-.5*phase(t*2))+(stored[n]-stored[n-1]/2)*phase(t*2-1);
      const bar=(x,v,c,label)=>rect(x-22,112-v*240,44,v*240,c,2)+
        textAt(x,103-v*240,String(Number(v.toFixed(3))),c,14)+textAt(x,136,label,c);
      return repeat(4,i=>line(48,112-24*i,290,112-24*i,muted,1,'2 4')+
        textAt(26,116-24*i,(i/10).toFixed(1),muted,11))+
        bar(105,a,blue,'理想状态')+bar(229,b,rust,'只存十分位');
    };
    scenes['arm-biquad-state-precision']={title:'同样减半，哪一拍开始丢数？',frames:[
      ['第一拍','两边都从 0.3 出发，减半得到 0.15。右边只能存下完整的十分之一，向下截断后只剩 0.1。看右边柱顶，它先停在两条刻度之间，再落到下一格。',t=>stateBars(1,t)],
      ['第二拍','左边沿用 0.15，减半得到 0.075。右边只能从上次存下的 0.1 出发，减半得到 0.05，连一个十分之一都凑不够。显示更多小数位也救不回这段尾巴。',t=>stateBars(2,t)]
    ]};

    // 横轴只画稳态时钟，示意每八次输入对应一次输出，不指定启动时的第一点位置。
    const clocks=(t,measure)=>textAt(15,19,'输入每秒 64000 点',blue,13,'start')+
      repeat(3,k=>rect(15+96*k,29,91,30,pale)+repeat(8,j=>{
        const x=19+96*k+12*j;
        return line(x,51,x,51-16*phase(24*t-8*k-j),blue,3);
      }))+
      line(15,87,301,87)+repeat(3,k=>{
        const x=103+96*k;
        return line(x,60,x,87,muted,1,'3 3')+dot(x,87,5*phase(24*t-8*k-7),green);
      })+textAt(15,139,'输出每秒 8000 点',green,13,'start')+
      (measure?span(199,199+96*measure,109,green)+textAt(247,137,'125 微秒',green,14):textAt(248,137,'每 8 笔出 1 笔',muted));
    scenes['amd-cic-decimation-contract']={title:'每八笔出一个结果，要等多久？',frames:[
      ['数输入节拍','每根短线代表一次输入。积分梳状滤波器先处理信号，再按八倍抽取。稳定后每收到八笔就产生一个输出，所以每秒 64000 笔变成每秒 8000 笔。',t=>clocks(t,0)],
      ['量输出间隔','看相邻两个绿点。把一秒的 100 万微秒平均分成 8000 份，每份是 125 微秒。这个间隔描述稳定后的节奏，开机多久才有第一笔有效结果还要另测。',t=>clocks(1,t)]
    ]};

    // 每格 1 伏平方。将五格合成等面积正方形，边长对应有效值。
    scenes['ni-psd-window-normalization']={title:'频谱下面这块面积，能换成多少伏？',frames:[
      ['铺满五格','每个长方形高 2 伏平方每赫兹，宽半赫兹。高乘宽，赫兹消掉，一格贡献 1 伏平方。沿频率轴把五格面积相加，这段频带的均方值就是 5 伏平方。',t=>
        textAt(160,20,'功率谱密度 · 伏平方每赫兹',muted)+line(44,103,298,103)+
        line(44,41,44,103)+textAt(26,47,'2')+
        repeat(5,i=>rect(44+50*i,43,50,60,pale,0)+
          rect(44+50*i,43,50*phase(5*t-i),60,blue,0)+line(44+50*i,43,44+50*i,103,pale)+
          fade(5*t-i,textAt(69+50*i,78,'1 V²','#fff',13)))+
        span(44,94,114,ink)+textAt(69,136,'0.5 赫兹')+textAt(217,136,'合计 5 伏平方',green,14)],
      ['面积开方','把五格拼成的长方形变成正方形，整个过程保持面积为 5 伏平方。正方形的边长乘自己就是面积，所以边长等于 5 的平方根，约 2.24 伏，这就是有效值。',t=>{
        const w=220+(44*Math.sqrt(5)-220)*t,h=5*44*44/w;
        return rect(160-w/2,64-h/2,w,h,green,0)+textAt(160,69,'5 伏平方','#fff',15)+
          span(160-w/2,160+w/2,121,green)+textAt(160,144,'√5 ≈ 2.24 伏',green,15);
      }]
    ]};

    const gate=(t,wide)=>{
      const row=(y,limit,u)=>{
        const ok=limit>=6,w=limit*13;
        return rect(160-w,y-10,2*w,20,pale)+span(160-w,160+w,y,blue)+
          dot(160+78*u,y,5,ok?green:rust)+textAt(238,y-15,'+6',ok?green:rust,13)+
          textAt(160-w,y+26,signed(-Math.round(limit)),blue)+textAt(160+w,y+26,signed(Math.round(limit)),blue)+
          fade((u-.7)*4,textAt(160,y-17,ok?'通过':'拒绝',ok?green:rust,14));
      };
      return line(160,31,160,144,muted,1,'3 4')+row(40,3,wide?1:t)+
        (wide?row(112,3+6*t,1):textAt(160,111,'允许范围是 −3 到 +3',blue,14))+
        textAt(160,66,'0',muted);
    };
    scenes['px4-innovation-gating-contract']={title:'测量总比预测多 6，为什么结果不同？',frames:[
      ['先看窄门限','从测量值里减去预测值，得到的差叫新息。假设新息的标准差是 1，取三倍标准差就允许上下偏差各 3。圆点在 +6，落在右边界之外，这次拒绝。',t=>gate(t,false)],
      ['改变标准差','让下方的预期波动变大，标准差从 1 增至 3。按同一条三倍规则，边界就从 ±3 扩到 ±9。圆点没动，却已经落进范围。通过只表示这次没有超限。',t=>gate(t,true)]
    ]};

    scenes['nxp-allan-averaging-contract']={title:'先涨 2 再跌 2，就算稳定吗？',frames:[
      ['只比相邻段','把记录分成等长且互不重叠的三段，横线是各段均值。从 10 升到 12，差是 +2，再从 12 降到 10，差是 −2。只看首尾会漏掉中间的起伏。',t=>
        repeat(3,i=>{
          const x=18+i*96,y=i===1?44:97;
          return line(x,y,x+84,y,blue,4)+textAt(x+42,y-13,i===1?'12':'10',blue,15)+
            textAt(x+42,136,['第一段','第二段','第三段'][i],muted);
        })+repeat(2,i=>{
          const x=108+i*96,y=i?44:97,u=phase(t*2-i),end=y+(i?53:-53)*u;
          return line(x,y,x,end,rust,2)+dot(x,end,3,rust)+fade(u,textAt(x+(i?23:-23),71,i?'−2':'+2',rust,14));
        })],
      ['平方再平均','把相邻差各自平方，两项都变成 4，平均仍是 4。按艾伦方差的定义再除以 2，得 2。开方得艾伦偏差约 1.41。只有这三段数据，还看不出长期趋势。',t=>
        repeat(2,i=>{
          const x=18+66*i;
          return textAt(x+26,26,i?'(−2)²':'(+2)²',blue,14)+rect(x,40,52,52,pale,0)+
            rect(x,40,52*phase(2*t),52,blue,0)+fade(2*t,textAt(x+26,72,'4','#fff',18));
        })+textAt(77,120,'平均为 4',blue,14)+fade(2*t-1,textAt(234,37,'艾伦方差',muted)+
          textAt(234,61,'4 ÷ 2 = 2',ink,16)+textAt(234,94,'艾伦偏差',muted)+textAt(234,119,'√2 ≈ 1.41',green,16))]
    ]};

    // 近距离观察过零点，纵坐标按正弦函数计算。另取波峰作对照，避免把单点误差当作全段噪声。
    scenes['adi-sampling-jitter-budget']={title:'同样晚采一微秒，哪条波偏得多？',frames:[
      ['放大过零点','把两个峰值都是 1 伏的正弦波对准上升过零点。竖线向右走 1 微秒，两条曲线在这段时间里几乎是直线。蓝线更陡，同样晚采，读数就多偏了一截。',t=>{
        const X=u=>36+166*u,Y=(f,u)=>113-13*Math.sin(tau*f*1e-6*u)*1000;
        return line(36,15,36,113)+line(36,113,218,113)+line(X(t),18,X(t),118,rust,1.5,'3 3')+
          [1000,100].map((f,i)=>{
            const c=i?green:blue;
            return trace(u=>[X(u),Y(f,u)],c)+dot(X(t),Y(f,t),4,c)+
              textAt(265,32+i*63,f+' 赫兹',c)+textAt(265,52+i*63,(Math.sin(tau*f*1e-6*t)*1000).toFixed(2)+' 毫伏',c,14);
          }).join('')+textAt(36,138,'0')+textAt(189,138,'1 微秒',rust);
      }],
      ['换到波峰','换个位置看同一条波。在过零点附近，时间偏一点，电压就会变很多。波峰处的切线却是水平的，附近的电压几乎没变。图中放大了时间偏移，方便对照。',t=>
        repeat(2,i=>{
          const x=79+162*i,y=u=>84-46*Math.sin((u+i)*Math.PI/2),v=.4*t;
          return trace(u=>[x+59*(2*u-1),y(2*u-1)],blue)+
            line(x,y(0),x+59*v,y(0),muted,1.5,'3 2')+line(x+59*v,y(0),x+59*v,y(v),rust,3)+
            dot(x,y(0),3.5,blue)+dot(x+59*v,y(v),3.5,rust)+textAt(x,19,i?'波峰附近':'上升过零',ink,14);
        })+textAt(160,146,'横向偏移相同，比较竖向高度差',muted)]
    ]};
  }
  {
    // 分组内的图形都可以单独停在任一进度，切换步骤时不需要保留上一幅图。
    const drawN=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const limit=u=>Math.min(1,Math.max(0,u));
    const show=(u,art)=>'<g opacity="'+limit(u)+'">'+art+'</g>';
    const tau=2*Math.PI;
    const ring=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+c+'"/>';
    const sign=v=>v===1?'+1':'−1';

    // 两点的模都是根号二。角弧从正横轴逆时针扫过，屏幕纵轴方向与数学坐标相反。
    const compass=()=>ring(72,75,48,pale)+line(12,75,134,75)+line(72,16,72,135)+
      textAt(140,79,'x',muted)+textAt(72,12,'y',muted)+dot(72,75,2.5,ink);
    const ray=(a,r,c)=>line(72,75,72+r*Math.cos(a),75-r*Math.sin(a),c,2.6)+
      dot(72+r*Math.cos(a),75-r*Math.sin(a),4,c);
    scenes['ti-sincos-angle-interpolation']={title:'指针掉了个头，斜率为什么没变？',frames:[
      ['只看比值','从原点指向右上角，横纵坐标都是 1。把指针掉个头，两个数同时变成 −1。纵坐标除以横坐标，两次都得 1，光看商就丢掉了方向。',t=>
        compass()+ray(tau/8,48,blue)+ray(tau/8+tau*t/2,48,rust)+
        textAt(232,29,'右上方  (1, 1)',blue)+textAt(232,51,'1 ÷ 1 = 1',blue,15)+
        show(4*t-3,textAt(232,89,'左下方  (−1, −1)',rust)+textAt(232,111,'(−1) ÷ (−1) = 1',rust,15))+
        textAt(160,147,'同一条直线，两个相反的方向',ink)],
      ['转过半圈','用双参数反正切 atan2(y, x) 分别读两个符号。从正横轴逆时针量，蓝针在 45°。橙针算出的 −135° 加上一圈就是 225°，两针相隔 180°。',t=>{
        const a=tau*t*5/8;
        return compass()+ray(tau/8,48,blue)+ray(a,48,rust)+
          path('M100 75 A28 28 0 '+(a>Math.PI?1:0)+' 0 '+(72+28*Math.cos(a))+' '+(75-28*Math.sin(a)),rust,2)+
          textAt(228,33,'蓝针  45°',blue,14)+textAt(228,73,'橙针  '+Math.round(t*225)+'°',rust,16)+
          show(t*5-4,textAt(228,105,'−135° + 360° = 225°',ink))+textAt(160,147,'这里量的是一个电周期内的角度',muted);
      }]
    ]};

    // 用同一条数轴对照均值与中值。第一组的两张卡片沿相反弧线换位，第二组已有序。
    function rankThree(t,two){
      const row=two?[9,100,101]:[9,100,11],mid=two?100:11,mean=two?70:40;
      const x=v=>22+v*2.52;
      const cards=drawN(3,i=>{
        const side=two||!i?0:i===1?1:-1;
        const cx=64+96*(i+side*t),cy=47+side*15*Math.sin(Math.PI*t);
        const c=row[i]===mid?green:row[i]>=100?rust:ink;
        if(two&&i===2)return rect(cx-28,cy-13,56,26,pale,7)+show(1-2*t,textAt(cx,cy+5-8*t,11,ink,16))+
          show(2*t,textAt(cx,cy+5+13*(1-t),101,rust,16));
        return rect(cx-28,cy-13,56,26,pale,7)+textAt(cx,cy+5,row[i],c,16);
      });
      return textAt(160,14,two?'两个大数占了两席':'从小到大排',muted)+cards+
        line(22,107,299,107)+textAt(22,122,'0',muted,11)+textAt(299,122,'110',muted,11)+
        show(3*t-2,line(160,62,x(mid),102,green,1.5,'3 3')+dot(x(mid),107,4,green)+
          textAt(x(mid)+(two?4:-4),88,'中值 '+mid,green))+
        dot(x(mean),107,4,rust)+line(x(mean),110,x(mean),124,rust)+textAt(x(mean),140,'平均 '+mean,rust,13);
    }
    scenes['intel-median-stream-contract']={title:'三个数里，谁坐中间？',frames:[
      ['一个尖峰','依次收到 9、100、11。让后两张卡片交换位置，排好队后中间是 11，仍靠近 9。平均数要把 100 也加进去，算出来是 40，离那两个小数就远了。',t=>rankThree(t,false)],
      ['两个尖峰','把第三笔换成 101。现在 9、100、101 已经从小到大排好，中值升到 100，平均值为 70。三个数里有两个都偏高，中间那一席也落到大数手里了。',t=>rankThree(t,true)]
    ]};

    // 每列对应同一时刻，虚线只分隔数据块。乘积根据当前参考信号逐列计算。
    function lockGrid(t,restart){
      const x=[1,-1,1,-1,1,-1],ref=x.map((v,i)=>restart&&i>=3?-v:v);
      const prod=x.map((v,i)=>v*ref[i]),sum=prod.reduce((a,b)=>a+b,0);
      return textAt(122,16,'第一块',muted)+textAt(242,16,'第二块',restart?rust:muted)+line(182,21,182,116,muted,1,'3 3')+
        drawN(3,j=>{
          const y=37+31*j;
          return textAt(28,y+4,['输入','参考','乘积'][j])+drawN(6,i=>{
            const cx=82+40*i,v=[x,ref,prod][j][i],c=j===2?(v>0?green:rust):j===1?blue:ink;
            return show(j?6*t-i:1,(j===2?rect(cx-16,y-12,32,24,pale,6):'')+textAt(cx,y+5,sign(v),c,14));
          });
        })+show(6*t-5,textAt(160,139,sum?'六个 +1，平均为 1':'三正三负，平均为 0',sum?green:rust,14));
    }
    scenes['microchip-lockin-continuity']={title:'分块以后，第四笔该配哪个符号？',frames:[
      ['接着交替','锁相检测先让输入与参考逐笔相乘，再求平均。跨过虚线时，参考接着上一笔从正变负。第四笔负负得正，六次乘积都为 +1，平均还是 1。',t=>lockGrid(t,false)],
      ['从头开始','每三笔就让参考从 +1 重新开始。第四笔输入为 −1，参考却是 +1，第二块三个乘积全翻了符号。两块恰好抵消，明明有输入，平均却读到零。',t=>lockGrid(t,true)]
    ]};

    // 上下两轨用相同的纵向比例。重排示例只交换读数的时间顺序，保留两路各三次。
    function converterTrack(y,offsets,t,color){
      return line(52,y,302,y,muted,1,'3 3')+textAt(28,y+4,'100',muted)+drawN(6,i=>{
        const x=70+43*i,d=offsets[i],u=limit(t*6-i),end=y-d*15*u;
        return line(x,y,x,end,color,2.5)+dot(x,end,3.2,color)+show(u,textAt(x,end+(d>0?-6:15),100+d,color,11));
      });
    }
    const alternating=[1,-1,1,-1,1,-1];
    scenes['adi-interleaving-randomization']={title:'平均刚好是 100，为什么还有杂波？',frames:[
      ['轮流读数','把输入固定在 100。甲路总多读 1，乙路总少读 1。两路交替工作，六笔的平均刚好等于 100，可高低起伏每两笔就重复，频率正好是采样率的一半。',t=>
        textAt(160,17,'同一个输入，两路偏差相反',ink)+drawN(6,i=>textAt(70+i*43,39,i%2?'乙':'甲',muted))+
        converterTrack(78,alternating,t,blue)+show(t*3-2,drawN(3,i=>line(56+i*86,117,127+i*86,117,blue,2))+
        textAt(160,140,'每两笔重复一次',blue,13))],
      ['打散顺序','上排按甲乙交替，下排试着把六笔重新排一次。原来整齐的高低拍子被打断了，但每笔离 100 仍差 1。只看某个频率的尖峰变矮，不能断定总误差变小。',t=>
        converterTrack(34,alternating,1,blue)+converterTrack(101,[1,1,-1,1,-1,-1],t,rust)+
        textAt(160,147,'两排的误差平方和都为 6',ink)]
    ]};

    // 键盘四行对应低频组，四列对应高频组。两条亮带必须相交才可能选中按键。
    function keypad(t,valid){
      const rows=[697,770,852,941],cols=[1209,1336,1477,1633],keys='123A456B789C*0#D';
      return rect(43,28,146,24,pale,5)+line(44,40,44+144*t,40,blue,1.3)+
        (valid?line(62,26,62,26+104*t,green,2):line(44,66,44+144*t,66,rust,1.6))+
        drawN(4,i=>textAt(23,44+26*i,rows[i],i===0?blue:i===1&&!valid?rust:muted,11)+
          textAt(62+36*i,17,cols[i],!i&&valid?green:muted,11))+
        drawN(16,i=>{
          const x=62+36*(i%4),y=40+26*Math.floor(i/4),hit=valid&&!i;
          return dot(x,y,10,hit?green:pale)+textAt(x,y+4,keys[i],hit?'#fff':ink);
        })+textAt(254,36,'697 Hz',blue,14)+textAt(254,61,valid?'1209 Hz':'770 Hz',valid?green:rust,14)+
        show(t*2-1,textAt(254,92,valid?'一行一列':'只有两行',ink)+textAt(254,115,valid?'候选键 1':'无法选键',valid?green:rust,14))+
        textAt(116,147,'行、列频率单位均为 Hz',muted,11);
    }
    scenes['ti-dtmf-validation-contract']={title:'两声同时响，能定位到哪个电话键？',frames:[
      ['两条横线','电话按键用双音多频信号编码。低频选行，高频选列。697 和 770 赫兹都在低频组，亮起的是两条平行的横线，没有列可选，也就找不到交点。',t=>keypad(t,false)],
      ['找交点','保留 697 赫兹，把另一声换成 1209 赫兹。第一行和第一列交在数字 1 上。这里只检查频率分组，真要认定按键，还得看两声持续多久、强弱是否合适。',t=>keypad(t,true)]
    ]};

    // 每格只表示一个数值单位，取走的三格是旧模型给出的估计量。
    const blocks=(count,x,y,c)=>drawN(count,i=>rect(x+25*i,y,21,17,c,3));
    scenes['ti-aec-double-talk-freeze']={title:'两边同时说话，暂停学习后还能消回声吗？',frames:[
      ['沿用旧模型','假设麦克风读到 8，旧模型估计回声是 3。两边同时说话时，先固定模型系数，避免把本地人声也学进去。模型仍在工作，扣掉橙色三格，剩下 5。',t=>
        textAt(160,18,'麦克风读数 8',ink,14)+blocks(8,62,31,pale)+blocks(5,62,31,green)+blocks(3,187,31+45*t,rust)+
        show(3*t-2,textAt(120,76,'留下 5',green,14)+textAt(223,110,'估计回声 3',rust))+
        textAt(160,139,'系数固定，仍然计算 8 − 3 = 5',ink,13)],
      ['直接放行','比较同一笔输入。沿用旧模型，输出是 5。跳过消回声这一步，8 就全部通过。房间里的回声路径若已经变化，旧模型估得不准，留下的 5 里还可能有回声。',t=>
        textAt(160,18,'相同输入，两条处理路径',ink)+textAt(45,52,'沿用模型',green)+textAt(45,99,'直接放行',blue)+
        blocks(8,86,39,pale)+blocks(5,86,39,green)+blocks(8,86,86,pale)+
        drawN(8,i=>show(8*t-i,blocks(1,86+25*i,86,blue)))+textAt(299,52,5,green,15)+
        show(8*t-7,textAt(299,99,8,blue,15))+textAt(160,137,'两路输出相差 3',ink,13)]
    ]};

    // 一毫秒拆成 24 等份，时间窗含左端、不含右端。余量图只计算笔数，不假定滤波输出值。
    scenes['adi-rational-src-phase-contract']={title:'每来一笔要输出一笔半，半笔放哪儿？',frames:[
      ['对准时钟','同样长的 1 毫秒，输入有 8 笔，输出要有 12 笔。先把每个输入间隔分成三份，得到 24 个时间格。插值滤波后每隔两格取一次，正好留下 12 笔。',t=>
        textAt(173,16,'同一个 1 毫秒窗口',ink)+drawN(3,j=>{
          const step=[3,1,2][j],y=40+j*34,c=[blue,muted,green][j];
          return textAt(29,y+4,[8,24,12][j]+' 笔',c)+line(56,y,296,y,pale,1.5)+
            drawN(24/step,i=>show(j?24*t-i*step:1,dot(56+i*step*10,y,j===1?2.6:4,c)));
        })+line(296,26,296,119,muted,1,'3 3')+textAt(160,141,'8 × 3 ÷ 2 = 12',green,14)],
      ['攒下半笔','从零余量开始，每来一笔就攒下三个半格。第一轮输出一笔，余下半格带到下一轮，刚好够再输出两笔。若每轮都把余量丢掉，八轮就只能输出八笔。',t=>{
        let carry=0,count=0;
        const columns=drawN(8,i=>{
          const n=Math.floor((carry+3)/2),x=82+i*29;
          carry=(carry+3)%2;
          count+=n;
          return textAt(x,21,i+1,muted)+show(t*8-i,
            drawN(n,k=>rect(x-9,58-17*k,18,14,green))+
            textAt(x,90,carry?'½':'0',carry?rust:muted,15)+textAt(x,114,count,ink,13));
        });
        return textAt(36,21,'第几笔',muted)+textAt(36,63,'本轮输出',green)+textAt(36,90,'余量',rust)+
          textAt(36,114,'累计')+columns+line(67,27,300,27,pale)+textAt(160,143,'每个绿块表示一笔输出',green);
      }]
    ]};

    // 用 0.1 秒展示一个和十个周期。速度按正弦加速度的稳态积分绘制，两个频率共用纵轴。
    function vibration(t,speed){
      const wave=drawN(2,j=>{
        const c=j?rust:blue,y=45+57*j,f=j?100:10,amp=speed?200/f:20;
        const val=u=>y-amp*Math.sin(tau*(f/10)*u-(speed?tau/4:0));
        const d='M'+drawN(201,i=>(69+168*i/200)+' '+val(i/200)+' ');
        return textAt(34,y+4,f+' Hz',c)+line(69,y,237,y,muted,1,'3 3')+path(d,c,1.8)+
          dot(69+168*t,val(t),3.4,c)+textAt(275,y+4,speed?(j?'1.59':'15.92'):'1',c,14);
      });
      return textAt(153,15,'同样的 0.1 秒',ink)+textAt(275,15,'峰值',muted)+
        line(69+168*t,23,69+168*t,124,pale,2)+wave+
        textAt(160,146,speed?'速度（毫米/秒）':'加速度（米/秒²）',muted);
    }
    scenes['adi-vibration-velocity-band']={title:'加速度峰值一样，哪一种振动的速度更大？',frames:[
      ['看变向快慢','两条正弦曲线的加速度峰值都是 1 米/秒²。在 0.1 秒里，蓝线走完一轮，橙线走完十轮。橙线很快就从正转负，留给速度往同一方向变化的时间更短。',t=>vibration(t,false)],
      ['换成速度','把加速度随时间累加，就能看出速度怎样变化。对单个稳定正弦分量，速度峰值等于加速度峰值除以 2πf。频率增至十倍，橙线的速度峰值就只剩蓝线的十分之一。',t=>vibration(t,true)]
    ]};

    // 标尺只画同一频率分量的幅度，避免在未知滤波器相位时画出虚构的时移。
    function gainBars(t,backward){
      const bars=drawN(backward?3:2,i=>{
        const y=34+34*i,c=[muted,blue,green][i],a=[1,0.8,0.64][i],u=i===(backward?2:1)?t:1;
        const left=backward&&i===2?68+180*a*(1-u):68;
        return textAt(36,y+4,['输入','正向 →','← 反向'][i],c)+rect(68,y-7,180,14,pale)+
          rect(left,y-7,180*a*u,14,c)+show(3*u-2,textAt(279,y+5,a,c,15));
      });
      return textAt(158,14,'目标频率的相对峰值',ink)+bars+
        textAt(160,139,backward?'0.8 × 0.8 = 0.64':'1 × 0.8 = 0.8',backward?green:blue,15);
    }
    scenes['scipy-forward-backward-contract']={title:'倒过来再滤一次，损失的幅度会回来吗？',frames:[
      ['顺着滤','只盯住一个频率，把它的输入峰值记为 1。假设滤波器每次让这个频率保留八成幅度，正向处理一遍，蓝条就剩 0.8。下一遍也要从这个数开始算。',t=>gainBars(t,false)],
      ['倒着滤','把第一次的结果倒过来，再用同一滤波器处理。两次相移相互抵消，幅度却又乘了一次 0.8，剩下 0.64。这里只看长记录中段，反向处理还需要后续样本。',t=>gainBars(t,true)]
    ]};

    // 每转三次冲击，用半个冲击间隔作起始偏移，避免窗口两端重复计数。
    function impulseRows(t,byAngle){
      return textAt(182,15,byAngle?'相同转角 · 各取一圈':'相同时间 · 各取 0.1 秒',ink)+
        drawN(2,j=>{
          const c=j?rust:blue,y=62+j*51,n=byAngle?3:3*(j+1);
          return textAt(38,y-9,j?'1200':'600',c,14)+textAt(38,y+5,'转/分',muted,11)+
            line(74,y,290,y)+line(74,y-29,74,y+3,pale)+line(290,y-29,290,y+3,pale)+
            drawN(n,i=>{
              const x=74+(i+0.5)*216/n,u=limit(t*n-i);
              return path('M'+(x-5)+' '+y+' L'+x+' '+(y-27*u)+' L'+(x+5)+' '+y,c,2)+
                dot(x,y-27*u,2.8,c);
            });
        })+textAt(160,142,byAngle?'每圈都是 3 次，仍为 3 阶':'3 次对应 30 Hz，6 次对应 60 Hz',ink,13);
    }
    scenes['ni-order-angle-resampling']={title:'轴转快一倍，冲击也变多了吗？',frames:[
      ['按时间数','轴每转一圈就冲击三次。每分钟 600 转，等于每秒 10 圈，在 0.1 秒内能数到三次冲击。提速到每分钟 1200 转，同样时间走了两圈，冲击也增到六次。',t=>impulseRows(t,false)],
      ['按转角数','跟着转轴，每转过相同角度就取一个点，把两段记录各自的一圈铺满横轴。现在两排尖峰对齐了。每圈重复几次就叫几阶，这个随轴同步的特征始终是 3 阶。',t=>impulseRows(t,true)]
    ]};
  }
  {
    // 所有位置和读数从当前进度推导，直接跳步时只需要重画这一帧。
    const draw=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const clip=u=>Math.min(1,Math.max(0,u));
    const fade=(u,art)=>'<g opacity="'+clip(u)+'">'+art+'</g>';
    const span=(x,end,y,c)=>line(x,y,end,y,c,1.6)+line(x,y-4,x,y+4,c,1.6)+line(end,y-4,end,y+4,c,1.6);
    const wave=(n,xy,c,w=2)=>path('M'+draw(n+1,i=>xy(i/n).join(',')+' '),c,w);
    const tile=(x,y,v,c)=>rect(x-17,y-11,34,22,pale)+textAt(x,y+5,v,c,14);

    // 每行右移一格，对应卷积核的三个 1。下一帧按四点周期将尾部加回去。
    const column=i=>43+i*47;
    const sum=[1,3,6,9,7,4];
    scenes['mathworks-fft-block-convolution']={title:'最后两个数怎么跑到了开头？',frames:[
      ['错开相加','滤波核里有三个 1，相当于把输入抄三遍，每遍向右挪一格。竖着看第四列，4、3、2 加起来是 9。最下面的 4 一直排到了第六格。',t=>
        draw(3,j=>fade(3*t-j+1,draw(4,i=>tile(column(i+j*clip(3*t-j+1)),19+28*j,i+1,blue))))+
        line(23,93,297,93)+fade(5*t-4,draw(6,i=>textAt(column(i),115,sum[i],i<4?ink:green,16)))+
        textAt(160,141,'四点输入 + 三点滤波核 − 1 = 六点输出',muted)],
      ['只留四格','只做四点变换，输出每四格绕回一次。尾巴上的 7 加到第一个数，4 加到第二个数，开头就变成 8 和 7。把输入和滤波核都补零到六点就能分开。',t=>
        textAt(160,17,'六点时，每一格各占一个位置',green)+
        draw(6,i=>tile(column(i),38,sum[i],i<4?ink:rust))+
        draw(2,i=>line(column(i+4),51,column(i),85,rust,1,'3 3')+
          dot(column(i+4-4*t),51+34*t,4,rust))+
        draw(4,i=>tile(column(i),100,[8,7,6,9][i],i<2?rust:ink))+
        textAt(252,105,'四点结果',rust)+textAt(160,140,'1 + 7 = 8　　　 3 + 4 = 7',ink,14)]
    ]};

    // 这里绘制直通测试的峰值。多段频谱的相干度不能由这三个峰值直接求出。
    const gainPlot=(t,k,c)=>line(34,117,190,117)+line(34,117,34,15)+
      textAt(37,13,'输出峰值（伏）',muted,11,'start')+textAt(34,134,'0',muted)+
      draw(3,i=>textAt(34+48*(i+1),134,i+1,ink)+textAt(19,121-32*(i+1),2*(i+1),muted))+
      line(34,117,178,69,muted,1.6,'4 3')+
      line(34,117,34+144*t,117-48*k*t,c,2.4)+
      draw(3,i=>fade(4*t-i,dot(82+48*i,117-16*k*(i+1),4,c)))+
      textAt(249,131,'输入峰值（伏）',muted);
    scenes['ni-frf-coherence-acceptance']={title:'每次都放大两倍，直通测试能过吗？',frames:[
      ['连起三次读数','横轴是输入，纵轴是输出。直通时，输入 3 伏应当读到 3 伏，图中却读到 6 伏。三个点连成直线，说明比例很稳定，这条线却比预期陡了一倍。',t=>
        gainPlot(t,2,rust)+textAt(246,29,'读到的峰值',rust)+
        textAt(246,51,'2、4、6 伏',rust,14)+textAt(246,81,'虚线是预期值',muted)+textAt(246,102,'1、2、3 伏',ink,14)],
      ['核对通道倍率','假设查到输出通道误乘了 2，把三个输出都除以 2，点就落回直通线。固定倍率错误仍可能有很高的相干度。判断相干度还要分多段看频谱。',t=>
        gainPlot(1,2-t,green)+draw(3,i=>dot(82+48*i,85-32*i,3,rust)+line(82+48*i,85-32*i,82+48*i,117-16*(2-t)*(i+1),rust,1,'2 3'))+
        textAt(249,38,'输出除以 2',green,14)+textAt(249,68,'校正后倍率',muted)+textAt(249,97,'1、1、1',green,17)]
    ]};

    // 用 Q15 整数刻度比较最大正码。截到上限只表示选择饱和处理后的结果。
    const qx=v=>18+v/150;
    const qScale=()=>line(qx(32767),34,qx(32767),113,rust,1.6,'4 3')+
      textAt(qx(32767),24,'正上限 32767',rust)+textAt(18,105,'0',muted)+
      textAt(qx(19661),105,'19661',blue)+textAt(qx(39322),105,'39322',rust);
    scenes['arm-fir-q15-headroom']={title:'两个 0.6，能写进同一个 Q15 吗？',frames:[
      ['把两项接起来','把每个 0.6 乘以 32768 再四舍五入，得到 19661。第二项从第一项末端接上去，两项共 39322。中间能算出这个和，写回时却越过了正上限。',t=>
        rect(18,51,19661/150,27,blue)+rect(qx(19661),51,19661/150*t,27,green)+qScale()+
        textAt(83,43,'第一项',blue)+textAt(189,43,'第二项',green)+textAt(160,137,'39322 − 32767 = 6555',rust,15)],
      ['看饱和的代价','若写回时采用饱和处理，超出的 6555 个刻度只好舍掉。再大的正数也只能读到 32767。想保留峰值的差别，要在写回之前安排好缩放。',t=>
        rect(18,51,32767/150,27,blue)+rect(qx(32767),51-15*t,6555/150,27,rust)+
        fade(t,span(qx(32767),qx(39322),77,rust))+qScale()+
        textAt(160,137,'保留 32767　　舍掉 6555',ink,14)]
    ]};

    // 读数轴上每 g 为 120 个绘图单位，真实零点和两端中点只差 4.8 个单位。
    const tiltAxis=()=>line(22,72,300,72)+line(156,33,156,102,muted,1,'3 3')+
      textAt(148,26,'0',muted)+textAt(39,58,'−0.98 g',blue)+textAt(279,58,'+1.06 g',green)+
      dot(38.4,72,4,blue)+dot(283.2,72,4,green);
    scenes['adi-static-tilt-calibration']={title:'把传感器翻个面，哪一部分没变？',frames:[
      ['向中间靠拢','等传感器静止，在同一轴上分别读出朝下和朝上的数。取平均就像从两端同时往中间走。两次重力分量一负一正，抵消后留下固定偏差 +0.04 g。',t=>
        tiltAxis()+draw(2,i=>dot(160.8+(i?1:-1)*122.4*(1-t),72,5,rust))+
        line(160.8,81,160.8,95,rust,2)+textAt(164,111,'中点 +0.04 g',rust,14)+
        textAt(160,137,'(1.06 − 0.98) ÷ 2 = 0.04',ink,14)],
      ['量一半跨度','再从中点向两边量，每边长 1.02 g。也就是说，理想的 1 g 被放大成了 1.02 g。今后用读数先减 0.04 g，再除以 1.02，换个已知姿态检验。',t=>
        tiltAxis()+dot(160.8,72,4,rust)+span(160.8-122.4*t,160.8,91,blue)+span(160.8,160.8+122.4*t,91,green)+
        textAt(99,111,'1.02 g',blue,14)+textAt(222,111,'1.02 g',green,14)+
        textAt(160,137,'[1.06 − (−0.98)] ÷ 2 = 1.02',ink,14)]
    ]};

    // 计时从第二个边沿开始。八格只表示时间长度，留白区不能画出并未收到的脉冲。
    const edges=(a,b)=>line(a-13,82,a,82,muted)+path('M'+a+' 82 V42 H'+(a+8)+' V82 H'+b+' V42 H'+(b+8)+' V82',blue,2.6)+
      dot(a,42,3.5,blue)+dot(b,42,3.5,blue)+span(a,b,27,blue)+textAt((a+b)/2,18,'10 ms',blue);
    scenes['ti-eqep-speed-freshness']={title:'数字还在刷新，速度是哪一段的？',frames:[
      ['量旧间隔','从第一个上升沿开始计时，等第二个上升沿到来，才量出 10 毫秒。用这个间隔换算的速度，描述的是两条蓝线之间那一段运动。',t=>
        edges(49,192)+rect(49,95,143*t,7,green)+dot(49+143*t,98.5,4,green)+
        line(200,82,299,82,muted,1,'4 4')+textAt(249,58,'等下一次',muted)+
        textAt(120,128,'上次测速覆盖的时间',green)],
      ['数一数等了多久','从第二个上升沿往后，已经等了 80 毫秒，足够排下八个旧间隔。这里只能说旧速度已有多久没更新。轴转慢了、停住了，还是信号断了，还要另查。',t=>
        edges(28,58)+line(66,82,298,82,muted,1,'4 3')+draw(8,i=>
          rect(59+30*i,91,28,13,pale)+rect(59+30*i,91,28*clip(t*8-i),13,rust))+
        textAt(178,57,'没等到新的上升沿',rust,14)+line(58+240*t,67,58+240*t,108,rust,1.6)+
        span(58,298,115,rust)+textAt(178,138,'80 ms ÷ 10 ms = 8',rust,15)]
    ]};

    // 放大图每 0.5 毫秒一周期。缩略图仅画包络，指数衰减只是示意，避免欠采样画出假频率。
    scenes['mathworks-bearing-envelope-band']={title:'一次敲击里，藏着两种节奏吗？',frames:[
      ['放大一次振铃','先看 2000 赫兹附近的振动。把一次敲击后的头两毫秒放大，能数出四个周期，每圈只要 0.5 毫秒。绿色线沿着振幅的外沿走，示意振动逐渐变弱。',t=>
        line(24,78,296,78)+span(24,92,23,blue)+textAt(58,15,'0.5 ms',blue)+
        textAt(230,21,'振幅包络示意',green)+
        wave(160,u=>[24+272*u,78-42*Math.exp(-1.45*u)*Math.cos(8*Math.PI*u)],blue)+
        wave(60,u=>[24+272*u*t,78-42*Math.exp(-1.45*u*t)],green,2.6)+
        draw(5,i=>textAt(24+68*i,140,['0','0.5','1','1.5','2 ms'][i],muted))],
      ['退远看包络','把时间轴拉长，只看每次振铃的外轮廓。相邻两次起峰隔了 50 毫秒，换成一秒就是 20 次。再换到相邻频带做对照，看看这串峰是否还在。',t=>
        span(27,127,29,green)+textAt(77,19,'50 ms',green)+textAt(226,23,'每秒 20 次',green,15)+
        line(18,106,305,106)+draw(3,i=>{
          const x=27+i*100,k=clip((278*t-100*i)/Math.min(100,278-i*100));
          return line(x,106,x,106-k*59,green,2)+wave(50,u=>[x+u*k*(i===2?78:100),106-59*k*Math.exp(-u*k*(i===2?5.07:6.5))],green,2.5)+
            textAt(x,128,[0,50,100][i],ink);
        })+textAt(290,128,'毫秒',muted)]
    ]};

    // 归一化到两个输入分量各为 1，虚线的位置始终固定，便于对照恢复量。
    const harmonics=(base,third)=>line(98,39,286,39,muted,1,'4 3')+line(98,40,98,123)+
      textAt(67,43,'原幅度 1',muted)+[base,third].map((v,i)=>{
        const x=145+100*i;
        return rect(x-24,123-84*v,48,84*v,i?green:blue)+textAt(x,116-84*v,v===1?'1':String(+v.toFixed(3)),ink,14)+
          textAt(x,142,i?'三倍频':'基波',i?green:blue);
      }).join('')+line(98,123,286,123);
    scenes['adi-harmonic-gain-compensation']={title:'基波补回来了，三倍频还差多少？',frames:[
      ['看各自损失','假设两个分量原来的峰值都是 1。经过系统以后，基波只矮了一成，三倍频却矮了四成。把两根柱子放在同一条虚线下，就能看出衰减与频率有关。',t=>
        harmonics(1-0.1*t,1-0.4*t)+textAt(51,85,'保留',muted)+textAt(51,107,'九成与六成',ink)],
      ['都除以 0.9','拿基波的保留比例去补两个分量，基波刚好回到虚线。三倍频只有 0.6 除以 0.9，约为原来的三分之二，还差三分之一。',t=>
        harmonics(0.9/(1-0.1*t),0.6/(1-0.1*t))+textAt(49,86,'统一补偿',muted)+textAt(49,108,'÷ 0.9',ink,16)],
      ['按频率补偿','给三倍频单独除以 0.6，两个峰值才一起回到 1。这里仅仅恢复了幅度，相位还要另查。如果某个频率几乎被滤掉，除以很小的数也会把噪声放大。',t=>
        harmonics(1,0.6/(0.9-0.3*t))+textAt(51,85,'三倍频',green)+textAt(51,107,'÷ 0.6',green,16)]
    ]};

    // 一阶模型以浮点数演示反馈，不模拟 Q15 编码及逐拍舍入。
    const feedback=(t,hold)=>{
      const n=Math.round(100*t),x=29+2.18*n,y=112-83*Math.pow(0.99,n);
      return line(29,21,29,112)+line(29,112,247,112)+textAt(15,33,'1',muted)+
        textAt(15,116,'0',muted)+draw(3,i=>textAt(29+109*i,134,['0','50','100 拍'][i],muted))+
        wave(100,u=>[29+218*u*(hold?1:n/100),112-83*Math.pow(0.99,u*(hold?100:n))],blue,2.5)+
        textAt(282,86,hold?'0.366':Math.pow(0.99,n).toFixed(3),blue,14)+
        (hold?line(29,29,x,29,rust,2.5)+dot(x,29,4,rust)+textAt(282,34,'1.000',rust,14):
          dot(x,y,4,blue)+line(x,y+6,x,112,muted,1,'3 3'));
    };
    scenes['arm-q15-biquad-unit-pole']={title:'没有新输入，旧值要留多久？',frames:[
      ['乘 0.99','先给一个初值 1，之后只让上一次的结果乘以 0.99。每次减掉的都是剩余量的百分之一，所以曲线越走越平。过了 100 拍，仍剩约 0.366。',t=>
        feedback(t,false)+textAt(160,16,'每次留下上次的 99%',blue)],
      ['改成乘 1','把有效反馈系数改成 1，下一拍就原样抄回上一拍，橙线一直不降。这个一阶浮点例子只说明边界有多敏感，真实二阶滤波器要用量化后的系数重算极点。',t=>
        feedback(t,true)+textAt(160,16,'橙线乘 1　　蓝线乘 0.99',ink)]
    ]};

    // 颜色跟着参数的版本走，让混用时产生的第三种结果可追溯。
    const pair=(y,name,zero,spanValue,c,d,answer,u)=>
      textAt(31,y+4,name,c===d?c:rust)+textAt(86,y+4,'(60 −',ink,14)+tile(126,y,zero,c)+
      textAt(161,y+4,') ÷',ink,14)+tile(196,y,spanValue,d)+textAt(229,y+4,'=',ink,14)+
      fade(u,textAt(271,y+5,answer,c===d?c:rust,17));
    const versions=t=>textAt(126,17,'零点',muted)+textAt(196,17,'除数',muted)+textAt(271,17,'结果',muted)+
      pair(41,'旧版',10,2,blue,blue,25,3*t)+pair(76,'新版',20,4,green,green,10,3*t-1);
    scenes['two-point-calibration-generation']={title:'原码都是 60，为什么多出第三个答案？',frames:[
      ['整套换参数','先减零点，再用对应的除数换算。旧版先算 60 减 10，再除以 2 得 25。新版先算 60 减 20，再除以 4 得 10。两套参数各有自己的结果。',t=>
        versions(t)+fade(3*t-2,line(20,102,300,102,muted,1,'3 3')+textAt(160,128,'同一行的两个参数一起用',ink,14))],
      ['交叉拿一次','如果读完旧零点才切换版本，接着拿到新除数，答案就成了 12.5。只看数值很难发现错误。让同一批数据始终使用同一版参数，并记下版本号。',t=>
        versions(1)+line(20,97,300,97,muted,1,'3 3')+
        fade(5-5*t,tile(126,41+80*t,10,blue)+tile(196,76+45*t,4,green))+
        fade(5*t-4,pair(121,'混用',10,4,blue,green,12.5,1))]
    ]};

    // 第一幅把跨零的十拍展开，第二幅用整圈代表 256 拍，末端读数相同。
    scenes['beckhoff-el5131-timestamp-epoch']={title:'从 250 走到 4，究竟走了几拍？',frames:[
      ['跨过零点','八位计数器数到 255，下一拍就回到 0。从 250 到 255 走了五拍，回到 0 还要一拍，再数到 4。若两次读取相隔不到一圈，答案就是十拍。',t=>
        span(25,187,36,blue)+span(187,295,36,green)+textAt(106,24,'6 拍',blue,14)+textAt(241,24,'4 拍',green,14)+
        line(25,68,295,68)+draw(11,i=>dot(25+27*i,68,3,i<6?blue:green)+textAt(25+27*i,91,(250+i)%256,i===6?rust:ink,11))+
        line(25,68,25+270*t,68,rust,2)+dot(25+270*t,68,5,rust)+textAt(160,128,'6 + 4 = 10 拍',ink,16)],
      ['再多绕一圈','让计数器先从 250 走满一圈，读数又是 250。接着再走十拍，终点还是 4。仅凭这两次读数，分不清经过了 10 拍还是 266 拍，需要另找时间依据。',t=>{
        const point=u=>[74+46*Math.sin(2*Math.PI*u),75-46*Math.cos(2*Math.PI*u)];
        return wave(96,point,pale,5)+wave(96,u=>point(u*t),blue,3)+dot(...point(t),4,blue)+
          textAt(74,18,'250',blue)+textAt(74,72,'一整圈',muted)+textAt(74,90,'256 拍',blue,15)+
          textAt(219,36,'起点 250　终点 4',ink)+textAt(219,67,'只走 10 拍',green,14)+
          fade(2*t-1,textAt(219,98,'多走 256 拍',blue,14)+textAt(219,123,'合计 266 拍',blue,14));
      }]
    ]};

    // 统一按每微秒 5.2 个绘图单位标时。完成和读取用不同颜色，读数窗口不随运算速度移动。
    const timing=(t,ready,y)=>{
      const x=v=>30+5.2*v,now=30*t;
      return rect(30,y,5.2*Math.min(now,ready),14,blue)+
        rect(x(ready),y,5.2*Math.max(0,now-ready),14,rust)+
        dot(x(now),y+7,4,now<ready?blue:now<30?rust:green)+
        textAt(76,y+31,ready+' 算完',blue,12,'end')+textAt(x(30)+9,y+31,'等 '+(30-ready)+' 微秒',rust,12,'start');
    };
    const schedule=()=>textAt(160,15,'采样从 0 开始，取数时刻固定（微秒）',muted)+
      [0,10,30,50].map(v=>textAt(30+5.2*v,37,v,v===30?green:ink,13)+
        line(30+5.2*v,42,30+5.2*v,120,v===30?green:muted,1.3,'3 3')).join('');
    scenes['st-fmac-fir-output-age']={title:'快算一微秒，控制能早用一微秒吗？',frames:[
      ['错过第一次','控制任务在第 10 微秒来取数，滤波还差 2 微秒才算完。沿着橙色线往右看，直到第 30 微秒才轮到下一次取数，结果就这样等了 18 微秒。',t=>
        schedule()+timing(t,12,63)+textAt(160,141,'蓝色是计算，橙色是等待',ink,13)],
      ['提前算完','把完成时刻从第 12 微秒挪到第 11 微秒，仍然赶不上第 10 微秒那次取数。计算省下的一微秒变成了等待，两次用到的数据都已经过去 30 微秒。',t=>
        schedule()+timing(1,12,50)+timing(t,11,94)+textAt(160,146,'两次都在第 30 微秒取走',green,13)]
    ]};
  }
  /**
   * 在题目之后、推导之前插图。参数 key 与试算、示例代码共用题目编号。
   * 不读写学习进度。只有进入视野或手动切换图解时播放一次，手动暂停优先。
   */
  window.drawSignalLesson=function(key,make){
    const scene=scenes[key];
    if(!scene)return null;
    const box=make('div','','lesson-story');
    const title=make('b',scene.title,'story-title');
    const canvas=make('div','','story-plot');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 320 152');
    svg.setAttribute('role','img');
    const controls=make('div','','story-playback'),play=make('button','重播');
    const slider=make('input');
    slider.type='range';slider.min=0;slider.max=1000;slider.step=5;
    slider.setAttribute('aria-label','拖动查看图解过程');
    play.type='button';
    controls.append(play,slider,make('span','拖动看过程'));
    canvas.append(svg,controls);
    const selectors=make('div','','story-steps'),note=make('div','','story-note');
    selectors.setAttribute('role','group');selectors.setAttribute('aria-label',scene.title);
    note.setAttribute('aria-live','polite');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let current=0,job=0,progress=1,visited=false,canPlay=false;
    // 说明文字和图形只来自本站固定示例。拖动时仅重绘图层，避免丢失键盘焦点。
    function paint(t){
      progress=t;
      slider.value=Math.round(t*1000);
      slider.setAttribute('aria-valuetext',Math.round(t*100)+'%');
      svg.innerHTML=scene.frames[current][2](t);
    }
    function stop(){
      cancelAnimationFrame(job);
      job=0;
      play.textContent=progress<1?'继续':'重播';
    }
    function run(){
      stop();
      if(!canPlay)return;
      const start=performance.now()-(progress<1?progress:0)*1350;
      play.textContent='暂停';
      function step(now){
        if(!box.isConnected||!box.getClientRects().length){paint(1);stop();return}
        const t=Math.min(1,Math.max(0,(now-start)/1350));
        paint(t);
        if(t<1)job=requestAnimationFrame(step);
        else stop();
      }
      job=requestAnimationFrame(step);
    }
    function select(index,animate){
      current=index;
      const [label,description,draw]=scene.frames[index];
      note.textContent=description;
      svg.setAttribute('aria-label',scene.title+' · '+label);
      Array.from(selectors.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      paint(1);
      stop();
      canPlay=draw(0)!==draw(1)||draw(.5)!==draw(1);
      controls.hidden=!canPlay;
      if(animate&&!reduced.matches)run();
    }
    scene.frames.forEach(([label],i)=>{
      const button=make('button',label);
      button.type='button';
      button.onclick=()=>{visited=true;select(i,true)};
      selectors.append(button);
    });
    play.onclick=()=>{visited=true;if(job)stop();else run()};
    slider.oninput=()=>{visited=true;paint(Number(slider.value)/1000);stop()};
    const guide=make('div','','story-guide');
    guide.append(title,selectors,note);
    box.append(guide,canvas);
    select(0,false);
    // 长案例页仅激活当前进入视野的图解。用户开启减少动态时默认展示定格，仍可手动播放。
    if(canPlay&&!reduced.matches&&'IntersectionObserver' in window){
      const once=new IntersectionObserver(entries=>{
        if(!entries.some(entry=>entry.isIntersecting))return;
        once.disconnect();
        if(!visited&&!reduced.matches)run();
      },{threshold:.5});
      once.observe(svg);
    }
    return box;
  };
})();
