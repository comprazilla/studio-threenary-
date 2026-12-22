// Extremidades masculinas do Kaito (maos e tenis carvao-carmesim).
// Alinhadas aos marcos medidos em `kaito-2d.png` (punhos 194/830, tornozelos 386/637, sola 1458).

const mix = (a, b, t) => a + (b - a) * t
const clamp = x => Math.max(0, Math.min(1, x))
const fade = x => { const t = clamp(x); return t * t * (3 - 2 * t) }
const bell = x => Math.exp(-x * x)

function at(path, i, t) {
  const a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(i + 2, path.length - 1)]
  return b.map((x, k) => x + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * x + 4 * c[k] - d[k] + t * (3 * (x - c[k]) + d[k] - a[k]))))
}

// Palma e 5 dedos masculinos relaxados (punho em y=768, dedos ate y=901)
const palm = [
  [762,  0, 13, 18.0, 15, 16, 0],
  [774, -1, 13, 24.0, 20, 20, 0],
  [790, -3, 14, 28.0, 25, 23, 2],
  [808, -8, 13, 29.0, 29, 26, 4],
  [826,-16, 12, 22.0, 31, 27, 6],
  [842,-20, 11, 16.5, 28, 25, 7],
  [850,-14, 12,  3.0,  3,  3, 0],
]
const digits = [
  [[792,  7, 25, 8.0, 10, 9, 2],[808, 10, 31, 10.5, 11, 11, 1],[824, 12, 37, 9.5, 10, 10, 0],[838, 13, 42, 8.0, 9, 9, 0],[846, 13, 44, 7.0, 8, 8, 0],[849, 12, 45, 1.5, 1.5, 1.5, 0]],
  [[824,-10, 32, 9.5, 10, 10, 0],[844,-12, 33, 8.5, 9, 9, 0],[864,-12, 32, 7.8, 8, 9, 0],[880, -8, 30, 7.2, 8, 8, 0],[894, -1, 27, 5.5, 6, 6, 0],[901,  4, 25, .4, .5, .5, 0]],
  [[824,-19, 17, 9.0, 11, 11, 0],[846,-21, 17, 8.2, 10, 10, 0],[868,-21, 16, 7.6, 9, 9, 0],[884,-16, 16, 7.2, 8, 8, 0],[898, -8, 14, 5.5, 6, 6, 0],[905, -2, 12, .4, .4, .4, 0]],
  [[824,-22,  0, 8.0, 10, 10, 0],[844,-24, -1, 7.5, 9, 9, 0],[864,-24, -1, 7.0, 8, 8, 0],[878,-22, -1, 6.6, 7, 7, 0],[892,-16, -2, 5.0, 6, 5, 0],[899,-10, -3, .4, .3, .3, 0]],
  [[820,-22,-14, 6.8,  9,  8, 0],[838,-26,-15, 6.4, 8, 8, 0],[856,-27,-15, 6.0, 7, 7, 0],[870,-26,-16, 5.4, 6, 6, 0],[884,-22,-17, .3, .3, .3, 0]],
]

// Tenis esportivo masculino carvao-carmesim (tornozelo y=1326, sola y=1458)
const foot = [
  [ 0, 24, 1326, -15, 1326,  14, 1326, -40],
  [ 0, 26, 1344, -15, 1346,  18, 1344, -44],
  [ 1, 29, 1364, -14, 1362,  26, 1366, -48],
  [ 2, 31, 1384, -13, 1378,  36, 1388, -52],
  [ 1, 33, 1404,  -8, 1390,  48, 1412, -56],
  [ 1, 36, 1424,  -2, 1397,  64, 1436, -56],
  [ 0, 38, 1440,   8, 1401,  78, 1450, -48],
  [-2, 40, 1448,  26, 1404,  94, 1455, -26],
  [-5, 43, 1443,  52, 1406, 110, 1456,   8],
  [-8, 46, 1438,  80, 1409, 124, 1457,  46],
  [-9, 48, 1432, 108, 1413, 136, 1457,  84],
  [-10,48, 1432, 130, 1417, 146, 1458, 118],
  [-9, 44, 1435, 148, 1422, 156, 1458, 144],
  [-7, 36, 1437, 160, 1427, 164, 1456, 160],
  [-5, 20, 1440, 168, 1434, 169, 1454, 168],
  [-3,  2, 1442, 173, 1442, 173, 1442, 173],
]

