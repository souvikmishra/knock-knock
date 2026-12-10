# Knock Knock street scenery, built in Blender from code (round 6.3):
#   blender -b -P docs/design/blender/street.py -- docs/design/models/street.glb [street.blend]
#
# The pieces that dress the gaps between houses, in the house's measurements (kit units: the door is 44 wide and 96
# tall) and sized to the houses, not to the door (round 6.2). Each piece is centred on its own footprint at x = 0,
# y = 0, standing on z = 0; the street places copies of it. Every object carries `kind` (which piece) and `role` (what
# colours it); hedges, fences and railings carry `stretch: "x"` (the street can lengthen them along x).
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "street.glb"
BLEND = argv[1] if len(argv) > 1 else None

COLOURS = {
    "leaf": "#5aa552", "leafdark": "#3f8a4a", "leafdeep": "#2f6e43", "conifer": "#2f6b4c", "trunk": "#6b4c36",
    "hedge": "#4e9a47", "fence": "#ece6da", "iron": "#2d3036", "wood": "#7a5a43", "postbox": "#9c2b24", "slot": "#1d1a17",
    "planter": "#b06a46", "lampglass": "#e8eef0", "stone": "#c9c3b8", "tyre": "#2d3036", "frame": "#3f6fb6",
    "streetsign": "#1f3b2f", "newbrick": "#b4644a", "pole": "#8b8f96", "board": "#c9a46a", "notice": "#f2ece1",
}
parts.reset()
M = parts.Maker("kind", COLOURS)


# ---------------- trees ----------------
def round_tree(kind, trunk_h, r, spread, leaf="leaf"):
    """A round tree: a trunk and a cluster of four balls (like the street's drawn trees, in 3D)."""
    M.cyl(kind, "trunk", 0, 0, max(1.2, r * 0.13), 0, trunk_h + r * 0.4, segs=10)
    z = trunk_h + r * 0.6
    for (dx, dy, dz, k) in ((-spread, 0, 0, 0.92), (spread, 1, r * 0.25, 1.0), (0, -1, r * 0.95, 1.0), (-spread * 0.35, 2, r * 0.45, 0.86)):
        M.ball(kind, leaf, (dx, dy, z + dz), r * k)


round_tree("tree-round-l", 62, 22, 16)            # about 4.6 m: frames the houses from behind
round_tree("tree-round-m", 44, 15, 10, "leafdark")  # about 3.4 m, 52 units across: fits a gap at the kerb
round_tree("tree-round-s", 26, 9, 6)              # a small garden tree


def column_tree(kind, trunk_h, rx, rz, leaf="leafdeep"):
    """A columnar tree (a clipped hornbeam or a cypress): tall and slim, it fits a gap without spreading over houses."""
    M.cyl(kind, "trunk", 0, 0, 1.6, 0, trunk_h + rz * 0.3, segs=10)
    M.ball(kind, leaf, (0, 0, trunk_h + rz), rx, scale=(1, 1, rz / rx), segs=(20, 14))
    M.ball(kind, leaf, (rx * 0.35, 1.5, trunk_h + rz * 1.35), rx * 0.7, scale=(1, 1, 1.6), segs=(16, 12))


column_tree("tree-column-l", 26, 11, 52)
column_tree("tree-column-m", 20, 9, 38, "leafdark")

# a conifer: three stacked cones
M.cyl("tree-conifer", "trunk", 0, 0, 1.6, 0, 18, segs=10)
for (z, h, r) in ((14, 40, 17), (40, 36, 13), (64, 34, 8.5)):
    M.cyl("tree-conifer", "conifer", 0, 0, r, z, h, segs=14, r2=0.6)

# ---------------- low planting ----------------
for i, (dx, dy, r) in enumerate(((-7, 0, 7), (6, 1, 8), (0, -3, 6.5))):
    M.ball("shrub", "leafdark" if i == 1 else "leaf", (dx, dy, r * 0.8), r)
M.box("planter", "planter", -9, -4, 18, 8, 0, 8, bevel=0.6)
for dx in (-5, 0, 5):
    M.ball("planter", "leaf", (dx, 0, 10.5), 3.6)

# ---------------- hedges, fences, a railing, a gate: built 20 long, the street stretches them along x ----------------
M.box("hedge-low", "hedge", -10, -4, 20, 8, 0, 14, bevel=2, stretch="x")
M.box("hedge-tall", "hedge", -10, -5, 20, 10, 0, 26, bevel=2.5, stretch="x")
for x in (-9, -4.4, 0.2, 4.8):
    M.box("fence-picket", "fence", x, -0.5, 1.6, 1, 0, 15, bevel=0.3, stretch="x")
M.box("fence-picket", "fence", -10, -0.7, 20, 0.6, 3.5, 1.4, stretch="x")
M.box("fence-picket", "fence", -10, -0.7, 20, 0.6, 10.5, 1.4, stretch="x")
for x in (-9, -5, -1, 3, 7):
    M.rod("railing", "iron", (x, 0, 0), (x, 0, 20), 0.45, stretch="x")
    M.ball("railing", "iron", (x, 0, 20.6), 0.9, segs=(8, 6), stretch="x")
M.box("railing", "iron", -10, -0.4, 20, 0.8, 17.5, 1, stretch="x")
M.box("railing", "iron", -10, -0.4, 20, 0.8, 2.5, 1, stretch="x")
for x in (-11, -6.4, -1.8, 2.8, 7.4):
    M.box("gate", "fence", x, -0.5, 1.6, 1, 0, 14, bevel=0.3)
