// 仅处理已签名产物的公开元数据。versionCode 来自同目录的清单，绝不进入启动快照。
'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const manifest=fs.readFileSync(path.join(__dirname,'AndroidManifest.xml'),'utf8');
const versionCode=Number(manifest.match(/android:versionCode="(\d+)"/)[1]);
const versionName=manifest.match(/android:versionName="(\d+\.\d+\.\d+)"/)[1];
const [apk,notes]=process.argv.slice(2);
if(!apk||path.basename(apk)!=='River-'+versionName+'.apk'||!notes||notes.length>600)
  throw Error('请传入相同版本的 River-版本.apk 路径和更新说明（最多 600 字）');
const bytes=fs.readFileSync(apk),size=bytes.length,sha256=crypto.createHash('sha256').update(bytes).digest('hex');
if(!size||!fs.readFileSync(apk+'.sha256','utf8').toLowerCase().includes(sha256))throw Error('缺少与安装包一致的签名后校验值');
const file=path.join(__dirname,'../start/android-latest.json');
if(fs.existsSync(file)){
  const old=JSON.parse(fs.readFileSync(file,'utf8'));
  if(old.versionCode>versionCode||old.versionCode===versionCode&&old.sha256!==sha256)
    throw Error('发布版本不得倒退，同一版本不能换包。请递增版本号');
}
fs.writeFileSync(file,JSON.stringify({versionCode,versionName,size,sha256,notes},null,2)+'\n');
console.log('已生成更新清单',versionName,size,'字节',sha256);