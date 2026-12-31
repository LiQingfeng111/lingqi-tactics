import characters from './characters.json';
import { CHAPTERS, TERRAIN } from './constants.js';

const byId = Object.fromEntries(characters.map(c => [c.id, c]));
const pool = (cls, rarity) => characters.filter(c => (!cls || c.cls === cls) && (!rarity || c.rarity === rarity));

// ---------- 确定性地形生成 ----------
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTerrain(stage, seed = 1) {
  const { w, h, layout } = stage;
  const rand = seeded(seed);
  const g = Array.from({ length: h }, () => Array.from({ length: w }, () => 'plain'));
  if (layout === 'forest') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = rand();
      if (x >= 2 && x <= w - 3 && r < 0.16) g[y][x] = 'forest';
      else if (r < 0.22) g[y][x] = 'high';
    }
    g[Math.floor(h / 2)][Math.floor(w / 2)] = 'vein';
    g[1][Math.floor(w / 2)] = 'wall';
    g[h - 2][Math.floor(w / 3)] = 'water';
  } else if (layout === 'ruins') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = rand();
      if (r < 0.10) g[y][x] = 'wall';
      else if (r < 0.24) g[y][x] = 'high';
    }
    g[Math.floor(h / 2)][Math.floor(w / 2)] = 'vein';
    g[Math.floor(h / 2)][Math.floor(w / 2) - 1] = 'vein';
  } else if (layout === 'snow') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = rand();
      if (r < 0.10) g[y][x] = 'wall';
      else if (r < 0.22) g[y][x] = 'water';
      else if (r < 0.35) g[y][x] = 'high';
    }
    g[Math.floor(h / 2)][Math.floor(w / 2)] = 'vein';
  } else if (layout === 'arena') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x === 0 || x === w - 1) { if (y % 2 === 0) g[y][x] = 'wall'; }
      else if (rand() < 0.12) g[y][x] = 'high';
    }
    g[Math.floor(h / 2)][Math.floor(w / 2)] = 'vein';
  }
  // 保证出生区域与敌方区域可通行
  for (let y = h - 2; y < h; y++) for (let x = 0; x < Math.min(4, w); x++)
    if (TERRAIN[g[y][x]].impassable || TERRAIN[g[y][x]].moveCost > 2) g[y][x] = 'plain';
  for (let y = 0; y < 2; y++) for (let x = Math.max(0, w - 4); x < w; x++)
    if (TERRAIN[g[y][x]].impassable || TERRAIN[g[y][x]].moveCost > 2) g[y][x] = 'plain';
  return g;
}

// ---------- 敌方队伍生成 ----------
function makeEnemies(count, level, seed, opts = {}) {
  const rand = seeded(seed * 7919 + count * 31);
  const classes = opts.classes || ['宿卫', '轻锐', '远击', '构术', '战略'];
  const list = [];
  for (let i = 0; i < count; i++) {
    let candidates = pool(classes[i % classes.length]);
    if (opts.rarity) candidates = candidates.filter(c => c.rarity === opts.rarity);
    if (opts.onlyBoss && i < count - 1) candidates = candidates.filter(c => c.rarity !== '特出');
    if (opts.boss && i === count - 1) candidates = [byId[opts.boss]];
    const c = candidates[Math.floor(rand() * candidates.length)] || characters[i % characters.length];
    list.push({
      charId: c.id,
      level: Math.max(1, level + (i === count - 1 && opts.boss ? 3 : Math.floor(rand() * 3) - 1)),
      isBoss: !!(opts.boss && i === count - 1),
    });
  }
  return list;
}

