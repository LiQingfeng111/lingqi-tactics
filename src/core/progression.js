import characters from '../data/characters.json';
import { LEVEL_CAP, MAX_LEVEL, SCHOOLS, EQUIP_SETS, EQUIP_RARITY, EQUIP_SLOTS, EQUIP_AFFIXES, EQUIP_SET_BONUSES } from '../data/constants.js';
import { state, save, makeUnitState, addCollectorExp } from './state.js';

export const CHAR_BY_ID = Object.fromEntries(characters.map(c => [c.id, c]));

let equipSeq = 1;
export function makeEquipment(rarity = '良', slot = '灵器') {
  const s = state();
  const mult = { 良: 1, 优: 1.35, 盈: 1.8 }[rarity] || 1;
  const set = EQUIP_SETS[Math.floor(Math.random() * EQUIP_SETS.length)];
  const baseStat = (slot === '灵器' || slot === '佩饰') ? 'atk' : 'hp';
  const affix = EQUIP_AFFIXES[Math.floor(Math.random() * EQUIP_AFFIXES.length)];
  return {
    uid: `eq-${Date.now()}-${equipSeq++}`,
    rarity, slot, set, level: 0,
    base: { [baseStat]: Math.round((baseStat === 'atk' ? 14 : 85) * mult) },
    affix: { [affix]: Math.round((affix === '生命' ? 60 : 6) * mult) },
  };
}

// 统计器者当前穿戴的套装件数与已激活效果
export function equipSetInfo(unit, s = state()) {
  const counts = {};
  for (const slot of EQUIP_SLOTS) {
    const eq = s.inventory.find(e => e.uid === unit?.equipment?.[slot]);
    if (eq) counts[eq.set] = (counts[eq.set] || 0) + 1;
  }
  const active = [];
  for (const [set, n] of Object.entries(counts)) {
    const cfg = EQUIP_SET_BONUSES[set];
    if (!cfg) continue;
    if (n >= 2) active.push({ set, piece: 2, ...cfg[2] });
    if (n >= 4) active.push({ set, piece: 4, ...cfg[4] });
  }
  return { counts, active };
}

function applySetBonus(stats, bonus) {
  for (const [k, v] of Object.entries(bonus)) {
    if (typeof v === 'number') {
      if (k === 'move' || k === 'range' || k === 'energy' || k === 'cd' || k === 'auraAtk' ||
          k === 'guard' || k === 'crit' || k === 'critDmg' || k === 'heal') stats[k] = (stats[k] || 0) + v;
      else stats[k] = Math.round((stats[k] || 0) * (1 + v));
    } else if (v === true) stats[k] = true;
  }
}

