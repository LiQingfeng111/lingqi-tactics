// 成就定义：战斗 / 养成 / 收集 / 探索 / 活动
import { MAIN_STAGES, EVENT_STORY_STAGES } from './stages.js';
import { equipSetInfo } from '../core/progression.js';
import { state } from '../core/state.js';

export const ACHIEVEMENTS = [
  { id: 'first_battle', cat: '战斗', name: '初出茅庐', desc: '取得首场战斗胜利', reward: { jade: 100 }, check: s => s.stats.battlesWon >= 1 },
  { id: 'win_10', cat: '战斗', name: '百战之始', desc: '累计取得 10 场胜利', reward: { jade: 300, ticket: 1 }, check: s => s.stats.battlesWon >= 10 },
  { id: 'win_30', cat: '战斗', name: '征途不辍', desc: '累计取得 30 场胜利', reward: { ticket: 3 }, check: s => s.stats.battlesWon >= 30 },
  { id: 'win_60', cat: '战斗', name: '常胜之师', desc: '累计取得 60 场胜利', reward: { gem: 5 }, check: s => s.stats.battlesWon >= 60 },
  { id: 'ult_1', cat: '战斗', name: '绝技初鸣', desc: '释放绝技 1 次', reward: { coin: 500 }, check: s => s.stats.ultUsed >= 1 },
  { id: 'ult_30', cat: '战斗', name: '灵光贯日', desc: '累计释放绝技 30 次', reward: { jade: 200 }, check: s => s.stats.ultUsed >= 30 },

  { id: 'pull_10', cat: '收集', name: '初结灵契', desc: '累计招集 10 次', reward: { ticket: 2 }, check: s => s.gacha.totalPulls >= 10 },
  { id: 'pull_50', cat: '收集', name: '广结善缘', desc: '累计招集 50 次', reward: { ticket: 5 }, check: s => s.gacha.totalPulls >= 50 },
  { id: 'roster_10', cat: '收集', name: '器者云集', desc: '拥有 10 名器者', reward: { jade: 200 }, check: s => Object.keys(s.roster).length >= 10 },
  { id: 'roster_24', cat: '收集', name: '半卷图录', desc: '拥有 24 名器者', reward: { ticket: 5 }, check: s => Object.keys(s.roster).length >= 24 },
  { id: 'roster_48', cat: '收集', name: '全卷归藏', desc: '集齐全部 48 名器者', reward: { gem: 10 }, check: s => Object.keys(s.roster).length >= 48 },

  { id: 'lv_20', cat: '养成', name: '初露锋芒', desc: '任一器者达到 Lv.20', reward: { exp: 20 }, check: s => Object.values(s.roster).some(u => u.level >= 20) },
  { id: 'lv_40', cat: '养成', name: '考核及第', desc: '任一器者突破至 Lv.40', reward: { assess: 10 }, check: s => Object.values(s.roster).some(u => u.level >= 40) },
  { id: 'lv_60', cat: '养成', name: '登峰造极', desc: '任一器者达到 Lv.60', reward: { badge: 2 }, check: s => Object.values(s.roster).some(u => u.level >= 60) },
  { id: 'zhi_3', cat: '养成', name: '三致知', desc: '任一器者达到三致知', reward: { badge: 1 }, check: s => Object.values(s.roster).some(u => u.zhi >= 3) },
  { id: 'aff_10', cat: '养成', name: '心有灵犀', desc: '任一器者感应达到 10 级', reward: { affinityGift: 3 }, check: s => Object.values(s.roster).some(u => u.affinity >= 10) },
  { id: 'equip_1', cat: '养成', name: '初铸灵器', desc: '背包中拥有 1 件装备', reward: { craftBook: 2 }, check: s => s.inventory.length >= 1 },
  { id: 'equip_set', cat: '养成', name: '套装共鸣', desc: '任一器者激活 2 件套装效果', reward: { coin: 1000 }, check: s => Object.entries(s.roster).some(([id, u]) => equipSetInfo(u, s).active.length > 0) },

  { id: 'chapter_1', cat: '探索', name: '来古平定', desc: '通关第一章全部 6 关', reward: { jade: 300 },
    check: s => MAIN_STAGES.filter(x => x.chapter === 1).every(x => s.cleared[x.id]) },
  { id: 'chapter_3', cat: '探索', name: '山海初定', desc: '通关前三章全部关卡', reward: { ticket: 3 },
    check: s => MAIN_STAGES.filter(x => x.chapter <= 3).every(x => s.cleared[x.id]) },
  { id: 'chapter_5', cat: '探索', name: '常安月明', desc: '通关全部五章主线', reward: { gem: 10 },
    check: s => MAIN_STAGES.every(x => s.cleared[x.id]) },
  { id: 'sweep_10', cat: '探索', name: '扫荡有度', desc: '累计扫荡 10 次', reward: { coin: 2000 },
    check: s => (s.stats.sweeps || 0) >= 10 },
  { id: 'formation_1', cat: '探索', name: '阵列初成', desc: '保存 1 套自定义阵容', reward: { jade: 100 },
    check: s => (s.formations || []).length >= 1 },

  { id: 'event_1', cat: '活动', name: '岁华初会', desc: '通关「岁华迭影」第一幕', reward: { eventCoin: 300 },
    check: s => !!s.cleared[EVENT_STORY_STAGES[0].id] },
  { id: 'event_all', cat: '活动', name: '花朝之约', desc: '通关「岁华迭影」全部三幕', reward: { ticket: 5 },
    check: s => EVENT_STORY_STAGES.every(x => s.cleared[x.id]) },
];

export const ACH_CATS = ['全部', '战斗', '养成', '收集', '探索', '活动'];

export function achievementInfo(a, s = state()) {
  return { ...a, done: a.check(s), claimed: !!s.achievements?.[a.id] };
}
