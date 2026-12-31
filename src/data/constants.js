// 灵契·物华新章 —— 全局常量与规则定义

export const CLASSES = {
  宿卫: { icon: '盾', color: '#b08a55', desc: '援护队友、吸引火力、生存力强的防卫者' },
  轻锐: { icon: '刃', color: '#d96a43', desc: '突入敌阵、斩杀敌军的近战突击手，可翻越障碍' },
  远击: { icon: '弓', color: '#63b8a6', desc: '超远射程狙击手，架起后不可移动但伤害极高' },
  构术: { icon: '术', color: '#8c6fa8', desc: '构素伤害、范围输出与治疗兼备的施法者' },
  战略: { icon: '炮', color: '#e0b64d', desc: '架设炮台、构筑防线、辅助全队的阵地核心' },
};

export const ELEMENTS = ['风', '林', '火', '山', '光', '暗'];
export const ELEMENT_META = {
  风: { color: '#63b8a6', icon: '风' },
  林: { color: '#74a94b', icon: '林' },
  火: { color: '#d96a43', icon: '火' },
  山: { color: '#b08a55', icon: '山' },
  光: { color: '#e0b64d', icon: '光' },
  暗: { color: '#8c6fa8', icon: '暗' },
};
// 风→林→山→火→风；光↔暗互克
export const ELEMENT_BEATS = { 风: '林', 林: '山', 山: '火', 火: '风', 光: '暗', 暗: '光' };
export function elementMultiplier(atkEl, defEl) {
  if (ELEMENT_BEATS[atkEl] === defEl) return 1.25;
  if (ELEMENT_BEATS[defEl] === atkEl) return 0.8;
  return 1;
}

export const RARITY = {
  特出: { color: '#e0b64d', stars: 5, label: '特出' },
  优良: { color: '#b07cc6', stars: 4, label: '优良' },
  常驻: { color: '#79a89a', stars: 3, label: '常驻' },
};

// icon 为 public/assets/icons/<key>.svg（game-icons.net, CC BY 3.0）
export const CURRENCIES = {
  stamina: { name: '活力', icon: 'stamina', color: '#e0b64d' },
  coin: { name: '冬谷币', icon: 'coin', color: '#c8a45c' },
  jade: { name: '灰珀', icon: 'jade', color: '#63b8a6' },
  gem: { name: '彩珀', icon: 'gem', color: '#e0b64d' },
  ticket: { name: '请调券', icon: 'ticket', color: '#d96a43' },
  exp: { name: '教材', icon: 'exp', color: '#74a94b' },
  assess: { name: '考核证', icon: 'assess', color: '#8c6fa8' },
  badge: { name: '通行红卡', icon: 'badge', color: '#d96060' },
  affinityGift: { name: '冬谷茶罐', icon: 'affinityGift', color: '#b08a55' },
  eventCoin: { name: '岁华笺', icon: 'eventCoin', color: '#d96a43' },
  medal: { name: '冬菇奖章', icon: 'medal', color: '#e0b64d' },
  craftBook: { name: '制造书', icon: 'craftBook', color: '#63b8a6' },
  宿卫: { name: '宿卫考核', icon: '宿卫' },
  轻锐: { name: '轻锐考核', icon: '轻锐' },
  远击: { name: '远击考核', icon: '远击' },
  构术: { name: '构术考核', icon: '构术' },
  战略: { name: '战略考核', icon: '战略' },
};

export const TERRAIN = {
  plain: { name: '平地', moveCost: 1, defBonus: 0, color: '#d8e3ce' },
  high: { name: '高地', moveCost: 1, defBonus: 0.15, atkBonus: 0.15, color: '#b6caa5' },
  forest: { name: '林地', moveCost: 2, defBonus: 0.20, color: '#8fb07e', crossableBy: ['轻锐'] },
  water: { name: '浅滩', moveCost: 2, defBonus: -0.05, color: '#9dc8ca', crossableBy: ['轻锐'] },
  wall: { name: '障碍', moveCost: 99, impassable: true, color: '#8a8f7a' },
  vein: { name: '灵脉节点', moveCost: 1, defBonus: 0.05, heal: 0.06, energy: 1, color: '#e6d08a' },
};

export const LEVEL_CAP = [20, 40, 50, 60]; // 初始 20，考核突破后依次开放
export const MAX_LEVEL = 60;
export const STAMINA_MAX = 120;
export const STAMINA_REGEN_MS = 6 * 60 * 1000; // 真实时间：每 6 分钟回复 1 点

