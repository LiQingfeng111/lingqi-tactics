#!/usr/bin/env python3
"""Generate a small set of key art through Agent Sprite Forge's media route.
All prompts intentionally avoid text/letters so the Chinese UI stays crisp.
"""
from pathlib import Path
import subprocess, sys, json

ROOT = Path(__file__).resolve().parents[1]
ROUTE = ROOT.parent / "agent-sprite-forge" / "skills" / "generate2dmedia" / "scripts" / "route_media.py"
OUT = ROOT / "public" / "assets" / "generated"
PROMPTS = ROOT / ".forge-prompts"
OUT.mkdir(parents=True, exist_ok=True)
PROMPTS.mkdir(parents=True, exist_ok=True)

STYLE = ("Chinese blue-green landscape painting (青绿山水) with delicate gold leaf linework, "
         "xuan paper grain, elegant museum-treasure atmosphere, refined mobile game key art, "
         "no text, no letters, no watermark, no UI elements, ")

JOBS = [
    ("logo_title", STYLE + "wide panoramic header: misty emerald mountains, golden clouds, "
     "ancient bronze pavilion silhouette and floating jade spirit orb, calm negative space in the center for a title"),
    ("home_bg", STYLE + "vertical portrait background: a grand museum hall opening onto a blue-green "
     "mountain scroll, carved wooden lattice, soft sunlight, floating golden motes, empty center for interface"),
    ("banner_event", STYLE + "horizontal event banner: celestial spirit beast silhouette among golden "
     "clouds and peonies, twilight teal sky, luminous jade gate, celebratory yet serene"),
    ("banner_checkin", STYLE + "horizontal daily reward banner: spring peach blossoms, gilt folding fan, "
     "jade pendant and tea cup on xuan paper, warm gold accents, clean left-side negative space"),
    ("map_forest", "top-down slightly angled tactical game battlefield background, blue-green forest "
     "clearing with mossy stone tiles, ancient cedar trees, shallow stream and stepping stones, "
     "no characters, no units, no grid lines, no text, painterly Chinese landscape style"),
    ("map_ruins", "top-down slightly angled tactical game battlefield background, ancient Chinese temple "
     "ruins courtyard with cracked stone slabs, bronze incense burner, broken pillars and glowing "
     "golden veins, no characters, no units, no grid lines, no text, painterly style"),
    ("map_snow", "top-down slightly angled tactical game battlefield background, snowy pine forest with "
     "stone bridge and frozen pond, cool teal and ivory palette, faint gold leaf highlights, "
     "no characters, no units, no grid lines, no text, painterly Chinese style"),
]


def main():
    results = []
    for name, prompt in JOBS:
        pf = PROMPTS / f"{name}.txt"
        pf.write_text(prompt, encoding="utf-8")
        target = OUT / name
        if target.exists():
            import shutil
            shutil.rmtree(target)
        cmd = [sys.executable, str(ROUTE), "image", "--prompt-file", str(pf),
               "--size", "1024x1024", "--out-dir", str(target)]
        print(f"[ASF] generating {name} ...", flush=True)
        proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        line = (proc.stdout or proc.stderr).strip().splitlines()[-1:] or [""]
        print(f"[ASF] {name}: {line[0][:400]}", flush=True)
        results.append({"name": name, "code": proc.returncode, "output": line[0]})
    (ROOT / ".forge" / "key_art_report.json").parent.mkdir(exist_ok=True)
    (ROOT / ".forge" / "key_art_report.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print("[ASF] done", flush=True)


if __name__ == "__main__":
    main()
