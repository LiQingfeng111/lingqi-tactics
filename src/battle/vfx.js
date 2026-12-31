// Phaser 技能特效：元素粒子、弹道、法阵、贯穿光束、护盾与治疗光环
import Phaser from 'phaser';
import { ELEMENT_META } from '../data/constants.js';
import { CHAR_BY_ID } from '../core/progression.js';
import { skillTiles } from './battleEngine.js';

const hex = str => Phaser.Display.Color.HexStringToColor(str).color;
const elementColor = unit => {
  const def = CHAR_BY_ID[unit?.charId];
  return hex(ELEMENT_META[def?.element || '光']?.color || '#e0b64d');
};

function put(scene, obj) { scene.fxLayer.add(obj); return obj; }

function fadeOut(scene, obj, dur = 360, extra = {}) {
  scene.tweens.add({ targets: obj, alpha: 0, duration: dur,
    onComplete: () => obj.destroy(), ...extra });
}

function burst(scene, px, py, color, count = 6, spread = 24) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = spread * (0.6 + Math.random() * 0.7);
    const dot = put(scene, scene.add.circle(px, py, 2 + Math.random() * 2.5, color, 0.95));
    scene.tweens.add({ targets: dot, x: px + Math.cos(ang) * dist, y: py + Math.sin(ang) * dist,
      scale: 0.2, alpha: 0, duration: 280 + Math.random() * 180, ease: 'Quad.easeOut',
      onComplete: () => dot.destroy() });
  }
}

