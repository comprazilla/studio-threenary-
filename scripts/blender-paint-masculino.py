"""
100% PURE PAINTING IN BLENDER 4.2.23 LTS (GREASE PENCIL — ZERO 3D MODELING!)
Source reference: `src/assets/images/male_outfit_sheet2_1797348074613.jpg` (FRONT POSE ONLY)

What this script does inside Blender:
  1. Crops ONLY the front pose and places it as a REAL Blender Reference Image (`EMPTY`, image packed in `.blend`).
  2. Creates ZERO 3D meshes (`len(bpy.data.meshes) == 0`) — ONLY a native Blender Grease Pencil object (`Masculino_Pintura`).
  3. Paints strictly with Grease Pencil brush strokes across 4 real editable layers:
       - `01_Base_Fill`      : Directional flat-color blocking brush strokes (hair, skin, blazer, shirt, pants, shoes, belt)
       - `02_Cel_Shade`      : Painterly cel-shadow brush strokes along real shadow bands & folds
       - `03_Highlights`     : Crisp highlight & eye/catchlight brush strokes
       - `04_Lineart_Nanquim`: Vector-traced tapered dark ink contour strokes (Zhang-Suen skeleton + Chaikin smoothing)
  4. Saves the real editable `.blend` file: `public/assets/experiments/masculino-pintura.blend`.
  5. Exports the exact Grease Pencil strokes from `bpy.data.grease_pencils` -> JSON so the web studio can display & replay
     every real stroke interactively over the reference image (without any 3D mesh or pasted PNG!).
  6. Renders a 4-panel visual proof PNG (`.tmp_masculino_paint_check.png`) directly from the exported strokes
     so we can visually inspect quality before showing the user.
"""
import collections
import json
import math
import os
import time
import numpy as np
import bpy

t0 = time.time()
ROOT = os.getcwd()
SRC_IMG = os.path.join(ROOT, "src/assets/images/male_outfit_sheet2_1797348074613.jpg")
OUT_DIR = os.path.join(ROOT, "public/assets/experiments")
OUT_BLEND = os.path.join(OUT_DIR, "masculino-pintura.blend")
OUT_JSON = os.path.join(OUT_DIR, "masculino-pintura-strokes.json")
OUT_REF = os.path.join(OUT_DIR, "masculino-ref-front.png")
OUT_PROOF = os.path.join(ROOT, ".tmp_masculino_paint_check.png")
os.makedirs(OUT_DIR, exist_ok=True)

def log(msg):
    print(msg, flush=True)

log("=== [1/6] Loading stylized front reference image (Masculino) ===")
bpy.ops.wm.read_factory_settings(use_empty=True)
img = bpy.data.images.load(SRC_IMG)
img.colorspace_settings.name = 'Non-Color'
W_ALL, H_ALL = img.size[0], img.size[1]
arr = np.empty(W_ALL * H_ALL * 4, dtype=np.float32)
img.pixels.foreach_get(arr)
rgb_all = arr.reshape(H_ALL, W_ALL, 4)[::-1, :, :3].copy()  # top-to-bottom sRGB [0..1]
bpy.data.images.remove(img)

# Detect clean split between Front (left) and Side (right)
fg_raw = rgb_all.min(axis=2) < 0.92
split_x = int(W_ALL * 0.50) + int(np.argmin(fg_raw.sum(axis=0)[int(W_ALL * 0.50):int(W_ALL * 0.65)]))
rgb_front_full = rgb_all[:, :split_x]

# Tight clean crop around front pose with nice vertical padding
ys_tmp, xs_tmp = np.nonzero(rgb_front_full.min(axis=2) < 0.92)
pad_x, pad_y = 22, 24
cx0 = max(0, int(xs_tmp.min()) - pad_x)
cx1 = min(split_x, int(xs_tmp.max()) + pad_x + 1)
cy0 = max(0, int(ys_tmp.min()) - pad_y)
cy1 = min(H_ALL, int(ys_tmp.max()) + pad_y + 1)
rgb = rgb_front_full[cy0:cy1, cx0:cx1].copy()
H, W = rgb.shape[:2]
log(f"Front crop: {W}x{H} (from {W_ALL}x{H_ALL}, split={split_x})")

# Save clean front-only reference image (used as Blender EMPTY reference + studio onion-skin compare)
ref_img = bpy.data.images.new("Masculino_Ref_Front", width=W, height=H, alpha=False)
rgba_ref = np.ones((H, W, 4), dtype=np.float32)
rgba_ref[:, :, :3] = rgb[::-1, :, :]  # Blender pixels are bottom-to-top
ref_img.pixels.foreach_set(rgba_ref.ravel())
ref_img.filepath_raw = OUT_REF
ref_img.file_format = 'PNG'
ref_img.save()

