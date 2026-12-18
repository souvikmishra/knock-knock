# Knock Knock house, built in Blender from code (round 6 spike):
#   blender -b -P docs/design/blender/house.py -- docs/design/models/house.glb [house.blend]
#
# One house model for every neighbour. The same measurements as the SVG kit (docs/design/door/door-kit.js): world
# units, x to the right, y toward the street, z up; the door opening is x 0..44, the facade at y = 0. It is not built for
# printing: parts overlap where that's simpler, and a depth buffer sorts them out.
#
# Every object carries custom properties that the bench and the app read from the glTF (node extras):
#   part     the part it belongs to (the same names as the SVG kit: door, walls, chimney, ...)
#   role     what colours it: a spec colour (wall, door, frame, stone, sign, finish, mat, rug, glow, glass) or a fixed one
#   variant  when it shows: "key=a|b;key2=c" against the spec, "@night=true" / "@letters>=2" against the state
#   explode  how far it moves when the house is taken apart (x, y, z)
#   sign     "board" / "left" / "right" for pieces that stretch or move with the length of the name
#   text     "sign" or "tag": a plane the app paints the words on
# Line art (brick courses, panel insets) is an empty with a `lines` property (segments as x, y, z pairs).
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

W, H, T, t, Z0, WALL_TOP, WALL_L, WALL_R = 44, 96, 14, 3.4, 10, 130, -26, 82
DOOR_TOP = Z0 + H
HX, HY = W, -T
D = 76  # how far the house runs back from the front wall (deep enough for grounded 3/4 views and clear hall swing)

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "house.glb"
BLEND = argv[1] if len(argv) > 1 else None

# fixed colours (spec colours are set by the app at runtime; these are their defaults in the file)
FIXED = {
    "wall": "#d0714f", "door": "#1e8a5f", "frame": "#ece6d9", "stone": "#a9acae", "plinth": "#a9acae", "sign": "#5a3d2b",
    "finish": "#c9a24a", "mat": "#8f6c45", "rug": "#8a3b2e", "glow": "#ffb547", "glass": "#e8eef0", "hall": "#d8cfc0",
    "deck": "#6f6a64", "cornice": "#f1ece1", "chimney": "#a35f46", "chimneypot": "#b07357", "skylight": "#e9e4d8",
    "planter": "#b06a46", "leaf": "#5aa552", "windowbox": "#7a5a43", "postbox": "#8d2f27", "slot": "#1d1a17",
    "cat": "#3a3330", "pot": "#9c6a4e", "plant": "#4e9a47", "paper": "#f6f1e6", "tag": "#f4efe4",
    "roof": "#c45a3d", "ridge": "#6f747b", "gutter": "#2d3036",
}
EXPLODE = {
    "lining": (0, -30, 0), "curtains": (-14, -40, 0), "hall back": (0, -60, 0), "visitor": (0, 60, 0),
    "plinth": (0, 0, -40), "threshold": (0, 12, -18), "steps": (0, 44, -26), "mat": (0, 30, -8), "letters": (0, 40, 2), "prop": (-20, 52, -6),
    "pots": (0, 50, -4), "door": (0, 54, 0), "hinges": (16, 40, 0), "architrave": (0, 28, 0), "sign": (0, 36, 18), "bell": (16, 36, 0),
    "lantern": (26, 40, 6), "postbox": (16, 32, -6), "window": (-14, 30, 0), "side wall": (46, 0, 0), "left wall": (-46, 0, 0),
    "back wall": (0, -52, 0), "back parapet": (0, -44, 60), "left parapet": (-36, 0, 58), "right parapet": (36, 0, 58), "roof deck": (0, 0, 40),
    "chimney": (0, -10, 104), "skylight": (0, 0, 76), "roof planters": (0, 0, 62), "parapet": (0, 10, 30), "cornice": (0, 18, 16),
}

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for m in list(bpy.data.meshes):
    bpy.data.meshes.remove(m)
scene_col = bpy.context.scene.collection

_mats = {}


