import Phaser from 'phaser';
import characters from '../data/characters.json';
import { CHAPTERS, EVENT_INFO, EQUIP_RARITY, STAMINA_MAX } from '../data/constants.js';
import { STAGE_BY_ID, MAIN_STAGES, TRAINING_STAGES, SIGNIN_REWARDS } from '../data/stages.js';
import { state, load, save, resetState, syncTime, addRes, spendRes, chargeRes, isInfinite, gameNow, exportSave, importSave, grantCharacter, pushLog } from '../core/state.js';
import { effectiveStats, levelUp, levelUpMax, breakthrough, upgradeSkill, setSchool, addTalent, affinityUp, zhiUp, equipItem, unequip, enhanceEquip, makeEquipment } from '../core/progression.js';
import { applyRewards, pullGacha, claimSignin, bumpDaily, claimDaily, startDispatch, claimDispatch, buyShopItem, buyEventShopItem, claimHome, sweepStage } from '../core/economy.js';
import { createBattle, advanceTurn, undo, waitUnit, canUseSkill, activeUnit, timeline, getSkills, autoAct } from '../battle/battleEngine.js';
import { BattleScene } from '../battle/BattleScene.js';
import { topbar, bottomNav, homeView, mainView, trainingView, trialsView, rosterView, charDetailView, teamView, formationView, gachaView, RECOMMENDED_FORMATIONS, esc, rewardText } from './views.js';
import { companyView, eventView, shopView, codexView, signinView, missionsView, settingsView, battleCmdView, devPanelView, achievementsView, mailView } from './views2.js';
import { chapterMapView } from './mapView.js';
import { ACHIEVEMENTS, achievementInfo } from '../data/achievements.js';
import { audio } from '../core/audio.js';
import { storyLines, TUTORIAL_STEPS } from '../data/story.js';
import { MAILS } from '../data/mail.js';
import { DialoguePlayer, tutorialHTML } from './story.js';

const $ = id => document.getElementById(id);
let toastTimer = null, toastUntil = 0, toastMsg = '';

export class App {
  constructor() {
    load();
    this.screen = 'home';
    this.mainChapter = 1;
    this.trainingTab = '培养';
    this.rosterCls = '全部';
    this.detailTab = '养成';
    this.charId = 'pikachu';
    this.gachaPool = 'up';
    this.companyTab = '办公室';
    this.eventTab = '活动关卡';
    this.versionTaps = 0;
    this.achCat = '全部';
    this.mapMode = 'map';
    this.skillIdx = 0;
    this.battle = null;
    this.phaser = null;
    this.dialogue = null;
    this.tutorialStep = state().tutorialDone ? -1 : 0;
    $('app').addEventListener('click', e => this.onClick(e));
    this.render();
  }