// ---------- 主线五章 × 6 关 ----------
export const MAIN_STAGES = [];
for (const ch of CHAPTERS) {
  for (let s = 1; s <= 6; s++) {
    const idx = (ch.id - 1) * 6 + s;
    const isBoss = s === 6;
    const level = 1 + Math.floor((idx - 1) * 1.25);
    const count = Math.min(6, 2 + Math.floor(idx / 5) + (isBoss ? 1 : 0));
    MAIN_STAGES.push({
      id: `m-${ch.id}-${s}`,
      kind: 'main',
      chapter: ch.id,
      stageNo: s,
      name: `${ch.name}·${s === 6 ? '异象终局' : ['初醒', '循迹', '阻击', '灵脉', '深探'][s - 1]}`,
      desc: s === 6 ? `平息${ch.city}的曲解核心` : `${ch.city}外围的灵脉异动`,
      bg: ch.bg,
      layout: ['forest', 'ruins', 'snow'][(ch.id + s) % 3],
      w: 8, h: 6,
      stamina: 10 + (s === 6 ? 2 : 0),
      level,
      enemies: makeEnemies(count, level, idx * 13, {
        boss: isBoss ? pool(null, '特出')[(ch.id * 3) % 12].id : null,
      }),
      firstReward: { jade: 60 + idx * 5, coin: 300 + idx * 40, ticket: s === 6 ? 1 : 0, gem: s === 6 ? 2 : 0 },
      repeatReward: { coin: 120 + idx * 12, exp: 2 + Math.floor(idx / 4), assess: s === 6 ? 1 : 0 },
      story: [
        { who: '收藏家', text: `${ch.desc} 本次行动目标：${s === 6 ? '击破曲解核心' : '肃清周边异象'}。` },
        { who: '器者', text: s === 6 ? '灵脉已濒临失衡，请务必稳住阵线！' : '前方的气息不太对劲，先列阵再推进。' },
      ],
    });
  }
}

// ---------- 演训：基础训练 ----------
export const TRAINING_STAGES = [
  { id: 'tr-exp-1', kind: 'training', group: '培养', name: '蒙学·初阶', bg: 'map_forest', layout: 'arena', w: 8, h: 6, stamina: 10, level: 5,
    enemies: makeEnemies(3, 5, 101), firstReward: { jade: 40 }, repeatReward: { exp: 6, coin: 180 } },
  { id: 'tr-exp-2', kind: 'training', group: '培养', name: '进修·中阶', bg: 'map_forest', layout: 'forest', w: 8, h: 6, stamina: 15, level: 18,
    enemies: makeEnemies(4, 18, 102), firstReward: { jade: 60 }, repeatReward: { exp: 12, coin: 320 } },
  { id: 'tr-exp-3', kind: 'training', group: '培养', name: '研学·高阶', bg: 'map_ruins', layout: 'ruins', w: 9, h: 6, stamina: 20, level: 34,
    enemies: makeEnemies(5, 34, 103), firstReward: { jade: 100 }, repeatReward: { exp: 20, coin: 560 } },
  ...['宿卫', '轻锐', '远击', '构术', '战略'].map((cls, i) => ({
    id: `tr-assess-${cls}`, kind: 'training', group: '考核', cls,
    name: `${cls}考核`, bg: 'map_ruins', layout: 'arena', w: 8, h: 6,
    stamina: 12, level: 12 + i * 6,
    enemies: makeEnemies(4, 12 + i * 6, 200 + i, { classes: [cls] }),
    firstReward: { jade: 50 }, repeatReward: { assess: 3, coin: 220, [`assess_${cls}`]: 2 },
  })),
  { id: 'tr-equip-1', kind: 'training', group: '装备', name: '器物锻造·壹', bg: 'map_ruins', layout: 'ruins', w: 8, h: 6, stamina: 15, level: 20,
    enemies: makeEnemies(4, 20, 301), firstReward: { craftBook: 1 }, repeatReward: { craftBook: 1, equipRarity: '良', coin: 260 } },
  { id: 'tr-equip-2', kind: 'training', group: '装备', name: '器物锻造·贰', bg: 'map_snow', layout: 'snow', w: 9, h: 6, stamina: 20, level: 36,
    enemies: makeEnemies(5, 36, 302), firstReward: { craftBook: 2 }, repeatReward: { craftBook: 2, equipRarity: '优', coin: 440 } },
  { id: 'tr-equip-3', kind: 'training', group: '装备', name: '器物锻造·叁', bg: 'map_ruins', layout: 'ruins', w: 9, h: 6, stamina: 25, level: 50,
    enemies: makeEnemies(6, 50, 303), firstReward: { gem: 3 }, repeatReward: { craftBook: 3, equipRarity: '盈', coin: 700 } },
];

