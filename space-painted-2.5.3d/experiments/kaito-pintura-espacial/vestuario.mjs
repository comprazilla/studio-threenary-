// Kaito — corpo masculino atletico em pintura espacial (gotas Catmull-Rom).
// Coordenadas medidas em `kaito-2d.png` (1024 x 1536, cx = 512, sola = 1458).
// Profundidade Z masculina: ombros largos, peitoral definido, cintura reta,
// quadril estreito, panturrilha/joelho anatomicos e pescoco firme encaixado na nuca.

const mix = (a, b, t) => a + t * (b - a)
const clamp = x => Math.min(1, Math.max(0, x))
const fade = x => { const t = clamp(x); return t * t * (3 - 2 * t) }
const bell = x => Math.exp(-x * x)
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

function interpolate(keys, y) {
  let i = 1
  while (i < keys.length - 1 && keys[i][0] < y) i++
  const l = keys[Math.max(0, i - 2)], a = keys[i - 1], b = keys[i], r = keys[Math.min(keys.length - 1, i + 1)]
  const h = Math.max(1e-6, b[0] - a[0]), t = clamp((y - a[0]) / h)
  return a.slice(1).map((v, j) => {
    const k = j + 1
    return mix(v, b[k], fade(t)) + h * (
      t * (1 - t) ** 2 * (b[k] - l[k]) / Math.max(1e-6, b[0] - l[0]) -
      t * t * (1 - t) * (r[k] - v) / Math.max(1e-6, r[0] - a[0])
    )
  })
}

// [y, cx, half_w, z_front, z_pec, z_side, z_blade, z_back]
const trunk = [
  [257, 512, 32, 25, 17,-7,-31,-40],
  [278, 512, 41, 33, 23,-6,-37,-48],
  [300, 512, 47, 34, 26,-5,-41,-49],
  [324, 512, 48, 32, 26,-5,-43,-52],
  [343, 512, 62, 33, 26,-5,-45,-55],
  [360, 512,102, 38, 29,-8,-49,-60],
  [380, 512,151, 47, 38,-10,-60,-70],
  [412, 512, 174,  58,  52,  -8, -68, -76],
  [444, 512, 175,  66,  64,  -6, -72, -78],
  [478, 512, 161,  70,  70,  -2, -72, -76], // peitoral masculino
  [514, 512, 140,  68,  64,   0, -68, -72],
  [544, 512, 128,  64,  56,   2, -62, -66], // linha das axilas / fim manga
  [582, 512, 117,  60,  52,   4, -56, -60],
  [624, 512, 112,  58,  50,   6, -50, -54], // cintura atletica reta
  [664, 512, 112,  58,  50,   6, -52, -56],
  [704, 512, 116,  60,  52,   2, -62, -68],
  [742, 512, 124,  62,  52,  -4, -74, -80], // gluteo masculino moderado
  [774, 512, 126,  58,  48,  -4, -74, -78], // barra da camisa / inicio calca
  [796, 512, 120,  46,  38,  -2, -62, -64],
  [816, 512,  91,  42,  39, -2, -53, -52],
  [844, 512,  61,  29,  26, -1, -38, -35],
  [868, 512,  1,   6,   4,   0,  -8,  -9],
]

// [y, L0, L1, R0, R1, z_front, z_back, z_side]
const arms = [
  [389, 356, 389, 635, 668, 1, -24,-12],
  [412, 326, 404, 620, 698,  10, -38, -12],
  [444, 314, 400, 624, 710,  22, -48, -12],
  [480, 303, 388, 636, 720,  28, -50, -10],
  [514, 289, 376, 648, 735,  26, -46, -10],
  [540, 279, 366, 657, 743,  24, -44, -10], // fim manga curta
  [575, 260, 344, 680, 764,  22, -40,  -9], // biceps
  [612, 236, 318, 706, 788,  20, -38,  -8],
  [650, 219, 300, 724, 805,  22, -32,  -4], // cotovelo
  [690, 203, 272, 752, 821,  26, -20,   2], // antebraco
  [730, 187, 237, 787, 837,  28, -10,   8],
  [768, 173, 216, 808, 851,  30,  -4,  12], // punho
]

