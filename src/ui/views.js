import characters from '../data/characters.json';
import { CLASSES, ELEMENT_META, ELEMENT_BEATS, CURRENCIES, RARITY, CHAPTERS, SCHOOLS, EQUIP_SLOTS, EQUIP_SET_BONUSES, GACHA, EVENT_INFO, LEVEL_CAP } from '../data/constants.js';
import { MAIN_STAGES, TRAINING_STAGES, TRIAL_STAGES, COMPETITION_STAGES, EVENT_STAGES, EVENT_STORY_STAGES, EVENT_SHOP, DISPATCH_TASKS, SHOP_ITEMS, SIGNIN_REWARDS, DAILY_MISSIONS } from '../data/stages.js';
import { state, staminaTimer, eventDay, eventRemaining, todayKey, gameNow } from '../core/state.js';
import { effectiveStats, levelCapOf, talentPoints, xpToNext, equipSetInfo, CHAR_BY_ID } from '../core/progression.js';
import { getSkills } from '../battle/battleEngine.js';
import { ico, resPill, rewardHtml, matChip, clsTag, elTag, NAV_ICONS, TILE_ICONS, logHtml } from './icons.js';
import { ACHIEVEMENTS, achievementInfo } from '../data/achievements.js';
import { mailBadge } from '../data/mail.js';

const achPending = s => ACHIEVEMENTS.filter(a => { const i = achievementInfo(a, s); return i.done && !i.claimed; }).length;

export const esc = str => String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 阵容羁绊计算
export function formationSynergy(teamIds, s) {
  const defs = teamIds.map(id => CHAR_BY_ID[id]).filter(Boolean);
  const list = [];
  if (defs.length >= 6) list.push({ name: '满编阵列', desc: '全队生命 +8%', active: true });
  const clsSet = new Set(defs.map(c => c.cls));
  list.push({ name: '五行齐聚', desc: '集齐五职业，全属性 +12%', active: clsSet.size >= 5 });
  list.push({ name: '固守回春', desc: '宿卫 + 治疗器者，援护减伤 +10%',
    active: defs.some(c => c.cls === '宿卫') && defs.some(c => c.healer) });
  for (const el of Object.keys(ELEMENT_META)) {
    const n = defs.filter(c => c.element === el).length;
    if (n >= 3) list.push({ name: `同气连枝·${el}`, desc: `${el}属性伤害 +15%`, active: true });
  }
  const zhi = defs.filter(c => (s.roster[c.id]?.zhi || 0) >= 3).length;
  list.push({ name: '通契',
    desc: `2 名三致知器者，绝技耗能 -1（${zhi}/2）`, active: zhi >= 2 });
  return list;
}
export const RECOMMENDED_FORMATIONS = [
  { name: '开荒均衡', desc: '宿卫承伤 + 治疗 + 近远双输出 + 炮台，最稳推图',
    team: ['blastoise', 'gardevoir', 'charizard', 'pikachu', 'venusaur', 'lucario'] },
  { name: '构术爆发', desc: '构素 AOE 覆盖与群疗，适合审判难度群体战',
    team: ['mewtwo', 'gengar', 'alakazam', 'vileplume', 'blastoise', 'milotic'] },
  { name: '轻锐突袭', desc: '高机动突进斩杀，击杀再动连锁清场',
    team: ['rayquaza', 'garchomp', 'dragonite', 'blaziken', 'sceptile', 'snorlax'] },
  { name: '远击狙击', desc: '超远射程与贯穿射击，高地架枪稳扎稳打',
    team: ['pikachu', 'raichu', 'jolteon', 'magnezone', 'arcanine', 'latios'] },
  { name: '战略阵地', desc: '双炮台 + 全队增伤回能，持久阵地战',
    team: ['arceus', 'dialga', 'palkia', 'metagross', 'lugia', 'ho_oh'] },
  { name: '风林协同', desc: '同属性羁绊拉满，克制山系敌人',
    team: ['venusaur', 'sceptile', 'vileplume', 'blastoise', 'snorlax', 'milotic'] },
];
export function rewardText(rw = {}) { return rewardHtml(rw); }
export function charCard(c, owned) {
  return `<div class="char-card ${c.rarity === '特出' ? 'ssr' : c.rarity === '优良' ? 'sr' : ''} ${owned ? '' : 'locked'}" data-act="char" data-id="${c.id}">
    <img class="art" src="./assets/art/${c.id}.png" alt="${esc(c.name)}" loading="lazy" />
    <div class="nm">${esc(c.name)} ${owned ? `<span style="color:var(--gold)">Lv.${owned.level}</span>` : ''}</div>
    <div class="meta"><span class="tag tag-rar">${c.rarity[0]}</span>${elTag(c.element)}${clsTag(c.cls)}</div>
  </div>`;
}

