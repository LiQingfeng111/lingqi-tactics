// Capture README screenshots via headless Chrome CDP (no external dependencies)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9229;
const URL = 'http://127.0.0.1:5173/';
const DIR = path.resolve('.tmp/cdp-shots');
const OUT = path.resolve('docs/screenshots');
fs.mkdirSync(DIR, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const proc = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--window-size=480,940', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${DIR}`, URL
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, seq = 1, pending = new Map();

async function cdp(method, params = {}) {
  const id = seq++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJS(expr) {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('JS exception: ' + JSON.stringify(r.exceptionDetails));
  return r.result?.value;
}
async function shot(name) {
  const r = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  console.log('SHOT:', name, Math.round(fs.statSync(file).size / 1024) + 'KB');
}

try {
  let ok = false;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find(x => x.type === 'page');
      if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); ok = true; break; }
    } catch {}
    await sleep(250);
  }
  if (!ok) throw new Error('CDP did not connect');
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(m.error) : p.resolve(m.result);
    }
  });
  await cdp('Runtime.enable');
  await cdp('Log.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 480, height: 940, deviceScaleFactor: 1.5, mobile: true
  });
  await cdp('Page.navigate', { url: URL });
  await sleep(1000);
  await evalJS('localStorage.clear(); location.reload();');
  await sleep(1600);

  // 清空首页弹窗/引导，确保截图干净
  await evalJS('(() => { if(__LINGQI__.tutorialStep!=null) __LINGQI__.handle("tutorial-skip",{}); })()');
  await sleep(200);
  await shot('01-home.png');

  // 章节地图
  await evalJS('__LINGQI__.nav("main")');
  await sleep(350);
  await shot('02-map.png');

  // 战棋战斗
  await evalJS('__LINGQI__.openBattle("m-1-1")');
  await sleep(250);
  await evalJS('__LINGQI__.handle("battle-begin", {stage:"m-1-1"})');
  await sleep(1800);
  await shot('03-battle.png');
  await evalJS('__LINGQI__.closeBattle()');
  await sleep(200);

  // 角色养成
  await evalJS('__LINGQI__.nav("char"); __LINGQI__.charId="pikachu"; __LINGQI__.detailTab="属性"; __LINGQI__.render()');
  await sleep(300);
  await shot('04-character.png');

  // 编队 / 阵容
  await evalJS('__LINGQI__.nav("formation")');
  await sleep(300);
  await shot('05-formation.png');

  // 抽卡十连
  await evalJS('__LINGQI__.nav("gacha"); __LINGQI__.handle("pull",{pool:"up",count:"10"})');
  await sleep(400);
  await shot('06-gacha.png');

  // 限时活动
  await evalJS('__LINGQI__.nav("settings"); for(let i=0;i<5;i++) __LINGQI__.handle("version-tap",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-res",{}); __LINGQI__.handle("dev-allchars",{}); __LINGQI__.handle("close",{}); __LINGQI__.nav("event")');
  await sleep(2500);
  await shot('07-event.png');

  // 草莓熊邮件
  await evalJS('__LINGQI__.nav("mail")');
  await sleep(250);
  await shot('08-mail.png');
} finally {
  try { ws?.close(); } catch {}
  proc.kill('SIGKILL');
}
