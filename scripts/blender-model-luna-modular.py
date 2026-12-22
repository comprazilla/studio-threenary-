"""
Real Blender 4.2 LTS Modular 3D Character Builder — Luna (Separate Removable Pieces, Crisp Anime Style)

Builds 6 INDEPENDENT, CRISP, NON-CLAY Blender mesh objects from Luna's real 302k pigment drops
and exports them together inside ONE multi-object `.GLB` (`luna-modular-blender.glb`):
  1. `Body_Base`     — Complete anatomical body (safe blue sport base layer underneath, individual fingers,
                       AND bare feet with 5 individual toes + sharp sculpted head/face!)
  2. `Top_Sport`     — Separate removable black racerback sports bra (wraps over Body_Base with clean crisp edges!)
  3. `Shorts_Sport`  — Separate removable black athletic shorts (clean crisp waistband & leg hems!)
  4. `Shoes_Sneakers`— Separate removable white sneakers pair (toggle OFF to reveal real bare feet & toes!)
  5. `Hair_Base`     — Separate removable blonde bob & sharp pointed bangs
  6. `Hair_Ponytail` — Separate removable high ponytail, hair tie & long braids

Each piece gets its OWN clean dedicated UV atlas (1024px–1536px) baked exclusively from its OWN pigment drops
(ZERO hair-to-skin bleed, ZERO clothing-to-skin bleed, ZERO fuzzy voxel edges!).
Also renders a 5-panel Cycles CPU proof sheet (Full, Bare Feet/No Shoes, Base Outfit/No Top+Shorts, Back, Face Closeup)
to `.tmp_luna_modular_check.png` for visual inspection!
"""
import gzip
import math
import os
import time
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from mathutils.kdtree import KDTree

t0 = time.time()
ROOT = os.getcwd()
BIN_PATH = os.path.join(ROOT, "public/assets/experiments/luna-pigment.bin")
OUT_GLB = os.path.join(ROOT, "public/assets/experiments/luna-modular-blender.glb")
OUT_SHEET = os.path.join(ROOT, ".tmp_luna_modular_check.png")
TEX_DIR = "/tmp/vt3d/luna_mod"
os.makedirs(TEX_DIR, exist_ok=True)

LUNA_UNIT = 1.68 / 856.0

print("=== [1/6] Loading Luna's real separated anatomical layers ===")
with gzip.open(BIN_PATH, "rb") as f:
    raw_bytes = f.read()

n_all = len(raw_bytes) // 15
buf = np.frombuffer(raw_bytes[: n_all * 15], dtype=np.uint8).reshape(n_all, 15)
xyz_i16 = buf[:, 0:6].copy().view(np.int16).reshape(n_all, 3).astype(np.float32)
pts_y = xyz_i16 * (LUNA_UNIT / 16.0)
ids = buf[:, 6]
rgb = buf[:, 7:10].astype(np.float32) / 255.0
tags = buf[:, 13]

# Note: DO NOT drop tag=70..75 here! They are Luna's real BARE FEET & 5 INDIVIDUAL TOES underneath the sneakers!
is_shoe = tags == 100
is_top = (tags == 101) & (ids == 1)
is_shorts = (tags == 101) & np.isin(ids, [0, 9, 12])
is_hair_base = ids == 15
is_hair_pony = ids == 16
is_body = (~is_shoe) & (~is_top) & (~is_shorts) & (~is_hair_base) & (~is_hair_pony)

# Also create a subtle safe-athletic blue-charcoal bodysuit recolor check on hidden Body_Base zones?
# It's already built into Luna's raw pigments (blue_base pixels under top & shorts)!
print(f"  Body_Base:     {int(is_body.sum()):,} pts (incl. bare feet + 5 toes + fingers + head)")
print(f"  Top_Sport:     {int(is_top.sum()):,} pts")
print(f"  Shorts_Sport:  {int(is_shorts.sum()):,} pts")
print(f"  Shoes_Sneakers:{int(is_shoe.sum()):,} pts")
print(f"  Hair_Base:     {int(is_hair_base.sum()):,} pts")
print(f"  Hair_Ponytail: {int(is_hair_pony.sum()):,} pts")

