"""
100% 360° 3D GREASE PENCIL PAINTING IN BLENDER 4.2.23 LTS (ZERO 3D MESHES!)
Source: BOTH aligned orthographic views of `src/assets/images/male_outfit_sheet2_1797348074613.jpg`
  - Front (0°):  x in [0, 496]  (faces +Z in viewer / -Y in Blender)
  - Side (90°):  x in [496, 896] (faces LEFT = +Z front in viewer!)

Builds:
  1. `public/assets/experiments/masculino-pintura-3d.blend` — REAL editable Blender scene with:
       - `Ref_Frente` (EMPTY image at 0°), `Ref_Perfil` (EMPTY image at 90°)
       - `Masculino_Pintura_3D` (native GPENCIL with 4 rotating layers: 01_Frente, 02_Perfil_Esq, 03_Perfil_Dir, 04_Costas)
       - ZERO 3D meshes (`len(bpy.data.meshes) == 0`)!
  2. `public/assets/experiments/masculino-pintura-3d.bin`   — Compact 16-byte oriented 3D brush strokes for 60fps WebGL.
  3. `public/assets/experiments/masculino-pintura-3d-ink.json` — Real 3D tapered nanquim ink contour strokes.
  4. `public/assets/experiments/masculino-pintura-3d-meta.json` — Palette & metadata.
  5. `.tmp_masculino_3d_paint_check.png` — 5-angle proof (Front, Side, 3/4, Back, Face Closeup) rendered from exported strokes!
"""
import collections
import json
import math
import os
import struct
import time
import numpy as np
import bpy

t0 = time.time()
ROOT = os.getcwd()
SRC_IMG = os.path.join(ROOT, "src/assets/images/male_outfit_sheet2_1797348074613.jpg")
OUT_DIR = os.path.join(ROOT, "public/assets/experiments")
OUT_BLEND = os.path.join(OUT_DIR, "masculino-pintura-3d.blend")
OUT_BIN = os.path.join(OUT_DIR, "masculino-pintura-3d.bin")
OUT_INK = os.path.join(OUT_DIR, "masculino-pintura-3d-ink.json")
OUT_META = os.path.join(OUT_DIR, "masculino-pintura-3d-meta.json")
OUT_REF_SIDE = os.path.join(OUT_DIR, "masculino-ref-side.png")
OUT_PROOF = os.path.join(ROOT, ".tmp_masculino_3d_paint_check.png")
os.makedirs(OUT_DIR, exist_ok=True)

def log(msg):
    print(msg, flush=True)

log("=== [1/6] Loading aligned Front + Side stylized reference sheet (Masculino) ===")
bpy.ops.wm.read_factory_settings(use_empty=True)
img = bpy.data.images.load(SRC_IMG)
img.colorspace_settings.name = 'Non-Color'
W_ALL, H_ALL = img.size[0], img.size[1]
arr = np.empty(W_ALL * H_ALL * 4, dtype=np.float32)
img.pixels.foreach_get(arr)
rgb_all = arr.reshape(H_ALL, W_ALL, 4)[::-1, :, :3].copy()  # top-to-bottom [0..1]
bpy.data.images.remove(img)

# Detect clean vertical split
fg_any = rgb_all.min(axis=2) < 0.92
split_x = int(W_ALL * 0.50) + int(np.argmin(fg_any.sum(axis=0)[int(W_ALL * 0.50):int(W_ALL * 0.65)]))
f_rgb = rgb_all[:, :split_x].copy()
s_rgb = rgb_all[:, split_x:].copy()
Hf, Wf = f_rgb.shape[:2]
Hs, Ws = s_rgb.shape[:2]