export function effectiveStats(charId, unitOverride = null) {
  const def = CHAR_BY_ID[charId];
  const s = state();
  const u = unitOverride || s.roster[charId] || makeUnitState(charId);
  const cap = LEVEL_CAP[Math.min(3, u.breakthrough)];
  const lv = Math.min(u.level, cap);
  const scale = 1 + (lv - 1) * 0.038 + u.breakthrough * 0.08;
  const stats = {
    hp: Math.round(def.stats.hp * scale),
    atk: Math.round(def.stats.atk * scale),
    def: Math.round(def.stats.def * scale),
    spd: Math.round(def.stats.spd * (1 + (lv - 1) * 0.012)),
    crit: 0.05, critDmg: 0.50,
    move: def.move, range: def.range,
    heal: 0, energy: 0, cd: 0, guard: 0, reAct: false, auraAtk: 0, highBonus: 0,
  };
  const school = (SCHOOLS[def.cls] || []).find(x => x.id === u.school);
  if (school) {
    for (const [k, v] of Object.entries(school.bonus)) {
      if (typeof v === 'number') {
        if (k === 'move' || k === 'range' || k === 'energy' || k === 'cd' || k === 'auraAtk' ||
            k === 'guard' || k === 'crit' || k === 'critDmg' || k === 'heal') stats[k] += v;
        else if (k !== 'reAct') stats[k] *= (1 + v);
      } else if (v === true) stats[k] = true;
    }
  }
  // 深造节点：前 6 格各 +3% 主属性，第 7 格 +12%
  u.talents.forEach((_, i) => {
    const p = i === 6 ? 0.12 : 0.03;
    stats.hp = Math.round(stats.hp * (1 + p));
    stats.atk = Math.round(stats.atk * (1 + p));
    stats.def = Math.round(stats.def * (1 + p));
  });
  stats.hp = Math.round(stats.hp * (1 + u.zhi * 0.05));
  stats.atk = Math.round(stats.atk * (1 + u.zhi * 0.05 + (u.affinity - 1) * 0.02));
  for (const slot of EQUIP_SLOTS) {
    const eq = s.inventory.find(e => e.uid === u.equipment[slot]);
    if (!eq) continue;
    for (const [k, v] of Object.entries(eq.base)) stats[k] = (stats[k] || 0) + v;
    for (const [k, v] of Object.entries(eq.affix)) {
      const map = { 攻击: 'atk', 生命: 'hp', 防御: 'def', 速度: 'spd', 暴击: 'crit', 构素: 'atk' };
      stats[map[k]] = (stats[map[k]] || 0) + v;
    }
    stats.atk += eq.level * 3;
    stats.hp += eq.level * 18;
  }
  for (const b of equipSetInfo(u, s).active) applySetBonus(stats, b.bonus);
  return stats;
}

export function xpToNext(level) { return 60 + level * 25; }
export function levelCapOf(unit) { return LEVEL_CAP[Math.min(3, unit.breakthrough)]; }
export function talentPoints(unit) { return Math.max(0, Math.floor(unit.level / 10) - unit.talents.length); }

export function levelUp(charId, books = 1) {
  const s = state();
  const u = s.roster[charId];
  if (!u) return { ok: false, msg: '尚未获得该器者' };
  let used = 0;
  while (used < books) {
    const cap = levelCapOf(u);
    if (u.level >= cap) return { ok: used > 0, msg: `已达考核上限 Lv.${cap}，请先进行考核突破`, used };
    const need = Math.ceil(xpToNext(u.level) / 100);
    if ((s.resources.exp || 0) < need) return { ok: used > 0, msg: '教材不足', used };
    s.resources.exp -= need;
    u.xp += 100;
    used++;
    if (u.xp >= xpToNext(u.level)) { u.xp -= xpToNext(u.level); u.level++; addCollectorExp(10); }
    if (u.level >= cap) break;
  }
  save();
  return { ok: true, msg: `提升 ${used} 级`, used };
}

export function levelUpMax(charId) {
  const s = state();
  const u = s.roster[charId];
  let used = 0;
  const cap = levelCapOf(u);
  while (u.level < cap && (s.resources.exp || 0) >= Math.ceil(xpToNext(u.level) / 100)) {
    const r = levelUp(charId, 1);
    if (!r.ok) break;
    used += r.used;
  }
  return used;
}

export function breakthrough(charId) {
  const s = state(), u = s.roster[charId], def = CHAR_BY_ID[charId];
  if (!u || u.breakthrough >= 3) return { ok: false, msg: '已达最高考核阶段' };
  if (u.level < levelCapOf(u)) return { ok: false, msg: '需先升满当前等级上限' };
  const assessCost = 5 + u.breakthrough * 5;
  const clsCost = 2 + u.breakthrough * 2;
  const coinCost = 1000 + u.breakthrough * 1500;
  if ((s.resources.assess || 0) < assessCost || (s.resources[def.cls] || 0) < clsCost || s.resources.coin < coinCost)
    return { ok: false, msg: `考核材料不足：考核证×${assessCost}、${def.cls}考核材料×${clsCost}、冬谷币×${coinCost}` };
  s.resources.assess -= assessCost;
  s.resources[def.cls] -= clsCost;
  s.resources.coin -= coinCost;
  u.breakthrough++;
  addCollectorExp(80);
  save();
  return { ok: true, msg: `考核通过！等级上限提升至 Lv.${levelCapOf(u)}` };
}