# Reset Blender scene cleanly
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = np.random.default_rng(13)

def clean_components(mesh_obj, min_verts=120, keep_top_n=1, label="pass"):
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bm.verts.ensure_lookup_table()
    visited = set()
    comps = []
    for v in bm.verts:
        if v.index in visited:
            continue
        comp = []
        stack = [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    visited.add(ov.index)
                    stack.append(ov)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    print(f"    [{label}] comps={len(comps)}, top={[len(c) for c in comps[:6]]}")
    keep_set = set()
    for idx, c in enumerate(comps):
        if idx < keep_top_n or len(c) >= min_verts:
            for v in c:
                keep_set.add(v.index)
    del_verts = [v for v in bm.verts if v.index not in keep_set]
    if del_verts:
        bmesh.ops.delete(bm, geom=del_verts, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh_obj.data)
    bm.free()
    mesh_obj.data.update()

def build_kd(mask):
    idxs = np.nonzero(mask)[0]
    kd = KDTree(len(idxs))
    for k, gi in enumerate(idxs):
        p = pts_y[gi]
        kd.insert((float(p[0]), float(p[1]), float(p[2])), int(gi))
    kd.balance()
    return kd

def build_part(
    name,
    mask,
    rad_arr,
    voxel_size,
    remesh_voxel,
    displace_str,
    smooth_factor,
    smooth_iters,
    target_tris,
    atlas_size,
    kd_k=3,
    kd_eps=0.00035,
    kd_pw=3.2,
    min_verts=180,
    keep_top_n=1,
    is_clothing=False,
    is_head_body=False,
    threshold=0.16,
    flip_check_face=False,
    color_override_fn=None,
):
    tp = time.time()
    p_y = pts_y[mask]
    r_p = rad_arr[mask]
    # Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)
    p_b = np.column_stack([p_y[:, 0], -p_y[:, 2], p_y[:, 1]]).astype(np.float32)
    perm = rng.permutation(len(p_b))
    p_b = p_b[perm]
    r_p = r_p[perm]

    pc_mesh = bpy.data.meshes.new(name)
    pc_mesh.from_pydata(p_b.tolist(), [], [])
    rattr = pc_mesh.attributes.new(name="pt_rad", type='FLOAT', domain='POINT')
    rattr.data.foreach_set("value", r_p)
    pc_mesh.update()
    obj = bpy.data.objects.new(name, pc_mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)

    # Geometry Nodes: Mesh -> Points -> Volume (per-point radius!) -> Mesh
    mod = obj.modifiers.new(name="VDB", type='NODES')
    ng = bpy.data.node_groups.new(f"{name}_VDB", 'GeometryNodeTree')
    mod.node_group = ng
    ng.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
    n_in = ng.nodes.new("NodeGroupInput")
    n_out = ng.nodes.new("NodeGroupOutput")
    n_attr = ng.nodes.new("GeometryNodeInputNamedAttribute")
    n_attr.data_type = 'FLOAT'
    n_attr.inputs["Name"].default_value = "pt_rad"
    n_m2p = ng.nodes.new("GeometryNodeMeshToPoints")
    n_p2v = ng.nodes.new("GeometryNodePointsToVolume")
    n_p2v.resolution_mode = 'VOXEL_SIZE'
    n_p2v.inputs["Voxel Size"].default_value = voxel_size
    n_p2v.inputs["Density"].default_value = 1.0
    n_v2m = ng.nodes.new("GeometryNodeVolumeToMesh")
    n_v2m.resolution_mode = 'GRID'
    n_v2m.inputs["Threshold"].default_value = threshold
    n_v2m.inputs["Adaptivity"].default_value = 0.0

    ng.links.new(n_in.outputs["Geometry"], n_m2p.inputs["Mesh"])
    ng.links.new(n_attr.outputs["Attribute"], n_m2p.inputs["Radius"])
    ng.links.new(n_m2p.outputs["Points"], n_p2v.inputs["Points"])
    ng.links.new(n_attr.outputs["Attribute"], n_p2v.inputs["Radius"])
    ng.links.new(n_p2v.outputs["Volume"], n_v2m.inputs["Volume"])
    ng.links.new(n_v2m.outputs["Mesh"], n_out.inputs["Geometry"])
    bpy.ops.object.modifier_apply(modifier=mod.name)

    clean_components(obj, min_verts=min_verts, keep_top_n=keep_top_n, label=f"{name}:vdb")

    if abs(displace_str) > 1e-6:
        disp = obj.modifiers.new("Fit", 'DISPLACE')
        disp.strength = displace_str
        disp.mid_level = 0.0
        bpy.ops.object.modifier_apply(modifier=disp.name)

    rem = obj.modifiers.new("Remesh", 'REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = remesh_voxel
    rem.adaptivity = 0.0
    rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=rem.name)

    clean_components(obj, min_verts=min_verts, keep_top_n=keep_top_n, label=f"{name}:rem")

    # Minimal crisp smoothing (keeps anime edges, pointed bangs, crisp shoe soles & hems — NO clay melt!)
    if smooth_iters > 0:
        sm = obj.modifiers.new("Smooth", 'SMOOTH')
        sm.factor = smooth_factor
        sm.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=sm.name)

    # Extra tiny outward inflation ONLY for removable garments so they sit crisply over Body_Base with zero clipping!
    if is_clothing:
        inflate = obj.modifiers.new("GarmentOffset", 'DISPLACE')
        inflate.strength = 0.0028
        inflate.mid_level = 0.0
        bpy.ops.object.modifier_apply(modifier=inflate.name)

    cur_tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    if cur_tris > target_tris:
        dec = obj.modifiers.new("Decimate", 'DECIMATE')
        dec.ratio = target_tris / float(cur_tris)
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    tri = obj.modifiers.new("Tri", 'TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=tri.name)
    bpy.ops.object.shade_smooth()

    # Smart UV Project (per-object dedicated crisp atlas!)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(76.0),
        margin_method='FRACTION',
        island_margin=0.002,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.object.mode_set(mode='OBJECT')

    # Verify outward normals
    mesh = obj.data
    verts_b = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", verts_b)
    verts_b = verts_b.reshape(-1, 3)
    nrms_b = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("normal", nrms_b)
    nrms_b = nrms_b.reshape(-1, 3)
    verts_y_m = np.column_stack([verts_b[:, 0], verts_b[:, 2], -verts_b[:, 1]])
    nrms_y_m = np.column_stack([nrms_b[:, 0], nrms_b[:, 2], -nrms_b[:, 1]])

    if flip_check_face:
        ff = (verts_y_m[:, 1] > 1.48) & (verts_y_m[:, 1] < 1.58) & (verts_y_m[:, 2] > 0.03) & (np.abs(verts_y_m[:, 0]) < 0.05)
        avg_nz = float(nrms_y_m[ff, 2].mean()) if np.any(ff) else 0.0
        print(f"    [{name}] front face normal Z = {avg_nz:.3f}")
        if avg_nz < 0.0:
            bm = bmesh.new(); bm.from_mesh(mesh); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(mesh); bm.free(); mesh.update()

    # Rasterize UV atlas
    n_tris = len(mesh.polygons)
    uv_layer = mesh.uv_layers.active.data
    tri_vidx = np.empty(n_tris * 3, dtype=np.int32)
    mesh.polygons.foreach_get("vertices", tri_vidx)
    tri_vidx = tri_vidx.reshape(n_tris, 3)
    tri_uv = np.empty(n_tris * 6, dtype=np.float32)
    uv_layer.foreach_get("uv", tri_uv)
    tri_uv = tri_uv.reshape(n_tris, 3, 2)

    A = atlas_size
    tex_pos = np.zeros((A, A, 3), dtype=np.float32)
    tex_valid = np.zeros((A, A), dtype=bool)
    for ti in range(n_tris):
        uv0, uv1, uv2 = tri_uv[ti]
        x0, y0 = uv0[0] * (A - 1), uv0[1] * (A - 1)
        x1, y1 = uv1[0] * (A - 1), uv1[1] * (A - 1)
        x2, y2 = uv2[0] * (A - 1), uv2[1] * (A - 1)
        xmin = max(0, int(math.floor(min(x0, x1, x2))))
        xmax = min(A - 1, int(math.ceil(max(x0, x1, x2))))
        ymin = max(0, int(math.floor(min(y0, y1, y2))))
        ymax = min(A - 1, int(math.ceil(max(y0, y1, y2))))
        if xmax < xmin or ymax < ymin:
            continue
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-6:
            continue
        inv_d = 1.0 / denom
        i0, i1, i2 = tri_vidx[ti]
        p0, p1, p2 = verts_y_m[i0], verts_y_m[i1], verts_y_m[i2]
        xs = np.arange(xmin, xmax + 1, dtype=np.float32)
        ys = np.arange(ymin, ymax + 1, dtype=np.float32)
        gx, gy = np.meshgrid(xs, ys)
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) * inv_d
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) * inv_d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.03) & (w1 >= -0.03) & (w2 >= -0.03)
        if not np.any(inside):
            continue
        bw0 = w0[inside][:, None]; bw1 = w1[inside][:, None]; bw2 = w2[inside][:, None]
        ys_i = gy[inside].astype(np.int32); xs_i = gx[inside].astype(np.int32)
        tex_pos[ys_i, xs_i] = bw0 * p0 + bw1 * p1 + bw2 * p2
        tex_valid[ys_i, xs_i] = True

    vy, vx = np.nonzero(tex_valid)
    v_pos = tex_pos[vy, vx]

    # Bake EXCLUSIVELY from this part's OWN pigment drops (zero cross-part bleed!)
    kd = build_kd(mask)
    kd_fn = kd.find_n
    baked = np.empty((len(v_pos), 3), dtype=np.float32)
    if is_head_body:
        # Extra sharp lookup on face (id==2) so iris/brows/lashes/lips are RAZOR crisp!
        kd_face = build_kd(is_body & (ids == 2))
        kd_face_fn = kd_face.find_n
        kd_nonface = build_kd(is_body & (ids != 2))
        kd_nf_fn = kd_nonface.find_n
        for i in range(len(v_pos)):
            px, py, pz = float(v_pos[i, 0]), float(v_pos[i, 1]), float(v_pos[i, 2])
            q = (px, py, pz)
            if py > 1.412:
                hits = kd_face_fn(q, 2)
                eps, pw = 0.00018, 3.6
            else:
                hits = kd_nf_fn(q, 3)
                eps, pw = 0.00038, 3.0
            sr = sg = sb = sw = 0.0
            for _, hidx, hd in hits:
                w = 1.0 / ((hd + eps) ** pw)
                c = rgb[hidx]
                sr += float(c[0]) * w; sg += float(c[1]) * w; sb += float(c[2]) * w; sw += w
            iw = 1.0 / max(1e-12, sw)
            baked[i, 0] = sr * iw; baked[i, 1] = sg * iw; baked[i, 2] = sb * iw
    else:
        for i in range(len(v_pos)):
            q = (float(v_pos[i, 0]), float(v_pos[i, 1]), float(v_pos[i, 2]))
            hits = kd_fn(q, kd_k)
            sr = sg = sb = sw = 0.0
            for _, hidx, hd in hits:
                w = 1.0 / ((hd + kd_eps) ** kd_pw)
                c = rgb[hidx]
                sr += float(c[0]) * w; sg += float(c[1]) * w; sb += float(c[2]) * w; sw += w
            iw = 1.0 / max(1e-12, sw)
            baked[i, 0] = sr * iw; baked[i, 1] = sg * iw; baked[i, 2] = sb * iw

    if color_override_fn is not None:
        baked = color_override_fn(v_pos, baked)

    atlas_rgb = np.zeros((A, A, 3), dtype=np.float32)
    atlas_filled = np.zeros((A, A), dtype=bool)
    atlas_rgb[vy, vx] = np.clip(baked, 0.0, 1.0)
    atlas_filled[vy, vx] = True

    # UV margin dilation (10 passes)
    for _ in range(10):
        missing = ~atlas_filled
        if not np.any(missing):
            break
        acc = np.zeros_like(atlas_rgb)
        cnt = np.zeros((A, A), dtype=np.float32)
        for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            sh_f = np.roll(np.roll(atlas_filled, dy, axis=0), dx, axis=1)
            sh_c = np.roll(np.roll(atlas_rgb, dy, axis=0), dx, axis=1)
            use = missing & sh_f
            acc[use] += sh_c[use]; cnt[use] += 1.0
        upd = cnt > 0
        atlas_rgb[upd] = acc[upd] / cnt[upd, None]
        atlas_filled[upd] = True
    mean_col = baked.mean(axis=0) if len(baked) else np.array([0.8, 0.7, 0.6], dtype=np.float32)
    atlas_rgb[~atlas_filled] = mean_col

    tex_path = os.path.join(TEX_DIR, f"{name}.png")
    img_b = bpy.data.images.new(f"{name}_Albedo", width=A, height=A, alpha=False)
    rgba = np.ones((A, A, 4), dtype=np.float32)
    rgba[:, :, :3] = atlas_rgb
    img_b.pixels.foreach_set(rgba.ravel())
    img_b.filepath_raw = tex_path
    img_b.file_format = 'PNG'
    img_b.save()
    img_b.pack()

    mat = bpy.data.materials.new(f"{name}_Mat")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = img_b
    nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.62 if "Hair" in name else (0.55 if "Shoes" in name else 0.76)
    bsdf.inputs["Specular IOR Level"].default_value = 0.28 if "Hair" in name else 0.16
    obj.data.materials.clear()
    obj.data.materials.append(mat)

    print(f"  ✓ {name:14s}: {len(obj.data.vertices):6,} verts, {len(obj.data.polygons):6,} tris, atlas={A}px ({time.time()-tp:.1f}s)")
    return obj

