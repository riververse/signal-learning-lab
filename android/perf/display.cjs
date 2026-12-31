'use strict';

/**
 * 检查屏幕中央的像素分布，给出“疑似白屏或纯色屏”线索。
 * 仅用于独立测试设备。调用方提供 adb exec-out screencap 的未压缩缓冲区，
 * 返回值只有计数、尺寸、分类。截图不落盘，不读取文字，也不作为可交互证据。
 */
function frame(buffer){
  if(!Buffer.isBuffer(buffer)||buffer.length<12)throw Error('缺少屏幕数据');
  const width=buffer.readUInt32LE(0),height=buffer.readUInt32LE(4),format=buffer.readUInt32LE(8);
  // Android 常见的 RGBA_8888、RGBX_8888、BGRA_8888。遇到其他格式，保留“未核验”。
  if(![1,2,5].includes(format)||width<64||height<64||width*height>16*1024*1024)
    throw Error('无法解析屏幕格式或尺寸');
  const offset=buffer.length-width*height*4;
  if(offset!==12&&offset!==16)throw Error('屏幕像素数与尺寸不一致');
  // 去掉系统状态栏、应用工具栏与底栏，避免正文全空时残留的导航图标被误判为内容。
  // 中央区稀疏采样，白、黑以外的纯色背景同样要报告。允许亮度有少量抖动。
  const hist=new Uint32Array(256);
  let samples=0,opaque=0;
  const step=Math.max(1,Math.floor(Math.min(width,height)/300));
  for(let y=Math.ceil(height*.17);y<height*.83;y+=step){
    for(let x=Math.ceil(width*.07);x<width*.93;x+=step){
      const i=offset+(y*width+x)*4;
      const luma=(buffer[i]*77+buffer[i+1]*150+buffer[i+2]*29)>>>8;
      hist[luma]++;
      samples++;
      if(format===2||buffer[i+3]>0)opaque++;
    }
  }
  if(!opaque)throw Error('透明帧不可用');
  let mode=0;
  for(let i=1;i<256;i++)if(hist[i]>hist[mode])mode=i;
  let near=0;
  for(let i=Math.max(0,mode-5);i<=Math.min(255,mode+5);i++)near+=hist[i];
  const flat=near/samples>=.998;
  return {width,height,samples,flat_ratio:Number((near/samples).toFixed(5)),
    kind:!flat?'varied':mode>=245?'white':mode<=10?'black':'solid'};
}

/** 仅在独立包持有焦点且位于前台时允许取样。窗口有弹窗、键盘或锁屏时停止。 */
function focused(windows,activities,pkg){
  const active=activities.split(/\r?\n/).some(line=>
    /(?:mResumedActivity|topResumedActivity|ResumedActivity)\s*[:=]/.test(line)&&line.includes(' '+pkg+'/'));
  const front=windows.split(/\r?\n/).filter(line=>/\bmCurrentFocus\s*=/.test(line));
  return active&&front.length===1&&front[0].includes(' '+pkg+'/')&&
    !/\b(?:mInputShown|mShowingLockscreen|isStatusBarKeyguard|mIsShowing)\s*=\s*true/.test(windows);
}

/**
 * 每次只在内存保留一张图。前后两次检查进程与焦点，任一失败立即丢弃。
 * 连续三帧纯色才标为持续异常，单帧异常保留，禁止把正常分类当成通过计时验收。
 */
async function inspect({guard,read,pause}){
  const frames=[];
  for(let n=0;n<3;n++){
    if(!guard())return {status:'focus-changed',frames};
    const bytes=read();
    try{
      if(!guard())return {status:'focus-changed',frames};
      frames.push(frame(bytes));
    }finally{if(Buffer.isBuffer(bytes))bytes.fill(0)}
    if(n<2)await pause();
  }
  const flat=frames.filter(a=>a.kind!=='varied').length;
  return {status:flat===3?'persistent-flat':flat?'intermittent-flat':'varied',frames};
}
module.exports={frame,focused,inspect};
