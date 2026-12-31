// 仅供 build.ps1 在独立构建目录调用。普通构建核对公开配置，隔离构建只改临时副本。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

/**
 * 接受一个完整的 HTTPS 来源与公开目标编号。禁止路径、账号、查询、默认端口别名和通配符。
 * 未传二者时 WebView 不开放中转访问。测试地址限制在回环、模拟器宿主和保留测试域名内。
 */
function authorize(profile, origin, target, ca) {
  if (!['isolated','release'].includes(profile)) throw Error('未知构建类型');
  if (!origin && !target && !ca) return '';
  const url = new URL(origin);
  if (url.protocol !== 'https:' || origin !== url.origin || !/^[a-f0-9]{16}$/.test(target)
      || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(url.hostname)
      || url.hostname === 'riververse.github.io' || url.port === '0') {
    throw Error('中转需要规范 HTTPS 来源和 16 位小写十六进制目标编号');
  }
  const test = ['127.0.0.1','localhost','10.0.2.2'].includes(url.hostname) || url.hostname.endsWith('.test');
  if ((profile === 'isolated') !== test || (ca && profile !== 'isolated')) {
    throw Error('测试环境与正式中转不能混用');
  }
  return url.hostname;
}

// 支持原站点三字段空配置，以及 river-config.cjs client 输出的标准 JSON。
// 只解析静态数据，不执行配置脚本，也不允许把票据、设备记录等额外字段打包。
function publicConfig(source) {
  const match=source.replace(/^\s*\/\/[^\n]*$/gm,'').trim()
    .match(/^window\.RiverSyncConfig\s*=\s*Object\.freeze\((\{[^\n]*\})\);$/);
  if (!match) throw Error('中转公开配置格式不正确');
  if (/^\{\s*origin:\s*''\s*,\s*target:\s*''\s*,\s*label:\s*''\s*\}$/.test(match[1]))
    return {origin:'',target:'',label:''};
  const value=JSON.parse(match[1]);
  if (JSON.stringify(value)!==match[1] || Object.keys(value).sort().join(',')!=='label,origin,target'
      || !Object.values(value).every(field=>typeof field==='string')
      || !/^[\p{L}\p{N} ·_-]{0,48}$/u.test(value.label))
    throw Error('仅支持三项公开配置，请粘贴 river-config.cjs client 的原始输出');
  return value;
}

/**
 * 校验认知页只指向当前公开配置。隔离包只在临时副本换成测试源，空配置恢复禁止联网。
 * 仅替换原来的 connect-src，保留其他策略。多份策略、通配符或额外来源均停止构建。
 */