def material(role):
    if role not in _mats:
        m = bpy.data.materials.new(role)
        hexs = FIXED.get(role, "#cccccc").lstrip("#")
        rgb = [int(hexs[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        m.diffuse_color = (*[c ** 2.2 for c in rgb], 1)
        _mats[role] = m
    return _mats[role]


_count = {}


def emit(bm, name, part, role, variant="", smooth=False, **extra):
    """Turn a bmesh into a named object with the bench's properties."""
    _count[part] = _count.get(part, 0) + 1
    mesh = bpy.data.meshes.new(f"{part}.{_count[part]}")
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    mesh.materials.append(material(role))
    obj = bpy.data.objects.new(f"{part}.{name}" if name else mesh.name, mesh)
    scene_col.objects.link(obj)
    obj["part"], obj["role"] = part, role
    if smooth:
        obj["smooth"] = 1  # round things (balls, the knocker ring) shade smoothly; everything else is flat faces
    if variant:
        obj["variant"] = variant
    obj["explode"] = list(EXPLODE.get(part, (0, 0, 0)))
    for k, v in extra.items():
        obj[k] = v
    return obj


def box(part, role, x, y, w, d, z, h, bevel=0.0, variant="", name="", **extra):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((w, d, h)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector((x + w / 2, y + d / 2, z + h / 2)), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, w / 2.1, d / 2.1, h / 2.1), segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
    return emit(bm, name, part, role, variant, **extra)


def cyl(part, role, x, y, r, z, h, segs=16, variant="", name="", r2=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, vec=Vector((x, y, z + h / 2)), verts=bm.verts)
    if bevel > 0:
        rim = [e for e in bm.edges if all(abs(v.co.z - z) < 1e-4 or abs(v.co.z - z - h) < 1e-4 for v in e.verts) and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
    return emit(bm, name, part, role, variant)


def cyl_y(part, role, x, y, r, z, depth, segs=16, variant=""):
    """A disc facing the street (axis along y)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=depth)
    bmesh.ops.rotate(bm, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector((x, y + depth / 2, z)), verts=bm.verts)
    return emit(bm, "", part, role, variant)


def ball(part, role, c, r, variant="", segs=(20, 12)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=r)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    return emit(bm, "", part, role, variant, smooth=True)


def prism(part, role, ring, z, h, variant="", smooth=False):
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in ring]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0, 0, h)), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return emit(bm, "", part, role, variant, smooth=smooth)


def torus(part, role, c, axis_u, axis_v, R, r, variant="", n=32, m=10):
    """A ring of radius R and tube r in the plane spanned by unit vectors axis_u, axis_v."""
    bm = bmesh.new()
    u, v = Vector(axis_u), Vector(axis_v)
    nrm = u.cross(v)
    rings = []
    for i in range(n):
        a = 2 * math.pi * i / n
        radial = u * math.cos(a) + v * math.sin(a)
        centre = Vector(c) + radial * R
        rings.append([bm.verts.new(centre + (radial * math.cos(2 * math.pi * j / m) + nrm * math.sin(2 * math.pi * j / m)) * r) for j in range(m)])
    for i in range(n):
        for j in range(m):
            a, b = rings[i], rings[(i + 1) % n]
            bm.faces.new((a[j], b[j], b[(j + 1) % m], a[(j + 1) % m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return emit(bm, "", part, role, variant, smooth=True)


def tube(part, role, pts, r, variant="", m=8):
    """A round tube along a polyline (the cat's tail)."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        p = Vector(p)
        tan = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        a = tan.cross(Vector((0, 0, 1)))
        if a.length < 1e-3:
            a = Vector((1, 0, 0))
        a.normalize()
        b = tan.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(2 * math.pi * j / m) + b * math.sin(2 * math.pi * j / m)) * r) for j in range(m)])
    for i in range(len(rings) - 1):
        for j in range(m):
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % m], rings[i][(j + 1) % m]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return emit(bm, "", part, role, variant, smooth=True)


def lines(part, role, segs, variant="", name="lines", tone="faint"):
    """Line art (brick courses, panel insets): an empty whose `lines` property holds the segments as x, y, z pairs in the
    house's own coordinates (glTF has no loose-edge export here, so the app draws them as lines itself)."""
    _count[part] = _count.get(part, 0) + 1
    obj = bpy.data.objects.new(f"{part}.{name}.{_count[part]}", None)
    scene_col.objects.link(obj)
    obj["part"], obj["role"], obj["tone"] = part, role, tone
    if variant:
        obj["variant"] = variant
    obj["explode"] = list(EXPLODE.get(part, (0, 0, 0)))
    obj["lines"] = [round(v, 3) for a, b in segs for v in (*a, *b)]
    return obj


