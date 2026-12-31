#!/usr/bin/env python3
"""Extract 48 characters + UI/background art from the local spirit-beasts checkout
and build the game's character data table.

Source: E:/桌面/游戏/spirit-beasts (github.com/LiQingfeng111/spirit-beasts)
"""
from pathlib import Path
import json, shutil, math

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT.parent / "spirit-beasts"
OUT = ROOT / "public" / "assets"
DATA = ROOT / "src" / "data"

ROSTER = {
    "宿卫": ["blastoise", "snorlax", "rhydon", "steelix", "tyranitar", "swampert",
             "aggron", "milotic", "blissey", "registeel"],
    "轻锐": ["charizard", "blaziken", "sceptile", "garchomp", "dragonite", "lucario",
             "rayquaza", "aerodactyl", "weavile"],
    "远击": ["pikachu", "arcanine", "jolteon", "starmie", "kingdra", "flygon",
             "salamence", "latios", "magnezone", "raichu"],
    "构术": ["mewtwo", "gengar", "gardevoir", "alakazam", "vileplume", "suicune",
             "latias", "rotom", "jirachi", "darkrai"],
    "战略": ["venusaur", "kyogre", "groudon", "lugia", "ho_oh", "dialga",
             "palkia", "arceus", "metagross"],
}

SSR = {"rayquaza", "mewtwo", "arceus", "kyogre", "groudon", "darkrai", "dialga",
       "palkia", "garchomp", "lucario", "gardevoir", "charizard"}
SR = {"snorlax", "tyranitar", "blaziken", "sceptile", "dragonite", "pikachu",
      "arcanine", "salamence", "latios", "latias", "gengar", "alakazam", "lugia",
      "ho_oh", "metagross", "milotic"}
HEALERS = {"blissey", "milotic", "gardevoir", "suicune", "jirachi", "latias", "vileplume"}

TYPE_TO_ELEMENT = {
    "飞行": "风", "水": "风",
    "草": "林", "虫": "林", "一般": "林",
    "火": "火", "龙": "火",
    "岩石": "山", "地面": "山", "钢": "山",
    "电": "光", "妖精": "光", "冰": "光",
    "幽灵": "暗", "恶": "暗", "毒": "暗", "超能力": "暗",
}

ELEMENT_COLOR = {"风": "#63b8a6", "林": "#74a94b", "火": "#d96a43",
                 "山": "#b08a55", "光": "#e0b64d", "暗": "#8c6fa8"}

CLASS_CFG = {
    "宿卫": {"move": 2, "range": 1, "damage": "物理", "hp": 1.30, "atk": 0.85, "def": 1.35, "spd": 0.85},
    "轻锐": {"move": 4, "range": 1, "damage": "物理", "hp": 0.95, "atk": 1.18, "def": 0.90, "spd": 1.20},
    "远击": {"move": 2, "range": 3, "damage": "物理", "hp": 0.85, "atk": 1.22, "def": 0.80, "spd": 1.02},
    "构术": {"move": 3, "range": 2, "damage": "构素", "hp": 0.90, "atk": 1.12, "def": 0.85, "spd": 0.98},
    "战略": {"move": 2, "range": 2, "damage": "构素", "hp": 1.05, "atk": 1.02, "def": 1.00, "spd": 0.82},
}

RARITY_MULT = {"特出": 1.15, "优良": 1.07, "常驻": 1.00}


