// 面向玩家的文本净化：屏蔽内部资源键名 / 角色 ID，统一中文名与顿号
import characters from '../data/characters.json';
import { CURRENCIES } from '../data/constants.js';

const KEY_TO_NAME = Object.fromEntries(Object.entries(CURRENCIES).map(([k, v]) => [k, v.name]));
const NAME_TO_KEY = Object.fromEntries(Object.entries(CURRENCIES).map(([k, v]) => [v.name, k]));
const ID_TO_NAME = Object.fromEntries(characters.map(c => [c.id, c.name]));

export function cleanGameText(text) {
  let s = String(text ?? '');
  s = s.replace(/char:([A-Za-z0-9_]+)/g, (_, id) => `器者·${ID_TO_NAME[id] || id}`);
  s = s.replace(/([A-Za-z\u4e00-\u9fa5]+)\s*[×x*]\s*(\d+)/g, (m, k, n) =>
    KEY_TO_NAME[k] ? `${KEY_TO_NAME[k]}×${n}` : m);
  s = s.replace(/,\s*/g, '、');
  return s;
}

export function currencyKeyByName(name) { return NAME_TO_KEY[name] || null; }