  toast(msg) {
    let el = $('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; $('app').appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    toastMsg = msg; toastUntil = Date.now() + 2200;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast')?.classList.remove('show'); }, 2200);
  }

  nav(screen) {
    if (this.battle) this.closeBattle();
    this.screen = screen;
    if (screen === 'mail') {
      const s = state();
      s.mails = s.mails || { read: {}, claimed: {} };
      for (const m of MAILS) s.mails.read[m.id] = true;
      save();
    }
    this.render();
  }

  render() {
    const s = state();
    syncTime();
    if (this.devOpen) {
      $('app').innerHTML = devPanelView(s);
      return;
    }
    $('app').innerHTML = `${topbar(s)}<div class="screen" id="screen">${this.view()}</div>${bottomNav(this.screen)}<div id="toast"></div><div id="modal-root"></div>${tutorialHTML(this.tutorialStep)}`;
    // 重绘后保留尚未消失的 Toast 提示
    if (toastMsg && toastUntil > Date.now()) {
      const t = $('toast');
      if (t) { t.textContent = toastMsg; t.classList.add('show'); }
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { $('toast')?.classList.remove('show'); }, toastUntil - Date.now());
    }
  }

  view() {
    const s = state();
    switch (this.screen) {
      case 'home': return homeView(s, this);
      case 'main': return this.mapMode === 'list' ? mainView(s, this) : chapterMapView(s, this);
      case 'achievements': return achievementsView(s, this);
      case 'mail': return mailView(s);
      case 'training': return trainingView(s, this);
      case 'trials': return trialsView(s, this);
      case 'roster': return rosterView(s, this);
      case 'char': return charDetailView(s, this);
      case 'team': return teamView(s, this);
      case 'formation': return formationView(s, this);
      case 'gacha': return gachaView(s, this);
      case 'company': return companyView(s, this);
      case 'event': return eventView(s, this);
      case 'shop': return shopView(s);
      case 'codex': return codexView(s);
      case 'signin': return signinView(s);
      case 'missions': return missionsView(s);
      case 'settings': return settingsView(s, this);
      case 'connect4': return this.connect4View();
      default: return homeView(s, this);
    }
  }

  modal(html) {
    let root = $('modal-root');
    if (!root) { root = document.createElement('div'); root.id = 'modal-root'; $('app').appendChild(root); }
    root.innerHTML = `<div class="modal-mask" data-act="modal-close"><div class="modal" data-stop="1">${html}</div></div>`;
  }
  closeModal() { const r = $('modal-root'); if (r) r.innerHTML = ''; }

  onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'modal-close' && e.target.closest('[data-stop]')) return;
    audio.play('click', { throttle: 30 });
    this.handle(act, el.dataset, e);
  }

  handle(act, d) {
    const s = state();
    switch (act) {
      case 'nav': this.nav(d.screen); return;
      case 'modal-close': this.closeModal(); return;
      case 'close': this.closeModal(); if (this.devOpen) { this.devOpen = false; this.render(); } return;
      case 'chapter': this.mainChapter = +d.id; this.render(); return;
      case 'map-toggle': this.mapMode = this.mapMode === 'map' ? 'list' : 'map'; this.render(); return;
      case 'ach-cat': this.achCat = d.id; this.render(); return;
      case 'mail-claim': {
        const m = MAILS.find(x => x.id === d.id);
        if (!m) return;
        s.mails = s.mails || { read: {}, claimed: {} };
        if (s.mails.claimed[m.id]) return;
        s.mails.claimed[m.id] = true;
        s.mails.read[m.id] = true;
        applyRewards(m.reward);
        if (m.infinite) { s.settings.infiniteRes = true; s.resources.stamina = STAMINA_MAX; }
        save();
        audio.play(m.infinite ? 'ssr' : 'reward');
        this.toast(m.infinite ? '草莓熊的无限补给已开启！货币与活力不再扣减' : '已领取草莓熊的见面礼');
        this.render(); return;
      }
      case 'mail-infinite-toggle': {
        s.settings.infiniteRes = !s.settings.infiniteRes;
        save();
        this.toast(s.settings.infiniteRes ? '无限补给已开启' : '无限补给已关闭，恢复真实节奏');
        this.render(); return;
      }
      case 'mail-fill-stamina': {
        const add = Math.max(0, STAMINA_MAX - (s.resources.stamina || 0));
        if (add > 0) addRes('stamina', add);
        this.toast(`活力已补满 +${add}`);
        this.render(); return;
      }
      case 'ach-claim': {
        const a = ACHIEVEMENTS.find(x => x.id === d.id);
        if (!a) return;
        const info = achievementInfo(a, s);
        if (!info.done || info.claimed) return;
        s.achievements = s.achievements || {};
        s.achievements[a.id] = gameNow();
        const got = applyRewards(a.reward);
        audio.play('reward');
        this.toast(`成就达成「${a.name}」：${got.join('、')}`);
        this.render(); return;
      }
      case 'training-tab': this.trainingTab = d.id; this.render(); return;
      case 'roster-cls': this.rosterCls = d.id; this.render(); return;
      case 'team-filter': this.teamFilter = d.id; this.render(); return;
      case 'detail-tab': this.detailTab = d.id; this.render(); return;
      case 'company-tab': this.companyTab = d.id; this.render(); return;
      case 'event-tab': this.eventTab = d.id; this.render(); return;
      case 'pool': this.gachaPool = d.id; this.render(); return;
      case 'char':
        if (!s.roster[d.id]) { this.toast('尚未获得该器者，可在招集或活动中获取'); return; }
        this.charId = d.id; this.detailTab = '养成'; this.screen = 'char'; this.render(); return;

      // ---------- 养成 ----------
      case 'lvl-up': this.toast(levelUp(d.id, 1).msg); this.render(); return;
      case 'lvl-max': this.toast(`提升了 ${levelUpMax(d.id)} 级`); this.render(); return;
      case 'breakthrough': this.toast(breakthrough(d.id).msg); this.render(); return;
      case 'skill-up': this.toast(upgradeSkill(d.id, +d.idx).msg); this.render(); return;
      case 'school': setSchool(d.id, d.school); this.toast('已切换深造学派并重置节点'); this.render(); return;
      case 'talent': this.toast(addTalent(d.id) ? '点亮 1 个深造节点' : '深造点不足'); this.render(); return;
      case 'zhi': this.toast(zhiUp(d.id).msg); this.render(); return;
      case 'affinity': this.toast(affinityUp(d.id).msg); this.render(); return;
      case 'equip': this.toast(equipItem(d.id, d.uid) ? '装备成功' : '装备失败'); this.render(); return;
      case 'unequip': unequip(d.id, d.slot); this.render(); return;
      case 'equip-enhance': this.toast(enhanceEquip(d.uid).msg); this.render(); return;
      case 'toggle-team': {
        const i = s.team.indexOf(d.id);
        if (i >= 0) { if (s.team.length <= 1) { this.toast('至少保留 1 名器者'); return; } s.team.splice(i, 1); }
        else { if (s.team.length >= 6) { this.toast('队伍已满 6 人'); return; } s.team.push(d.id); }
        save(); this.render(); return;
      }
      case 'team-add': {
        if (s.team.includes(d.id)) return;
        if (s.team.length >= 6) { this.toast('上阵已满 6 人，请先移出一名器者'); return; }
        s.team.push(d.id); save(); this.render(); return;
      }
      case 'auto-team': {
        const ideal = RECOMMENDED_FORMATIONS[0].team;
        s.team = ideal.filter(id => s.roster[id]).slice(0, 6);
        for (const id of Object.keys(s.roster)) if (s.team.length < 6 && !s.team.includes(id)) s.team.push(id);
        save(); this.toast('已套用「开荒均衡」推荐阵容'); this.render(); return;
      }
      case 'formation-save': {
        s.formations = s.formations || [];
        if (s.formations.length >= 6) { this.toast('自定义阵容已达上限 6 套'); return; }
        const name = prompt('为这套阵容命名', `我的阵容 ${s.formations.length + 1}`);
        if (!name || !name.trim()) return;
        s.formations.push({ name: name.trim().slice(0, 14), team: [...s.team], createdAt: gameNow() });
        save(); this.toast('阵容已保存'); this.render(); return;
      }
      case 'formation-apply': {
        const f = (s.formations || [])[+d.idx];
        if (!f) return;
        const valid = f.team.filter(id => s.roster[id]);
        if (!valid.length) { this.toast('该阵容的器者尚未获得'); return; }
        s.team = [...valid]; save(); this.toast(`已套用「${f.name}」`); this.render(); return;
      }
      case 'formation-delete': {
        if (!s.formations || !s.formations[+d.idx]) return;
        s.formations.splice(+d.idx, 1); save(); this.toast('已删除阵容'); this.render(); return;
      }
      case 'formation-preset': {
        const f = RECOMMENDED_FORMATIONS[+d.idx];
        if (!f) return;
        const valid = f.team.filter(id => s.roster[id]);
        if (!valid.length) { this.toast('该阵容的器者尚未获得，可先去招集'); return; }
        s.team = [...valid]; save();
        this.toast(`已套用「${f.name}」${valid.length < 6 ? `（暂上阵已拥有的 ${valid.length} 名）` : ''}`);
        this.render(); return;
      }

      // ---------- 扫荡 ----------
      case 'sweep': {
        const st = STAGE_BY_ID[d.stage];
        if (!st) return;
        this.modal(`<h3>扫荡 · ${esc(st.name)}</h3>
          <div class="sub">每次消耗 ${ico('stamina', { size: 12 })}${st.stamina}，可重复获得：<div class="reward-line" style="margin-top:5px">${rewardText(st.repeatReward || {})}</div></div>
          <div class="btn-row" style="margin-top:10px">
            ${[1, 3, 5].map(n => `<button class="btn sm ${n === 3 ? 'gold' : ''}" data-act="sweep-do" data-stage="${st.id}" data-times="${n}">扫荡 ×${n}（${st.stamina * n} 活力）</button>`).join('')}
          </div>`);
        return;
      }
      case 'sweep-do': {
        const r = sweepStage(d.stage, +d.times);
        this.closeModal();
        if (!r.ok) { this.toast(r.msg); return; }
        audio.play('reward');
        this.toast(`扫荡完成：${r.got.join('、')}`);
        this.render(); return;
      }
      case 'sweep-group': {
        const list = TRAINING_STAGES.filter(x => x.group === d.group && s.cleared[x.id]);
        if (!list.length) { this.toast('本组尚无已通关关卡'); return; }
        const got = [], rwAll = {};
        for (const st of list) {
          const r = sweepStage(st.id, 3);
          if (!r.ok) { this.toast(`${st.name}：${r.msg}`); break; }
          got.push(...r.got);
          for (const [k, v] of Object.entries(r.rewardObj || {})) rwAll[k] = (rwAll[k] || 0) + v;
        }
        audio.play('reward');
        this.toast(`一键扫荡 ${list.length} 关完成`);
        this.render(); return;
      }

      // ---------- 战斗 ----------
      case 'battle': this.openBattle(d.stage); return;
      case 'battle-begin':
        if (this.dialogue) { this.dialogue.finish(); return; }
        this.startBattle(STAGE_BY_ID[d.stage]); return;
      case 'story-next': this.dialogue?.next(); return;
      case 'story-skip': this.dialogue?.finish(); return;
      case 'tutorial-next':
        if (this.tutorialStep >= TUTORIAL_STEPS.length - 1) {
          this.tutorialStep = -1; s.tutorialDone = true; save();
        } else {
          this.tutorialStep++;
          const target = TUTORIAL_STEPS[this.tutorialStep].screen;
          if (target) { this.screen = target; this.charId = this.charId || 'pikachu'; }
        }
        this.render(); return;
      case 'tutorial-prev':
        if (this.tutorialStep > 0) {
          this.tutorialStep--;
          const target = TUTORIAL_STEPS[this.tutorialStep].screen;
          if (target) this.screen = target;
        }
        this.render(); return;
      case 'tutorial-skip':
        this.tutorialStep = -1; s.tutorialDone = true; save(); this.render(); return;
      case 'tutorial-restart':
        this.tutorialStep = 0; this.screen = 'home'; this.render(); return;
      case 'dispatch-pick': {
        s.dispatchPick = s.dispatchPick || [];
        const i = s.dispatchPick.indexOf(d.id);
        if (i >= 0) s.dispatchPick.splice(i, 1); else s.dispatchPick.push(d.id);
        const card = document.querySelector(`[data-act="dispatch-pick"][data-id="${d.id}"]`);
        if (card) card.style.outline = i >= 0 ? 'none' : '2px solid var(--gold-bright)';
        return;
      }
      case 'skill': {
        if (!this.battle) return;
        const u = activeUnit(this.battle);
        if (!u || u.side !== 'ally' || u.acted || u.cooldowns[+d.idx] > 0 || u.energy < getSkills(characters.find(c => c.id === u.charId), u)[+d.idx].energy) {
          this.toast('该技能当前不可使用'); return;
        }
        this.skillIdx = +d.idx;
        this.phaser?.scene.getScene('Battle')?.selectSkill(this.skillIdx);
        this.updateBattleCmd(); return;
      }
      case 'wait': waitUnit(this.battle); return;
      case 'undo': this.toast(undo(this.battle) ? '已悔棋回退一步' : '无可用悔棋'); return;
      case 'auto': this.battle.auto = !this.battle.auto; this.updateBattleCmd();
        if (this.battle.auto && activeUnit(this.battle)?.side === 'ally') autoAct(this.battle);
        return;
      case 'speed':
        if (this.battle) { this.battle.speed = this.battle.speed === 1 ? 2 : this.battle.speed === 2 ? 3 : 1;
          s.settings.speed = this.battle.speed; save(); this.updateBattleCmd(); }
        else { s.settings.speed = s.settings.speed === 1 ? 2 : 1; save(); this.render(); }
        return;
      case 'retreat': this.closeBattle(); this.toast('已撤出战斗'); return;
      case 'result-continue': this.closeModal(); this.closeBattle(); return;

      // ---------- 招集 ----------
      case 'pull': {
        const r = pullGacha(d.pool, +d.count);
        if (!r.ok) { this.toast(r.msg); return; }
        this.lastPulls = r.results;
        this.render();
        const ssrs = r.results.filter(x => x.rarity === '特出');
        audio.play(ssrs.length || r.bonusUp ? 'ssr' : 'pull', { throttle: 100 });
        this.toast(`招集完成${ssrs.length ? ` · 获得特出：${ssrs.map(x => x.name).join('、')}` : ''}${r.bonusUp ? ' · 额外直领裂空座！' : ''}`);
        return;
      }

      // ---------- 派遣公司 ----------
      case 'dispatch-open': s.dispatchPick = []; this.dispatchSelect(d.id); return;
      case 'dispatch-start': {
        const r = startDispatch(d.task, s.dispatchPick || []);
        this.closeModal(); this.toast(r.msg); this.render(); return;
      }
      case 'dispatch-claim': {
        const r = claimDispatch(d.id); if (r.ok) audio.play('reward');
        this.toast(r.ok ? `获得 ${r.got.join('、')}（职业加成 ${Math.round(r.bonus * 100)}%）` : r.msg); this.render(); return;
      }
      case 'craft': {
        const need = { 良: 1, 优: 2, 盈: 3 }[d.rarity];
        if (!isInfinite() && ((s.resources.craftBook || 0) < need || s.resources.coin < 600)) { this.toast('制造书或冬谷币不足'); return; }
        chargeRes('craftBook', need); chargeRes('coin', 600);
        const eq = makeEquipment(d.rarity);
        s.inventory.push(eq); save();
        this.toast(`锻造成功：${eq.rarity}·${eq.set}${eq.slot}`); this.render(); return;
      }
      case 'tea': this.toast(affinityUp(this.charId || 'pikachu').msg); this.render(); return;
      case 'home-claim': {
        const r = claimHome(d.key); this.toast(r.ok ? `获得 ${r.got.join('、')}` : r.msg); this.render(); return;
      }

      // ---------- 活动 / 商店 / 签到 / 任务 ----------
      case 'event-buy': {
        const r = buyEventShopItem(+d.idx); this.toast(r.ok ? `兑换 ${r.got.join('、')}` : r.msg); this.render(); return;
      }
      case 'shop-buy': {
        const r = buyShopItem(d.market, +d.idx); this.toast(r.ok ? `兑换 ${r.got.join('、')}` : r.msg); this.render(); return;
      }
      case 'signin': case 'signin-quick': {
        const r = claimSignin();
        if (r.ok) { audio.play('reward'); this.modal(`<h3>签到成功 · 第 ${r.day} 日</h3><div class="sub">获得：${r.got.join('、')}</div><div class="btn-row" style="margin-top:10px"><button class="btn gold" data-act="modal-close">收下</button></div>`); }
        else this.toast(r.msg);
        this.render(); return;
      }
      case 'mission-claim': {
        const r = claimDaily(d.id); this.toast(r.ok ? `获得 ${r.got.join('、')}` : r.msg); this.render(); return;
      }
      case 'codex-reward': {
        const n = +d.n;
        if (Object.keys(s.roster).length < n) return;
        s.codexClaimed = s.codexClaimed || {};
        if (s.codexClaimed[n]) return;
        s.codexClaimed[n] = true;
        applyRewards({ ticket: n === 24 ? 5 : n === 36 ? 10 : 20 });
        this.toast('领取图鉴奖励！'); this.render(); return;
      }

      // ---------- 四子棋 ----------
      case 'connect4': this.c4 = Array.from({ length: 6 }, () => Array(7).fill(0)); this.c4Turn = 'p'; this.render(); return;
      case 'c4-drop': this.c4Drop(+d.col); return;

      // ---------- 设置 ----------
      case 'rename': {
        const name = prompt('输入收藏家名号', s.collectorName);
        if (name && name.trim()) { s.collectorName = name.trim().slice(0, 12); save(); this.render(); }
        return;
      }
      case 'auto-toggle': s.settings.auto = !s.settings.auto; save(); this.render(); return;
      case 'sfx-toggle': audio.toggle(); this.render(); return;
      case 'export': {
        const code = exportSave();
        this.modal(`<h3>导出存档码</h3><textarea id="save-code" style="width:100%;height:90px;font-size:11px">${code}</textarea>
          <div class="btn-row" style="margin-top:8px"><button class="btn gold" data-act="copy-save">复制存档码</button><button class="btn" data-act="modal-close">关闭</button></div>`);
        return;
      }
      case 'copy-save': {
        const ta = $('save-code'); ta?.select();
        navigator.clipboard?.writeText(ta.value).then(() => this.toast('已复制存档码')).catch(() => this.toast('请手动复制'));
        return;
      }
      case 'import': {
        this.modal(`<h3>导入存档码</h3><textarea id="save-code" style="width:100%;height:90px;font-size:11px" placeholder="粘贴 LQ1: 开头的存档码"></textarea>
          <div class="btn-row" style="margin-top:8px"><button class="btn gold" data-act="import-do">导入并覆盖</button><button class="btn" data-act="modal-close">取消</button></div>`);
        return;
      }
      case 'import-do': {
        const ok = importSave($('save-code')?.value);
        this.closeModal(); this.toast(ok ? '存档导入成功' : '存档码无效'); if (ok) this.render(); return;
      }
      case 'version-tap': {
        this.versionTaps++;
        if (this.versionTaps >= 5) { this.versionTaps = 0; this.devOpen = true; this.render(); }
        else this.toast(`再点 ${5 - this.versionTaps} 次开启开发者面板`);
        return;
      }

      // ---------- 开发者面板 ----------
      case 'dev-res': for (const k of ['coin', 'jade', 'gem', 'ticket', 'exp', 'assess', 'badge', 'affinityGift', 'craftBook', 'medal', '宿卫', '轻锐', '远击', '构术', '战略']) addRes(k, 9999); this.toast('全资源 +9999'); this.render(); return;
      case 'dev-allchars': for (const c of characters) grantCharacter(c.id); this.toast('已解锁全部 48 名器者'); this.render(); return;
      case 'dev-stamina': addRes('stamina', 999); this.toast('活力已回满'); this.render(); return;
      case 'dev-day': s.timeOffsetMs += 86400000; syncTime(); save(); this.toast('模拟时间 +1 天'); this.render(); return;
      case 'dev-week': s.timeOffsetMs += 7 * 86400000; syncTime(); save(); this.toast('模拟时间 +7 天'); this.render(); return;
      case 'dev-clear': for (const st of Object.values(STAGE_BY_ID)) s.cleared[st.id] = s.cleared[st.id] || { count: 1, first: true, bestTurns: 5 }; save(); this.toast('已解锁全部关卡'); this.render(); return;
      case 'dev-eventcoin': addRes('eventCoin', 5000); this.toast('岁华笺 +5000'); this.render(); return;
      case 'dev-reset': resetState(); this.devOpen = false; this.toast('存档已重置'); this.render(); return;
    }
  }

  // ---------- 派遣选人 ----------
  dispatchSelect(taskId) {
    const s = state();
    const list = Object.keys(s.roster).slice(0, 24);
    this.modal(`<h3>选择派遣器者</h3><div class="sub">点击选择，可多选（推荐职业匹配可获额外奖励）</div>
      <div class="char-grid" style="margin:8px 0">${list.map(id => {
        const c = characters.find(x => x.id === id);
        return `<div class="char-card" data-act="dispatch-pick" data-id="${id}"><img class="art" src="./assets/art/${id}.png" />
          <div class="nm">${esc(c.name)}</div><div class="meta">${c.cls}</div></div>`;
      }).join('')}</div>
      <button class="btn gold" data-act="dispatch-start" data-task="${taskId}">确认派遣</button>`);
  }

  // ---------- 战斗流程 ----------
  openBattle(stageId) {
    const st = STAGE_BY_ID[stageId];
    if (!st) return;
    const s = state();
    if (st.stamina && !spendRes('stamina', st.stamina)) { this.toast('活力不足，等待恢复或使用顿舍溢出活力'); return; }
    const lines = storyLines(st, s.team);
    if (lines.length) {
      this.dialogue = new DialoguePlayer(this, lines, st, () => {
        this.dialogue = null;
        this.startBattle(st);
      });
      return;
    }
    this.startBattle(st);
  }

  startBattle(st) {
    this.dialogue?.stop(); this.dialogue = null;
    this.closeModal();
    const b = createBattle(st, state().team, { auto: state().settings.auto });
    this.battle = b;
    this.skillIdx = 0;
    const cell = Math.floor(360 / st.w);
    $('app').innerHTML = `<div class="battle-screen" id="battle-screen">
      <div class="battle-top">
        <button class="icon-btn" data-act="retreat">✕</button>
        <div class="timeline" id="timeline"></div>
      </div>
      <div class="battle-board"><div id="phaser-host"></div></div>
      <div class="battle-log" id="battle-log">${esc(st.name)} · 点击高亮格移动，点击红色/金色高亮目标释放技能</div>
      <div id="battle-cmd"></div>
      <div id="modal-root"></div><div id="toast"></div>
    </div>`;
    const hooks = {
      onRefresh: () => this.updateBattleCmd(),
      onTimeline: list => this.updateTimeline(list),
      onLog: txt => { const el = $('battle-log'); if (el) el.textContent = txt; },
      onFinish: res => this.onBattleFinish(res),
      onWait: () => waitUnit(b),
    };
    this.phaser = new Phaser.Game({
      type: Phaser.AUTO, parent: 'phaser-host',
      width: st.w * cell, height: st.h * cell,
      backgroundColor: '#102824', scene: [],
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    });
    this.phaser.scene.add('Battle', BattleScene, true, { battle: b, hooks });
    setTimeout(() => advanceTurn(b), 220);
  }

  updateTimeline(list) {
    const el = $('timeline');
    if (!el) return;
    const seq = (list && list.length) ? list : timeline(this.battle);
    el.innerHTML = seq.map((u, i) => {
      const c = characters.find(x => x.id === u.charId);
      return `<div class="tl-chip ${i === 0 ? 'now' : ''} ${u.side}" title="${esc(c?.name)}">
        <img src="./assets/icon/${u.charId}.png" /><div>${esc(c?.name.slice(0, 2) || '')}</div></div>`;
    }).join('');
  }

  updateBattleCmd() {
    const el = $('battle-cmd');
    if (el && this.battle) el.innerHTML = battleCmdView(this.battle, this);
  }

  onBattleFinish(res) {
    const title = res.result === 'win' ? '战 斗 胜 利' : '行 动 失 败';
    const st = this.battle.stage;
    this.modal(`<div class="result-card"><h2>${title}</h2>
      <div class="sub">${esc(st.name)} · 历时 ${res.turns} 回合</div>
      <div class="result-rewards">${res.result === 'win' ? `获得奖励：<div class="reward-line" style="justify-content:center;margin-top:6px">${rewardText(res.rewardObj || {})}</div>` : '器者全灭，请调整编队或提升练度后重试。'}</div>
      <button class="btn gold lg" data-act="result-continue">返回</button></div>`);
  }

  closeBattle() {
    if (this.battle) this.battle.closed = true;
    if (this.phaser) { this.phaser.destroy(true); this.phaser = null; }
    this.battle = null;
    this.render();
  }

  // ---------- 四子棋小游戏 ----------
  connect4View() {
    const s = state();
    const wonToday = s.event.lastMiniDate === new Date(gameNow()).toISOString().slice(0, 10);
    const board = this.c4 || (this.c4 = Array.from({ length: 6 }, () => Array(7).fill(0)));
    return `<div class="panel"><div class="panel-title">四子棋 · 茶室闲趣</div>
      <div class="sub">先连成四子者胜。每日首胜：灰珀×120、岁华笺×100、冬谷茶罐×1（今日${wonToday ? '已领' : '可领'}）。</div></div>
      <div class="panel" style="background:#173c34;border-color:var(--gold)">
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">
          ${Array.from({ length: 7 }, (_, c) => `<button class="btn sm gold" data-act="c4-drop" data-col="${c}">↓</button>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:8px">
          ${board.map(row => row.map(v => `<div style="aspect-ratio:1;border-radius:50%;border:1px solid rgba(230,207,145,.5);
            background:${v === 1 ? '#e0b64d' : v === 2 ? '#d96a43' : 'rgba(255,255,255,.08)'}"></div>`).join('')).join('')}
        </div>
        <div class="sub" style="color:var(--gold-bright);margin-top:8px;text-align:center">${this.c4Msg || '你执金子 ●，先手落子'}</div>
      </div>
      <button class="btn" data-act="connect4">重新开局</button>`;
  }

  c4Drop(col) {
    const b = this.c4;
    let row = -1;
    for (let r = 5; r >= 0; r--) if (b[r][col] === 0) { row = r; break; }
    if (row < 0) { this.toast('该列已满'); return; }
    b[row][col] = 1;
    if (this.c4Win(1)) { this.c4Msg = '你赢了！'; this.c4Reward(); this.render(); return; }
    // AI 简单策略：优先连四 / 堵四 / 中间
    let best = -1, bestScore = -999;
    for (let c = 0; c < 7; c++) {
      let r = -1; for (let i = 5; i >= 0; i--) if (b[i][c] === 0) { r = i; break; }
      if (r < 0) continue;
      b[r][c] = 2;
      let sc = (3 - Math.abs(c - 3)) + Math.random() * 2;
      if (this.c4Win(2)) sc += 1000;
      b[r][c] = 0;
      b[r][c] = 1;
      if (this.c4Win(1)) sc += 500;
      b[r][c] = 0;
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (best >= 0) {
      for (let r = 5; r >= 0; r--) if (b[r][best] === 0) { b[r][best] = 2; break; }
    }
    if (this.c4Win(2)) this.c4Msg = '器者获胜，再来一局？';
    else if (b.every(row => row.every(v => v !== 0))) this.c4Msg = '平局';
    else this.c4Msg = '轮到你落子';
    this.render();
  }

  c4Win(p) {
    const b = this.c4;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) if (b[r][c] === p) {
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        let n = 1;
        for (let k = 1; k < 4; k++) {
          const x = c + dx * k, y = r + dy * k;
          if (x >= 0 && x < 7 && y >= 0 && y < 6 && b[y][x] === p) n++; else break;
        }
        if (n >= 4) return true;
      }
    }
    return false;
  }

  c4Reward() {
    const s = state(), today = new Date(gameNow()).toISOString().slice(0, 10);
    if (s.event.lastMiniDate === today) return;
    s.event.lastMiniDate = today;
    s.event.miniWins++;
    const got = applyRewards({ jade: 120, eventCoin: 100, affinityGift: 1 });
    this.toast(`首胜奖励：${got.join('、')}`);
  }
}
