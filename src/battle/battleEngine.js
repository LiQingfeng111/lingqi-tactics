import { TERRAIN, ELEMENT_META, elementMultiplier } from '../data/constants.js';
import { buildTerrain } from '../data/stages.js';
import { state, save, pushLog, addCollectorExp, addRes } from '../core/state.js';
import { effectiveStats, CHAR_BY_ID, makeEquipment } from '../core/progression.js';
import { applyRewards, bumpDaily } from '../core/economy.js';

const clone = o => JSON.parse(JSON.stringify(o));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => `${x},${y}`;

// 五职业技能范围与效果全部区分：常击 / 职业技能 / 绝技
// shape: single | cross | square | line | self | allAllies | tile
export function getSkills(charDef, unit) {
  const [basic, skill, ult] = charDef.skillNames;
  const lv = unit?.skillLevels || [1, 1, 1];
  const zhi3 = (unit?.zhi || 0) >= 3;
  const cls = charDef.cls;
  const heal = charDef.healer;
  const C = {
    宿卫: {
      basic: { range: 1, shape: 'single', target: 'enemy', power: 1.0, desc: '近身物理常击，命中回复 1 点能量' },
      skill: { range: 0, shape: 'self', target: 'self', power: 1.0, cd: zhi3 ? 2 : 3,
        desc: '援护姿态：自身获得 28% 最大生命护盾并嘲讽 2 回合，对相邻敌人反击' },
      ult: { range: 2, shape: 'cross', target: 'enemy', power: 1.55, energy: zhi3 ? 2 : 3,
        desc: '十字震荡：对周围十字范围造成物理伤害，并为全队附加 18% 最大生命护盾' },
    },
    轻锐: {
      basic: { range: 1, shape: 'single', target: 'enemy', power: 1.08, desc: '近身物理常击，可翻越林地浅滩贴近目标' },
      skill: { range: 3, shape: 'single', target: 'enemy', power: 1.55, cd: zhi3 ? 2 : 3,
        desc: '突袭：跃至目标相邻空位（无视地形）并造成高额单体物理伤害' },
      ult: { range: 2, shape: 'single', target: 'enemy', power: 2.35, energy: zhi3 ? 2 : 3,
        desc: '致命一击：单体超高伤害，击杀后立刻再动；若学习「连斩」学派则常击击杀亦可再动' },
    },
    远击: {
      basic: { range: 3, shape: 'single', target: 'enemy', power: 1.0, desc: '全职业最远常击（3 格），高地加成显著' },
      skill: { range: 5, shape: 'single', target: 'enemy', power: 1.55, cd: zhi3 ? 2 : 3,
        desc: '狙击架势：射程延长至 5 格、伤害 +25%，本回合固守不可移动' },
      ult: { range: 7, shape: 'line', target: 'enemy', power: 1.75, energy: zhi3 ? 2 : 3,
        desc: '贯穿射击：沿直线穿透 7 格内所有敌人，无视掩体减伤' },
    },
    构术: heal ? {
      basic: { range: 2, shape: 'single', target: 'enemy', power: 0.92, desc: '2 格构素常击' },
      skill: { range: 3, shape: 'single', target: 'ally', power: 1.15, cd: zhi3 ? 2 : 3,
        desc: '回春术：为 3 格内单个队友大额治疗并净化异常' },
      ult: { range: 0, shape: 'allAllies', target: 'allAllies', power: 1.35, energy: zhi3 ? 2 : 3,
        desc: '万物回春：全队大额治疗并净化全部负面状态' },
    } : {
      basic: { range: 2, shape: 'single', target: 'enemy', power: 0.95, desc: '2 格构素常击' },
      skill: { range: 3, shape: 'square', target: 'enemy', power: 0.95, cd: zhi3 ? 2 : 3,
        desc: '构素爆发：目标周围 3×3 范围构素伤害' },
      ult: { range: 4, shape: 'square', target: 'enemy', power: 1.45, energy: zhi3 ? 2 : 3,
        desc: '星陨：4 格射程、5×5 大范围构素轰炸' },
    },
    战略: {
      basic: { range: 2, shape: 'single', target: 'enemy', power: 0.95, desc: '2 格构素常击，机动最低' },
      skill: { range: 1, shape: 'tile', target: 'tile', power: 1.0, cd: zhi3 ? 2 : 3,
        desc: '架设炮台：在相邻空位部署炮台，每回合自动炮击 2 格内敌人' },
      ult: { range: 3, shape: 'square', target: 'enemy', power: 1.15, energy: zhi3 ? 2 : 3,
        desc: '阵地统御：3×3 构素炮击，全队增伤 2 回合并各回 1 点能量，炮台强化 25%' },
    },
  }[cls];
  const scale = (base, idx) => base + (lv[idx] - 1) * (idx === 2 ? 0.15 : 0.10);
  return [
    { idx: 0, name: basic, kind: 'basic', dmgType: charDef.damageType, ...C.basic,
      power: scale(C.basic.power, 0), cd: 0, energy: 0 },
    { idx: 1, name: skill, kind: 'skill', dmgType: charDef.damageType, ...C.skill,
      power: scale(C.skill.power, 1) },
    { idx: 2, name: ult, kind: 'ult', dmgType: charDef.damageType, ...C.ult,
      power: scale(C.ult.power, 2) },
  ];
}

