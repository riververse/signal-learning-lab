/* 在浏览器本地检索公开内容。站点继续使用原目录和发布日期，不上传输入或学习记录。
 * 分词只处理输入框中的短问题，不对数百篇文章反复分词。Node 测试与页面使用相同实现。 */
(() => {
  'use strict';

  // 仅将有实际对应关系的词合组。保留原词，区分标题直接命中和相关表达。
  const groups = [
    ['dma','直接存储器访问','直接内存访问'], ['sram','静态随机存储器','静态内存'],
    ['mcu','单片机','微控制器'], ['串口','uart'], ['adc','模数转换','模数转换器'],
    ['fft','快速傅里叶变换'], ['pll','锁相环'], ['kalman','卡尔曼'],
    ['biss-c','bissc'], ['mns','三码道','三码轨'], ['编码器','码盘'],
    ['转速','旋转速度','测速'], ['纹波','波动','抖动'], ['周期性','周期'],
    ['匀速旋转','匀速转','匀速'], ['时间戳','时间标记'], ['丢失','缺失','丢了','少了','遗漏'],
    ['日志','log','串口记录'], ['漏采','漏采样','丢采样','采样丢失'],
    ['agent','智能体'], ['prompt','提示词'], ['景深','背景虚化'], ['焦外','虚化'],
    ['过曝','过暴','曝光过度'], ['曝光不足','欠曝'], ['番茄','西红柿'], ['土豆','马铃薯'],
    ['出水','水多','出汤','冒水'], ['粘锅','黏锅'],
    ['合影','合照'], ['对焦','焦点']
  ];
  const aliases = new Map(groups.flatMap(group=>group.map(word=>[word,group])));
  // 优先切出领域词，避免默认分词把“漏采”“单片机”拆成单字。
  const stop = new Set(('为什么 怎么回事 怎么办 怎么样 怎么 怎样 如何 什么 原因 总是 老是 一直 时候 需要 可以 '+
    '是不是 到底 是什么 有没有 会有 才能 才不 才会 才不会 不会 出现 想知道 想问 发生 现象 这个 那个 问题 导致 造成 '+
    '我 的 了 会 有 是 吗 呢 啊 让 时 能 要 在 很 总').split(' '));
  const dictionary = [...new Set([...aliases.keys(), ...[...stop].filter(s=>s.length>1),
    '羊肉','鸡翅','排骨','鸡蛋','鸡腿','青椒','葱油','曝光','快门','构图','采样','丢帧','三分法',
    '内存','缓冲区','双缓冲','偏心','机械','校验','传感器','滤波','放大器','运放','供电','信号'])];
  const splitKnown = new RegExp('('+dictionary.filter(x=>/^[\u3400-\u9fff]+$/.test(x))
    .sort((a,b)=>b.length-a.length).join('|')+')','g');
  const segmenter = typeof Intl.Segmenter==='function' ? new Intl.Segmenter('zh',{granularity:'word'}) : null;
  const canonical = value=>value.normalize('NFKC').toLowerCase()
    .replace(/m\s*[/、]\s*n\s*[/、]\s*s/g,'mns')
    .replace(/[零一二两三四五六七八九](?=[行帧条次步个块组])/g,n=>String('零一二三四五六七八九'.indexOf(n==='两'?'二':n)))
    .replace(/([0-9])\s+([行帧条次步个块组])/g,'$1$2');
  const chunks = /[0-9]+[行帧条次步个块组]|[a-z0-9]+(?:[-._][a-z0-9]+)*(?:\+\+)?|[\u3400-\u9fff]+/g;

  // 返回原句、每个概念可命中的表达和高亮词。组之间取交集，同一组内取并集。
  function parse(input) {
    const text = canonical(input.trim());
    const tokens = new Set();
    function take(word) { if (word&&!stop.has(word)) tokens.add(word); }
    for(const chunk of text.match(chunks)||[]) {
      if (/^[a-z0-9]/.test(chunk)) {take(chunk);continue;}
      chunk.split(splitKnown).forEach((part,index)=>{
        if (!part || stop.has(part)) return;
        if (index%2 || part.length<3) take(part);
        else if(segmenter) for(const entry of segmenter.segment(part)) take(entry.segment);
        else for(let i=0;i<part.length-1;i++) take(part.slice(i,i+2));
      });
    }
    // “日志少三行”和“日志少了 3 行”只差助词与计数写法。
    if (tokens.has('少')&&tokens.size>1) { tokens.delete('少'); tokens.add('少了'); }
    const terms=[...tokens].map(word=>[word,...(aliases.get(word)||[]).filter(x=>x!==word)]);
    const counts=[...text.matchAll(/(\d)([行帧条次步个块组])/g)].map(([,n,unit])=>'零一二三四五六七八九'[n]+unit);
    const marks=[...new Set([input.trim().normalize('NFKC').toLowerCase(),...terms.flat(),...counts])].filter(Boolean);
    return {text,terms,marks};
  }

  // 只收录目录中明确选出的摘要、场景和实践片段。避免将地址、对象或整篇内容展示为摘要。
  function prepare(row, fragments, previous) {
    const excerpts = [...new Set([
      ...[fragments].flat(2).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().replace(/\s+/g,' ')),
      ...(previous?.excerpts||[])
    ])];
    return {title:canonical(row.title),words:canonical(row.words),body:canonical(excerpts.join(' ')),excerpts};
  }
  function score(record, query) {
    if (!query.text) return 0;
    const {title,words,body}=record;
    const phrase=title.includes(query.text)?120:words.includes(query.text)?50:body.includes(query.text)?26:0;
    if(!query.terms.length) return phrase || -1;
    let value=0;
    for(const options of query.terms) {
      let best=0;
      for(const word of options) {
        const weight = title.includes(word)?14:words.includes(word)?8:body.includes(word)?5:0;
        best=Math.max(best,weight*(word===options[0]?1:0.75));
      }
      // 即使分词器将连续术语拆错，也不丢掉原句完全命中的结果。
      if(!best) return phrase || -1;
      value+=best;
    }
    return phrase+value/query.terms.length;
  }
  // 只为当前页实际绘制的结果生成片段。优先显示含查询词的句子，长句从命中处附近截取。
  function excerpt(record,query) {
    if(!query.text) return '';
    let best=0, selected='', at=0;
    for(const fragment of record.excerpts) {
      for(const piece of fragment.split(/(?<=[。！？])/)) {
        const line=canonical(piece);
        let points=0,first=line.length;
        for(const choices of query.terms) {
          for(const word of choices) {
            const pos=line.indexOf(word);
            if(pos<0) continue;
            points+=choices[0]===word?2:1;
            first=Math.min(first,pos);
            break;
          }
        }
        if(points>best){selected=piece;best=points;at=first;}
      }
    }
    if(!selected) return '';
    const start=at>50?Math.max(0,at-18):0;
    return (start?'…':'')+selected.slice(start,start+74)+(selected.length>start+74?'…':'');
  }
  const api={parse,prepare,score,excerpt};
  if (typeof module==='object'&&module.exports) module.exports=api;
  else window.RiverSearch=api;
})();
