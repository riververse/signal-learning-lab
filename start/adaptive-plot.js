/* 日课共用的逐步读图器。画面、当前记录和展开的表格都取自模型返回值，
 * 没有独立计时器，也不在绘图时写入进度。调用者在提交猜想后挂载。 */
(()=>{
  'use strict';
  const seriesColors=['#75efd6','#ffd28c','#9dbdff','#fa9eab','#d8b2fb','#99d5ef'];
  const finite=Number.isFinite;
  const fmt=x=>x==null?'—':String(x);
  const brief=x=>finite(x)?String(Number(x.toPrecision(6))):fmt(x);
  const el=(tag,cls,value)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(value!=null)n.textContent=value;
    return n;
  };
  const div=(cls,text)=>el('div',cls,text);
  function svgNode(tag,attrs,content){
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
    if(content!=null)n.textContent=content;
    return n;
  }
  const svg=(w,h)=>svgNode('svg',{viewBox:'0 0 '+w+' '+h,'aria-hidden':'true',focusable:'false'});
  const stroke=(x1,y1,x2,y2,color,more={})=>svgNode('line',{x1,y1,x2,y2,stroke:color,...more});
  const label=(x,y,text,align='middle')=>svgNode('text',{x,y,'text-anchor':align},text);
  const dot=(cx,cy,r,fill,more={})=>svgNode('circle',{cx,cy,r,fill,...more});
  const axisWord=x=>{
    const s=brief(x);
    if(s.length<=8)return s;
    return x.toExponential(2).replace('e+','e');
  };
  // 不把缺测补成 0。曲线空洞旁保留孤立采样点，轴的范围在播放期间保持不变。
  function scale(values){
    let lo=Infinity,hi=-Infinity;
    for(const value of values)if(finite(value)){lo=Math.min(lo,value);hi=Math.max(hi,value)}
    if(lo===Infinity)return null;
    if(lo===hi){
      if(lo===0)return [0,1];
      return [Math.min(0,lo),Math.max(0,hi)];
    }
    if(lo>0&&lo<0.3*(hi-lo))lo=0;
    if(hi<0&&-hi<0.3*(hi-lo))hi=0;
    return [lo,hi];
  }
  function axis(result){
    const xs=result.rows.map(r=>r[0]);
    const numeric=xs.every((x,i)=>finite(x)&&(!i||x>=xs[i-1]));
    return {numeric,xs:numeric?xs:xs.map((_,j)=>j+1),name:numeric?result.columns[0]:'记录顺序'};
  }
  const positions=new WeakMap();
  /** 图轴按可见区域排字，避免手机上把整张桌面图按比例缩到无法辨认。
   * 监视器只挂在本次挂载的画布上，关闭课程后没有轮询和后台刷新。 */
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
    for(const {target,contentRect} of entries){
      const width=Math.floor(contentRect.width),state=positions.get(target);
      if(width>0&&state&&state.width!==width){state.width=width;state.paint(width)}
    }
  }):null;
  function canvas(host,paint){
    const plot=div('rlp-canvas');
    host.append(plot);
    const width=Math.max(180,plot.clientWidth||host.clientWidth||300);
    const render=size=>paint(size,plot);
    positions.set(plot,{paint:render,width});
    render(width);
    resize?.observe(plot);
    return plot;
  }
  function legend(host,color,text,kind=''){
    const tag=el('span',kind,text);
    tag.style.setProperty('--rlp-color',color);
    host.append(tag);
  }
  function panel(host,result,base,index,unit,series,first){
    const head=div('rlp-legend'),board=div('rlp-board'),x=axis(result);
    const previous=base&&axis(base);
    // 两套结果必须有相同的横轴量和量纲。只有横坐标单调才按物理间距落点；
    // 对缺时刻、时钟回绕、调整事件顺序等情况，横轴改用明确标注的记录顺序。
    const comparable=previous&&x.numeric===previous.numeric&&x.name===previous.name&&result.columns.join('|')===base.columns.join('|');
    const saved=comparable?base.lines.filter(l=>(l.unit||base.unit)===unit):[];
    const sparse=result.rows.some(r=>r[1]==='拍间示意');
    const yValues=[...series,...saved].flatMap(l=>l.values);
    const bounds=scale(yValues);
    const threshold=first&&finite(result.threshold)?result.threshold:null;
    const deadline=first&&x.numeric&&finite(result.deadline)?result.deadline:null;
    if(threshold!=null)yValues.push(threshold);
    series.forEach((l,i)=>legend(head,seriesColors[i%seriesColors.length],l.label));
    if(saved.length)legend(head,'#b8cec9','锁定基线','rlp-dashed');
    if(threshold!=null)legend(head,'#ffd891','阈值 '+brief(threshold)+' '+unit,'rlp-dashed');
    if(deadline!=null)legend(head,'#ffaaa0','时限 '+brief(deadline)+' ms','rlp-late');
    if(sparse)head.append(el('span','rlp-equal','圆点为采样时刻，拍间仅作示意'));
    board.append(head);
    const axes=div('rlp-axes');
    axes.append(el('span','',unit||'读数'),el('span','',x.name+' →'));
    board.append(axes);
    host.append(board);
    if(!bounds){
      board.append(div('rlp-nodata','没有有效读数，未画曲线。'));
      return;
    }
    // 同值的两条线若完全互相覆盖，读者很容易把它误认为漏画了一路。
    const twins=series.map((line,i)=>series.slice(0,i).findIndex(other=>
      line.values.slice(0,index+1).some(finite)&&line.values.slice(0,index+1).every((v,k)=>v===other.values[k])));
    const pair=twins.findIndex(i=>i>=0);
    if(pair>=0&&index>0)head.append(el('span','rlp-equal',series[twins[pair]].label+' 与 '+series[pair].label+' 重合'));
    const [low,high]=scale(yValues);
    const allX=[...x.xs,...(saved.length?previous.xs:[])];
    const xmin=Math.min(...allX),xmax=Math.max(...allX);
    const yTicks=[low,low+(high-low)/2,high];
    const left=Math.max(...yTicks.map(y=>axisWord(y).length))*7+13;
    const tickValues=Array.from(new Set(allX)).sort((a,b)=>a-b);
    // 背景图元完全由本次实验数据生成。首个新样本落在 t=0 时，左端就位于 0。
    canvas(board,(width,plot)=>{
      const right=width-12,top=12,bottom=result.compact?72:width<360?140:164;
      const X=t=>xmin===xmax?(left+right)/2:left+(t-xmin)/(xmax-xmin)*(right-left);
      const Y=v=>bottom-(v-low)/(high-low)*(bottom-top);
      const g=svg(width,bottom+27);
      if(deadline!=null&&deadline<xmax){
        const start=X(Math.max(deadline,xmin));
        g.append(svgNode('rect',{x:start,y:top,width:right-start,height:bottom-top,fill:'#db6756','fill-opacity':'.14'}));
      }
      for(let j=0;j<9;j++){
        const y=top+j*(bottom-top)/8;
        g.append(stroke(left,y,right,y,j%4?'#1e414d':'#355664'));
      }
      yTicks.forEach(t=>g.append(label(left-8,Y(t)+4,axisWord(t),'end')));
      if(low<0&&high>0)g.append(stroke(left,Y(0),right,Y(0),'#7599a0'));
      // 标注真实采样时刻，优先保证首、末两个刻度可读，紧邻的刻度不叠字。
      const lastText=axisWord(xmax),reserve=right-lastText.length*7;
      let free=0;
      const spacing=Math.max(34,(right-left)/6);
      tickValues.forEach((t,j)=>{
        const px=X(t),text=axisWord(t),w=text.length*7;
        if(j!==0&&t!==xmax&&(px-w/2<free||px+w/2+7>reserve))return;
        g.append(stroke(px,top,px,bottom,'#365a64',{'stroke-dasharray':'2 4'}));
        const anchor=t===xmax&&xmax!==xmin?'end':t===xmin&&xmax!==xmin?'start':'middle';
        g.append(label(px,bottom+18,text,anchor));
        free=px+Math.max(spacing/2,w*(anchor==='start'?1:0.5)+7);
      });
      if(threshold!=null)g.append(stroke(left,Y(threshold),right,Y(threshold),'#ffd891',{'stroke-dasharray':'5 4','stroke-width':1.4}));
      if(deadline!=null&&deadline<=xmax&&deadline>=xmin)
        g.append(stroke(X(deadline),top,X(deadline),bottom,'#ffafa2',{'stroke-width':1.6,'stroke-dasharray':'5 3'}));
      const currentX=X(x.xs[index]);
      g.append(stroke(currentX,top,currentX,bottom,'#c5f4ee',{'stroke-opacity':0.55}));
      const marked=result.mark>=0&&result.mark<=index;
      if(marked){
        const px=X(x.xs[result.mark]);
        g.append(stroke(px,top,px,bottom,'#ffbf69',{'stroke-dasharray':'2 3','stroke-width':1.5}));
        g.append(svgNode('path',{d:'M'+(px-5)+' 1h10l-5 7Z',fill:'#ffc77c'}));
      }
      const curves=(l,i,ref)=>{
        const color=seriesColors[i%seriesColors.length],points=[];
        const xx=ref?previous.xs:x.xs;
        let d='',last=null;
        const step=/帧号|状态|槽号|版本号|掩码/.test(unit);
        xx.forEach((time,k)=>{
          if(ref?time>x.xs[index]:k>index)return;
          const v=l.values[k];
          if(!finite(v)){last=null;return}
          const px=X(time),py=Y(v);
          d+=last==null?'M'+px+' '+py:step?'H'+px+'V'+py:'L'+px+' '+py;
          last=py;
          const cursor=!ref&&k===index;
          const single=!finite(l.values[k-1])&&!finite(l.values[k+1]);
          const sample=!ref&&sparse&&result.rows[k][1]!=='拍间示意';
          if(single||sample||(!sparse&&cursor)||(!ref&&!sparse&&xx.length<=32)){
            const r=cursor?3.8:ref?2:2.3;
            points.push(dot(px,py,r,ref?'none':color,{stroke:ref?color:'#103440','stroke-width':1.2}));
          }
        });
        if(d)g.append(svgNode('path',{d,fill:'none',stroke:color,'stroke-linejoin':'round',
          'stroke-width':ref?1.7:2.1,'stroke-opacity':ref?0.7:1,'stroke-dasharray':ref?'5 4':twins[i]>=0?'8 6':'none'}));
        g.append(...points);
      };
      saved.forEach((l,i)=>curves(l,i,true));
      series.forEach((l,i)=>curves(l,i,false));
      plot.replaceChildren(g);
    });
    function reading(l,i){
      const value=l.values[index];
      legend(read,seriesColors[i%seriesColors.length],l.label+'  '+brief(value));
    }
    // 当前点在原始表未单列时（例如半步欧拉的对照序列）也给出可读数值。
    const read=div('rlp-point');
    series.forEach(reading);board.append(read);
  }
  function graphs(host,result,base,index){
    const units=new Map();
    for(const l of result.lines){
      const unit=l.unit||result.unit;
      if(!units.has(unit))units.set(unit,[]);
      units.get(unit).push(l);
    }
    let first=true;
    for(const [unit,series] of units){
      panel(host,result,base,index,unit,series,first);
      first=false;
    }
  }
  // 1-1 保留真实角度。小于 1° 的角差在小圆盘上接近重合，
  // 因而同时给出数字，并在右图用独立的角度轴读出微小变化。
  function spindle(host,result,index){
    const row=result.rows[index],deg=row[2],theta=deg*Math.PI/180;
    const detail=div('rlp-spindle'),face=svg(138,132);
    face.append(dot(69,66,55,'#0b2635',{stroke:'#436774'}));
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24,t=i%4?49:44;
      face.append(stroke(69+t*Math.sin(a),66-t*Math.cos(a),69+52*Math.sin(a),66-52*Math.cos(a),i%4?'#335765':'#72a39f'));
    }
    // 由 12 点方向顺时针指向当前轴角，琥珀色参考线固定在采样时刻。
    face.append(stroke(69,66,69,3,'#ffd28c',{'stroke-width':2.5}));
    const x=69+45*Math.sin(theta),y=66-45*Math.cos(theta);
    if(deg>0)face.append(svgNode('path',{d:'M69 21 A45 45 0 0 1 '+x+' '+y,fill:'none',stroke:'#75efd6','stroke-width':4}));
    face.append(stroke(69,66,x,y,'#75efd6',{'stroke-width':2.5}),dot(x,y,4,'#75efd6'),dot(69,66,6,'#75efd6'),dot(69,66,2.5,'#123044'));
    const readout=div('rlp-spindle-value');
    readout.append(el('span','','采样 0°'),el('span','',row[1]),el('b','',fmt(deg)+'°'),el('span','',row[0]+' μs'));
    detail.append(face,readout);host.append(detail);
  }
  function stepWindow(host,result,index){
    const row=result.rows[index],data=String(row[3]).split(/\s+/);
    const strip=div('rlp-window');
    const head=div('rlp-spread');
    head.append(el('span','','窗口从旧到新 · mm'),el('span','','第 '+(index+1)+' 点，经过 '+index+' 段'));
    const cells=div('rlp-cells');
    data.forEach(t=>cells.append(el('span',t==='200'?'rlp-new':'',t)));
    strip.append(head,cells,div('rlp-sum',data.reduce((s,v)=>s+Number(v),0)+' ÷ '+data.length+' ≈ '+row[2]+' mm'));
    host.append(strip);
  }
  // 阶跃与静止试验分开作图，避免让读者把用于统计波动的噪声当作阶跃的实际扰动。
  function auxiliary(id,result){
    if(!result||result.aux||id!=='4-2')return result?.aux;
    return {
      rows:result.rows,columns:['截取后 / ms'],unit:'mm',mark:-1,
      title:'静止图截取去掉起始十点后的 12 点。标准差按完整的 190 点计算。',
      lines:[{label:'原始偏差',values:result.rows.map(r=>r[4])},{label:'滤后偏差',values:result.rows.map(r=>r[5])}]
    };
  }
  /** 正余弦两轴按同一比例缩放。只连已经观察到的点，最后一行才闭合整圈。 */
  function xy(host,result,index){
    const panel=div('rlp-spindle'),g=svg(142,142);
    g.append(stroke(4,71,138,71,'#63848d'),stroke(71,4,71,138,'#63848d'),
      dot(71,71,39,'none',{stroke:'#66878b','stroke-dasharray':'3 3'}));
    for(const j of [0,1]){
      const c=seriesColors[j],points=[];
      for(const r of result.rows.slice(0,index+1)){
        const x=71+r[1+j*2]*39,y=71-r[2+j*2]*39;
        points.push(x+','+y);
        g.append(dot(x,y,points.length===index+1?3.4:1.7,c));
      }
      if(index===result.rows.length-1)points.push(points[0]);
      g.append(svgNode('polyline',{points:points.join(' '),fill:'none',stroke:c,'stroke-width':1.5}));
    }
    panel.append(g,div('rlp-spindle-value','横路 x 与纵路 y · 等比坐标，虚线为单位圆'));
    host.append(panel);
  }
  /** 取模前的位移决定方向。即使起点和终点重合，反向一整圈仍需保留。 */
  function arcs(host,result,index){
    const board=div('rlp-spindle'),g=svg(142,142),row=result.rows[index];
    const position=(n,r)=>[71+r*Math.sin(n/8192*2*Math.PI),71-r*Math.cos(n/8192*2*Math.PI)];
    const start=result.rows[0][3];
    g.append(dot(71,71,55,'none',{stroke:'#547e85'}),label(71,39,'0'));
    for(let i=0;i<16;i++){
      g.append(stroke(...position(512*i,53),...position(512*i,57),'#9ab8be'));
    }
    for(const [j,r] of [[0,50],[1,60]]){
      const count=row[1+j],color=seriesColors[j];
      const path=Array.from({length:65},(_,k)=>position(start+count*k/64,r).join(',')).join(' ');
      g.append(svgNode('polyline',{points:path,stroke:color,'stroke-width':3.4,fill:'none'}),
        dot(...position(start+count,r),3.3,color));
    }
    g.append(label(71,67,'8192 格'),label(71,86,'每圈'));
    board.append(g,div('rlp-spindle-value','内圈正向、外圈反向。两条弧仅表示候选路径。'));
    host.append(board);
  }
  function remaining(host,result,index){
    const r=result.rows[index],side=div('rlp-balance');
    const body=div('rlp-meter');
    for(const [value,cls] of [[r[3],'rlp-reached'],[r[4],'rlp-rest']]){
      const segment=el('span',cls);segment.style.flexGrow=value;body.append(segment);
    }
    side.append(div('rlp-rest-text','还差 '+r[4]),body,div('rlp-got','已到 '+r[3]));
    host.append(side);
  }
  function replay(host,result,index){
    const row=result.rows[index],path=div('rlp-trace');
    result.rows.forEach((r,k)=>{
      const item=el('span',k===index?'rlp-current':k<index?'rlp-past':'',k<=index?r[1]:'第 '+r[0]+' 步');
      path.append(item);
    });
    const slots=div('rlp-slots');
    ['A 槽','B 槽','待取','交付号'].forEach((label,i)=>{
      const active=row[1].includes(label[0])||i===3&&row[5]!=='—';
      const cell=div(active?'rlp-slot-active':'');
      cell.append(el('span','',label),el('b','',row[i+2]));slots.append(cell);
    });
    host.append(path,slots);
  }
  /** 锁定的两次实验按原始记录顺序找分歧，不能在采样周期改变后暗示同一行是同一时刻。 */
  function comparison(now,base,index){
    if(now.columns.join('|')!==base.columns.join('|'))return '基线的记录格式已变，须按各自列名核对。';
    for(let i=0;i<=index;i++){
      const r=now.rows[i],b=base.rows[i];
      if(!b)return '从第 '+(i+1)+' 行起，基线已结束。';
      const j=r.findIndex((v,k)=>v!==b[k]);
      if(j>=0)return '与基线最早不同在第 '+(i+1)+' 行 · '+now.columns[j]+'，'+fmt(b[j])+' → '+fmt(r[j]);
    }
    if(index===now.rows.length-1&&base.rows.length>now.rows.length)return '本次记录先结束，基线仍有 '+(base.rows.length-now.rows.length)+' 行。';
    return '截至第 '+(index+1)+' 行，记录与锁定的基线相同。';
  }
  function table(result,index,headline){
    const box=el('details','rlp-table');
    const title=el('summary','',headline+' · '+(index+1)+' 行');
    box.append(title);
    const populate=()=>{
      if(!box.open||box.querySelector('table'))return;
      const area=div('rlp-scroll'),grid=el('table'),head=el('thead'),body=el('tbody');
      area.tabIndex=0;area.setAttribute('role','region');area.setAttribute('aria-label',headline);
      const header=el('tr');
      result.columns.forEach(value=>{
        const cell=el('th','',value);cell.scope='col';header.append(cell);
      });
      head.append(header);
      result.rows.slice(0,index+1).forEach((r,i)=>{
        const tr=el('tr',i===result.mark?'rlp-important':'');
        if(i===index)tr.setAttribute('aria-current','step');
        r.forEach((v,j)=>tr.append(el(j?'td':'th','',fmt(v))));
        body.append(tr);
      });
      grid.append(head,body);area.append(grid);box.append(area);
    };
    box.ontoggle=populate;
    return {box,populate};
  }
  /** 绘制一条已经提交预测的实验。index 是当前可见记录的末行，基线为上次锁定的 run 返回值。
   * 同一课单步时保留读者已打开的表格、焦点和横向滚动位置，不把背景结果读成个人实测。 */
  function draw(host,{id,p,result,baseline,index}){
    host.querySelectorAll('.rlp-canvas').forEach(n=>resize?.unobserve(n));
    if(!result?.rows?.length){host.replaceChildren(div('rlp-empty','本次没有可显示的记录。'));return}
    const end=result.rows.length-1;
    index=finite(index)?Math.max(0,Math.min(end,Math.floor(index))):end;
    const row=result.rows[index],show=div('rlp-view'),head=div('rlp-head');
    const root=el('figure','rlp'),key=el('span','rlp-key');
    root.dataset.lesson=id;
    const old=host.querySelector('.rlp');
    const states=old?.dataset.lesson===id?[...old.querySelectorAll('details')].map(d=>{
      const s=d.querySelector('.rlp-scroll');
      return {open:d.open,top:s?.scrollTop,left:s?.scrollLeft,focused:d.contains(document.activeElement),inGrid:s===document.activeElement};
    }):[];
    host.replaceChildren(root);
    if(result.mark>=0&&result.mark<=index)key.textContent='▼ 关键行 '+(result.mark+1);
    head.append(el('b','',result.columns[0]+'　'+fmt(row[0])),key);
    show.append(head);root.append(show);
    if(id==='4-2')stepWindow(show,result,index);
    if(id==='12-4')replay(show,result,index);
    if(Array.isArray(result.chain))show.append(div('rlp-chain',result.chain.join(' → ')));
    const body=div('rlp-body');
    show.append(body);
    if(id==='1-1')spindle(body,result,index);
    if(id==='5-3')xy(body,result,index);
    if(id==='6-1')arcs(body,result,index);
    if(id==='9-2')remaining(body,result,index);
    const plots=div('rlp-plots');
    body.append(plots);
    graphs(plots,result,baseline,index);
    if(id==='9-2'&&index>0)show.append(div('rlp-euler','旧值 '+row[1]+' ＋ 增量 '+row[2]+' ≈ 新值 '+row[3]));
    if(baseline)show.append(div('rlp-compare',comparison(result,baseline,index)));
    const parts=[table(result,index,'逐行核对')];
    const other=auxiliary(id,result);
    if(other?.rows?.length){
      const aux={...other,compact:id==='4-2'},title=aux.title||'对照曲线';
      show.append(div('rlp-extra',id==='4-2'?'静止段 · 标准差 '+brief(result.rawSigma)+' → '+brief(result.sigma)+' mm':title));
      const count=Math.max(0,Math.round((aux.rows.length-1)*(end?index/end:1)));
      graphs(show,aux,auxiliary(id,baseline),count);
      if(result.aux)parts.push(table(aux,count,'对照表'));
      if(id==='4-2')show.append(div('rlp-note',title));
    }
    const reading=el('figcaption','rlp-record');
    row.forEach((v,i)=>{
      if(i===0||id==='4-2'&&i===3)return;
      const field=div('rlp-field');field.append(el('span','',result.columns[i]),el('b','',fmt(v)));
      reading.append(field);
    });
    root.append(reading);
    parts.forEach(({box,populate},i)=>{
      root.append(box);
      const state=states[i];
      if(state?.open){
        box.open=true;populate();
        const scroll=box.querySelector('.rlp-scroll');
        scroll.scrollTop=state.top||0;scroll.scrollLeft=state.left||0;
      }
      if(state?.focused)box.querySelector(state.inGrid?'.rlp-scroll':'summary')?.focus({preventScroll:true});
    });
  }
  window.RiverPlot={draw};
})();
