'use strict';

// 移动入口回归共用的浏览器沙盒。每次测试新建上下文，任何请求都不能放行至外网。
// 默认直接读取待打包目录。RIVER_POCKET_SOURCE=1 仅用于开发中预查，正式验收必须不设置。
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const source = process.env.RIVER_POCKET_SOURCE === '1';
const root = source ? path.resolve(__dirname, '../首页') : path.join(__dirname, 'start');
const origin = 'http://127.0.0.1:8317';
const base = '/signal-learning-lab/start/';
const entry = origin + base + 'pocket.html';
const evidence = path.resolve(__dirname, '../output/trio/visual');

/** 加载项目、NODE_PATH 或本机已有的 Playwright。离线运行，不自动下载依赖。 */
function resolveChromium() {
  const paths = [__dirname, process.cwd(), path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')];
  for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
    try { return require(require.resolve(name, {paths})).chromium; } catch {}
  }
  throw Error('需要已有 Playwright，请设置 NODE_PATH 或在项目目录安装。');
}

/** 可用 RIVER_CHROMIUM 指定本地 Chromium；缺省优先安装好的 Chrome。调用者负责关闭浏览器。 */
async function launch() {
  const chromium = resolveChromium();
  const executablePath = process.env.RIVER_CHROMIUM;
  const opts = {headless:true, args:['--no-proxy-server', '--disable-background-networking']};
  if (executablePath) return chromium.launch({...opts, executablePath});
  try { return await chromium.launch({...opts, channel:'chrome'}); }
  catch (error) {
    if (!fs.existsSync(chromium.executablePath())) throw error;
    return chromium.launch(opts);
  }
}

/** 仅从同级白名单静态资源响应。禁读用户真实同步配置、项目源码、工作树中其他项目和目录。 */
async function serve(route, blocked) {
  const req = route.request();
  const url = new URL(req.url());
  const method = req.method();
  const name = url.pathname.startsWith(base) ? url.pathname.slice(base.length) || 'index.html' : '';
  const kit = method === 'HEAD' && name === 'river-python-windows-x64.zip';
  if (url.origin !== origin || !['GET','HEAD'].includes(method)
      || !(kit || /^[a-z0-9][a-z0-9_-]*\.(?:html|js|css|json|webp|png|jpg|svg|ico|woff2?)$/.test(name))) {
    blocked.push(url.origin === origin ? url.pathname : '非站内请求');
    return route.abort('blockedbyclient');
  }
  if (name === 'progress-config.js') return route.fulfill({contentType:'text/javascript', body:
    'window.RiverSyncConfig = Object.freeze({origin:location.origin,target:"0123456789abcdef",label:"本机隔离测试"});'});
  // 完整首页仅在本机开发时尝试读取这张预览索引，隔离测试不接触个人材料。
  if (name === 'flow-basis-local.json') return route.fulfill({contentType:'application/json',body:'[]'});
  const f = path.join(root, name);
  const info = fs.lstatSync(f, {throwIfNoEntry:false});
  if (!info || !info.isFile() || info.isSymbolicLink()) return route.fulfill({status:404, body:''});
  if (method === 'HEAD') return route.fulfill({status:200, headers:{'content-length':String(info.size)}, body:''});
  return route.fulfill({path:f});
}

/** 在新建的手机浏览器上下文中测试，返回页面、上下文及诊断集合。退出当前样本后须关闭上下文。 */
async function session(browser, {width=390, height=844, reducedMotion='no-preference', colorScheme='light', ...options}={}) {
  const context = await browser.newContext({
    viewport:{width,height}, deviceScaleFactor:1, isMobile:true, hasTouch:true, locale:'zh-CN',
    timezoneId:'Asia/Shanghai', reducedMotion, colorScheme, ...options, serviceWorkers:'block', offline:true
  });
  const blocked = [], errors = [], missing = [];
  await context.route('**/*', route => serve(route, blocked));
  if (context.routeWebSocket) await context.routeWebSocket(/.*/, ws => ws.close());
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  context.on('response', res => { if (res.status() >= 400) missing.push(new URL(res.url()).pathname); });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  return {page, context, errors, blocked, missing};
}

/** 用相对的旧书签或完整日课查询串进入打包页面。仅等待文档载入，异步界面由各场景断言。 */
function goto(page, hash='') {
  if (hash && !/^[?#]/.test(hash)) throw Error('参数应为 #锚点 或 ?查询串');
  return page.goto(entry + hash);
}

module.exports = {launch, session, goto, evidence, root, source, entry, origin, base};