// 技能影响的格子（用于棋盘范围预览与 AOE 结算）
export function skillTiles(sk, caster, target, b) {
  const out = [];
  const add = (x, y) => {
    if (x >= 0 && y >= 0 && b && x < b.stage.w && y < b.stage.h) out.push({ x, y });
  };
  const r = sk.shape === 'square' && sk.kind === 'ult' ? 2 : 1;
  if (sk.shape === 'single' || sk.shape === 'tile' || sk.shape === 'self') {
    if (target) add(target.x, target.y); else add(caster.x, caster.y);
  } else if (sk.shape === 'cross' && target) {
    add(target.x, target.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(target.x + dx, target.y + dy);
  } else if (sk.shape === 'square' && target) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) add(target.x + dx, target.y + dy);
  } else if (sk.shape === 'line' && target) {
    const dx = Math.sign(target.x - caster.x), dy = Math.sign(target.y - caster.y);
    let x = caster.x, y = caster.y;
    for (let i = 0; i < sk.range; i++) { x += dx; y += dy; add(x, y); }
  } else if (sk.shape === 'allAllies' && b) {
    for (const u of b.units) if (u.alive && u.side === caster.side) add(u.x, u.y);
  }
  return out;
}

function makeUnit(charId, side, level, x, y, isBoss = false, override = null) {
  const def = CHAR_BY_ID[charId];
  const s = state();
  const rosterUnit = s.roster[charId];
  const u = override || (side === 'ally' ? rosterUnit : null) || {
    level, xp: 0, breakthrough: Math.min(3, Math.floor(Math.max(0, level - 1) / 15)),
    skillLevels: [1 + Math.floor(level / 15), 1 + Math.floor(level / 20), 1 + Math.floor(level / 25)],
    school: '', talents: [], zhi: 0, affinity: 1, equipment: { 灵器: null, 契印: null },
  };
  const sim = side === 'enemy' ? { ...u, level } : u;
  const st = effectiveStats(charId, sim);
  const bossMult = isBoss ? 1.45 : 1;
  const hp = Math.round(st.hp * bossMult);
  return {
    uid: `${side}-${charId}-${x}-${y}`,
    charId, side, x, y, level, isBoss,
    hp, maxHp: hp, atk: Math.round(st.atk * bossMult), def: Math.round(st.def * bossMult),
    spd: st.spd, crit: st.crit, critDmg: st.critDmg,
    move: st.move, range: st.range, heal: st.heal, energyBonus: st.energy,
    school: u.school, zhi: u.zhi || 0, skillLevels: u.skillLevels || [1, 1, 1],
    facing: side === 'ally' ? 'right' : 'left',
    atb: Math.random() * 15 + st.spd * (side === 'enemy' ? 0.8 : 1.2),
    energy: 1, cooldowns: [0, 0, 0],
    shield: 0, taunt: 0, fortified: 0, rooted: 0, atkBuff: 0,
    moved: false, acted: false, alive: true, isTurret: false,
  };
}