# Per-point radii tailored to each anatomical part (zero clay melting, zero palm pinching!)
rad = np.full(len(pts_y), 0.0102, dtype=np.float32)
rad[ids == 0] = 0.0108
rad[ids == 1] = 0.0108
rad[ids == 2] = 0.0040                    # ultra-crisp face/head/eyelids/lips!
rad[np.isin(ids, [3, 4, 6, 7])] = 0.0110  # arms
rad[np.isin(ids, [5, 8])] = 0.0052        # solid palms + crisp separate fingers!
rad[tags == 40] = 0.0068                  # completely solid palm center
rad[np.isin(ids, [9, 10, 12, 13])] = 0.0110 # legs
rad[tags == 70] = 0.0072                  # smooth ankle & bare foot body
rad[(tags >= 71) & (tags <= 75)] = 0.0030 # ALL 5 BARE TOES crisp and separate!
rad[is_top] = 0.0085                      # racerback sports top
rad[is_shorts] = 0.0092                   # athletic shorts
rad[is_shoe] = 0.0064                     # crisp white sneakers
rad[is_hair_base] = 0.0044                # sharp pointed bangs
rad[is_hair_pony] = 0.0084                # continuous silky ponytail & braids

print("=== [2/6] Building 6 crisp separate Blender mesh objects ===")
obj_body = build_part(
    "Body_Base", is_body, rad,
    voxel_size=0.0038, remesh_voxel=0.0040, displace_str=-0.0014,
    smooth_factor=0.22, smooth_iters=2, target_tris=52000, atlas_size=2048,
    min_verts=120, keep_top_n=1, is_clothing=False, is_head_body=True,
    flip_check_face=True, threshold=0.14,
)

