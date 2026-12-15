/* 周刊只选择已经存在的文章、案例和练习。日更稿提供新材料，问句原文与本机笔记不进入公开数据。 */
(() => {
  'use strict';
  const DAY=86400000;
  const roots={sensor:'/sensor-engineering-lab/',signal:'/signal-learning-lab/',ai:'/ai-fieldnotes/',hardware:'/hardware-learning-lab/'};
  // 每项有一个明确的问题、知识入口与计划落点。前 3 项为 12 月首期的对话选题。
  const topics=[
    ['biss','BiSS-C · 从位流到 MCU 状态机','一帧校验通过，为什么还不能发布位置？','#biss',3,'biss mcu'],
    ['mns','绝对值编码器 · M/N/S 游标解算','三条码道，怎样从重复的相位找回绝对位置？',roots.sensor+'encoder/#mns',8,'mns encoder'],
    ['magnet','多像素测磁与杂散磁场抑制','两个测点做差，能消掉哪些干扰？',roots.sensor+'encoder/magnetic.html#principle',7,'magnet encoder'],
    ['wave','频谱上的两根峰能分开吗？','改变采样时长，观察频率分辨率。',roots.signal+'knowledge.html?topic=spectrum',5,'signal sample'],
    ['speed','过零时，测速为什么会反向？','让编码器匀速旋转，比较两种差分。',roots.signal+'#encoder-speed',8,'encoder'],
    ['rc','RC 低通究竟滤掉了什么？','移动探头，比较接入电容前后的波形。',roots.hardware+'#chain',9,'analog'],
    ['delay','平均窗口变长，响应会慢多少？','从电子秤读数中分开噪声和延迟。',roots.signal+'#lesson-3',6,'signal'],
    ['adc','切换通道后，第一笔采样可信吗？','沿着信号链排查建立时间。',roots.sensor+'#lesson/adc',9,'sample analog'],
    ['replay','用智能体重放串口日志','怎样让一次偶发丢帧变成可重复的测试？',roots.ai+'#post/mcu-log-replay-bench',1,'agent mcu'],
    ['evidence','怎样验收智能体交付的结果？','把口头要求变成可以复查的证据。',roots.ai+'#post/agent-evidence-loop',12,'agent'],
    ['fault','固件异常后，如何回到可用状态？','检查过期事件、等待超时和恢复条件。','#reliability',11,'mcu'],
    ['can','CANopen 的参数写入真的生效了吗？','对照合法值与越界值，复核读回结果。','#regression',2,'mcu'],
    ['phase','偏置如何变成周期性测角误差？','让正余弦轨迹偏离圆心，再看角度变化。',roots.sensor+'encoder/#phase',7,'sample encoder'],
    ['joint','匀速转，速度为什么有波动？','换一个转速，沿五站实验排查误差来源。','#speed-trail',8,'encoder signal'],
    ['dma','通知到了，旧帧还在吗？','让 DMA 覆盖缓冲，比较排队指针与及时快照。','/mcu-software-lab/#dma',10,'software'],
    ['camera','一张照片，怎样把视线引向主体？','先自由裁剪，再对比两种取景与光影动线。','/photography-learning-lab/#compose',null,'photo'],
    ['cook','手上的食材还够做哪道菜？','给定时间和人数，从现有食材算出缺少的用量。','/culinary-learning-lab/#fridge',null,'kitchen']
  ].map(([id,title,question,href,week,labels])=>({id,title,question,href,week,tags:labels.split(' ')}));
  const firstStory={date:'2026-12-10',source:'Melexis',title:'多像素磁传感器，位置交给谁算？',
    lead:'MLX90396 输出原始数据，MLX90429 直接算出位置。单片机各要做什么？',
    href:roots.sensor+'encoder/magnetic.html#news'};
  const iso=n=>new Date(n).toISOString().slice(0,10);
  function valid(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d))===d}
  function period(now){
    const today=iso(now+8*3600000);
    const monday=Date.parse(today)-(new Date(today).getUTCDay()+6)%7*DAY;
    return {today,start:iso(monday),from:iso(monday-7*DAY),serial:Math.floor((monday-Date.UTC(2026,11,7))/(7*DAY))};
  }
  // 只选择由日更核验过的站内链接。即便异常文件夹带绝对地址，也不会带读者离开本站。
  function destination(topic){
    const path=topic?.path,root=roots[topic?.site];
    if(!Object.hasOwn(roots,topic?.site)||!path||!/^[a-z0-9#?=_.\/-]+$/i.test(path)||path.includes('..')||path.startsWith('/'))return '';
    return root+path;
  }
  /** 周一按北京时间取上周完整一期。选题和练习稳定一周，新闻单独按首发日期择新。
   * 输入是站内公开稿件和标签分数；返回供渲染的 3 个题目、1 篇行业解读和 1 个实验。
   */
  function select({now=Date.now(),entries=[],score={},pinned=[],completed=[],seen=[]}={}){
    const periodInfo=period(now),{today,start,from,serial}=periodInfo;
    const available=entries.filter(e=>valid(e?.date)&&e.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
    const lastWeek=available.filter(e=>e.date>=from&&e.date<start);
    let story=firstStory;
    for(const e of available){
      const n=e.news;
      if(!n||!valid(n.date)||n.date<=story.date||n.date>e.date||!n.title||!n.source||!n.impact||!n.summary)continue;
      try{const u=new URL(n.url);if(u.protocol!=='https:'||u.username||u.password)continue}catch{continue}
      story={date:n.date,source:n.source,title:n.title,lead:n.impact,
        href:(n.site==='ai'?roots.ai:roots.sensor)+'industry.html?issue='+e.date};
    }
    // 提问指定的方向优先，其次是阅读或练习线索。读过的条目让位给同方向的下一步。
    const offset=Math.max(0,serial-1)*3%topics.length;
    const ranked=topics.map((t,i)=>{
      const priority=Math.max(...t.tags.map(k=>(score[k]||0)+(pinned.includes(k)?24:0)));
      const exact=pinned.includes(t.id)?30:0;
      const position=(i+topics.length-offset)%topics.length;
      return {...t,rank:priority+exact-position*.22-(seen.includes(t.href)?5:0)-(completed.includes(t.week)?3:0)};
    });
    // 日更稿件的知识链接与实践周次可能不同，绝不把当日随机的练习当作问题的答案。
    if(serial>0)for(const [i,e] of lastWeek.entries()){
      const href=destination(e.topic);
      if(!href||!e.topic?.title||seen.includes(href))continue;
      const related=topics.find(t=>t.href===href);
      ranked.push({id:'recent',title:e.topic.title,question:related?.question||e.topic.experiment?.split('。')[0]?.slice(0,48)||'回到案例验证当时的判断。',href,
        week:related?.week,rank:(serial===1?-.35:2.4)-i*1.25});
    }
    const picks=[];
    for(const t of ranked.sort((a,b)=>b.rank-a.rank)){
      if(!picks.some(p=>p.href===t.href))picks.push(t);
      if(picks.length===3)break;
    }
    const week=picks.find(p=>p.week&&!completed.includes(p.week))?.week||
      ranked.find(p=>p.week&&!completed.includes(p.week))?.week||picks[0].week||3;
    const supplement=lastWeek.find(e=>e.lesson?.week===week);
    return {period:periodInfo,picks,story,week,exercise:week===3?'':supplement?.date||'',review:completed.includes(week)};
  }
  const api={select,period,topics};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.RiverWeek=api;
})();