function relayPage(source, configuredOrigin, origin) {
  const tags=source.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*"\s*\/?>/gi)||[];
  const directives=tags[0]?.match(/\bconnect-src\b[^;"]*/gi)||[];
  if (tags.length!==1 || directives.length!==1 ||
      directives[0] !== 'connect-src '+(configuredOrigin || "'none'"))
    throw Error('请检查认知课页面的网络策略与公开同步来源是否一致');
  const next=tags[0].replace(directives[0], 'connect-src '+(origin || "'none'"));
  return source.replace(tags[0],next);
}

// APK 内索引和编译时配置必须一致，禁止将整个测试目录或未校验证书复制进资源。
function configure(profile, origin, target, ca) {
  const measured = profile === 'profileable' || profile === 'webdebug';
  const host = authorize(measured?'isolated':profile, origin, target, ca);
  const isolated = measured || profile === 'isolated';
  if (profile === 'webdebug' && host) throw Error('调试版不能配置网络');
  const manifest = fs.readFileSync('AndroidManifest.xml','utf8');
  if (!manifest.includes('package="io.github.riververse.reader'+(isolated ? '.isolated' : '')+'"')
      || !fs.existsSync('assets/reader-assets.json') || !fs.existsSync('generated')) {
    throw Error('必须在相应的临时构建目录中运行');
  }
  const filename = 'assets/progress-config.js';
  const configured=publicConfig(fs.readFileSync(filename,'utf8'));
  const page=fs.readFileSync('assets/cognition.html','utf8');
  const adjusted=relayPage(page,configured.origin,origin);
  if (isolated && (origin || configured.origin || configured.target || configured.label)) {
    // 即使将来站点已启用生产同步，无参测试包也应严格离线。
    const config = {origin, target, label:origin ? '隔离测试中转' : ''};
    const data = Buffer.from('window.RiverSyncConfig = Object.freeze('+JSON.stringify(config)+');\n');
    const indexPath = 'assets/reader-assets.json';
    const index = JSON.parse(fs.readFileSync(indexPath,'utf8'));
    // 脚本和页面必须写入同一份快照，否则 WebView 策略仍会拦截已授权的测试请求。
    const changes = [['progress-config.js',data],['cognition.html',Buffer.from(adjusted)]];
    for (const [name,bytes] of changes) {
      const row = index.files.find(entry=>entry[0]===name);
      if (!row || bytes.length>2*1024*1024) throw Error('隔离资源缺失或过大 '+name);
      row[1] = bytes.length;
      row[2] = crypto.createHash('sha256').update(bytes).digest('hex');
    }
    const text = '{"format":1,"files":[\n'+index.files.map(entry=>JSON.stringify(entry)).join(',\n')+'\n]}\n';
    if (Buffer.byteLength(text)>64*1024) throw Error('清单超出限制');
    if (index.files.reduce((n,entry)=>n+entry[1],0)>16*1024*1024) throw Error('课件超出限制');
    for (const [name,bytes] of changes) fs.writeFileSync(path.join('assets',name),bytes);
    fs.writeFileSync(indexPath, text);
  } else {
    if (configured.origin !== origin || configured.target !== target)
      throw Error('请核对正式公开配置及 -RelayOrigin、-RelayTarget，两者必须完全一致');
  }
  if (ca) {
    const pem = fs.readFileSync(ca,'utf8');
    if (!/^\s*-----BEGIN CERTIFICATE-----[a-zA-Z0-9+/\s=]+-----END CERTIFICATE-----\s*$/.test(pem))
      throw Error('测试 CA 必须为一份 PEM 公共证书');
    const cert = new crypto.X509Certificate(pem);
    if (!cert.ca) throw Error('需要 CA 公共证书');
    fs.mkdirSync('res/raw',{recursive:true});
    fs.mkdirSync('res/xml',{recursive:true});
    fs.writeFileSync('res/raw/river_test_ca.der', cert.raw,{flag:'wx'});
    fs.writeFileSync('res/xml/river_test_network.xml',
      '<network-security-config><domain-config cleartextTrafficPermitted="false">'+
      '<domain includeSubdomains="false">'+host+'</domain>'+
      '<trust-anchors><certificates src="@raw/river_test_ca"/></trust-anchors>'+
      '</domain-config></network-security-config>', {flag:'wx'});
  }
  const dir = 'generated/io/github/riververse/reader';
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir,'ReaderBuild.java'),
    'package io.github.riververse.reader;\nfinal class ReaderBuild {\n'+
    '  static final boolean ISOLATED = '+isolated+';\n'+
    '  static final boolean MEASURE = '+measured+';\n'+
    '  static final boolean WEB_DEBUG = '+(profile==='webdebug')+';\n'+
    '  static final String ORIGIN = '+JSON.stringify(origin)+';\n'+
    '  static final String TARGET = '+JSON.stringify(target)+';\n}\n', {flag:'wx'});
}
if (require.main===module) {
  const [profile,...args] = process.argv.slice(2);
  if (args.length !== 3 || !['origin=','target=','ca='].every((key,i)=>args[i].startsWith(key)))
    throw Error('仅供 build.ps1 调用');
  configure(profile,...args.map(value=>value.slice(value.indexOf('=')+1)));
}
module.exports = { authorize, publicConfig, relayPage };