// ---------- 试炼场 ----------
export const TRIAL_STAGES = [
  { id: 'trial-ganzhi', kind: 'trial', name: '岁引干支', bg: 'map_forest', layout: 'arena', w: 8, h: 6, stamina: 0, level: 22,
    constraint: '仅限 4 人出阵 · 等级上限 30', maxUnits: 4, levelCap: 30,
    enemies: makeEnemies(4, 22, 401, { rarity: '优良' }),
    firstReward: { jade: 120, ticket: 2 }, repeatReward: { jade: 40, medal: 20 } },
  { id: 'trial-guard', kind: 'trial', name: '凤引·守', bg: 'map_ruins', layout: 'ruins', w: 9, h: 6, stamina: 0, level: 35,
    constraint: '仅可上阵宿卫 / 构术 · 8 回合内取胜', maxUnits: 4, levelCap: 45, turnLimit: 8,
    enemies: makeEnemies(5, 35, 402, { classes: ['轻锐', '远击'] }),
    firstReward: { jade: 180, gem: 4 }, repeatReward: { jade: 60, medal: 30 } },
  { id: 'trial-surge', kind: 'trial', name: '龙吟·骤', bg: 'map_snow', layout: 'snow', w: 9, h: 6, stamina: 0, level: 48,
    constraint: '仅可上阵轻锐 / 远击 · 6 回合内取胜', maxUnits: 4, levelCap: 60, turnLimit: 6,
    enemies: makeEnemies(5, 48, 403, { boss: 'arceus' }),
    firstReward: { jade: 240, gem: 6, badge: 2 }, repeatReward: { jade: 90, medal: 40 } },
];

// ---------- 冬谷竞赛 ----------
export const COMPETITION_STAGES = [
  { id: 'comp-1', kind: 'competition', name: '冬谷竞赛·初赛', bg: 'map_forest', layout: 'arena', w: 8, h: 6, stamina: 0, level: 25,
    law: '律法：全体攻击 +20%', lawMod: { atk: 0.20 },
    enemies: makeEnemies(4, 25, 501), firstReward: { medal: 60 }, repeatReward: { medal: 20, jade: 40 } },
  { id: 'comp-2', kind: 'competition', name: '冬谷竞赛·复赛', bg: 'map_ruins', layout: 'ruins', w: 9, h: 6, stamina: 0, level: 40,
    law: '律法：高地增伤翻倍 · 回合上限 10', lawMod: { highBonus: 2 }, turnLimit: 10,
    enemies: makeEnemies(5, 40, 502), firstReward: { medal: 100, gem: 3 }, repeatReward: { medal: 35, jade: 60 } },
  { id: 'comp-3', kind: 'competition', name: '冬谷竞赛·决赛', bg: 'map_snow', layout: 'snow', w: 9, h: 6, stamina: 0, level: 55,
    law: '律法：双方防御 -25% · 击杀再动', lawMod: { def: -0.25, reAct: true },
    enemies: makeEnemies(6, 55, 503, { boss: 'dialga' }), firstReward: { medal: 180, gem: 6 }, repeatReward: { medal: 50, jade: 90 } },
];