# Compute exact foreground mask via border flood-fill so interior WHITE T-shirt & eye sclera stay 100% intact!
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
sat = rgb.max(axis=2) - rgb.min(axis=2)
is_bg_cand = (lum > 0.925) & (sat < 0.06)

bg_mask = np.zeros((H, W), dtype=bool)
q = collections.deque()
for x in range(W):
    if is_bg_cand[0, x] and not bg_mask[0, x]:
        bg_mask[0, x] = True; q.append((0, x))
    if is_bg_cand[H - 1, x] and not bg_mask[H - 1, x]:
        bg_mask[H - 1, x] = True; q.append((H - 1, x))
for y in range(H):
    if is_bg_cand[y, 0] and not bg_mask[y, 0]:
        bg_mask[y, 0] = True; q.append((y, 0))
    if is_bg_cand[y, W - 1] and not bg_mask[y, W - 1]:
        bg_mask[y, W - 1] = True; q.append((y, W - 1))

while q:
    cy, cx = q.popleft()
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        ny, nx = cy + dy, cx + dx
        if 0 <= ny < H and 0 <= nx < W and not bg_mask[ny, nx] and is_bg_cand[ny, nx]:
            bg_mask[ny, nx] = True
            q.append((ny, nx))

fg_mask = ~bg_mask
log(f"Foreground pixels: {int(fg_mask.sum()):,} / {W*H:,}")

# === [2/6] Extract crisp dark ink lineart via local darkness + Zhang-Suen skeleton ===
log("=== [2/6] Extracting crisp ink lineart strokes (Zhang-Suen skeleton + Chaikin) ===")
def box_mean(arr2d, r=3):
    # Integral-image fast box blur
    p = np.pad(arr2d, r, mode='edge')
    cs = np.pad(p, ((1, 0), (1, 0)), mode='constant').cumsum(axis=0).cumsum(axis=1)
    k = 2 * r + 1
    return (cs[k:, k:] - cs[:-k, k:] - cs[k:, :-k] + cs[:-k, :-k]) / float(k * k)

local_mean = box_mean(lum, r=3)
# Clean ink lines: either distinctly darker than immediate surroundings OR pure dark outline on fg edge
ink_raw = fg_mask & (
    ((local_mean - lum) > 0.085)
    | ((lum < 0.12) & (local_mean > 0.18))
)

# Bridge tiny 1px breaks gently
def dilate1(m):
    o = m.copy()
    o[1:, :] |= m[:-1, :]; o[:-1, :] |= m[1:, :]
    o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o

# Fast vectorized Zhang-Suen thinning -> clean 1px crisp centerlines!
def zhang_suen_thin(binary, max_iters=10):
    img_b = binary.astype(np.uint8)
    for _ in range(max_iters):
        changed = False
        for step in (0, 1):
            P2 = np.roll(img_b, 1, axis=0)
            P3 = np.roll(P2, -1, axis=1)
            P4 = np.roll(img_b, -1, axis=1)
            P5 = np.roll(P4, -1, axis=0)
            P6 = np.roll(img_b, -1, axis=0)
            P7 = np.roll(P6, 1, axis=1)
            P8 = np.roll(img_b, 1, axis=1)
            P9 = np.roll(P8, 1, axis=0)
            # Transitions 0->1 around neighbors
            A = (
                ((P2 == 0) & (P3 == 1)).astype(np.uint8)
                + ((P3 == 0) & (P4 == 1)).astype(np.uint8)
                + ((P4 == 0) & (P5 == 1)).astype(np.uint8)
                + ((P5 == 0) & (P6 == 1)).astype(np.uint8)
                + ((P6 == 0) & (P7 == 1)).astype(np.uint8)
                + ((P7 == 0) & (P8 == 1)).astype(np.uint8)
                + ((P8 == 0) & (P9 == 1)).astype(np.uint8)
                + ((P9 == 0) & (P2 == 1)).astype(np.uint8)
            )
            B = P2 + P3 + P4 + P5 + P6 + P7 + P8 + P9
            if step == 0:
                m1 = (P2 * P4 * P6) == 0
                m2 = (P4 * P6 * P8) == 0
            else:
                m1 = (P2 * P4 * P8) == 0
                m2 = (P2 * P6 * P8) == 0
            cond = (img_b == 1) & (A == 1) & (B >= 2) & (B <= 6) & m1 & m2
            cond[0, :] = False; cond[-1, :] = False; cond[:, 0] = False; cond[:, -1] = False
            if np.any(cond):
                img_b[cond] = 0
                changed = True
        if not changed:
            break
    return img_b.astype(bool)

