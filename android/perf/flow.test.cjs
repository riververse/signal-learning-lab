'use strict';
// 将采集入口的所有外部进程调用替换为本地合成响应。测试无需 SDK、ADB 或设备。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const child=require('node:child_process');

test('采集入口对错包、焦点变化和纯色屏分别处理。仅保存脱敏数值',async t=>{
  const pkg='io.github.riververse.reader.isolated';
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'river-screen-test-'));
  const apk=path.join(dir,'sample.apk');
  fs.writeFileSync(apk,'synthetic');
  const hash=crypto.createHash('sha256').update('synthetic').digest('hex');
  const exit=process.exitCode;
  t.after(()=>{
    process.exitCode=exit;
    for(const part of ['changed','blank']){
      const folder=path.join(dir,part);
      if(fs.existsSync(folder)){
        for(const name of ['screen.json','metadata.json'])fs.rmSync(path.join(folder,name),{force:true});
        fs.rmdirSync(folder);
      }
    }
    fs.unlinkSync(apk);fs.rmdirSync(dir);
  });
  let reads=0,scenario='mismatch';
  const ok=stdout=>({status:0,stdout});
  t.mock.method(child,'spawnSync',(binary,args)=>{
    if(args[1]==='xmltree')return ok('E: profileable\nA: android:shell=(type 0x12)0xffffffff');
    if(args[1]==='badging')return ok("package: name='"+pkg+"' versionName='test'");
    assert.equal(binary,'adb');
    assert.deepEqual(args.slice(0,2),['-s','private-serial']);
    const cmd=args.slice(2).join(' ');
    if(cmd==='shell pm path '+pkg)return ok('package:/safe/base.apk');
    if(cmd==='shell sha256sum /safe/base.apk')return ok(scenario==='mismatch'?'wrong':hash);
    if(cmd==='shell pidof '+pkg)return ok('555');
    if(cmd==='shell dumpsys window')return ok('mCurrentFocus=Window{a u0 '+pkg+'/.MainActivity}');
    if(cmd==='shell dumpsys activity activities')return ok(scenario==='changed'?'':'mResumedActivity: ActivityRecord{0 u0 '+pkg+'/.MainActivity}');
    if(cmd==='exec-out screencap'){
      reads++;
      const b=Buffer.alloc(16+96*160*4,255);
      [96,160,1].forEach((n,i)=>b.writeUInt32LE(n,4*i));
      return ok(b);
    }
    assert.match(cmd,/^shell (wm size|dumpsys battery|dumpsys webviewupdate|getprop ro.build.version.sdk)$/);
    return ok('12');
  });
  // 先挂好拦截再导入，避免命令行代码捕获真实的进程调用。
  const {main}=require('./capture.cjs');
  const run=()=>main(['--capture','--serial','private-serial','--apk',apk,'--out',path.join(dir,scenario),
    '--tier','emulator','--device','test-a','--hz','60','--probe','screen']);
  await assert.rejects(run(),/不一致/);
  assert.equal(reads,0);
  for(const key of ['changed','blank']){
    scenario=key;
    await run();
    assert.equal(process.exitCode,2);
    const folder=path.join(dir,key);
    assert.deepEqual(fs.readdirSync(folder).sort(),['metadata.json','screen.json']);
    assert.equal(reads,key==='changed'?0:3);
    const result=JSON.parse(fs.readFileSync(path.join(folder,'screen.json')));
    assert.equal(result.status,key==='changed'?'focus-changed':'persistent-flat');
    assert.ok(!fs.readFileSync(path.join(folder,'metadata.json'),'utf8').includes('private-serial'));
  }
});
