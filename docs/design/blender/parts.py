# Small modelling helpers for Knock Knock's Blender scripts (round 6.3): solids made with bmesh, named and tagged with the
# custom properties the 3D module reads from the glTF (node extras). Coordinates are the kit's: x right, y toward the
# street, z up; scripts mirror y on export (see export()) so models match the SVG kit's drawings.
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

_mats, _count = {}, {}


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


def material(role, colours):
    if role not in _mats:
        m = bpy.data.materials.new(role)
        h = colours.get(role, "#cccccc").lstrip("#")
        m.diffuse_color = (*[(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)], 1)
        _mats[role] = m
    return _mats[role]


class Maker:
    """Makes objects for one group (`group` names the custom property that groups them: part for a house, kind for a
    street piece), coloured by role."""

    def __init__(self, group, colours):
        self.group, self.colours = group, colours

    def emit(self, bm, name, role, smooth=False, **extra):
        _count[name] = _count.get(name, 0) + 1
        mesh = bpy.data.meshes.new(f"{name}.{_count[name]}")
        bm.to_mesh(mesh)
        bm.free()
        if smooth:
            for p in mesh.polygons:
                p.use_smooth = True
        mesh.materials.append(material(role, self.colours))
        obj = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj[self.group], obj["role"] = name, role
        if smooth:
            obj["smooth"] = 1
        for k, v in extra.items():
            obj[k] = v
        return obj

    def box(self, name, role, x, y, w, d, z, h, bevel=0.0, **extra):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector((w, d, h)), verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector((x + w / 2, y + d / 2, z + h / 2)), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, w / 2.1, d / 2.1, h / 2.1), segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
        return self.emit(bm, name, role, **extra)

    def cyl(self, name, role, x, y, r, z, h, segs=16, r2=None, **extra):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
        bmesh.ops.translate(bm, vec=Vector((x, y, z + h / 2)), verts=bm.verts)
        return self.emit(bm, name, role, **extra)

    def ball(self, name, role, c, r, scale=(1, 1, 1), segs=(20, 12), **extra):
        """A sphere, or an ellipsoid with `scale` (a columnar canopy)."""
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=r)
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
        bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
        return self.emit(bm, name, role, smooth=True, **extra)

    def rod(self, name, role, a, b, r, segs=8, **extra):
        """A round rod from point a to point b (bike tubes, railings)."""
        a, b = Vector(a), Vector(b)
        d = b - a
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
        return self.emit(bm, name, role, smooth=True, **extra)

    def plane_y(self, name, role, x0, x1, y, z0, z1, **extra):
        """A flat rectangle facing the street, with texture coordinates, for words the app paints on (extra: text=...)."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new(p) for p in [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]])
        f.normal_update()
        if f.normal.y < 0:
            f.normal_flip()
        uv = bm.loops.layers.uv.new()
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0))
        return self.emit(bm, name, role, **extra)

    def torus(self, name, role, c, axis_u, axis_v, R, r, n=32, m=10, **extra):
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
                p, q = rings[i], rings[(i + 1) % n]
                bm.faces.new((p[j], q[j], q[(j + 1) % m], p[(j + 1) % m]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.emit(bm, name, role, smooth=True, **extra)


def export(path, blend=None):
    """Mirror y (the kit's drawings are mirror-image of a right-handed world), then write the glTF (and a .blend)."""
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
            o.data.flip_normals()
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_extras=True, export_yup=True, export_apply=True, export_materials="EXPORT", use_selection=False)
    if blend:
        import os
        if os.path.exists(blend):
            os.remove(blend)
        bpy.ops.wm.save_as_mainfile(filepath=blend)