export function upgradeSkill(charId, idx) {
  const s = state(), u = s.roster[charId];
  if (!u) return { ok: false, msg: '尚未获得' };
  if (u.skillLevels[idx] >= 5) return { ok: false, msg: '技能已满级' };
  if (u.skillLevels[idx] > u.breakthrough * 2 + 1) return { ok: false, msg: '需先完成考核突破' };
  const cost = { assess: 2 + u.skillLevels[idx] * 2, coin: 400 + u.skillLevels[idx] * 350 };
  if ((s.resources.assess || 0) < cost.assess || s.resources.coin < cost.coin)
    return { ok: false, msg: `材料不足：考核证×${cost.assess}、冬谷币×${cost.coin}` };
  s.resources.assess -= cost.assess;
  s.resources.coin -= cost.coin;
  u.skillLevels[idx]++;
  save();
  return { ok: true, msg: `技能提升至 Lv.${u.skillLevels[idx]}` };
}

export function setSchool(charId, schoolId) {
  const s = state(), u = s.roster[charId];
  if (!u) return false;
  u.school = schoolId;
  u.talents = [];
  save();
  return true;
}

export function addTalent(charId) {
  const s = state(), u = s.roster[charId];
  if (!u || !u.school || talentPoints(u) <= 0 || u.talents.length >= 7) return false;
  u.talents.push(u.talents.length);
  save();
  return true;
}

export function affinityUp(charId) {
  const s = state(), u = s.roster[charId];
  if (!u || u.affinity >= 10) return { ok: false, msg: '感应已达上限' };
  if ((s.resources.affinityGift || 0) < 1) return { ok: false, msg: '冬谷茶罐不足' };
  s.resources.affinityGift--;
  u.affinity++;
  if (u.affinity % 2 === 0) u.skillLevels[0] = Math.min(6, u.skillLevels[0] + 1);
  save();
  return { ok: true, msg: `感应提升至 ${u.affinity} 级，常击强化` };
}

export function zhiUp(charId) {
  const s = state(), u = s.roster[charId];
  if (!u || u.zhi >= 6) return { ok: false, msg: '致知已达上限' };
  if (u.duplicates > 0) u.duplicates--;
  else if ((s.resources.badge || 0) > 0) s.resources.badge--;
  else return { ok: false, msg: '需要重复器者徽章或通行红卡' };
  u.zhi++;
  save();
  return { ok: true, msg: `致知提升至 ${u.zhi} 阶${u.zhi === 3 ? '，技能机制强化！' : ''}` };
}

export function equipItem(charId, uid) {
  const s = state(), u = s.roster[charId];
  const eq = s.inventory.find(e => e.uid === uid);
  if (!u || !eq) return false;
  // 卸下该槽原有装备
  const old = u.equipment[eq.slot];
  for (const other of Object.values(s.roster)) {
    if (other.equipment[eq.slot] === uid) other.equipment[eq.slot] = null;
  }
  u.equipment[eq.slot] = uid;
  save();
  return true;
}

export function unequip(charId, slot) {
  const u = state().roster[charId];
  if (u) { u.equipment[slot] = null; save(); }
}

export function enhanceEquip(uid) {
  const s = state(), eq = s.inventory.find(e => e.uid === uid);
  if (!eq || eq.level >= 10) return { ok: false, msg: '已达强化上限' };
  const cost = 300 + eq.level * 250;
  if (s.resources.coin < cost) return { ok: false, msg: '冬谷币不足' };
  s.resources.coin -= cost;
  eq.level++;
  save();
  return { ok: true, msg: `强化至 +${eq.level}` };
}
