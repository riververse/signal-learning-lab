'use strict';

/**
 * 将 gfxinfo 各窗口的表头和数值行单独取出，不保存窗口标题、用户输入或服务日志。
 * 不依赖固定列号。旧系统没有 FrameDeadline 时保留缺列状态，禁用按刷新率推算。
 */
function numericRows(raw){
  return raw.split(/\r?\n/).map(s=>s.trim())
    .filter(s=>/^(Flags,[A-Za-z0-9_,]+|[0-9,-]+)$/.test(s));
}

function records(lines){
  const result=[];
  let keys=[];
  for(const line of lines){
    const fields=line.split(',');
    if(fields[0]==='Flags'){keys=fields;continue}
    if(!keys.length)continue;
    const row={};
    for(let i=0;i<keys.length;i++)if(keys[i]&&/^-?\d+$/.test(fields[i]))row[keys[i]]=BigInt(fields[i]);
    result.push(row);
  }
  return result;
}

/**
 * 返回观测开始后、留在应用帧环形缓存中的可比较样本。
 * FrameCompleted 是框架绘制完成时刻，不能等价于屏幕呈现。
 * 最长帧按主线程提交前和提交后拆分，仅供追查，最终归因应查 Perfetto。
 */
function diagnose(before,after,seconds){
  const previous=records(before);
  const watermark=previous.reduce((t,r)=>r.IntendedVsync>t?r.IntendedVsync:t,0n);
  const counters={old:0,flagged:0,invalid:0,missing_deadline:0,duplicate:0};
  const seen=new Set();
  let first=null,last=null,worst=null,slow=0,pauses=0;
  const ms=value=>Number(value)/1e6;
  for(const row of records(after)){
    const {Flags:flag,IntendedVsync:start,FrameDeadline:end,FrameCompleted:done,SyncQueued:queued}=row;
    if(flag==null||!start||start<0n||!done||done<start||done>=9223372036854775807n){
      counters.invalid++;continue;
    }
    if(start<=watermark){counters.old++;continue}
    if(flag!==0n){counters.flagged++;continue}
    if(!end||end<=start||end>=9223372036854775807n){counters.missing_deadline++;continue}
    const key=[start,done,end].join('/');
    if(seen.has(key)){counters.duplicate++;continue}
    seen.add(key);
    if(first===null||start<first)first=start;
    if(last===null||done>last)last=done;
    if(done>end)slow++;
    if(done-start>=100000000n)pauses++;
    if(!worst||ms(done-start)>worst.duration_ms){
      worst={duration_ms:ms(done-start),deadline_ms:ms(end-start)};
      if(queued>=start&&queued<=done){
        worst.before_sync_ms=ms(queued-start);
        worst.after_sync_ms=ms(done-queued);
      }
    }
  }
  return {
    source:'gfxinfo-ring',scope:'diagnostic-only',requested_ms:seconds*1000,
    baseline_seen:watermark>0n,span_ms:seen.size?ms(last-first):null,
    frame_count:seen.size,slow_frames:slow,slow_ratio:seen.size?slow/seen.size:null,
    at_least_100ms:pauses,worst,excluded:counters
  };
}
module.exports={numericRows,diagnose};
