"""
PIPELINE COMPLETO: LUNA PINTADA EM 3D NO BLENDER 4.2.23 LTS
================================================================================
Segue integralmente `pipeline-pintura-3d-blender_252591cd.md`:
  - Etapa 1: Importa Frente + Perfil (`01 · Referências`), registra marcos
             faciais/discrepâncias, traça camadas Bézier editáveis (`02 · Pintura 2D`)
             e gera pinturas 2D isoladas sem fundo branco.
  - Etapa 2: Constrói malha única contínua `Retrato · superfície única com tinta`
             (`03 · Retrato Base`) via seções horizontais Catmull-Rom adaptativas
             (sem primitivas prontas nem anéis trigonométricos empilhados).
  - Etapa 3: Abre UVs contínuas (costura apenas na nuca), projeta Frente + Perfil
             com pesos por orientação/visibilidade, completa nuca na mesma paleta,
             usa shader de pigmento fiel (`Emission + Diffuse suave`) e empacota
             todas as texturas no `.blend`.
  - Etapa 4: Separa peças móveis locais:
             `04 · Olhos e pálpebras locais` (sclera + pálpebras sup/inf + cílios)
             `05 · Lábios e cavidade` (lábio sup/inf + cavidade escura + dentes).
  - Etapa 5: Esculpe `Íris côncava` (depressão rasa apenas na íris) com
             chaves de forma + offset UV acoplados e drivers no espaço local da cabeça
             (`atan2(x, -y)`) controlados por `Controle de rosto · piscar e abrir boca`
             (`piscar`, `abrir_boca`, `segue_camera`, `olhar_lado`).
  - Etapa 6: Salva `public/assets/experiments/luna-busto-pintado.blend`, reabre de
             forma independente para testar texturas empacotadas, e renderiza no
             Cycles CPU todas as provas visuais (Frente, 3/4 Esq/Dir, Perfil, Nuca,
             Piscada, Boca Aberta e A/B de Olhar com câmera fixa).
"""

import collections
import json
import math
import os
import time
import bpy
import bmesh
import numpy as np
from mathutils import Vector

t_start = time.time()
ROOT = os.getcwd()

FRONT_PATH = os.path.join(ROOT, "public/assets/aistudio/luna_cabe_a_frontal_careca_425c9595.webp")
SIDE_PATH = os.path.join(ROOT, "public/assets/aistudio/luna_cabe_a_lateral_careca_150bd6d0.webp")

OUT_DIR = os.path.join(ROOT, "public/assets/experiments")
OUT_BLEND = os.path.join(OUT_DIR, "luna-busto-pintado.blend")
OUT_GLB = os.path.join(OUT_DIR, "luna-busto-pintado.glb")
OUT_META = os.path.join(OUT_DIR, "luna-busto-pintado-meta.json")
TEX_DIR = os.path.join(OUT_DIR, "luna_tex_cache")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def log(msg):
    print(f"[LunaBlender] {msg}", flush=True)


