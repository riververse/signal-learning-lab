/* 首页随课小图。首课沿用轴角实验断点，其余只在当前实例里切换，不记成绩，不自动切题。
 * 模型与读本采用同一组合成数据。所有 SVG 字符串来自下面的固定示教参数。 */
(() => {
  'use strict';
  const mint='#7ae1cb', gold='#ffcb83', pale='#fff5db', fog='#bbd7db', dim='#456778';
  const many=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const text=(x,y,t,size=15,c=fog,align='middle')=>
    `<text x="${x}" y="${y}" fill="${c}" text-anchor="${align}" font-size="${size}">${t}</text>`;
  const box=(x,y,w,h,color,r=4,alpha=1)=>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" opacity="${alpha}"/>`;
  const dot=(x,y,r,c,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
  const path=(d,c=mint,w=2,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none" ${extra}/>`;
  const ticks=(x,y,count,space)=>many(count,i=>path(`M${x+i*space} ${y}v${i%5?4:8}`,dim,1));
  const lit=(x,y,c=mint)=>dot(x,y,11,c,'opacity=".17"')+dot(x,y,5,c);
  const waits=[0,18,19];
  const scenes={
    'course-1-1':{
      title:'位置滞后 · 上限 1°', options:['排队 0 μs','18 μs','19 μs'], start:1,
      draw(i,queue=waits[i]){
        // 1200 转/分时，每微秒走 7200 微度。判定用整数，避免精度和显示舍入改变结论。
        const age=120+queue,ud=age*7200,delta=(ud/1e6).toFixed(4)+'°';
        const accept=ud<=1e6,ink=accept?mint:gold;
        // 刻度展示的是滞后量，0～1.2 度映到 240 度表盘。上限附近加数字读数。
        const at=(v,r)=>[81+r*Math.sin((v-30)*Math.PI/45),86-r*Math.cos((v-30)*Math.PI/45)];
        const track=(a,b,r,c,w)=>path(`M${at(a,r)} A${r} ${r} 0 ${b-a>45?1:0} 1 ${at(b,r)}`,c,w);
        const needle=ud/20000;
        const dial=track(0,60,62,dim,5)+track(50,60,62,gold,5)+track(0,Math.min(needle,50),62,mint,5)+
          many(61,n=>path(`M${at(n,54)} L${at(n,n%5?51:46)}`,n<50?fog:gold,n%5?0.85:1.8))+
          text(18,132,'0',14)+text(81,16,'0.6°',14)+text(161,79,'1°',15,gold)+text(144,132,'1.2°',14,gold)+
          path(`M81 86 L${at(needle,60)}`,pale,2.6,'class="rp-hand"')+
          dot(81,86,10,dim)+dot(81,86,6,pale)+dot(81,86,3,'#164252')+lit(...at(needle,62),ink)+
          text(81,115,accept?'合格':'超限',16,ink);
        return [dial+text(179,30,'1200 转/分',16,fog,'start')+
          text(177,70,delta,33,ink,'start')+
          path('M178 83h140',dim,1)+text(179,106,'通信 120 μs',15,pale,'start')+
          text(179,130,'帧龄 '+age+' μs',15,pale,'start'),
          `匀速 1200 转/分，通信耗时 120 微秒，排队 ${queue} 微秒，帧龄 ${age} 微秒，滞后 ${delta}，${accept?'余量':'超出'} ${(Math.abs(1e6-ud)/1e6).toFixed(4)}°。`];
      }
    },
    async:{
      title:'第 42 次读取 · 阶段示意',options:['提交','收齐','发布'], start:1,
      draw(i){
        const temp=i===2?'23.7 ℃':'19.0 ℃',t=[0,80,85][i];
        const stage=['已受理，仍是旧值','收齐后还要检查','检查通过，换新值'][i];
        return [text(16,41,temp,31,i===2?mint:gold,'start')+text(320,38,stage,16,pale,'end')+
          path('M39 88H295',dim,4)+path('M39 88H'+(39+i*128),mint,4)+
          many(3,n=>lit(39+128*n,88,n<=i?mint:dim)+text(39+128*n,121,[0,80,85][n]+' μs',16,n===i?pale:fog)),
          `第 ${t} 微秒，上层有效样本 ${temp}。${stage}。各阶段等距示意。`];
      }
    },
    contract:{
      title:'超时后的缓冲区',options:['101 μs','112 μs','117 μs'],start:1,
      draw(i){
        const step=['应用放弃等待','平台仍在写入','平台确认归还'][i];
        const state=i===2?'可复用':'不可借出',ink=i===2?mint:gold;
        // 横轴放大最后十六微秒。业务停止等待与平台停止访问分开。
        const x=92+[0,11,16][i]*13;
        return [text(14,32,step,17,pale,'start')+text(320,32,state,22,ink,'end')+
          text(14,73,'业务',16,fog,'start')+text(14,105,'平台',16,fog,'start')+
          path('M64 67H92',mint,7)+path('M92 67H300',dim,2,'stroke-dasharray="3 6"')+
          path('M64 99H300',dim,7)+path('M64 99H'+x,ink,7)+
          path(`M${x} 51v61`,pale,1.5)+lit(x,99,ink)+text(92,132,'101 μs')+text(300,132,'117 μs'),
          `${step}，缓冲区${state}。业务在第 101 微秒超时，平台在第 117 微秒归还。`];
      }
    },
    bridge:{
      title:'两个字节的顺序',options:['平台 A','B 沿用 A','B 适配后'],start:1,
      draw(i){
        const bytes=i===0?['01','A4']:['A4','01'],count=i===1?'41,985':'420',ink=i===1?gold:mint;
        const wire=many(2,n=>{
          const x=57+75*n,y=57+75*(i===2?1-n:n),c=bytes[n]==='01'?mint:gold;
          return box(x-29,10,58,35,c)+text(x,34,bytes[n],19,'#0a303a')+
            path(`M${x} 45 C${x} 73 ${y} 73 ${y} 98`,c,2.3,'class="rp-line"')+
            box(y-29,98,58,32,c,4,.16)+text(y,120,y===57?'高位':'低位',15,c);
        });
        return [wire+text(265,48,'光照读数',16,fog)+text(265,85,count,30,ink)+text(265,112,'勒克斯',15,ink),
          `依次收到十六进制 ${bytes.join('、')}，${i===2?'第二个':'第一个'}作为高字节，光照读数 ${count} 勒克斯。`];
      }
    },
    inject:{
      title:'判定时限 100 μs',options:['99 μs','100 μs','101 μs'],start:1,
      draw(i){
        const ok=i<2,ink=ok?mint:gold,action=ok?'发布新值':'超时，保留旧值',temp=ok?'23.7 ℃':'19.0 ℃';
        return [text(15,39,temp,29,ink,'start')+text(320,36,action,17,pale,'end')+
          box(16,63,152,33,mint,2,.12)+box(168,63,152,33,gold,2,.12)+
          path('M168 53V102',pale,1.5,'stroke-dasharray="3 4"')+
          path('M16 80H168',mint,3)+path('M170 80H320',gold,3)+ticks(18,89,31,10)+lit(68+i*100,80,ink)+
          many(3,n=>text(68+100*n,124,(99+n)+' μs',16,n===i?ink:fog)),
          `判定时已过 ${99+i} 微秒，${action}，显示 ${temp}。`];
      }
    },
    capacity:{
      title:'第 3 批 · 到 60 份，处理 30',options:['80 槽','100 槽','120 槽'],start:1,
      draw(i){
        // 每秒到 60 份再处理 30 份。容量为 80 时，第 2 轮已发生过拒绝。
        const cap=80+i*20,old=Math.min(90,cap)-30,incoming=old+60,rejected=incoming-cap;
        const slots=many(incoming/10,n=>box(14+26*n,56,21,35,n<old/10?fog:n<cap/10?mint:gold,3));
        return [text(14,34,'原有 '+old+' 份',17,pale,'start')+
          text(320,34,'拒绝 '+rejected+' 份',22,rejected?gold:mint,'end')+slots+
          text(14,124,'每格 10 份',15,fog,'start')+text(320,124,'处理后剩 '+(cap-30)+' 份',16,mint,'end'),
          `第三批入队前已有 ${old} 份，新增 60 份，本批拒绝 ${rejected} 份。处理 30 份后余 ${cap-30} 份。`];
      }
    },
    priority:{
      title:'控制截止 60 μs',options:['普通锁','优先级继承','继承＋长锁'],start:0,
      draw(i){
        const time=[90,50,70][i],late=time>60,k=i===2?40:20;
        const jobs=i===0?[['日志',40],['标定',k],['控制',30]]:[['标定',k],['控制',30],['日志',40]];
        let x=13;
        const bars=jobs.map(([label,t])=>{
          const current=x;x+=t*2.8;
          return box(current,57,t*2.8-2,36,({日志:fog,控制:mint,标定:gold})[label])+
            text((current+x)/2,81,label,15,'#0a303a');
        }).join('');
        return [text(13,32,'控制完成于 '+time+' μs',17,pale,'start')+text(320,32,late?'超时':'按时',21,late?gold:mint,'end')+
          bars+ticks(13,100,45,7)+path('M181 43V54M181 96V111',pale,2)+text(181,132,'60 μs',15,pale),
          `${jobs.map(([j,t])=>j+t+' 微秒').join('，')}。控制在第 ${time} 微秒完成，${late?'超时':'按时'}。`];
      }
    }
  };
  /** 把当前选读的图解装入 host。文章没有专用插图时交还给通用示教组件。
   * 接收页面内的文章对象；返回是否完成绘制。所有事件随节点释放。 */
  window.RiverLeadPlate=(host,article)=>{
    if(!host||!article||!Object.prototype.hasOwnProperty.call(scenes,article.id))return false;
    const model=scenes[article.id];
    const angle=article.id==='course-1-1';
    const card=document.createElement('div');
    card.className='river-plate';
    card.innerHTML='<div class="rp-title"><span></span><small>模拟</small></div>'+
      '<div class="rp-window" role="status" aria-atomic="true"><svg viewBox="0 0 336 144" aria-hidden="true"></svg><span class="rp-caption"></span></div>'+
      '<div class="rp-options" role="group"></div>';
    const controls=card.querySelector('.rp-options');
    controls.setAttribute('aria-label',model.title+'，切换条件');
    card.querySelector('.rp-title span').textContent=model.title;
    const buttons=model.options.map((label,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.onclick=()=>{
        if(angle){
          const value={queue:waits[i]};
          if(window.RiverLabs?.setAngle)window.RiverLabs.setAngle(value,{focus:false});
          else window.RiverResume?.set('lab/angle',value);
        }
        paint(i);
      };
      controls.append(button);
      return button;
    });
    function paint(i,queue){
      const [drawing,summary]=model.draw(i,queue);
      if(angle)host.dataset.queue=String(queue??waits[i]);
      card.querySelector('svg').innerHTML=drawing;
      card.querySelector('.rp-caption').textContent=summary;
      buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    }
    // 完整仪表还能输入 0～24 μs 的其他数值。保留它的指针位置，不误选相邻预设。
    if(angle){
      const queue=window.RiverResume?.get('lab/angle')?.queue??waits[model.start];
      paint(waits.indexOf(queue),queue);
    }else paint(model.start);
    host.replaceChildren(card);
    return true;
  };
  /** 读取眼前这一次图解，避免把另一张图的默认工况带入答疑。 */
  window.RiverPlateHints=(plate,article)=>{
    const caption=plate.querySelector('.rp-caption')?.textContent;
    if(caption){
      const notes={
        'course-1-1':[
          ['为什么从 18 到 19 μs 就超限？','1200 转/分 × 360°/转 ÷ 60 = 7200°/秒，每微秒转 0.0072°。排队 18 μs 时合计 138 μs，滞后 0.9936°。余量 0.0064°，已经不够再转 1 μs。排队 19 μs 就达到 1.0008°。'],
          ['总共能等多久？','只给运动滞后留 1°，从锁存到使用最多 1 ÷ 0.0072 ≈ 138.89 μs。按整微秒向下取 138，扣掉通信 120，还能排队 18 μs。若另有标定误差，先从 1° 中扣掉它。'],
          ['18 μs 是更新周期吗？','这是这帧到达后的排队上限。更新周期描述相邻两次采样相隔多久。收到就用时，周期再长也不直接加进这一帧的年龄。若主站按自己的节拍读取，固定传输时间且没有丢帧时，最坏可能再等近一个周期。']
        ],
        async:[
          ['现在能读到第 42 次结果吗？','提交仅代表请求被接收。第 80 μs 收齐，校验尚未完成。直到第 85 μs 发布后，上层才应看到 23.7 ℃。'],
          ['怎样防止读到半份数据？','生产者在私有缓冲区写完并校验，再一次发布数据和序号。读者取得稳定快照后再归还缓冲区，避免写入者提前复用。']
        ],
        contract:[
          ['为什么超时后仍不能复用？','第 101 μs 放弃的是业务等待。平台仍可能写原地址。直到第 117 μs 确认归还后才可复用。'],
          ['如果业务马上要重试呢？','先让旧请求进入取消中。可借另一块空闲缓冲区重试，同时用请求编号识别迟到回调。编号只能识别事件，不能阻止硬件写旧地址。']
        ],
        bridge:[
          ['420 和 41,985 从哪来？','高字节乘 256，再加低字节。十六进制 A4 是十进制 164，所以正确值是 1 × 256 + 164 = 420。颠倒后是 164 × 256 + 1 = 41,985。'],
          ['字节顺序在哪层处理？','让平台适配器交付约定好的数值。用 01 A4 与 A4 01 分别喂给两种适配器，断言上层都得到 420。若测试用 01 01，顺序错误就会漏掉。']
        ],
        inject:[
          ['为何 100 μs 还能发布？','这里把截止时刻也算作有效，判据是耗时 ≤ 100 μs。故 99、100 均能发布，101 才会超时。'],
          ['怎么稳定复现这条边界？','把取时函数作为参数传入。让测试时钟依次返回起点和指定终点，分别检查截止前、恰好截止和截止后三种结果。超时还要检查旧值是否保持。']
        ],
        capacity:[
          ['本批拒绝量怎么算？','先把原有份数加 60，超出容量的部分当场拒绝，再处理 30。若先减 30 再检查，就会漏掉入队瞬间的峰值。'],
          ['多给一些槽位就够了吗？','持续每批到 60、处理 30，满载前每批净积压 30 份。加槽位只能推迟溢出。要长期稳定，还得提高处理能力、让上游减速，或明确舍弃哪些数据。']
        ],
        priority:[
          ['继承优先级改变了什么？','标定持锁时控制任务到来，继承能让标定先于日志运行。这样锁内剩余 20 μs 加控制 30 μs，共用 50 μs，赶在 60 μs 前完成。'],
          ['为什么继承了还会超时？','继承只改变谁先运行。锁内剩余 40 μs 时，即使日志不插队，加上控制的 30 μs 也需要 70 μs。应先测最长持锁时间，再挪出其中不需要保护的工作。']
        ]
      };
      return (notes[article.id]||[]).map(([question,answer],i)=>({question,answer:i?answer:caption+'\n'+answer}));
    }
    const w=window.RiverWorkshops?.[article.id],step=Number(plate.dataset.step);
    if(!w||!Number.isInteger(step)||step<0||step>=w.steps.length)return [];
    const out=article.id==='course-1-1'?w.draw(w.steps[step],window.RiverResume?.get('lab/angle')?.queue??18):w.draw(w.steps[step]);
    return [
      {question:'当前结果是怎么算的？',answer:out.math},
      {question:'这组结果说明了什么？',answer:out.explain},
      {question:'换个条件，还能这样判断吗？',answer:w.insight}
    ];
  };
})();