def best_moves(mon, moves_db):
    """Pick three authentic move names (basic / skill / ultimate) from the learnset."""
    learn = mon.get("learnset", {})
    pool = []
    for lv, names in learn.items():
        try:
            lvl = int(lv)
        except ValueError:
            continue
        for m in names:
            info = moves_db.get(m, {})
            pool.append((lvl, info.get("power") or 0, m, info.get("name", m)))
    pool.sort(key=lambda x: (x[1], x[0]))
    if not pool:
        return ["拍击", "撞击", "破坏光线"]
    basic = pool[min(len(pool) - 1, max(0, len(pool) // 5))]
    skill = pool[min(len(pool) - 1, max(0, len(pool) * 2 // 3))]
    ult = pool[-1]
    return [basic[3], skill[3], ult[3]]


def main():
    mon_db = json.loads((SRC / "data" / "monsters.json").read_text(encoding="utf-8"))["monsters"]
    move_db = json.loads((SRC / "data" / "moves.json").read_text(encoding="utf-8"))["moves"]

    for sub in ("art", "icon", "front", "bg", "ui"):
        (OUT / sub).mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)

    chars = []
    index = 0
    for cls, ids in ROSTER.items():
        cfg = CLASS_CFG[cls]
        for cid in ids:
            mon = mon_db[cid]
            sid = mon["sprite_id"]
            for kind in ("art", "icon", "front"):
                src = SRC / "assets" / "sprites" / "pokemon" / kind / f"{sid}.png"
                assert src.exists(), f"missing {src}"
                shutil.copy2(src, OUT / kind / f"{cid}.png")
            element = TYPE_TO_ELEMENT.get(mon["types"][0], "风")
            rarity = "特出" if cid in SSR else ("优良" if cid in SR else "常驻")
            mult = RARITY_MULT[rarity]
            b = mon["base"]
            atk_stat = max(b["atk"], b["spa"])
            stats = {
                "hp": round((60 + b["hp"] * 1.45) * cfg["hp"] * mult),
                "atk": round((18 + atk_stat * 0.36) * cfg["atk"] * mult),
                "def": round((14 + b["def"] * 0.30) * cfg["def"] * mult),
                "spd": round((18 + b["spe"] * 0.24) * cfg["spd"]),
            }
            moves = best_moves(mon, move_db)
            index += 1
            chars.append({
                "id": cid,
                "index": index,
                "name": mon["name"],
                "nameEn": mon["name_en"],
                "spriteId": sid,
                "rarity": rarity,
                "cls": cls,
                "element": element,
                "elementColor": ELEMENT_COLOR[element],
                "types": mon["types"],
                "healer": cid in HEALERS,
                "role": "治疗" if cid in HEALERS else {
                    "宿卫": "防护", "轻锐": "突击", "远击": "狙击", "构术": "术师", "战略": "炮台"
                }[cls],
                "stats": stats,
                "move": cfg["move"],
                "range": cfg["range"],
                "damageType": cfg["damage"],
                "skillNames": moves,
                "desc": mon.get("desc") or f"{mon['name']}是一位来自灵兽谱的{cls}。",
                "category": mon.get("category", ""),
                "region": mon.get("region", ""),
            })

    # UI / background art from the same repository
    gfx = SRC / "assets" / "graphics"
    for f in gfx.glob("battle_bg_*.png"):
        shutil.copy2(f, OUT / "bg" / f.name)
    for f in (gfx / "activity").glob("*.png"):
        shutil.copy2(f, OUT / "bg" / f"activity_{f.name}")
    for name in ("strawberry_bear_icon.png", "strawberry_bear.png", "spirit_ball.png",
                 "tileset_coast.png", "tileset_world.png"):
        if (gfx / name).exists():
            shutil.copy2(gfx / name, OUT / "bg" / name)
    for f in gfx.glob("ui_*.png"):
        shutil.copy2(f, OUT / "ui" / f.name)
    for f in gfx.glob("obj_arena_*.png"):
        shutil.copy2(f, OUT / "bg" / f.name)

    (DATA / "characters.json").write_text(
        json.dumps(chars, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Extracted {len(chars)} characters; rarity counts:",
          {r: sum(1 for c in chars if c["rarity"] == r) for r in ("特出", "优良", "常驻")})
    print("Class counts:", {c: sum(1 for x in chars if x["cls"] == c) for c in CLASS_CFG})
    print("Element counts:", {e: sum(1 for x in chars if x["element"] == e) for e in ELEMENT_COLOR})


if __name__ == "__main__":
    main()
