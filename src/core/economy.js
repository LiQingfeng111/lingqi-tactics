import characters from '../data/characters.json';
import { GACHA, CURRENCIES } from '../data/constants.js';
import { SIGNIN_REWARDS, DAILY_MISSIONS, EVENT_SHOP, SHOP_ITEMS, DISPATCH_TASKS, STAGE_BY_ID } from '../data/stages.js';
import { state, save, addRes, spendRes, grantCharacter, gameNow, todayKey, addCollectorExp, pushLog } from './state.js';
import { makeEquipment } from './progression.js';

const ssrPool = characters.filter(c => c.rarity === '特出');
const srPool = characters.filter(c => c.rarity === '优良');
const rPool = characters.filter(c => c.rarity === '常驻');

export function applyRewards(rewards = {}) {
  const s = state();
  const got = [];
  for (const [k, v] of Object.entries(rewards)) {
    if (!v) continue;
    if (k.startsWith('char:')) {
      const cid = k.slice(5);
      grantCharacter(cid);
      got.push(`器者·${characters.find(c => c.id === cid)?.name || cid}`);
      continue;
    }
    if (k === 'equipRarity') {
      // 由战斗结算单独处理装备掉落
      continue;
    }
    addRes(k, v);
    got.push(`${CURRENCIES[k]?.name || k}×${v}`);
  }
  pushLog('获得：' + got.join('、'));
  save();
  return got;
}

export function pullGacha(pool = 'up', count = 1) {
  const s = state(), g = s.gacha;
  const totalCost = count * GACHA.cost;
  if (pool === 'beginner' && g.beginnerDone) return { ok: false, msg: '新手池已结束' };
  if (pool === 'beginner' && g.beginnerPulls + count > 30) return { ok: false, msg: '新手池仅有 30 次招集' };
  const tickets = s.resources.ticket || 0;
  const useTickets = Math.min(tickets, count);
  const jadeCost = (count - useTickets) * GACHA.cost;
  if ((s.resources.jade || 0) < jadeCost) return { ok: false, msg: '请调券或灰珀不足' };
  s.resources.ticket -= useTickets;
  s.resources.jade -= jadeCost;

  const results = [];
  for (let i = 0; i < count; i++) {
    g.totalPulls++;
    if (pool === 'up') g.upPity++;
    if (pool === 'beginner') g.beginnerPulls++;
    g.pity++;
    let rarity = '常驻';
    const rate = g.pity >= GACHA.pity ? 1
      : g.pity >= GACHA.softPity ? GACHA.ssrRate + (g.pity - GACHA.softPity) * 0.06
      : GACHA.ssrRate;
    const r = Math.random();
    if (r < rate) rarity = '特出';
    else if (r < rate + GACHA.srRate) rarity = '优良';
    // 新手池前十连保底一个特出
    if (pool === 'beginner' && g.beginnerPulls === 10 && !results.some(x => x.rarity === '特出')) rarity = '特出';
    let chosen;
    if (rarity === '特出') {
      g.pity = 0;
      const isUp = pool === 'up' && (Math.random() < 0.5 || g.upGuaranteed);
      if (pool === 'up') g.upGuaranteed = !isUp;
      chosen = isUp ? characters.find(c => c.id === 'rayquaza')
        : ssrPool[Math.floor(Math.random() * ssrPool.length)];
    } else if (rarity === '优良') {
      chosen = srPool[Math.floor(Math.random() * srPool.length)];
    } else {
      chosen = rPool[Math.floor(Math.random() * rPool.length)];
    }
    const had = !!s.roster[chosen.id];
    grantCharacter(chosen.id);
    results.push({ ...chosen, isNew: !had, isUp: pool === 'up' && chosen.id === 'rayquaza' });
  }
  // 活动池 160 抽直领当期 UP
  let bonusUp = false;
  if (pool === 'up' && g.upPity >= GACHA.upGuarantee) {
    g.upPity = 0;
    grantCharacter('rayquaza');
    bonusUp = true;
  }
  if (pool === 'beginner' && g.beginnerPulls >= 30) g.beginnerDone = true;
  bumpDaily('dm-gacha', 1);
  save();
  return { ok: true, results, bonusUp };
}

export function claimSignin() {
  const s = state(), today = todayKey(gameNow());
  if (s.signin.lastDate === today) return { ok: false, msg: '今日已签到' };
  s.signin.lastDate = today;
  s.signin.day = (s.signin.day % 14) + 1;
  const rw = SIGNIN_REWARDS[s.signin.day - 1];
  const got = applyRewards(rw);
  if (rw.char) got.push(`器者·${characters.find(c => c.id === rw.char)?.name}`);
  save();
  return { ok: true, day: s.signin.day, got };
}

export function bumpDaily(id, n = 1) {
  const s = state();
  s.dailies.progress[id] = (s.dailies.progress[id] || 0) + n;
  save();
}

export function claimDaily(id) {
  const s = state(), def = DAILY_MISSIONS.find(m => m.id === id);
  if (!def || s.dailies.claimed[id]) return { ok: false, msg: '已领取' };
  if ((s.dailies.progress[id] || 0) < def.target) return { ok: false, msg: '任务未完成' };
  s.dailies.claimed[id] = true;
  const got = applyRewards(def.reward);
  return { ok: true, got };
}