function magicRing(scene, px, py, color, radius) {
  const ring = put(scene, scene.add.circle(px, py, radius, color, 0.12).setStrokeStyle(2, color, 0.95));
  const inner = put(scene, scene.add.circle(px, py, radius * 0.68).setStrokeStyle(1, 0xf4e3b4, 0.8));
  scene.tweens.add({ targets: ring, scale: 1.22, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
  scene.tweens.add({ targets: inner, angle: 180, alpha: 0, duration: 520, onComplete: () => inner.destroy() });
  burst(scene, px, py, color, 5, radius * 0.8);
}

function risingMotes(scene, px, py, color, count = 5) {
  for (let i = 0; i < count; i++) {
    const ox = (Math.random() - 0.5) * scene.cell * 0.9;
    const mote = put(scene, scene.add.circle(px + ox, py + scene.cell * 0.25, 2 + Math.random() * 2, color, 0.9));
    scene.tweens.add({ targets: mote, y: py - scene.cell * 0.65, alpha: 0, scale: 0.3,
      duration: 520 + Math.random() * 260, delay: i * 35, onComplete: () => mote.destroy() });
  }
}

export function skillVFX(scene, payload) {
  if (!payload || scene.dead || !scene.fxLayer) return;
  const { unit, skill, target } = payload;
  const c = scene.cell;
  const from = scene.center(unit.x, unit.y);
  const to = target ? scene.center(target.x, target.y) : from;
  const color = elementColor(unit);
  const shape = skill?.shape || 'single';

  // 技能名飘字（非普攻）
  const idx = payload.idx ?? 0;
  if (idx > 0) {
    const tag = put(scene, scene.add.text(from.px, from.py - c * 0.72, skill.name, {
      fontSize: '11px', fontStyle: 'bold', color: '#f4e3b4', stroke: '#102824', strokeThickness: 3,
    }).setOrigin(0.5));
    scene.tweens.add({ targets: tag, y: from.py - c * 1.1, alpha: 0, duration: 900, onComplete: () => tag.destroy() });
  }

  if (shape === 'line') {
    // 贯穿光束：从施法者穿过目标延伸至棋盘边缘
    const dx = to.px - from.px, dy = to.py - from.py;
    const len = Math.hypot(dx, dy) || 1;
    const ex = to.px + (dx / len) * c * 3.5, ey = to.py + (dy / len) * c * 3.5;
    const beam = put(scene, scene.add.line(0, 0, from.px, from.py, ex, ey, color, 0.9).setLineWidth(4));
    const core = put(scene, scene.add.line(0, 0, from.px, from.py, ex, ey, 0xfff6d8, 0.9).setLineWidth(1.5));
    fadeOut(scene, beam, 420); fadeOut(scene, core, 320);
    burst(scene, to.px, to.py, color, 12, c * 0.7);
  } else if (shape === 'cross' || shape === 'square') {
    const tiles = skillTiles(skill, unit, target || unit, scene.b);
    for (const t of tiles) {
      const p = scene.center(t.x, t.y);
      magicRing(scene, p.px, p.py, color, c * 0.38);
    }
  } else if (shape === 'self' || shape === 'allAllies') {
    const targets = shape === 'self' ? [unit] : scene.b.units.filter(u => u.alive && u.side === unit.side);
    for (const u of targets) {
      const p = scene.center(u.x, u.y);
      risingMotes(scene, p.px, p.py, color, 8);
      const ring = put(scene, scene.add.circle(p.px, p.py, c * 0.42).setStrokeStyle(2, color, 0.9));
      scene.tweens.add({ targets: ring, scale: 1.35, alpha: 0, duration: 560, onComplete: () => ring.destroy() });
    }
  } else if (shape === 'tile') {
    magicRing(scene, to.px, to.py, color, c * 0.42);
    const pillar = put(scene, scene.add.rectangle(to.px, to.py, c * 0.42, c * 0.9, color, 0.45));
    scene.tweens.add({ targets: pillar, scaleY: 0.1, alpha: 0, duration: 520, onComplete: () => pillar.destroy() });
  } else {
    // 单体弹道
    const trail = put(scene, scene.add.line(0, 0, from.px, from.py, to.px, to.py, color, 0.7).setLineWidth(2));
    fadeOut(scene, trail, 260);
    const orb = put(scene, scene.add.circle(from.px, from.py, c * 0.12, color, 0.95)
      .setStrokeStyle(1, 0xfff2cb, 0.9));
    scene.tweens.add({ targets: orb, x: to.px, y: to.py, duration: 210, ease: 'Quad.easeIn',
      onComplete: () => { burst(scene, to.px, to.py, color, 8, c * 0.45); orb.destroy(); } });
  }
}

export function hitVFX(scene, payload) {
  if (!payload?.target || scene.dead || !scene.fxLayer) return;
  const { px, py } = scene.center(payload.target.x, payload.target.y);
  const color = elementColor(payload.attacker);
  const flash = put(scene, scene.add.circle(px, py, scene.cell * 0.5, color, 0.42));
  scene.tweens.add({ targets: flash, alpha: 0, scale: 1.55, duration: 300, onComplete: () => flash.destroy() });
  burst(scene, px, py, payload.crit ? 0xf4d36a : color, payload.crit ? 10 : 6, scene.cell * 0.55);
  if (payload.crit) {
    const star = put(scene, scene.add.circle(px, py, scene.cell * 0.32).setStrokeStyle(2, 0xf6dd8c, 0.95));
    scene.tweens.add({ targets: star, scale: 1.9, alpha: 0, duration: 360, onComplete: () => star.destroy() });
  }
}

export function healVFX(scene, payload) {
  if (!payload?.target || scene.dead || !scene.fxLayer) return;
  const { px, py } = scene.center(payload.target.x, payload.target.y);
  const ring = put(scene, scene.add.circle(px, py, scene.cell * 0.36, 0x74c69d, 0.35)
    .setStrokeStyle(2, 0xa9e8c2, 0.95));
  scene.tweens.add({ targets: ring, alpha: 0, scale: 1.75, duration: 480, onComplete: () => ring.destroy() });
  risingMotes(scene, px, py, 0x9ae6b4, 6);
}

export function deathVFX(scene, payload) {
  if (!payload?.unit || scene.dead || !scene.fxLayer) return;
  const { px, py } = scene.center(payload.unit.x, payload.unit.y);
  burst(scene, px, py, 0xe07a5f, 10, scene.cell * 0.7);
  const ring = put(scene, scene.add.circle(px, py, scene.cell * 0.45).setStrokeStyle(2, 0xe0b64d, 0.9));
  scene.tweens.add({ targets: ring, scale: 0.3, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
}

export function moveVFX(scene, payload) {
  if (!payload?.to || scene.dead || !scene.fxLayer) return;
  const { px, py } = scene.center(payload.to.x, payload.to.y);
  const dust = put(scene, scene.add.circle(px, py + scene.cell * 0.28, scene.cell * 0.2, 0xd9cfae, 0.35));
  scene.tweens.add({ targets: dust, scale: 1.7, alpha: 0, duration: 260, onComplete: () => dust.destroy() });
}