// [y, L0, L1, R0, R1, z_front, z_back, z_side]
const legs = [
  [746, 402, 485, 539, 622, 36,-51,-4],
  [768, 384, 508, 516, 640,  52, -72,  -6],
  [800, 380, 504, 520, 644,  58, -80,  -6],
  [840, 373, 512, 512, 650,  60, -82,  -6],
  [880, 368, 504, 520, 655,  58, -78,  -4],
  [920, 366, 492, 532, 657,  56, -68,  -2],
  [960, 366, 478, 546, 657,  52, -52,   2],
  [1000, 369, 472, 552, 654, 48, -40,   6],
  [1040, 373, 466, 558, 650, 46, -34,   8], // joelho
  [1080, 371, 458, 566, 652, 42, -38,   4],
  [1120, 364, 449, 575, 659, 34, -52,  -4], // panturrilha
  [1160, 357, 446, 578, 667, 28, -62, -10],
  [1200, 358, 442, 582, 666, 22, -56, -12],
  [1250, 362, 426, 598, 660, 16, -44, -12],
  [1300, 362, 417, 607, 660, 14, -36, -10],
  [1342, 360, 412, 611, 663, 14, -34,  -8], // tornozelo
]

function stroke(nodes, pitch, emit) {
  let px = nodes[0][0], pz = nodes[0][1], remain = 0
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 2)], b = nodes[i - 1], c = nodes[i], d = nodes[Math.min(nodes.length - 1, i + 1)]
    const segLen = Math.hypot(c[0] - b[0], c[1] - b[1])
    const steps = Math.max(6, Math.ceil(segLen * 1.15))
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const sample = k => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))
      const x = sample(0), z = sample(1), len = Math.hypot(x - px, z - pz)
      if (len > 0) while (remain < len) {
        const f = remain / len
        emit(mix(px, x, f), mix(pz, z, f), (i - 1 + (j - 1 + f) / steps) / (nodes.length - 1))
        remain += pitch
      }
      remain -= len; px = x; pz = z
    }
  }
}

