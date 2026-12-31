import characters from '../data/characters.json';
import { CLASSES, CHAPTERS, EVENT_INFO, EQUIP_RARITY, CURRENCIES } from '../data/constants.js';
import { EVENT_STAGES, EVENT_STORY_STAGES, EVENT_SHOP, DISPATCH_TASKS, SHOP_ITEMS, SIGNIN_REWARDS, DAILY_MISSIONS } from '../data/stages.js';
import { state, gameNow, eventDay, eventRemaining, staminaTimer, todayKey } from '../core/state.js';
import { CHAR_BY_ID } from '../core/progression.js';
import { getSkills } from '../battle/battleEngine.js';
import { esc, rewardText, charCard } from './views.js';
import { ico, resPill, matChip, clsTag, elTag } from './icons.js';
import { ACHIEVEMENTS, ACH_CATS, achievementInfo } from '../data/achievements.js';
import { MAILS, mailBadge } from '../data/mail.js';

const timeLeft = ms => {
  if (ms <= 0) return '可领取';
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return `${h}时${m}分`;
};

export function companyView(s, app) {
  const tab = app.companyTab || '办公室';
  let body = '';
  if (tab === '办公室') {
    body = DISPATCH_TASKS.map(t => {
      const d = s.dispatch[t.id];
      const status = !d || d.claimed ? '待派遣' : d.done ? '已完成' : timeLeft(d.endAt - gameNow());
      return `<div class="panel" style="margin-bottom:7px">
        <div class="row"><span><b>${t.name}</b> <span class="sub">${t.hours}小时 · ${t.desc}</span></span>
        <span class="sub">${status}</span></div>
        <div class="sub reward-line">推荐职业：${t.tags.map(x => clsTag(x)).join(' ')}<br>奖励：${rewardText(t.reward)}</div>
        <div class="btn-row" style="margin-top:5px">
          ${!d || d.claimed ? `<button class="btn sm gold" data-act="dispatch-open" data-id="${t.id}">派遣器者</button>`
            : d.done ? `<button class="btn sm gold" data-act="dispatch-claim" data-id="${t.id}">领取奖励</button>`
            : `<button class="btn sm" disabled>进行中：${(d.charIds || []).map(id => CHAR_BY_ID[id]?.name).join('、')}</button>`}
        </div></div>`;
    }).join('');
  } else if (tab === '工作间') {
    body = `<div class="panel"><div class="panel-title">器物制造</div>
      <div class="sub">消耗制造书与冬谷币锻造装备：固定主属性 + 随机附加属性，是物华弥新式装备养成的核心来源。</div>
      <div class="btn-row" style="margin:8px 0">${EQUIP_RARITY.map(r =>
        `<button class="btn sm gold" data-act="craft" data-rarity="${r}">制造 ${r} 级装备（${r === '良' ? 1 : r === '优' ? 2 : 3}书）</button>`).join('')}</div>
      <div class="sub">${ico('craftBook', { size: 12 })}制造书库存：${s.resources.craftBook} · ${ico('灵器', { size: 12 })}背包装备：${s.inventory.length}</div>
      <div style="margin-top:6px">${s.inventory.slice(0, 20).map(e => `<div class="row" style="font-size:11px">
        <span>${e.rarity}·${e.set}${e.slot} +${e.level} ${Object.entries({ ...e.base, ...e.affix }).map(([k, v]) => `${{atk:'攻击',hp:'生命',def:'防御',spd:'速度',crit:'暴击'}[k] || k}+${v}`).join(' ')}</span>
        <button class="btn sm" data-act="equip-enhance" data-uid="${e.uid}">强化</button></div>`).join('')}</div></div>`;
  } else if (tab === '茶室') {
    body = `<div class="panel"><div class="panel-title">茶室与闲趣</div>
      <div class="sub">与器者品茶可提升感应；四子棋每日首胜可得灰珀与岁华笺。</div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn sm gold" data-act="nav" data-screen="connect4">四子棋对弈</button>
        <button class="btn sm" data-act="tea">${ico('affinityGift', { size: 12 })}品茶 · 感应+1（茶罐×1）</button>
      </div></div>`;
  } else if (tab === '顿舍') {
    body = `<div class="panel"><div class="panel-title">顿舍 · 活力溢出</div>
      <div class="sub">每 6 小时积攒 20 点溢出活力，上限 60 点。下次恢复：${s.home.lastRestAt ? timeLeft(Math.max(0, s.home.lastRestAt + 6 * 3600000 - gameNow())) : '立即开始计时'}</div>
      <div class="btn-row" style="margin-top:8px"><button class="btn gold" data-act="home-claim" data-key="rest">${ico('stamina', { size: 13 })}领取溢出活力（${s.home.restReady || 0}×20）</button></div></div>`;
  } else {
    body = `<div class="panel"><div class="panel-title">博览厅</div>
      <div class="sub">器者值守期间按真实时间产出冬谷币（600 / 小时）。</div>
      <div class="btn-row" style="margin-top:8px"><button class="btn gold" data-act="home-claim" data-key="gallery">${ico('coin', { size: 13 })}领取冬谷币 ${s.home.galleryCoins || 0}</button></div></div>`;
  }
  return `<img class="banner-img" src="./assets/generated/home_bg/generated.png" onerror="this.style.display='none'" style="height:84px;margin-bottom:8px" />
    <div class="panel" style="padding:7px"><div class="tabs" style="margin:0">
    ${['办公室', '工作间', '茶室', '顿舍', '博览厅'].map(t => `<div class="tab ${tab === t ? 'active' : ''}" data-act="company-tab" data-id="${t}">${t}</div>`).join('')}
  </div></div>${body}`;
}

