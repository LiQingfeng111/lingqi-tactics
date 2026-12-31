// 章节地图：五章 × 6 关的蜿蜒路径节点视图
import { CHAPTERS } from '../data/constants.js';
import { MAIN_STAGES } from '../data/stages.js';
import { ico, rewardHtml as rewardText } from './icons.js';
import { esc } from './views.js';

export function isStageUnlocked(st, s) {
  if (st.chapter === 1 && st.stageNo === 1) return true;
  const prev = MAIN_STAGES.find(x => x.chapter === st.chapter && x.stageNo === st.stageNo - 1)
    || MAIN_STAGES.find(x => x.chapter === st.chapter - 1 && x.stageNo === 6);
  return !!(prev && s.cleared[prev.id]);
}

export function chapterMapView(s, app) {
  const ch = app.mainChapter || 1;
  const meta = CHAPTERS[ch - 1];
  const list = MAIN_STAGES.filter(x => x.chapter === ch);
  const clearedCount = list.filter(x => s.cleared[x.id]).length;
  // 蜿蜒路径：左右交替偏移
  const nodes = list.map((st, i) => {
    const unlocked = isStageUnlocked(st, s);
    const cleared = s.cleared[st.id];
    const left = i % 2 === 0;
    const pct = Math.round((i + 0.5) / list.length * 100);
    const cls = cleared ? 'cleared' : unlocked ? 'current' : 'locked';
    const label = st.name.split('·')[1] || st.name;
    return `<div class="map-node ${cls} ${left ? 'left' : 'right'}" style="top:${pct}%"
      ${unlocked ? `data-act="battle" data-stage="${st.id}"` : ''}>
      <div class="map-node-dot">${ico(cleared ? 'star' : unlocked ? 'battle' : 'lock', { size: 18, color: unlocked ? '#f5e3b8' : '#7e8f88' })}</div>
      <div class="map-node-info">
        <b>${i + 1}. ${esc(label)}</b>
        <span class="sub">${st.stamina ? ico('stamina', { size: 10 }) + st.stamina : '免费'} · Lv.${st.level}${cleared ? ` · 已通${cleared.count}次` : ''}</span>
      </div>
    </div>`;
  }).join('');

  return `<div class="tabs">${CHAPTERS.map(c => `<div class="tab ${ch === c.id ? 'active' : ''}" data-act="chapter" data-id="${c.id}">${c.name}</div>`).join('')}</div>
  <div class="map-hero" style="background-image:url('./assets/generated/${meta.bg}/generated.png')">
    <div class="map-hero-title">第${['一', '二', '三', '四', '五'][ch - 1]}章 · ${meta.name}「${meta.title}」</div>
    <div class="map-hero-sub">${esc(meta.desc)}</div>
    <div class="map-hero-progress">章节进度 ${clearedCount}/6 <button class="btn sm ghost" data-act="map-toggle">列表视图</button></div>
  </div>
  <div class="panel map-panel">
    <div class="map-track">${nodes}</div>
    <div class="sub" style="margin-top:8px">点击当前高亮节点进入剧情与战斗；通关后解锁下一关。路线说明：${esc(list[0].name)} → ${esc(list[5].name)}</div>
    <div class="sub" style="margin-top:4px">首通奖励：<span class="reward-line">${rewardText(list[Math.max(0, clearedCount) % 6].firstReward)}</span></div>
  </div>`;
}