export function topbar(s) {
  const inf = s.settings?.infiniteRes;
  const val = k => inf ? '∞' : s.resources[k];
  return `<div class="topbar">
    <span class="brand" data-act="nav" data-screen="home">灵契·物华</span>
    <div class="res-row">
      ${resPill('stamina', val('stamina'), `<span style="opacity:.7"> ${inf ? '无限' : staminaTimer()}</span>`, '活力（每6分钟恢复1点）')}
      ${resPill('coin', val('coin'))}
      ${resPill('jade', val('jade'))}
      ${resPill('ticket', val('ticket'))}
      <button class="icon-btn" data-act="nav" data-screen="mail" title="草莓熊的邮件">${ico('chest', { size: 15, color: '#e6cf91' })}${mailBadge(s) > 0 ? '<span class="mail-badge"></span>' : ''}</button>
      <button class="icon-btn" data-act="nav" data-screen="settings">${ico('gear', { size: 15, color: '#e6cf91' })}</button>
    </div>
  </div>`;
}

export function bottomNav(cur) {
  const items = [
    ['home', '首页'], ['roster', '器者'], ['gacha', '招集'],
    ['main', '出征'], ['company', '派遣'],
  ];
  return `<div class="bottom-nav">${items.map(([id, name]) =>
    `<div class="nav-item ${cur === id ? 'active' : ''}" data-act="nav" data-screen="${id}"><span class="ni">${ico(NAV_ICONS[id], { size: 19, color: cur === id ? '#e6cf91' : '#a7bfb2' })}</span>${name}</div>`).join('')}</div>`;
}

export function homeView(s, app) {
  const ed = eventDay(), rem = eventRemaining();
  return `<div class="hero">
    <img src="./assets/generated/logo_title/generated.png" onerror="this.style.display='none'" />
    <div class="hero-tag">${ed <= 14 ? `限时活动 · 岁华迭影 第${ed}天` : '常驻版本'}</div>
    <div class="hero-title">灵契·物华新章</div>
    <div class="hero-sub">器者与灵兽的时序战棋 · 收藏家 Lv.${s.collectorLevel}</div>
  </div>
  <div class="float-event" data-act="nav" data-screen="event"><b>岁华</b>剩${rem}天</div>
  <div class="panel">
    <div class="panel-title">今日事务</div>
    <div class="btn-row">
      <button class="btn sm gold" data-act="signin-quick">${s.signin.lastDate === todayKey(gameNow()) ? '已签到' : '每日签到'}</button>
      <button class="btn sm" data-act="nav" data-screen="missions">每日任务</button>
      <button class="btn sm" data-act="nav" data-screen="shop">易物所</button>
      <button class="btn sm" data-act="nav" data-screen="codex">图鉴 ${Object.keys(s.roster).length}/48</button>
      <button class="btn sm" data-act="nav" data-screen="formation">阵容方案</button>
      <button class="btn sm ${achPending(s) > 0 ? 'gold' : ''}" data-act="nav" data-screen="achievements">成就${achPending(s) > 0 ? ` (${achPending(s)})` : ''}</button>
      <button class="btn sm ${mailBadge(s) > 0 ? 'gold' : ''}" data-act="nav" data-screen="mail">草莓熊的邮件${mailBadge(s) > 0 ? ` (${mailBadge(s)})` : ''}</button>
    </div>
  </div>
  <div class="home-grid">
    <div class="home-tile" data-act="nav" data-screen="main"><div class="hi">${ico(TILE_ICONS.main, { size: 24, color: '#1c433a' })}</div><div class="hn">主线章节</div><div class="hd">五章 · 30关</div></div>
    <div class="home-tile" data-act="nav" data-screen="training"><div class="hi">${ico(TILE_ICONS.training, { size: 24, color: '#1c433a' })}</div><div class="hn">演训</div><div class="hd">培养 / 考核 / 装备</div></div>
    <div class="home-tile" data-act="nav" data-screen="event"><div class="hi">${ico(TILE_ICONS.event, { size: 24, color: '#c4544b' })}</div><div class="hn">限时活动</div><div class="hd">岁华迭影</div></div>
    <div class="home-tile" data-act="nav" data-screen="gacha"><div class="hi">${ico(TILE_ICONS.gacha, { size: 24, color: '#b6883b' })}</div><div class="hn">器者招集</div><div class="hd">70抽保底 · 160直领</div></div>
    <div class="home-tile" data-act="nav" data-screen="team"><div class="hi">${ico(TILE_ICONS.team, { size: 24, color: '#1c433a' })}</div><div class="hn">编队</div><div class="hd">${s.team.length}/6 出阵</div></div>
    <div class="home-tile" data-act="nav" data-screen="trials"><div class="hi">${ico(TILE_ICONS.trials, { size: 24, color: '#b6883b' })}</div><div class="hn">试炼 / 竞赛</div><div class="hd">限额挑战</div></div>
  </div>
  <div class="panel" style="margin-top:10px">
    <div class="panel-title">馆藏纪事</div>
    ${s.log.slice(0, 4).map(l => `<div class="sub log-line">· ${logHtml(l.text)}</div>`).join('') || '<div class="sub">尚无记录，去打第一场战斗吧。</div>'}
  </div>`;
}