M.box("gate", "fence", -12, -0.7, 24, 0.6, 3, 1.4)
M.box("gate", "fence", -12, -0.7, 24, 0.6, 10, 1.4)
for x in (-14, 12):
    M.box("gate", "stone", x, -1.5, 2.5, 3, 0, 17, bevel=0.4)
    M.box("gate", "stone", x - 0.4, -1.9, 3.3, 3.8, 17, 1.4, bevel=0.3)

# ---------------- street furniture, sized to the houses (round 6.2) ----------------
s = 0.75  # the lamp: about 3.5 m
M.cyl("lamp", "iron", 0, 0, 2.4 * s, 0, 6 * s, segs=14)
M.cyl("lamp", "iron", 0, 0, 1.1 * s, 6 * s, 160 * s, segs=10)
M.cyl("lamp", "lampglass", 0, 0, 3.8 * s, 166 * s, 12 * s, segs=14)
M.cyl("lamp", "iron", 0, 0, 5.2 * s, 178 * s, 2 * s, segs=14)
s = 0.68  # the bench: 1.5 m long, seat at 45 cm
for dx in (-30, 28):
    M.box("bench", "iron", dx * s, -9 * s, 2.4 * s, 18 * s, 0, 21 * s)
    M.box("bench", "iron", dx * s, 7 * s, 2.4 * s, 2.4 * s, 21 * s, 20 * s)
for dy in (0, 6, 12):
    M.box("bench", "wood", -36 * s, (dy - 9) * s, 72 * s, 4.6 * s, 21 * s, 2 * s, bevel=0.3)
for z in (27, 34):
    M.box("bench", "wood", -36 * s, 8 * s, 72 * s, 1.4 * s, z * s, 5 * s, bevel=0.3)
s = 0.72  # the pillar box: about 1.4 m; the slot faces the street
for (r, z, h) in ((10, 0, 6), (9, 6, 52), (10.6, 58, 4), (7.6, 62, 4), (3, 66, 2.4)):
    M.cyl("pillarbox", "postbox", 0, 0, r * s, z * s, h * s, segs=24)
M.box("pillarbox", "slot", -6 * s, 8.4 * s, 12 * s, 1 * s, 46 * s, 2 * s)
s = 0.72  # a bollard
M.cyl("bollard", "iron", 0, 0, 3 * s, 0, 40 * s, segs=14)
M.cyl("bollard", "iron", 0, 0, 3.6 * s, 40 * s, 2.4 * s, segs=14)
s = 0.72  # the bicycle: 1.7 m, 70 cm wheels, leaning nowhere (it stands on its stand)
R = 16.5 * s
ax, bx = -25 * s, 25 * s
for cx in (ax, bx):
    M.torus("bike", "tyre", (cx, 0, R), (1, 0, 0), (0, 0, 1), R, 0.9, n=40, m=8)
    M.cyl("bike", "iron", cx, 0, 1.6, R - 0.0, 0.1, segs=10)
bb, st, hd = (-3 * s, 0, 15 * s), (-11 * s, 0, 44 * s), (18 * s, 0, 42 * s)
for a, b in ((( ax, 0, R), bb), (bb, st), ((ax, 0, R), st), (st, hd), (bb, hd), (hd, (bx, 0, R))):
    M.rod("bike", "frame", a, b, 0.7)
M.rod("bike", "iron", st, (st[0] - 1.5 * s, 0, 49 * s), 0.5)
M.box("bike", "iron", st[0] - 6 * s, -1.5, 10 * s, 3, 49 * s, 1.4)
M.rod("bike", "iron", hd, (hd[0] + 2 * s, 0, 52 * s), 0.5)
M.rod("bike", "iron", (hd[0] - 3 * s, -6, 52 * s), (hd[0] - 3 * s, 6, 52 * s), 0.5)

# ---------------- the ends of the street (round 6.5) ----------------
# the street sign at the start: a post and a green plate; the app paints the street's name on it
M.cyl("signpost", "iron", 0, 30, 0.8, 0, 78, segs=8)
M.box("signpost", "streetsign", -22, 30.8, 44, 1, 64, 11, bevel=0.4)
M.plane_y("signpost", "streetsign", -20, 20, 31.85, 65.5, 73.5, text="streetname")
# a plot being built on at the far end: a low new wall, scaffold poles, boards and rails, and a notice
M.box("plot", "newbrick", -44, -14, 88, 12, 0, 26)
for dx in (-40, -14, 12, 38):
    for py, role in ((6, "pole"), (-10, "pole")):
        M.cyl("plot", role, dx, py, 0.8, 0, 118, segs=8)
for z in (38, 78, 116):
    M.box("plot", "board", -44, -12, 88, 20, z, 1.2, bevel=0.3)
for z in (46, 86):
    M.box("plot", "pole", -44, 7.4, 88, 0.6, z, 0.8)
for dx in (-12, 12):
    M.cyl("plot", "iron", dx, 11, 0.6, 0, 30, segs=6)
M.box("plot", "notice", -16, 10, 32, 1, 30, 14, bevel=0.4)
M.plane_y("plot", "notice", -15, 15, 11.05, 31, 43, text="plotnotice")

parts.export(OUT, BLEND)
print(f"wrote {OUT}")
