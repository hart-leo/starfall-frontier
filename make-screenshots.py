#!/usr/bin/env python3
"""Render 4 screenshots with the game's palette/layout (no browser here).
Scenes mirror draw() in game/game.js: biomes, pillars, HUD, minimap."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "screenshots")
os.makedirs(OUT, exist_ok=True)
W, H = 960, 540
def font(size, bold=True):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()
F = {s: font(s) for s in (16, 19, 24, 27, 34, 52)}

def ground(d, split_x=480, split_y=270):
    d.rectangle([0, 0, split_x, split_y], fill=(30, 92, 56))      # forest
    d.rectangle([split_x, 0, W, split_y], fill=(217, 164, 65))    # desert
    d.rectangle([0, split_y, split_x, H], fill=(74, 36, 48))      # volcano
    d.rectangle([split_x, split_y, W, H], fill=(36, 92, 77))      # swamp
    d.rectangle([0, split_y - 30, W, split_y + 30], fill=(232, 214, 170))
    d.rectangle([split_x - 30, 0, split_x + 30, H], fill=(232, 214, 170))

def tree(d, x, y):
    d.rectangle([x - 4, y, x + 4, y + 18], fill=(90, 58, 30))
    d.ellipse([x - 24, y - 38, x + 24, y + 10], fill=(18, 61, 36))
    d.ellipse([x - 23, y - 46, x + 7, y - 16], fill=(46, 139, 87))
def cactus(d, x, y):
    d.line([x, y + 18, x, y - 22], fill=(46, 125, 79), width=9)
    d.line([x, y - 4, x - 14, y - 4, x - 14, y - 16], fill=(46, 125, 79), width=8)
    d.line([x, y + 4, x + 14, y + 4, x + 14, y - 8], fill=(46, 125, 79), width=8)
def rock(d, x, y):
    d.polygon([(x - 24, y + 16), (x, y - 26), (x + 24, y + 16)], fill=(43, 43, 51))
    d.ellipse([x - 6, y - 24, x + 6, y - 12], fill=(255, 107, 53))
def reed(d, x, y):
    for i in (-1, 0, 1):
        d.line([x + i * 9, y + 16, x + i * 7, y - 24], fill=(127, 209, 168), width=4)
    d.ellipse([x, y + 6, x + 52, y + 22], fill=(90, 180, 210))
def decor(d):
    for x, y in [(90, 90), (200, 60), (330, 120), (120, 190), (400, 200)]: tree(d, x, y)
    for x, y in [(600, 80), (740, 130), (880, 70), (660, 200), (900, 210)]: cactus(d, x, y)
    for x, y in [(100, 360), (240, 430), (380, 350), (160, 500)]: rock(d, x, y)
    for x, y in [(610, 370), (770, 450), (890, 350), (680, 500)]: reed(d, x, y)
def star(d, x, y, r=17):
    d.ellipse([x - 26, y - 26, x + 26, y + 26], fill=(255, 240, 170))
    d.text((x, y), "★", font=F[34], fill=(255, 196, 0), anchor="mm")
def beacon(d, x, y, color, lit=False, label=""):
    d.rectangle([x - (26 if lit else 13), y - 330, x + (26 if lit else 13), y], fill=(color + (170,)) if lit else (230, 235, 245, 170))
    d.rectangle([x - 26, y - 58, x + 26, y + 14], fill=(34, 40, 61))
    d.ellipse([x - 24, y - 98, x + 24, y - 50], fill=color if lit else (154, 165, 189))
    if label:
        d.text((x, y + 34), label, font=F[19], fill=(255, 255, 255), anchor="mm",
               stroke_width=3, stroke_fill=(0, 0, 0))
def guardian(d, x, y, stunned=False):
    d.ellipse([x - 34, y - 34, x + 34, y + 34], fill=(141, 153, 174) if stunned else (123, 45, 139))
    for dx in (-12, 12):
        d.ellipse([x + dx - 8, y - 14, x + dx + 8, y + 2], fill=(255, 255, 255))
        d.ellipse([x + dx - 4, y - 10, x + dx + 4, y - 2], fill=(17, 17, 17))
    d.text((x, y - 52), "STUNNED 4" if stunned else "GUARDIAN — RAM IT!", font=F[16],
           fill=(255, 255, 255), anchor="mm", stroke_width=3, stroke_fill=(0, 0, 0))
def drone(d, x, y):
    d.line([x - 28, y - 16, x + 28, y - 16], fill=(255, 255, 255), width=4)
    d.ellipse([x - 20, y - 20, x + 20, y + 20], fill=(217, 4, 41))
    d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(255, 255, 255))
def player(d, x, y, cores=2):
    d.ellipse([x - 21, y - 13, x + 21, y + 29], fill=(17, 138, 178))
    d.ellipse([x - 15, y - 31, x + 15, y - 1], fill=(255, 214, 165))
    d.pieslice([x - 15, y - 39, x + 15, y - 9], 180, 360, fill=(239, 71, 111))
    d.text((x, y - 52), "★" + str(cores), font=F[19], fill=(255, 228, 94), anchor="mm",
           stroke_width=3, stroke_fill=(0, 0, 0))
def ark(d, x, y, bright=False):
    d.ellipse([x - 105, y - 105, x + 105, y + 105], outline=(255, 228, 94), width=8 if bright else 5)
    d.polygon([(x, y - 62), (x + 34, y + 30), (x - 34, y + 30)], fill=(233, 237, 245))
    d.ellipse([x - 13, y - 21, x + 13, y + 5], fill=(239, 71, 111))
    d.text((x, y + 58), "ARK — ESCAPE HERE", font=F[19], fill=(255, 255, 255), anchor="mm",
           stroke_width=3, stroke_fill=(0, 0, 0))
def hud(d, hearts, cores, lit, secs, objective):
    d.rectangle([10, 10, 610, 96], fill=(8, 12, 28))
    d.text((24, 20), "♥" * hearts + f"  ★ {cores}  BEACONS {lit}/3  TIME {secs}s",
           font=F[27], fill=(255, 255, 255))
    d.text((24, 60), objective, font=F[19], fill=(255, 228, 94))
    # minimap
    mx, my, mw, mh = W - 196, 10, 186, 140
    d.rectangle([mx - 6, my - 6, mx + mw + 6, my + mh + 6], fill=(8, 12, 28))
    d.rectangle([mx, my, mx + mw // 2, my + mh // 2], fill=(30, 92, 56))
    d.rectangle([mx + mw // 2, my, mx + mw, my + mh // 2], fill=(217, 164, 65))
    d.rectangle([mx, my + mh // 2, mx + mw // 2, my + mh], fill=(74, 36, 48))
    d.rectangle([mx + mw // 2, my + mh // 2, mx + mw, my + mh], fill=(36, 92, 77))
    for bx, by, c in [(mx + 33, my + 28, (87, 230, 201)), (mx + 153, my + 28, (255, 209, 102)),
                      (mx + 33, my + 112, (239, 71, 111))]:
        d.ellipse([bx - 6, by - 6, bx + 6, by + 6], fill=c)
    d.ellipse([mx + mw // 2 - 7, my + mh // 2 - 7, mx + mw // 2 + 7, my + mh // 2 + 7],
              outline=(255, 228, 94), width=3)
    d.ellipse([mx + 60, my + 44, mx + 70, my + 54], fill=(255, 255, 255), outline=(0, 0, 0), width=2)

# 1 — start screen over the four-biome world
img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img, "RGBA")
ground(d); decor(d)
beacon(d, 150, 210, (87, 230, 201)); beacon(d, 810, 210, (255, 209, 102)); beacon(d, 150, 470, (239, 71, 111))
ark(d, 480, 300); player(d, 480, 390, 0); star(d, 640, 420); star(d, 320, 140)
d.rectangle([0, 0, W, H], fill=(5, 8, 22, 150))
d.text((W // 2, 150), "STARFALL FRONTIER", font=F[52], fill=(255, 228, 94), anchor="mm")
d.text((W // 2, 225), "Collect ★ cores → DASH-ram guardians → USE to light 3 beacons",
       font=F[24], fill=(255, 255, 255), anchor="mm")
d.text((W // 2, 268), "Then escape at the ark. You have 180 seconds.",
       font=F[24], fill=(255, 255, 255), anchor="mm")
d.text((W // 2, 455), "Press START below ↓", font=F[27], fill=(87, 230, 201), anchor="mm")
img.save(f"{OUT}/1-start.jpg", quality=88)

# 2 — forest beacon, guardian stunned, USE ready
img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img, "RGBA")
d.rectangle([0, 0, W, H], fill=(30, 92, 56))
for x, y in [(80, 140), (180, 90), (860, 120), (760, 470), (90, 460), (880, 430), (300, 480)]:
    tree(d, x, y)
beacon(d, 480, 330, (87, 230, 201), lit=False, label="FOREST BEACON")
guardian(d, 600, 385, stunned=True); player(d, 375, 430, 2); star(d, 250, 300); drone(d, 720, 220)
hud(d, 3, 2, 0, 154, "GUARDIAN STUNNED — PRESS USE TO LIGHT IT!")
d.text((W // 2, 132), "GUARDIAN STUNNED — PRESS USE NOW!", font=F[27], fill=(255, 255, 255),
       anchor="mm", stroke_width=4, stroke_fill=(0, 0, 0))
img.save(f"{OUT}/2-stun-and-light.jpg", quality=88)

# 3 — desert + swamp exploration, cores and drones
img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img, "RGBA")
d.rectangle([0, 0, W, 300], fill=(217, 164, 65)); d.rectangle([0, 300, W, H], fill=(36, 92, 77))
for x, y in [(110, 150), (300, 110), (850, 160), (650, 90)]: cactus(d, x, y)
for x, y in [(140, 440), (820, 460), (620, 400)]: reed(d, x, y)
beacon(d, 790, 235, (255, 209, 102), lit=True, label="✓ DESERT BEACON")
guardian(d, 180, 250); star(d, 430, 380); star(d, 560, 200); star(d, 330, 470)
drone(d, 520, 300); drone(d, 250, 360); player(d, 470, 300, 3)
hud(d, 2, 3, 1, 96, "GO TO A BEACON — FOLLOW THE LIGHT PILLARS (1/3 lit)")
img.save(f"{OUT}/3-explore.jpg", quality=88)

# 4 — victory at the ark, all pillars lit
img = Image.new("RGB", (W, H)); d = ImageDraw.Draw(img, "RGBA")
ground(d); decor(d)
beacon(d, 150, 230, (87, 230, 201), lit=True, label="✓ FOREST")
beacon(d, 810, 230, (255, 209, 102), lit=True, label="✓ DESERT")
beacon(d, 150, 480, (239, 71, 111), lit=True, label="✓ VOLCANO")
ark(d, 480, 320, bright=True); player(d, 480, 395, 1)
hud(d, 2, 1, 3, 61, "ALL BEACONS LIT — RUN TO THE GOLDEN ARK RING!")
d.rectangle([0, 0, W, H], fill=(5, 8, 22, 130))
d.text((W // 2, 165), "YOU ESCAPED!", font=F[52], fill=(255, 228, 94), anchor="mm")
d.text((W // 2, 235), "Score 2415 · Beacons 3/3 · Time left 61s", font=F[24],
       fill=(255, 255, 255), anchor="mm")
d.text((W // 2, 280), "The frontier shines again!", font=F[24], fill=(255, 255, 255), anchor="mm")
img.save(f"{OUT}/4-escape.jpg", quality=88)
print("screenshots:", sorted(os.listdir(OUT)))