function stageRows(list, s, opts = {}) {
  return list.map(st => {
    const cleared = s.cleared[st.id];
    const locked = opts.locked ? opts.locked(st, cleared) : false;
    const extra = [];
    if (st.weak) extra.push(`弱点 ${st.weak}`);
    if (st.constraint) extra.push(st.constraint);
    if (st.law) extra.push(st.law);
    if (st.unlockDay && !locked) { /* shown in event view */ }
    return `<div class="stage-item ${locked ? 'locked' : ''}" ${locked ? '' : `data-act="battle" data-stage="${st.id}"`}>
      <div class="st-ico">${ico(cleared ? 'star' : 'battle', { size: 20, color: cleared ? '#c9a45c' : '#8aa096' })}</div>
      <div class="sn">${esc(st.name)} <span class="sd">${extra.join(' · ')}</span></div>
      <div class="sr" style="text-align:right">${st.stamina ? ico('stamina', { size: 12 }) + st.stamina : '免费'}${cleared ? `<br>已通${cleared.count}次` : ''}
        ${cleared && st.stamina && st.repeatReward ? `<button class="btn sm" style="margin-top:3px;padding:2px 5px;font-size:9px" data-act="sweep" data-stage="${st.id}">扫荡</button>` : ''}</div>
    </div>`;
  }).join('');
}

export function mainView(s, app) {
  const ch = app.mainChapter || 1;
  const list = MAIN_STAGES.filter(x => x.chapter === ch);
  return `<div class="panel">
    <div class="panel-title">主线 · ${CHAPTERS[ch - 1].name}「${CHAPTERS[ch - 1].title}」</div>
    <div class="sub">${CHAPTERS[ch - 1].desc}</div>
  </div>
  <div class="tabs">${CHAPTERS.map(c => `<div class="tab ${ch === c.id ? 'active' : ''}" data-act="chapter" data-id="${c.id}">${c.name}</div>`).join('')}</div>
  <div class="panel">${stageRows(list, s, { locked: st => {
    if (st.chapter === 1 && st.stageNo === 1) return false;
    const prev = MAIN_STAGES.find(x => x.chapter === st.chapter && x.stageNo === st.stageNo - 1)
      || MAIN_STAGES.find(x => x.chapter === st.chapter - 1 && x.stageNo === 6);
    return !(prev && s.cleared[prev.id]);
  }})}</div>`;
}

export function trainingView(s, app) {
  const g = app.trainingTab || '培养';
  return `<div class="panel"><div class="panel-title">演训 · 基础训练</div>
    <div class="sub">消耗活力获取教材、考核证与装备制造书。模拟物华弥新的培养 / 考核 / 装备三线资源本；已通关关卡可直接扫荡。</div>
    <div class="btn-row" style="margin-top:6px"><button class="btn sm gold" data-act="sweep-group" data-group="${g}">一键扫荡本组已通关 ×3</button></div></div>
    <div class="tabs">${['培养', '考核', '装备'].map(x => `<div class="tab ${g === x ? 'active' : ''}" data-act="training-tab" data-id="${x}">${x}</div>`).join('')}</div>
    <div class="panel">${stageRows(TRAINING_STAGES.filter(x => x.group === g), s)}</div>`;
}

