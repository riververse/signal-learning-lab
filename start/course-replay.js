/* 第 12 周 · 两种输入，共用一遍检查。每次挂载只在当前页面内保留教学数据。 */
(()=>{
  'use strict';
  const header='场景,转速_rpm,时限_us,发送序号,采样_us,到达_us,传输耗时_us,CRC,仅查CRC时滞后_度,综合判定,最近接收序号,最近接收帧年龄_us,最近接收帧状态,最近接收位置_度,未超龄位置_度';

  /** 复核第一周两个脚本的固定五帧，兼作内置样例。只用可调的三个整数生成对照，
   * 不把 CSV 里的位置、拒收理由或缓存有效标记当成可信结论。 */
  function example(rpm=600,limit=1000,trial=2000){
    let last=null;
    return [
      ['正常',100,10000,200],['乱序',99,9000,2000],['位翻转',101,11000,200],
      ['试验',102,12000,trial],['恢复',103,14000,200]
    ].map(([name,id,stamp,delay])=>{
      const used=stamp+delay, bad=id===101;
      const reason=bad?'拒绝 · 校验失败':last&&id<=last.id?'拒绝 · 乱序':delay>limit?'拒绝 · 超时':'接收';
      if(reason==='接收')last={id,stamp,angle:((rpm*6*stamp/1000%360000)/1000).toFixed(3)};
      const age=last?used-last.stamp:'', fresh=last&&age<=limit;
      const lag=rpm*6*delay/1e6;
      // 两位小数恰逢二进制可精确表示的中点时，Python 取偶数，JS 的 toFixed 向上取。
      const rounded=lag%0.5===0.125?(lag-0.005).toFixed(2):lag.toFixed(2);
      return [name,rpm,limit,id,stamp,used,delay,bad?'失败':'通过',bad?'':rounded,reason,
        last?.id??'',age,!last?'无记录':fresh?'未超龄':'已过期',last?.angle??'',fresh?last.angle:''].map(String);
    });
  }

  /** 限定为两份脚本原样导出的 UTF-8 表。列值不含引号或逗号，拒绝扩列、残行与混入的文本。 */
  function readReport(text){
    const lines=text.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/);
    if(lines.shift()!==header||lines.length!==5)throw Error();
    const rows=lines.map(line=>line.split(','));
    const rpm=Number(rows[0][1]),limit=Number(rows[0][2]),delay=Number(rows[3][6]);
    if(![rpm,limit,delay].every(n=>Number.isSafeInteger(n)&&n>=0)||rpm>3000||delay>2000)throw Error();
    const expected=example(rpm,limit,delay);
    if(rows.some((row,i)=>row.length!==15||row.some((value,k)=>value!==expected[i][k])))throw Error();
    return positions(rows);
  }

  // 两个转换入口统一用微秒。保留来源和原表行号，删行不重排编号。
  // 本题收到就用。用发送侧记录核对坏帧的序号；缓存里即使有数，也不可当成新位置。
  function positions(table){
    return table.map((row,i)=>({
      source:'位置表',line:i+2,id:+row[3],clock:'共用时钟',unit:'微秒',sample:+row[4],use:+row[5],valid:row[9]==='接收',
      angle:row[9]==='接收'?+row[13]:null,reason:row[9].replace('拒绝 · ','').replace('校验失败','坏帧')
    }));
  }
  function windows(){
    // 1024 Hz、256 点一窗、每 128 点更新。首点是第 0 点，第 255 点才是末样本。
    // 用完整精度相减，显示时才取三位小数。交替模拟首点后 253、255 毫秒使用。
    return [[100,0],[100,0],[64,36],[64,36],[0,0]].map(([low,high],i)=>{
      const start=i*125000;
      return {source:'振动表',line:i+2,id:i+1,clock:'共用时钟',unit:'微秒',start,
        sample:start+255*1e6/1024,use:start+(i%2?255000:253000),valid:low+high>1e-9,low,high};
    });
  }

  /** 共用检查。以整批应收序号查缺，以原始到达顺序查乱序，绝不用角度或类别去重。 */
  function check(rows,first){
    const seen=new Set(),late=[],missing=[],usable=[];
    let highest=-1;
    for(const r of rows){
      if(r.id<highest)late.push(r.id);
      highest=Math.max(highest,r.id);
      if(!seen.has(r.id)&&r.valid&&age(r)!==null)usable.push(r);
      seen.add(r.id);
    }
    for(let id=first;id<first+5;id++)if(!seen.has(id))missing.push(id);
    const summary=[missing.length?'缺号 #'+missing.join('、#'):'无缺号',
      late.length?'乱序 #'+late.join('、#'):'顺序正常','有效 '+usable.length+'/'+rows.length];
    return {summary:summary.join(' · '),usable,missing,late};
  }
  function age(r){
    return r.clock==='共用时钟'&&r.unit&&r.use>=r.sample?r.use-r.sample:null;
  }

  // 位置只用两条已接收记录的采样时间算速度。五帧内实际转角小于半圈，取最短有向差。
  function speed(rows){
    if(rows.length<2)return '可用位置不足两条，暂不测速。';
    const a=rows[0],b=rows.at(-1),degrees=(b.angle-a.angle+540)%360-180;
    const rpm=Math.round(degrees*1e6/(6*(b.sample-a.sample)));
    return '#'+a.id+' → #'+b.id+'，'+rpm+' 转/分。'+(rpm?'只取接收帧，按采样间隔算。':'角度相同，序号不同，两帧都保留。');
  }
  function classify(r){
    if(!r.valid)return '无效';
    const ratio=r.high/(r.low+r.high);
    return ratio===0.18?'待判':ratio<0.18?'A 类':'B 类';
  }

  function explainClass(r){
    if(!r.valid)return '#'+r.id+' 总能量为零，跳过分类。';
    const ratio=r.high/(r.low+r.high);
    return '#'+r.id+' 高频能量占比 '+ratio+'，分类边界 0.18，结果为 '+classify(r)+'。';
  }

  function node(tag,cls,text=''){
    const item=document.createElement(tag);
    item.className=cls;item.textContent=text;
    if(tag==='button')item.type='button';
    return item;
  }

  /** 用当前表中实际存在的行生成完整 Python 示例。保留到达顺序，缺号对照独立的
   * 应收范围。页面同时给出同一输入的检查结果，读者无需运行环境也能核对。 */
  function pythonLesson(box){
    const lesson=node('div','cr-python'),title=node('div','cr-title'),copy=node('button','cr-copy','复制代码');
    const grid=node('div','cr-example'),pre=node('pre',''),code=node('code','');
    const guide=node('div','cr-guide'),output=node('code','cr-output'),hint=node('div','cr-hint'),range=node('div','');
    const label=node('div','cr-expected');
    label.append(node('b','','输出'),output);
    guide.append(node('div','','输入 ids 取上表的到达顺序。只用 Python 内置函数。'),label,range,
      node('div','','max(ids[:i]) 找出之前最大的序号。当前号更小，就用 append 把它记到乱序表里。'),hint);
    title.append(node('b','','用 Python 核对这张表'),copy);
    pre.append(code);grid.append(pre,guide);lesson.append(title,grid);box.append(lesson);
    copy.onclick=async()=>{
      const text=code.textContent;
      try{
        await navigator.clipboard.writeText(text);
        if(code.textContent===text)copy.textContent='已复制';
      }catch{
        // 离线文件或浏览器禁止写入剪贴板时，仍可直接复制屏幕上的完整代码。
        window.getSelection().selectAllChildren(code);
        copy.textContent='已选中，请手动复制';
      }
    };
    return (rows,first,report)=>{
      const ids=rows.map(r=>r.id);
      code.textContent=[
        'ids = ['+ids.join(', ')+']',
        'need = set(range('+first+', '+(first+5)+'))',
        'gap = sorted(need - set(ids))',
        'late = []',
        'for i in range(1, len(ids)):',
        '    if ids[i] < max(ids[:i]):',
        '        late.append(ids[i])',
        'print("缺号", gap, "乱序", late)'
      ].join('\n');
      output.textContent='缺号 ['+report.missing.join(', ')+'] 乱序 ['+report.late.join(', ')+']';
      range.textContent='range 不含右端，所以 need 是 '+first+'～'+(first+4)+'。减去 set(ids) 就剩缺号，[] 表示没有。';
      copy.textContent='复制代码';
      hint.textContent=first===99?
        '只看相邻采样时刻，9 跳到 '+rows[2].sample/1000+' 毫秒，容易误报缺了 10 毫秒那帧。其实 #100 已经先到。':
        '相邻末点通常间隔 125 毫秒。若少了最后一窗，就没有下一项可比，仍要核对应收清单。';
    };
  }

  /** 在第 12 周周二的内容区末尾追加一个实验，重复调用不重置读者的选择。
   * 只处理用户主动选取的一份 CSV，不上传、不写入学习进度或浏览器存储。 */
  function mount(container){
    if(container.querySelector('.cr-replay'))return;
    const box=node('div','cr-replay'),tools=node('div','cr-tools'),drop=node('button','cr-drop');
    const track=node('div','cr-track'),checkLine=node('div','cr-check'),detail=node('div','cr-detail');
    const intro=node('div','cr-intro'),caption=node('div','cr-caption');
    const note=node('div','cr-note'),device=node('div','cr-device'),files=node('div','cr-import');
    const optional=node('details','cr-optional'),load=node('button','cr-load','选择本机 CSV'),reset=node('button','cr-reset','恢复内置表');
    const picker=node('input','cr-file'),status=node('span','cr-status','仅本机读取 · 15 列 5 行 · 最大 8 KB');
    const data={position:positions(example()),vibration:windows()};
    const selected={position:99,vibration:1},removed={position:false,vibration:false};
    let source='position';
    track.setAttribute('role','group');track.setAttribute('aria-label','按到达顺序选择一行查看时刻');
    for(const line of [checkLine,detail,status])line.setAttribute('role','status');
    for(const [key,label] of [['position','位置帧'],['vibration','振动窗']]){
      const button=node('button','',label);button.dataset.source=key;
      button.onclick=()=>{source=key;draw()};tools.append(button);
    }
    drop.onclick=()=>{removed[source]=!removed[source];draw()};
    tools.append(drop);

    function inspect(r){
      selected[source]=r.id;
      for(const item of track.children)item.setAttribute('aria-pressed',String(+item.dataset.id===r.id));
      const time=age(r),position=source==='position';
      const stamp=position?'采样 '+r.sample/1000:'首点 '+r.start/1000+'，末点 '+(r.sample/1000).toFixed(3);
      const elapsed=time===null?'年龄未知':position?'年龄 '+time+' 微秒（'+time/1000+' 毫秒）':
        '末点年龄约 '+(time/1000).toFixed(3)+' 毫秒';
      const first=position||time===null?'':'首点年龄 '+(r.use-r.start)/1000+' 毫秒。';
      detail.replaceChildren(node('b','','#'+r.id+' · '+elapsed),
        node('span','',r.clock+'，'+stamp+'，使用 '+r.use/1000+' 毫秒。'+first));
      if(!position)device.replaceChildren(node('b','','振动分类'),node('span','',explainClass(r)));
    }
    function draw(){
      const position=source==='position',all=data[source],cut=removed[source],target=all[2].id;
      const rows=all.filter(r=>!cut||r.id!==target);
      const first=position?99:1,report=check(rows,first);
      intro.textContent=position?(reset.hidden?'已内置第 1 周完整五帧，无需找文件。':'正在用你选的五帧报告。')+
        (cut?'恢复 #101，看看缺号如何变化。':'试着删去 #101，观察缺号和乱序。'):
        '已内置五个振动窗，每 125 毫秒更新一次。'+(cut?'恢复 #3 再核对。':'试着删去 #3。');
      const stamp=position?'采样':'末点';
      caption.replaceChildren('按到达顺序 · ',node('span','cr-wide',stamp+' → 使用'),
        node('span','cr-stack','上为'+stamp+'，下为使用'),'（毫秒）');
      for(const button of tools.querySelectorAll('[data-source]'))button.setAttribute('aria-pressed',String(button.dataset.source===source));
      drop.textContent=(cut?'恢复 #':'删去 #')+target;
      checkLine.replaceChildren(node('b','','共用检查'),node('span','',report.summary));
      checkLine.dataset.gap=String(cut);
      track.replaceChildren();
      for(const row of all){
        const item=node('button','cr-point'),absent=cut&&row.id===target;
        item.dataset.id=String(row.id);item.disabled=absent;
        item.title=row.source+' · 原表第 '+row.line+' 行';
        const label=absent?'缺号':position?row.reason:classify(row);
        const sampled=position?String(row.sample/1000):(row.sample/1000).toFixed(3);
        item.append(node('b','','#'+row.id),node('span','cr-sample',absent?'—':sampled),
          node('span','cr-use',absent?'—':String(row.use/1000)),node('span','cr-state',label));
        item.dataset.valid=String(row.valid);item.onclick=()=>inspect(row);track.append(item);
      }
      inspect(rows.find(r=>r.id===selected[source])||rows[0]);
      note.textContent=position?(cut?'#101 原本校验失败，删行后才算缺号。#99 仍在表里，只记乱序。':
        '#101 虽是坏帧，发送日志里仍有这一行。#99 晚于 #100 抵达，属于乱序。'):
        (cut?'#3 缺失，#2 到 #4 相隔 250 毫秒。':'')+'#1、#2 同为 A 类，序号不同，两窗都保留。';
      if(position)device.replaceChildren(node('b','','位置测速'),node('span','',speed(report.usable)));
      updateCode(rows,first,report);
    }

    picker.type='file';picker.accept='.csv';picker.hidden=reset.hidden=true;
    load.onclick=()=>picker.click();
    function replacePosition(table,message){
      source='position';data.position=table;selected.position=99;removed.position=false;
      status.textContent=message;reset.hidden=table===builtIn;draw();
    }
    reset.onclick=()=>{
      replacePosition(builtIn,'已恢复第 1 周的内置五帧。');load.focus();
    };
    picker.onchange=async()=>{
      const file=picker.files[0];picker.value='';
      if(!file)return;
      load.disabled=reset.disabled=true;
      try{
        if(!/\.csv$/i.test(file.name)||file.size>8192||!file.size)throw Error();
        const table=readReport(await file.text());
        replacePosition(table,'已读取本机五帧，仅在本页使用。');
      }catch{
        status.textContent='无法读取。请选第 1 周原始 CSV，15 列 5 行，最大 8 KB。原表已保留。';
      }finally{
        load.disabled=reset.disabled=false;
      }
    };
    const builtIn=data.position;
    files.append(load,picker,reset,status);
    optional.append(node('summary','','可选 · 用自己的报告替换内置五帧'),
      node('div','cr-file-help','完成上面的练习无需文件。这里仅接收第 1 周脚本生成的完整位置表。'),files);
    box.append(intro,tools,caption,track,checkLine,note,detail,device);
    const updateCode=pythonLesson(box);
    box.append(optional);container.append(box);draw();
  }
  window.RiverCourseReplay={mount};
})();