export function createBattle(stage, teamIds, opts = {}) {
  const grid = buildTerrain(stage, stage.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  const s = state();
  const units = [];
  const team = teamIds.filter(id => s.roster[id]).slice(0, stage.maxUnits || 6);
  // 我方出生在左下两行
  const allySpots = [];
  for (let y = stage.h - 1; y >= stage.h - 2; y--)
    for (let x = 0; x < Math.min(4, stage.w); x++) allySpots.push({ x, y });
  team.forEach((id, i) => {
    const spot = allySpots[i];
    units.push(makeUnit(id, 'ally', s.roster[id].level, spot.x, spot.y));
  });
  // 敌方出生在右上两行
  const enemySpots = [];
  for (let y = 0; y < 2; y++)
    for (let x = stage.w - 1; x >= stage.w - 4; x--) enemySpots.push({ x, y });
  stage.enemies.forEach((e, i) => {
    const spot = enemySpots[i % enemySpots.length];
    units.push(makeUnit(e.charId, 'enemy', Math.min(60, e.level), spot.x, spot.y, e.isBoss));
  });
  const battle = {
    stage, grid, units, turn: 1, phase: 'player', activeUid: null,
    history: [], maxUndo: 5, logs: [], result: null,
    lawMod: stage.lawMod || {}, turnLimit: stage.turnLimit || null,
    selectedSkill: 0, auto: !!opts.auto, speed: s.settings.speed || 1,
    listeners: [],
  };
  battle.on = fn => battle.listeners.push(fn);
  battle.emit = (type, payload) => battle.listeners.forEach(fn => fn(type, payload));
  return battle;
}

export function emit(b, type, payload) { b.emit(type, payload); }
export function log(b, text) { b.logs.push(text); emit(b, 'log', text); }

export function unitAt(b, x, y) {
  return b.units.find(u => u.alive && u.x === x && u.y === y);
}
export function unitByUid(b, uid) { return b.units.find(u => u.uid === uid); }
export function activeUnit(b) { return unitByUid(b, b.activeUid); }

// ---------- 时序行动条 ----------
export function timeline(b, count = 8) {
  const sim = b.units.filter(u => u.alive).map(u => ({ uid: u.uid, atb: u.atb, spd: u.spd }));
  const out = [];
  for (let i = 0; i < count && sim.length; i++) {
    let best = null, minT = Infinity;
    for (const u of sim) {
      const t = (100 - u.atb) / Math.max(1, u.spd);
      if (t < minT) { minT = t; best = u; }
    }
    for (const u of sim) u.atb += u.spd * minT;
    best.atb = 0;
    out.push(unitByUid(b, best.uid));
  }
  return out;
}

export function advanceTurn(b) {
  if (b.closed || b.result) return null;
  // 回合状态衰减
  for (const u of b.units) {
    if (!u.alive) continue;
    u.cooldowns = u.cooldowns.map(c => Math.max(0, c - 1));
    u.taunt = Math.max(0, u.taunt - 1);
    u.fortified = Math.max(0, u.fortified - 1);
    u.rooted = Math.max(0, u.rooted - 1);
    u.atkBuff = Math.max(0, u.atkBuff - 1);
    u.moved = false; u.acted = false;
    // 灵脉节点：回血 + 回能
    const t = TERRAIN[b.grid[u.y][u.x]];
    if (t.heal) {
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * t.heal));
      u.energy = Math.min(3, u.energy + 1);
      emit(b, 'float', { x: u.x, y: u.y, text: '灵脉 +能', color: '#e0b64d' });
    }
  }
  // 炮台自动攻击
  for (const t of b.units.filter(u => u.alive && u.isTurret)) turretFire(b, t);
  const alive = b.units.filter(u => u.alive);
  if (!alive.some(u => u.side === 'ally')) { finish(b, 'lose'); return null; }
  if (!alive.some(u => u.side === 'enemy')) { finish(b, 'win'); return null; }
  let best = null, minT = Infinity;
  for (const u of alive) {
    const t = (100 - u.atb) / Math.max(1, u.spd);
    if (t < minT) { minT = t; best = u; }
  }
  for (const u of alive) u.atb += u.spd * minT;
  best.atb = 0;
  b.actionCount = (b.actionCount || 0) + 1;
  b.turn = Math.floor(b.actionCount / Math.max(1, alive.length)) + 1;
  b.activeUid = best.uid;
  b.phase = best.side === 'ally' ? 'player' : 'enemy';
  emit(b, 'turn', { unit: best, timeline: timeline(b) });
  if (b.phase === 'enemy') setTimeout(() => enemyAct(b, best), 380 / b.speed);
  else if (b.auto) setTimeout(() => autoAct(b), 260 / b.speed);
  return best;
}

// ---------- 移动范围与寻路 ----------
export function reachable(b, u) {
  const res = new Map();
  if (!u || !u.alive || u.moved || u.rooted) return res;
  const maxCost = u.move;
  const start = key(u.x, u.y);
  res.set(start, 0);
  const queue = [{ x: u.x, y: u.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, c) => a.cost - c.cost);
    const cur = queue.shift();
    if (cur.cost > (res.get(key(cur.x, cur.y)) ?? 99)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= b.stage.w || ny >= b.stage.h) continue;
      const t = TERRAIN[b.grid[ny][nx]];
      if (t.impassable) continue;
      if (t.crossableBy && !t.crossableBy.includes(CHAR_BY_ID[u.charId].cls)) continue;
      if (unitAt(b, nx, ny)) continue;
      let cost = t.moveCost;
      if (b.lawMod.terrainCost) cost = 1;
      const nc = cur.cost + cost;
      if (nc > maxCost) continue;
      const k = key(nx, ny);
      if (nc < (res.get(k) ?? 99)) {
        res.set(k, nc);
        queue.push({ x: nx, y: ny, cost: nc });
      }
    }
  }
  res.delete(start);
  return res;
}