def plane_y(part, role, x0, x1, y, z0, z1, variant="", facing=1, **extra):
    """A flat rectangle facing the street (facing=1) or the house (facing=-1), for words painted on by the app."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.y * facing < 0:
        f.normal_flip()
    # texture coordinates, so the words land the right way up and left to right for whoever faces them
    uv = bm.loops.layers.uv.new()
    for loop in f.loops:
        co = loop.vert.co
        u = (co.x - x0) / (x1 - x0)
        loop[uv].uv = (u if facing > 0 else 1 - u, (co.z - z0) / (z1 - z0))
    return emit(bm, "", part, role, variant, **extra)


# ---------------- the plinth and the steps ----------------
box("plinth", "plinth", -30, -T - D, 116, T + D + 36, -7, 7, bevel=1.2)
lines("plinth", "plinth", [((x, 0, 0.05), (x, 36, 0.05)) for x in (-18, -6, 62, 74)] +
      [((x, 30, 0.05), (x, 36, 0.05)) for x in (6, 18, 30, 42, 50)] + [((-30, 30, 0.05), (86, 30, 0.05))])
box("threshold", "stone", 0, -T, W, T, 0, Z0)
for n, deep in ((1, [16]), (2, [26, 14]), (3, [32, 21, 11])):
    for i in range(n):
        box("steps", "stone", -14 + i * 3, 0, W + 28 - i * 6, deep[i], (Z0 / n) * i, Z0 / n, bevel=1, variant=f"porch.steps={n}")
box("mat", "mat", 6, 2, W - 12, 10, Z0, 0.8, bevel=0.6)
lines("mat", "mat", [((7.4, 3.4, Z0 + 0.85), (36.6, 3.4, Z0 + 0.85)), ((36.6, 3.4, Z0 + 0.85), (36.6, 10.6, Z0 + 0.85)),
                     ((36.6, 10.6, Z0 + 0.85), (7.4, 10.6, Z0 + 0.85)), ((7.4, 10.6, Z0 + 0.85), (7.4, 3.4, Z0 + 0.85))])
for i, (x, y, a) in enumerate([(14, 6, 0.18), (26, 7.5, -0.22), (20, 4, 0.05)]):
    o = box("letters", "paper", x - 4, y - 2.6, 8, 5.2, Z0 + 0.8 + i * 0.25, 0.3, variant=f"@letters>={i + 1}")
    # turn each envelope about its own middle
    me = o.data
    rot = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((-x, -y, 0))
    me.transform(rot)

# ---------------- the hall behind the door (seen through the doorway) ----------------
box("hall", "hall", WALL_L + 4, -T - D + 4, WALL_R - WALL_L - 8, D - 4, Z0 - 2, 2)
lines("hall", "hall", [((x, -T - D + 4, Z0 + 0.05), (x, -T, Z0 + 0.05)) for x in range(WALL_L + 8, WALL_R - 4, 6)])
# the back wall's inside face and a picture on it (behind you when you stand in the hall, so cut away then)
box("hall back", "hall", WALL_L + 4, -T - D + 4, WALL_R - WALL_L - 8, 0.6, Z0, WALL_TOP - 1 - Z0)
box("hall back", "windowbox", 12, -T - D + 4.6, 22, 1, 58, 28)
box("hall", "rug", 9, -62, W - 18, 38, Z0, 0.35)
# floor lamp placed past the console and coats on the right hall wall, completely clear of the door's inward swing
cyl("hall", "glow", 66, -60, 4.4, Z0 + 36, 6, segs=20)
cyl("hall", "hall", 66, -60, 0.5, Z0, 36, segs=8)

# ---------------- the door ----------------
LAYOUT = {
    "panel4": dict(panels=[(5, 19.5, 64, DOOR_TOP - 6), (24.5, 39, 64, DOOR_TOP - 6), (5, 19.5, Z0 + 6, 44), (24.5, 39, Z0 + 6, 44)], box=(49, 56), pivot=87.2),
    "glazed": dict(panels=[(5, 19.5, Z0 + 6, 26), (24.5, 39, Z0 + 6, 26)], glass=(6, 38, 62, DOOR_TOP - 6), box=(30, 36), pivot=52),
    "plank": dict(planks=True, box=(49, 56), pivot=87.2),
    "flush": dict(grooves=(30, 80), box=(49, 56), pivot=87.2),
}
X = lambda u: HX - u  # noqa: E731  (the leaf's own u runs from the hinge side)
FACE = HY + t  # the leaf's outer face, y = -10.6
box("door", "door", 0, HY, W, t, Z0 + 0.45, H - 0.45)
for style, lay in LAYOUT.items():
    v = f"leaf.style={style}"
    for u0, u1, z0, z1 in lay.get("panels", []):
        box("door", "door", X(u1), FACE, u1 - u0, 0.8, z0, z1 - z0, variant=v)
        y = FACE + 0.85
        a, b = X(u1) + 1.8, X(u0) - 1.8
        lines("door", "door", [((a, y, z0 + 1.8), (b, y, z0 + 1.8)), ((b, y, z0 + 1.8), (b, y, z1 - 1.8)), ((b, y, z1 - 1.8), (a, y, z1 - 1.8)), ((a, y, z1 - 1.8), (a, y, z0 + 1.8))], variant=v)
    if lay.get("planks"):
        u = 7.3
        segs = []
        while u < W - 1:
            segs.append(((X(u), FACE + 0.05, Z0), (X(u), FACE + 0.05, DOOR_TOP)))
            u += 7.3
        lines("door", "door", segs, variant=v, tone="lo")
    if lay.get("grooves"):
        lines("door", "door", [((0, FACE + 0.05, z), (W, FACE + 0.05, z)) for z in lay["grooves"]], variant=v)
    if lay.get("glass"):
        u0, u1, z0, z1 = lay["glass"]
        # the pane sits in a hole through the leaf: drawn proud of the face here, which reads the same from outside
        box("door", "glass", X(u1), HY + t * 0.3, u1 - u0, t * 0.4 + 0.4, z0, z1 - z0, variant=v)
        y = FACE + 0.45
        xm, zm = (X(u0) + X(u1)) / 2, (z0 + z1) / 2
        lines("door", "door", [((xm, y, z0), (xm, y, z1)), ((X(u1), y, zm), (X(u0), y, zm)), ((X(u1), y, z0), (X(u0), y, z0)), ((X(u0), y, z0), (X(u0), y, z1)),
                               ((X(u0), y, z1), (X(u1), y, z1)), ((X(u1), y, z1), (X(u1), y, z0))], variant=v, tone="mid")
    b0, b1 = lay["box"]
    # letterbox, rose, escutcheon
    box("door", "finish", X(31), FACE, 18, 0.6, b0, b1 - b0, variant=v)
    box("door", "finish", X(29.8), FACE + 0.6, 15.6, 0.5, b0 + 1.6, b1 - b0 - 3.2, variant=v)
    # the knocker: back plate, stud, pivot block and the ring (hanging straight down)
    pv = lay["pivot"]
    kv = f"{v};knocker=ring"
    box("door", "finish", W / 2 - 2.6, FACE, 5.2, 1, pv - 1.2, 10, variant=kv)
    box("door", "finish", W / 2 - 0.9, FACE, 1.8, 2.2, pv - 12, 2, variant=kv)
    box("door", "finish", W / 2 - 1.2, FACE + 1, 2.4, 1.4, pv - 1, 2, variant=kv)
    ring_ = torus("door", "finish", (W / 2, FACE + 1.9, pv - 4.6), (1, 0, 0), (0, 0, 1), 4.6, 0.95, variant=kv)
    ring_["anim"], ring_["pivot"] = "knocker", [W / 2, FACE + 1.9, pv]  # it swings out toward the street about here
    # the closed tag (state), with its words painted on by the app
    zt = 44 if lay.get("glass") else 68
    tv = f"{v};@closed=true"
    box("door", "tag", X(31), FACE + 1.6, 18, 0.4, zt, 8, variant=tv)
    lines("door", "tag", [((X(17), FACE + 1.8, zt + 8), (X(22), FACE + 1.2, zt + 12)), ((X(22), FACE + 1.2, zt + 12), (X(27), FACE + 1.8, zt + 8))], variant=tv, tone="mid")
    plane_y("door", "tag", X(31) + 0.6, X(13) - 0.6, FACE + 2.05, zt + 0.6, zt + 7.4, variant=tv, text="tag")
box("door", "finish", X(40.8), FACE, 3.6, 0.7, 49.4, 4.2)
box("door", "finish", X(40.1), FACE, 2.2, 0.5, 44, 3)
ball("door", "finish", (X(39), HY + t + 3, 51.5), 1.7, variant="handle.style=knob")
box("door", "finish", X(39.6), FACE + 0.7, 1.2, 1.7, 50.8, 1.4, variant="handle.style=lever")
box("door", "finish", X(39.6), FACE + 2.4, 7.6, 1, 50.8, 1.4, variant="handle.style=lever")
for z in (22, 60, 96):
    cyl("hinges", "finish", HX, HY, 0.9, z, 7, segs=10)

# ---------------- the inside of the house (round 6.4: seen when you open your own door) ----------------
# plaster on the inside of the front wall (round the door and the window) and of the right wall
LI = -T - 0.6
for x, w_, z, h in [(WALL_L + 4, -22.5 - (WALL_L + 4), 0, WALL_TOP - 1), (-9.5, 9.5, 0, WALL_TOP - 1), (W, WALL_R - 4 - W, 0, WALL_TOP - 1),
                    (-22.5, 13, 0, 44), (-22.5, 13, 92, WALL_TOP - 1 - 92), (0, W, 0, Z0), (0, W, DOOR_TOP, WALL_TOP - 1 - DOOR_TOP)]:
    box("lining", "hall", x, LI, w_, 0.6, z, h)
box("lining", "hall", WALL_R - 4.6, -T - D + 4, 0.6, D - 4, 0, WALL_TOP - 1)
box("lining", "frame", WALL_L + 4, LI - 1.2, WALL_R - WALL_L - 8.6, 1.2, Z0, 5)  # skirting
# curtains either side of the window, on a rod
for x0_, x1_ in ((-27.5, -21), (-11, -4.5)):
    box("curtains", "rug", x0_, -T - 4.4, x1_ - x0_, 1, 38, 58)
cyl("curtains", "finish", -28.5, -T - 4, 0.5, 96, 0.8, segs=8)
box("curtains", "finish", -28.5, -T - 4.2, 25, 0.6, 96, 0.8)
# hall furniture: a console table with a lamp and a plant, coats on hooks, an umbrella stand
box("hall", "windowbox", 56, -T - 9, 18, 8, 38, 1.6, bevel=0.3)
for lx_, ly_ in ((57, -T - 8.4), (72, -T - 8.4), (57, -T - 2.4), (72, -T - 2.4)):
    box("hall", "windowbox", lx_, ly_, 1.4, 1.4, Z0, 38 - Z0)
cyl("hall", "finish", 70, -T - 5, 0.4, 39.6, 9, segs=8)
cyl("hall", "glow", 70, -T - 5, 3.2, 48, 5, segs=16, r2=2.2)
cyl("hall", "planter", 60, -T - 5, 2.2, 39.6, 4, segs=14)
ball("hall", "leaf", (60, -T - 5, 46.5), 3.4)
for zc, yc, c in ((84, -34, "rug"), (84, -44, "finish")):
    box("hall", "frame", WALL_R - 6, yc - 0.5, 1.4, 1, zc + 2, 1.6)
    box("hall", c, WALL_R - 9, yc - 3.5, 3.6, 7, zc - 30, 32, bevel=1)
cyl("hall", "windowbox", -10, -T - 6, 2.6, Z0, 14, segs=14)
for dx_ in (-0.8, 0.8):
    cyl("hall", "finish", -10 + dx_, -T - 6, 0.35, Z0 + 8, 14, segs=6)
# the door's inside: knob, thumb turn, and the letterbox's inner flap (it lifts when someone knocks)
INNER = HY  # the leaf's inside face, y = -14
box("door", "finish", X(40.8), INNER - 0.7, 3.6, 0.7, 49.4, 4.2)
ball("door", "finish", (X(39), INNER - 3, 51.5), 1.7)
box("door", "finish", X(40.6), INNER - 0.6, 3.2, 0.6, 58, 3.4)
box("door", "finish", X(39.5), INNER - 1.8, 1, 1.2, 58.6, 2.2)
for style, lay in LAYOUT.items():
    b0, b1 = lay["box"]
    flap = box("door", "finish", X(30.5), INNER - 0.9, 17, 0.7, b0 + 0.6, b1 - b0 - 1.2, variant=f"leaf.style={style}")
    flap["anim"] = "flap"
# the visitor's board: their name, standing on your top step and facing your door (you see it when you open)
vw, vx0, vy, vz = 24, W / 2 - 12, 9, Z0 + 4
for vx_ in (vx0 + 3, vx0 + vw - 4):
    box("visitor", "finish", vx_, vy + 1, 1, 1, Z0, 5, variant="@visitor=true", sign="vleft" if vx_ < W / 2 else "vright")
box("visitor", "visitorsign", vx0, vy, vw, 1.6, vz, 10, bevel=0.4, variant="@visitor=true", sign="vboard")
plane_y("visitor", "visitorsign", vx0 + 2, vx0 + vw - 2, vy - 0.05, vz + 1.5, vz + 8.5, variant="@visitor=true", facing=-1, text="visitor", sign="vboard")

# ---------------- the front wall, with the door and window openings ----------------
SPLIT = DOOR_TOP + 6
WIN = dict(x0=-22.5, x1=-9.5, z0=44, z1=92)
wx0, wx1, wz0, wz1 = WIN["x0"], WIN["x1"], WIN["z0"], WIN["z1"]
box("walls", "wall", WALL_L, -T, wx0 - WALL_L, T, 0, SPLIT)          # left of the window
box("walls", "wall", wx0, -T, wx1 - wx0, T, 0, wz0, variant="details.window=true")    # under the window
box("walls", "wall", wx0, -T, wx1 - wx0, T, wz1, SPLIT - wz1, variant="details.window=true")  # over it
box("walls", "wall", wx0, -T, wx1 - wx0, T, 0, SPLIT, variant="details.window=false")  # no window: solid
box("walls", "wall", wx1, -T, -wx1, T, 0, SPLIT)                      # between window and door
box("walls", "wall", W, -T, WALL_R - W, T, 0, SPLIT)
box("walls", "wall", 0, -T, W, T, DOOR_TOP, SPLIT - DOOR_TOP)
box("walls", "wall", WALL_L, -T, WALL_R - WALL_L, T, SPLIT, WALL_TOP - SPLIT)
box("walls", "wall", WALL_L - 1.2, -T - 1.2, WALL_R - WALL_L + 2.4, T + 2.4, WALL_TOP, 2.4, bevel=0.6)
box("walls", "wall", WALL_L, 0, -WALL_L - 14, 1.2, 0, 6)
box("walls", "wall", W + 14, 0, WALL_R - W - 14, 1.2, 0, 6)
# the wall's texture, on the front face; it stops at the door frame and goes round the window
yl = 0.06
for frame_style, edge in (("classic", 6), ("plain", 2)):
    def rows(z):
        spans = [(WALL_L, -edge), (W + edge, WALL_R)] if z < SPLIT else [(WALL_L, WALL_R)]
        out = []
        for a, b in spans:
            if wz0 - 3 < z < wz1 + 3 and a < wx1:  # around the window and its frame
                out += [(a, wx0 - 1.4), (wx1 + 1.4, b)]
            else:
                out.append((a, b))
        return out
    siding, brick = [], []
    for z in range(8, WALL_TOP, 8):
        if z != SPLIT:
            siding += [((a, yl, z), (b, yl, z)) for a, b in rows(z)]
    for row, z in enumerate(range(4, WALL_TOP, 4)):
        if z != SPLIT:
            brick += [((a, yl, z), (b, yl, z)) for a, b in rows(z)]
        for a, b in rows(z):
            x = a + (4.5 if row % 2 else 9)
            while x < b - 1:
                brick.append(((x, yl, z - 4), (x, yl, z)))
                x += 9
    lines("walls", "wall", siding, variant=f"wall.style=siding;frame.style={frame_style}", name="siding")
    lines("walls", "wall", brick, variant=f"wall.style=brick;frame.style={frame_style}", name="brick")

# ---------------- the rest of the house: sides, back and the flat roof ----------------
box("side wall", "wall", WALL_R - 4, -T - D, 4, D, 0, WALL_TOP)
box("left wall", "wall", WALL_L, -T - D, 4, D, 0, WALL_TOP)
box("back wall", "wall", WALL_L + 4, -T - D, WALL_R - WALL_L - 8, 4, 0, WALL_TOP)
FLAT = "roofStyle=parapet"
box("roof deck", "deck", WALL_L, -T - D, WALL_R - WALL_L - 4, D, WALL_TOP - 1, 1, variant=FLAT)
box("back parapet", "wall", WALL_L, -T - D, WALL_R - WALL_L, 4, WALL_TOP, 16, variant=FLAT)
box("left parapet", "wall", WALL_L, -T - D, 4, D + T, WALL_TOP, 16, variant=FLAT)
box("right parapet", "wall", WALL_R - 4, -T - D, 4, D, WALL_TOP, 16, variant=FLAT)
box("chimney", "chimney", WALL_R - 26, -T - 52, 12, 9, WALL_TOP, 30, bevel=0.4, variant=FLAT)
box("chimney", "chimney", WALL_R - 26.8, -T - 52.8, 13.6, 10.6, WALL_TOP + 30, 1.8, bevel=0.4, variant=FLAT)
cyl("chimney", "chimneypot", WALL_R - 22.5, -T - 47.5, 1.4, WALL_TOP + 31.8, 4.2, segs=10, variant=FLAT)
cyl("chimney", "chimneypot", WALL_R - 17.5, -T - 47.5, 1.4, WALL_TOP + 31.8, 3.4, segs=10, variant=FLAT)
box("skylight", "skylight", 6, -T - 50, 22, 18, WALL_TOP, 5, bevel=0.4, variant=FLAT)
box("skylight", "glow", 8, -T - 48, 18, 14, WALL_TOP + 5, 1.4, variant=FLAT)
for px, py in ((-14, -T - 14), (40, -T - 60)):
    box("roof planters", "planter", px, py, 12, 6, WALL_TOP, 6, bevel=0.3, variant=FLAT)
    ball("roof planters", "leaf", (px + 3, py + 3, WALL_TOP + 9), 3.4, variant=FLAT)
    ball("roof planters", "leaf", (px + 8, py + 3, WALL_TOP + 10), 3.8, variant=FLAT)
L, R = WALL_L - 4, WALL_R + 4
box("parapet", "wall", L + 4, -5, R - L - 8, 5, WALL_TOP, 16, variant=FLAT)
box("cornice", "cornice", L + 2, -T - 1, R - L - 4, T + 4.6, WALL_TOP - 3, 4.4, bevel=0.6, variant=FLAT)
box("cornice", "cornice", L + 2.6, -T + 3, R - L - 5.2, T - 0.6, WALL_TOP - 5.2, 2.2, bevel=0.4, variant=FLAT)
box("cornice", "cornice", L + 3, -6, R - L - 6, 7.6, WALL_TOP + 16, 2.6, bevel=0.6, variant=FLAT)

# ---------------- pitched roofs (round 6.5): clay tiles or slate, over the whole house ----------------
# Courses of tiles stepped in from both eaves up to a ridge, as the SVG kit drew them, but spanning the house's full
# depth; gable ends close the triangles over the side walls; a gutter runs along the front eave; the chimney stands
# on the ridge. Colour role "roof" (the spec's roof colour).
for style, n, H, gap in (("tiles", 10, 42, 9), ("slate", 13, 38, 7)):
    v = f"roofStyle={style}"
    zE, yF, yB = WALL_TOP + 2.4, 4.5, -T - D - 4.5
    yR, dz = (yF + yB) / 2, H / n
    step = (yF - yR) / n
    for k in range(n):
        y0, y1, z = yB + step * k, yF - step * k, zE + dz * k
        box("roof", "roof", L, y0, R - L, y1 - y0, z, dz * 1.02, bevel=0 if style == "slate" else 0.35, variant=v)
        # joints on the front face of each course, offset every other course
        segs, x = [], L + (gap / 2 if k % 2 else gap)
        while x < R - 1:
            segs.append(((x, y1 + 0.05, z + 0.2), (x, y1 + 0.05, z + dz)))
            x += gap
        lines("roof", "roof", segs, variant=v, tone="lo")
        # the gable ends: the side walls carried up under each course
        for gx in (WALL_L, WALL_R - 4):
            box("roof", "wall", gx, y0 + 4.5, 4, max(0.1, (y1 - y0) - 9), z - 2.4, dz * 1.02, variant=v)
    box("roof", "ridge" if style == "slate" else "roof", L, yR - 2, R - L, 4, zE + H, 2.6, bevel=0.5, variant=v)
    box("roof", "gutter", L - 0.6, yF - 0.2, R - L + 1.2, 1.8, zE - 2.6, 2.4, variant=v)
    cx_ = WALL_R - 20
    box("chimney", "chimney", cx_, yR - 4, 9, 8, zE + H - 2, 18, bevel=0.4, variant=v)
    box("chimney", "chimney", cx_ - 0.8, yR - 4.8, 10.6, 9.6, zE + H + 16, 1.6, bevel=0.4, variant=v)
    cyl("chimney", "chimneypot", cx_ + 2.6, yR, 1.3, zE + H + 17.6, 4.2, segs=10, variant=v)
    cyl("chimney", "chimneypot", cx_ + 6.4, yR, 1.3, zE + H + 17.6, 3.4, segs=10, variant=v)

# ---------------- the window ----------------
wv = "details.window=true"
box("window", "glass", wx0, -2, wx1 - wx0, 0.4, wz0, wz1 - wz0, variant=wv)
for x, y, w, d, z, h in [(wx0 - 1.2, -1.6, 1.2, 2, wz0, wz1 - wz0), (wx1, -1.6, 1.2, 2, wz0, wz1 - wz0), (wx0 - 1.2, -1.6, wx1 - wx0 + 2.4, 2, wz1, 1.4),
                         (wx0 - 1.2, -1.6, wx1 - wx0 + 2.4, 2, wz0 - 0.4, 0.4), (wx0, -1.6, wx1 - wx0, 2, (wz0 + wz1) / 2 - 0.6, 1.2),
                         ((wx0 + wx1) / 2 - 0.4, -1.6, 0.8, 2, wz0, wz1 - wz0)]:
    box("window", "frame", x, y, w, d, z, h, variant=wv)
box("window", "frame", wx0 - 2, 0, wx1 - wx0 + 4, 2.6, wz0 - 2.2, 1.8, bevel=0.3, variant=wv)
box("window", "windowbox", wx0 - 1, 0, wx1 - wx0 + 2, 4, wz0 - 9, 6.4, bevel=0.3, variant=wv)
for i in range(4):
    ball("window", "leaf", (wx0 + 1.5 + i * 3.4, 2, wz0 - 1.8 + (i % 2) * 0.8), 1.9, variant=wv)

# ---------------- the postbox ----------------
pb = "details.postbox=true"
box("postbox", "postbox", W + 17, 0, 12, 4, 30, 13, bevel=0.4, variant=pb)
box("postbox", "postbox", W + 16.4, 0, 13.2, 4.6, 43, 1.4, bevel=0.4, variant=pb)
box("postbox", "slot", W + 19.5, 4, 7, 0.4, 39, 1.4, variant=pb)

# ---------------- the door frame ----------------
cv = "frame.style=classic"
box("architrave", "frame", -6, 0, 6, 2, Z0, H + 6, bevel=0.5, variant=cv)
box("architrave", "frame", W, 0, 6, 2, Z0, H + 6, bevel=0.5, variant=cv)
box("architrave", "frame", -7, 0, W + 14, 2, DOOR_TOP, 6, bevel=0.5, variant=cv)
box("architrave", "frame", -6.6, 0, 7.2, 2.6, Z0, 9, bevel=0.4, variant=cv)
box("architrave", "frame", W - 0.6, 0, 7.2, 2.6, Z0, 9, bevel=0.4, variant=cv)
box("architrave", "frame", -9, 0, W + 18, 4, DOOR_TOP + 6, 2.6, bevel=0.6, variant=cv)
pv_ = "frame.style=plain"
box("architrave", "frame", -2, 0, 2, 1.4, Z0, H + 2, bevel=0.3, variant=pv_)
box("architrave", "frame", W, 0, 2, 1.4, Z0, H + 2, bevel=0.3, variant=pv_)
box("architrave", "frame", -2, 0, W + 4, 1.4, DOOR_TOP, 2, bevel=0.3, variant=pv_)

# ---------------- the name sign: built 24 wide; the app stretches it to the name ----------------
# Nestled cleanly in the frieze band between the classic architrave top (114.6) and the cornice lower molding (124.8)
z0s, hs, ws = 115.0, 9.4, 24
x0s = W / 2 - ws / 2
# board: clean solid architectural plaque (no bevel double-lines or bulky vertical battens)
box("sign", "sign", x0s, 0, ws, 1.4, z0s, hs, bevel=0.0, variant="sign.style=board", sign="board")
plane_y("sign", "sign", x0s + 0.5, x0s + ws - 0.5, 1.44, z0s + 0.45, z0s + hs - 0.45, variant="sign.style=board", text="sign", sign="board")
# plate: sleek thin metal/enamel plaque with four subtle corner pins
box("sign", "sign", x0s + 0.6, 0, ws - 1.2, 0.7, z0s + 0.3, hs - 0.6, bevel=0.0, variant="sign.style=plate", sign="board")
for sx, sz in ((x0s + 2.0, z0s + hs - 1.6), (x0s + ws - 2.0, z0s + hs - 1.6), (x0s + 2.0, z0s + 1.6), (x0s + ws - 2.0, z0s + 1.6)):
    o = ball("sign", "finish", (sx, 0.76, sz), 0.34, variant="sign.style=plate", segs=(8, 6))
    o["sign"] = "left" if sx < W / 2 else "right"
plane_y("sign", "sign", x0s + 2.6, x0s + ws - 2.6, 0.74, z0s + 0.6, z0s + hs - 0.6, variant="sign.style=plate", text="sign", sign="board")
# painted: flush cream/plaster architectural plaque with crisp ink lettering
box("sign", "sign", x0s + 0.6, 0, ws - 1.2, 0.5, z0s + 0.3, hs - 0.6, bevel=0.0, variant="sign.style=painted", sign="board")
plane_y("sign", "sign", x0s + 1.0, x0s + ws - 1.0, 0.54, z0s + 0.6, z0s + hs - 0.6, variant="sign.style=painted", text="sign", sign="board")

# ---------------- bell, lantern ----------------
bv = "bell=round"
box("bell", "finish", W + 9.5, 0, 5, 1, 50, 9, bevel=0.3, variant=bv)
cyl_y("bell", "finish", W + 12, 1, 1.6, 54.5, 0.5, segs=16, variant=bv)
lx, ly = W + 22, 9
for style in ("hex", "globe"):
    v = f"lantern={style}"
    box("lantern", "finish", lx - 3, 0, 6, 1.4, 86, 14, bevel=0.3, variant=v)
    box("lantern", "finish", lx - 1, 1.4, 2, ly - 1.4, 96, 2, variant=v)
cyl("lantern", "finish", lx, ly, 0.5, 92.4, 3.6, segs=8, variant="lantern=hex")
cyl("lantern", "finish", lx, ly, 6.6, 90, 2.4, segs=6, variant="lantern=hex", bevel=0.3)
cyl("lantern", "glow", lx, ly, 5, 76, 14, segs=6, variant="lantern=hex")
lines("lantern", "finish", [((lx + 5.05 * math.cos(a), ly + 5.05 * math.sin(a), 76), (lx + 5.05 * math.cos(a), ly + 5.05 * math.sin(a), 90)) for a in [i * math.pi / 3 for i in range(6)]], variant="lantern=hex", tone="mid")
cyl("lantern", "finish", lx, ly, 5.6, 74.4, 1.6, segs=6, variant="lantern=hex")
cyl("lantern", "finish", lx, ly, 1.6, 71.8, 2.6, segs=8, variant="lantern=hex")
cyl("lantern", "finish", lx, ly, 0.5, 89, 7, segs=8, variant="lantern=globe")
cyl("lantern", "finish", lx, ly, 2.4, 88, 1.4, segs=14, variant="lantern=globe")
ball("lantern", "glow", (lx, ly, 82.5), 5.6, variant="lantern=globe", segs=(24, 16))

# ---------------- pots and the doorstep friend ----------------
px_, py_ = W + 22, 8
cyl("pots", "pot", px_, py_, 3.6, 0, 7, segs=16, variant="details.pots=2", bevel=0.3)
cyl("pots", "pot", px_, py_, 4, 7, 1, segs=16, variant="details.pots=2")
cyl("pots", "plant", px_, py_, 0.5, 8, 6, segs=8, variant="details.pots=2")
ball("pots", "plant", (px_, py_, 17.5), 4.6, variant="details.pots=2")
cx, cy, cz, k = -8, 8, Z0, 2
plant = "prop=plant|cat;@catnight=false"  # a plant by day; a cat curls up there at night
cyl("prop", "planter", cx, cy, 3, cz, 5.2, segs=16, variant=plant, bevel=0.3)
cyl("prop", "planter", cx, cy, 3.4, cz + 5.2, 0.9, segs=16, variant=plant)
for c_, r_ in (((cx - 1.6, cy, cz + 9), 2.6), ((cx + 1.7, cy + 0.4, cz + 10.2), 2.9), ((cx, cy - 0.6, cz + 12.6), 2.5)):
    ball("prop", "leaf", c_, r_, variant=plant)
cat = "prop=cat;@night=true"
ring = [(cx + 4 * k * math.cos(2 * math.pi * i / 22), cy + 4 * k * math.sin(2 * math.pi * i / 22) * 0.78) for i in range(22)]
prism("prop", "cat", ring, cz, 2.6 * k, variant=cat, smooth=True)
cyl("prop", "cat", cx + 2.6 * k, cy + 1.8 * k, 1.9 * k, cz + 0.8 * k, 2.4 * k, segs=16, variant=cat)
prism("prop", "cat", [(cx + 1.4 * k, cy + 2.2 * k), (cx + 2.2 * k, cy + 1.6 * k), (cx + 1.9 * k, cy + 2.6 * k)], cz + 3.2 * k, 1.4 * k, variant=cat)
prism("prop", "cat", [(cx + 3.4 * k, cy + 2.4 * k), (cx + 4 * k, cy + 1.6 * k), (cx + 4.1 * k, cy + 2.6 * k)], cz + 3.2 * k, 1.4 * k, variant=cat)
tail = [(cx + 4.8 * k * math.cos((-0.3 + i * 0.17) * math.pi), cy + 3.6 * k * math.sin((-0.3 + i * 0.17) * math.pi), cz + 0.9 * k) for i in range(11)]
tube("prop", "cat", tail, 0.6, variant=cat)

# ---------------- door-swing collision guard ----------------
# The door (width W) pivots inward about (HX, HY) across x in [-1, HX + 2], y <= HY. Ensure no tall hall furniture
# enters its swept cylinder (radius W + 4).
for o in bpy.data.objects:
    if o.type != "MESH" or o.get("part") != "hall":
        continue
    verts = [o.matrix_world @ v.co for v in o.data.vertices]
    if not verts or max(v.z for v in verts) <= Z0 + 1.0:
        continue
    for v in verts:
        if v.y < HY and -1.0 <= v.x <= HX + 2.0 and math.hypot(v.x - HX, v.y - HY) < W + 4.0:
            raise RuntimeError(f"Hall object {o.name} encroaches on door swing arc at ({v.x:.1f}, {v.y:.1f}, {v.z:.1f})")

# ---------------- export ----------------
# The kit's drawings are mirror-image of a right-handed world (from the street its +x is on your right). Mirror y so the
# model looks the same in Blender and WebGL. In the glTF (y up), a kit point (x, y, z) is then at (x, z, y); `lines` and
# `explode` stay in kit coordinates and the app maps them the same way.
for o in bpy.data.objects:
    if o.type == "MESH":
        o.data.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
        o.data.flip_normals()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_extras=True, export_yup=True, export_apply=True,
                          export_materials="EXPORT", use_selection=False)
if BLEND:
    import os
    if os.path.exists(BLEND):
        os.remove(BLEND)  # no .blend1 backups next to it
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print(f"wrote {OUT} with {len(bpy.data.objects)} objects")
