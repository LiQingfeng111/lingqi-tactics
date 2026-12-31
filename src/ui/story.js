// 剧情对话框（逐字演出 / 跳过）与新手引导浮层
import { esc } from './views.js';
import { TUTORIAL_STEPS } from '../data/story.js';
import { audio } from '../core/audio.js';

export class DialoguePlayer {
  constructor(app, lines, stage, onDone) {
    this.app = app;
    this.lines = lines || [];
    this.stage = stage;
    this.onDone = onDone;
    this.idx = 0;
    this.shown = '';
    this.timer = null;
    this.step();
  }
  stop() { clearInterval(this.timer); this.timer = null; }
  step() {
    this.stop();
    if (this.idx >= this.lines.length) { this.finish(); return; }
    const line = this.lines[this.idx];
    this.shown = '';
    this.render();
    const full = line.text || '';
    let i = 0;
    this.timer = setInterval(() => {
      i = Math.min(full.length, i + 2);
      this.shown = full.slice(0, i);
      const el = document.getElementById('dlg-text');
      if (el) el.innerHTML = `${esc(this.shown)}${i < full.length ? '<span class="caret">▾</span>' : ''}`;
      if (i >= full.length) this.stop();
    }, 26);
  }
  next() {
    if (!this.lines.length) { this.finish(); return; }
    const line = this.lines[this.idx];
    if (this.shown.length < (line.text || '').length) {
      // 点击立即显示整句
      this.stop();
      this.shown = line.text || '';
      const el = document.getElementById('dlg-text');
      if (el) el.textContent = this.shown;
      return;
    }
    this.idx++;
    audio.play('click', { throttle: 30 });
    this.step();
  }
  finish() {
    this.stop();
    const cb = this.onDone;
    this.onDone = null;
    cb?.();
  }
  render() {
    const line = this.lines[this.idx] || {};
    const st = this.stage;
    const img = line.charId ? `./assets/art/${line.charId}.png` : './assets/repo/strawberry_bear.png';
    const root = document.getElementById('modal-root') || document.getElementById('app');
    root.innerHTML = `<div class="story-scene">
      <div class="story-bg" style="background-image:url('./assets/generated/${st?.bg || 'map_forest'}/generated.png')"></div>
      <div class="story-top"><span>${esc(st?.name || '剧情')}</span><span>${this.idx + 1} / ${this.lines.length}</span></div>
      <div class="dlg-box" data-act="story-next">
        <div class="dlg-portrait"><img src="${img}" alt="${esc(line.who || '')}" /></div>
        <div class="dlg-body">
          <div class="dlg-who">${esc(line.who || '旁白')}</div>
          <div class="dlg-text" id="dlg-text">${esc(this.shown)}<span class="caret">▾</span></div>
        </div>
      </div>
      <div class="story-actions">
        <button class="btn sm" data-act="story-skip">跳过剧情</button>
        <button class="btn sm gold" data-act="battle-begin" data-stage="${st?.id || ''}">进入战场 ▸</button>
      </div>
    </div>`;
  }
}

export function tutorialHTML(stepIdx) {
  const step = TUTORIAL_STEPS[stepIdx];
  if (!step) return '';
  return `<div class="tutorial-card" id="tutorial-card">
    <div class="tut-head"><span>新手引导 ${stepIdx + 1}/${TUTORIAL_STEPS.length}</span><span class="tut-close" data-act="tutorial-skip">跳过 ✕</span></div>
    <div class="tut-title">${esc(step.title)}</div>
    <div class="tut-text">${esc(step.text)}</div>
    <div class="btn-row" style="margin-top:6px">
      ${stepIdx > 0 ? '<button class="btn sm" data-act="tutorial-prev">上一步</button>' : ''}
      <button class="btn sm gold" data-act="tutorial-next">${stepIdx === TUTORIAL_STEPS.length - 1 ? '完成引导' : '下一步 ▸'}</button>
    </div>
  </div>`;
}