export function doMove(b, uid, x, y) {
  const u = unitByUid(b, uid);
  if (!u || u !== activeUnit(b) || u.moved) return false;
  const reach = reachable(b, u);
  if (!reach.has(key(x, y))) return false;
  snapshot(b);
  u.facing = x >= u.x ? 'right' : 'left';
  u.x = x; u.y = y; u.moved = true;
  emit(b, 'move', { unit: u, from: null, to: { x, y } });
  emit(b, 'refresh', null);
  return true;
}

// ---------- 伤害与治疗 ----------
function interceptGuard(b, target, attacker) {
  const guards = b.units.filter(u => u.alive && u.side === target.side && u.uid !== target.uid &&
    CHAR_BY_ID[u.charId].cls === '宿卫' && dist(u, target) <= 1 && u.taunt > 0);
  if (!guards.length) return null;
  // 嘲讽中的优先
  return guards.find(g => g.taunt > 0) || (Math.random() < 0.35 ? guards[0] : null);
}

function calcDamage(b, attacker, target, power, kind = 'physical') {
  const aDef = CHAR_BY_ID[attacker.charId];
  const tDef = CHAR_BY_ID[target.charId];
  const el = elementMultiplier(aDef.element, tDef.element);
  const atkTerrain = TERRAIN[b.grid[attacker.y][attacker.x]];
  const defTerrain = TERRAIN[b.grid[target.y][target.x]];
  const highBonus = (atkTerrain.atkBonus || 0) * (b.lawMod.highBonus || 1);
  const defBonus = (defTerrain.defBonus || 0) + (b.lawMod.def || 0);
  const atkVal = attacker.atk * (1 + (attacker.atkBuff > 0 ? 0.25 : 0) + highBonus + (b.lawMod.atk || 0));
  const raw = atkVal * power * el * (1 + highBonus) - target.def * 0.45 * (1 + defBonus);
  const crit = Math.random() < attacker.crit;
  const backing = (attacker.x < target.x && target.facing === 'left') || (attacker.x > target.x && target.facing === 'right');
  const total = Math.max(1, Math.round(raw * (crit ? 1 + attacker.critDmg : 1) * (backing ? 1.15 : 1)));
  return { total, el, crit, backing };
}

function damageUnit(b, attacker, target, power, kind, label) {
  const guard = interceptGuard(b, target, attacker);
  const victim = guard || target;
  const d = calcDamage(b, attacker, victim, power, kind);
  let dmg = d.total;
  if (guard) dmg = Math.round(dmg * 0.65);
  if (victim.shield > 0) {
    const absorbed = Math.min(victim.shield, dmg);
    victim.shield -= absorbed;
    dmg -= absorbed;
  }
  victim.hp = Math.max(0, victim.hp - dmg);
  victim.energy = Math.min(3, victim.energy + 1 + victim.energyBonus);
  emit(b, 'hit', { attacker, target: victim, damage: dmg, crit: d.crit, el: d.el, label });
  emit(b, 'float', { x: victim.x, y: victim.y, text: `${dmg}${d.crit ? ' 暴击' : ''}${d.el > 1 ? ' 克制' : ''}`, color: d.crit ? '#e0b64d' : '#d96060' });
  if (victim.hp <= 0) {
    victim.alive = false;
    if (victim.isTurret) b.units = b.units.filter(u => u.uid !== victim.uid);
    emit(b, 'death', { unit: victim });
    log(b, `${CHAR_BY_ID[victim.charId].name} 退场`);
    if (!victim.isTurret && attacker.side === 'ally' && attacker.school === 'volley') {
      attacker.acted = false; attacker.moved = false; attacker.atb = 40;
      log(b, `${CHAR_BY_ID[attacker.charId].name} 触发「连斩」再动！`);
    }
  }
  return dmg;
}

function healUnit(b, healer, target, amount) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + Math.round(amount * (1 + (healer.heal || 0))));
  const got = target.hp - before;
  emit(b, 'heal', { healer, target, amount: got });
  emit(b, 'float', { x: target.x, y: target.y, text: `+${got}`, color: '#74a94b' });
  return got;
}

export function snapshot(b) {
  b.history.push(clone({
    units: b.units, turn: b.turn, activeUid: b.activeUid, phase: b.phase,
  }));
  if (b.history.length > b.maxUndo) b.history.shift();
}

export function undo(b) {
  if (!b.history.length) return false;
  const snap = b.history.pop();
  b.units = snap.units; b.turn = snap.turn; b.activeUid = snap.activeUid; b.phase = snap.phase;
  emit(b, 'refresh', null);
  return true;
}

// ---------- 技能释放 ----------
export function canUseSkill(b, u, idx) {
  if (!u || u !== activeUnit(b) || u.acted) return false;
  const sk = getSkills(CHAR_BY_ID[u.charId], u)[idx];
  if (u.cooldowns[idx] > 0) return false;
  if (u.energy < sk.energy) return false;
  return true;
}