export function extremos(dot,pixels) {
  for (const dir of [1, -1]) {
    // dir = +1 -> mao/pe ESQUERDO na tela (x < 512), dir = -1 -> DIREITO (x > 512)
    const wrist = dir === 1 ? 194 : 830
    const ankle = dir === 1 ? 386 : 637
    const emit = (x,y,z,rgb,k,pitch,front=0) => {
      const j=4*(Math.round(y)*1024+Math.round(x))
      const r=pixels[j],g=pixels[j+1],b=pixels[j+2]
      const skin=fade((r-b-12)/24)*fade((r-99)/26)
      const bg=fade((b-g-8)/6)*fade((b-r-20)/8)*fade((58-r)/16)
      const hand=y<960
      const weight=hand?skin*fade((z-8)/28):front*(1-bg)
      const part=hand||skin>.75&&front>.65?'pele':y<1336?'calca':'tenis'
      dot(x,y,z,mix(rgb[0]*k,r,weight),mix(rgb[1]*k,g,weight),mix(rgb[2]*k,b,weight),pitch,part)
    }

    // Maos masculinas
    for (const [finger, path] of [palm, ...digits].entries()) {
      const pitch = finger ? 0.78 : 0.85
      const count = finger ? 28 : 60
      for (const face of [1, -1]) for (let j = 0; j <= count; j++) {
        const u = 2 * j / count - 1
        const arc = u * (1.48 - 0.48 * u * u)
        const height = 1 - u * u
        for (let i = 0; i < path.length - 1; i++) {
          const steps = Math.ceil((path[i + 1][0] - path[i][0] + 5) / (0.90 * pitch))
          for (let k = 0; k < steps; k++) {
            const t = k / steps
            const [y, x, z, w, front, back, slant] = at(path, i, t)
            const px = wrist + dir * (x + w * arc)
            const pz = z + slant * arc + face * height * (face > 0 ? front : back)
            const light = bell((u + 0.36 * dir) / 0.72)
            const crease = finger ? 0.04 * bell((t - 0.05) / 0.09) : 0.05 * bell((y - 782) / 2)
            const shade = .88 + .10 * light - .025 * (face < 0 ? 1 : 0) - crease
            const nail = finger === 1 && face > 0 && ((y - 840) / 5.0) ** 2 + (arc / 0.62) ** 2 < 1
            emit(px, y, pz, nail ? [232, 198, 174] : finger ? [209, 151, 118] : [209, 155, 120], shade, pitch)
          }
        }
      }
    }

    // Tenis esportivos carvao-carmesim
    for (const dorsal of [true, false]) for (let j = 0; j <= 142; j++) {
      const u = j / 71 - 1, across = u * (1.48 - 0.48 * u * u), arch = 1 - u * u
      for (let i = 0; i < foot.length - 1; i++) {
        const steps = [18, 22, 24, 26, 28, 28, 28, 34, 38, 38, 36, 28, 22, 24, 34][i]
        for (let k = 0; k < steps; k++) {
          const a = at(foot, i, k / steps)
          const [x, w, y, z, dy, dz, py, pz] = a
          const depth = mix(z, dorsal ? dz : pz, arch)
          const px = ankle + dir * (x + across * w - 0.244 * Math.max(0, depth - 8))
          const h = mix(y, dorsal ? dy : py, arch)
          const instep=dorsal ? 1-fade((Math.abs(across)-.42)/.26):0
          const heel=1-fade((depth+42)/15)
          const lace=instep*bell(Math.sin((h-1358+3*across)*Math.PI/8.8)/.51)*fade((h-1353)/6)*(1-fade((h-1403)/6))
          const soleEdge = 1442 + 2 * fade((depth - 20) / 100)
          const shade = bell((u + 0.34 * dir) / 0.60)
          let c = [48, 50, 58], brightness = 0.78 + 0.28 * shade
          if (h < 1342) {
            c = [44, 46, 58]; brightness = 0.88
          } else if (h >= soleEdge) {
            c = [24, 26, 30]; brightness = 0.92
          } else {
            // Faixas carmesim laterais do tenis + detalhe na lingua
            const stripe = bell((depth - 42 - 0.6 * (1425 - h)) / 7.5) * fade((Math.abs(u) - 0.55) / 0.20)
            const stripe2 = bell((depth - 66 - 0.6 * (1425 - h)) / 6.5) * fade((Math.abs(u) - 0.55) / 0.20)
            const tongue = dorsal && depth > 22 && depth < 76 && h < 1396 && Math.abs(u) < 0.28
            if (stripe > 0.45 || stripe2 > 0.45 || tongue) {
              c = [126, 44, 48]
            }
          }
          const sole=fade((h-1441)/3)
          brightness*=1-.19*heel+.10*bell((h-1446)/2)-.12*sole
          const front=(dorsal?1:.14)*fade((depth+8)/38)*(1-fade((Math.abs(across)-.59)/.39))
          const tint=lace>.1?[53,54,61]:c
          emit(px,h,depth+2.65*lace,tint,brightness,.94,front)
        }
      }
    }
  }
}
