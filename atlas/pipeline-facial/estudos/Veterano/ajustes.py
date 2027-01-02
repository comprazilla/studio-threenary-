import numpy as np

def _sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def ajustar(v, F, M, w, tan, back):
    """Post-subdivision planar sculpting for Veterano (v7), calibrated directly
    to the exact proportions & chiseled planes of the user's original reference.
    """
    x = v[:, 0]
    y = v[:, 1]
    z = v[:, 2]
    ax = np.abs(x)
    sx = np.sign(x)
    front_mask = _sstep(20.0, 85.0, z)

    # 1. Straight vertical temporal planes (y=190..300) & lean sculpted side cheek/jaw walls
    temp_band = _sstep(170.0, 215.0, y) * (1.0 - _sstep(275.0, 315.0, y))
    side_wall = _sstep(86.0, 116.0, ax) * front_mask
    z -= 4.2 * temp_band * side_wall * _sstep(70.0, 130.0, z)

    # 2. Heavy, low, straight-arched supraorbital brow ridge & deep glabella frown
    brow_ridge = np.exp(-((y - 284.0) / 12.0) ** 2) * (1.0 - _sstep(88.0, 116.0, ax)) * _sstep(10.0, 28.0, ax)
    z += 6.2 * brow_ridge * front_mask
    glabella_furrow = np.exp(-(ax / 10.0) ** 2) * np.exp(-((y - 294.0) / 15.0) ** 2)
    z -= 4.8 * glabella_furrow * front_mask

    # 3. Bold chiseled rectangular nose bridge, sharp side walls & firm tip
    nose_y = _sstep(304.0, 322.0, y) * (1.0 - _sstep(388.0, 404.0, y))
    nose_flat = np.exp(-(ax / 10.5) ** 4)
    nose_side = np.exp(-((ax - 21.0) / 7.5) ** 2)
    z += 4.8 * nose_y * nose_flat * front_mask
    z -= 4.8 * nose_y * nose_side * front_mask

    # 4. Sculpted cheekbone plane + lean cheek hollow below
    cheek_crest = np.exp(-((ax - 94.0) / 28.0) ** 2) * np.exp(-((y - 352.0) / 18.0) ** 2)
    z += 4.2 * cheek_crest * front_mask
    x += sx * 2.0 * cheek_crest * _sstep(20.0, 80.0, z)

    cheek_hollow = np.exp(-((ax - 92.0) / 24.0) ** 2) * np.exp(-((y - 408.0) / 26.0) ** 2)
    z -= 4.8 * cheek_hollow * front_mask

    # 5. Crisp nasolabial fold step
    nl_y = _sstep(390.0, 408.0, y) * (1.0 - _sstep(460.0, 480.0, y))
    nl_x = 34.0 + (y - 392.0) * 0.46
    nl_crease = np.exp(-((ax - nl_x) / 6.5) ** 2)
    nl_mound = np.exp(-((ax - (nl_x + 11.0)) / 10.0) ** 2)
    z += (3.4 * nl_mound - 3.2 * nl_crease) * nl_y * front_mask

    # 6. Defined masculine jaw corner & chiseled tapered chin
    gonion = np.exp(-((ax - 104.0) / 18.0) ** 2) * np.exp(-((y - 456.0) / 16.0) ** 2)
    x += sx * 3.0 * gonion * _sstep(-25.0, 45.0, z)
    z += 3.2 * gonion * _sstep(-10.0, 60.0, z)

    chin_block = np.exp(-(ax / 30.0) ** 4) * np.exp(-((y - 504.0) / 18.0) ** 2)
    z += 6.0 * chin_block * _sstep(100.0, 150.0, z)