export function targetsForSkill(b, u, idx) {
  const sk = getSkills(CHAR_BY_ID[u.charId], u)[idx];
  if (sk.target === 'self' || sk.target === 'allAllies') return [u];
  if (sk.target === 'tile') {
    const out = [];
    for (let y = 0; y < b.stage.h; y++) for (let x = 0; x < b.stage.w; x++) {
      if (dist(u, { x, y }) <= sk.range && !unitAt(b, x, y) && !TERRAIN[b.grid[y][x]].impassable)
        out.push({ uid: `tile-${x}-${y}`, x, y, isTile: true, side: u.side });
    }
    return out;
  }
  return b.units.filter(t => t.alive && dist(u, t) <= sk.range &&
    (sk.target === 'ally' ? t.side === u.side : t.side !== u.side));
}

export function useSkill(b, uid, idx, targetUid) {
  const u = unitByUid(b, uid);
  if (!u || !canUseSkill(b, u, idx)) return false;
  const sk = getSkills(CHAR_BY_ID[u.charId], u)[idx];
  const valid = targetsForSkill(b, u, idx);
  let target = targetUid ? valid.find(t => t.uid === targetUid) : null;
  if (sk.target !== 'self' && sk.target !== 'allAllies' && !target) return false;
  if (sk.target === 'self' || sk.target === 'allAllies') target = target || u;
  snapshot(b);
  u.acted = true;
  if (idx > 0 && sk.cd) u.cooldowns[idx] = sk.cd;
  if (idx === 2) u.energy = Math.max(0, u.energy - sk.energy);
  else u.energy = Math.min(3, u.energy + 1);
  const cls = CHAR_BY_ID[u.charId].cls;
  const def = CHAR_BY_ID[u.charId];
  emit(b, 'skill', { unit: u, skill: sk, target, idx });
  const tiles = skillTiles(sk, u, target, b);
  const foesInTiles = b.units.filter(t => t.alive && t.side !== u.side && tiles.some(p => p.x === t.x && p.y === t.y));
  const alliesInTiles = b.units.filter(t => t.alive && t.side === u.side && tiles.some(p => p.x === t.x && p.y === t.y));

  if (idx === 0) {
    damageUnit(b, u, target, sk.power, sk.dmgType, sk.name);
  } else if (idx === 1) {
    if (cls === '宿卫') {
      u.shield += Math.round(u.maxHp * 0.28);
      u.taunt = 2;
      emit(b, 'float', { x: u.x, y: u.y, text: '援护 + 护盾', color: '#b08a55' });
      const adj = b.units.filter(t => t.alive && t.side !== u.side && dist(u, t) <= 1);
      adj.forEach(t => damageUnit(b, u, t, sk.power * 0.75, '物理', sk.name));
    } else if (cls === '轻锐') {
      const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
        .find(p => p.x >= 0 && p.y >= 0 && p.x < b.stage.w && p.y < b.stage.h &&
          !unitAt(b, p.x, p.y) && !TERRAIN[b.grid[p.y][p.x]].impassable);
      if (spot && dist(u, target) > 1) {
        u.x = spot.x; u.y = spot.y; u.facing = target.x >= spot.x ? 'right' : 'left';
        emit(b, 'move', { unit: u, to: spot });
      }
      damageUnit(b, u, target, sk.power, '物理', sk.name);
    } else if (cls === '远击') {
      u.rooted = 1;
      damageUnit(b, u, target, sk.power * 1.25, '物理', sk.name);
    } else if (cls === '构术' && def.healer) {
      healUnit(b, u, target, u.atk * sk.power + 80);
      target.rooted = 0; target.taunt = 0;
      emit(b, 'float', { x: target.x, y: target.y, text: '净化', color: '#63b8a6' });
    } else if (cls === '构术') {
      foesInTiles.forEach(t => damageUnit(b, u, t, sk.power, '构素', sk.name));
    } else if (cls === '战略') {
      const hp = Math.round(u.maxHp * 0.45);
      const turret = { ...u, uid: `turret-${u.uid}-${b.turn}-${target.x}-${target.y}`,
        x: target.x, y: target.y, hp, maxHp: hp, atk: Math.round(u.atk * 0.75),
        isTurret: true, alive: true, shield: 0, taunt: 0, rooted: 1, moved: true,
        acted: true, cooldowns: [0, 0, 0] };
      b.units.push(turret);
      emit(b, 'spawn', { unit: turret });
      log(b, `${def.name} 在 (${target.x + 1},${target.y + 1}) 架设了炮台`);
    }
  } else if (idx === 2) {
    if (cls === '宿卫') {
      foesInTiles.forEach(t => damageUnit(b, u, t, sk.power, '物理', sk.name));
      b.units.filter(t => t.alive && t.side === u.side)
        .forEach(t => { t.shield += Math.round(u.maxHp * 0.18); emit(b, 'float', { x: t.x, y: t.y, text: '护盾', color: '#b08a55' }); });
    } else if (cls === '轻锐') {
      const wasAlive = target.alive;
      damageUnit(b, u, target, sk.power, '物理', sk.name);
      if (wasAlive && !target.alive) {
        u.acted = false; u.moved = false; u.atb = 35;
        log(b, `${def.name} 绝技击杀触发「再动」！`);
      }
    } else if (cls === '远击') {
      foesInTiles.forEach(t => damageUnit(b, u, t, sk.power, '物理', sk.name));
    } else if (cls === '构术' && def.healer) {
      b.units.filter(t => t.alive && t.side === u.side).forEach(t => {
        healUnit(b, u, t, u.atk * sk.power + 110);
        t.rooted = 0; t.taunt = 0;
      });
    } else if (cls === '构术') {
      foesInTiles.forEach(t => damageUnit(b, u, t, sk.power, '构素', sk.name));
    } else if (cls === '战略') {
      foesInTiles.forEach(t => damageUnit(b, u, t, sk.power, '构素', sk.name));
      b.units.filter(t => t.alive && t.side === u.side && !t.isTurret).forEach(t => {
        t.atkBuff = 2; t.energy = Math.min(3, t.energy + 1);
        emit(b, 'float', { x: t.x, y: t.y, text: '增伤 +1能', color: '#e0b64d' });
      });
      b.units.filter(t => t.alive && t.isTurret && t.side === u.side).forEach(t => { t.atk = Math.round(t.atk * 1.25); });
    }
  }
  state().stats.ultUsed += (idx === 2 ? 1 : 0);
  log(b, `${def.name} 施放「${sk.name}」`);
  if (!b.units.some(t => t.alive && t.side === 'enemy')) { finish(b, 'win'); return true; }
  if (!b.units.some(t => t.alive && t.side === 'ally')) { finish(b, 'lose'); return true; }
  emit(b, 'refresh', null);
  return true;
}

