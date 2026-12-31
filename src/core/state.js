import characters from '../data/characters.json';
import { STAMINA_MAX, STAMINA_REGEN_MS, DAILY_RESET_HOUR, EVENT_INFO } from '../data/constants.js';
import { cleanGameText } from './text.js';

const SAVE_KEY = 'lingqi_tactics_save_v1';

export function todayKey(ts = Date.now()) {
  const d = new Date(ts - DAILY_RESET_HOUR * 3600 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function makeUnitState(charId) {
  return {
    level: 1, xp: 0, breakthrough: 0,
    skillLevels: [1, 1, 1],
    school: '', talents: [],
    zhi: 0, affinity: 1, affinityXp: 0,
    equipment: { 灵器: null, 契印: null },
    duplicates: 0,
  };
}

export function defaultState() {
  const now = Date.now();
  const starter = ['pikachu', 'blastoise', 'charizard', 'gardevoir', 'lucario', 'snorlax'];
  const roster = {};
  for (const id of starter) roster[id] = makeUnitState(id);
  roster.pikachu.level = 5;
  roster.blastoise.level = 5;
  return {
    version: 1,
    createdAt: now,
    timeOffsetMs: 0,
    collectorName: '收藏家',
    collectorLevel: 1,
    collectorExp: 0,
    resources: {
      stamina: STAMINA_MAX, coin: 12000, jade: 4800, gem: 30, ticket: 30,
      exp: 40, assess: 15, badge: 0, affinityGift: 5, eventCoin: 0,
      medal: 0, craftBook: 3,
      宿卫: 4, 轻锐: 4, 远击: 4, 构术: 4, 战略: 4,
    },
    lastStaminaAt: now,
    roster,
    team: starter.slice(0, 4),
    cleared: {},
    gacha: { pity: 0, upPity: 0, totalPulls: 0, beginnerPulls: 0, beginnerDone: false },
    signin: { day: 0, lastDate: '', claimed: [] },
    dailies: { date: todayKey(now), progress: {}, claimed: {} },
    dispatch: {},
    home: { lastTeaAt: 0, lastRestAt: 0, lastGalleryAt: 0, galleryCoins: 0 },
    event: { startAt: now, shopBought: {}, miniWins: 0, lastMiniDate: '' },
    inventory: [],
    settings: { speed: 1, auto: false, music: false, sfx: true, infiniteRes: false },
    mails: { read: {}, claimed: {} },
    stats: { battlesWon: 0, battlesLost: 0, ultUsed: 0, sweeps: 0 },
    achievements: {},
    log: [],
  };
}

let _state = null;
export function state() { return _state; }
export function gameNow() { return Date.now() + (_state?.timeOffsetMs || 0); }

export function save() {
  if (!_state) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(_state)); } catch (e) { console.warn('save failed', e); }
}

export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    _state = raw ? JSON.parse(raw) : defaultState();
  } catch (e) {
    console.warn('load failed, resetting', e);
    _state = defaultState();
  }
  // 迁移补全字段
  const def = defaultState();
  for (const k of Object.keys(def)) if (_state[k] === undefined) _state[k] = def[k];
  for (const k of Object.keys(def.resources)) if (_state.resources[k] === undefined) _state.resources[k] = def.resources[k];
  // 清洗历史存档中残留的内部资源键名 / 角色 ID
  if (Array.isArray(_state.log)) for (const l of _state.log) if (l && typeof l.text === 'string') l.text = cleanGameText(l.text);
  syncTime();
  if (!_state._saved) save();
  return _state;
}

export function resetState() {
  _state = defaultState();
  save();
  return _state;
}