const pieces=['pele','camisa','calca']
export function paintBody(dot,pixels){
 const pitch = 1
 function mark(x,y,z,front,kind,tRear) {
  const k=4*(Math.round(y)*1024+Math.round(x))
  const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
  const a=Math.abs(x-512)
  const bg=fade((b-g-8)/6)*fade((b-r-17)/11)*fade((58-r)/14)
  const skin=fade((r-b-16)/22)*fade((r-93)/28)
  let c,light=1.08-.42*tRear+.11*bell((x-421)/73)
  if(kind===0){
   const shadow=.24*bell((y-315)/29)+.12*bell((y-539)/20)+.1*bell((y-607)/16)
   c=mix3([237,191,153],[129,69,49],clamp(.08+tRear*(.44+.23*fade((y-360)/42))+shadow))
  } else if(kind===1){
   const seam=bell((a-96+8*fade((y-520)/95))/2.3)*fade((y-400)/23)
   const scapula=.19*bell((y-439)/62)*bell((a-75)/65)
   light+=scapula-.18*bell(a/26)-.15*bell((y-615)/105)-.12*bell((y-769)/6)
   light+=.073*Math.sin(.18*y+.05*a)*bell((y-718)/50)
   c=mix3([76,76,83].map(v=>v*light),[148,45,50],seam*.78)
  } else{
   light+=.14*bell((a-85)/48)-.18*bell(a/16)-.13*bell((y-1040)/25)+.08*Math.sin(.32*y+.05*a)*bell((y-1310)/28)
   c=[42*light,44*light,54*light]
  }
  // Shape coordinates remain authoritative at grazing angles. The
  // front pigment can cross the sleeve and collar only inside the artwork.
  const visible=front*(1-bg)*fade((y-316)/14)
  const use=visible*(kind===0?skin:1-skin)
  let part=kind
  let weight=y<346 ? visible : use
  if(visible>.82&&((y>345&&y<410)||(y>508&&y<555&&a>135))){
    part=skin>.5?0:1
    weight=visible
  }
  dot(x,y,z,mix(c[0],r,weight),mix(c[1],g,weight),mix(c[2],b,weight),pitch,pieces[part])
 }
  // Tronco + pescoco
  for (let y = 257; y < 868; y += pitch * (y>335&&y<399?.49:.93)) {
    const [cx, w, f, pec, l, blade, back] = interpolate(trunk, y)
    for (const sign of [-1, 1]) {
      const shoulder = bell((y - 420) / 42)
      const nodes = [
        [0, f],
        [0.24 * w, mix(f, pec, 0.42)],
        [0.54 * w, pec],
        [0.84 * w, mix(pec, l, 0.34 + 0.14 * shoulder)],
        [w, l],
        [0.88 * w, mix(l, blade, 0.68)],
        [0.56 * w, blade],
        [0.24 * w, mix(blade, back, 0.68)],
        [0, back],
      ]
      stroke(nodes, pitch, (a, z, u) => {
        const x = cx + sign * a
        const front = mix(1-fade((u-.19)/.29),1-fade((u-.35)/.17),fade((y-366)/36))
        // Decote em V frontal / gola traseira alta
        const vNeck = mix(347+11*bell(a/56), 399-.58*a-.003*a*a,front)
        const isNeck = y < vNeck
        const kind = isNeck ? 0 : y < 771-12*(a/w)**2 ? 1 : 2
        const glute = bell((y - 742) / 48)
        z+=front*(.9*bell((y-760+11*(a/w)**2)/5)-1.3*bell((y-711+a*.26)/7)*bell((a-78)/32))
        z += glute * (1 - front) * (7 * bell(a / 18) - 2 * bell((a - 54) / 38))
        z += front * bell((y - 478) / 38) * (4.5 * bell((a - 56) / 30) - 1.5 * bell(a / 14))
        const tRear = 0.16 + 0.48 * fade((u - 0.28) / 0.35) * (1 - 0.42 * bell((u - 0.76) / 0.18)) + 0.18 * glute * bell(a / 12)
        mark(x, y, z, front, kind, tRear)
      })
    }
  }

  // Pernas e bracos
  for (const table of [legs, arms]) {
    const leg = table === legs
    for (let y = table[0][0]; y <= table.at(-1)[0]; y += pitch) {
      const [L0, L1, R0, R1, f, back, l] = interpolate(table, y)
      for (const [inner, outer] of [[L0, L1], [R0, R1]]) {
        const w = outer - inner
        const nodes = [
          [0, l], [0.09, mix(l, f, 0.60)], [0.40, f], [0.69, mix(f, l, 0.08)], [0.92, mix(f, l, 0.48)], [1, l],
          [0.91, mix(l, back, 0.62)], [0.62, back], [0.32, mix(l, back, 0.90)], [0.09, mix(l, back, 0.60)], [0, l],
        ]
        stroke(nodes.map(([u, z]) => [inner + w * u, z]), pitch, (x, z, u) => {
          const s = (x - inner) / w
          const front = fade((u+.015)/.115)*(1-fade((u-.38)/.125))
          const kind = leg ? (y<760?1:2) : (y < 517+35*(x<512?s:1-s) ? 1 : 0)
          if (leg) {
            z += front * (3.5 * bell((y - 1040) / 26) * bell((s - 0.5) / 0.24) + 2.5 * bell((y - 1160) / 86) * bell((s - 0.42) / 0.14))
          }
          const tRear = 0.16 + .18*bell(u/.14) + 0.48 * fade((u - 0.30) / 0.36) * (1 - 0.36 * bell((u - 0.72) / 0.18))
          mark(x, y, z, front, kind, tRear)
        })
      }
    }
  }
}