function turretFire(b, turret) {
  const foes = b.units.filter(u => u.alive && u.side !== turret.side && dist(u, turret) <= 2);
  if (!foes.length) return;
  const target = foes.sort((a, c) => a.hp - c.hp)[0];
  damageUnit(b, turret, target, 0.9, '构素', '炮台射击');
}

export function waitUnit(b) {
  const u = activeUnit(b);
  if (!u) return;
  snapshot(b);
  u.acted = true; u.moved = true;
  u.energy = Math.min(3, u.energy + 1);
  emit(b, 'refresh', null);
}

// ---------- AI ----------
function pickBestTarget(b, u, candidates) {
  return candidates.sort((a, c) => {
    const sa = (a.hp / a.maxHp) * 100 + elementMultiplier(CHAR_BY_ID[u.charId].element, CHAR_BY_ID[a.charId].element) * 20 - (a.isBoss ? 15 : 0);
    const sc = (c.hp / c.maxHp) * 100 + elementMultiplier(CHAR_BY_ID[u.charId].element, CHAR_BY_ID[c.charId].element) * 20 - (c.isBoss ? 15 : 0);
    return sa - sc;
  })[0];
}

// ---------- 统一职业 AI（自动战斗 / 敌方共用，按职业评分决策） ----------
function targetsAt(b, v, idx) {
  const sk = getSkills(CHAR_BY_ID[v.charId], v)[idx];
  if (sk.target === 'self' || sk.target === 'allAllies') return [v];
  if (sk.target === 'tile') {
    const out = [];
    for (let y = 0; y < b.stage.h; y++) for (let x = 0; x < b.stage.w; x++) {
      const occupied = b.units.find(t => t.alive && t.x === x && t.y === y);
      if (dist(v, { x, y }) <= sk.range && !occupied && !TERRAIN[b.grid[y][x]].impassable)
        out.push({ uid: `tile-${x}-${y}`, x, y, isTile: true, side: v.side });
    }
    return out;
  }
  return b.units.filter(t => t.alive && dist(v, t) <= sk.range &&
    (sk.target === 'ally' ? t.side === v.side : t.side !== v.side));
}

function estimateDamage(b, v, target, sk, ignoreCover = false) {
  const el = elementMultiplier(CHAR_BY_ID[v.charId].element, CHAR_BY_ID[target.charId].element);
  const atkT = TERRAIN[b.grid[v.y][v.x]];
  const defT = TERRAIN[b.grid[target.y][target.x]];
  const high = (atkT.atkBonus || 0) * (b.lawMod.highBonus || 1);
  const cover = ignoreCover ? 0 : (defT.defBonus || 0) + (b.lawMod.def || 0);
  const atk = v.atk * (1 + (v.atkBuff > 0 ? 0.25 : 0) + high + (b.lawMod.atk || 0));
  return Math.max(1, Math.round(atk * sk.power * el * (1 + high) - target.def * 0.45 * (1 + cover)));
}