// ---------- 限时活动「岁华迭影」 ----------
// 三档难度：对质 / 辩论 / 审判，每档三小关，弱点职业 构术/轻锐/战略
export const EVENT_STAGES = [];
const DIFFS = [
  { key: '对质', level: 12, count: 3, eff: 35, unlockDay: 1, stamina: 10 },
  { key: '辩论', level: 28, count: 4, eff: 28, unlockDay: 3, stamina: 15 },
  { key: '审判', level: 45, count: 6, eff: 22, unlockDay: 5, stamina: 20 },
];
const WEAK_CLASSES = ['构术', '轻锐', '战略'];
for (const d of DIFFS) {
  for (let i = 0; i < 3; i++) {
    const weak = WEAK_CLASSES[i];
    const id = `ev-${d.key}-${i + 1}`;
    EVENT_STAGES.push({
      id, kind: 'event', eventId: 'suihua', diff: d.key, sub: i + 1, weak,
      name: `${d.key}·${['壹', '贰', '叁'][i]}`,
      desc: `弱点：${weak} · 1 活力 ≈ ${d.eff} 岁华笺`,
      bg: ['map_forest', 'map_ruins', 'map_snow'][i],
      layout: ['forest', 'ruins', 'snow'][i],
      w: 8, h: 6, stamina: d.stamina, level: d.level + i * 2,
      unlockDay: d.unlockDay + (d.key === '审判' ? i : 0),
      enemies: makeEnemies(d.count, d.level + i * 2, 600 + d.level + i, { classes: [weak, '宿卫', '远击'] }),
      firstReward: { jade: 50 + d.level, ticket: 1 },
      repeatReward: { eventCoin: d.eff * d.stamina, coin: 150 + d.level * 6 },
    });
  }
}
export const EVENT_STORY_STAGES = [1, 3, 5].map((day, i) => ({
  id: `ev-story-${i + 1}`, kind: 'eventStory', eventId: 'suihua', unlockDay: day,
  name: `岁华迭影·第${['一', '二', '三'][i]}幕`,
  bg: ['map_forest', 'map_ruins', 'map_snow'][i], layout: ['forest', 'ruins', 'snow'][i],
  w: 8, h: 6, stamina: 0, level: 8 + i * 12,
  enemies: makeEnemies(3 + i, 8 + i * 12, 700 + i),
  firstReward: { jade: 100, ticket: 2, eventCoin: 200 }, repeatReward: { coin: 200 },
  story: [
    { who: '收藏家', text: '岁华将尽，博物院藏卷上浮现出从未记载的灵纹。' },
    { who: '裂空座', text: '灵脉的旧约尚未到期，随我一同去见证这场花朝之约。' },
  ],
}));

export const EVENT_SHOP = [
  { id: 'es-ticket', name: '请调券', cost: 600, item: 'ticket', amount: 3, limit: 5 },
  { id: 'es-jade', name: '灰珀 ×500', cost: 500, item: 'jade', amount: 500, limit: 10 },
  { id: 'es-exp', name: '教材 ×20', cost: 300, item: 'exp', amount: 20, limit: 8 },
  { id: 'es-assess', name: '考核证 ×10', cost: 350, item: 'assess', amount: 10, limit: 8 },
  { id: 'es-badge', name: '通行红卡', cost: 1200, item: 'badge', amount: 1, limit: 3 },
  { id: 'es-craft', name: '制造书 ×3', cost: 450, item: 'craftBook', amount: 3, limit: 6 },
  { id: 'es-jirachi', name: '特出器者·基拉祈', cost: 3000, item: 'char:jirachi', amount: 1, limit: 1 },
  { id: 'es-gem', name: '彩珀 ×5', cost: 800, item: 'gem', amount: 5, limit: 3 },
];