export function eventView(s, app) {
  const day = eventDay(), rem = eventRemaining();
  const tab = app.eventTab || '活动关卡';
  const storyOpen = EVENT_STORY_STAGES.filter(x => day >= x.unlockDay);
  const battleOpen = EVENT_STAGES.filter(x => day >= x.unlockDay);
  let body = '';
  if (tab === '活动关卡') {
    body = `<div class="panel"><div class="panel-title">剧情关卡（按天开放）</div>
      ${storyOpen.map(st => `<div class="stage-item" data-act="battle" data-stage="${st.id}">
        <div class="st-ico">${ico('book', { size: 18, color: '#c9a45c' })}</div><div class="sn">${st.name}<span class="sd"> · 第${st.unlockDay}天解锁</span></div>
        <div class="sr">免费</div></div>`).join('')}
      ${storyOpen.length < 3 ? `<div class="sub">后续剧情将于第 ${EVENT_STORY_STAGES[storyOpen.length].unlockDay} 天开放</div>` : ''}
    </div>
    <div class="panel"><div class="panel-title">三档挑战 · 对质 / 辩论 / 审判</div>
      <div class="sub">对质效率最高（1 活力 ≈ 35 岁华笺），弱点职业对应关卡可获额外伤害加成。审判难度需手动控阵、抱团推进。</div>
      ${battleOpen.map(st => `<div class="stage-item" data-act="battle" data-stage="${st.id}">
        <div class="st-ico">${ico('battle', { size: 18, color: '#c9a45c' })}</div><div class="sn">${st.name}<span class="sd"> · ${st.desc}</span></div>
        <div class="sr">${ico('stamina', { size: 12 })}${st.stamina}</div></div>`).join('')}
      ${battleOpen.length < 9 ? `<div class="sub">更高难度将于活动第 ${EVENT_STAGES.find(x => x.unlockDay > day)?.unlockDay || '—'} 天逐步开放</div>` : ''}
    </div>`;
  } else if (tab === '活动商店') {
    body = `<div class="panel"><div class="panel-title">活动商店 · ${ico('eventCoin', { size: 14 })}${s.resources.eventCoin || 0}</div>
      ${EVENT_SHOP.map((it, i) => `<div class="row"><span>${it.name} <span class="sub">${ico('eventCoin', { size: 11 })}${it.cost} · 已兑${s.event.shopBought[i] || 0}/${it.limit}</span></span>
        <button class="btn sm gold" data-act="event-buy" data-idx="${i}">兑换</button></div>`).join('')}</div>`;
  } else {
    body = `<div class="panel"><div class="panel-title">活动日程与闲趣</div>
      <div class="sub">活动时间：共 ${EVENT_INFO.durationDays} 天，当前第 ${day} 天，剩余 ${rem} 天。<br>
      代币「岁华笺」由活动关卡产出，可兑换特出器者「基拉祈」、请调券与养成材料。</div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn sm gold" data-act="nav" data-screen="connect4">岁华四子棋</button>
        <button class="btn sm" data-act="nav" data-screen="signin">活动签到</button>
      </div></div>`;
  }
  return `<div class="hero" style="height:120px"><img src="./assets/generated/banner_event/generated.png" onerror="this.style.display='none'" />
    <div class="hero-title" style="font-size:20px;bottom:24px">${EVENT_INFO.name}</div>
    <div class="hero-sub">${EVENT_INFO.subtitle} · 第 ${day}/${EVENT_INFO.durationDays} 天</div></div>
    <div class="tabs">${['活动关卡', '活动商店', '活动说明'].map(t => `<div class="tab ${tab === t ? 'active' : ''}" data-act="event-tab" data-id="${t}">${t}</div>`).join('')}</div>${body}`;
}

