// 统一图标系统：game-icons.net CC BY 3.0 透明剪影 SVG + CSS mask 着色
import { CURRENCIES, ELEMENT_META } from '../data/constants.js';
import { CHAR_BY_ID } from '../core/progression.js';
import { cleanGameText, currencyKeyByName } from '../core/text.js';

const BASE = './assets/icons/';

export const ICON_COLORS = {
  stamina: '#f2c65b', coin: '#e8c36b', jade: '#7ad3c0', gem: '#f2c65b',
  ticket: '#e8835c', exp: '#9ed07a', assess: '#c4a4e8', badge: '#e87a7a',
  affinityGift: '#d7b07a', eventCoin: '#e8835c', medal: '#f2c65b', craftBook: '#7ad3c0',
  宿卫: '#9dc6e8', 轻锐: '#e8a06b', 远击: '#f0d27a', 构术: '#8fd6c8', 战略: '#d3a2e0',
  风: '#7dd8c2', 林: '#8fce7a', 火: '#ef8460', 山: '#d8b878', 光: '#f4d96a', 暗: '#ae8fd8',
  灵器: '#e8c36b', 契印: '#e8c36b', trophy: '#f2c65b', star: '#f2c65b',
  heart: '#e87a7a', crown: '#f2c65b', chest: '#e8c36b', gear: '#9dc6e8',
  lock: '#9ba9a4', book: '#9ed07a', heal: '#8fd6c8', battle: '#e8835c', map: '#7ad3c0',
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function ico(key, opts = {}) {
  if (!key) return '';
  const { size = 15, color, cls = '', title = '' } = opts;
  const c = color || ICON_COLORS[key] || '#e8c36b';
  const url = `${BASE}${encodeURIComponent(key)}.svg`;
  return `<span class="ico ${cls}" aria-hidden="true" title="${esc(title)}" style="width:${size}px;height:${size}px;background-color:${c};-webkit-mask:url('${url}') center/contain no-repeat;mask:url('${url}') center/contain no-repeat"></span>`;
}

// 资源行：图标 + 数值
export function resPill(key, value, extra = '', title = '') {
  const def = CURRENCIES[key] || {};
  return `<span class="res-pill" title="${esc(title || def.name || key)}">${ico(def.icon || key, { size: 14 })}<b>${value}</b>${extra}</span>`;
}

// 奖励文本：带图标，用于奖励说明、派遣、任务、签到
export function rewardHtml(rw = {}, size = 13) {
  return Object.entries(rw).filter(([, v]) => v).map(([k, v]) => {
    if (k.startsWith('char:')) {
      const c = CHAR_BY_ID[k.slice(5)];
      return `<span class="rw-item">${c ? `<img class="rw-avatar" src="./assets/icon/${k.slice(5)}.png" alt=""/>` : ico('crown', { size })}器者·${esc(c?.name || k.slice(5))}</span>`;
    }
    if (k === 'equipRarity') return `<span class="rw-item">${ico('灵器', { size })}${v}级装备</span>`;
    const def = CURRENCIES[k] || {};
    return `<span class="rw-item">${ico(def.icon || k, { size })}${esc(def.name || k)}×${v}</span>`;
  }).join('');
}

// 材料库存 chip
export function matChip(k, v, have, size = 13) {
  const def = CURRENCIES[k] || {};
  const ok = (have ?? 0) >= v;
  return `<span class="mat-chip ${ok ? 'ok' : 'short'}">${ico(def.icon || k, { size })}${esc(def.name || k)} ${have ?? 0}/${v}</span>`;
}

// 职业 / 元素标签（带小图标）
export function clsTag(cls, extra = '') {
  return `<span class="tag tag-cls ${extra}">${ico(cls, { size: 11, color: '#f6e7c6' })}${esc(cls)}</span>`;
}
export function elTag(el, extra = '') {
  const color = ELEMENT_META[el]?.color || '#63b8a6';
  return `<span class="tag tag-el ${extra}" style="background:${color}">${ico(el, { size: 11, color: '#fff' })}${esc(el)}</span>`;
}

// 导航及首页功能磁贴图标
export const NAV_ICONS = {
  home: 'crown', roster: '契印', gacha: '灵器', main: 'battle', company: 'chest',
};
export const TILE_ICONS = {
  main: 'battle', training: 'book', event: 'eventCoin', gacha: '灵器', team: 'crown', trials: 'trophy',
};

// 馆藏纪事日志：净化内部代号并把「中文名×数量」渲染成带图标的奖励条目
export function logHtml(text) {
  const clean = cleanGameText(text);
  return clean.split(/((?:[\u4e00-\u9fa5]+)\s*×\s*\d+)/g).map(part => {
    const m = part.match(/^([\u4e00-\u9fa5]+)\s*×\s*(\d+)$/);
    if (m) {
      const key = currencyKeyByName(m[1]);
      if (key) return `<span class="rw-item">${ico(key, { size: 11 })}${esc(part)}</span>`;
    }
    return esc(part);
  }).join('');
}