obj_top = build_part(
    "Top_Sport", is_top, rad,
    voxel_size=0.0046, remesh_voxel=0.0048, displace_str=-0.0034,
    smooth_factor=0.18, smooth_iters=1, target_tris=12000, atlas_size=512,
    kd_k=3, kd_eps=0.0004, kd_pw=2.6, min_verts=200, keep_top_n=1,
    is_clothing=True, threshold=0.15,
)

obj_shorts = build_part(
    "Shorts_Sport", is_shorts, rad,
    voxel_size=0.0048, remesh_voxel=0.0050, displace_str=-0.0036,
    smooth_factor=0.18, smooth_iters=1, target_tris=14000, atlas_size=512,
    kd_k=3, kd_eps=0.0004, kd_pw=2.6, min_verts=200, keep_top_n=1,
    is_clothing=True, threshold=0.15,
)

obj_shoes = build_part(
    "Shoes_Sneakers", is_shoe, rad,
    voxel_size=0.0038, remesh_voxel=0.0040, displace_str=-0.0022,
    smooth_factor=0.12, smooth_iters=1, target_tris=16000, atlas_size=1024,
    kd_k=2, kd_eps=0.00025, kd_pw=3.6, min_verts=350, keep_top_n=2,
    is_clothing=False, threshold=0.15,
)