export function shopView(s) {
  return `<div class="panel"><div class="panel-title">易物所</div><div class="sub">使用冬谷币、灰珀、冬菇奖章与彩珀兑换养成资源。</div></div>
    ${SHOP_ITEMS.map(g => `<div class="panel"><div class="panel-title">${g.market}</div>
      ${g.items.map((it, i) => `<div class="row"><span>${it.name} <span class="sub">${Object.entries(it.cost).map(([k, v]) => `${ico(CURRENCIES[k]?.icon || k, { size: 11 })}${CURRENCIES[k]?.name || '物资'}×${v}`).join(' ')} · 限${it.limit}</span></span>
      <button class="btn sm gold" data-act="shop-buy" data-market="${g.market}" data-idx="${i}">兑换</button></div>`).join('')}</div>`).join('')}`;
}

export function codexView(s) {
  const owned = Object.keys(s.roster).length;
  return `<div class="panel"><div class="panel-title">灵兽图鉴 ${owned}/48</div>
    <div class="sub">未获得的器者也可查阅图鉴信息（档案变暗）。收集 24 / 36 / 48 名器者可领取图鉴奖励。</div>
    <div class="btn-row" style="margin-top:6px">
      ${[[24, 5], [36, 10], [48, 20]].map(([n, t]) =>
        `<button class="btn sm ${owned >= n && !s.codexClaimed?.[n] ? 'gold' : ''}" data-act="codex-reward" data-n="${n}" ${owned < n || s.codexClaimed?.[n] ? 'disabled' : ''}>${n}名 · ${ico('ticket', { size: 12 })}×${t}</button>`).join('')}
    </div></div>
    <div class="char-grid">${characters.map(c => charCard(c, s.roster[c.id])).join('')}</div>`;
}