// 深造学派（每职业三选一，可随时重置）
export const SCHOOLS = {
  宿卫: [
    { id: 'bulwark', name: '磐石', desc: '生命+18%，援护减伤+10%', bonus: { hp: 0.18, guard: 0.10 } },
    { id: 'ward', name: ' Gag', desc: '防御+22%，受击回能+1', bonus: { def: 0.22, energy: 1 } },
    { id: 'vanguard', name: '先锋', desc: '攻击+12%，行动力+1', bonus: { atk: 0.12, move: 1 } },
  ],
  轻锐: [
    { id: 'strike', name: '锋刃', desc: '攻击+18%，暴击+10%', bonus: { atk: 0.18, crit: 0.10 } },
    { id: 'swift', name: '疾影', desc: '速度+18%，行动力+1', bonus: { spd: 0.18, move: 1 } },
    { id: 'volley', name: '连斩', desc: '攻击+10%，击杀后再动', bonus: { atk: 0.10, reAct: true } },
  ],
  远击: [
    { id: 'snipe', name: '穿云', desc: '攻击+20%，射程+1', bonus: { atk: 0.20, range: 1 } },
    { id: 'critical', name: '会心', desc: '暴击+18%，暴伤+25%', bonus: { crit: 0.18, critDmg: 0.25 } },
    { id: 'fortify', name: '固守', desc: '攻击+12%，防御+15%', bonus: { atk: 0.12, def: 0.15 } },
  ],
  构术: [
    { id: 'element', name: '构素', desc: '构素伤害+22%', bonus: { atk: 0.22 } },
    { id: 'mend', name: '回春', desc: '治疗量+25%，生命+12%', bonus: { heal: 0.25, hp: 0.12 } },
    { id: 'support', name: '辅弼', desc: '速度+12%，技能冷却-1', bonus: { spd: 0.12, cd: 1 } },
  ],
  战略: [
    { id: 'turret', name: '要塞', desc: '炮台伤害+25%，生命+15%', bonus: { atk: 0.25, hp: 0.15 } },
    { id: 'command', name: '统筹', desc: '速度+15%，全队攻击+8%', bonus: { spd: 0.15, auraAtk: 0.08 } },
    { id: 'supply', name: '补给', desc: '防御+18%，每回合回能+1', bonus: { def: 0.18, energy: 1 } },
  ],
};
// 修正上面一个笔误
SCHOOLS['宿卫'][1].name = '铁壁';

export const EQUIP_SLOTS = ['灵器', '契印', '服饰', '佩饰'];
export const EQUIP_SETS = ['青绿', '描金', '松风', '星斗', '云纹', '玄墨'];
export const EQUIP_RARITY = ['良', '优', '盈'];
export const EQUIP_AFFIXES = ['攻击', '生命', '防御', '速度', '暴击', '构素'];
// 套装效果：2 件 / 4 件同套激活
export const EQUIP_SET_BONUSES = {
  青绿: {
    color: '#63b8a6',
    2: { desc: '生命 +12%', bonus: { hp: 0.12 } },
    4: { desc: '援护减伤 +10%，防御 +10%', bonus: { guard: 0.10, def: 0.10 } },
  },
  描金: {
    color: '#e0b64d',
    2: { desc: '攻击 +10%', bonus: { atk: 0.10 } },
    4: { desc: '暴击 +12%，暴伤 +20%', bonus: { crit: 0.12, critDmg: 0.20 } },
  },
  松风: {
    color: '#8fce7a',
    2: { desc: '速度 +10%', bonus: { spd: 0.10 } },
    4: { desc: '行动力 +1', bonus: { move: 1 } },
  },
  星斗: {
    color: '#ae8fd8',
    2: { desc: '攻击 +12%', bonus: { atk: 0.12 } },
    4: { desc: '技能冷却 -1，每回合回能 +1', bonus: { cd: 1, energy: 1 } },
  },
  云纹: {
    color: '#9dc6e8',
    2: { desc: '防御 +15%', bonus: { def: 0.15 } },
    4: { desc: '治疗量 +25%，生命 +10%', bonus: { heal: 0.25, hp: 0.10 } },
  },
  玄墨: {
    color: '#d96060',
    2: { desc: '暴击 +8%', bonus: { crit: 0.08 } },
    4: { desc: '暴伤 +35%，攻击 +10%', bonus: { critDmg: 0.35, atk: 0.10 } },
  },
};

export const GACHA = {
  pity: 70,          // 70 抽必出特出
  softPity: 55,      // 55 抽后概率提升
  upGuarantee: 160,  // 活动池 160 抽直接领取当期 UP
  cost: 150,         // 灰珀 / 请调券
  ssrRate: 0.02,
  srRate: 0.14,
};

export const DAILY_RESET_HOUR = 4; // 凌晨 4 点刷新日常（真实手游惯例）

export const CHAPTERS = [
  { id: 1, name: '来古', title: '沉昧苏息', city: '来古镇', bg: 'map_forest', desc: '灵脉初醒，古镇的器物接连泛起异光。' },
  { id: 2, name: '汴都', title: '驰雨绝生', city: '汴都', bg: 'map_ruins', desc: '雨落旧都，曲解在坊市之间悄然蔓延。' },
  { id: 3, name: '申海', title: '焰中险象', city: '申海', bg: 'map_forest', desc: '海雾与炉火交织，灵契的试炼愈演愈烈。' },
  { id: 4, name: '粤州', title: '山海之心', city: '粤州', bg: 'map_snow', desc: '南岭深处，古老的山海图卷正在重绘。' },
  { id: 5, name: '常安', title: '月照常安', city: '常安', bg: 'map_ruins', desc: '月色之下，一切异象终将归于秩序。' },
];

export const EVENT_INFO = {
  id: 'suihua',
  name: '岁华迭影',
  subtitle: '花朝昔时 · 灵兽赴约',
  durationDays: 14,
  rewardsDays: [1, 2, 3, 5, 7, 10, 14],
  upCharacter: 'rayquaza',
};