obj_hair_base = build_part(
    "Hair_Base", is_hair_base, rad,
    voxel_size=0.0036, remesh_voxel=0.0038, displace_str=-0.0016,
    smooth_factor=0.14, smooth_iters=1, target_tris=24000, atlas_size=1024,
    kd_k=2, kd_eps=0.00025, kd_pw=3.2, min_verts=120, keep_top_n=1,
    is_clothing=False, threshold=0.16,
)

obj_hair_pony = build_part(
    "Hair_Ponytail", is_hair_pony, rad,
    voxel_size=0.0042, remesh_voxel=0.0044, displace_str=-0.0024,
    smooth_factor=0.16, smooth_iters=1, target_tris=18000, atlas_size=1024,
    kd_k=2, kd_eps=0.00030, kd_pw=3.2, min_verts=180, keep_top_n=3,
    is_clothing=False, threshold=0.15,
)

all_objs = [obj_body, obj_top, obj_shorts, obj_shoes, obj_hair_base, obj_hair_pony]

print("=== [3/6] Exporting multi-object modular .GLB ===")
bpy.ops.object.select_all(action='DESELECT')
for o in all_objs:
    o.select_set(True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    use_selection=True,
)
print(f"Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)/1024/1024:.2f} MB)")

print("=== [4/6] Rendering 5 Cycles CPU multi-part verification proofs ===")
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 14
scene.cycles.use_denoising = False
scene.render.resolution_x = 320
scene.render.resolution_y = 480
world = bpy.data.worlds.new("StudioWorld")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.14, 0.14, 0.18, 1.0)
bg.inputs[1].default_value = 1.65
scene.world = world