export function signinView(s) {
  const today = todayKey(gameNow());
  const done = s.signin.lastDate === today;
  return `<img class="banner-img" src="./assets/generated/banner_checkin/generated.png" onerror="this.style.display='none'" style="margin-bottom:8px" />
    <div class="panel"><div class="panel-title">岁华签到 · 14 日</div>
    <div class="sub">按真实日期每日可签到一次；第 7 / 14 日赠送特出器者。当前累计第 ${s.signin.day} 日。</div>
    <div class="btn-row" style="margin:8px 0"><button class="btn gold" data-act="signin" ${done ? 'disabled' : ''}>${done ? '今日已签到' : '立即签到'}</button></div>
    <div class="char-grid" style="grid-template-columns:repeat(4,1fr)">${SIGNIN_REWARDS.map((r, i) =>
      `<div class="char-card" style="${s.signin.day >= r.day ? 'border-color:var(--gold);box-shadow:0 0 8px var(--gold)' : ''}">
        <div style="font-size:11px;color:var(--teal);font-weight:700">第${r.day}日</div>
        <div class="sub" style="font-size:9px;min-height:32px">${rewardText(r)}</div>
      </div>`).join('')}</div></div>`;
}

export function missionsView(s) {
  return `<div class="panel"><div class="panel-title">收藏家等级 Lv.${s.collectorLevel}</div>
    <div class="sub">经验 ${s.collectorExp} / ${100 + s.collectorLevel * 60} · 升级自动补充活力</div></div>
    <div class="panel"><div class="panel-title">每日任务（04:00 刷新）</div>
      ${DAILY_MISSIONS.map(m => `<div class="row"><span>${m.name} <span class="sub">(${s.dailies.progress[m.id] || 0}/${m.target}) · ${rewardText(m.reward)}</span></span>
        <button class="btn sm ${s.dailies.claimed[m.id] ? '' : 'gold'}" data-act="mission-claim" data-id="${m.id}" ${s.dailies.claimed[m.id] || (s.dailies.progress[m.id] || 0) < m.target ? 'disabled' : ''}>${s.dailies.claimed[m.id] ? '已领' : '领取'}</button></div>`).join('')}</div>
    <div class="panel"><div class="panel-title">战斗与招集统计</div>
      <div class="sub">胜利 ${s.stats.battlesWon} · 失败 ${s.stats.battlesLost} · 招集 ${s.gacha.totalPulls} 次 · 绝技释放 ${s.stats.ultUsed} 次</div></div>`;
}

export function settingsView(s, app) {
  return `<div class="panel"><div class="panel-title">设置</div>
    <div class="row"><span>收藏家名号</span><button class="btn sm" data-act="rename">${esc(s.collectorName)} ✎</button></div>
    <div class="row"><span>战斗倍速</span><button class="btn sm" data-act="speed">${s.settings.speed}×</button></div>
    <div class="row"><span>自动战斗</span><button class="btn sm" data-act="auto-toggle">${s.settings.auto ? '开' : '关'}</button></div>
    <div class="row"><span>音效与战斗特效音</span><button class="btn sm" data-act="sfx-toggle">${s.settings.sfx === false ? '关' : '开'}</button></div>
    <div class="row"><span>存档方式</span><span class="sub">本地自动存档 · 支持导入导出</span></div>
    <div class="btn-row" style="margin-top:8px">
      <button class="btn sm" data-act="export">导出存档码</button>
      <button class="btn sm" data-act="import">导入存档码</button>
      <button class="btn sm" data-act="tutorial-restart">重看新手引导</button>
    </div></div>
    <div class="panel"><div class="panel-title">关于</div>
      <div class="sub">灵契·物华新章 v1.0.0 · 基于 Agent Sprite Forge 与 spirit-beasts 开源素材制作，非商用学习项目。</div>
      <div style="text-align:center;margin-top:10px;color:var(--gold);font-size:11px;cursor:pointer" data-act="version-tap" title="连点 5 次打开开发者面板">版本号 v1.0.0 · 连点 5 次</div>
      <div class="sub" style="text-align:center;margin-top:4px">开发者计数：${app.versionTaps}/5</div></div>`;
}