def load_rgb_topdown(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = "Non-Color"
    w, h = im.size[0], im.size[1]
    buf = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(buf)
    rgb = buf.reshape(h, w, 4)[::-1, :, :3].copy()
    bpy.data.images.remove(im)
    return rgb


def save_rgba_topdown(path, rgba_float, name_in_blender=None):
    h, w = rgba_float.shape[:2]
    im = bpy.data.images.new(name_in_blender or os.path.basename(path), width=w, height=h, alpha=True)
    im.colorspace_settings.name = "sRGB"
    flat = np.clip(rgba_float[::-1, :, :], 0.0, 1.0).astype(np.float32).ravel()
    im.pixels.foreach_set(flat)
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    return im


def foreground_floodfill(rgb):
    hh, ww = rgb.shape[:2]
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    is_bg = (lum > 0.935) & (sat < 0.045)
    vis = np.zeros((hh, ww), dtype=bool)
    q = collections.deque()
    for x in range(ww):
        for y in (0, hh - 1):
            if is_bg[y, x] and not vis[y, x]:
                vis[y, x] = True
                q.append((y, x))
    for y in range(hh):
        for x in (0, ww - 1):
            if is_bg[y, x] and not vis[y, x]:
                vis[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < hh and 0 <= nx < ww and not vis[ny, nx] and is_bg[ny, nx]:
                vis[ny, nx] = True
                q.append((ny, nx))
    fg = ~vis
    # Mantém apenas o maior componente conectado (elimina micro-manchas/poeira que criariam espigões no topo!)
    ys_fg, xs_fg = np.nonzero(fg)
    if len(ys_fg) == 0:
        return fg
    best_comp = np.zeros_like(fg)
    seed = (int(ys_fg[len(ys_fg) // 2]), int(xs_fg[len(xs_fg) // 2]))
    best_comp[seed] = True
    q2 = collections.deque([seed])
    while q2:
        cy, cx = q2.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < hh and 0 <= nx < ww and fg[ny, nx] and not best_comp[ny, nx]:
                best_comp[ny, nx] = True
                q2.append((ny, nx))
    return best_comp


def dilate_rgb_into_bg(rgb, fg_mask, iters=6):
    out = rgb.copy()
    m = fg_mask.copy()
    for _ in range(iters):
        acc = np.zeros_like(out)
        cnt = np.zeros(m.shape, dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sy0 = max(0, -dy); sy1 = m.shape[0] - max(0, dy)
            sx0 = max(0, -dx); sx1 = m.shape[1] - max(0, dx)
            ty0 = max(0, dy);  ty1 = m.shape[0] - max(0, -dy)
            tx0 = max(0, dx);  tx1 = m.shape[1] - max(0, -dx)
            nbr = m[sy0:sy1, sx0:sx1]
            acc[ty0:ty1, tx0:tx1][nbr] += out[sy0:sy1, sx0:sx1][nbr]
            cnt[ty0:ty1, tx0:tx1] += nbr.astype(np.float32)
        fill = (~m) & (cnt > 0)
        out[fill] = acc[fill] / cnt[fill][:, None]
        m[fill] = True
    return out


def bilinear_sample(rgb, px_arr, py_arr):
    h, w = rgb.shape[:2]
    pxc = np.clip(px_arr, 0.0, w - 1.001)
    pyc = np.clip(py_arr, 0.0, h - 1.001)
    x0 = np.floor(pxc).astype(np.int32)
    y0 = np.floor(pyc).astype(np.int32)
    fx = (pxc - x0)[..., None]
    fy = (pyc - y0)[..., None]
    c00 = rgb[y0, x0]
    c10 = rgb[y0, x0 + 1]
    c01 = rgb[y0 + 1, x0]
    c11 = rgb[y0 + 1, x0 + 1]
    return (c00 * (1.0 - fx) + c10 * fx) * (1.0 - fy) + (c01 * (1.0 - fx) + c11 * fx) * fy


def trace_contour_bezier_points(mask, step=20):
    er = mask.copy()
    er[1:-1, 1:-1] = (
        mask[1:-1, 1:-1] & mask[:-2, 1:-1] & mask[2:, 1:-1] & mask[1:-1, :-2] & mask[1:-1, 2:]
    )
    ys, _ = np.nonzero(mask & (~er))
    if len(ys) == 0:
        return []
    y_min, y_max = int(ys.min()), int(ys.max())
    left_pts, right_pts = [], []
    for y in range(y_min, y_max + 1, max(4, step)):
        row = np.nonzero(mask[y])[0]
        if len(row) >= 2:
            left_pts.append((float(row.min()), float(y)))
            right_pts.append((float(row.max()), float(y)))
    return left_pts + right_pts[::-1]


# ==============================================================================
# ETAPA 1 — REFERÊNCIAS ALINHADAS, MARCOS REGISTRADOS E PINTURAS 2D ISOLADAS
# ==============================================================================

log("=== ETAPA 1: Carregando referências 1600x1600, registrando marcos e isolando pinturas 2D ===")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

f_rgb = load_rgb_topdown(FRONT_PATH)
s_rgb = load_rgb_topdown(SIDE_PATH)
Hf, Wf = f_rgb.shape[:2]
Hs, Ws = s_rgb.shape[:2]

f_fg = foreground_floodfill(f_rgb)
s_fg = foreground_floodfill(s_rgb)

AXIS_XF = 801.0
AXIS_YS = 918.0
FRONT_Y_CROWN = 224.0
FRONT_Y_BROW = 724.0
FRONT_Y_EYE = 845.0
FRONT_Y_NOSE = 1000.0
FRONT_Y_MOUTH = 1086.0
FRONT_Y_CHIN = 1225.0
FRONT_Y_NECK_BASE = 1365.0
FRONT_Y_BOT = 1599.0

SIDE_Y_CROWN = 200.0
SIDE_Y_EYE = 855.0
SIDE_Y_NOSE = 1015.0
SIDE_Y_MOUTH = 1132.0
SIDE_Y_CHIN = 1310.0
SIDE_Y_NECK_BASE = 1435.0
SIDE_Y_BOT = 1599.0

SIDE_MASTER_PAIRS = np.array([
    [FRONT_Y_CROWN, SIDE_Y_CROWN],
    [FRONT_Y_EYE, SIDE_Y_EYE],
    [FRONT_Y_NOSE, SIDE_Y_NOSE],
    [FRONT_Y_MOUTH, SIDE_Y_MOUTH],
    [FRONT_Y_CHIN, SIDE_Y_CHIN],
    [FRONT_Y_NECK_BASE, SIDE_Y_NECK_BASE],
    [FRONT_Y_BOT, SIDE_Y_BOT],
], dtype=np.float32)

def front_y_to_side_y(py_front):
    return np.interp(py_front, SIDE_MASTER_PAIRS[:, 0], SIDE_MASTER_PAIRS[:, 1])

PX_TO_M = 0.225 / (FRONT_Y_CHIN - FRONT_Y_CROWN)
Z_ORIGIN_PX = FRONT_Y_BOT

def f_px_to_world_xz(px, py):
    return (px - AXIS_XF) * PX_TO_M, (Z_ORIGIN_PX - py) * PX_TO_M

def world_z_to_front_py(z_m):
    return Z_ORIGIN_PX - z_m / PX_TO_M

def side_px_to_world_y(px_side):
    return (px_side - AXIS_YS) * PX_TO_M

f_rgb_clean = dilate_rgb_into_bg(f_rgb, f_fg, iters=6)
s_rgb_clean = dilate_rgb_into_bg(s_rgb, s_fg, iters=6)

img_f_iso = save_rgba_topdown(os.path.join(TEX_DIR, "luna_frente_isolada.png"), np.dstack([f_rgb, f_fg.astype(np.float32)]), "Luna_Pintura_Frente_Isolada")
img_s_iso = save_rgba_topdown(os.path.join(TEX_DIR, "luna_perfil_isolada.png"), np.dstack([s_rgb, s_fg.astype(np.float32)]), "Luna_Pintura_Perfil_Isolada")
img_f_iso.pack(); img_s_iso.pack()

def make_collection(name):
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col

col_refs = make_collection("01 · Referências")
col_paint2d = make_collection("02 · Pintura 2D")
col_bust = make_collection("03 · Retrato Base")
col_eyes = make_collection("04 · Olhos e pálpebras locais")
col_mouth = make_collection("05 · Lábios e cavidade")

def add_ref_empty(name, image_path, loc, rot, scale_m):
    im = bpy.data.images.load(image_path)
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "IMAGE"
    ob.data = im
    ob.empty_display_size = scale_m
    ob.empty_image_offset = (-0.5, -0.5)
    ob.location = loc
    ob.rotation_euler = rot
    ob.use_empty_image_alpha = True
    ob.color[3] = 0.45
    ob.hide_render = True
    col_refs.objects.link(ob)
    im.pack()
    return ob

img_span_m = 1600.0 * PX_TO_M
f_cx_w, f_cz_w = f_px_to_world_xz(800.0, 800.0)
add_ref_empty("Guia_Frente", FRONT_PATH, (f_cx_w, 0.16, f_cz_w), (math.pi * 0.5, 0.0, 0.0), img_span_m)
s_cy_w = side_px_to_world_y(800.0)
add_ref_empty("Guia_Perfil", SIDE_PATH, (-0.16, s_cy_w, f_cz_w), (math.pi * 0.5, 0.0, math.pi * 0.5), img_span_m)

HEAD_CTR_Z = (Z_ORIGIN_PX - 860.0) * PX_TO_M
BUST_MID_Z = (Z_ORIGIN_PX - 912.0) * PX_TO_M

def create_camera(name, loc, look_target, ortho=False, ortho_scale=0.38, lens=85.0):
    cam_data = bpy.data.cameras.new(name)
    if ortho:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.type = "PERSP"
        cam_data.lens = lens
    cam_obj = bpy.data.objects.new(name, cam_data)
    cam_obj.location = loc
    direction = Vector(look_target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    col_refs.objects.link(cam_obj)
    return cam_obj

cam_front = create_camera("Cam_Frente", (0.0, -0.95, BUST_MID_Z), (0.0, 0.0, BUST_MID_Z), ortho=False, lens=85.0)
cam_side = create_camera("Cam_Perfil", (0.95, 0.0, BUST_MID_Z), (0.0, 0.0, BUST_MID_Z), ortho=True, ortho_scale=0.35)
cam_3q_l = create_camera("Cam_3Q_Esq", (-0.52, -0.82, BUST_MID_Z + 0.015), (0.0, 0.0, BUST_MID_Z), ortho=False, lens=85.0)
cam_3q_r = create_camera("Cam_3Q_Dir", (0.52, -0.82, BUST_MID_Z + 0.015), (0.0, 0.0, BUST_MID_Z), ortho=False, lens=85.0)
cam_back = create_camera("Cam_Nuca", (0.0, 0.95, BUST_MID_Z + 0.02), (0.0, 0.0, BUST_MID_Z), ortho=False, lens=85.0)
cam_eye_close_l = create_camera("Cam_A_B_3Q_Esq", (-0.36, -0.56, HEAD_CTR_Z + 0.01), (0.0, -0.02, HEAD_CTR_Z), ortho=False, lens=95.0)
cam_eye_close_r = create_camera("Cam_A_B_3Q_Dir", (0.36, -0.56, HEAD_CTR_Z + 0.01), (0.0, -0.02, HEAD_CTR_Z), ortho=False, lens=95.0)
scene.camera = cam_front

def make_2d_bezier_curve(name, pts_px, y_plane, mat_color, is_front=True, hide=True):
    cdata = bpy.data.curves.new(name, "CURVE")
    cdata.dimensions = "2D"
    cdata.fill_mode = "BOTH"
    cdata.resolution_u = 16
    sp = cdata.splines.new("BEZIER")
    sp.use_cyclic_u = True
    sp.bezier_points.add(len(pts_px) - 1)
    for i, (px, py) in enumerate(pts_px):
        if is_front:
            wx, wz = f_px_to_world_xz(px, py)
            sp.bezier_points[i].co = (wx, wz, 0.0)
        else:
            wy = side_px_to_world_y(px)
            wz = (Z_ORIGIN_PX - py) * PX_TO_M
            sp.bezier_points[i].co = (-wy, wz, 0.0)
        sp.bezier_points[i].handle_left_type = "AUTO"
        sp.bezier_points[i].handle_right_type = "AUTO"
    m = bpy.data.materials.new(f"Mat_2D_{name}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        m.node_tree.nodes.remove(bsdf)
    em = m.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*mat_color, 1.0)
    out = m.node_tree.nodes.get("Material Output")
    m.node_tree.links.new(em.outputs["Emission"], out.inputs["Surface"])
    cdata.materials.append(m)
    ob = bpy.data.objects.new(name, cdata)
    if is_front:
        ob.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
        ob.location = (0.0, y_plane, 0.0)
    else:
        ob.rotation_euler = (math.pi * 0.5, 0.0, math.pi * 0.5)
        ob.location = (y_plane, 0.0, 0.0)
    ob.hide_viewport = hide
    ob.hide_render = hide
    col_paint2d.objects.link(ob)
    return ob

make_2d_bezier_curve("Bezier_Frente_Silhueta", trace_contour_bezier_points(f_fg, 22), -0.002, (0.95, 0.80, 0.70), True, True)
make_2d_bezier_curve("Bezier_Perfil_Silhueta", trace_contour_bezier_points(s_fg, 22), 0.002, (0.95, 0.80, 0.70), False, True)
make_2d_bezier_curve("Bezier_Frente_Sobrancelha_Esq", [(572, 732), (620, 718), (695, 725), (693, 733), (620, 727)], -0.004, (0.58, 0.44, 0.30), True, True)
make_2d_bezier_curve("Bezier_Frente_Sobrancelha_Dir", [(867, 725), (945, 718), (1040, 732), (1038, 738), (945, 727)], -0.004, (0.58, 0.44, 0.30), True, True)
make_2d_bezier_curve("Bezier_Frente_Olho_Esq", [(566, 825), (628, 804), (692, 830), (684, 873), (628, 879), (576, 868)], -0.004, (0.28, 0.40, 0.56), True, True)
make_2d_bezier_curve("Bezier_Frente_Olho_Dir", [(898, 830), (958, 804), (1026, 825), (1016, 868), (958, 879), (906, 873)], -0.004, (0.28, 0.40, 0.56), True, True)
make_2d_bezier_curve("Bezier_Frente_Labios", [(746, 1084), (784, 1076), (801, 1080), (818, 1076), (856, 1084), (835, 1110), (801, 1114), (767, 1110)], -0.004, (0.88, 0.55, 0.48), True, True)

log("Etapa 1 OK (Topo F=224/S=200, Olhos F=845/S=855, Queixo F=1225/S=1310 registrados).")

# ==============================================================================
# ETAPA 2 — MALHA CONTÍNUA (`Retrato · superfície única com tinta`)
# ==============================================================================

log("=== ETAPA 2: Construindo `Retrato · superfície única com tinta` por seções Catmull-Rom adaptativas ===")

f_left_px = np.zeros(Hf, dtype=np.float32)
f_right_px = np.zeros(Hf, dtype=np.float32)
f_valid_rows = []
for py in range(Hf):
    xs = np.nonzero(f_fg[py])[0]
    if len(xs) >= 4:
        f_left_px[py] = float(xs.min())
        f_right_px[py] = float(xs.max())
        f_valid_rows.append(py)
f_top_valid = f_valid_rows[0] if f_valid_rows else int(FRONT_Y_CROWN)

s_front_px = np.zeros(Hs, dtype=np.float32)
s_back_px = np.zeros(Hs, dtype=np.float32)
s_valid_rows = []
for py in range(Hs):
    xs = np.nonzero(s_fg[py])[0]
    if len(xs) >= 4:
        s_front_px[py] = float(xs.min())
        s_back_px[py] = float(xs.max())
        s_valid_rows.append(py)
s_top_valid = s_valid_rows[0] if s_valid_rows else int(SIDE_Y_CROWN)

z_start_py = max(float(f_top_valid) + 2.0, 228.0)
z_py_samples = []
z_py_samples.extend(np.linspace(z_start_py, 680.0, 22, endpoint=False).tolist())
z_py_samples.extend(np.linspace(680.0, 910.0, 22, endpoint=False).tolist())
z_py_samples.extend(np.linspace(910.0, 1260.0, 32, endpoint=False).tolist())
z_py_samples.extend(np.linspace(1260.0, 1599.0, 20, endpoint=True).tolist())
z_py_arr = np.array(z_py_samples, dtype=np.float32)
N_R = len(z_py_arr)
N_S = 96

def eval_closed_catmull_rom(ctrl_pts, n_samples):
    m = len(ctrl_pts)
    pts = np.asarray(ctrl_pts, dtype=np.float32)
    out = []
    segs = n_samples // m
    rem = n_samples % m
    for i in range(m):
        p0 = pts[(i - 1) % m]
        p1 = pts[i]
        p2 = pts[(i + 1) % m]
        p3 = pts[(i + 2) % m]
        cnt = segs + (1 if i < rem else 0)
        for j in range(cnt):
            t = j / float(cnt)
            t2 = t * t
            t3 = t2 * t
            val = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(val)
    return np.array(out, dtype=np.float32)

def sstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)

section_verts = np.zeros((N_R, N_S, 3), dtype=np.float32)

for ri, py_f in enumerate(z_py_arr):
    ipy_f = int(np.clip(round(float(py_f)), f_top_valid, 1599))
    py_s = float(front_y_to_side_y(py_f))
    ipy_s = int(np.clip(round(py_s), s_top_valid, 1599))

    win_fl = f_left_px[max(f_top_valid, ipy_f - 3):min(1600, ipy_f + 4)]
    win_fr = f_right_px[max(f_top_valid, ipy_f - 3):min(1600, ipy_f + 4)]
    valid_f = (win_fl > 0.0) & (win_fr > win_fl)
    xl_raw = float(np.median(win_fl[valid_f])) if np.any(valid_f) else float(f_left_px[min(1599, max(f_top_valid, ipy_f + 4))])
    xr_raw = float(np.median(win_fr[valid_f])) if np.any(valid_f) else float(f_right_px[min(1599, max(f_top_valid, ipy_f + 4))])
    half_w_raw = max(0.006, 0.5 * (xr_raw - xl_raw) * PX_TO_M)
    x_ctr = (0.5 * (xl_raw + xr_raw) - AXIS_XF) * PX_TO_M
    # Suaviza centro do polo superior para zero desalinhamento no topo da cúpula
    crown_lock = 1.0 - sstep(225.0, 265.0, py_f)
    x_ctr = x_ctr * (1.0 - crown_lock)
    # Na região das orelhas frontais (745..1010), remove a protuberância da orelha frontal da largura do crânio/zigoma
    # para que a orelha 3D venha limpa do Perfil atrás da bochecha (zero orelha dupla!)
    w_ear_fade = sstep(735.0, 795.0, py_f) * (1.0 - sstep(965.0, 1030.0, py_f))
    if w_ear_fade > 0.01:
        t_jaw_w = sstep(740.0, 1020.0, py_f)
        cheek_cap_rx = 0.075 * (1.0 - t_jaw_w) + 0.063 * t_jaw_w
        rx = half_w_raw * (1.0 - w_ear_fade) + min(half_w_raw, cheek_cap_rx) * w_ear_fade
    else:
        rx = half_w_raw

    win_sf = s_front_px[max(s_top_valid, ipy_s - 3):min(1600, ipy_s + 4)]
    win_sb = s_back_px[max(s_top_valid, ipy_s - 3):min(1600, ipy_s + 4)]
    valid_s = (win_sf > 0.0) & (win_sb > win_sf)
    sf_px = float(np.median(win_sf[valid_s])) if np.any(valid_s) else float(s_front_px[min(1599, max(s_top_valid, ipy_s + 4))])
    sb_px = float(np.median(win_sb[valid_s])) if np.any(valid_s) else float(s_back_px[min(1599, max(s_top_valid, ipy_s + 4))])
    y_front = side_px_to_world_y(sf_px)
    y_back = side_px_to_world_y(sb_px)

    skull_taper = (1.0 - sstep(224.0, 460.0, py_f))
    y_back = y_back - skull_taper * 0.006

    if 1210.0 <= py_f <= 1295.0:
        t_jaw = sstep(1210.0, 1295.0, py_f)
        neck_y_f = side_px_to_world_y(736.0)
        y_front = y_front * (1.0 - t_jaw) + neck_y_f * t_jaw

    z_w = (Z_ORIGIN_PX - py_f) * PX_TO_M
    y_mid = 0.5 * (y_front + y_back)
    ry_f = max(0.004, y_mid - y_front)
    ry_b = max(0.004, y_back - y_mid)

    nose_weight = sstep(875.0, 965.0, py_f) * (1.0 - sstep(1025.0, 1085.0, py_f))
    chin_weight = sstep(1155.0, 1215.0, py_f) * (1.0 - sstep(1245.0, 1300.0, py_f))
    chest_weight = sstep(1340.0, 1460.0, py_f)

    cheek_y = y_front + 0.34 * ry_f + nose_weight * 0.018 + chin_weight * 0.008 - chest_weight * 0.008
    cheek_x = rx * (0.74 - 0.05 * chin_weight + 0.06 * chest_weight)
    # Leve relevo lateral da orelha posicionado atrás da bochecha (no y real da vista lateral)
    ear_flare = rx * (1.0 + 0.08 * w_ear_fade)
    ear_y = y_mid + 0.014 * w_ear_fade - 0.012 * chest_weight
    back_lobe_x = rx * (0.68 + 0.08 * chest_weight)
    back_lobe_y = y_mid + 0.68 * ry_b
    y_back_eff = (y_mid + ry_b * (1.0 - 0.14 * chest_weight)) if chest_weight > 0.01 else y_back

    ctrl = [
        (x_ctr, y_back_eff),
        (x_ctr + back_lobe_x, back_lobe_y),
        (x_ctr + ear_flare, ear_y),
        (x_ctr + cheek_x, cheek_y),
        (x_ctr, y_front),
        (x_ctr - cheek_x, cheek_y),
        (x_ctr - ear_flare, ear_y),
        (x_ctr - back_lobe_x, back_lobe_y),
    ]

    ring_xy = eval_closed_catmull_rom(ctrl, N_S)

    eye_band = sstep(775.0, 815.0, py_f) * (1.0 - sstep(875.0, 910.0, py_f))
    if eye_band > 0.001:
        for si in range(N_S):
            vx, vy = ring_xy[si, 0], ring_xy[si, 1]
            if vy < y_mid:
                for ex_w in (-0.0345, 0.038):
                    d_eye = abs(vx - ex_w) / 0.022
                    if d_eye < 1.0:
                        ring_xy[si, 1] += eye_band * (1.0 - d_eye * d_eye) * 0.0022
    clav_band = sstep(1400.0, 1445.0, py_f) * (1.0 - sstep(1495.0, 1545.0, py_f))
    if clav_band > 0.001:
        for si in range(N_S):
            vx, vy = ring_xy[si, 0], ring_xy[si, 1]
            if vy < y_mid and 0.015 < abs(vx) < 0.085:
                d_cl = 1.0 - abs(abs(vx) - 0.050) / 0.035
                ring_xy[si, 1] += clav_band * max(0.0, d_cl) * 0.0024

    section_verts[ri, :, 0] = ring_xy[:, 0]
    section_verts[ri, :, 1] = ring_xy[:, 1]
    section_verts[ri, :, 2] = z_w

bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new("UVMap")

v_top = bm.verts.new((
    float(section_verts[0, :, 0].mean()),
    float(section_verts[0, :, 1].mean()),
    float(section_verts[0, :, 2].mean()) + 0.0018,
))
grid_v = [[bm.verts.new(tuple(float(c) for c in section_verts[ri, si])) for si in range(N_S)] for ri in range(N_R)]
v_bot = bm.verts.new((
    float(section_verts[-1, :, 0].mean()),
    float(section_verts[-1, :, 1].mean()),
    float(section_verts[-1, :, 2].mean()) - 0.001,
))
bm.verts.ensure_lookup_table()

def uv_from_indices(ri, si_unwrapped):
    return (si_unwrapped / float(N_S), 1.0 - (ri / float(N_R - 1)) * 0.96 - 0.02)

for si in range(N_S):
    sn = (si + 1) % N_S
    f = bm.faces.new((v_top, grid_v[0][sn], grid_v[0][si]))
    f.smooth = True
    f.loops[0][uv_layer].uv = ((si + 0.5) / float(N_S), 0.995)
    f.loops[1][uv_layer].uv = uv_from_indices(0, si + 1)
    f.loops[2][uv_layer].uv = uv_from_indices(0, si)

for ri in range(N_R - 1):
    for si in range(N_S):
        sn = (si + 1) % N_S
        f = bm.faces.new((grid_v[ri][si], grid_v[ri][sn], grid_v[ri + 1][sn], grid_v[ri + 1][si]))
        f.smooth = True
        f.loops[0][uv_layer].uv = uv_from_indices(ri, si)
        f.loops[1][uv_layer].uv = uv_from_indices(ri, si + 1)
        f.loops[2][uv_layer].uv = uv_from_indices(ri + 1, si + 1)
        f.loops[3][uv_layer].uv = uv_from_indices(ri + 1, si)

for si in range(N_S):
    sn = (si + 1) % N_S
    f = bm.faces.new((grid_v[-1][si], grid_v[-1][sn], v_bot))
    f.smooth = True
    f.loops[0][uv_layer].uv = uv_from_indices(N_R - 1, si)
    f.loops[1][uv_layer].uv = uv_from_indices(N_R - 1, si + 1)
    f.loops[2][uv_layer].uv = ((si + 0.5) / float(N_S), 0.005)

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bust_mesh = bpy.data.meshes.new("Retrato · superfície única com tinta")
bm.to_mesh(bust_mesh)
bm.free()

bust_obj = bpy.data.objects.new("Retrato · superfície única com tinta", bust_mesh)
col_bust.objects.link(bust_obj)
log(f"Malha única criada: {len(bust_mesh.vertices):,} vértices | {len(bust_mesh.polygons):,} faces.")

# ==============================================================================
# ETAPA 3 — PROJEÇÃO UV DE FRENTE + PERFIL E EMPACOTAMENTO DA PINTURA
# ==============================================================================

log("=== ETAPA 3: Projetando pinturas frontal + perfil para textura UV 2048x2048 e completando nuca ===")
UV_W, UV_H = 2048, 2048

pts_closed = np.concatenate([section_verts, section_verts[:, :1, :]], axis=1)
d_s = np.roll(section_verts, -1, axis=1) - np.roll(section_verts, 1, axis=1)
d_r = np.zeros_like(section_verts)
d_r[1:-1] = section_verts[2:] - section_verts[:-2]
d_r[0] = section_verts[1] - section_verts[0]
d_r[-1] = section_verts[-1] - section_verts[-2]
nrm_grid = np.cross(d_s, d_r)
nrm_len = np.linalg.norm(nrm_grid, axis=2, keepdims=True)
nrm_len[nrm_len < 1e-6] = 1.0
nrm_grid /= nrm_len
nrms_closed = np.concatenate([nrm_grid, nrm_grid[:, :1, :]], axis=1)

u_tex = (np.arange(UV_W, dtype=np.float32) + 0.5) / float(UV_W)
v_tex_bottom_up = 1.0 - (np.arange(UV_H, dtype=np.float32) + 0.5) / float(UV_H)
ri_float = np.clip((0.98 - v_tex_bottom_up) / 0.96 * (N_R - 1), 0.0, N_R - 1.0001)
si_float = np.clip(u_tex * N_S, 0.0, N_S - 0.0001)

ri0 = np.floor(ri_float).astype(np.int32)[:, None]
si0 = np.floor(si_float).astype(np.int32)[None, :]
fr = (ri_float - ri0[:, 0])[:, None, None]
fs = (si_float - si0[0, :])[None, :, None]

w_pos = (
    pts_closed[ri0, si0] * (1 - fr) * (1 - fs)
    + pts_closed[ri0, si0 + 1] * (1 - fr) * fs
    + pts_closed[ri0 + 1, si0] * fr * (1 - fs)
    + pts_closed[ri0 + 1, si0 + 1] * fr * fs
)
w_nrm = (
    nrms_closed[ri0, si0] * (1 - fr) * (1 - fs)
    + nrms_closed[ri0, si0 + 1] * (1 - fr) * fs
    + nrms_closed[ri0 + 1, si0] * fr * (1 - fs)
    + nrms_closed[ri0 + 1, si0 + 1] * fr * fs
)
w_nrm /= np.maximum(1e-6, np.linalg.norm(w_nrm, axis=2, keepdims=True))

px_f = AXIS_XF + w_pos[:, :, 0] / PX_TO_M
py_f = Z_ORIGIN_PX - w_pos[:, :, 2] / PX_TO_M
px_s = AXIS_YS + w_pos[:, :, 1] / PX_TO_M
py_s = front_y_to_side_y(py_f)

col_f = bilinear_sample(f_rgb_clean, px_f, py_f)
col_s = bilinear_sample(s_rgb_clean, px_s, py_s)

ok_f = f_fg[np.clip(np.rint(py_f).astype(np.int32), 0, Hf - 1), np.clip(np.rint(px_f).astype(np.int32), 0, Wf - 1)]
ok_s = s_fg[np.clip(np.rint(py_s).astype(np.int32), 0, Hs - 1), np.clip(np.rint(px_s).astype(np.int32), 0, Ws - 1)]

# Amostra a cor real da própria pele traseira do Perfil por linha Y (transição 100% invisível na nuca!)
skin_crown_col = bilinear_sample(f_rgb_clean, np.full((1,), 801.0), np.full((1,), 330.0))[0]
skin_deep = np.array([0.825, 0.625, 0.535], dtype=np.float32)
strap_black = np.array([0.145, 0.145, 0.155], dtype=np.float32)

py_s_clamped = np.clip(py_s, float(s_top_valid + 18), 1585.0)
s_back_row = np.interp(py_s_clamped, np.arange(Hs, dtype=np.float32), s_back_px)
# Amostra ~42 px para dentro da borda traseira do perfil (bem dentro da pele limpa, longe do contorno preto)
nape_sample_x = np.clip(s_back_row - 42.0, s_front_px[np.clip(np.rint(py_s_clamped).astype(np.int32), 0, Hs - 1)] + 25.0, float(Ws - 10))
nape_col = bilinear_sample(s_rgb_clean, nape_sample_x, py_s_clamped)
# Suaviza levemente o polo superior da nuca para casar com o topo da testa
top_blend_nape = 1.0 - np.clip((py_f - 240.0) / 160.0, 0.0, 1.0)
nape_col = nape_col * (1.0 - top_blend_nape[:, :, None]) + skin_crown_col * top_blend_nape[:, :, None]
is_nape_sh = (py_f > 1180.0) & (py_f < 1410.0) & (np.abs(w_pos[:, :, 0]) < 0.055)
nape_col[is_nape_sh] = nape_col[is_nape_sh] * 0.91 + skin_deep * 0.09
is_back_strap = (py_f >= 1365.0) & (np.abs(w_pos[:, :, 0]) >= 0.060) & (np.abs(w_pos[:, :, 0]) <= 0.085)
nape_col[is_back_strap] = strap_black

def np_sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

nx = w_nrm[:, :, 0]
ny = w_nrm[:, :, 1]

# Calcula distância vertical até o topo da silhueta frontal (para suprimir traço preto do contorno dos ombros/topo!)
f_top_y_col = np.full(Wf, Hf, dtype=np.float32)
for x_c in range(Wf):
    ys_c = np.nonzero(f_fg[:, x_c])[0]
    if len(ys_c):
        f_top_y_col[x_c] = float(ys_c.min())
dist_front_top = py_f - f_top_y_col[np.clip(np.rint(px_f).astype(np.int32), 0, Wf - 1)]

wf = np.where(ok_f, np_sstep(0.28, -0.35, ny) * 4.0, 0.0)
front_face_zone = (py_f >= 640.0) & (py_f <= 1255.0) & (np.abs(w_pos[:, :, 0]) <= 0.062) & (ny < 0.10)
wf = np.where(front_face_zone & ok_f, wf + 6.5, wf)

# Remove contorno externo frontal nas bochechas/mandíbula e ombros com transição suave (zero riscado preto em 3/4)
dist_front_edge = np.minimum(
    px_f - f_left_px[np.clip(np.rint(py_f).astype(np.int32), 0, Hf - 1)],
    f_right_px[np.clip(np.rint(py_f).astype(np.int32), 0, Hf - 1)] - px_f,
)
is_jaw_or_cheek = (py_f >= 700.0) & (py_f <= 1275.0) & (np.abs(w_pos[:, :, 0]) > 0.025)
edge_clear_px = np.where(is_jaw_or_cheek, 34.0, 18.0)
wf *= np_sstep(6.0, edge_clear_px, dist_front_edge)
shoulder_clear_px = np.where(py_f >= 1340.0, 28.0, 18.0)
wf *= np_sstep(5.0, shoulder_clear_px, dist_front_top)

# Fade suave da orelha frontal (705..1045) sem recorte retangular
ear_z_fade = np_sstep(700.0, 770.0, py_f) * (1.0 - np_sstep(965.0, 1050.0, py_f))
ear_x_fade = np_sstep(0.056, 0.068, np.abs(w_pos[:, :, 0]))
wf *= (1.0 - ear_z_fade * ear_x_fade)

# Perfil lateral assume lateral do crânio, têmporas, orelhas + brincos e nuca lateral sem pegar brilho claro da testa nem traço da frente/ombro!
is_side_eye_risk = (py_s >= 720.0) & (py_s <= 930.0) & (w_pos[:, :, 1] < -0.025)
dist_side_front = px_s - s_front_px[np.clip(np.rint(py_s).astype(np.int32), 0, Hs - 1)]
side_front_clear = np.where(py_s < 700.0, 52.0, np.where(py_s >= 1360.0, 68.0, 28.0))
side_nx_ramp = np.where(py_f < 700.0, np_sstep(0.38, 0.72, np.abs(nx)), np_sstep(0.20, 0.62, np.abs(nx)))
side_nx_ramp = np.maximum(side_nx_ramp, ear_z_fade * ear_x_fade * np_sstep(-0.08, 0.25, w_pos[:, :, 1]))
# Na base do pescoço/ombro (>1390), usa a pele limpa traseira em vez da alça diagonal do perfil para não cruzar as alças da frente
side_shoulder_fade = 1.0 - np_sstep(1380.0, 1465.0, py_f)
ws = np.where(
    ok_s & (~is_side_eye_risk),
    side_nx_ramp * 3.0 * np_sstep(6.0, side_front_clear, dist_side_front) * side_shoulder_fade,
    0.0,
)
wb = np_sstep(0.18, 0.62, ny) * 2.4 + 0.03

tot_w = np.maximum(1e-6, wf + ws + wb)
uv_rgb = (col_f * wf[:, :, None] + col_s * ws[:, :, None] + nape_col * wb[:, :, None]) / tot_w[:, :, None]
uv_rgb[py_f < (z_start_py + 22.0)] = skin_crown_col
img_uv_full = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Retrato_UV_Completa.png"), np.dstack([uv_rgb, np.ones((UV_H, UV_W), dtype=np.float32)]), "Luna_Retrato_UV_Completa")
img_uv_full.pack()

eye_l_inpaint = (ny < -0.1) & (py_f >= 808.0) & (py_f <= 878.0) & (px_f >= 565.0) & (px_f <= 696.0)
eye_r_inpaint = (ny < -0.1) & (py_f >= 805.0) & (py_f <= 878.0) & (px_f >= 895.0) & (px_f <= 1012.0)
mouth_inpaint = (ny < -0.1) & (py_f >= 1074.0) & (py_f <= 1098.0) & (px_f >= 742.0) & (px_f <= 860.0)

uv_clean_rgb = uv_rgb.copy()
lid_col_l = bilinear_sample(f_rgb_clean, np.full((1,), 630.0), np.full((1,), 782.0))[0]
lid_col_r = bilinear_sample(f_rgb_clean, np.full((1,), 956.0), np.full((1,), 782.0))[0]
lip_col_c = bilinear_sample(f_rgb_clean, np.full((1,), 801.0), np.full((1,), 1070.0))[0]
uv_clean_rgb[eye_l_inpaint] = lid_col_l
uv_clean_rgb[eye_r_inpaint] = lid_col_r
uv_clean_rgb[mouth_inpaint] = lip_col_c * 0.85 + np.array([0.85, 0.54, 0.47], dtype=np.float32) * 0.15

img_uv_clean = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Retrato_UV_Pele_Limpa.png"), np.dstack([uv_clean_rgb, np.ones((UV_H, UV_W), dtype=np.float32)]), "Luna_Retrato_UV_Pele_Limpa")
img_uv_clean.pack()

def make_pigment_material(name, tex_image, use_alpha=False, has_mapping=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping") if has_mapping else None
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = tex_image
    tex.extension = "CLIP" if use_alpha else "EXTEND"

    if mapping:
        nt.links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    else:
        nt.links.new(tex_coord.outputs["UV"], tex.inputs["Vector"])

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])

    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Roughness"].default_value = 0.95
    nt.links.new(tex.outputs["Color"], diff.inputs["Color"])

    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    mix_sh.inputs["Fac"].default_value = 0.94
    nt.links.new(diff.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(em.outputs["Emission"], mix_sh.inputs[2])

    if use_alpha:
        if hasattr(m, "blend_method"):
            m.blend_method = "BLEND"
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix_a = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(tex.outputs["Alpha"], mix_a.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mix_a.inputs[1])
        nt.links.new(mix_sh.outputs["Shader"], mix_a.inputs[2])
        nt.links.new(mix_a.outputs["Shader"], out.inputs["Surface"])
    else:
        nt.links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])
    return m, mapping

mat_bust, _ = make_pigment_material("Mat_Retrato_Pigmento", img_uv_full, use_alpha=False)
bust_mesh.materials.append(mat_bust)

world = bpy.data.worlds.new("LunaWorld")
scene.world = world
world.use_nodes = True
world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.16, 0.16, 0.20, 1.0)
world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 1.0

sun_d = bpy.data.lights.new("Luz_Suave", "SUN")
sun_d.energy = 1.2
sun_o = bpy.data.objects.new("Luz_Suave", sun_d)
sun_o.rotation_euler = (math.radians(35), 0.0, math.radians(-25))
scene.collection.objects.link(sun_o)

bpy.ops.preferences.addon_enable(module="cycles")
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 6
scene.cycles.max_bounces = 2
scene.cycles.diffuse_bounces = 1
scene.cycles.use_denoising = False
scene.render.resolution_x = 360
scene.render.resolution_y = 420
scene.view_settings.view_transform = "Standard"

def render_strip(cam_list, out_path, frame_no=1):
    scene.frame_set(frame_no)
    strips = []
    for i, c in enumerate(cam_list):
        scene.camera = c
        fp = f"/tmp/_luna_panel_{i}.png"
        scene.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(fp)
        im.colorspace_settings.name = "Non-Color"
        w, h = im.size[0], im.size[1]
        a = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        strips.append(a.reshape(h, w, 4)[::-1, :, :].copy())
        bpy.data.images.remove(im)
    save_rgba_topdown(out_path, np.concatenate(strips, axis=1))

render_strip([cam_front, cam_3q_l, cam_side, cam_3q_r, cam_back], os.path.join(ROOT, ".tmp_luna_etapa3_giro.png"))
log("✓ Prova intermediária da Etapa 3 salva em .tmp_luna_etapa3_giro.png")

# ==============================================================================
# ETAPA 4 & 5 — OLHOS LOCAIS, PÁLPEBRAS, ÍRIS CÔNCAVA, BOCA E CONTROLE DE ROSTO
# ==============================================================================

log("=== ETAPAS 4 & 5: Separando olhos locais, íris côncava, pálpebras, boca e drivers ===")
mat_bust_clean, _ = make_pigment_material("Mat_Retrato_Pele_Limpa", img_uv_clean, use_alpha=False)
bust_mesh.materials[0] = mat_bust_clean

def query_face_surface_y(wx, wz):
    py_target = world_z_to_front_py(wz)
    ri = int(np.clip(np.argmin(np.abs(z_py_arr - py_target)), 0, N_R - 1))
    front_half = section_verts[ri, N_S // 4 : (3 * N_S) // 4 + 1]
    return float(np.interp(wx, front_half[:, 0][::-1], front_half[:, 1][::-1]))

def build_local_patch_mesh(name, px_bounds, py_bounds, nx_div, ny_div, y_offset_func, collection, mat):
    x0, x1 = px_bounds
    y0, y1 = py_bounds
    bm_p = bmesh.new()
    uv_l = bm_p.loops.layers.uv.new("UVMap")
    pxs = np.linspace(x0, x1, nx_div, dtype=np.float32)
    pys = np.linspace(y0, y1, ny_div, dtype=np.float32)
    verts = []
    for iy, pyv in enumerate(pys):
        row = []
        for ix, pxv in enumerate(pxs):
            wx, wz = f_px_to_world_xz(float(pxv), float(pyv))
            wy = query_face_surface_y(wx, wz) + y_offset_func(float(pxv), float(pyv), ix / (nx_div - 1), iy / (ny_div - 1))
            row.append(bm_p.verts.new((wx, wy, wz)))
        verts.append(row)
    bm_p.verts.ensure_lookup_table()
    for iy in range(ny_div - 1):
        for ix in range(nx_div - 1):
            f = bm_p.faces.new((verts[iy][ix], verts[iy + 1][ix], verts[iy + 1][ix + 1], verts[iy][ix + 1]))
            f.smooth = True
            f.loops[0][uv_l].uv = (ix / (nx_div - 1), 1.0 - iy / (ny_div - 1))
            f.loops[1][uv_l].uv = (ix / (nx_div - 1), 1.0 - (iy + 1) / (ny_div - 1))
            f.loops[2][uv_l].uv = ((ix + 1) / (nx_div - 1), 1.0 - (iy + 1) / (ny_div - 1))
            f.loops[3][uv_l].uv = ((ix + 1) / (nx_div - 1), 1.0 - iy / (ny_div - 1))
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    m = bpy.data.meshes.new(name)
    bm_p.to_mesh(m); bm_p.free()
    m.materials.append(mat)
    ob = bpy.data.objects.new(name, m)
    collection.objects.link(ob)
    return ob

ctrl_obj = bpy.data.objects.new("Controle de rosto · piscar e abrir boca", None)
ctrl_obj.empty_display_type = "CIRCLE"
ctrl_obj.empty_display_size = 0.045
ctrl_obj.location = (0.0, 0.0, 0.345)
scene.collection.objects.link(ctrl_obj)

def add_prop(obj, key, default_val, mn, mx, desc):
    obj[key] = float(default_val)
    ui = obj.id_properties_ui(key)
    ui.update(min=float(mn), max=float(mx), soft_min=float(mn), soft_max=float(mx), description=desc)

add_prop(ctrl_obj, "piscar", 0.0, 0.0, 1.0, "Fecha pálpebras e recolhe olho/íris (0..1)")
add_prop(ctrl_obj, "abrir_boca", 0.0, 0.0, 1.0, "Abre lábios revelando cavidade e dentes (0..1)")
add_prop(ctrl_obj, "segue_camera", 1.0, 0.0, 1.0, "Acompanhamento automático da câmera da cena (0/1)")
add_prop(ctrl_obj, "olhar_lado", 0.0, -1.0, 1.0, "Correção manual do desvio horizontal (-1..1)")

def add_simple_driver(target_struct, data_path, expr, var_defs, index=-1):
    fc = target_struct.driver_add(data_path) if index < 0 else target_struct.driver_add(data_path, index)
    drv = fc.driver
    drv.type = "SCRIPTED"
    for vname, vtype, obj_ref, prop_or_ttype in var_defs:
        var = drv.variables.new()
        var.name = vname
        var.type = "SINGLE_PROP"
        if isinstance(obj_ref, bpy.types.Scene):
            var.targets[0].id_type = "SCENE"
        var.targets[0].id = obj_ref
        var.targets[0].data_path = prop_or_ttype
    drv.expression = expr
    return fc

EYE_SPECS = [
    {"suffix": "Esq", "px_box": (555.0, 706.0), "py_box": (786.0, 884.0), "iris_cx": 633.5, "iris_cy": 850.5, "iris_r": 35.0, "close_y_mid": 858.0},
    {"suffix": "Dir", "px_box": (888.0, 1045.0), "py_box": (784.0, 884.0), "iris_cx": 953.5, "iris_cy": 849.0, "iris_r": 34.0, "close_y_mid": 857.0},
]
MAX_LOOK_PX = 25.0

for sp in EYE_SPECS:
    sfx = sp["suffix"]
    x0, x1 = sp["px_box"]
    y0, y1 = sp["py_box"]
    icx, icy, ir = sp["iris_cx"], sp["iris_cy"], sp["iris_r"]

    pw, ph = 256, 192
    xs_g = np.linspace(x0, x1, pw, dtype=np.float32)
    ys_g = np.linspace(y0, y1, ph, dtype=np.float32)
    gx_e, gy_e = np.meshgrid(xs_g, ys_g)
    scl_col = np.ones((ph, pw, 4), dtype=np.float32)
    top_shadow_t = 1.0 - np_sstep(y0 + 18.0, y0 + 52.0, gy_e)
    scl_col[:, :, :3] = np.array([0.965, 0.965, 0.975], dtype=np.float32) * (1.0 - 0.16 * top_shadow_t[:, :, None]) + np.array([0.74, 0.76, 0.84], dtype=np.float32) * (0.16 * top_shadow_t[:, :, None])
    img_scl = save_rgba_topdown(os.path.join(TEX_DIR, f"Luna_Sclera_{sfx}.png"), scl_col, f"Luna_Sclera_{sfx}")
    img_scl.pack()
    mat_scl, _ = make_pigment_material(f"Mat_Sclera_{sfx}", img_scl, use_alpha=False)

    scl_obj = build_local_patch_mesh(f"Olho_Branco_{sfx}", (x0 + 8.0, x1 - 8.0), (y0 + 14.0, y1 - 4.0), 14, 10, lambda px, py, u, v: 0.0012, col_eyes, mat_scl)
    scl_obj.shape_key_add(name="Basis")
    sk_scl_hide = scl_obj.shape_key_add(name="Piscar_Recolher")
    for i, v in enumerate(sk_scl_hide.data):
        v.co = scl_obj.data.vertices[i].co + Vector((0.0, 0.0030, 0.0))
    add_simple_driver(sk_scl_hide, "value", "p", [("p", "PROP", ctrl_obj, '["piscar"]')])

    iw, ih = 256, 256
    pad_ir = ir * 1.18
    ixs = np.linspace(icx - pad_ir, icx + pad_ir, iw, dtype=np.float32)
    iys = np.linspace(icy - pad_ir, icy + pad_ir, ih, dtype=np.float32)
    gix, giy = np.meshgrid(ixs, iys)
    ir_sample = bilinear_sample(f_rgb, gix, giy)
    dist_ir = np.hypot(gix - icx, giy - icy)
    ir_mask = 1.0 - np_sstep(ir * 0.96, ir * 1.05, dist_ir)
    iris_upper_fill = np.array([0.16, 0.22, 0.30], dtype=np.float32)
    need_top_fill = (giy < icy - 8.0) & ((ir_sample[:, :, 0] > 0.65) | (0.299 * ir_sample[:, :, 0] + 0.587 * ir_sample[:, :, 1] + 0.114 * ir_sample[:, :, 2] < 0.08))
    top_zone = np_sstep(icy - 6.0, icy - 18.0, giy) * (1.0 - np_sstep(ir * 0.85, ir * 1.02, dist_ir))
    ir_sample = np.where((need_top_fill & (top_zone > 0.2))[:, :, None], iris_upper_fill, ir_sample)
    img_iris = save_rgba_topdown(os.path.join(TEX_DIR, f"Luna_Iris_{sfx}.png"), np.dstack([ir_sample, ir_mask]), f"Luna_Iris_{sfx}")
    img_iris.pack()
    mat_iris, iris_mapping = make_pigment_material(f"Mat_Iris_{sfx}", img_iris, use_alpha=True, has_mapping=True)

    iris_box_x0, iris_box_x1 = icx - pad_ir, icx + pad_ir
    iris_box_y0, iris_box_y1 = icy - pad_ir, icy + pad_ir

    def iris_concave_depth(pxv, pyv, shift_px=0.0):
        d = math.hypot(pxv - (icx + shift_px), pyv - icy)
        r_norm = min(1.0, d / (ir * 1.02))
        return 0.0005 + ((1.0 - r_norm * r_norm) ** 1.4) * 0.0016

    iris_obj = build_local_patch_mesh(f"Iris_Concava_{sfx}", (iris_box_x0, iris_box_x1), (iris_box_y0, iris_box_y1), 26, 26, lambda px, py, u, v: iris_concave_depth(px, py, 0.0), col_eyes, mat_iris)
    iris_obj.shape_key_add(name="Basis")
    sk_ir_l = iris_obj.shape_key_add(name="Olhar_Esq")
    sk_ir_r = iris_obj.shape_key_add(name="Olhar_Dir")
    sk_ir_hide = iris_obj.shape_key_add(name="Piscar_Recolher")

    for key_obj, sgn_shift in ((sk_ir_l, -1.0), (sk_ir_r, 1.0)):
        idx_v = 0
        for pyv in np.linspace(iris_box_y0, iris_box_y1, 26, dtype=np.float32):
            for pxv in np.linspace(iris_box_x0, iris_box_x1, 26, dtype=np.float32):
                wx, wz = f_px_to_world_xz(float(pxv), float(pyv))
                wy = query_face_surface_y(wx, wz) + iris_concave_depth(float(pxv), float(pyv), sgn_shift * MAX_LOOK_PX)
                key_obj.data[idx_v].co = (wx, wy, wz)
                idx_v += 1

    for i, v in enumerate(sk_ir_hide.data):
        v.co = iris_obj.data.vertices[i].co + Vector((0.0, 0.0034, 0.0))

    look_expr = "min(1.0, max(-1.0, seg * (atan2(cx, max(0.05, -cy)) / 0.56) + man))"
    look_vars = [
        ("seg", "PROP", ctrl_obj, '["segue_camera"]'),
        ("man", "PROP", ctrl_obj, '["olhar_lado"]'),
        ("cx", "PROP", scene, "camera.location[0]"),
        ("cy", "PROP", scene, "camera.location[1]"),
    ]
    add_simple_driver(sk_ir_r, "value", f"max(0.0, {look_expr})", look_vars)
    add_simple_driver(sk_ir_l, "value", f"max(0.0, -({look_expr}))", look_vars)
    add_simple_driver(sk_ir_hide, "value", "p", [("p", "PROP", ctrl_obj, '["piscar"]')])

    uv_shift_scale = MAX_LOOK_PX / (2.0 * pad_ir)
    add_simple_driver(iris_mapping.inputs["Location"], "default_value", f"-({uv_shift_scale:.5f}) * ({look_expr})", look_vars, index=0)

    lw_px, lh_px = 256, 192
    lxs = np.linspace(x0, x1, lw_px, dtype=np.float32)
    lys = np.linspace(y0 - 20.0, y1 + 10.0, lh_px, dtype=np.float32)
    glx, gly = np.meshgrid(lxs, lys)
    lid_rgb = bilinear_sample(f_rgb_clean, glx, gly)
    lid_lum = 0.299 * lid_rgb[:, :, 0] + 0.587 * lid_rgb[:, :, 1] + 0.114 * lid_rgb[:, :, 2]

    u_cols = np.clip((glx - x0) / (x1 - x0), 0.0, 1.0)
    arch = np.maximum(0.0, np.sin(u_cols * math.pi)) ** 0.72
    y_open_top = (sp["close_y_mid"] - 4.0) - 42.0 * arch
    y_open_bot = (sp["close_y_mid"] + 4.0) + 18.0 * (np.maximum(0.0, np.sin(u_cols * math.pi)) ** 0.8)

    upper_alpha = 1.0 - np_sstep(y_open_top - 2.0, y_open_top + 6.0, gly)
    lower_alpha = np_sstep(y_open_bot - 5.0, y_open_bot + 2.0, gly)

    is_eye_interior_rgb = (gly > y_open_top - 8.0) & (lid_lum > 0.42)
    lid_skin_fill = bilinear_sample(f_rgb_clean, glx, np.minimum(gly, y_open_top - 16.0))
    lid_rgb_up = np.where(is_eye_interior_rgb[:, :, None], lid_skin_fill, lid_rgb)
    lash_border = np_sstep(y_open_top - 7.0, y_open_top - 1.0, gly) * (1.0 - np_sstep(y_open_top + 2.0, y_open_top + 7.0, gly))
    lid_rgb_up = lid_rgb_up * (1.0 - 0.82 * lash_border[:, :, None]) + np.array([0.08, 0.06, 0.07], dtype=np.float32) * (0.82 * lash_border[:, :, None])

    img_up = save_rgba_topdown(os.path.join(TEX_DIR, f"Luna_Palpebra_Sup_{sfx}.png"), np.dstack([lid_rgb_up, upper_alpha]), f"Luna_Palpebra_Sup_{sfx}")
    img_lo = save_rgba_topdown(os.path.join(TEX_DIR, f"Luna_Palpebra_Inf_{sfx}.png"), np.dstack([lid_rgb, lower_alpha]), f"Luna_Palpebra_Inf_{sfx}")
    img_up.pack(); img_lo.pack()
    mat_up, _ = make_pigment_material(f"Mat_Palpebra_Sup_{sfx}", img_up, use_alpha=True)
    mat_lo, _ = make_pigment_material(f"Mat_Palpebra_Inf_{sfx}", img_lo, use_alpha=True)

    NX_L, NY_L = 18, 12
    up_obj = build_local_patch_mesh(f"Palpebra_Sup_{sfx}", (x0, x1), (y0 - 20.0, y1 + 10.0), NX_L, NY_L, lambda px, py, u, v: -0.0005, col_eyes, mat_up)
    lo_obj = build_local_patch_mesh(f"Palpebra_Inf_{sfx}", (x0, x1), (y0 - 20.0, y1 + 10.0), NX_L, NY_L, lambda px, py, u, v: -0.0003, col_eyes, mat_lo)

    up_obj.shape_key_add(name="Basis")
    sk_up_blink = up_obj.shape_key_add(name="Piscar")
    lo_obj.shape_key_add(name="Basis")
    sk_lo_blink = lo_obj.shape_key_add(name="Piscar")

    pys_l = np.linspace(y0 - 20.0, y1 + 10.0, NY_L, dtype=np.float32)
    pxs_l = np.linspace(x0, x1, NX_L, dtype=np.float32)
    idx_v = 0
    for iy, pyv in enumerate(pys_l):
        v_frac = iy / float(NY_L - 1)
        for ix, pxv in enumerate(pxs_l):
            u_c = max(0.0, min(1.0, (pxv - x0) / (x1 - x0)))
            s_uc = max(0.0, math.sin(u_c * math.pi))
            y_close = sp["close_y_mid"] + 12.0 * (s_uc ** 0.75)
            y_cur_top = (sp["close_y_mid"] - 4.0) - 42.0 * (s_uc ** 0.72)
            y_cur_bot = (sp["close_y_mid"] + 4.0) + 18.0 * (s_uc ** 0.8)

            wx_u, wz_u = f_px_to_world_xz(float(pxv), float(pyv) + max(0.0, y_close - y_cur_top) * (v_frac ** 1.15))
            sk_up_blink.data[idx_v].co = (wx_u, query_face_surface_y(wx_u, wz_u) - 0.0005, wz_u)

            wx_l, wz_l = f_px_to_world_xz(float(pxv), float(pyv) + (y_close - y_cur_bot) * ((1.0 - v_frac) ** 1.2))
            sk_lo_blink.data[idx_v].co = (wx_l, query_face_surface_y(wx_l, wz_l) - 0.0003, wz_l)
            idx_v += 1

    add_simple_driver(sk_up_blink, "value", "p", [("p", "PROP", ctrl_obj, '["piscar"]')])
    add_simple_driver(sk_lo_blink, "value", "p", [("p", "PROP", ctrl_obj, '["piscar"]')])

# `05 · Lábios e cavidade`
mx0, mx1 = 735.0, 867.0
my0, my1 = 1054.0, 1126.0
mw, mh = 256, 160
mxs = np.linspace(mx0, mx1, mw, dtype=np.float32)
mys = np.linspace(my0, my1, mh, dtype=np.float32)
gmx, gmy = np.meshgrid(mxs, mys)
m_rgb = bilinear_sample(f_rgb_clean, gmx, gmy)
mu_c = np.clip((gmx - 742.0) / (860.0 - 742.0), 0.0, 1.0)
m_crease_y = 1086.0 - 3.5 * np.sin(mu_c * math.pi)

lip_up_a = (1.0 - np_sstep(m_crease_y - 1.5, m_crease_y + 2.5, gmy)) * np_sstep(my0, my0 + 8.0, gmy) * np_sstep(mx0, mx0 + 12.0, gmx) * (1.0 - np_sstep(mx1 - 12.0, mx1, gmx))
lip_lo_a = np_sstep(m_crease_y - 2.0, m_crease_y + 2.0, gmy) * (1.0 - np_sstep(my1 - 10.0, my1, gmy)) * np_sstep(mx0, mx0 + 12.0, gmx) * (1.0 - np_sstep(mx1 - 12.0, mx1, gmx))

img_lup = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Labio_Superior.png"), np.dstack([m_rgb, lip_up_a]), "Luna_Labio_Superior")
img_llo = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Labio_Inferior.png"), np.dstack([m_rgb, lip_lo_a]), "Luna_Labio_Inferior")
img_lup.pack(); img_llo.pack()
mat_lup, _ = make_pigment_material("Mat_Labio_Sup", img_lup, use_alpha=True)
mat_llo, _ = make_pigment_material("Mat_Labio_Inf", img_llo, use_alpha=True)

NX_M, NY_M = 18, 12
lup_obj = build_local_patch_mesh("Labio_Superior", (mx0, mx1), (my0, my1), NX_M, NY_M, lambda px, py, u, v: -0.0005, col_mouth, mat_lup)
llo_obj = build_local_patch_mesh("Labio_Inferior", (mx0, mx1), (my0, my1), NX_M, NY_M, lambda px, py, u, v: -0.0004, col_mouth, mat_llo)

lup_obj.shape_key_add(name="Basis")
sk_lup_open = lup_obj.shape_key_add(name="Abrir_Boca")
llo_obj.shape_key_add(name="Basis")
sk_llo_open = llo_obj.shape_key_add(name="Abrir_Boca")

pys_m = np.linspace(my0, my1, NY_M, dtype=np.float32)
pxs_m = np.linspace(mx0, mx1, NX_M, dtype=np.float32)
idx_v = 0
for iy, pyv in enumerate(pys_m):
    v_f = iy / float(NY_M - 1)
    for ix, pxv in enumerate(pxs_m):
        u_c = max(0.0, min(1.0, (pxv - 742.0) / (860.0 - 742.0)))
        arch_m = math.sin(u_c * math.pi) ** 1.1
        wx_u, wz_u = f_px_to_world_xz(float(pxv), float(pyv) - 5.5 * arch_m * (v_f ** 1.2))
        sk_lup_open.data[idx_v].co = (wx_u, query_face_surface_y(wx_u, wz_u) - 0.0005, wz_u)

        wx_l, wz_l = f_px_to_world_xz(float(pxv), float(pyv) + 28.0 * arch_m * ((1.0 - v_f) ** 0.75))
        sk_llo_open.data[idx_v].co = (wx_l, query_face_surface_y(wx_l, wz_l) - 0.0004 + arch_m * 0.0012, wz_l)
        idx_v += 1

add_simple_driver(sk_lup_open, "value", "b", [("b", "PROP", ctrl_obj, '["abrir_boca"]')])
add_simple_driver(sk_llo_open, "value", "b", [("b", "PROP", ctrl_obj, '["abrir_boca"]')])

bust_obj.shape_key_add(name="Basis")
sk_bust_mouth = bust_obj.shape_key_add(name="Boca_Recuo")
m_ctr_x, m_ctr_z = f_px_to_world_xz(801.0, 1094.0)
for i, v in enumerate(bust_mesh.vertices):
    co = v.co.copy()
    if co.y < 0.0:
        dx_m = abs(co.x - m_ctr_x) / 0.0155
        dz_m = abs(co.z - m_ctr_z) / 0.0095
        r2 = dx_m * dx_m + dz_m * dz_m
        if r2 < 1.0:
            co.y += (1.0 - r2) * 0.0085
    sk_bust_mouth.data[i].co = co
add_simple_driver(sk_bust_mouth, "value", "b", [("b", "PROP", ctrl_obj, '["abrir_boca"]')])

cav_img = np.zeros((64, 64, 4), dtype=np.float32)
cav_img[:, :, :3] = np.array([0.16, 0.055, 0.075], dtype=np.float32)
cav_img[:, :, 3] = 1.0
img_cav = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Boca_Cavidade.png"), cav_img, "Luna_Boca_Cavidade")
img_cav.pack()
mat_cav, _ = make_pigment_material("Mat_Boca_Cavidade", img_cav, use_alpha=False)
cav_obj = build_local_patch_mesh("Cavidade_Boca", (752.0, 850.0), (1076.0, 1114.0), 10, 8, lambda px, py, u, v: 0.0028, col_mouth, mat_cav)

teeth_img = np.ones((64, 128, 4), dtype=np.float32)
teeth_img[:, :, :3] = np.array([0.96, 0.94, 0.92], dtype=np.float32)
gx_t = np.linspace(-1.0, 1.0, 128, dtype=np.float32)[None, :]
gy_t = np.linspace(-1.0, 1.0, 64, dtype=np.float32)[:, None]
teeth_img[:, :, 3] = np_sstep(0.95, 0.70, np.abs(gx_t)) * np_sstep(0.95, 0.55, np.abs(gy_t))
img_teeth = save_rgba_topdown(os.path.join(TEX_DIR, "Luna_Dentes.png"), teeth_img, "Luna_Dentes")
img_teeth.pack()
mat_teeth, _ = make_pigment_material("Mat_Dentes_Superiores", img_teeth, use_alpha=True)
teeth_obj = build_local_patch_mesh("Dentes_Superiores", (764.0, 838.0), (1080.0, 1094.0), 10, 6, lambda px, py, u, v: 0.0014, col_mouth, mat_teeth)

for ob_in in (cav_obj, teeth_obj):
    ob_in.shape_key_add(name="Basis")
    sk_closed = ob_in.shape_key_add(name="Fechado_Recolhido")
    for i, v in enumerate(ob_in.data.vertices):
        sk_closed.data[i].co = v.co + Vector((0.0, 0.006, 0.0))
    add_simple_driver(sk_closed, "value", "1.0 - b", [("b", "PROP", ctrl_obj, '["abrir_boca"]')])

# ==============================================================================
# ETAPA 6 — TIMELINE DOCUMENTADA (1, 31, 64, 98, 120), SALVAMENTO E PROVA A/B
# ==============================================================================

log("=== ETAPA 6: Configurando timeline (1, 31, 64, 98, 120), empacotando e salvando .blend ===")
scene.frame_start = 1
scene.frame_end = 120

for fr, mname, cam_o, v_piscar, v_boca in (
    (1, "Frente", cam_front, 0.0, 0.0),
    (31, "3_4_Esq", cam_3q_l, 0.0, 0.0),
    (64, "3_4_Dir", cam_3q_r, 0.0, 0.0),
    (98, "Piscada", cam_front, 1.0, 0.0),
    (120, "Boca_Aberta", cam_3q_l, 0.0, 1.0),
):
    scene.frame_set(fr)
    ctrl_obj["piscar"] = v_piscar
    ctrl_obj["abrir_boca"] = v_boca
    ctrl_obj.keyframe_insert(data_path='["piscar"]', frame=fr)
    ctrl_obj.keyframe_insert(data_path='["abrir_boca"]', frame=fr)
    mk = scene.timeline_markers.new(mname, frame=fr)
    mk.camera = cam_o

scene.frame_set(1)
scene.camera = cam_front
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
log(f"✓ .blend salvo em {OUT_BLEND} ({os.path.getsize(OUT_BLEND)/1024/1024:.2f} MB)")

try:
    bpy.ops.object.select_all(action="DESELECT")
    for col in (col_bust, col_eyes, col_mouth):
        for o in col.objects:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_format="GLB", export_morph=True, export_materials="EXPORT")
    log(f"✓ GLB exportado em {OUT_GLB} ({os.path.getsize(OUT_GLB)/1024:.0f} KB)")
except Exception as ex:
    log(f"Aviso GLB: {ex}")

log("=== Conferência independente: reabrindo .blend empacotado e renderizando provas Cycles ===")
bpy.ops.wm.open_mainfile(filepath=OUT_BLEND)
scene = bpy.context.scene
ctrl_obj = bpy.data.objects["Controle de rosto · piscar e abrir boca"]

def render_state_panel(cam_name, piscar=0.0, boca=0.0, segue=1.0, olhar=0.0, frame=1):
    scene.frame_set(frame)
    ctrl_obj["piscar"] = float(piscar)
    ctrl_obj["abrir_boca"] = float(boca)
    ctrl_obj["segue_camera"] = float(segue)
    ctrl_obj["olhar_lado"] = float(olhar)
    scene.camera = bpy.data.objects[cam_name]
    bpy.context.evaluated_depsgraph_get().update()
    fp = "/tmp/_luna_ab.png"
    scene.render.filepath = fp
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(fp)
    im.colorspace_settings.name = "Non-Color"
    w, h = im.size[0], im.size[1]
    a = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(a)
    arr = a.reshape(h, w, 4)[::-1, :, :].copy()
    bpy.data.images.remove(im)
    return arr

sheet_main = np.concatenate([
    render_state_panel("Cam_Frente", 0.0, 0.0, 1.0, 0.0, frame=1),
    render_state_panel("Cam_3Q_Esq", 0.0, 0.0, 1.0, 0.0, frame=31),
    render_state_panel("Cam_Perfil", 0.0, 0.0, 0.0, 0.0, frame=1),
    render_state_panel("Cam_3Q_Dir", 0.0, 0.0, 1.0, 0.0, frame=64),
    render_state_panel("Cam_Nuca", 0.0, 0.0, 0.0, 0.0, frame=1),
    render_state_panel("Cam_Frente", 1.0, 0.0, 1.0, 0.0, frame=98),
    render_state_panel("Cam_3Q_Esq", 0.0, 1.0, 1.0, 0.0, frame=120),
], axis=1)
save_rgba_topdown(os.path.join(ROOT, ".tmp_luna_final_provas.png"), sheet_main)

sheet_ab = np.concatenate([
    render_state_panel("Cam_A_B_3Q_Esq", 0.0, 0.0, 0.0, 0.0, frame=1),
    render_state_panel("Cam_A_B_3Q_Esq", 0.0, 0.0, 1.0, 0.0, frame=1),
    render_state_panel("Cam_A_B_3Q_Dir", 0.0, 0.0, 0.0, 0.0, frame=1),
    render_state_panel("Cam_A_B_3Q_Dir", 0.0, 0.0, 1.0, 0.0, frame=1),
    render_state_panel("Cam_A_B_3Q_Esq", 1.0, 0.0, 1.0, 0.0, frame=1),
], axis=1)
save_rgba_topdown(os.path.join(ROOT, ".tmp_luna_olhar_ab.png"), sheet_ab)

with open(OUT_META, "w", encoding="utf-8") as f:
    json.dump({
        "title": "Luna · Busto Pintado 3D (Blender)",
        "blendUrl": "/assets/experiments/luna-busto-pintado.blend",
        "glbUrl": "/assets/experiments/luna-busto-pintado.glb",
        "frontRefUrl": "/assets/aistudio/luna_cabe_a_frontal_careca_425c9595.webp",
        "sideRefUrl": "/assets/aistudio/luna_cabe_a_lateral_careca_150bd6d0.webp",
        "landmarks": {
            "front": {"crownY": FRONT_Y_CROWN, "eyeY": FRONT_Y_EYE, "noseY": FRONT_Y_NOSE, "mouthY": FRONT_Y_MOUTH, "chinY": FRONT_Y_CHIN},
            "side": {"crownY": SIDE_Y_CROWN, "eyeY": SIDE_Y_EYE, "noseY": SIDE_Y_NOSE, "mouthY": SIDE_Y_MOUTH, "chinY": SIDE_Y_CHIN},
            "note": "Perfil verticalmente 10% maior e com queixo mais baixo que a frente; alinhamento por marcos preservando a arte frontal intacta e interpretando a nuca na mesma paleta.",
        },
        "controls": ["piscar", "abrir_boca", "segue_camera", "olhar_lado"],
        "timelineFrames": [1, 31, 64, 98, 120],
        "maxLookPx": MAX_LOOK_PX,
    }, f, indent=2, ensure_ascii=False)

log(f"ALL DONE em {time.time() - t_start:.1f}s!")