export function syncTime() {
  const s = _state;
  if (!s) return;
  const now = gameNow();
  const elapsed = Math.max(0, now - s.lastStaminaAt);
  const recovered = Math.floor(elapsed / STAMINA_REGEN_MS);
  if (recovered > 0) {
    s.resources.stamina = Math.min(STAMINA_MAX, s.resources.stamina + recovered);
    s.lastStaminaAt = s.resources.stamina >= STAMINA_MAX ? now : s.lastStaminaAt + recovered * STAMINA_REGEN_MS;
  }
  const key = todayKey(now);
  if (s.dailies.date !== key) {
    s.dailies.date = key;
    s.dailies.progress = {};
    s.dailies.claimed = {};
  }
  // 派遣完成检查
  for (const [id, d] of Object.entries(s.dispatch)) {
    if (d.startAt && !d.done && now >= d.endAt) d.done = true;
  }
  // 顿舍体力与博览厅收益
  if (s.home.lastRestAt && now - s.home.lastRestAt >= 6 * 3600 * 1000) {
    s.home.lastRestAt = now - (now - s.home.lastRestAt) % (6 * 3600 * 1000);
    s.home.restReady = (s.home.restReady || 0) + 1;
  }
  if (s.home.lastGalleryAt && now - s.home.lastGalleryAt >= 3600 * 1000) {
    const hrs = Math.floor((now - s.home.lastGalleryAt) / 3600000);
    s.home.galleryCoins = Math.min(50000, (s.home.galleryCoins || 0) + hrs * 600);
    s.home.lastGalleryAt += hrs * 3600000;
  }
}

export function staminaTimer() {
  const s = _state;
  if (!s) return '';
  if (s.resources.stamina >= STAMINA_MAX) return '已满';
  const left = STAMINA_REGEN_MS - (gameNow() - s.lastStaminaAt) % STAMINA_REGEN_MS;
  const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function eventDay() {
  const s = _state;
  return Math.max(1, Math.min(EVENT_INFO.durationDays,
    Math.floor((gameNow() - s.event.startAt) / 86400000) + 1));
}

export function eventRemaining() {
  const s = _state;
  const end = s.event.startAt + EVENT_INFO.durationDays * 86400000;
  return Math.max(0, Math.ceil((end - gameNow()) / 86400000));
}

export function addRes(key, amount) {
  const s = _state;
  s.resources[key] = (s.resources[key] || 0) + amount;
  if (key === 'stamina' && s.resources.stamina < STAMINA_MAX && s.lastStaminaAt < gameNow()) {
    s.lastStaminaAt = gameNow();
  }
  save();
}

export function isInfinite() { return !!_state?.settings?.infiniteRes; }

// 统一扣费入口：开启「草莓熊无限补给」后所有货币与活力不扣减
export function chargeRes(key, amount) {
  const s = _state;
  if (isInfinite()) return true;
  if ((s.resources[key] || 0) < amount) return false;
  s.resources[key] -= amount;
  save();
  return true;
}

export function spendRes(key, amount) { return chargeRes(key, amount); }

export function addCollectorExp(amount) {
  const s = _state;
  s.collectorExp += amount;
  while (s.collectorExp >= 100 + s.collectorLevel * 60) {
    s.collectorExp -= 100 + s.collectorLevel * 60;
    s.collectorLevel++;
    s.resources.stamina = Math.min(STAMINA_MAX + (s.collectorLevel - 1) * 5, s.resources.stamina + 10);
  }
  save();
}

export function grantCharacter(charId) {
  const s = _state;
  if (!characters.find(c => c.id === charId)) return false;
  if (s.roster[charId]) {
    s.roster[charId].duplicates++;
    s.roster[charId].zhi = Math.min(6, s.roster[charId].zhi + 1);
    s.roster[charId].affinityXp += 20;
    s.resources.badge = (s.resources.badge || 0) + 1;
  } else {
    s.roster[charId] = makeUnitState(charId);
  }
  save();
  return true;
}

export function pushLog(text) {
  const s = _state;
  s.log.unshift({ t: gameNow(), text: cleanGameText(text) });
  if (s.log.length > 40) s.log.length = 40;
}

export function exportSave() {
  const json = JSON.stringify(_state);
  return 'LQ1:' + btoa(unescape(encodeURIComponent(json)));
}

export function importSave(code) {
  try {
    const trimmed = (code || '').trim();
    if (!trimmed.startsWith('LQ1:')) return false;
    const parsed = JSON.parse(decodeURIComponent(escape(atob(trimmed.slice(4)))));
    if (!parsed || !parsed.roster || !parsed.resources) return false;
    _state = parsed;
    syncTime();
    save();
    return true;
  } catch (e) { return false; }
}