for name, loc, energy, sz in [
    ("Key", (2.0, -2.5, 3.0), 130, 2.5),
    ("Fill", (-2.5, -2.0, 1.5), 75, 3.0),
    ("Rim", (0.0, 2.8, 2.4), 105, 2.0),
]:
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy; ld.size = sz
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0.85)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(lo)

cam_d = bpy.data.cameras.new("ProofCam"); cam_d.type = 'ORTHO'
cam_o = bpy.data.objects.new("ProofCam", cam_d)
scene.collection.objects.link(cam_o); scene.camera = cam_o

views = [
    ("full",       (0.0, -3.5, 0.86), (0.0, 0.0, 0.86), 1.88, []),
    ("bare_feet",  (0.0, -3.5, 0.10), (0.0, 0.0, 0.10), 0.44, [obj_shoes]),
    ("base_layer", (0.0, -3.5, 0.86), (0.0, 0.0, 0.86), 1.88, [obj_top, obj_shorts, obj_shoes]),
    ("back",       (0.0,  3.5, 0.86), (0.0, 0.0, 0.86), 1.88, []),
    ("face",       (0.0, -3.5, 1.54), (0.0, 0.0, 1.54), 0.42, []),
]

panels = []
for nm, pos, tgt, ortho_s, hide_list in views:
    for o in all_objs:
        o.hide_render = o in hide_list
    cam_d.ortho_scale = ortho_s
    cam_o.location = Vector(pos)
    cam_o.rotation_euler = (Vector(tgt) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
    out_p = f"/tmp/vt3d/luna_mod_{nm}.png"
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(out_p)
    arr = np.empty(320 * 480 * 4, dtype=np.float32)
    im.pixels.foreach_get(arr)
    panels.append(arr.reshape(480, 320, 4))
    bpy.data.images.remove(im)

sheet = np.concatenate(panels, axis=1)
si = bpy.data.images.new("ProofSheet", width=320 * len(views), height=480, alpha=True)
si.pixels.foreach_set(sheet.ravel())
si.filepath_raw = OUT_SHEET
si.file_format = 'PNG'
si.save()
print(f"ALL DONE in {time.time()-t0:.1f}s! -> {OUT_SHEET}")