export function trialsView(s, app) {
  return `<div class="panel"><div class="panel-title">试炼场 · 冬谷竞赛</div>
    <div class="sub">限人数、限等级、限职业的特殊对局，不消耗活力；竞赛按「律法」改变战场机制，产出冬菇奖章。</div></div>
    <div class="panel"><div class="panel-title">试炼场</div>${stageRows(TRIAL_STAGES, s)}</div>
    <div class="panel"><div class="panel-title">冬谷竞赛</div>${stageRows(COMPETITION_STAGES, s)}</div>`;
}

export function rosterView(s, app) {
  const cls = app.rosterCls || '全部';
  const filtered = characters.filter(c => cls === '全部' || c.cls === cls);
  return `<div class="panel"><div class="panel-title">器者图录 <span style="font-size:11px;font-weight:400">${Object.keys(s.roster).length}/48</span></div>
    <div class="btn-row" style="justify-content:space-between">
      <button class="btn sm" data-act="nav" data-screen="team">编队 (${s.team.length}/6)</button>
      <button class="btn sm gold" data-act="auto-team">一键配队</button>
      <button class="btn sm" data-act="nav" data-screen="formation">阵容方案</button>
    </div></div>
    <div class="tabs">${['全部', ...Object.keys(CLASSES)].map(c => `<div class="tab ${cls === c ? 'active' : ''}" data-act="roster-cls" data-id="${c}">${c}</div>`).join('')}</div>
    <div class="char-grid">${filtered.map(c => charCard(c, s.roster[c.id])).join('')}</div>`;
}

const chip = (k, v) => matChip(k, v, state().resources[k] || 0);
const eqStats = e => Object.entries({ ...e.base, ...e.affix })
  .map(([k, v]) => `${{ atk: '攻击', hp: '生命', def: '防御', spd: '速度', crit: '暴击' }[k] || k}+${v}`).join(' · ');