export function startDispatch(taskId, charIds) {
  const s = state(), def = DISPATCH_TASKS.find(t => t.id === taskId);
  if (!def) return { ok: false, msg: '无此派遣' };
  if (s.dispatch[taskId]?.startAt && !s.dispatch[taskId].claimed) return { ok: false, msg: '该派遣进行中' };
  if (!charIds.length) return { ok: false, msg: '请至少选择 1 名器者' };
  const now = gameNow();
  s.dispatch[taskId] = {
    charIds, startAt: now, endAt: now + def.hours * 3600 * 1000,
    done: false, claimed: false,
  };
  save();
  return { ok: true, msg: `派遣开始，预计 ${def.hours} 小时后完成` };
}

export function claimDispatch(taskId) {
  const s = state(), def = DISPATCH_TASKS.find(t => t.id === taskId), d = s.dispatch[taskId];
  if (!d || !d.done || d.claimed) return { ok: false, msg: '尚未完成或已领取' };
  let bonus = 1;
  for (const cid of d.charIds) {
    const c = characters.find(x => x.id === cid);
    if (c && def.tags.includes(c.cls)) bonus += 0.25;
    const u = s.roster[cid];
    if (u) u.affinityXp += 20;
  }
  const rw = {};
  for (const [k, v] of Object.entries(def.reward)) rw[k] = Math.round(v * bonus);
  d.claimed = true;
  bumpDaily('dm-dispatch', 1);
  addCollectorExp(30);
  const got = applyRewards(rw);
  return { ok: true, got, bonus };
}

export function buyShopItem(market, index) {
  const s = state(), group = SHOP_ITEMS.find(g => g.market === market), item = group?.items[index];
  if (!item) return { ok: false, msg: '商品不存在' };
  const key = `shop:${market}:${index}`;
  if ((s.shopBought?.[key] || 0) >= item.limit) return { ok: false, msg: '已达限购' };
  for (const [k, v] of Object.entries(item.cost)) if ((s.resources[k] || 0) < v) return { ok: false, msg: '材料不足' };
  for (const [k, v] of Object.entries(item.cost)) s.resources[k] -= v;
  s.shopBought = s.shopBought || {};
  s.shopBought[key] = (s.shopBought[key] || 0) + 1;
  const got = applyRewards({ [item.item]: item.amount });
  save();
  return { ok: true, got };
}

export function buyEventShopItem(index) {
  const s = state(), item = EVENT_SHOP[index];
  if (!item) return { ok: false, msg: '商品不存在' };
  if ((s.event.shopBought[index] || 0) >= item.limit) return { ok: false, msg: '已达限购' };
  if (s.resources.eventCoin < item.cost) return { ok: false, msg: '岁华笺不足' };
  s.resources.eventCoin -= item.cost;
  s.event.shopBought[index] = (s.event.shopBought[index] || 0) + 1;
  const got = applyRewards({ [item.item]: item.amount });
  save();
  return { ok: true, got };
}

export function claimHome(key) {
  const s = state();
  if (key === 'rest') {
    if (!s.home.restReady) return { ok: false, msg: '体力尚未溢出' };
    const n = s.home.restReady;
    s.home.restReady = 0;
    if (!s.home.lastRestAt) s.home.lastRestAt = gameNow();
    addRes('stamina', n * 20);
    return { ok: true, got: [`活力×${n * 20}`] };
  }
  if (key === 'gallery') {
    const n = s.home.galleryCoins || 0;
    if (n <= 0) return { ok: false, msg: '暂无收益' };
    s.home.galleryCoins = 0;
    if (!s.home.lastGalleryAt) s.home.lastGalleryAt = gameNow();
    addRes('coin', n);
    return { ok: true, got: [`冬谷币×${n}`] };
  }
  return { ok: false, msg: '未知收益' };
}

// 关卡扫荡：已通关的资源关可一键重复结算，按真实活力消耗
export function sweepStage(stageId, times = 1) {
  const s = state(), st = STAGE_BY_ID[stageId];
  if (!st) return { ok: false, msg: '关卡不存在' };
  if (!s.cleared[stageId]) return { ok: false, msg: '需先手动通关该关卡才能扫荡' };
  const n = Math.max(1, Math.min(5, +times || 1));
  const cost = (st.stamina || 0) * n;
  if (cost > 0 && !spendRes('stamina', cost)) return { ok: false, msg: '活力不足' };
  const rw = {};
  for (const [k, v] of Object.entries(st.repeatReward || {})) {
    if (v) rw[k] = v * n;
  }
  const got = applyRewards(rw);
  const equips = [];
  if (st.repeatReward?.equipRarity) {
    for (let i = 0; i < n; i++) {
      const eq = makeEquipment(st.repeatReward.equipRarity);
      s.inventory.push(eq);
      equips.push(eq);
      got.push(`${eq.rarity}·${eq.set}${eq.slot}`);
    }
  }
  s.cleared[stageId].count = (s.cleared[stageId].count || 0) + n;
  s.stats.sweeps = (s.stats.sweeps || 0) + n;
  bumpDaily('battle');
  pushLog(`扫荡 ${st.name} ×${n}：${got.join('、')}`);
  save();
  return { ok: true, got, rewardObj: rw, equips, cost };
}