# Flood-fill border background removal so interior WHITE T-shirt & eye sclera stay 100% intact!
def foreground_floodfill(rgb_panel):
    hh, ww = rgb_panel.shape[:2]
    lum = 0.299 * rgb_panel[:, :, 0] + 0.587 * rgb_panel[:, :, 1] + 0.114 * rgb_panel[:, :, 2]
    sat = rgb_panel.max(axis=2) - rgb_panel.min(axis=2)
    is_bg = (lum > 0.93) & (sat < 0.055)
    visited = np.zeros((hh, ww), dtype=bool)
    q = collections.deque()
    for x in range(ww):
        if is_bg[0, x] and not visited[0, x]:
            visited[0, x] = True; q.append((0, x))
        if is_bg[hh - 1, x] and not visited[hh - 1, x]:
            visited[hh - 1, x] = True; q.append((hh - 1, x))
    for y in range(hh):
        if is_bg[y, 0] and not visited[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if is_bg[y, ww - 1] and not visited[y, ww - 1]:
            visited[y, ww - 1] = True; q.append((y, ww - 1))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < hh and 0 <= nx < ww and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return ~visited

f_fg = foreground_floodfill(f_rgb)
s_fg = foreground_floodfill(s_rgb)

# Save clean cropped side reference PNG (for Blender EMPTY + studio comparison)
sy_nz, sx_nz = np.nonzero(s_fg)
s_crop = s_rgb[max(0, sy_nz.min() - 24):min(Hs, sy_nz.max() + 25), max(0, sx_nz.min() - 22):min(Ws, sx_nz.max() + 23)]
s_img = bpy.data.images.new("Ref_Side_Crop", width=s_crop.shape[1], height=s_crop.shape[0], alpha=False)
s_rgba = np.ones((s_crop.shape[0], s_crop.shape[1], 4), dtype=np.float32)
s_rgba[:, :, :3] = s_crop[::-1, :, :]
s_img.pixels.foreach_set(s_rgba.ravel())
s_img.filepath_raw = OUT_REF_SIDE
s_img.file_format = 'PNG'
s_img.save()

# Eroded masks (2px inset) strictly for clean texture/color sampling (ZERO white halo!)
def erode_mask(mask, iters=2):
    out = mask.copy()
    for _ in range(iters):
        e = np.zeros_like(out)
        e[1:-1, 1:-1] = out[1:-1, 1:-1] & out[:-2, 1:-1] & out[2:, 1:-1] & out[1:-1, :-2] & out[1:-1, 2:]
        out = e
    return out

f_fg_tex = erode_mask(f_fg, 2)
s_fg_tex = erode_mask(s_fg, 2)

# Measure aligned coordinates
fy_nz, fx_nz = np.nonzero(f_fg)
Y_TOP = int(fy_nz.min())      # 36
Y_BOT = int(fy_nz.max())      # 1173
FIG_H_PX = float(Y_BOT - Y_TOP)
WORLD_H = 1.76
PX_TO_M = WORLD_H / FIG_H_PX
AXIS_XF = 255.0               # center of front figure in f_rgb
# In Side view, LEFT is FRONT (+Z)! Nose/toes point toward x=83, back/heels toward x=247.
AXIS_ZS = 186.0               # center spine axis in s_rgb (positive world Z = AXIS_ZS - sx)

log(f"Front={Wf}x{Hf} | Side={Ws}x{Hs} | H_px={FIG_H_PX:.0f} | px_to_m={PX_TO_M:.6f} | AXIS_XF={AXIS_XF} AXIS_ZS={AXIS_ZS}")

# Detect arm center curve in SIDE view from visible sleeve/hand!
# His right arm hangs down slightly angled forward from shoulder (y=240, x=190) to hand (y=620, x=165)
def side_arm_center_px(yp):
    t = np.clip((yp - 230.0) / 420.0, 0.0, 1.0)
    return 184.0 * (1.0 - t) + 162.0 * t

def row_runs(mask_row, min_w=2):
    m = np.concatenate([[0], mask_row.astype(np.int8), [0]])
    d = np.diff(m)
    a = np.nonzero(d == 1)[0]
    b = np.nonzero(d == -1)[0] - 1
    return [(int(x0), int(x1)) for x0, x1 in zip(a, b) if (x1 - x0 + 1) >= min_w]

# === [2/6] Carve smooth 3D surface occupancy volume for stroke placement (NO 3D mesh!) ===
log("=== [2/6] Building smooth 3D painting hull & exact outward normals ===")
X_MIN, X_MAX = -0.40, 0.40
Y_MIN, Y_MAX = 0.00, 1.78
Z_MIN, Z_MAX = -0.18, 0.20
NX, NY, NZ = 176, 350, 96

xs_w = np.linspace(X_MIN, X_MAX, NX, dtype=np.float32)
ys_w = np.linspace(Y_MIN, Y_MAX, NY, dtype=np.float32)
zs_w = np.linspace(Z_MIN, Z_MAX, NZ, dtype=np.float32)
DX = xs_w[1] - xs_w[0]
DY = ys_w[1] - ys_w[0]
DZ = zs_w[1] - zs_w[0]

vol = np.zeros((NY, NX, NZ), dtype=np.float32)
vol_crisp = np.zeros((NY, NX, NZ), dtype=bool)
# Keep region hint (0=general, 1=arm/hand, 2=head/hair, 3=blazer/shirt, 4=pants, 5=shoes)
vol_is_arm = np.zeros((NY, NX, NZ), dtype=bool)

for iy in range(NY):
    wy = float(ys_w[iy])
    yp = int(round(Y_BOT - wy / PX_TO_M))
    if yp < 0 or yp >= Hf:
        continue
    fr = f_fg[yp]
    sr = s_fg[yp]
    s_nz = np.nonzero(sr)[0]
    if len(s_nz) == 0:
        continue
    runs = row_runs(fr, min_w=2)
    if not runs:
        continue

    # Side profile z-extent at height yp (used for clean anatomical elliptical cross-sections!)
    s_z_vals = (AXIS_ZS - s_nz.astype(np.float32)) * PX_TO_M
    s_z_back = float(s_z_vals.min())
    s_z_front = float(s_z_vals.max())
    s_z_mid = 0.5 * (s_z_back + s_z_front)
    s_z_half = max(0.014, 0.5 * (s_z_front - s_z_back))

    is_in_arm_y = 215 <= yp <= 705
    is_shoulder_blend = 215 <= yp <= 345

    def fill_superellipse(x_center, rx_m, z_center, rz_m, power=2.0, mark_arm=False, mark_crisp=False):
        if rx_m < 0.004 or rz_m < 0.004:
            return
        dx_a = np.abs(xs_w - x_center) / rx_m
        dz_a = np.abs(zs_w - z_center) / rz_m
        ix_sel = np.nonzero(dx_a <= 1.0)[0]
        iz_sel = np.nonzero(dz_a <= 1.0)[0]
        if len(ix_sel) == 0 or len(iz_sel) == 0:
            return
        inside = (dx_a[ix_sel][:, None] ** power + dz_a[iz_sel][None, :] ** power) <= 1.0
        sub_v = vol[iy][np.ix_(ix_sel, iz_sel)]
        sub_v[inside] = 1.0
        vol[iy][np.ix_(ix_sel, iz_sel)] = sub_v
        if mark_arm:
            sub_a = vol_is_arm[iy][np.ix_(ix_sel, iz_sel)]
            sub_a[inside] = True
            vol_is_arm[iy][np.ix_(ix_sel, iz_sel)] = sub_a
        if mark_crisp:
            sub_c = vol_crisp[iy][np.ix_(ix_sel, iz_sel)]
            sub_c[inside] = True
            vol_crisp[iy][np.ix_(ix_sel, iz_sel)] = sub_c

    for (rx0, rx1) in runs:
        rc = 0.5 * (rx0 + rx1)
        dist_c = abs(rc - AXIS_XF)
        cx_m = (rc - AXIS_XF) * PX_TO_M
        rx_m = max(0.006, 0.5 * (rx1 - rx0 + 1) * PX_TO_M)

        # 1) Isolated hanging sleeve / cuff / hand / fingers (smooth rounded ovals!)
        if is_in_arm_y and len(runs) >= 2 and dist_c > 110.0:
            ac_m = (AXIS_ZS - side_arm_center_px(yp)) * PX_TO_M
            if yp < 470:
                half_d = 0.052
            elif yp < 565:
                t = (yp - 470.0) / 95.0
                half_d = 0.052 * (1.0 - t) + 0.042 * t
            elif yp < 625:
                t = (yp - 565.0) / 60.0
                half_d = 0.042 * (1.0 - t) + 0.015 * t
            else:
                half_d = 0.010
            eff_d = min(half_d, rx_m * 1.15) if yp >= 585 else half_d
            fill_superellipse(cx_m, rx_m, ac_m, eff_d, power=2.0, mark_arm=True, mark_crisp=(yp >= 580))
            continue

        # 2) Upper shoulder/armpit blend where blazer sleeves merge with chest
        if is_shoulder_blend and (rx1 - rx0) > 215:
            t_sh = np.clip((yp - 215.0) / 130.0, 0.0, 1.0)
            torso_rx = (108.0 * (1.0 - t_sh) + 102.0 * t_sh) * PX_TO_M
            torso_rx = min(torso_rx, rx_m)
            # Rounded tailored torso core
            fill_superellipse(0.0, torso_rx, s_z_mid, s_z_half, power=2.4)
            # Left & Right shoulder caps / upper sleeves blending smoothly from torso
            ac_m = (AXIS_ZS - side_arm_center_px(yp)) * PX_TO_M
            x_left = (rx0 - AXIS_XF) * PX_TO_M
            x_right = (rx1 - AXIS_XF) * PX_TO_M
            arm_span = max(0.025, (x_right - torso_rx * 0.72))
            for sgn in (-1.0, 1.0):
                arm_c = sgn * (torso_rx * 0.72 + arm_span * 0.5)
                fill_superellipse(arm_c, arm_span * 0.52, ac_m, 0.052, power=2.0, mark_arm=True)
            continue

        # 3) Waist/hips where forearms tuck close to torso (separate torso oval + left/right sleeves!)
        if 345 < yp <= 705 and (rx1 - rx0) > 245:
            torso_rx = 0.145
            fill_superellipse(0.0, torso_rx, s_z_mid, min(s_z_half, 0.108), power=2.4)
            ac_m = (AXIS_ZS - side_arm_center_px(yp)) * PX_TO_M
            arm_outer = rx_m
            arm_w = max(0.022, (arm_outer - torso_rx * 0.85) * 0.55)
            for sgn in (-1.0, 1.0):
                arm_c = sgn * (arm_outer - arm_w)
                fill_superellipse(arm_c, arm_w, ac_m, 0.048, power=2.0, mark_arm=True)
            continue

        # 4) Neck & collar transition (184 <= yp <= 228): keep neck column clean oval, zero cheek-depth fins!
        if 184 <= yp <= 228:
            neck_rx = min(rx_m, 0.047)
            fill_superellipse(0.0, neck_rx, s_z_mid, min(s_z_half, 0.052), power=2.0)
            if yp >= 210 and rx_m > 0.056:
                # Collar/trapezius slopes centered near spine plane (never sticking forward under chin!)
                fill_superellipse(0.0, rx_m * 0.96, 0.004, 0.054, power=2.2)
            continue

        # 5) Head, face & hair (yp < 184): smooth curved anatomical oval matching exact midline nose/chin profile!
        if yp < 184:
            # True curved anime skull/face: midline (x=0) matches exact nose/lips/chin/hair z_front, curving smoothly back to ears!
            fill_superellipse(cx_m, rx_m, s_z_mid, s_z_half, power=2.0)
            continue

        # 6) Legs / trousers (600 <= yp <= 1090): smooth oval leg cross-section per leg!
        if 600 <= yp <= 1090:
            t_lg = np.clip((yp - 600.0) / 490.0, 0.0, 1.0)
            max_hd_m = 0.072 * (1.0 - t_lg) + 0.046 * t_lg
            z_mid_m = 0.006 * (1.0 - t_lg) + (-0.012) * t_lg
            rz_leg = min(s_z_half, max_hd_m)
            fill_superellipse(cx_m, rx_m, z_mid_m, rz_leg, power=2.0)
            continue

        # 7) Sneakers (yp > 1090): clean rounded sneaker footprint per shoe (crisp sole!)
        if yp > 1090:
            # Clamp sneaker front-to-back cleanly around main foot (avoid double-staggered sole box!)
            sh_zf = min(s_z_front, 0.145)
            sh_zb = max(s_z_back, -0.075)
            sh_zc = 0.5 * (sh_zf + sh_zb)
            sh_zr = max(0.040, 0.5 * (sh_zf - sh_zb))
            fill_superellipse(cx_m, rx_m, sh_zc, sh_zr, power=2.6, mark_crisp=(yp >= 1135))
            continue

        # 8) Mid torso (228 < yp <= 600)
        fill_superellipse(cx_m, rx_m, s_z_mid, min(s_z_half, 0.112), power=2.4)

# Gentle 3D Gaussian smoothing for ultra-smooth normals, keeping only thin fingers & soles crisp
def gauss_blur_3d(v_in, passes=5):
    v = v_in.copy()
    k = np.array([0.25, 0.50, 0.25], dtype=np.float32)
    for _ in range(passes):
        o1 = np.zeros_like(v)
        o1[:, 1:-1, :] = k[0] * v[:, :-2, :] + k[1] * v[:, 1:-1, :] + k[2] * v[:, 2:, :]
        o2 = np.zeros_like(v)
        o2[:, :, 1:-1] = k[0] * o1[:, :, :-2] + k[1] * o1[:, :, 1:-1] + k[2] * o1[:, :, 2:]
        v = np.zeros_like(v)
        v[1:-1, :, :] = k[0] * o2[:-2, :, :] + k[1] * o2[1:-1, :, :] + k[2] * o2[2:, :, :]
    return v

v_soft = gauss_blur_3d(vol, passes=6)
v_sharp = gauss_blur_3d(vol, passes=1)
c_blend = gauss_blur_3d(vol_crisp.astype(np.float32), passes=2)
v_final = v_soft * (1.0 - c_blend) + v_sharp * c_blend

occ = v_final >= 0.46
eroded = occ.copy()
eroded[1:-1, 1:-1, 1:-1] = (
    occ[1:-1, 1:-1, 1:-1]
    & occ[:-2, 1:-1, 1:-1] & occ[2:, 1:-1, 1:-1]
    & occ[1:-1, :-2, 1:-1] & occ[1:-1, 2:, 1:-1]
    & occ[1:-1, 1:-1, :-2] & occ[1:-1, 1:-1, 2:]
)
surf = occ & (~eroded)
sy, sx, sz = np.nonzero(surf)
N_PTS = len(sy)
pos = np.column_stack([xs_w[sx], ys_w[sy], zs_w[sz]]).astype(np.float32)
is_arm_pt = vol_is_arm[sy, sx, sz]

# Exact mathematically smooth outward normals from -grad(v_final)!
gy, gx, gz = np.gradient(v_final, DY, DX, DZ)
nrms = np.column_stack([-gx[sy, sx, sz], -gy[sy, sx, sz], -gz[sy, sx, sz]]).astype(np.float32)
nlen = np.linalg.norm(nrms, axis=1, keepdims=True)
nlen[nlen < 1e-6] = 1.0
nrms /= nlen
log(f"3D surface painted strokes: {N_PTS:,} (arm/hand pts: {int(is_arm_pt.sum()):,})")

# Precompute crisp 3D front/side/back lookup grids for projecting ink lineart!
f_z_front = np.full((NY, NX), -999.0, dtype=np.float32)
f_z_back = np.full((NY, NX), 999.0, dtype=np.float32)
s_x_left = np.full((NY, NZ), 999.0, dtype=np.float32)
s_x_right = np.full((NY, NZ), -999.0, dtype=np.float32)
for iy_i, ix_i, iz_i in zip(sy, sx, sz):
    zv = zs_w[iz_i]
    xv = xs_w[ix_i]
    if zv > f_z_front[iy_i, ix_i]:
        f_z_front[iy_i, ix_i] = zv
    if zv < f_z_back[iy_i, ix_i]:
        f_z_back[iy_i, ix_i] = zv
    if xv < s_x_left[iy_i, iz_i]:
        s_x_left[iy_i, iz_i] = xv
    if xv > s_x_right[iy_i, iz_i]:
        s_x_right[iy_i, iz_i] = xv

# === [3/6] Paint crisp anime colors across 360° (Front + Left/Right Profile + Synthesized Anime Back!) ===
log("=== [3/6] Painting crisp anime palette across Front (0°), Profiles (±90°), and Back (180°) ===")

def sample_masked(img_rgb, mask, px_a, py_a):
    hh, ww = mask.shape
    ix = np.clip(np.rint(px_a).astype(np.int32), 0, ww - 1)
    iy = np.clip(np.rint(py_a).astype(np.int32), 0, hh - 1)
    ok = mask[iy, ix]
    col = img_rgb[iy, ix]
    x0 = np.clip(np.floor(px_a).astype(np.int32), 0, ww - 2)
    y0 = np.clip(np.floor(py_a).astype(np.int32), 0, hh - 2)
    fx = (px_a - x0)[:, None]; fy = (py_a - y0)[:, None]
    all4 = mask[y0, x0] & mask[y0, x0 + 1] & mask[y0 + 1, x0] & mask[y0 + 1, x0 + 1]
    bl = (img_rgb[y0, x0] * (1 - fx) + img_rgb[y0, x0 + 1] * fx) * (1 - fy) + (img_rgb[y0 + 1, x0] * (1 - fx) + img_rgb[y0 + 1, x0 + 1] * fx) * fy
    res = np.where(all4[:, None], bl, col)
    return res, ok

# Clean back anime palette sampled DIRECTLY from the real sheet (NEVER mirrors the face onto back of skull!)
col_hair_base  = np.array([0.24, 0.20, 0.175], dtype=np.float32)
col_hair_shade = np.array([0.16, 0.135, 0.115], dtype=np.float32)
col_skin_base  = np.array([0.92, 0.76, 0.63], dtype=np.float32)
col_skin_shade = np.array([0.81, 0.64, 0.51], dtype=np.float32)
col_blazer_base  = np.array([0.205, 0.252, 0.340], dtype=np.float32)
col_blazer_shade = np.array([0.148, 0.184, 0.255], dtype=np.float32)
col_pants_base   = np.array([0.748, 0.655, 0.515], dtype=np.float32)
col_pants_shade  = np.array([0.595, 0.505, 0.395], dtype=np.float32)
col_shoe_base    = np.array([0.295, 0.215, 0.172], dtype=np.float32)
col_sole_white   = np.array([0.93, 0.92, 0.90], dtype=np.float32)
col_belt_dark    = np.array([0.26, 0.18, 0.14], dtype=np.float32)

px_f = AXIS_XF + pos[:, 0] / PX_TO_M
py_f = Y_BOT - pos[:, 1] / PX_TO_M
px_s = AXIS_ZS - pos[:, 2] / PX_TO_M   # note: +Z front faces LEFT in side image!

col_f, ok_f = sample_masked(f_rgb, f_fg_tex, px_f, py_f)
col_s, ok_s = sample_masked(s_rgb, s_fg_tex, px_s, py_f)

# Clean crisp anime back color per anatomical zone (py_f in [36..1173])
back_col = np.zeros((N_PTS, 3), dtype=np.float32)
for i in range(N_PTS):
    yp = py_f[i]
    wx = pos[i, 0]
    wz = pos[i, 2]
    is_a = is_arm_pt[i]
    if is_a:
        # Back of blazer sleeves / white shirt cuffs / peach hands
        if yp < 556:
            back_col[i] = col_blazer_base if abs(wx) < 0.29 else col_blazer_shade
        elif yp < 572:
            back_col[i] = col_sole_white
        else:
            back_col[i] = col_skin_base
    elif yp < 155:
        # Back of spiky espresso hair (clean layered cel shade on lower nape!)
        back_col[i] = col_hair_shade if (yp > 125 or abs(wx) > 0.068) else col_hair_base
    elif yp < 208:
        # Back of neck / lower hairline
        if abs(wx) < 0.044 and yp > 165:
            back_col[i] = col_skin_shade
        else:
            back_col[i] = col_hair_base if yp < 178 else col_skin_base
    elif yp < 584:
        # Full tailored navy blazer back (center seam crease + clean straight hem covering belt!)
        if yp < 228 and abs(wx) < 0.055:
            back_col[i] = col_blazer_shade  # back collar shadow
        elif abs(wx) < 0.006 and yp > 250 and yp < 570:
            back_col[i] = col_blazer_shade  # crisp center seam
        elif abs(wx) > 0.115:
            back_col[i] = col_blazer_shade
        else:
            back_col[i] = col_blazer_base
    elif yp < 1098:
        # Khaki trousers back (center seat seam + soft inner-leg cel shadow)
        if abs(wx) < 0.012 and yp < 690:
            back_col[i] = col_pants_shade
        elif yp < 610 and abs(wx) < 0.11:
            back_col[i] = col_pants_shade
        elif yp > 830 and yp < 880:
            back_col[i] = col_pants_shade  # soft back-of-knee fold
        else:
            back_col[i] = col_pants_base
    elif yp < 1148:
        # Brown leather sneakers / heels
        back_col[i] = col_shoe_base
    else:
        # Clean off-white rubber soles
        back_col[i] = col_sole_white

# Smooth blending weights per surface orientation:
# Front (nz > 0) uses HD Front reference; Sides (|nx| large) use real Side reference; Back (nz < 0) uses clean anime back!
def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

on_face = sstep(1.38, 1.46, pos[:, 1]) * (1.0 - sstep(1.69, 1.74, pos[:, 1])) * sstep(-0.02, 0.04, pos[:, 2]) * (1.0 - sstep(0.068, 0.102, np.abs(pos[:, 0])))
# Front view drives faces/torso facing forward (+Z) and wraps cleanly around hanging arms/hands & outer blazer
wf = np.where(ok_f & ((nrms[:, 2] > -0.05) | is_arm_pt), np.power(np.clip(nrms[:, 2] + 0.14, 0.0, 1.14), 1.2) * (3.2 + 6.5 * on_face) + np.where(is_arm_pt & ok_f, 1.6, 0.0), 0.0)
# Side profile drives true side surfaces ONLY (never bleed white T-shirt onto outer blazer or side nose onto 3/4 cheek!)
side_arm_block = np.where(is_arm_pt, 0.0, 1.0)
side_front_damp = 1.0 - sstep(0.14, 0.38, nrms[:, 2]) * sstep(1.38, 1.45, pos[:, 1])
side_shirt_leak = (pos[:, 1] > 0.85) & (pos[:, 1] < 1.40) & (~is_arm_pt) & (np.abs(pos[:, 0]) > 0.062) & (col_s.min(axis=1) > 0.68)
ws = np.where(ok_s & (np.abs(nrms[:, 0]) > 0.34) & (~side_shirt_leak), np.power(np.clip(np.abs(nrms[:, 0]), 0.0, 1.0), 1.7) * 2.6 * side_arm_block * side_front_damp, 0.0)
# Back synthesized anime colors strictly dominate back-facing surfaces only (ZERO bleed onto front T-shirt!)
wb = np.where(nrms[:, 2] < 0.06, np.power(np.clip(0.06 - nrms[:, 2], 0.0, 1.06), 1.4) * 2.4, 0.0) * np.where(is_arm_pt, 0.55, 1.0)

# Keep back of head/hair strictly back anime espresso hair (never leak front white skin!)
is_back_head = (pos[:, 1] > 1.44) & (pos[:, 2] < -0.01) & (nrms[:, 2] < -0.18)
wf = np.where(is_back_head, 0.0, wf)
ws = np.where(is_back_head & (np.abs(nrms[:, 0]) < 0.55), ws * 0.15, ws)

# Keep back torso strictly clean navy blazer (never leak front shirt or side skin!)
is_back_body = (pos[:, 1] <= 1.44) & (nrms[:, 2] < -0.30) & (~is_arm_pt)
ws = np.where(is_back_body, ws * 0.08, ws)
wf = np.where(is_back_body, 0.0, wf)

tot = wf + ws + wb
colors = (col_f * wf[:, None] + col_s * ws[:, None] + back_col * wb[:, None]) / np.maximum(1e-6, tot[:, None])
colors[tot < 0.08] = back_col[tot < 0.08]
colors = np.clip(colors, 0.0, 1.0)

# Stroke brush disc radius (mm): crisp 6.0mm on ENTIRE head/hair/neck/ears & hands, 10.6mm on body!
rad_mm = np.full(N_PTS, 10.6, dtype=np.float32)
rad_mm[pos[:, 1] > 1.38] = 6.0
rad_mm[is_arm_pt & (pos[:, 1] < 0.94)] = 6.6
rad_mm[pos[:, 1] < 0.14] = 8.0

# === SUPERSAMPLE HD FRONT FACE (eyes, golden iris, brows, nose, lips, hair bangs!) ===
# Projects razor-sharp 2.5mm painted brush dabs straight onto the curved front 3D head surface!
face_xs = np.linspace(-0.085, 0.085, 96, dtype=np.float32)
face_ys = np.linspace(1.44, 1.72, 148, dtype=np.float32)
fx_p, fy_p, fz_p, fc_r, fc_g, fc_b, fn_x, fn_y, fn_z = [], [], [], [], [], [], [], [], []
for fy_v in face_ys:
    iy = int(round((fy_v - Y_MIN) / DY))
    if iy < 0 or iy >= NY:
        continue
    py_i = Y_BOT - fy_v / PX_TO_M
    if py_i < 0 or py_i >= Hf - 1:
        continue
    for fx_v in face_xs:
        ix = int(round((fx_v - X_MIN) / DX))
        if ix < 0 or ix >= NX:
            continue
        zv = float(f_z_front[iy, ix])
        if zv < 0.025:
            continue
        px_i = AXIS_XF + fx_v / PX_TO_M
        if px_i < 0 or px_i >= Wf - 1:
            continue
        i_x0, i_y0 = int(px_i), int(py_i)
        if not f_fg_tex[i_y0, i_x0]:
            continue
        # Bilinear HD color sample
        ax = px_i - i_x0; ay = py_i - i_y0
        c = (f_rgb[i_y0, i_x0] * (1 - ax) + f_rgb[i_y0, i_x0 + 1] * ax) * (1 - ay) + (f_rgb[i_y0 + 1, i_x0] * (1 - ax) + f_rgb[i_y0 + 1, i_x0 + 1] * ax) * ay
        iz = max(0, min(NZ - 1, int(round((zv - Z_MIN) / DZ))))
        nxv = float(-gx[iy, ix, iz]); nyv = float(-gy[iy, ix, iz]); nzv = float(-gz[iy, ix, iz])
        nl = math.sqrt(nxv * nxv + nyv * nyv + nzv * nzv) or 1.0
        if nzv / nl < 0.22:
            continue
        fx_p.append(fx_v); fy_p.append(fy_v); fz_p.append(zv + 0.0022)
        fc_r.append(float(c[0])); fc_g.append(float(c[1])); fc_b.append(float(c[2]))
        fn_x.append(nxv / nl); fn_y.append(nyv / nl); fn_z.append(nzv / nl)

if len(fx_p) > 0:
    f_pos = np.column_stack([fx_p, fy_p, fz_p]).astype(np.float32)
    f_col = np.clip(np.column_stack([fc_r, fc_g, fc_b]), 0.0, 1.0).astype(np.float32)
    f_nrm = np.column_stack([fn_x, fn_y, fn_z]).astype(np.float32)
    f_rad = np.full(len(fx_p), 2.55, dtype=np.float32)
    f_arm = np.zeros(len(fx_p), dtype=bool)
    pos = np.concatenate([pos, f_pos], axis=0)
    colors = np.concatenate([colors, f_col], axis=0)
    nrms = np.concatenate([nrms, f_nrm], axis=0)
    rad_mm = np.concatenate([rad_mm, f_rad], axis=0)
    is_arm_pt = np.concatenate([is_arm_pt, f_arm], axis=0)
    N_PTS = len(pos)
    log(f"Added {len(fx_p):,} supersampled HD front-face brush dabs (total={N_PTS:,})")

# Classify EVERY 3D painted stroke into one of 4 rotating painting passes!
pass_id = np.full(N_PTS, 3, dtype=np.uint8)
pass_id[(nrms[:, 2] >= 0.25)] = 0
pass_id[(nrms[:, 2] < 0.25) & (nrms[:, 0] < -0.25)] = 1
pass_id[(nrms[:, 2] < 0.25) & (nrms[:, 0] > 0.25)] = 2

sort_keys = (pass_id.astype(np.float32) * 100.0) + (2.0 - pos[:, 1]) * 10.0 + (pos[:, 0] + 0.5)
perm = np.argsort(sort_keys)
pos = pos[perm]; colors = colors[perm]; nrms = nrms[perm]; pass_id = pass_id[perm]; is_arm_pt = is_arm_pt[perm]; rad_mm = rad_mm[perm]
order_idx = np.linspace(0, 65535, N_PTS).astype(np.uint16)
rad_u8 = np.clip(np.rint(rad_mm * 2.0), 4, 40).astype(np.uint8)

# === [4/6] Trace real crisp 3D nanquim ink lineart strokes for Front, Left, Right & Back ===
log("=== [4/6] Tracing real 3D nanquim ink lineart polylines (Front + Profiles + Back) ===")
def trace_ink_2d(rgb_panel, fg_panel):
    hh, ww = fg_panel.shape
    lum = 0.299 * rgb_panel[:, :, 0] + 0.587 * rgb_panel[:, :, 1] + 0.114 * rgb_panel[:, :, 2]
    p = np.pad(lum, 3, mode='edge')
    cs = np.pad(p, ((1, 0), (1, 0)), mode='constant').cumsum(axis=0).cumsum(axis=1)
    lmean = (cs[7:, 7:] - cs[:-7, 7:] - cs[7:, :-7] + cs[:-7, :-7]) / 49.0
    er = fg_panel.copy()
    er[1:-1, 1:-1] = fg_panel[1:-1, 1:-1] & fg_panel[:-2, 1:-1] & fg_panel[2:, 1:-1] & fg_panel[1:-1, :-2] & fg_panel[1:-1, 2:]
    ink_m = fg_panel & (((lmean - lum) > 0.095) | ((lum < 0.11) & (lmean > 0.17)) | ((~er) & (lum < 0.72)))
    # Zhang-Suen fast thinning
    ib = ink_m.astype(np.uint8)
    for _ in range(10):
        chg = False
        for stp in (0, 1):
            P2 = np.roll(ib, 1, axis=0); P3 = np.roll(P2, -1, axis=1); P4 = np.roll(ib, -1, axis=1)
            P5 = np.roll(P4, -1, axis=0); P6 = np.roll(ib, -1, axis=0); P7 = np.roll(P6, 1, axis=1)
            P8 = np.roll(ib, 1, axis=1); P9 = np.roll(P8, 1, axis=0)
            A = (
                ((P2 == 0) & (P3 == 1)).astype(np.uint8) + ((P3 == 0) & (P4 == 1)).astype(np.uint8)
                + ((P4 == 0) & (P5 == 1)).astype(np.uint8) + ((P5 == 0) & (P6 == 1)).astype(np.uint8)
                + ((P6 == 0) & (P7 == 1)).astype(np.uint8) + ((P7 == 0) & (P8 == 1)).astype(np.uint8)
                + ((P8 == 0) & (P9 == 1)).astype(np.uint8) + ((P9 == 0) & (P2 == 1)).astype(np.uint8)
            )
            B = P2 + P3 + P4 + P5 + P6 + P7 + P8 + P9
            m1 = ((P2 * P4 * P6) == 0) if stp == 0 else ((P2 * P4 * P8) == 0)
            m2 = ((P4 * P6 * P8) == 0) if stp == 0 else ((P2 * P6 * P8) == 0)
            cond = (ib == 1) & (A == 1) & (B >= 2) & (B <= 6) & m1 & m2
            cond[0, :] = False; cond[-1, :] = False; cond[:, 0] = False; cond[:, -1] = False
            if np.any(cond):
                ib[cond] = 0; chg = True
        if not chg:
            break
    ys_k, xs_k = np.nonzero(ib)
    sset = set(zip(ys_k.tolist(), xs_k.tolist()))
    nbrs = {}
    for (y, x) in sset:
        nbrs[(y, x)] = [(y + dy, x + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (y + dy, x + dx) in sset]
    vis = set()
    chains = []
    order = sorted(sset, key=lambda p: (0 if len(nbrs[p]) == 1 else (1 if len(nbrs[p]) >= 3 else 2), p[0], p[1]))
    for sp in order:
        for nb in nbrs[sp]:
            ek = (sp, nb) if sp < nb else (nb, sp)
            if ek in vis:
                continue
            ch = [sp, nb]; vis.add(ek)
            prev, cur = sp, nb
            while True:
                cands = [(n2, (cur, n2) if cur < n2 else (n2, cur)) for n2 in nbrs[cur] if ((cur, n2) if cur < n2 else (n2, cur)) not in vis]
                if not cands:
                    break
                if len(cands) == 1:
                    n2, ek2 = cands[0]
                else:
                    dx0, dy0 = cur[1] - prev[1], cur[0] - prev[0]
                    l0 = math.hypot(dx0, dy0) or 1.0
                    best = None; bd = -2.0
                    for n2, ek2 in cands:
                        dx1, dy1 = n2[1] - cur[1], n2[0] - cur[0]
                        dt = (dx0 * dx1 + dy0 * dy1) / (l0 * (math.hypot(dx1, dy1) or 1.0))
                        if dt > bd:
                            bd = dt; best = (n2, ek2)
                    if bd < 0.28:
                        break
                    n2, ek2 = best
                vis.add(ek2); ch.append(n2); prev, cur = cur, n2
            if len(ch) >= 5:
                chains.append(ch[::2] + ([ch[-1]] if len(ch) % 2 == 0 else []))
    return chains

ink_f_2d = trace_ink_2d(f_rgb, f_fg)
ink_s_2d = trace_ink_2d(s_rgb, s_fg)

def lookup_grid_safe(grid, r, c, invalid_val):
    rr = max(0, min(grid.shape[0] - 1, r))
    cc = max(0, min(grid.shape[1] - 1, c))
    v = grid[rr, cc]
    if abs(v - invalid_val) < 10.0:
        return v
    # Check small 3x3 neighborhood
    best = None
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            r2 = max(0, min(grid.shape[0] - 1, rr + dr))
            c2 = max(0, min(grid.shape[1] - 1, cc + dc))
            vv = grid[r2, c2]
            if abs(vv - invalid_val) < 10.0:
                best = vv
                break
        if best is not None:
            break
    return best

ink_3d = []  # each item: { p: passId, c: [x,y,z, x,y,z, ...] }

# Project Front ink lines onto curved front 3D surface (+3.5mm outward Z offset!)
for ch in ink_f_2d:
    cur_seg = []
    for (py, px) in ch:
        wx = (px - AXIS_XF) * PX_TO_M
        wy = (Y_BOT - py) * PX_TO_M
        ix = int(round((wx - X_MIN) / DX))
        iy = int(round((wy - Y_MIN) / DY))
        zv = lookup_grid_safe(f_z_front, iy, ix, -999.0)
        if zv is not None:
            cur_seg.extend([round(wx, 4), round(wy, 4), round(float(zv) + 0.004, 4)])
        else:
            if len(cur_seg) >= 6:
                ink_3d.append({"p": 0, "c": cur_seg})
            cur_seg = []
    if len(cur_seg) >= 6:
        ink_3d.append({"p": 0, "c": cur_seg})

# Project Side ink lines onto BOTH curved Left (-X) & Right (+X) 3D surfaces!
for side_pass, grid, sign in ((1, s_x_left, -1.0), (2, s_x_right, 1.0)):
    for ch in ink_s_2d:
        cur_seg = []
        for (py, px) in ch:
            wz = (AXIS_ZS - px) * PX_TO_M
            wy = (Y_BOT - py) * PX_TO_M
            iz = int(round((wz - Z_MIN) / DZ))
            iy = int(round((wy - Y_MIN) / DY))
            xv = lookup_grid_safe(grid, iy, iz, 999.0 if sign < 0 else -999.0)
            if xv is not None:
                cur_seg.extend([round(float(xv) + sign * 0.0045, 4), round(wy, 4), round(wz, 4)])
            else:
                if len(cur_seg) >= 6:
                    ink_3d.append({"p": side_pass, "c": cur_seg})
                cur_seg = []
        if len(cur_seg) >= 6:
            ink_3d.append({"p": side_pass, "c": cur_seg})

# Project clean BACK silhouette + center blazer vent seam lines onto curved back surface (-Z)!
for ch in ink_f_2d:
    # Keep ONLY clean outer structural silhouette lines on the back (skip eyes/mouth/nose/buttons!)
    cur_seg = []
    for (py, px) in ch:
        if 125 <= py <= 205 and abs(px - AXIS_XF) < 42:
            if len(cur_seg) >= 6:
                ink_3d.append({"p": 3, "c": cur_seg})
            cur_seg = []
            continue
        if 255 <= py <= 555 and abs(px - AXIS_XF) < 58:
            if len(cur_seg) >= 6:
                ink_3d.append({"p": 3, "c": cur_seg})
            cur_seg = []
            continue
        wx = (px - AXIS_XF) * PX_TO_M
        wy = (Y_BOT - py) * PX_TO_M
        ix = int(round((wx - X_MIN) / DX))
        iy = int(round((wy - Y_MIN) / DY))
        zv = lookup_grid_safe(f_z_back, iy, ix, 999.0)
        if zv is not None:
            cur_seg.extend([round(wx, 4), round(wy, 4), round(float(zv) - 0.0045, 4)])
        else:
            if len(cur_seg) >= 6:
                ink_3d.append({"p": 3, "c": cur_seg})
            cur_seg = []
    if len(cur_seg) >= 6:
        ink_3d.append({"p": 3, "c": cur_seg})

# Crisp hand-drawn blazer center seam on the back (180°)
seam = []
for wy in np.linspace(0.92, 1.38, 16):
    iy = int(round((wy - Y_MIN) / DY))
    ix = int(round((0.0 - X_MIN) / DX))
    zv = lookup_grid_safe(f_z_back, iy, ix, 999.0)
    if zv is not None:
        seam.extend([0.0, round(float(wy), 4), round(float(zv) - 0.0045, 4)])
if len(seam) >= 6:
    ink_3d.append({"p": 3, "c": seam})

log(f"Traced {len(ink_3d):,} real 3D nanquim ink strokes across all 4 angles!")

# === [5/6] Save REAL Blender 4.2 Grease Pencil .blend file (ZERO 3D meshes!) + compact binary! ===
log("=== [5/6] Saving REAL editable 3D Grease Pencil .blend + WebGL stroke binary ===")

# Pack front reference crop too
f_ref_path = os.path.join(OUT_DIR, "masculino-ref-front.png")
img_f = bpy.data.images.load(f_ref_path) if os.path.exists(f_ref_path) else None
if img_f:
    ef = bpy.data.objects.new("Ref_Frente", None)
    ef.empty_display_type = 'IMAGE'; ef.data = img_f
    ef.empty_display_size = WORLD_H * (img_f.size[0] / float(img_f.size[1]))
    ef.location = (0.0, 0.35, WORLD_H * 0.5)
    ef.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    ef.use_empty_image_alpha = True; ef.color[3] = 0.45
    bpy.context.scene.collection.objects.link(ef)
    img_f.pack()

img_s = bpy.data.images.load(OUT_REF_SIDE)
es = bpy.data.objects.new("Ref_Perfil", None)
es.empty_display_type = 'IMAGE'; es.data = img_s
es.empty_display_size = WORLD_H * (img_s.size[0] / float(img_s.size[1]))
es.location = (0.55, 0.0, WORLD_H * 0.5)
es.rotation_euler = (math.pi * 0.5, 0.0, math.pi * 0.5)
es.use_empty_image_alpha = True; es.color[3] = 0.45
bpy.context.scene.collection.objects.link(es)
img_s.pack()

gp = bpy.data.grease_pencils.new("Masculino_Pintura_3D")
gp_obj = bpy.data.objects.new("Masculino_Pintura_3D", gp)
bpy.context.scene.collection.objects.link(gp_obj)

# Add real nanquim ink 3D Grease Pencil layers (fast, clean, editable in Blender!)
ink_mat = bpy.data.materials.new("GP_Nanquim_3D")
bpy.data.materials.create_gpencil_data(ink_mat)
ink_mat.grease_pencil.color = (0.11, 0.09, 0.10, 1.0)
gp.materials.append(ink_mat)

pass_names = ["01_Frente_0deg", "02_Perfil_Esq_90deg", "03_Perfil_Dir_270deg", "04_Costas_180deg"]
gp_layers = {}
for pid, pname in enumerate(pass_names):
    ly = gp.layers.new(pname, set_active=True)
    gp_layers[pid] = ly.frames.new(1)

for item in ink_3d:
    fr = gp_layers[item["p"]]
    flat = item["c"]
    n_v = len(flat) // 3
    if n_v < 2:
        continue
    st = fr.strokes.new()
    st.material_index = 0
    st.line_width = 8
    st.points.add(n_v)
    for vi in range(n_v):
        # Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)
        st.points[vi].co = (flat[vi * 3], -flat[vi * 3 + 2], flat[vi * 3 + 1])
        st.points[vi].pressure = 1.0

# Also include a clean representative sample of color brush dabs inside the .blend so it shows full color volume in Blender!
mat_cache = {}
def get_gp_color_mat(rgb_u8):
    key = (rgb_u8[0] >> 4, rgb_u8[1] >> 4, rgb_u8[2] >> 4)
    if key in mat_cache:
        return mat_cache[key]
    m = bpy.data.materials.new(f"GP_Col_{key[0]:x}{key[1]:x}{key[2]:x}")
    bpy.data.materials.create_gpencil_data(m)
    m.grease_pencil.color = (key[0] / 15.0, key[1] / 15.0, key[2] / 15.0, 1.0)
    idx = len(gp.materials)
    gp.materials.append(m)
    mat_cache[key] = idx
    return idx

step_b = max(1, N_PTS // 6000)
col_u8 = np.clip(np.rint(colors * 255.0), 0, 255).astype(np.uint8)
for idx_p in range(0, N_PTS, step_b):
    fr = gp_layers[int(pass_id[idx_p])]
    px, py, pz = float(pos[idx_p, 0]), float(pos[idx_p, 1]), float(pos[idx_p, 2])
    st = fr.strokes.new()
    st.material_index = get_gp_color_mat(tuple(int(v) for v in col_u8[idx_p]))
    st.line_width = 18
    st.points.add(2)
    st.points[0].co = (px - 0.002, -pz, py)
    st.points[1].co = (px + 0.002, -pz, py)

assert len(bpy.data.meshes) == 0, f"Expected 0 3D meshes, got {len(bpy.data.meshes)}"
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
log(f"✓ Saved {OUT_BLEND} ({os.path.getsize(OUT_BLEND)/1024/1024:.2f} MB | 0 meshes!)")

# Export compact 16-byte WebGL binary for silky 60fps 3D painting!
POS_SCALE = 12000.0
buf = bytearray(N_PTS * 16)
pos_i16 = np.clip(np.rint(pos * POS_SCALE), -32767, 32767).astype(np.int16)
nrm_i8 = np.clip(np.rint(nrms * 127.0), -127, 127).astype(np.int8)
for i in range(N_PTS):
    struct.pack_into(
        "<hhhBBBbbbBBH", buf, i * 16,
        int(pos_i16[i, 0]), int(pos_i16[i, 1]), int(pos_i16[i, 2]),
        int(col_u8[i, 0]), int(col_u8[i, 1]), int(col_u8[i, 2]),
        int(nrm_i8[i, 0]), int(nrm_i8[i, 1]), int(nrm_i8[i, 2]),
        int(rad_u8[i]), int(pass_id[i]), int(order_idx[i]),
    )
with open(OUT_BIN, "wb") as f:
    f.write(buf)
with open(OUT_INK, "w", encoding="utf-8") as f:
    json.dump(ink_3d, f, separators=(",", ":"))
with open(OUT_META, "w", encoding="utf-8") as f:
    json.dump({
        "title": "Masculino · Pintura 3D (Grease Pencil)",
        "strokeCount": int(N_PTS),
        "inkStrokeCount": int(len(ink_3d)),
        "meshCount": 0,
        "posScale": POS_SCALE,
        "heightMeters": WORLD_H,
        "passCounts": [int((pass_id == p).sum()) for p in range(4)],
        "binUrl": "/assets/experiments/masculino-pintura-3d.bin",
        "inkUrl": "/assets/experiments/masculino-pintura-3d-ink.json",
        "blendUrl": "/assets/experiments/masculino-pintura-3d.blend",
        "frontRefUrl": "/assets/experiments/masculino-ref-front.png",
        "sideRefUrl": "/assets/experiments/masculino-ref-side.png",
    }, f, indent=2)
log(f"✓ Exported BIN={os.path.getsize(OUT_BIN)/1024/1024:.2f} MB | INK={os.path.getsize(OUT_INK)/1024:.0f} KB | passCounts={[int((pass_id==p).sum()) for p in range(4)]}")

# === [6/6] Render 5-panel ortho visual proof directly from exported 3D strokes + ink! ===
log("=== [6/6] Rendering 5-angle proof PNG from exported 3D painted strokes ===")
def render_angle(yaw_deg, center_y=0.88, span_y=1.90, rw=300, rh=460):
    th = math.radians(yaw_deg)
    ct, st = math.cos(th), math.sin(th)
    # Camera at +Z looking toward origin after rotating model by yaw_deg around Y
    rx = pos[:, 0] * ct + pos[:, 2] * st
    rz = -pos[:, 0] * st + pos[:, 2] * ct
    ry = pos[:, 1]
    scale = rh / span_y
    sx_p = (rx * scale + rw * 0.5)
    sy_p = (rh * 0.5 - (ry - center_y) * scale)
    zbuf = np.full((rh, rw), -999.0, dtype=np.float32)
    img_p = np.full((rh, rw, 3), np.array([0.145, 0.145, 0.185], dtype=np.float32), dtype=np.float32)
    # Splat painted discs back-to-front WITH clean back-face culling (true solid 3D look!)
    rnz = -nrms[:, 0] * st + nrms[:, 2] * ct
    rad_px = np.maximum(1, np.rint((rad_u8.astype(np.float32) * 0.5 / 1000.0) * scale).astype(np.int32))
    order_z = np.argsort(rz)
    for i in order_z:
        if rnz[i] < -0.18:
            continue
        cx = int(round(sx_p[i])); cy = int(round(sy_p[i])); z = rz[i]
        r = int(rad_px[i])
        x0 = max(0, cx - r); x1 = min(rw - 1, cx + r)
        y0 = max(0, cy - r); y1 = min(rh - 1, cy + r)
        if x1 < x0 or y1 < y0:
            continue
        yy, xx = np.ogrid[y0:y1 + 1, x0:x1 + 1]
        m = ((xx - cx) ** 2 + (yy - cy) ** 2) <= (r * r + 0.5)
        sub_z = zbuf[y0:y1 + 1, x0:x1 + 1]
        upd = m & (z >= sub_z)
        if np.any(upd):
            sub_z[upd] = z
            img_p[y0:y1 + 1, x0:x1 + 1][upd] = colors[i]
    # Overlay crisp depth-tested 3D nanquim ink lines
    ink_col = np.array([0.11, 0.09, 0.10], dtype=np.float32)
    for it in ink_3d:
        fl = it["c"]
        nv = len(fl) // 3
        for vi in range(nv - 1):
            x0w, y0w, z0w = fl[vi * 3], fl[vi * 3 + 1], fl[vi * 3 + 2]
            x1w, y1w, z1w = fl[(vi + 1) * 3], fl[(vi + 1) * 3 + 1], fl[(vi + 1) * 3 + 2]
            ax = x0w * ct + z0w * st; az = -x0w * st + z0w * ct
            bx = x1w * ct + z1w * st; bz = -x1w * st + z1w * ct
            px0 = ax * scale + rw * 0.5; py0 = rh * 0.5 - (y0w - center_y) * scale
            px1 = bx * scale + rw * 0.5; py1 = rh * 0.5 - (y1w - center_y) * scale
            dist = max(abs(px1 - px0), abs(py1 - py0))
            steps = max(1, min(18, int(math.ceil(dist))))
            for s_i in range(steps + 1):
                t = s_i / float(steps)
                cx = int(round(px0 + (px1 - px0) * t))
                cy = int(round(py0 + (py1 - py0) * t))
                zv = az + (bz - az) * t + 0.008
                if 0 <= cx < rw and 0 <= cy < rh and zv >= zbuf[cy, cx]:
                    img_p[cy, cx] = ink_col
    return img_p

panels = [
    render_angle(0.0),                        # Front 0°
    render_angle(-90.0),                      # Left Profile -90°
    render_angle(35.0),                       # 3/4 View
    render_angle(180.0),                      # Back 180°
    render_angle(0.0, center_y=1.58, span_y=0.40),  # Face Closeup
]
sheet = np.concatenate(panels, axis=1)
si = bpy.data.images.new("Proof3D", width=sheet.shape[1], height=sheet.shape[0], alpha=False)
rgba_s = np.ones((sheet.shape[0], sheet.shape[1], 4), dtype=np.float32)
rgba_s[:, :, :3] = sheet[::-1, :, :]
si.pixels.foreach_set(rgba_s.ravel())
si.filepath_raw = OUT_PROOF
si.file_format = 'PNG'
si.save()
log(f"ALL DONE in {time.time()-t0:.1f}s! -> {OUT_PROOF}")