export function charDetailView(s, app) {
  const id = app.charId;
  const def = CHAR_BY_ID[id], u = s.roster[id];
  if (!def || !u) return '<div class="panel">尚未获得该器者</div>';
  const st = effectiveStats(id), cap = levelCapOf(u), skills = getSkills(def, u);
  const tab = app.detailTab || '养成';
  const inTeam = s.team.includes(id);
  const expNeed = xpToNext(u.level);
  const expPct = u.level >= cap ? 100 : Math.min(100, Math.round(u.xp / expNeed * 100));
  const tabs = ['养成', '技能', '深造', '致知', '感应', '装备', '档案'];
  let body = '';
  if (tab === '养成') {
    const ac = 5 + u.breakthrough * 5, cc = 2 + u.breakthrough * 2, coin = 1000 + u.breakthrough * 1500;
    body = `<div class="grow-card">
      <div class="grow-head"><span>等级突破</span><span class="gold-txt">Lv.${u.level} / ${cap}</span></div>
      <div class="progress"><div class="progress-fill" style="width:${expPct}%"></div></div>
      <div class="sub" style="margin:4px 0 8px">经验 ${u.xp} / ${expNeed} · 每 10 级获得 1 点深造点</div>
      <div class="btn-row">
        <button class="btn sm gold" data-act="lvl-up" data-id="${id}" ${u.level >= cap ? 'disabled' : ''}>升 1 级（${Math.ceil(expNeed / 100)}教材）</button>
        <button class="btn sm" data-act="lvl-max" data-id="${id}" ${u.level >= cap ? 'disabled' : ''}>一键升级</button>
      </div>
    </div>
    <div class="grow-card">
      <div class="grow-head"><span>职业考核 · 突破 ${u.breakthrough}/3</span><span class="gold-txt">${u.breakthrough >= 3 ? '已满阶' : `解锁 Lv.${LEVEL_CAP[u.breakthrough + 1]}`}</span></div>
      <div class="pip-row">${LEVEL_CAP.map((c, i) => `<span class="step-pip ${i <= u.breakthrough ? 'on' : ''}">${c}</span>`).join('')}</div>
      <div class="mat-row">${chip('assess', ac)}${chip(def.cls, cc)}${chip('coin', coin)}</div>
      <button class="btn sm gold" style="width:100%;margin-top:8px" data-act="breakthrough" data-id="${id}" ${u.breakthrough >= 3 ? 'disabled' : ''}>${u.breakthrough >= 3 ? '考核已满' : '进行考核突破'}</button>
    </div>`;
  } else if (tab === '技能') {
    body = skills.map((sk, i) => `<div class="skill-card">
      <div class="skill-head"><span class="skill-idx">${['常击', '职业', '绝技'][i]}</span><b>${sk.name}</b>
        <span class="skill-lv">Lv.${u.skillLevels[i]}</span></div>
      <div class="skill-tags"><span class="mini-tag">射程 ${sk.range}</span><span class="mini-tag">${sk.dmgType}</span>
        ${sk.cd ? `<span class="mini-tag">冷却 ${sk.cd}</span>` : ''}${sk.energy ? `<span class="mini-tag">能量 ${sk.energy}</span>` : ''}
        <span class="mini-tag">${({ single: '单体', cross: '十字', square: '范围', line: '贯穿', self: '自身', allAllies: '全队', tile: '部署' })[sk.shape]}</span></div>
      <div class="sub" style="margin:5px 0">${sk.desc}</div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div class="pip-row">${Array.from({ length: 5 }, (_, k) => `<span class="dot-pip ${k < u.skillLevels[i] ? 'on' : ''}"></span>`).join('')}</div>
        <button class="btn sm" data-act="skill-up" data-id="${id}" data-idx="${i}" ${u.skillLevels[i] >= 5 ? 'disabled' : ''}>升级</button></div>
    </div>`).join('');
  } else if (tab === '深造') {
    const list = SCHOOLS[def.cls] || [];
    body = `<div class="grow-card"><div class="grow-head"><span>深造学派</span><span class="gold-txt">可用深造点 ${talentPoints(u)}</span></div>
      <div class="sub" style="margin-bottom:8px">学派可随时切换（切换会重置节点），每升 10 级得 1 点。</div>
      ${list.map(sc => `<div class="school-card ${u.school === sc.id ? 'sel' : ''}" data-act="school" data-id="${id}" data-school="${sc.id}">
        <b>${sc.name}</b><span class="sub">${sc.desc}</span></div>`).join('')}
    </div>
    <div class="grow-card"><div class="grow-head"><span>衍生扇区</span><span>${u.talents.length}/7</span></div>
      <div class="talent-chain">${Array.from({ length: 7 }, (_, k) =>
        `<span class="talent-node ${k < u.talents.length ? 'on' : ''}">${k === 6 ? '✦' : k + 1}</span>`).join('')}</div>
      <div class="sub" style="margin:6px 0">前 6 格每格全属性 +3%，第 7 格 +12%</div>
      <button class="btn sm gold" style="width:100%" data-act="talent" data-id="${id}"
        ${!u.school || talentPoints(u) <= 0 || u.talents.length >= 7 ? 'disabled' : ''}>点亮下一格</button>
    </div>`;
  } else if (tab === '致知') {
    body = `<div class="grow-card"><div class="grow-head"><span>致知阶数</span><span class="gold-txt">${u.zhi} / 6</span></div>
      <div class="pip-row">${Array.from({ length: 6 }, (_, k) => `<span class="zhi-pip ${k < u.zhi ? 'on' : ''}">${k + 1}</span>`).join('')}</div>
      <div class="sub" style="margin:8px 0">每阶全属性 +5%；<b>三致知</b>使职业技能冷却 -1、绝技能量 -1；<b>六致知</b>额外强化绝技倍率。</div>
      <div class="mat-row">${u.duplicates > 0 ? `<span class="mat-chip ok">${ico('crown', { size: 12 })}重复徽章 ${u.duplicates}</span>` : matChip('badge', 1, s.resources.badge)}</div>
      <button class="btn sm gold" style="width:100%;margin-top:8px" data-act="zhi" data-id="${id}" ${u.zhi >= 6 ? 'disabled' : ''}>提升致知</button>
    </div>`;
  } else if (tab === '感应') {
    body = `<div class="grow-card"><div class="grow-head"><span>感应等级</span><span class="gold-txt">${u.affinity} / 10</span></div>
      <div class="pip-row">${Array.from({ length: 10 }, (_, k) => `<span class="heart-pip ${k < u.affinity ? 'on' : ''}">${ico('heart', { size: 15, color: k < u.affinity ? '#d96a43' : '#9b927e' })}</span>`).join('')}</div>
      <div class="sub" style="margin:8px 0">每级攻击 +2%；每 2 级常击技能等级 +1。战斗与派遣均可积累好感经验（${u.affinityXp}）。</div>
      <div class="mat-row">${chip('affinityGift', 1)}</div>
      <button class="btn sm gold" style="width:100%;margin-top:8px" data-act="affinity" data-id="${id}" ${u.affinity >= 10 ? 'disabled' : ''}>奉茶提升感应</button>
    </div>`;
  } else if (tab === '装备') {
    const setInfo = equipSetInfo(u, s);
    const setRows = Object.entries(EQUIP_SET_BONUSES).map(([name, cfg]) => {
      const n = setInfo.counts[name] || 0;
      return `<div class="set-row ${n >= 2 ? 'on' : ''}">
        <span class="set-name" style="color:${cfg.color}">${name} ${n}/4</span>
        <span class="sub">${ico('灵器', { size: 11 })}2件：${cfg[2].desc}${n >= 2 ? ' ✓' : ''}<br>
        ${ico('crown', { size: 11 })}4件：${cfg[4].desc}${n >= 4 ? ' ✓' : ''}</span>
      </div>`;
    }).join('');
    body = `<div class="grow-card"><div class="grow-head"><span>${ico('灵器', { size: 14 })}套装共鸣</span><span class="gold-txt">已激活 ${setInfo.active.length} 档</span></div>
      ${setInfo.active.length ? `<div class="mat-row">${setInfo.active.map(a => `<span class="mat-chip ok">${a.set} ${a.piece}件 · ${a.desc}</span>`).join('')}</div>` : '<div class="sub">穿戴同套 2 / 4 件可激活套装属性。</div>'}
      <div class="set-list">${setRows}</div></div>` + EQUIP_SLOTS.map(slot => {
      const eq = s.inventory.find(e => e.uid === u.equipment[slot]);
      return `<div class="equip-slot">
        <div class="grow-head"><span>${ico('灵器', { size: 14 })}${slot}栏</span>${eq ? `<button class="btn sm" data-act="unequip" data-id="${id}" data-slot="${slot}">卸下</button>` : ''}</div>
        ${eq ? `<div class="equip-name">${eq.rarity} · ${eq.set}${slot} <span class="gold-txt">+${eq.level}</span></div>
          <div class="sub">${eqStats(eq)}</div>
          <button class="btn sm" style="margin-top:6px" data-act="equip-enhance" data-uid="${eq.uid}" ${eq.level >= 10 ? 'disabled' : ''}>强化（${300 + eq.level * 250} 冬谷币）</button>`
          : '<div class="sub">未装备 · 从下方背包选择</div>'}
      </div>`;
    }).join('') + `<div class="grow-card"><div class="grow-head"><span>器物背包</span><span>${s.inventory.length} 件</span></div>
      ${s.inventory.length ? s.inventory.slice(0, 14).map(e => `<div class="row" style="font-size:11px">
        <span>${e.rarity}·${e.set}${e.slot} +${e.level}<br><span class="sub">${eqStats(e)}</span></span>
        <button class="btn sm" data-act="equip" data-id="${id}" data-uid="${e.uid}">装备</button></div>`).join('')
        : '<div class="sub">暂无装备，可通过「演训·装备」或「派遣·工作间」制造。</div>'}</div>`;
  } else {
    body = `<div class="grow-card"><div class="grow-head"><span>器者档案</span><span>#${def.spriteId}</span></div>
      <p class="sub" style="font-size:12px;line-height:1.8">${esc(def.desc)}</p>
      <div class="row"><span>属性谱系</span><span>${def.types.join(' / ')} → <b style="color:${ELEMENT_META[def.element].color}">${def.element}</b></span></div>
      <div class="row"><span>出身地区</span><span>${def.region || '未详'}</span></div>
      <div class="row"><span>职业定位</span><span>${def.cls} · ${def.role}</span></div>
      <div class="row"><span>克制关系</span><span>克制 ${ELEMENT_BEATS[def.element]} · 被 ${Object.keys(ELEMENT_BEATS).find(k => ELEMENT_BEATS[k] === def.element)} 克制</span></div>
    </div>`;
  }
  return `<div class="detail-banner ${def.rarity === '特出' ? 'ssr' : def.rarity === '优良' ? 'sr' : ''}">
    <div class="detail-portrait"><img src="./assets/art/${id}.png" alt="${esc(def.name)}" /></div>
    <div class="detail-meta">
      <div class="detail-name">${esc(def.name)} <span class="detail-lv">Lv.${u.level}</span></div>
      <div class="detail-stars">${'★'.repeat(RARITY[def.rarity].stars)} <span class="sub">${def.rarity}</span></div>
      <div class="tag-row">${clsTag(def.cls)}${elTag(def.element)}<span class="tag tag-rar">${def.role}</span></div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn sm ${inTeam ? 'ghost' : 'gold'}" data-act="toggle-team" data-id="${id}">${inTeam ? '✓ 已上阵 · 移出' : '＋ 编入队伍'}</button>
        <button class="btn sm" data-act="nav" data-screen="team">编队</button>
      </div>
    </div>
  </div>
  <div class="stat-grid">
    <div class="stat-box"><span>${ico('heart', { size: 11 })}生命</span><b>${st.hp}</b></div><div class="stat-box"><span>${ico('轻锐', { size: 11 })}攻击</span><b>${st.atk}</b></div>
    <div class="stat-box"><span>${ico('宿卫', { size: 11 })}防御</span><b>${st.def}</b></div><div class="stat-box"><span>${ico('stamina', { size: 11 })}速度</span><b>${st.spd}</b></div>
    <div class="stat-box"><span>${ico('map', { size: 11 })}行动力</span><b>${st.move}</b></div><div class="stat-box"><span>${ico('远击', { size: 11 })}射程</span><b>${st.range}</b></div>
    <div class="stat-box"><span>${ico('star', { size: 11 })}暴击</span><b>${Math.round(st.crit * 100)}%</b></div><div class="stat-box"><span>${ico('契印', { size: 11 })}致知</span><b>${u.zhi} 阶</b></div>
  </div>
  <div class="tabs detail-tabs">${tabs.map(t => `<div class="tab ${tab === t ? 'active' : ''}" data-act="detail-tab" data-id="${t}">${t}</div>`).join('')}</div>
  ${body}`;
}

