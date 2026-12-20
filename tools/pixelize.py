#!/usr/bin/env python3
"""Pixelwright pipeline wrapper for 《重炮阿拉德》 assets.

Generated art (image-model sheets on magenta, PixelLab sprites, ...) goes
through pixelwright's `make` before entering the game: grid snap, chroma-key
background removal with despill, palette lock, orphan cleanup, selective
outline, and validation gates (binary alpha, palette budget).

Pixelwright itself is not vendored. Clone it once:
    git clone https://github.com/m4bwav/pixelwright ~/workspace/projects/pixelwright
or point PIXELWRIGHT_PXW at its pxw.py.

Usage:
    python3 tools/pixelize.py <input.png> <output.png> [options]

Options:
    --scale N        grid snap divisor (768px sheet cell -> 192px sprite: 4).
                     Omit for native pixel art (PixelLab output): no snap.
    --colours N      palette size to lock to (default 48)
    --palette FILE   .gpl/.hex palette file instead of a colour count
    --key COLOUR     chroma key: magenta (default), green, blue, or "none"
                     for already-transparent input
    --no-outline     skip the selective outline pass

Examples:
    # image-model sheet cell on magenta, 768 -> 192
    python3 tools/pixelize.py art-review/nen/cell.png public/assets/vfx-v2/nen-dragon.png --scale 4
    # PixelLab sprite, native pixels
    python3 tools/pixelize.py art-review/pixellab/nen-0.png art-review/pixellab/nen-clean.png
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DEFAULT_PXW = Path.home() / "workspace/projects/pixelwright/skills/pixelwright/scripts/pxw.py"


def find_pxw() -> Path:
    env = os.environ.get("PIXELWRIGHT_PXW")
    pxw = Path(env) if env else DEFAULT_PXW
    if not pxw.exists():
        sys.exit(
            f"pixelwright not found at {pxw}\n"
            "Clone it: git clone https://github.com/m4bwav/pixelwright "
            "~/workspace/projects/pixelwright\n"
            "or set PIXELWRIGHT_PXW to its pxw.py path."
        )
    return pxw


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--scale", type=float, default=None)
    ap.add_argument("--colours", type=int, default=48)
    ap.add_argument("--palette", default=None)
    ap.add_argument("--key", default="magenta")
    ap.add_argument("--no-outline", action="store_true")
    args = ap.parse_args()

    pxw = find_pxw()
    inp = Path(args.input).resolve()
    out = Path(args.output).resolve()
    if not inp.exists():
        sys.exit(f"input not found: {inp}")

    clean = {"alpha": 128, "orphans": True}
    if not args.no_outline:
        clean["outline"] = "selective"

    sprite = {
        "id": out.stem,
        "input": str(inp),
        "snap": {"scale": args.scale} if args.scale else False,
        "palette": args.palette if args.palette else args.colours,
        "clean": clean,
    }
    if args.key != "none":
        sprite["background"] = {"key": args.key}

    with tempfile.TemporaryDirectory() as tmp:
        recipe = Path(tmp) / "recipe.json"
        recipe.write_text(json.dumps({"sprites": [sprite]}))
        result = subprocess.run(
            [sys.executable, str(pxw), "make", str(recipe), tmp, "--no-aw"],
            capture_output=True, text=True,
        )
        if result.returncode != 0:
            sys.exit(f"pixelwright failed:\n{result.stdout}\n{result.stderr}")
        report = json.loads(result.stdout)
        made = Path(tmp) / f"{out.stem}.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(made.read_bytes())
        # keep the palette beside the asset for cross-asset colour locking
        gpl = Path(tmp) / f"{out.stem}.gpl"
        if gpl.exists():
            (out.parent / f"{out.stem}.gpl").write_bytes(gpl.read_bytes())

    info = report["sprites"][0] if "sprites" in report else report
    gates = info["gates"]
    print(
        f"{out.relative_to(REPO) if out.is_relative_to(REPO) else out}: "
        f"{info['size'][0]}x{info['size'][1]}, {gates['colours']} colours, "
        f"alpha_binary={gates['alpha_binary']}, within_budget={gates['within_budget']}"
    )


if __name__ == "__main__":
    main()