function positionScore(b, v, u, cls, healer, foes, allies) {
  const t = TERRAIN[b.grid[v.y][v.x]];
  let sc = (t.defBonus || 0) * 55 + (t.atkBonus ? 18 : 0) + (t.heal ? 26 : 0);
  const nearestFoe = Math.min(...foes.map(f => dist(v, f)));
  const nearbyFoes = foes.filter(f => dist(v, f) <= 2).length;
  const adjFoes = foes.filter(f => dist(v, f) <= 1).length;
  const lowHp = u.hp / u.maxHp < 0.5;
  if (cls === '宿卫') {
    sc += nearestFoe <= 1 ? 32 : -nearestFoe * 6;
    const needy = allies.filter(a => a.uid !== u.uid && a.hp < a.maxHp * 0.7 && dist(v, a) <= 1).length;
    sc += needy * 22;
  } else if (cls === '轻锐') {
    sc += nearestFoe <= 3 ? 20 : -nearestFoe * 5;
    sc -= adjFoes * (lowHp ? 26 : 12);
  } else if (cls === '远击') {
    sc += nearestFoe >= 2 && nearestFoe <= 4 ? 28 : -Math.abs(nearestFoe - 3) * 8;
    sc -= adjFoes * (lowHp ? 42 : 24);
  } else if (cls === '构术' && healer) {
    const covered = allies.filter(a => dist(v, a) <= 3).length;
    sc += covered * 16 - adjFoes * (lowHp ? 35 : 18);
  } else if (cls === '构术') {
    sc += nearestFoe >= 2 && nearestFoe <= 3 ? 20 : -Math.abs(nearestFoe - 3) * 6;
    sc -= adjFoes * 16;
  } else if (cls === '战略') {
    const near = allies.filter(a => a.uid !== u.uid && dist(v, a) <= 2).length;
    sc += near * 10 - adjFoes * (lowHp ? 30 : 16);
  }
  sc -= nearbyFoes * (lowHp ? 18 : 6);
  return sc;
}

function bestActionFor(b, v, cls, healer, skills) {
  const foes = b.units.filter(t => t.alive && t.side !== v.side);
  const allies = b.units.filter(t => t.alive && t.side === v.side);
  let best = { idx: -1, target: null, score: -Infinity };
  for (let idx = 0; idx < 3; idx++) {
    const sk = skills[idx];
    if (v.cooldowns[idx] > 0 || v.energy < sk.energy) continue;
    for (const t of targetsAt(b, v, idx)) {
      let sc = 0;
      if (sk.target === 'ally' && idx === 1) {
        const miss = t.maxHp - t.hp;
        if (miss <= 0) continue;
        sc = miss * (t.hp / t.maxHp < 0.35 ? 2.1 : 1.25) + (t.rooted || t.taunt ? 30 : 0);
      } else if (sk.target === 'allAllies' && idx === 2) {
        const hurt = allies.filter(a => a.hp < a.maxHp * 0.82);
        if (hurt.length < 2 && !allies.some(a => a.hp < a.maxHp * 0.45)) continue;
        sc = hurt.reduce((sum, a) => sum + (a.maxHp - a.hp) * 1.35 + (a.hp < a.maxHp * 0.4 ? 120 : 0), 0);
      } else if (sk.target === 'self' && idx === 1) {
        const adjFoes = foes.filter(f => dist(v, f) <= 1).length;
        const adjAllies = allies.filter(a => a.uid !== v.uid && dist(v, a) <= 1 && a.hp < a.maxHp * 0.8).length;
        sc = v.maxHp * 0.28 + adjFoes * 26 + adjAllies * 34 - (v.shield > 0 ? 90 : 0) - (v.taunt > 0 ? 40 : 0);
      } else if (t.isTile && idx === 1) {
        const nearFoes = foes.filter(f => dist(t, f) <= 2).length;
        const adjFoes = foes.filter(f => dist(t, f) <= 1).length;
        const hasTurret = b.units.some(x => x.alive && x.isTurret && x.side === v.side);
        sc = 75 + nearFoes * 38 - adjFoes * 22 - (hasTurret ? 80 : 0);
      } else {
        const tiles = skillTiles(sk, v, t, b);
        const hits = b.units.filter(x => x.alive && x.side !== v.side && tiles.some(p => p.x === x.x && p.y === x.y));
        if (!hits.length && idx !== 2) continue;
        const ignoreCover = cls === '远击' && idx === 2;
        for (const h of hits) {
          const dmg = estimateDamage(b, v, h, sk, ignoreCover);
          const effective = Math.min(dmg, h.hp + h.shield);
          sc += effective * (h.hp <= dmg ? 1.65 : 1) + elementMultiplier(CHAR_BY_ID[v.charId].element, CHAR_BY_ID[h.charId].element) * 18;
          if (h.hp / h.maxHp < 0.4) sc += 22;
        }
        // 职业技能与绝技的附加价值
        if (idx === 1 && cls === '远击') sc += 14 - foes.filter(f => dist(v, f) <= 2).length * 18;
        if (idx === 1 && cls === '轻锐') sc += 26;
        if (idx === 2 && cls === '宿卫') sc += allies.length * 24;
        if (idx === 2 && cls === '战略') sc += allies.length * 26;
        if (idx === 2 && cls === '轻锐' && hits.some(h => h.hp <= estimateDamage(b, v, h, sk))) sc += 90;
        if (idx === 2) sc *= 0.92; // 绝技能量成本
      }
      if (sc > best.score) best = { idx, target: t, score: sc };
    }
  }
  return best;
}

