import Phaser from 'phaser';
import { TERRAIN, ELEMENT_META } from '../data/constants.js';
import { CHAR_BY_ID } from '../core/progression.js';
import { reachable, targetsForSkill, skillTiles, getSkills, activeUnit, unitAt, doMove, useSkill } from './battleEngine.js';
import { skillVFX, hitVFX, healVFX, deathVFX, moveVFX } from './vfx.js';
import { audio } from '../core/audio.js';

export class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }

  init(data) {
    this.b = data.battle;
    this.hooks = data.hooks || {};
    this.cell = Math.floor(360 / this.b.stage.w);
    this.selectedSkill = 0;
    this.reach = new Map();
    this.targets = [];
    this.unitSprites = new Map();
    this.tileLayer = null;
    this.unitLayer = null;
    this.fxLayer = null;
    this.busy = false;
    this.dead = false;
  }

  create() {
    this.events.once('shutdown', () => { this.dead = true; });
    const { w, h, bg } = this.b.stage;
    const cw = w * this.cell, ch = h * this.cell;
    this.cameras.main.setSize(cw, ch);

    // 背景图（ASF 生成或仓库原图）
    const bgKey = `bg-${bg}`;
    if (!this.textures.exists(bgKey)) {
      const url = `./assets/generated/${bg}/generated.png`;
      this.load.image(bgKey, url);
      this.load.once('complete', () => this.drawBackground(cw, ch, bg));
      this.load.start();
    } else this.drawBackground(cw, ch, bg);

    this.tileLayer = this.add.container(0, 0);
    this.highlightLayer = this.add.container(0, 0);
    this.previewLayer = this.add.container(0, 0);
    this.unitLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);

    this.drawTiles();
    this.syncUnits();
    this.refreshHighlights();

    this.input.on('pointerdown', p => this.onBoardClick(p));
    this.input.on('pointermove', p => this.onHover(p));
    this.b.on((type, payload) => this.onBattleEvent(type, payload));
    this.hooks.onRefresh?.();
    this.hooks.onTimeline?.();
  }

  drawBackground(cw, ch, bg) {
    const key = `bg-${bg}`;
    if (this.textures.exists(key)) {
      const img = this.add.image(cw / 2, ch / 2, key).setDisplaySize(cw * 1.35, ch * 1.35);
      img.setDepth(-10);
      this.add.rectangle(cw / 2, ch / 2, cw, ch, 0x0d1d1a, 0.42).setDepth(-9);
    } else {
      this.add.rectangle(cw / 2, ch / 2, cw, ch, 0x1b322c).setDepth(-10);
    }
  }

  center(x, y) {
    return { px: x * this.cell + this.cell / 2, py: y * this.cell + this.cell / 2 };
  }

  drawTiles() {
    this.tileLayer.removeAll(true);
    const c = this.cell;
    for (let y = 0; y < this.b.stage.h; y++) for (let x = 0; x < this.b.stage.w; x++) {
      const t = TERRAIN[this.b.grid[y][x]];
      const px = x * c + c / 2, py = y * c + c / 2;
      const color = Phaser.Display.Color.HexStringToColor(t.color).color;
      const lift = t.defBonus > 0 ? 2 : 0;
      const rect = this.add.rectangle(px, py - lift, c - 2, c - 2, color,
        t.impassable ? 0.92 : 0.72).setStrokeStyle(1, 0xd6b96a, 0.26);
      this.tileLayer.add(rect);
      if (t.impassable) {
        this.tileLayer.add(this.add.rectangle(px, py - 5, c - 8, c - 8, 0x5c6154, 0.9).setStrokeStyle(1, 0x8b8f7a));
      } else if (t.heal) {
        const ring = this.add.circle(px, py, c * 0.32, 0xe0b64d, 0.28).setStrokeStyle(2, 0xf0d98a, 0.9);
        this.tweens.add({ targets: ring, scale: 1.15, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1 });
        this.tileLayer.add(ring);
      } else if (t.defBonus > 0.1) {
        this.tileLayer.add(this.add.text(px, py - c * 0.3, '▲', { fontSize: '9px', color: '#f2e2b0' }).setOrigin(0.5));
      }
    }
  }

  syncUnits() {
    this.unitLayer.removeAll(true);
    this.unitSprites.clear();
    for (const u of this.b.units) if (u.alive) this.addUnitSprite(u);
  }

  addUnitSprite(u) {
    const c = this.cell;
    const { px, py } = this.center(u.x, u.y);
    const def = CHAR_BY_ID[u.charId];
    const cont = this.add.container(px, py);
    const color = u.side === 'ally' ? 0x63b8a6 : 0xd96a43;
    const base = this.add.circle(0, c * 0.14, c * 0.36, color, 0.28).setStrokeStyle(1.5, color, 0.9);
    cont.add(base);
    const artKey = `art-${u.charId}`;
    if (!this.textures.exists(artKey)) {
      this.load.image(artKey, `./assets/art/${u.charId}.png`);
      this.load.once('complete', () => {
        if (this.dead || !cont.active || !this.add) return;
        const img = this.add.image(0, -c * 0.05, artKey).setDisplaySize(c * 1.12, c * 1.12);
        cont.addAt(img, 1);
      });
      this.load.start();
    } else {
      cont.add(this.add.image(0, -c * 0.05, artKey).setDisplaySize(c * 1.12, c * 1.12));
    }
    // 血条
    const barW = c * 0.78;
    const barY = -c * 0.5;
    cont.add(this.add.rectangle(0, barY, barW + 2, 5, 0x10201c, 0.9));
    const hpFill = this.add.rectangle(-barW / 2 + (barW * u.hp / u.maxHp) / 2, barY,
      Math.max(1, barW * u.hp / u.maxHp), 3, u.side === 'ally' ? 0x74c69d : 0xe07a5f);
    cont.add(hpFill);
    if (u.shield > 0) cont.add(this.add.rectangle(0, barY - 4, barW, 2, 0xe0b64d, 0.9));
    // 元素徽章
    cont.add(this.add.circle(-c * 0.3, c * 0.3, 7, Phaser.Display.Color.HexStringToColor(ELEMENT_META[def.element].color).color, 0.95)
      .setStrokeStyle(1, 0xf4e9c8));
    cont.add(this.add.text(-c * 0.3, c * 0.3, def.element, { fontSize: '8px', color: '#fff' }).setOrigin(0.5));
    // 能量点
    for (let i = 0; i < 3; i++) {
      cont.add(this.add.circle(c * 0.12 + i * 6, c * 0.3, 2.3, i < u.energy ? 0xe0b64d : 0x3a4a46, i < u.energy ? 1 : 0.6));
    }
    if (u.isBoss) cont.add(this.add.text(0, -c * 0.62, '★', { fontSize: '11px', color: '#e0b64d' }).setOrigin(0.5));
    if (u.isTurret) cont.add(this.add.text(0, c * 0.28, '炮', { fontSize: '9px', color: '#e0b64d', backgroundColor: '#203830' }).setOrigin(0.5));
    if (u === activeUnit(this.b)) {
      const ring = this.add.circle(0, c * 0.14, c * 0.42).setStrokeStyle(2, 0xf0d98a, 0.95);
      this.tweens.add({ targets: ring, scale: 1.08, duration: 700, yoyo: true, repeat: -1 });
      cont.addAt(ring, 0);
    }
    cont.setSize(c, c).setInteractive();
    cont.on('pointerdown', () => this.onUnitClick(u));
    this.unitLayer.add(cont);
    this.unitSprites.set(u.uid, cont);
  }

  refreshHighlights() {
    this.highlightLayer.removeAll(true);
    this.previewLayer.removeAll(true);
    const c = this.cell;
    const u = activeUnit(this.b);
    if (!u || this.b.result || u.side !== 'ally') { this.reach = new Map(); this.targets = []; this.skill = null; return; }
    this.reach = this.selectedSkill === 0 && !u.moved ? reachable(this.b, u) : new Map();
    this.targets = targetsForSkill(this.b, u, this.selectedSkill);
    this.skill = getSkills(CHAR_BY_ID[u.charId], u)[this.selectedSkill];
    const sk = this.skill;
    const tColor = sk.target === 'ally' ? 0x74c69d : sk.target === 'tile' || sk.target === 'self' || sk.target === 'allAllies'
      ? 0xe0b64d : this.selectedSkill === 2 ? 0xe8a04a : 0xe07a5f;
    for (const k of this.reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = this.center(x, y);
      this.highlightLayer.add(this.add.rectangle(px, py, c - 4, c - 4, 0x5ac8b0, 0.22).setStrokeStyle(1, 0x8be0cc, 0.7));
    }
    for (const t of this.targets) {
      const { px, py } = this.center(t.x, t.y);
      this.highlightLayer.add(this.add.rectangle(px, py, c - 2, c - 2, tColor, 0.20).setStrokeStyle(2, tColor, 0.95));
    }
    if (sk.target === 'self' || sk.target === 'allAllies') this.showPreview(u);
  }

  showPreview(target) {
    this.previewLayer.removeAll(true);
    if (!this.skill || !target || !activeUnit(this.b)) return;
    const sk = this.skill, u = activeUnit(this.b), c = this.cell;
    const color = sk.target === 'ally' ? 0x74c69d : 0xe8a04a;
    for (const p of skillTiles(sk, u, target, this.b)) {
      const { px, py } = this.center(p.x, p.y);
      this.previewLayer.add(this.add.rectangle(px, py, c - 6, c - 6, color, 0.34).setStrokeStyle(1, color, 0.95));
    }
  }

  onHover(p) {
    if (!this.skill || this.b.result) return;
    const x = Math.floor(p.x / this.cell), y = Math.floor(p.y / this.cell);
    const t = this.targets.find(o => o.x === x && o.y === y);
    if (t) this.showPreview(t);
    else this.previewLayer.removeAll(true);
  }

  selectSkill(idx) {
    this.selectedSkill = idx;
    this.refreshHighlights();
    this.hooks.onRefresh?.();
  }

  onUnitClick(u) {
    if (this.busy || this.b.result) return;
    const act = activeUnit(this.b);
    if (!act || act.side !== 'ally') return;
    if (u.uid === act.uid && this.selectedSkill === 0) {
      // 点击自己待机
      this.hooks.onWait?.();
      return;
    }
    if (this.targets.some(t => t.uid === u.uid)) {
      this.busy = true;
      useSkill(this.b, act.uid, this.selectedSkill, u.uid);
      this.selectedSkill = 0;
      setTimeout(() => { this.busy = false; }, 260);
      return;
    }
    // 点击可达空格移动
    if (this.selectedSkill === 0 && this.reach.has(key(u.x, u.y))) {
      doMove(this.b, act.uid, u.x, u.y);
    }
  }

  onBoardClick(p) {
    if (this.busy || this.b.result) return;
    const x = Math.floor(p.x / this.cell), y = Math.floor(p.y / this.cell);
    if (x < 0 || y < 0 || x >= this.b.stage.w || y >= this.b.stage.h) return;
    const u = unitAt(this.b, x, y);
    if (u) { this.onUnitClick(u); return; }
    const tileTarget = this.targets.find(t => t.isTile && t.x === x && t.y === y);
    if (tileTarget) {
      const act = activeUnit(this.b);
      this.busy = true;
      useSkill(this.b, act.uid, this.selectedSkill, tileTarget.uid);
      this.selectedSkill = 0;
      setTimeout(() => { this.busy = false; }, 260);
      return;
    }
    const act = activeUnit(this.b);
    if (act && this.selectedSkill === 0 && this.reach.has(key(x, y))) {
      doMove(this.b, act.uid, x, y);
    }
  }

  onBattleEvent(type, payload) {
    if (this.dead || !this.add) return;
    if (type === 'refresh') {
      this.syncUnits();
      this.refreshHighlights();
      this.hooks.onRefresh?.();
    } else if (type === 'turn') {
      this.syncUnits();
      this.refreshHighlights();
      this.hooks.onTimeline?.(payload.timeline);
      this.hooks.onRefresh?.();
    } else if (type === 'skill') {
      skillVFX(this, payload);
      audio.play(payload.idx === 2 ? 'ult' : 'skill', { throttle: 90 });
    } else if (type === 'move') {
      moveVFX(this, payload);
      audio.play('move', { throttle: 120 });
      this.syncUnits();
      this.refreshHighlights();
    } else if (type === 'spawn') {
      this.syncUnits();
      this.refreshHighlights();
      audio.play('shield');
    } else if (type === 'hit') {
      this.syncUnits();
      hitVFX(this, payload);
      const el = ELEMENT_META[CHAR_BY_ID[payload.attacker?.charId]?.element]?.element || '火';
      audio.play(payload.crit ? 'crit' : 'hit', { element: el, throttle: 60 });
      this.cameras.main.shake(payload.crit ? 130 : 80, payload.crit ? 0.0035 : 0.002);
    } else if (type === 'death') {
      deathVFX(this, payload);
      audio.play('death', { throttle: 80 });
    } else if (type === 'heal') {
      this.syncUnits();
      healVFX(this, payload);
      audio.play('heal', { throttle: 120 });
    } else if (type === 'float') {
      const { px, py } = this.center(payload.x, payload.y);
      const txt = this.add.text(px, py - this.cell * 0.3, payload.text, {
        fontSize: '12px', fontStyle: 'bold', color: payload.color || '#fff',
        stroke: '#10201c', strokeThickness: 3,
      }).setOrigin(0.5);
      this.fxLayer.add(txt);
      this.tweens.add({ targets: txt, y: py - this.cell * 0.85, alpha: 0, duration: 850, onComplete: () => txt.destroy() });
    } else if (type === 'log') {
      this.hooks.onLog?.(payload);
    } else if (type === 'finish') {
      this.refreshHighlights();
      audio.play(payload.result === 'win' ? 'win' : 'lose', { throttle: 500 });
      this.hooks.onFinish?.(payload);
    }
  }
}

function key(x, y) { return `${x},${y}`; }