export function teamView(s, app) {
  const filter = app.teamFilter || '全部';
  const owned = Object.keys(s.roster).map(id => CHAR_BY_ID[id]).filter(c =>
    (filter === '全部' || c.cls === filter) && !s.team.includes(c.id))
    .sort((a, b) => (s.roster[b.id]?.level || 0) - (s.roster[a.id]?.level || 0));
  const syn = formationSynergy(s.team, s);
  const activeSyn = syn.filter(x => x.active);
  return `<div class="panel team-head">
    <div class="panel-title">出阵编队 <span class="team-count">${s.team.length}/6</span></div>
    <div class="sub">点击「＋」上阵、点击已上阵卡片「×」移出。属性克制：风→林→山→火→风，光↔暗互克。</div>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn sm gold" data-act="auto-team">一键推荐配队</button>
      <button class="btn sm" data-act="nav" data-screen="formation">阵容方案 (${(s.formations || []).length})</button>
    </div>
  </div>
  <div class="section-label">已上阵 <span>${s.team.length} / 6</span></div>
  <div class="team-slots">${Array.from({ length: 6 }, (_, i) => {
    const id = s.team[i];
    if (!id) return `<div class="team-slot empty"><span>＋</span><small>空位 ${i + 1}</small></div>`;
    const c = CHAR_BY_ID[id], u = s.roster[id];
    return `<div class="team-slot ${c.rarity === '特出' ? 'ssr' : ''}">
      <button class="slot-x" data-act="toggle-team" data-id="${id}" title="移出">×</button>
      <img src="./assets/art/${id}.png" alt="${esc(c.name)}" />
      <div class="slot-name">${esc(c.name)}</div>
      <div class="slot-meta">Lv.${u.level} · ${c.cls}</div>
      <span class="slot-el" style="background:${ELEMENT_META[c.element].color}">${ico(c.element, { size: 10, color: '#fff' })}${c.element}</span>
    </div>`;
  }).join('')}</div>
  <div class="panel syn-panel">
    <div class="panel-title">阵容羁绊 <span class="gold-txt">${activeSyn.length}/${syn.length}</span></div>
    <div class="syn-list">${syn.map(x => `<div class="syn-item ${x.active ? 'on' : ''}">
      <span>${x.active ? '✦' : '◇'} ${x.name}</span><span class="sub">${x.desc}</span></div>`).join('')}</div>
  </div>
  <div class="section-label">未上阵器者 <span>${owned.length} 名可用</span></div>
  <div class="tabs">${['全部', ...Object.keys(CLASSES)].map(c => `<div class="tab ${filter === c ? 'active' : ''}" data-act="team-filter" data-id="${c}">${c}</div>`).join('')}</div>
  <div class="char-grid">${owned.map(c => `<div class="char-card">
    <img class="art" src="./assets/art/${c.id}.png" loading="lazy" />
    <div class="nm">${esc(c.name)} <span style="color:var(--gold)">Lv.${s.roster[c.id].level}</span></div>
    <div class="meta">${clsTag(c.cls)}${elTag(c.element)}</div>
    <button class="btn sm gold" style="width:100%;margin-top:4px" data-act="team-add" data-id="${c.id}" ${s.team.length >= 6 ? 'disabled' : ''}>＋ 上阵</button>
  </div>`).join('')}</div>`;
}