function decideAndAct(b, u, delay) {
  const def = CHAR_BY_ID[u.charId];
  const skills = getSkills(def, u);
  const foes = b.units.filter(t => t.alive && t.side !== u.side);
  const allies = b.units.filter(t => t.alive && t.side === u.side);
  if (!foes.length) { finish(b, u.side === 'enemy' ? 'win' : 'lose'); return; }

  const positions = [{ x: u.x, y: u.y, stay: true }];
  if (!u.moved && !u.rooted) {
    for (const k of reachable(b, u).keys()) {
      const [x, y] = k.split(',').map(Number);
      positions.push({ x, y, stay: false });
    }
  }
  const moveCost = p => p.stay ? 0 : 6; // 轻微偏好不无谓移动
  let plan = null;
  for (const p of positions) {
    const v = { ...u, x: p.x, y: p.y };
    const act = bestActionFor(b, v, def.cls, def.healer, skills);
    const pos = positionScore(b, v, u, def.cls, def.healer, foes, allies);
    const total = pos + act.score - moveCost(p);
    if (!plan || total > plan.total) plan = { pos: p, act, total };
  }
  if (!plan || plan.act.idx < 0 || plan.total < 5) {
    // 仍尝试向目标靠拢，避免呆站
    if (!u.moved && !u.rooted && plan && !plan.pos.stay) doMove(b, u.uid, plan.pos.x, plan.pos.y);
    if (u.acted || !useSkill(b, u.uid, 0, targetsAt(b, u, 0)[0]?.uid)) waitUnit(b);
    setTimeout(() => advanceTurn(b), delay / b.speed);
    return;
  }
  if (!plan.pos.stay) doMove(b, u.uid, plan.pos.x, plan.pos.y);
  if (!useSkill(b, u.uid, plan.act.idx, plan.act.target?.uid)) waitUnit(b);
  setTimeout(() => advanceTurn(b), delay / b.speed);
}

export function enemyAct(b, u) {
  if (b.closed || b.result || !u.alive || u !== activeUnit(b)) return;
  decideAndAct(b, u, 320);
}

export function autoAct(b) {
  const u = activeUnit(b);
  if (b.closed || b.result || !u || u.side !== 'ally') return;
  decideAndAct(b, u, 240);
}

function finish(b, result) {
  if (b.result) return;
  b.result = result;
  b.phase = 'end';
  const s = state();
  s.stats[result === 'win' ? 'battlesWon' : 'battlesLost']++;
  const st = b.stage;
  if (result === 'win') {
    const rw = clone(s.cleared[st.id] ? st.repeatReward : { ...st.firstReward, ...st.repeatReward });
    const got = applyRewards(rw);
    if (st.repeatReward.equipRarity) {
      const eq = makeEquipment(st.repeatReward.equipRarity);
      s.inventory.push(eq);
      got.push(`${eq.rarity}·${eq.set}${eq.slot}`);
    }
    s.cleared[st.id] = { count: (s.cleared[st.id]?.count || 0) + 1, first: true, bestTurns: b.turn };
    bumpDaily('dm-battle', 1);
    if (st.group === '培养' || st.group === '考核' || st.group === '装备') bumpDaily('dm-train', 1);
    addCollectorExp(20 + st.stamina);
    // 好感度：出战器者
    for (const u of b.units.filter(x => x.side === 'ally')) {
      const ru = s.roster[u.charId];
      if (ru) ru.affinityXp += 12;
    }
    pushLog(`通关 ${st.name}：${got.join('、')}`);
    save();
    emit(b, 'finish', { result, rewards: got, rewardObj: rw, turns: b.turn });
  } else {
    emit(b, 'finish', { result, rewards: [], turns: b.turn });
  }
}