export function battleCmdView(b, app) {
  const u = b.units.find(x => x.uid === b.activeUid);
  const def = u ? CHAR_BY_ID[u.charId] : null;
  const skills = u ? getSkills(def, u) : [];
  const canAct = u && u.side === 'ally' && !b.result;
  const skIcon = i => i === 0 ? '轻锐' : i === 1 ? (def?.cls || '灵器') : 'crown';
  const skillBtns = skills.map((sk, i) => {
    const ok = canAct && !u.acted && u.cooldowns[i] === 0 && u.energy >= sk.energy;
    return `<div class="cmd-btn ${app.skillIdx === i ? 'sel' : ''}" data-act="skill" data-idx="${i}" style="${ok ? '' : 'opacity:.5'}">
      <div class="cb-n">${ico(skIcon(i), { size: 12, color: app.skillIdx === i ? '#1c312b' : '#1c433a' })}${sk.name}</div>
      <div class="cb-d">${i === 0 ? '常击' : i === 1 ? `冷却${sk.cd}` : `能量${sk.energy}`} · 射程${sk.range}</div></div>`;
  }).join('');
  return `<div class="battle-cmd">
    <div class="cmd-active"><span>${u ? `${def.name} Lv.${u.level} · HP ${u.hp}/${u.maxHp} · 能量 ${u.energy}/3` : '行动条推进中…'}</span>
      <span>第 ${b.turn} 回合${b.turnLimit ? `/${b.turnLimit}` : ''}</span></div>
    <div class="cmd-row" style="margin-top:5px">${skillBtns}</div>
    <div class="cmd-row">
      <button class="btn sm" data-act="wait" ${canAct ? '' : 'disabled'}>待机</button>
      <button class="btn sm" data-act="undo" ${b.history.length ? '' : 'disabled'}>悔棋 ${b.history.length}/${b.maxUndo}</button>
      <button class="btn sm ${b.auto ? 'gold' : ''}" data-act="auto">${b.auto ? '自动 ON' : '自动'}</button>
      <button class="btn sm" data-act="speed">${b.speed}×</button>
      <button class="btn sm" data-act="retreat">撤退</button>
    </div>
    <div class="skill-desc">${skills[app.skillIdx]?.desc || ''} ${b.lawMod.atk ? ` · ${b.stage.law}` : ''}</div>
  </div>`;
}

export function devPanelView(s) {
  return `<div class="dev-panel">
    <h3>开发者验收面板（隐藏）</h3>
    <div class="sub" style="color:#b9c9c0;margin-bottom:10px">仅用于快速验收真实节奏下的全部内容，正常游玩不会触发。所有操作立即写入本地存档。</div>
    <div class="dev-grid">
      <button class="btn sm gold" data-act="dev-res">全资源 +9999</button>
      <button class="btn sm gold" data-act="dev-allchars">解锁全部 48 器者</button>
      <button class="btn sm" data-act="dev-stamina">活力回满</button>
      <button class="btn sm" data-act="dev-day">时间 +1 天</button>
      <button class="btn sm" data-act="dev-week">时间 +7 天</button>
      <button class="btn sm" data-act="dev-clear">解锁全部关卡</button>
      <button class="btn sm" data-act="dev-eventcoin">岁华笺 +5000</button>
      <button class="btn sm" data-act="dev-reset">重置存档</button>
    </div>
    <div class="sub" style="color:#b9c9c0;margin-top:12px">当前模拟时间：${new Date(gameNow()).toLocaleString('zh-CN')} · 体力恢复倒计时 ${staminaTimer()}</div>
    <div class="btn-row" style="margin-top:10px"><button class="btn gold" data-act="close">返回游戏</button></div>
  </div>`;
}

