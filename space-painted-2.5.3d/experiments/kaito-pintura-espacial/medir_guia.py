#!/usr/bin/env python3
"""
Mede exatamente os marcos e trilhos de silhueta em `kaito-2d.png` (1024x1536)
antes de construir qualquer gota 3D.

Saidas:
  - marcos.json
  - 00-marcos-medidos.png (overlay visual para auditoria)
"""

import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SRC = HERE / "kaito-2d.png"
OUT_JSON = HERE / "marcos.json"
OUT_IMG = HERE / "00-marcos-medidos.png"


def main():
    rgb = np.array(Image.open(SRC).convert("RGB"))
    H, W = rgb.shape[:2]
    assert (W, H) == (1024, 1536)

    # Fundo amostrado nos 4 cantos
    corners = np.vstack([
        rgb[:16, :16].reshape(-1, 3),
        rgb[:16, -16:].reshape(-1, 3),
        rgb[-16:, :16].reshape(-1, 3),
        rgb[-16:, -16:].reshape(-1, 3),
    ]).astype(float)
    bg = np.median(corners, axis=0)
    dist = np.linalg.norm(rgb.astype(float) - bg[None, None, :], axis=2)
    fg = (dist > 14.0).astype(np.uint8)

    # Limpa micro-ruidos
    k = np.ones((3, 3), np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, k)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, k)

    # Limites verticais globais
    row_any = np.where(fg.sum(axis=1) > 10)[0]
    y_crown_hair = int(row_any[0])
    y_sole = int(row_any[-1])

    # Segmentos horizontais em uma linha y
    def runs(y, min_len=4):
        xs = np.where(fg[int(y)] > 0)[0]
        if len(xs) == 0:
            return []
        splits = np.where(np.diff(xs) > 3)[0] + 1
        groups = np.split(xs, splits)
        return [(int(g[0]), int(g[-1])) for g in groups if len(g) >= min_len]

    # Centro da cabeca (y=160..280)
    head_cxs = []
    for y in range(160, 285, 5):
        rs = runs(y)
        if rs:
            main = max(rs, key=lambda r: r[1] - r[0])
            head_cxs.append(0.5 * (main[0] + main[1]))
    cx_head = float(np.median(head_cxs))

    # Descobrir linha do cabelo (testa pele), queixo, base do pescoco e ombros
    skin_mask = (rgb[:, :, 0].astype(int) > 155) & (rgb[:, :, 0].astype(int) - rgb[:, :, 2].astype(int) > 28)
    face_skin = skin_mask.copy()
    face_skin[:y_crown_hair, :] = False
    face_skin[380:, :] = False
    face_skin[:, :int(cx_head - 90)] = False
    face_skin[:, int(cx_head + 90):] = False
    sy, sx = np.where(face_skin)
    # Hairline (topo central da testa pele)
    center_band = skin_mask[y_crown_hair:260, int(cx_head - 18):int(cx_head + 18)]
    y_hairline = y_crown_hair + int(np.where(center_band.sum(axis=1) > 12)[0][0])

    # Queixo: ultima linha abaixo dos labios onde ha pele estreita sem ombro
    y_chin = None
    for y in range(290, 360):
        # Pele na regiao central [cx-25..cx+25] vs sombra no pescoco (pele cai brilho no submento)
        row_lum = rgb[y, int(cx_head - 18):int(cx_head + 18)].mean(axis=1)
        prev_lum = rgb[y - 2, int(cx_head - 18):int(cx_head + 18)].mean(axis=1)
        if y > 305 and row_lum.mean() < 155 and prev_lum.mean() >= 155:
            y_chin = y
            break
    if y_chin is None:
        # Fallback: ponto de maior queda vertical de luminancia abaixo da boca
        lums = np.array([rgb[y, int(cx_head - 14):int(cx_head + 14)].mean() for y in range(295, 345)])
        y_chin = 295 + int(np.argmin(np.diff(lums)))

    # Localizar olhos, sobrancelhas, nariz e boca na caixa facial
    eye_roi = rgb[y_hairline + 30:y_chin - 40, int(cx_head - 62):int(cx_head + 62)]
    y0_roi = y_hairline + 30
    x0_roi = int(cx_head - 62)
    lum_roi = eye_roi.mean(axis=2)
    # Esclera branca + iris escura
    eyes_info = {}
    for label, (rx0, rx1) in [("eyeL", (x0_roi, int(cx_head - 6))), ("eyeR", (int(cx_head + 6), x0_roi + eye_roi.shape[1]))]:
        sub = rgb[y0_roi:y_chin - 40, rx0:rx1]
        slum = sub.mean(axis=2)
        # Sobrancelha e o bloco escuro superior; olho e o segundo bloco escuro abaixo da sobrancelha
        dark_rows = (slum < 85).sum(axis=1)
        # Split em 2 bandas (brow vs eye)
        active = np.where(dark_rows >= 4)[0]
        splits = np.where(np.diff(active) > 5)[0] + 1
        bands = [b for b in np.split(active, splits) if len(b) >= 3]
        if len(bands) >= 2:
            brow_band, eye_band = bands[0], bands[1]
            # Centro do olho (pupila/iris mais escura dentro de eye_band)
            ey_sub = sub[eye_band[0]:eye_band[-1] + 1]
            ecols = np.where((ey_sub.mean(axis=2) < 95).sum(axis=0) >= 2)[0]
            # Iris e a regiao mais escura no interior horizontal
            iris_col_l = (ey_sub.mean(axis=2) < 100).sum(axis=0)
            ix_mid = rx0 + int(np.argmax(iris_col_l))
            # Refinar centro da iris por centro de massa de pixels escuros em volta
            mask_d = (ey_sub.mean(axis=2) < 88)
            dy_i, dx_i = np.where(mask_d)
            keep = np.abs((rx0 + dx_i) - ix_mid) <= 13
            icx = float(rx0 + dx_i[keep].mean()) if keep.any() else float(ix_mid)
            icy = float(y0_roi + eye_band[0] + dy_i[keep].mean()) if keep.any() else float(y0_roi + eye_band.mean())
            eyes_info[label] = {
                "brow_y": [int(y0_roi + brow_band[0]), int(y0_roi + brow_band[-1])],
                "eye_y": [int(y0_roi + eye_band[0]), int(y0_roi + eye_band[-1])],
                "eye_x": [int(rx0 + ecols[0]), int(rx0 + ecols[-1])],
                "iris_cx": round(icx, 1),
                "iris_cy": round(icy, 1),
            }

    # Medir silhueta da cabeca linha a linha
    head_profile = []
    for y in range(y_crown_hair, y_chin + 4, 8):
        rs = runs(y)
        if rs:
            m = max(rs, key=lambda r: r[1] - r[0])
            head_profile.append({"y": y, "x0": m[0], "x1": m[1], "cx": round(0.5 * (m[0] + m[1]), 1), "half_w": round(0.5 * (m[1] - m[0]), 1)})

    # Medir corpo inteiro (tronco, bracos, pernas) em passos regulares
    trunk_rows = []
    arm_rows = []
    leg_rows = []
    for y in range(300, y_sole + 1, 10):
        rs = runs(y, min_len=3)
        if not rs:
            continue
        if len(rs) == 1 and y < 440:
            x0, x1 = rs[0]
            trunk_rows.append({"y": y, "x0": x0, "x1": x1, "cx": round(0.5 * (x0 + x1), 1), "half_w": round(0.5 * (x1 - x0), 1)})
        elif len(rs) == 3 and 430 <= y <= 840:
            armL, mid, armR = rs[0], rs[1], rs[2]
            trunk_rows.append({"y": y, "x0": mid[0], "x1": mid[1], "cx": round(0.5 * (mid[0] + mid[1]), 1), "half_w": round(0.5 * (mid[1] - mid[0]), 1)})
            arm_rows.append({"y": y, "L0": armL[0], "L1": armL[1], "R0": armR[0], "R1": armR[1]})
        elif len(rs) == 4 and 760 <= y <= 940:
            armL, legL, legR, armR = rs[0], rs[1], rs[2], rs[3]
            arm_rows.append({"y": y, "L0": armL[0], "L1": armL[1], "R0": armR[0], "R1": armR[1]})
            leg_rows.append({"y": y, "L0": legL[0], "L1": legL[1], "R0": legR[0], "R1": legR[1]})
        elif len(rs) == 2 and y >= 760:
            legL, legR = rs[0], rs[1]
            leg_rows.append({"y": y, "L0": legL[0], "L1": legL[1], "R0": legR[0], "R1": legR[1]})

    # Achar topo do ombro / decote da camisa (primeiro pixel cinza escuro abaixo do pescoco)
    y_collar = None
    for y in range(320, 420):
        c = rgb[y, int(cx_head - 12):int(cx_head + 12)]
        lum = c.mean(axis=1)
        if lum.mean() < 120:
            y_collar = y
            break

    # Achar barra da camisa (transicao para calca mais escura na linha central)
    y_hem = None
    for y in range(620, 810):
        mid_row = rgb[y, int(cx_head - 60):int(cx_head + 60)].mean()
        prev_row = rgb[y - 3, int(cx_head - 60):int(cx_head + 60)].mean()
        if prev_row - mid_row > 10 and mid_row < 62:
            y_hem = y
            break

    # Achar divisao entre as pernas (virilha)
    y_crotch = None
    for y in range(740, 860):
        rs = runs(y, min_len=6)
        mid_rs = [r for r in rs if r[0] > 320 and r[1] < 704]
        if len(mid_rs) >= 2:
            y_crotch = y
            break

    # Achar manga curta nos bracos (pele abaixo da manga)
    y_sleeve = None
    for r in arm_rows:
        y = r["y"]
        if y < 440 or y > 620:
            continue
        cx_a = int(0.5 * (r["L0"] + r["L1"]))
        if rgb[y, cx_a, 0] > 155 and rgb[y, cx_a, 0] - rgb[y, cx_a, 2] > 30:
            y_sleeve = y
            break

    # Achar punho/mao (alargamento ou inicio dos dedos abaixo de y=720)
    y_wrist_end = arm_rows[-1]["y"] if arm_rows else 800
    # Escanear fino para fim das maos e inicio dos tenis
    handL_xs = []
    for y in range(760, 960):
        rs = runs(y, min_len=3)
        left = [r for r in rs if r[1] < 300]
        if left:
            handL_xs.append((y, left[0][0], left[0][1]))
    y_hand_end = handL_xs[-1][0] if handL_xs else 920

    # Achar tornozelo (transicao da calca para pele/tenis)
    y_ankle = None
    if leg_rows:
        for r in leg_rows:
            y = r["y"]
            if y < 1260:
                continue
            cx_l = int(0.5 * (r["L0"] + r["L1"]))
            col = rgb[y, cx_l]
            if col[0] > 110 and col[0] - col[2] > 20:
                y_ankle = y
                break
    # Se nao houver pele no tornozelo, detectar inicio do tenis pelo alargamento
    y_shoe_top = None
    if leg_rows:
        prev_w = None
        for r in leg_rows:
            y = r["y"]
            if y < 1300:
                continue
            w = r["L1"] - r["L0"]
            if prev_w is not None and w - prev_w >= 8:
                y_shoe_top = y
                break
            prev_w = w

    data = {
        "image_size": [W, H],
        "bg_rgb": [round(float(v), 1) for v in bg],
        "cx_head": round(cx_head, 1),
        "y_crown_hair": y_crown_hair,
        "y_hairline": y_hairline,
        "y_chin": y_chin,
        "y_collar": y_collar,
        "y_sleeve": y_sleeve,
        "y_hem": y_hem,
        "y_crotch": y_crotch,
        "y_wrist_end": y_wrist_end,
        "y_hand_end": y_hand_end,
        "y_ankle": y_ankle,
        "y_shoe_top": y_shoe_top,
        "y_sole": y_sole,
        "eyes": eyes_info,
        "head_profile": head_profile,
        "trunk_rows": trunk_rows,
        "arm_rows": arm_rows,
        "leg_rows": leg_rows,
    }
    OUT_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

    # Overlay visual para auditoria
    vis = Image.fromarray(rgb.copy())
    d = ImageDraw.Draw(vis)
    try:
        fb = ImageFont.truetype("/usr/share/fonts/noto/NotoSans-Bold.ttf", 14)
    except Exception:
        fb = ImageFont.load_default()

    # Linhas horizontais de marcos
    for lbl, yy, col in [
        (f"crown={y_crown_hair}", y_crown_hair, (120, 255, 220)),
        (f"hair={y_hairline}", y_hairline, (255, 210, 110)),
        (f"chin={y_chin}", y_chin, (255, 160, 120)),
        (f"collar={y_collar}", y_collar, (255, 120, 120)),
        (f"sleeve={y_sleeve}", y_sleeve, (255, 190, 90)),
        (f"hem={y_hem}", y_hem, (120, 220, 255)),
        (f"crotch={y_crotch}", y_crotch, (220, 160, 255)),
        (f"hand_end={y_hand_end}", y_hand_end, (255, 190, 150)),
        (f"ankle={y_ankle}", y_ankle, (140, 255, 170)),
        (f"shoe={y_shoe_top}", y_shoe_top, (255, 140, 160)),
        (f"sole={y_sole}", y_sole, (255, 220, 120)),
    ]:
        if yy is None:
            continue
        d.line([(60, yy), (964, yy)], fill=col, width=1)
        d.text((64, yy - 15), lbl, fill=col, font=fb)

    # Silhuetas medidas
    for r in trunk_rows:
        d.ellipse([r["x0"] - 2, r["y"] - 2, r["x0"] + 2, r["y"] + 2], fill=(96, 240, 220))
        d.ellipse([r["x1"] - 2, r["y"] - 2, r["x1"] + 2, r["y"] + 2], fill=(96, 240, 220))
    for r in arm_rows:
        for xx in (r["L0"], r["L1"], r["R0"], r["R1"]):
            d.ellipse([xx - 2, r["y"] - 2, xx + 2, r["y"] + 2], fill=(255, 190, 90))
    for r in leg_rows:
        for xx in (r["L0"], r["L1"], r["R0"], r["R1"]):
            d.ellipse([xx - 2, r["y"] - 2, xx + 2, r["y"] + 2], fill=(160, 210, 255))
    for k, e in eyes_info.items():
        d.ellipse([e["iris_cx"] - 4, e["iris_cy"] - 4, e["iris_cx"] + 4, e["iris_cy"] + 4], outline=(255, 90, 120), width=2)
        d.rectangle([e["eye_x"][0], e["eye_y"][0], e["eye_x"][1], e["eye_y"][1]], outline=(110, 255, 220), width=1)
    d.line([(cx_head, y_crown_hair - 15), (cx_head, y_sole + 15)], fill=(255, 200, 110), width=1)
    vis.save(OUT_IMG)

    print(f"SAVED: {OUT_JSON}")
    print(f"SAVED: {OUT_IMG}")
    print("SUMMARY:", json.dumps({k: data[k] for k in ["cx_head", "y_crown_hair", "y_hairline", "y_chin", "y_collar", "y_sleeve", "y_hem", "y_crotch", "y_wrist_end", "y_hand_end", "y_ankle", "y_shoe_top", "y_sole", "eyes", "bg_rgb"]}, indent=2))


if __name__ == "__main__":
    main()
