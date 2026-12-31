#!/usr/bin/env python3
"""Collect legally licensed icon assets:
- game-icons.net SVG (CC BY 3.0) via github.com/game-icons/icons
- Kenney UI Pack / RPG Expansion (CC0) via GitHub mirror & OpenGameArt
- spirit-beasts repository's own UI/activity icons (fan project, non-commercial)
"""
from pathlib import Path
import shutil, zipfile, urllib.request

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT.parent / "spirit-beasts"
OUT = ROOT / "public" / "assets"
SVG_DIR = OUT / "icons"
REPO_DIR = OUT / "repo"
KENNEY_DIR = OUT / "kenney"
for d in (SVG_DIR, REPO_DIR, KENNEY_DIR): d.mkdir(parents=True, exist_ok=True)

SVG_MAP = {
    'stamina': 'lorc/lightning-arc.svg',
    'coin': 'delapouite/coins.svg',
    'jade': 'lorc/crystal-cluster.svg',
    'gem': 'badges/diamond.svg',
    'ticket': 'delapouite/ticket.svg',
    'exp': 'lorc/open-book.svg',
    'assess': 'delapouite/diploma.svg',
    'badge': 'lorc/scroll-unfurled.svg',
    'affinityGift': 'lorc/teapot.svg',
    'eventCoin': 'delapouite/scroll-quill.svg',
    'medal': 'delapouite/ribbon-medal.svg',
    'craftBook': 'badges/anvil.svg',
    '宿卫': 'badges/shield.svg',
    '轻锐': 'delapouite/sword-brandish.svg',
    '远击': 'delapouite/bow-arrow.svg',
    '构术': 'lorc/crystal-eye.svg',
    '战略': 'lorc/cannon.svg',
    '风': 'delapouite/windsock.svg',
    '林': 'badges/leaf.svg',
    '火': 'carl-olsen/flame.svg',
    '山': 'badges/mountain.svg',
    '光': 'badges/sun.svg',
    '暗': 'badges/moon.svg',
    '灵器': 'delapouite/sparkles.svg',
    '契印': 'delapouite/ring.svg',
    'trophy': 'delapouite/trophy-cup.svg',
    'star': 'badges/star.svg',
    'heart': 'badges/heart.svg',
    'crown': 'badges/crown.svg',
    'chest': 'delapouite/chest.svg',
    'gear': 'darkzaitzev/big-gear.svg',
    'lock': 'lorc/key.svg',
    'book': 'delapouite/book-cover.svg',
    'heal': 'delapouite/health-potion.svg',
    'battle': 'delapouite/swords-power.svg',
    'map': 'lorc/treasure-map.svg',
}

BASE = 'https://raw.githubusercontent.com/game-icons/icons/master/'
ok, fail = 0, []
for key, path in SVG_MAP.items():
    dest = SVG_DIR / f'{key}.svg'
    try:
        urllib.request.urlretrieve(BASE + path, dest)
        if dest.stat().st_size < 100: raise ValueError('too small')
        ok += 1
    except Exception as e:
        fail.append((key, path, str(e)))
        if dest.exists(): dest.unlink()
print(f'game-icons SVG: {ok}/{len(SVG_MAP)} ok; failed: {fail}')

# game-icons.net 原图带黑色底框（512 方块或 256 圆底），转成透明白色剪影，
# 由 CSS mask-image + background-color 统一着色，适配国风描金 UI。
import re
stripped = 0
for f in SVG_DIR.glob('*.svg'):
    s = f.read_text(encoding='utf-8')
    s2 = re.sub(r'<path d="M0 0h512v512H0z"/>', '', s)
    s2 = re.sub(r'<circle cx="128" cy="128" r="128"/>', '', s2)
    s2 = s2.replace('fill="#fff"', 'fill="#ffffff"').replace('stroke="#fff"', 'stroke="#ffffff"')
    if s2 != s:
        f.write_text(s2, encoding='utf-8')
        stripped += 1
print('SVG backgrounds stripped:', stripped)

# spirit-beasts 自带 UI / 活动 / 精灵图标
gfx = SRC / 'assets' / 'graphics'
for f in gfx.glob('ui_*.png'): shutil.copy2(f, REPO_DIR / f.name)
for f in (gfx / 'activity').glob('*.png'): shutil.copy2(f, REPO_DIR / f"activity_{f.name}")
for f in gfx.glob('icon_*.png'): shutil.copy2(f, REPO_DIR / f.name)
for name in ('spirit_ball.png', 'strawberry_bear_icon.png', 'strawberry_bear.png'):
    if (gfx / name).exists(): shutil.copy2(gfx / name, REPO_DIR / name)
print('repo icons copied:', len(list(REPO_DIR.glob('*.png'))))

# Kenney CC0 UI 边框/按钮/进度条（少量精选）
z = ROOT / '.tmp' / 'kenney' / 'rpg-expansion.zip'
if z.exists():
    with zipfile.ZipFile(z) as f:
        for name in f.namelist():
            base = Path(name).name
            if name.startswith('PNG/') and base.startswith(('panel_beige.png', 'panelInset_beige.png',
                'buttonLong_beige.png', 'buttonRound_beige.png', 'barBack_horizontal', 'barGreen_horizontalMid',
                'barBlue_horizontalMid', 'barRed_horizontalMid', 'barYellow_horizontalMid', 'arrowBeige_')):
                (KENNEY_DIR / base).write_bytes(f.read(name))
print('kenney UI pieces:', len(list(KENNEY_DIR.glob('*.png'))))

(ROOT / 'CREDITS-ICONS.txt').write_text(
    'Icon & UI credits\n'
    '================\n'
    'game-icons.net SVG icons (public/assets/icons/*.svg) — CC BY 3.0 by Lorc, Delapouite and contributors.\n'
    '  Source: https://github.com/game-icons/icons\n'
    'Kenney UI Pack / RPG Expansion (public/assets/kenney/*.png) — CC0 1.0, https://kenney.nl\n'
    '  Mirrors: https://github.com/bill2432/kenney-2d-mirror , https://opengameart.org/sites/default/files/UIpack_RPG.zip\n'
    'spirit-beasts repository UI/activity icons (public/assets/repo/*.png) — fan project, personal/non-commercial.\n'
    '  Source: https://github.com/LiQingfeng111/spirit-beasts\n',
    encoding='utf-8')