export const DISPATCH_TASKS = [
  { id: 'd1', name: '书签整理', hours: 2, desc: '轻轻松松的文书工作', reward: { coin: 800, exp: 4 }, tags: ['战略', '构术'] },
  { id: 'd2', name: '灵脉巡检', hours: 4, desc: '沿古镇石阶巡查灵脉', reward: { coin: 1200, assess: 2, affinityGift: 1 }, tags: ['宿卫', '轻锐'] },
  { id: 'd3', name: '器物修复', hours: 6, desc: '修复藏库中受损的契印', reward: { craftBook: 1, coin: 1800, exp: 8 }, tags: ['构术', '宿卫'] },
  { id: 'd4', name: '外勤委托', hours: 8, desc: '前往城郊处理异象报告', reward: { jade: 220, ticket: 1, affinityGift: 2 }, tags: ['轻锐', '远击'] },
  { id: 'd5', name: '冬谷讲学', hours: 12, desc: '为新晋收藏家讲解灵契概论', reward: { jade: 360, badge: 1, coin: 2600 }, tags: ['战略', '构术'] },
  { id: 'd6', name: '秘境勘测', hours: 18, desc: '深入未开放的灵脉遗迹', reward: { gem: 4, ticket: 3, craftBook: 2 }, tags: ['宿卫', '远击'] },
];

export const SHOP_ITEMS = [
  { market: '招集易市', items: [
    { name: '请调券', cost: { jade: 300 }, item: 'ticket', amount: 1, limit: 20 },
    { name: '通行红卡', cost: { medal: 120 }, item: 'badge', amount: 1, limit: 4 },
    { name: '灰珀 ×150', cost: { gem: 1 }, item: 'jade', amount: 150, limit: 20 },
  ]},
  { market: '随机易市', items: [
    { name: '教材 ×5', cost: { coin: 900 }, item: 'exp', amount: 5, limit: 10 },
    { name: '考核证 ×3', cost: { coin: 1200 }, item: 'assess', amount: 3, limit: 10 },
    { name: '制造书', cost: { coin: 2200 }, item: 'craftBook', amount: 1, limit: 5 },
    { name: '冬谷茶罐', cost: { coin: 800 }, item: 'affinityGift', amount: 1, limit: 10 },
  ]},
  { market: '特产易市', items: [
    { name: '灰珀 ×300', cost: { medal: 90 }, item: 'jade', amount: 300, limit: 5 },
    { name: '彩珀 ×2', cost: { medal: 200 }, item: 'gem', amount: 2, limit: 3 },
    { name: '请调券 ×2', cost: { medal: 150 }, item: 'ticket', amount: 2, limit: 5 },
  ]},
];

export const SIGNIN_REWARDS = [
  { day: 1, jade: 200, ticket: 1 }, { day: 2, exp: 8, coin: 1000 },
  { day: 3, ticket: 2, assess: 3 }, { day: 4, gem: 3, coin: 1500 },
  { day: 5, ticket: 3, affinityGift: 2 }, { day: 6, badge: 1, craftBook: 2 },
  { day: 7, ticket: 5, gem: 5, char: 'gardevoir' },
  { day: 8, jade: 300 }, { day: 9, exp: 15, assess: 5 },
  { day: 10, ticket: 3 }, { day: 11, gem: 4 }, { day: 12, badge: 1 },
  { day: 13, ticket: 4 }, { day: 14, ticket: 5, gem: 6, char: 'lucario' },
];

export const DAILY_MISSIONS = [
  { id: 'dm-login', name: '每日登录', target: 1, reward: { jade: 100 } },
  { id: 'dm-battle', name: '完成 2 场战斗', target: 2, reward: { jade: 150, coin: 600 } },
  { id: 'dm-train', name: '挑战 1 次演训', target: 1, reward: { exp: 4, assess: 1 } },
  { id: 'dm-gacha', name: '进行 1 次招集', target: 1, reward: { ticket: 1 } },
  { id: 'dm-dispatch', name: '收取 1 次派遣', target: 1, reward: { affinityGift: 1, coin: 500 } },
];

export const ALL_STAGES = [
  ...MAIN_STAGES, ...TRAINING_STAGES, ...TRIAL_STAGES, ...COMPETITION_STAGES,
  ...EVENT_STAGES, ...EVENT_STORY_STAGES,
];
export const STAGE_BY_ID = Object.fromEntries(ALL_STAGES.map(s => [s.id, s]));
