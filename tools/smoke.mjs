// Headless Chrome CDP smoke test — no external dependencies
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9225;
const DIR = path.resolve('.tmp/cdp-profile');
fs.mkdirSync(DIR, { recursive: true });

const proc = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--window-size=500,940', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${DIR}`, 'http://127.0.0.1:5173/'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, seq = 1, pending = new Map(), errors = [];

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
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.resolve(`.tmp/smoke-${name}.png`), Buffer.from(r.data, 'base64'));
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
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(m.error) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text);
  });
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  await sleep(1000);
  await evalJS('localStorage.clear(); location.reload();');
  await sleep(1600);

  // 1. 首页
  console.log('HOME:', await evalJS('document.querySelector(".hero-title")?.textContent'));
  await shot('home');

  // 2. 主线关卡与战斗
  await evalJS('__LINGQI__.nav("main")'); await sleep(250);
  console.log('MAP NODES:', await evalJS('document.querySelectorAll(".map-node").length'));
  await evalJS('__LINGQI__.handle("map-toggle", {})'); await sleep(120);
  console.log('LIST STAGES:', await evalJS('document.querySelectorAll(".stage-item").length'));
  await evalJS('__LINGQI__.handle("map-toggle", {})');
  await shot('main');
  await evalJS('__LINGQI__.openBattle("m-1-1")'); await sleep(300);
  console.log('BATTLE STORY:', await evalJS('!!document.querySelector("[data-act=battle-begin]")'));
  await evalJS('__LINGQI__.handle("battle-begin", {stage:"m-1-1"})'); await sleep(1500);
  console.log('BATTLE UNITS:', await evalJS('__LINGQI__.battle?.units.length'));
  console.log('BATTLE TIMELINE:', await evalJS('document.querySelectorAll(".tl-chip").length'));
  console.log('BATTLE CANVAS:', await evalJS('!!document.querySelector("#phaser-host canvas")'));
  await shot('battle');

  // 3. 尝试移动 + 技能 + 悔棋 + 自动
  console.log('AUTO ON:', await evalJS('(() => { const b=__LINGQI__.battle; __LINGQI__.handle("auto",{}); return b.auto; })()'));
  await sleep(3000);
  console.log('AFTER AUTO TURN:', await evalJS('__LINGQI__.battle?.turn'));
  console.log('UNDO:', await evalJS('(() => { const b=__LINGQI__.battle; return [b.history.length, window.__LINGQI__.handle("undo",{}), b.history.length]; })()'));

  // 3b. 自动战斗跑完一局（验证新 AI 不会卡死）
  await evalJS('(() => { const b=__LINGQI__.battle; if(!b.auto) __LINGQI__.handle("auto",{}); while (b.speed !== 3) __LINGQI__.handle("speed",{}); return b.speed; })()');
  await sleep(9000);
  console.log('AUTO RESULT:', await evalJS('(() => { const b=__LINGQI__.battle; return b && {result:b.result, turn:b.turn, allies:b.units.filter(u=>u.side==="ally"&&u.alive).length, foes:b.units.filter(u=>u.side==="enemy"&&u.alive).length}; })()'));

  console.log('CLASS SKILL RANGES:', await evalJS('(async () => { const m=await import("/src/battle/battleEngine.js"); const p=await import("/src/core/progression.js"); return ["宿卫","轻锐","远击","构术","战略"].map(c=>{ const d=Object.values(p.CHAR_BY_ID).find(x=>x.cls===c); const s=m.getSkills(d,{}); return `${c}:${s.map(x=>x.range+"/"+x.shape).join(" ")}`; }); })()'));

  // 4. 角色养成 & 编队 & 阵容
  await evalJS('__LINGQI__.closeBattle(); __LINGQI__.nav("char"); __LINGQI__.charId="pikachu"; __LINGQI__.render()');
  await sleep(200);
  console.log('CHAR:', await evalJS('document.querySelector(".detail-name")?.textContent'));
  console.log('LEVEL UP:', await evalJS('(() => { __LINGQI__.handle("lvl-up",{id:"pikachu"}); return document.querySelector(".stat-grid")?.textContent.slice(0,30); })()'));
  await shot('char');
  await evalJS('__LINGQI__.detailTab="技能"; __LINGQI__.render()');
  console.log('SKILL CARDS:', await evalJS('document.querySelectorAll(".skill-card").length'));
  await evalJS('__LINGQI__.nav("team")'); await sleep(150);
  console.log('TEAM SLOTS / UNASSIGNED:', await evalJS('[document.querySelectorAll(".team-slots .team-slot").length, document.querySelectorAll(".char-grid .char-card").length]'));
  await shot('team');
  await evalJS('__LINGQI__.nav("formation")'); await sleep(150);
  console.log('FORMATION PRESETS:', await evalJS('document.querySelectorAll(".formation-card").length'));
  await shot('formation');

  // 5. 抽卡
  await evalJS('__LINGQI__.nav("gacha"); __LINGQI__.handle("pull",{pool:"up",count:"10"})');
  await sleep(300);
  console.log('PULL CARDS:', await evalJS('document.querySelectorAll(".pull-card").length'));
  await shot('gacha');

  // 6. 开发者面板 + 全角色 + 活动
  await evalJS('__LINGQI__.nav("settings"); __LINGQI__.handle("version-tap",{}); __LINGQI__.handle("version-tap",{}); __LINGQI__.handle("version-tap",{}); __LINGQI__.handle("version-tap",{}); __LINGQI__.handle("version-tap",{})');
  await sleep(200);
  console.log('DEV PANEL:', await evalJS('!!document.querySelector(".dev-panel")'));
  await evalJS('__LINGQI__.handle("dev-allchars",{}); __LINGQI__.handle("dev-res",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("dev-day",{}); __LINGQI__.handle("close",{})');
  await evalJS('__LINGQI__.nav("event")'); await sleep(300);
  console.log('EVENT STAGES:', await evalJS('document.querySelectorAll(".stage-item").length'));
  await shot('event');

  // 7. 派遣公司、易物所、图鉴、签到、四子棋
  for (const [name, fn] of [
    ['company', '__LINGQI__.nav("company")'],
    ['shop', '__LINGQI__.nav("shop")'],
    ['codex', '__LINGQI__.nav("codex")'],
    ['signin', '__LINGQI__.nav("signin")'],
    ['connect4', '__LINGQI__.nav("connect4")'],
  ]) {
    await evalJS(fn); await sleep(150);
    console.log(name.toUpperCase() + ':', await evalJS('document.querySelector(".panel-title")?.textContent'));
  }
  await evalJS('__LINGQI__.handle("c4-drop",{col:"3"})'); await sleep(150);
  console.log('C4 MSG:', await evalJS('__LINGQI__.c4Msg'));

  // 8. 成就、套装、扫荡、剧情演出
  await evalJS('__LINGQI__.handle("dev-clear", {}); __LINGQI__.handle("close", {}); __LINGQI__.nav("achievements")');
  await sleep(180);
  console.log('ACHIEVEMENTS:', await evalJS('document.querySelectorAll(".ach-item").length'));
  console.log('ACH CLAIM:', await evalJS('(() => { const b=document.querySelector("[data-act=ach-claim]:not([disabled])"); if(!b) return "none"; __LINGQI__.handle("ach-claim",{id:b.dataset.id}); return document.querySelectorAll(".ach-item.claimed").length; })()'));
  await evalJS('__LINGQI__.nav("char"); __LINGQI__.charId="pikachu"; __LINGQI__.detailTab="装备"; __LINGQI__.render()');
  await sleep(150);
  console.log('EQUIP SLOTS / SET ROWS:', await evalJS('[document.querySelectorAll(".equip-slot").length, document.querySelectorAll(".set-row").length]'));
  await evalJS('__LINGQI__.nav("training"); __LINGQI__.trainingTab="培养"; __LINGQI__.render()');
  await sleep(150);
  console.log('SWEEP BTN:', await evalJS('document.querySelectorAll("[data-act=sweep]").length'));
  await evalJS('__LINGQI__.handle("sweep-group",{group:"培养"})');
  console.log('SWEEP TOAST:', await evalJS('document.querySelector("#toast")?.textContent'));
  await evalJS('__LINGQI__.nav("main"); __LINGQI__.openBattle("m-1-6")'); await sleep(200);
  console.log('STORY PLAYER:', await evalJS('!!document.querySelector(".story-scene") && document.querySelectorAll(".story-top span").length'));

  // 9. 草莓熊的邮件与无限补给
  await evalJS('__LINGQI__.nav("mail")'); await sleep(150);
  await shot('mail');
  console.log('MAIL CARDS:', await evalJS('document.querySelectorAll(".mail-card").length'));
  await evalJS('__LINGQI__.handle("mail-claim",{id:"strawberry_infinite"})'); await sleep(150);
  console.log('INFINITE TOPBAR:', await evalJS('document.querySelectorAll(".res-pill b")[0]?.textContent'));
  await evalJS('__LINGQI__.nav("gacha"); __LINGQI__.handle("pull",{pool:"up",count:"10"})');
  await sleep(150);
  console.log('INFINITE AFTER PULL:', await evalJS('document.querySelectorAll(".res-pill b")[1]?.textContent'));
  await evalJS('__LINGQI__.nav("mail"); __LINGQI__.handle("mail-infinite-toggle",{})'); await sleep(120);
  console.log('INFINITE OFF:', await evalJS('!document.querySelector(".panel.infinite-on")'));

  // 10. 旧存档英文内部键名日志清洗 + 图标
  await evalJS('(() => { const k="lingqi_tactics_save_v1"; const raw=JSON.parse(localStorage.getItem(k)); raw.log.unshift({t:Date.now(), text:"通关 来古·初醒：jade×65, coin×132, exp×2"}); localStorage.setItem(k, JSON.stringify(raw)); location.reload(); })()');
  await sleep(1600);
  console.log('LOG CLEAN:', await evalJS('(() => { const lines=[...document.querySelectorAll(".log-line")].map(x=>x.textContent); return {hasKey:/\\b(jade|coin|exp|ticket|gem|assess)\\b/.test(lines.join(" ")), hasCn:/灰珀×65/.test(lines.join(" ")) && /冬谷币×132/.test(lines.join(" ")), icons:document.querySelectorAll(".log-line .rw-item").length}; })()'));

  console.log('CONSOLE ERRORS:', errors.length, errors.slice(0, 5));
} catch (e) {
  console.error('SMOKE FAILED:', e);
  console.error('ERRORS:', errors.slice(0, 5));
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  proc.kill('SIGKILL');
}
