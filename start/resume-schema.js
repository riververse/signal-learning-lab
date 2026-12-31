/* 网页、APK 和 Worker 共享的续学对象白名单。仅检查结构和取值，设备权限、
 * 版本及身份仍由服务端独立核验。不要把页面表单展开合并到进度对象。 */
(function(){
  'use strict';
  const kind=key=>key.split('/')[0];
  const scope=key=>({draft:'draft',note:'note',qtext:'question'})[kind(key)]||'basic';
  const course=id=>/^course-(?:[1-9]|1[012])-[1-6]$/.test(id);
  const article=id=>course(id)||/^(?:async|bridge|inject|priority|capacity|contract|method-(?:[1-9]|1[012])(?:0[1-9]|10|11))$/.test(id);
  const hex=id=>/^[a-f0-9]{32}$/.test(id);
  const num=(min,max,step=0)=>v=>Number.isFinite(v)&&v>=min&&v<=max&&(!step||Math.abs(v/step-Math.round(v/step))<1e-8);
  const int=(min,max)=>v=>Number.isSafeInteger(v)&&v>=min&&v<=max, bool=v=>typeof v==='boolean', yes=v=>v===true;
  const one=(...options)=>v=>options.includes(v);
  const match=re=>v=>typeof v==='string'&&re.test(v);
  const date=v=>match(/^\d{4}-\d{2}-\d{2}$/)(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  const fields=(required,optional={})=>v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&
    Object.entries(required).every(([k,test])=>Object.hasOwn(v,k)&&test(v[k]))&&
    Object.keys(v).every(k=>Object.hasOwn(required,k)||Object.hasOwn(optional,k)&&optional[k](v[k]));
  const id=v=>typeof v==='string'&&article(v), text=fields({text:v=>typeof v==='string'&&v.length<=4000});
  const n=int(0,999999),track=one('theory','practice'),hint=int(0,2);
  const state=fields({n,hint,submitted:bool});
  const params=a=>Array.isArray(a)&&a.length<=32&&a.every(x=>num(-1e12,1e12)(x)||bool(x)||match(/^[a-z][a-z0-9_-]{0,18}$/)(x));
  const labs={
    angle:fields({queue:int(0,24)}),
    filter:fields({period:num(.25,3,.25),step:int(1,5)},{budget:num(0,15,.25),cost:num(0,10,.25),noise:num(0,4,.25)}),
    travel:fields({period:int(1,100000),decode:int(0,100000),link:int(0,100000),speed:num(0,100,.1),
      other:int(0,1e6),budget:int(1,1e6),loss:bool,mode:one('async','direct')}),
    perf:fields({version:int(0,3),frame:int(1,200)}),
    diff:v=>fields({sample:int(0,3),index:int(0,v?.sample===2?2:3)})(v),
    python:fields({fn:one('flatnonzero','unwrap','mean','hanning','rfft','rfftfreq','read_until','set_filters','decode_message','approx','signalblocker','detrend','welch','butter','sosfilt','find_peaks','correlate','plot','step','bar','read_csv','rolling','value_counts'),sample:int(0,2)})
  };
  // v1 原始事实只接受服务端投影。客户端不能通过 v2 接口生成或删除成绩。
  function fact(e){
    const valid=(pattern,x)=>typeof x==='string'&&pattern.test(x),validId=x=>typeof x==='string'&&hex(x);
    const instant=x=>valid(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
    const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const shapes={
    check:['checked'],self:['state'],proof:['context'],cursor:['outcome'],revoke:['ref'],
    grade:['axis','variantId','question','hint','answerSeen','result','error']
  };
  const eventSignature=e=>JSON.stringify([e.kind,e.lessonId,e.kind==='cursor'?e.step:null,...shapes[e.kind].map(k=>e[k])]);
  function allowed(e){
    if(!e||!instant(e.at)||!validId(e.id)||!valid(/^\d{4}-\d\d-\d\d$/,e.practiceDate)||
      !instant(e.practiceDate+'T00:00:00.000Z')||!valid(/^(?:course-(?:[1-9]|1[012])-[1-6]|week-(?:[1-9]|1[012]))$/,e.lessonId)||
      !Number.isInteger(e.step)||e.step<0||e.step>5||typeof e.kind!=='string'||!Object.hasOwn(shapes,e.kind))return false;
    const offset=Date.parse(e.at)-Date.parse(e.practiceDate);
    if(offset< -14*3600000||offset>=36*3600000)return false;
    if(e.lessonId.startsWith('week-')&&!['revoke','check'].includes(e.kind))return false;
    const keys=['id','at','practiceDate','lessonId','kind','step',...shapes[e.kind]];
    if(e.kind!=='revoke'&&validId(e.replaces)&&e.replaces!==e.id)keys.push('replaces');
    if(!same(Object.keys(e).sort(),keys.sort()))return false;
    switch(e.kind){
      case 'check':return typeof e.checked==='boolean';
      case 'self':return ['done','review','ask','resolved','none'].includes(e.state);
      case 'proof':return ['field','desktop','solo','none'].includes(e.context);
      case 'cursor':return ['resume','pause','complete'].includes(e.outcome);
      case 'revoke':return validId(e.ref)&&e.ref!==e.id;
      case 'grade':return ['math','engineering'].includes(e.axis)&&valid(/^v1-0-[a-f0-9]{24}$/,e.variantId)&&
        ['numeric','choice','mixed'].includes(e.question)&&typeof e.hint==='boolean'&&typeof e.answerSeen==='boolean'&&
        ['wrong','guided','independent'].includes(e.result)&&!(e.result==='independent'&&(e.hint||e.answerSeen))&&
        (e.result==='wrong'?['unit','value','condition','time-origin','budget','boundary','evidence'].includes(e.error):e.error==='none');
    }
  }

    return allowed(e);
  }

  function type(key){
    if(typeof key!=='string'||!key||key.length>150||/[^a-z0-9./_-]/.test(key))return;
    const parts=key.split('/'),[k,a,b,c,d]=parts,len=parts.length;
    if(len===1){
      if(k==='focus')return fields({target:s=>typeof s==='string'&&/^(lab|read|day|quiz)\//.test(s)&&!!type(s)});
      if(k==='chosen')return fields({id});
      if(k==='paused')return yes;
      if(k==='closed')return fields({id,date});
    }
    if(k==='seen'&&(len===4||len===5&&d==='day')&&article(a)&&track(b)&&/^(?:0|[1-9]\d{0,5})$/.test(c))return one(1,2);
    if(k==='note'&&len===3&&course(a)&&one('recall','recap')(b))return text;
    if(k==='draft'&&len===5&&article(a)&&track(b)&&c==='1.0'&&/^(?:0|[1-9]\d{0,5})$/.test(d))return text;
    if(len!==2)return;
    if(k==='window'&&a==='filter')return fields({version:one(1),points:one(3,4,5,9),period:num(.25,3,.25),step:int(1,9),paused:yes},{budget:num(0,15,.25),cost:num(0,10,.25),noise:num(0,4,.25)});
    if(k==='lab'){
      if(Object.hasOwn(labs,a))return labs[a];
      if(course(a)||/^work-(?:[1-9]|1[012])-[1-6]$/.test(a))return fields({params,step:int(0,1000)},{baseline:params});
    }
    if(hex(a)){
      if(k==='fact')return v=>v?.id===a&&fact(v);
      if(k==='question')return fields({id,solved:bool});
      if(k==='qtext')return text;
    }
    if(!article(a))return;
    switch(k){
      /* 单列阅读扩展，旧客户端更新 read 时不会覆盖稳定段落。查阅栈、选区和像素均不得上传。 */
      case 'reader':return fields({courseId:one('river'),lessonId:one(a),sectionId:match(/^[a-z0-9_-]{1,80}$/),blockId:match(/^[a-z0-9_-]{1,100}$/),ratio:num(0,1),contentVersion:int(1,99999),mode:one('main'),version:one(1)},{step:int(0,5)});
      case 'read':return fields({section:match(/^[a-z0-9_-]{1,48}$/),block:int(0,99999),ratio:num(0,1),version:one(2)},{expanded:bool});
      case 'star':case 'review':case 'done':return yes;
      case 'defer':return date;
      case 'draft':case 'note':return text;
      case 'day':if(course(a))return fields({step:int(0,5)},{track,n,mode:one('diagnose','review','challenge'),hint,short:bool,submitted:bool,theory:state,practice:state});break;
      case 'quiz':return fields({track,n,version:one(1),hint,submitted:bool,source:one('read','day','today','review')});
      case 'skip':return yes;
    }
  }
  function valid(key,value){
    const test=type(key);
    return !!test&&(value===null?!['fact','seen'].includes(kind(key)):test(value)===true);
  }
  const api=Object.freeze({kind,scope,valid});
  if(typeof window!=='undefined')window.RiverSchema=api;
  if(typeof module!=='undefined')module.exports=api;
})();
