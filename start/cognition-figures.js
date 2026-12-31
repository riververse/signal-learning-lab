/* 所有图形由下面的教学数据计算。读者填的内容不参与 SVG 拼接。 */
window.RiverFigures = (() => {
  'use strict';
  const teal='var(--blue)', rust='var(--orange)', gray='var(--neutral)', ink='var(--ink)';
  function make(parent,tag,cls,value){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(value!==undefined)n.textContent=value;
    parent.append(n);
    return n;
  }
  function plot(node,height,label,drawing){
    node.innerHTML='<svg role="img" aria-label="'+label+'" viewBox="0 0 310 '+height+'">'+drawing+'</svg>';
  }
  function toggles(panel,items,draw){
    const bar=make(panel,'div','actions');
    function set(i){
      Array.from(bar.children).forEach((node,k)=>node.setAttribute('aria-pressed',String(k===i)));
      draw(i);
    }
    items.forEach((label,i)=>make(bar,'button','',label).onclick=()=>set(i));
    set(0);
  }
  function range(panel,name,min,max,step,value,change){
    const r=make(panel,'input');
    r.type='range';r.min=min;r.max=max;r.step=step;r.value=value;
    r.setAttribute('aria-label',name);
    r.oninput=()=>change(Number(r.value));
    return r;
  }
  function seats(target,total,late,guess=false){
    let out='';
    for(let i=0;i<17;i++){
      const col=i%9,row=Math.floor(i/9),x=19+34*col+17*row,y=18+39*row;
      const fill=i<total?teal:i<total+late?rust:gray;
      out+='<g transform="translate('+x+' '+y+')" fill="'+fill+'"><circle cy="-6" r="5.6"/><path d="M-10 10v-2Q-10 2 0 2Q10 2 10 8v2z"/></g>';
    }
    plot(target,72,guess?'估计 '+total+' 人能独立想到':total+' 人在提醒前想到，'+late+' 人在提醒后想到',out);
  }
  function prediction(panel,record,save){
    const line=make(panel,'figcaption','split','预计无需提醒的人数');
    const count=make(line,'span','number'), art=make(panel,'div');
    const v=record.guess??8;
    // 旧版只有滑块 oninput 才会写 guess。初始位置只供操作，不留下预测。
    const render=val=>{
      count.textContent=record.guess==null?'未估计':val+' / 17';
      seats(art,record.guess==null?0:val,0,true);
      slider.setAttribute('aria-valuetext',record.guess==null?'尚未估计，滑块位于 8 人':val+' 人');
      choose.hidden=record.guess!=null;
    };
    function select(val){record.guess=val;render(val);save()}
    const slider=range(panel,'预测在提醒前想到解法的人数',0,17,1,v,select);
    const note=make(panel,'div','figure-note split','拖动滑块估计人数。');
    const choose=make(note,'button','','就选 8 人');choose.type='button';choose.onclick=()=>select(8);
    render(v);
  }
  function study(panel,record){
    make(panel,'figcaption','','先读故事组 · 17 人');
    seats(make(panel,'div'),7,6);
    make(panel,'div','legend').innerHTML='<span><i></i>提醒前 7</span><span><i class="late"></i>提醒后新增 6</span><span><i class="never"></i>未提出 4</span>';
    if(record.guess!=null)make(panel,'div','meter','你的估计为 '+record.guess+' 人，第一轮实际为 7 人。');
  }
  function loom(panel){
    const top=make(panel,'figcaption','split','每日交货量（米）'), num=make(top,'span','number');
    const art=make(panel,'div');
    range(panel,'每日交货量，单位米',80,300,20,160,draw);
    const desc=make(panel,'div','meter');desc.setAttribute('aria-live','polite');
    make(panel,'div','figure-note','拖动滑块。每段代表一名工人一天能织的 20 米，虚线标出原班 10 人的上限。');
    function draw(m){
      num.textContent=m;
      const n=m/20;
      let bars='';
      for(let i=0;i<15;i++) bars+='<rect x="'+(5+i*20)+'" y="13" width="17" height="30" rx="3" fill="'+(i<n?(i<10?teal:rust):gray)+'"/>';
      plot(art,70,'需要 '+n+' 人',bars+'<path d="M203 3V49" stroke="'+ink+'" stroke-width="2" stroke-dasharray="3 2"/><text x="5" y="62">0</text><text x="203" y="62" text-anchor="middle">200</text><text x="302" text-anchor="end" y="62">300</text>');
      desc.textContent=m+' ÷ 20 = '+n+' 人，'+(n<10?'比原来少 '+(10-n)+' 人':n===10?'原班人马刚好够':'还要增加 '+(n-10)+' 人');
    }
    draw(160);
  }
  function birds(panel){
    make(panel,'figcaption','','改变出发地，看看两种预测是否重合');
    const art=make(panel,'div'),desc=make(panel,'div','figure-note');
    toggles(panel,['从荷兰出发','从瑞士出发'],i=>{
      const point=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4.7" fill="'+ink+'" stroke="#faf9f3" stroke-width="2"/>';
      const arrow=(pts,color,w)=>'<path d="M'+pts+'" stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="'+w+'"/>';
      let map='<path stroke="#d2dfd4" stroke-width=".8" d="M0 40H310 M0 80H310 M0 120H310 M0 160H310 M55 0V185 M105 0V185 M155 0V185 M205 0V185 M255 0V185"/>';
      map+='<path d="M289 22v26 M284 30l5-9 5 9" stroke="'+ink+'" stroke-width="1.5" fill="none"/><text x="289" y="16" text-anchor="middle">北</text>';
      map+='<path d="M195 33L245 130" stroke="#6d877f" stroke-width="1.3" stroke-dasharray="4 4"/>';
      map+='<text x="15" y="39">英国南部</text><text x="174" y="21">荷兰</text><text x="254" y="136">瑞士</text><text x="59" y="183">法国南部</text>';
      if(!i)map+=arrow('187 34L51 62l10-8M51 62l12 4',rust,7)+arrow('187 34L51 62l10-8M51 62l12 4',teal,2.8);
      else map+=arrow('238 128L102 156l10-8M102 156l12 4',teal,3.4)+arrow('238 126L51 64l12-2M51 64l8 9',rust,3.4);
      map+=point(43,63)+point(195,33)+point(245,130)+point(94,157);
      plot(art,194,i?'从瑞士出发，西北和西偏南两种预测分开':'两种预测都指向英国南部',map);
      desc.textContent=i?'去老地方需要转向西北。沿原方向飞则会走向法国南部。':'两种预测都指向英国南部，橙色和蓝色的箭头叠在一起。';
    });
    make(panel,'div','legend').innerHTML='<span><i></i>保持方向</span><span><i class="late"></i>回到老地方</span>';
    make(panel,'div','figure-note','方向示意图，虚线表示飞机移置。箭头表示预测，未按地理比例绘制。');
  }
  function network(panel){
    make(panel,'figcaption','','合唱团的 14 个人 · 橙色代表骑车的人');
    const art=make(panel,'div'),desc=make(panel,'div','meter');
    desc.setAttribute('aria-live','polite');
    const pos=[[77,115],[155,62],[233,115],[21,83],[18,132],[46,173],[106,175],[88,30],[155,12],[222,30],[289,83],[292,132],[264,173],[204,175]];
    const edges=[[0,1],[1,2],[2,0],[0,3],[0,4],[0,5],[0,6],[1,7],[1,8],[1,9],[2,10],[2,11],[2,12],[2,13]];
    toggles(panel,['三位领唱骑车','三位普通团员骑车'],i=>{
      const bikes=i?[4,8,11]:[0,1,2];
      const seen=pos.filter((_,k)=>{
        const near=edges.filter(pair=>pair.includes(k)).map(([a,b])=>a===k?b:a);
        return !bikes.includes(k)&&near.filter(v=>bikes.includes(v)).length*2>=near.length;
      }).length;
      let picture=edges.map(([a,b])=>'<path d="M'+pos[a]+'L'+pos[b]+'" stroke="#829f93" stroke-width="1.6"/>').join('');
      pos.forEach(([x,y],k)=>{
        picture+='<circle cx="'+x+'" cy="'+y+'" r="'+(k<3?18:9)+'" fill="'+(bikes.includes(k)?rust:teal)+'"/>';
        if(k<3)picture+='<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" fill="#fff">领</text>';
      });
      plot(art,190,'3 位骑车，'+seen+' 名未骑车团员看到至少半数朋友骑车',picture);
      desc.textContent='11 名没骑车的人中，'+seen+' 人看到至少一半的朋友骑车。';
    });
    make(panel,'div','figure-note','每条线代表彼此熟悉。切换骑车人选，朋友关系保持不变。');
  }
  return {prediction,transfer:study,weave:loom,birds,network};
})();