export function formationView(s, app) {
  const syn = formationSynergy(s.team, s);
  const saved = s.formations || [];
  const missing = team => team.filter(id => !s.roster[id]).length;
  return `<div class="panel"><div class="panel-title">阵容方案</div>
    <div class="sub">一键套用推荐阵容或保存自己的编队，羁绊在编队页实时计算。</div>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn sm gold" data-act="formation-save">保存当前编队 ${s.team.length}/6</button>
    </div>
  </div>
  <div class="section-label">我的阵容 <span>${saved.length}/6</span></div>
  ${saved.length ? saved.map((f, i) => `<div class="panel formation-card">
    <div class="grow-head"><span>${esc(f.name)}</span><span class="sub">${f.team.length} 人 · 缺 ${missing(f.team)}</span></div>
    <div class="formation-icons">${f.team.map(id => `<img src="./assets/art/${id}.png" title="${CHAR_BY_ID[id]?.name || id}" />`).join('')}</div>
    <div class="btn-row" style="margin-top:6px">
      <button class="btn sm gold" data-act="formation-apply" data-idx="${i}">套用</button>
      <button class="btn sm" data-act="formation-delete" data-idx="${i}">删除</button>
    </div></div>`).join('') : '<div class="panel sub">尚未保存自定义阵容。</div>'}
  <div class="section-label">推荐阵容 <span>6 套</span></div>
  ${RECOMMENDED_FORMATIONS.map((f, i) => `<div class="panel formation-card">
    <div class="grow-head"><span>${esc(f.name)}</span><span class="sub">${missing(f.team) ? `缺 ${missing(f.team)} 名器者` : '已集齐'}</span></div>
    <div class="sub">${esc(f.desc)}</div>
    <div class="formation-icons">${f.team.map(id => `<img src="./assets/art/${id}.png" class="${s.roster[id] ? '' : 'locked'}" title="${CHAR_BY_ID[id]?.name || id}" />`).join('')}</div>
    <div class="sub" style="margin:4px 0">${f.team.map(id => CHAR_BY_ID[id]?.name).join(' · ')}</div>
    <button class="btn sm gold" style="width:100%" data-act="formation-preset" data-idx="${i}">套用此阵容</button>
  </div>`).join('')}`;
}