# Also capture crisp outer silhouette contour without muddy JPEG gray halo
eroded_fg = fg_mask.copy()
eroded_fg[1:-1, 1:-1] = (
    fg_mask[1:-1, 1:-1] & fg_mask[:-2, 1:-1] & fg_mask[2:, 1:-1] & fg_mask[1:-1, :-2] & fg_mask[1:-1, 2:]
)
outer_edge = fg_mask & (~eroded_fg) & (lum < 0.78)
ink_mask = ink_raw | outer_edge
skel = zhang_suen_thin(ink_mask, max_iters=12)

# Measure local ink darkness/thickness proxy for natural pressure variation
ink_thick = box_mean(ink_raw.astype(np.float32), r=1)

# Trace 8-connected polyline chains from skeleton pixels
ys_s, xs_s = np.nonzero(skel)
skel_set = set(zip(ys_s.tolist(), xs_s.tolist()))
visited_edges = set()

def neighbors8(y, x):
    out = []
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            p = (y + dy, x + dx)
            if p in skel_set:
                out.append(p)
    return out

def rdp_simplify(pts, eps=0.75):
    if len(pts) <= 2:
        return pts
    p0 = np.array(pts[0], dtype=np.float32)
    p1 = np.array(pts[-1], dtype=np.float32)
    v = p1 - p0
    vl = float(np.linalg.norm(v))
    arr_p = np.array(pts[1:-1], dtype=np.float32)
    if vl < 1e-6:
        dists = np.linalg.norm(arr_p - p0, axis=1)
    else:
        dists = np.abs(v[0] * (p0[1] - arr_p[:, 1]) - (p0[0] - arr_p[:, 0]) * v[1]) / vl
    idx = int(np.argmax(dists))
    if dists[idx] > eps:
        left = rdp_simplify(pts[:idx + 2], eps)
        right = rdp_simplify(pts[idx + 1:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]

def chaikin_smooth(pts, passes=1):
    cur = pts
    for _ in range(passes):
        if len(cur) < 3:
            return cur
        nxt = [cur[0]]
        for i in range(len(cur) - 1):
            x0, y0 = cur[i]; x1, y1 = cur[i + 1]
            nxt.append((0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1))
            nxt.append((0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1))
        nxt.append(cur[-1])
        cur = nxt
    return cur

raw_chains = []
# Start at endpoints & junctions first for longest clean continuous ink strokes
nbr_map = {p: neighbors8(p[0], p[1]) for p in skel_set}
order = sorted(skel_set, key=lambda p: (0 if len(nbr_map[p]) == 1 else (1 if len(nbr_map[p]) >= 3 else 2), p[0], p[1]))

for start in order:
    for nxt in nbr_map[start]:
        ek = (start, nxt) if start < nxt else (nxt, start)
        if ek in visited_edges:
            continue
        chain = [start, nxt]
        visited_edges.add(ek)
        prev, cur = start, nxt
        while True:
            cands = []
            for nb in nbr_map[cur]:
                ek2 = (cur, nb) if cur < nb else (nb, cur)
                if ek2 not in visited_edges:
                    cands.append((nb, ek2))
            if not cands:
                break
            if len(cands) == 1:
                nb, ek2 = cands[0]
            else:
                # Follow straightest direction (smooth illustrator line continuity!)
                dx0, dy0 = cur[1] - prev[1], cur[0] - prev[0]
                l0 = math.hypot(dx0, dy0) or 1.0
                best = None; best_dot = -2.0
                for nb, ek2 in cands:
                    dx1, dy1 = nb[1] - cur[1], nb[0] - cur[0]
                    l1 = math.hypot(dx1, dy1) or 1.0
                    dt = (dx0 * dx1 + dy0 * dy1) / (l0 * l1)
                    if dt > best_dot:
                        best_dot = dt; best = (nb, ek2)
                if best_dot < 0.25:
                    break
                nb, ek2 = best
            visited_edges.add(ek2)
            chain.append(nb)
            prev, cur = cur, nb
        if len(chain) >= 3:
            raw_chains.append(chain)

ink_strokes = []
for chain in raw_chains:
    xy = [(float(x), float(y)) for (y, x) in chain]
    simp = rdp_simplify(xy, eps=0.65)
    sm = chaikin_smooth(simp, passes=1)
    # Build tapered pressure profile using real local ink density + tapered tips
    n = len(sm)
    pressures = []
    for i, (px, py) in enumerate(sm):
        t = i / float(max(1, n - 1))
        taper = 0.55 + 0.45 * math.sin(math.pi * t) if n >= 4 else 0.85
        ix = min(W - 1, max(0, int(round(px))))
        iy = min(H - 1, max(0, int(round(py))))
        dens = float(ink_thick[iy, ix])
        p = np.clip(taper * (0.72 + dens * 0.72), 0.40, 1.38)
        pressures.append(float(p))
    ink_strokes.append((sm, pressures))

log(f"Traced {len(ink_strokes):,} clean ink Grease Pencil strokes (from {len(skel_set):,} skeleton px)")

# === [3/6] Segment clean anime flat colors & cel shadows (NO ink contamination!) ===
log("=== [3/6] Building painterly brush stroke layers (Base Fills, Cel Shadows, Highlights) ===")
# Clean paintable colors: dilate non-ink foreground pixels into ink lines so strokes seal right under lineart!
paint_rgb = rgb.copy()
paint_valid = fg_mask & (~ink_raw)
for _ in range(4):
    missing = fg_mask & (~paint_valid)
    if not np.any(missing):
        break
    acc = np.zeros_like(paint_rgb)
    cnt = np.zeros((H, W), dtype=np.float32)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        sv = np.roll(np.roll(paint_valid, dy, axis=0), dx, axis=1)
        sc = np.roll(np.roll(paint_rgb, dy, axis=0), dx, axis=1)
        u = missing & sv
        acc[u] += sc[u]; cnt[u] += 1.0
    upd = cnt > 0
    paint_rgb[upd] = acc[upd] / cnt[upd, None]
    paint_valid[upd] = True

# Clean anti-aliased light-gray edge pixels out of color clustering so strokes stay razor-clean!
edge_halo = outer_edge & (lum > 0.70) & (sat < 0.08)
paint_fg = fg_mask & (~edge_halo)

# Quantize flat colors cleanly using seeded numpy k-means (16 crisp anime tones!)
rng = np.random.default_rng(42)
fg_pts = paint_rgb[paint_fg]
sample_idx = rng.choice(len(fg_pts), size=min(18000, len(fg_pts)), replace=False)
samp = fg_pts[sample_idx]

K = 16
centers = [samp[0]]
for _ in range(1, K):
    d2 = np.min([np.sum((samp - c[None, :]) ** 2, axis=1) for c in centers], axis=0)
    probs = d2 / max(1e-8, d2.sum())
    centers.append(samp[rng.choice(len(samp), p=probs)])
centers = np.array(centers, dtype=np.float32)

for _ in range(18):
    dists = np.sum((samp[:, None, :] - centers[None, :, :]) ** 2, axis=2)
    lab = np.argmin(dists, axis=1)
    for k in range(K):
        mk = lab == k
        if np.any(mk):
            centers[k] = samp[mk].mean(axis=0)

# Assign all foreground pixels (excluding muddy JPEG outer halo) to nearest palette swatch
labels = np.full((H, W), -1, dtype=np.int32)
flat_rgb = paint_rgb[paint_fg]
all_lab = np.empty(len(flat_rgb), dtype=np.int32)
for i0 in range(0, len(flat_rgb), 50000):
    ch = flat_rgb[i0:i0 + 50000]
    d = np.sum((ch[:, None, :] - centers[None, :, :]) ** 2, axis=2)
    all_lab[i0:i0 + 50000] = np.argmin(d, axis=1)
labels[paint_fg] = all_lab

c_lum = 0.299 * centers[:, 0] + 0.587 * centers[:, 1] + 0.114 * centers[:, 2]
c_counts = np.array([(labels == k).sum() for k in range(K)], dtype=np.int32)

# Clean artist layer assignment:
# For EVERY color family (hair, skin, blazer, shirt, pants, shoes, belt),
# the BIGGEST swatch = 01_Base_Fill; darker companion = 02_Cel_Shade; brighter/accent = 03_Highlights!
c_layer = np.zeros(K, dtype=np.int32)  # 0=base, 1=shade, 2=highlight
order_sz = np.argsort(-c_counts)
base_chosen = []
for k in order_sz:
    if c_counts[k] < 160:
        c_layer[k] = 2
        continue
    ck = centers[k]
    ck_norm = ck / (np.linalg.norm(ck) + 1e-6)
    matched = -1
    for bj in base_chosen:
        cb = centers[bj]
        cb_norm = cb / (np.linalg.norm(cb) + 1e-6)
        hue_diff = float(np.linalg.norm(ck_norm - cb_norm))
        rgb_dist = float(np.linalg.norm(ck - cb))
        if (hue_diff < 0.15 and rgb_dist < 0.42) or rgb_dist < 0.18:
            matched = bj
            break
    if matched < 0:
        c_layer[k] = 0
        base_chosen.append(int(k))
    else:
        if c_lum[k] < c_lum[matched] - 0.015:
            c_layer[k] = 1
        else:
            c_layer[k] = 2

log(f"Palette swatches: {int((c_layer==0).sum())} base, {int((c_layer==1).sum())} cel-shade, {int((c_layer==2).sum())} highlight")

# Convert any boolean mask into directional painterly Grease Pencil brush strokes!
# (Horizontal/angled smooth multi-point runs with slight organic hand-brush overlap -> ZERO gaps, ZERO polygons bugs!)
def mask_to_brush_strokes(mask, angle_deg=0.0, spacing=2.2, min_len=2.0, width_px=3.1):
    # Slightly expand mask by 1px for base fill layer so strokes tuck neatly under ink lines
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return []
    th = math.radians(angle_deg)
    ct, st = math.cos(th), math.sin(th)
    strokes = []
    if abs(angle_deg) < 1e-3:
        y_vals = np.arange(int(ys.min()), int(ys.max()) + 1, spacing)
        for yv in y_vals:
            yi = int(round(yv))
            if yi < 0 or yi >= H:
                continue
            row = mask[yi]
            if not np.any(row):
                continue
            m = np.concatenate([[0], row.astype(np.int8), [0]])
            d = np.diff(m)
            a = np.nonzero(d == 1)[0]
            b = np.nonzero(d == -1)[0] - 1
            for x0, x1 in zip(a, b):
                span = float(x1 - x0)
                if span < 0.8 and min_len > 1.0:
                    continue
                if span < 2.0:
                    pts = [(float(x0) - 0.35, float(yi)), (float(x1) + 0.35, float(yi))]
                else:
                    steps = max(2, min(14, int(round(span / 16.0)) + 2))
                    pts = [(float(x0) + span * (i / (steps - 1)), float(yi)) for i in range(steps)]
                strokes.append((pts, [1.0] * len(pts), width_px))
    else:
        # Rotate sample grid along brush stroke angle (painterly diagonal strokes for hair/folds/shadows!)
        cx_m = 0.5 * W; cy_m = 0.5 * H
        diag = math.hypot(W, H) * 0.55
        u_vals = np.arange(-diag, diag + 1, 1.0)
        v_vals = np.arange(-diag, diag + 1, spacing)
        for vv in v_vals:
            px = cx_m + u_vals * ct - vv * st
            py = cy_m + u_vals * st + vv * ct
            ok = (px >= 0) & (px <= W - 1) & (py >= 0) & (py <= H - 1)
            if not np.any(ok):
                continue
            xi = np.rint(px[ok]).astype(np.int32)
            yi = np.rint(py[ok]).astype(np.int32)
            hit = mask[yi, xi]
            if not np.any(hit):
                continue
            m = np.concatenate([[0], hit.astype(np.int8), [0]])
            d = np.diff(m)
            a = np.nonzero(d == 1)[0]
            b = np.nonzero(d == -1)[0] - 1
            px_o = px[ok]; py_o = py[ok]
            for i0, i1 in zip(a, b):
                span = i1 - i0
                if span < 1 and min_len > 1.0:
                    continue
                if span <= 1:
                    pts = [(float(px_o[i0]), float(py_o[i0])), (float(px_o[i1]) + ct * 0.5, float(py_o[i1]) + st * 0.5)]
                else:
                    steps = max(2, min(14, int(round(span / 16.0)) + 2))
                    pts = []
                    for s_i in range(steps):
                        k_i = i0 + int(round(span * (s_i / (steps - 1))))
                        pts.append((float(px_o[k_i]), float(py_o[k_i])))
                strokes.append((pts, [1.0] * len(pts), width_px))
    return strokes

# First paint a solid clean under-base silhouette mask using base-colored broad strokes
# (so ZERO tiny white pinholes ever appear between diagonal strokes!)
base_under_strokes = []
# Broad vertical/horizontal pass per cluster (ordered largest -> smallest)
# Group into 4 clean Grease Pencil layers!
gp_layers_data = {
    "01_Base_Fill": [],
    "02_Cel_Shade": [],
    "03_Highlights": [],
    "04_Lineart_Nanquim": [],
}

# Helper to convert image-pixel (x, y) to Blender XZ canvas coords (height = 2.0m, centered at X=0, Z=1.0)
SCALE = 2.0 / float(H)
def px_to_blender(px, py):
    return ((px - W * 0.5) * SCALE, -0.015, (H - py) * SCALE)

# 1. Under-coat & Base Fill layer (clean solid horizontal marker strokes at spacing=2.0, width=3.1px -> 100% solid!)
for k in np.argsort(-c_counts):
    if c_counts[k] < 10:
        continue
    col = [float(np.clip(centers[k, c], 0.0, 1.0)) for c in range(3)]
    kmask = (labels == k)
    if c_layer[k] == 0:
        st_list = mask_to_brush_strokes(kmask, angle_deg=0.0, spacing=2.0, min_len=0.5, width_px=3.0)
        for pts, pr, wp in st_list:
            gp_layers_data["01_Base_Fill"].append((col, wp, pts, pr))
    elif c_layer[k] == 1:
        # Cel-shadow brush strokes angled softly at -18° like real digital shading!
        st_list = mask_to_brush_strokes(kmask, angle_deg=-18.0, spacing=2.0, min_len=0.5, width_px=2.9)
        for pts, pr, wp in st_list:
            gp_layers_data["02_Cel_Shade"].append((col, wp, pts, pr))
    else:
        st_list = mask_to_brush_strokes(kmask, angle_deg=12.0, spacing=1.8, min_len=0.5, width_px=2.7)
        for pts, pr, wp in st_list:
            gp_layers_data["03_Highlights"].append((col, wp, pts, pr))

# Also preserve razor-sharp fine eye / brow / button / buckle details cleanly with a tight fine pass over dark+bright accents!
eye_region = np.zeros((H, W), dtype=bool)
eye_region[int(H * 0.08):int(H * 0.16), int(W * 0.36):int(W * 0.64)] = True
eye_fg = eye_region & fg_mask & (~ink_raw)
for k in np.argsort(-c_counts):
    em = eye_fg & (labels == k)
    if em.sum() >= 6:
        col = [float(np.clip(centers[k, c], 0.0, 1.0)) for c in range(3)]
        for pts, pr, wp in mask_to_brush_strokes(em, angle_deg=0.0, spacing=1.0, min_len=0.0, width_px=1.65):
            gp_layers_data["03_Highlights"].append((col, wp, pts, pr))

# Exact golden-amber eye iris + sclera fine hand-painted strokes so the eyes glow warmly!
ey0, ey1 = int(H * 0.095), int(H * 0.138)
for ex0_f, ex1_f in ((0.405, 0.482), (0.518, 0.595)):
    ex0, ex1 = int(W * ex0_f), int(W * ex1_f)
    patch = rgb[ey0:ey1, ex0:ex1]
    p_lum = 0.299 * patch[:, :, 0] + 0.587 * patch[:, :, 1] + 0.114 * patch[:, :, 2]
    p_sat = patch.max(axis=2) - patch.min(axis=2)
    # Golden iris mask (saturated warm amber/gold)
    iris_m = np.zeros((H, W), dtype=bool)
    iris_m[ey0:ey1, ex0:ex1] = (patch[:, :, 0] > patch[:, :, 2] + 0.16) & (p_sat > 0.24) & (p_lum > 0.24) & (p_lum < 0.75)
    if iris_m.sum() >= 6:
        icol = [float(c) for c in np.median(rgb[iris_m], axis=0)]
        for pts, pr, wp in mask_to_brush_strokes(iris_m, angle_deg=0.0, spacing=1.0, min_len=0.0, width_px=1.6):
            gp_layers_data["03_Highlights"].append((icol, wp, pts, pr))
    # Crisp dark pupil dot inside eye
    pup_m = np.zeros((H, W), dtype=bool)
    pup_m[ey0:ey1, ex0:ex1] = p_lum < 0.18
    for pts, pr, wp in mask_to_brush_strokes(pup_m, angle_deg=0.0, spacing=1.0, min_len=0.0, width_px=1.35):
        gp_layers_data["03_Highlights"].append(([0.14, 0.10, 0.09], wp, pts, pr))
    # Crisp bright white sclera / catchlight
    bm = np.zeros((H, W), dtype=bool)
    bm[ey0:ey1, ex0:ex1] = (p_lum > 0.90) & (p_sat < 0.09)
    for pts, pr, wp in mask_to_brush_strokes(bm, angle_deg=0.0, spacing=1.0, min_len=0.0, width_px=1.4):
        gp_layers_data["03_Highlights"].append(([0.99, 0.99, 1.0], wp, pts, pr))

# 4. Crisp dark ink lineart layer (`04_Lineart_Nanquim`)
ink_col = [0.118, 0.098, 0.106]
for pts, pr in ink_strokes:
    gp_layers_data["04_Lineart_Nanquim"].append((ink_col, 1.85, pts, pr))

for lname, sl in gp_layers_data.items():
    log(f"  Layer {lname:20s}: {len(sl):6,} brush strokes")

# === [4/6] Build REAL Blender 4.2 scene: Reference EMPTY + Grease Pencil ONLY (ZERO meshes!) ===
log("=== [4/6] Building native Blender Grease Pencil file (ZERO 3D meshes!) ===")
scene = bpy.context.scene

# Place the front reference image as a real Blender Reference Image (`EMPTY`, packed in `.blend`)
ref_empty = bpy.data.objects.new("Reference_Image", None)
ref_empty.empty_display_type = 'IMAGE'
ref_empty.data = ref_img
ref_empty.empty_display_size = 2.0 * (float(W) / float(H))
ref_empty.location = (0.0, 0.08, 1.0)
ref_empty.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
ref_empty.use_empty_image_alpha = True
ref_empty.color[3] = 0.45
scene.collection.objects.link(ref_empty)
ref_img.pack()

# Create the native Grease Pencil object (`Masculino_Pintura`)
gp = bpy.data.grease_pencils.new("Masculino_Pintura")
gp_obj = bpy.data.objects.new("Masculino_Pintura", gp)
scene.collection.objects.link(gp_obj)

# Reuse Grease Pencil materials cleanly by quantized RGB hex
mat_cache = {}
def get_gp_mat(col_rgb):
    key = (int(round(col_rgb[0] * 255)), int(round(col_rgb[1] * 255)), int(round(col_rgb[2] * 255)))
    if key in mat_cache:
        return mat_cache[key]
    m = bpy.data.materials.new(f"GP_{key[0]:02x}{key[1]:02x}{key[2]:02x}")
    bpy.data.materials.create_gpencil_data(m)
    m.grease_pencil.color = (col_rgb[0], col_rgb[1], col_rgb[2], 1.0)
    m.grease_pencil.show_stroke = True
    m.grease_pencil.show_fill = False
    idx = len(gp.materials)
    gp.materials.append(m)
    mat_cache[key] = idx
    return idx

layer_order = ["01_Base_Fill", "02_Cel_Shade", "03_Highlights", "04_Lineart_Nanquim"]
layer_z_offset = {
    "01_Base_Fill": 0.000,
    "02_Cel_Shade": -0.006,
    "03_Highlights": -0.012,
    "04_Lineart_Nanquim": -0.018,
}

for lname in layer_order:
    ly = gp.layers.new(lname, set_active=True)
    ly.opacity = 1.0
    fr = ly.frames.new(1)
    y_off = layer_z_offset[lname]
    for col, wp, pts, pr in gp_layers_data[lname]:
        midx = get_gp_mat(col)
        st = fr.strokes.new()
        st.material_index = midx
        st.line_width = max(1, int(round(wp * 4.0)))
        st.start_cap_mode = 'ROUND'
        st.end_cap_mode = 'ROUND'
        st.points.add(len(pts))
        for i, ((px, py), pv) in enumerate(zip(pts, pr)):
            bx, by, bz = px_to_blender(px, py)
            st.points[i].co = (bx, by + y_off, bz)
            st.points[i].pressure = float(pv)
            st.points[i].strength = 1.0

# Add orthographic front camera cleanly framing the painting
cam_d = bpy.data.cameras.new("Paint_Camera")
cam_d.type = 'ORTHO'
cam_d.ortho_scale = 2.08
cam_o = bpy.data.objects.new("Paint_Camera", cam_d)
cam_o.location = (0.0, -3.0, 1.0)
cam_o.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
scene.collection.objects.link(cam_o)
scene.camera = cam_o

# Verify ZERO 3D meshes exist inside the .blend!
assert len(bpy.data.meshes) == 0, f"ERROR: Expected 0 meshes, found {len(bpy.data.meshes)}"
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
log(f"✓ Saved REAL Blender Grease Pencil file: {OUT_BLEND} ({os.path.getsize(OUT_BLEND)/1024:.0f} KB, 0 meshes, {len(gp.materials)} brush mats)")

# === [5/6] Export compact JSON DIRECTLY FROM `bpy.data.grease_pencils` ===
log("=== [5/6] Exporting exact Grease Pencil strokes JSON for live studio playback ===")
palette_list = []
pal_map = {}
def pal_idx(col):
    hx = f"#{int(round(col[0]*255)):02x}{int(round(col[1]*255)):02x}{int(round(col[2]*255)):02x}"
    if hx not in pal_map:
        pal_map[hx] = len(palette_list)
        palette_list.append(hx)
    return pal_map[hx]

layers_export = []
total_strokes = 0
total_points = 0
for ly in gp.layers:
    fr = ly.frames[0]
    s_out = []
    for st in fr.strokes:
        m = gp.materials[st.material_index]
        c = m.grease_pencil.color
        ci = pal_idx((c[0], c[1], c[2]))
        wp = round(st.line_width / 4.0, 2)
        flat_pts = []
        # Convert Blender coords straight back to exact canvas pixels
        for pt in st.points:
            px = round((pt.co.x / SCALE) + W * 0.5, 1)
            py = round(H - (pt.co.z / SCALE), 1)
            pr = round(pt.pressure, 2)
            flat_pts.extend([px, py, pr])
        total_points += len(st.points)
        total_strokes += 1
        s_out.append([ci, wp, flat_pts])
    layers_export.append({"name": ly.info, "strokes": s_out})

payload = {
    "title": "Masculino · Pintura Grease Pencil (Blender)",
    "sourceRef": "/assets/experiments/masculino-ref-front.png",
    "blendFile": "/assets/experiments/masculino-pintura.blend",
    "width": W,
    "height": H,
    "meshCount": len(bpy.data.meshes),
    "totalStrokes": total_strokes,
    "totalPoints": total_points,
    "palette": palette_list,
    "layers": layers_export,
}
with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(payload, f, separators=(",", ":"))
log(f"✓ Exported {OUT_JSON} ({os.path.getsize(OUT_JSON)/1024:.0f} KB | {total_strokes:,} strokes | {total_points:,} pts)")

# === [6/6] Render 4-panel visual proof directly from exported GP strokes ===
log("=== [6/6] Rasterizing 4-panel visual proof straight from exported GP strokes ===")
def draw_disc(canvas, cx, cy, r, col):
    x0 = max(0, int(math.floor(cx - r)))
    x1 = min(W - 1, int(math.ceil(cx + r)))
    y0 = max(0, int(math.floor(cy - r)))
    y1 = min(H - 1, int(math.ceil(cy + r)))
    if x1 < x0 or y1 < y0:
        return
    yy, xx = np.ogrid[y0:y1 + 1, x0:x1 + 1]
    d2 = (xx - cx) ** 2 + (yy - cy) ** 2
    a = np.clip((r + 0.5) - np.sqrt(d2), 0.0, 1.0)
    m = a > 0
    if np.any(m):
        sub = canvas[y0:y1 + 1, x0:x1 + 1]
        aa = a[m][:, None]
        sub[m] = sub[m] * (1.0 - aa) + col[None, :] * aa

def draw_segment(canvas, x0, y0, x1, y1, r, col):
    dist = math.hypot(x1 - x0, y1 - y0)
    steps = max(1, int(math.ceil(dist / max(0.45, r * 0.55))))
    for s in range(steps + 1):
        t = s / float(steps)
        draw_disc(canvas, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, col)

def hex_to_rgb(hx):
    return np.array([int(hx[1:3], 16) / 255.0, int(hx[3:5], 16) / 255.0, int(hx[5:7], 16) / 255.0], dtype=np.float32)

pal_np = [hex_to_rgb(hx) for hx in palette_list]
def render_layers_upto(max_idx, base_bg=None):
    cv = base_bg.copy() if base_bg is not None else np.ones((H, W, 3), dtype=np.float32)
    for li in range(max_idx + 1):
        for ci, wp, fpts in layers_export[li]["strokes"]:
            col = pal_np[ci]
            n = len(fpts) // 3
            for i in range(n - 1):
                x0, y0, p0 = fpts[i * 3], fpts[i * 3 + 1], fpts[i * 3 + 2]
                x1, y1, p1 = fpts[(i + 1) * 3], fpts[(i + 1) * 3 + 1], fpts[(i + 1) * 3 + 2]
                rad = max(0.42, wp * 0.5 * (0.5 * (p0 + p1)))
                draw_segment(cv, x0, y0, x1, y1, rad, col)
    return cv

p_ref = rgb.copy()
p_base = render_layers_upto(0)
p_shade = render_layers_upto(2)
p_final = render_layers_upto(3)

# Downscale panels slightly for fast visual inspection (4x side-by-side)
sheet = np.concatenate([p_ref, p_base, p_shade, p_final], axis=1)
si = bpy.data.images.new("ProofSheet", width=W * 4, height=H, alpha=False)
rgba_s = np.ones((H, W * 4, 4), dtype=np.float32)
rgba_s[:, :, :3] = sheet[::-1, :, :]
si.pixels.foreach_set(rgba_s.ravel())
si.filepath_raw = OUT_PROOF
si.file_format = 'PNG'
si.save()
log(f"ALL DONE in {time.time()-t0:.1f}s! -> {OUT_PROOF}")