export function achievementsView(s, app) {
  const cat = app.achCat || '全部';
  const list = ACHIEVEMENTS.map(a => achievementInfo(a, s));
  const done = list.filter(x => x.done).length;
  const claimed = list.filter(x => x.claimed).length;
  const shown = cat === '全部' ? list : list.filter(x => x.cat === cat);
  return `<div class="panel"><div class="panel-title">馆藏成就 <span class="gold-txt">${claimed}/${ACHIEVEMENTS.length}</span></div>
    <div class="sub">达成条件后在此领取奖励 · 已达成 ${done} 项，待领取 ${done - claimed} 项</div>
    <div class="progress" style="margin-top:6px"><div class="progress-fill" style="width:${Math.round(claimed / ACHIEVEMENTS.length * 100)}%"></div></div>
  </div>
  <div class="tabs">${ACH_CATS.map(c => `<div class="tab ${cat === c ? 'active' : ''}" data-act="ach-cat" data-id="${c}">${c}</div>`).join('')}</div>
  ${shown.map(a => `<div class="panel ach-item ${a.claimed ? 'claimed' : a.done ? 'ready' : ''}">
    <div class="grow-head"><span>${ico(a.claimed ? 'trophy' : 'medal', { size: 14 })}${esc(a.name)}</span>
      <span class="sub">${a.cat}</span></div>
    <div class="sub">${esc(a.desc)}</div>
    <div class="row" style="margin-top:4px"><span class="reward-line">${rewardText(a.reward)}</span>
      <button class="btn sm ${a.done && !a.claimed ? 'gold' : ''}" data-act="ach-claim" data-id="${a.id}"
        ${a.done && !a.claimed ? '' : 'disabled'}>${a.claimed ? '已领取' : a.done ? '领取奖励' : '未达成'}</button></div>
  </div>`).join('')}`;
}

export function mailView(s) {
  const infinite = !!s.settings?.infiniteRes;
  const mails = s.mails || { read: {}, claimed: {} };
  return `<div class="mail-hero">
    <img src="./assets/repo/strawberry_bear.png" alt="草莓熊" />
    <div><div class="mail-hero-title">草莓熊的邮件</div>
      <div class="mail-hero-sub">「嘿，收藏家！信箱里给你留了点好东西～」</div></div>
  </div>
  <div class="panel ${infinite ? 'infinite-on' : ''}">
    <div class="grow-head"><span>${ico('gem', { size: 14 })}无限补给状态</span>
      <span class="gold-txt">${infinite ? '已开启 · 货币与活力不扣减' : '未开启 · 真实手游节奏'}</span></div>
    <div class="sub">开启后，抽卡、升级、考核突破、装备强化、扫荡、商店兑换均不消耗货币与活力；可随时关闭回归真实节奏。</div>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn sm ${infinite ? '' : 'gold'}" data-act="mail-infinite-toggle">${infinite ? '关闭无限补给' : '开启无限补给'}</button>
      <button class="btn sm" data-act="mail-fill-stamina">${ico('stamina', { size: 12 })}补满活力</button>
    </div>
  </div>
  ${MAILS.map(m => `<div class="panel mail-card ${mails.read[m.id] ? '' : 'unread'}">
    <div class="mail-head"><img src="${m.avatar}" alt="${esc(m.from)}" />
      <div><b>${esc(m.from)}</b><span class="sub"> · ${esc(m.date)}</span>
        <div class="mail-title">${esc(m.title)} ${mails.read[m.id] ? '' : '<span class="mail-dot">NEW</span>'}</div></div>
    </div>
    <div class="mail-body">${esc(m.body).replace(/\n/g, '<br>')}</div>
    <div class="mail-attach"><span class="sub">附件：</span><span class="reward-line">${rewardText(m.reward)}</span></div>
    <div class="btn-row" style="margin-top:7px">
      <button class="btn sm ${mails.claimed[m.id] ? '' : 'gold'}" data-act="mail-claim" data-id="${m.id}"
        ${mails.claimed[m.id] ? 'disabled' : ''}>${mails.claimed[m.id] ? '已领取' : m.infinite ? '领取并开启无限补给' : '领取附件'}</button>
    </div>
  </div>`).join('')}`;
}