export function gachaView(s, app) {
  const pool = app.gachaPool || 'up', g = s.gacha;
  return `<img class="banner-img" src="./assets/generated/banner_event/generated.png" onerror="this.style.display='none'" />
    <div class="panel">
      <div class="panel-title">器者招集</div>
      <div class="gacha-pools">
        <div class="pool-tab ${pool === 'up' ? 'active' : ''}" data-act="pool" data-id="up">${ico('crown', { size: 12 })}限定 UP · 裂空座</div>
        <div class="pool-tab ${pool === 'standard' ? 'active' : ''}" data-act="pool" data-id="standard">${ico('灵器', { size: 12 })}常驻招集</div>
        <div class="pool-tab ${pool === 'beginner' ? 'active' : ''}" data-act="pool" data-id="beginner">${ico('chest', { size: 12 })}新手池 ${g.beginnerPulls}/30</div>
      </div>
      <div class="sub">当期 UP：特出「裂空座」 · 70 抽必出特出（当前 ${g.pity}/${GACHA.pity}） · 活动池 ${g.upPity}/${GACHA.upGuarantee} 抽可直接领取当期 UP · 单次 ${GACHA.cost} ${ico('jade', { size: 12 })}或 1 ${ico('ticket', { size: 12 })}</div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn gold" data-act="pull" data-pool="${pool}" data-count="1">招集 ×1</button>
        <button class="btn gold" data-act="pull" data-pool="${pool}" data-count="10">招集 ×10</button>
      </div>
      ${app.lastPulls ? `<div class="pull-grid" style="margin-top:10px">${app.lastPulls.map(c =>
        `<div class="pull-card ${c.rarity === '特出' ? 'ssr' : c.rarity === '优良' ? 'sr' : ''}">
          <img src="./assets/art/${c.id}.png" /><div class="pn">${esc(c.name)}${c.isNew ? ' NEW' : ''}</div></div>`).join('')}</div>` : ''}
    </div>`;
}
