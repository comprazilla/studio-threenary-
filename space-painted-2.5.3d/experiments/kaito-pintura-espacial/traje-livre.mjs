import {skin} from './paleta.mjs'
// Kaito — corpo masculino atletico em pintura espacial (gotas Catmull-Rom).
// Coordenadas da guia (1024 x 1536, cx = 512, sola = 1458).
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
// Duas passadas para cada vinco, uma de sombra e outra de luz.
function fold(d, width) {
 return .10*bell((d+width)/width)-.12*bell(d/width)
}
const raglan = [[350,46],[376,63],[407,105],[443,130],[469,139],[497,126],[532,101],[618,88],[692,88],[780,94]]
export function paintBody(dot){
 const pitch=1
 function mark(x,y,z,front,kind,tRear,u,edge,s,axis=512,leg=false){
  const a=Math.abs(x-512), limb=s!==undefined
  const side=limb ? Math.abs(2*s-1):bell((u-.5)/.132)
  const rim=limb ? bell((side-.955)/.071) : bell((u-.478)/.038)
  const sun=bell((x-439)/96)
  const neck=-7-28*tRear-8*side+6*rim+8*(x-512)/70
     -19*bell((y-318)/23)-30*front*bell((x-497)/32)*bell((y-335)/40)+8*front*bell((y-365)/24)
     -8*bell((a-23+.36*(y-346))/8)*bell((y-351)/31)
  let c
  if(kind===0){
    const occlusion = limb
      ? .30*bell(edge/12)+.18*bell((y-604+27*(s-.42))/12)*bell((s-.4)/.34)
      : .38*bell((y-306)/39)+.10*bell((a-23+.36*(y-346))/8)*bell((y-351)/31)
        +.15*bell((y-382)/13)*bell(a/9)+.07*bell(edge/4)
    const muscle = limb ? .16*bell((s-.61)/.29)*bell((y-576)/30)+.17*bell((s-.61)/.34)*bell((y-666)/52) : .12*bell((a-33)/13)
    const shadow=.02+.57*tRear+.29*side**3+occlusion-.13*rim-muscle*front
    c=skin(limb ? 9-98*shadow : neck)

  } else if(kind===1){
    let light=1.02-.44*tRear+.085*sun-.34*side**3+.24*rim
    let seam=0
    if(limb){
      light+=.26*bell((s-.71)/.28)*bell((y-433)/59)-.32*bell(s/.37)
      light+=fold(edge+13,1.4)+fold(edge+18,1.3)-.13*bell(edge/6)
      light+=fold(edge+39-19*s,6)*bell((s-.32)/.33)
    } else {
      const chest=bell((a-62)/49)*bell((y-477)/53)
      const waist=bell((y-654)/109)
      const underarm=bell((a-123)/31)*bell((y-518)/56)
      const panel=a-interpolate(raglan,y)[0]
      seam=bell(panel/2.05)*fade((edge-11)/7)
      light+=front*(.28*chest-.19*bell((y-521+.002*(a-50)**2)/16)
             +.11*bell((y-559-.0027*a*a)/17)*bell(a/83)
             -.10*bell(a/16)*bell((y-460)/62))
      light+=(1-front)*(.23*bell((a-73)/52)*bell((y-440)/72)-.17*bell(a/17))
      light-=.32*underarm+.13*waist+.10*bell(panel/5)
      light+=fold(edge-14,1.6)-.11*bell(edge/4)+.09*bell((edge-8)/6)
      light+=fold(y-756+11*(a/121)**2,1.7)
      light+=waist*(fold(y-678+.38*a,12)+fold(y-709+.18*a,10)+fold(y-730-.19*a,9)*bell((a-98)/34))
    }
    c=mix3([78,78,85].map(v=>v*light),[144,52,57],seam*.81)
  } else {
    let light=1.04-.43*tRear+.065*sun-.28*side**3+.30*rim
    light-=.27*bell((y-770)/12)+.22*bell(a/24)
    if(limb){
      light+=.19*bell((s-.63)/.29)*bell((y-937)/119)
      light+=.26*bell((s-.56)/.21)*bell((y-1062)/27)*front
      light+=fold(y-1088-24*s,10)+fold(y-1317+12*s,6)+fold(y-1294-11*s,5)
      light+=fold(y-838+.24*a,7)*bell(a/49)
      light+=.12*bell((s-.94)/.025)-.09*bell((s-.91)/.017)
    }
    c=[42*light,44*light,54*light]
  }
  // Base contínua sob o traje, sem costuras nem vincos.
  const sleeve=limb&&!leg
  const shrink=fade((y-335)/66)*(limb?.095:.05)*(sleeve?1-fade((y-480)/60):1)
  const l=5-42*tRear-20*side**3+6*rim-13*bell((y-317)/33)
  const baseColor=kind===0?c:skin(!limb?mix(neck,l,fade((y-365)/68)):l)
  const bx=x-(x-axis)*shrink,bz=z*(1-shrink)
  dot(bx,y,bz,...baseColor,pitch,'base')
  // O primeiro recorte mantém cores, bordas e profundidade próprias.
  dot(x,y,z,...c,pitch,pieces[kind])

  // Segunda passada sobre a base. As margens da gola e das mangas
  // atravessam o limite original para que o novo corte seja independente.
  const border=sleeve?edge+8:edge+6*front-3
  if((sleeve&&border>0)||(!limb&&border<0))return
  const hem=y-774+10*(a/127)**2
  const shirt=sleeve||hem<0
  const cuff=sleeve?-border:Math.min(border,-hem)
  const ridge=shirt?bell((cuff-3)/2.8):0
  const drape=shirt?bell((y-717+.16*a)/13)+.5*bell((y-678-.18*a)/10):bell((y-1089-17*(s??0))/9)
  const loose=(shirt?2.1:1.1)+1.3*ridge+1.15*drape
  const px=x+(x-axis)*loose/(limb?45:120)
  const pz=z+loose*(z+7)/(limb?38:62)
  let rgb
  if(shirt){
    const seam=limb?0:bell((a-interpolate(raglan,y)[0]+3)/1.8)*fade((border-12)/6)
    const edgeShade=1-.18*bell(cuff/2)+.08*ridge-.2*bell((cuff-12)/1.6)
    const value=(kind===1?(c[0]+2*c[1]+c[2])/316:1-.43*tRear-.21*side)
       *edgeShade*(1+.07*drape)+.012*Math.sin(x*2.6+y*1.7)
    rgb=mix3([81,83,91].map(v=>v*value),[153,57,59],seam*.88)
  }else{
    const light=(c[1]/44)*(1-.26*bell(hem/9)+.07*drape)
    rgb=[42*light,45*light,55*light]
  }
  dot(px,y,pz,...rgb,pitch,shirt?'nova_camisa':'nova_calca')
  // Dobra a borda para dentro, fechando a espessura da peça.
  if(shirt&&cuff<1.05)for(let i=1;i<=4;i++)
    dot(mix(px,bx,i/4),y,mix(pz,bz,i/4),...rgb.map(v=>v*.73),pitch,'nova_camisa')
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
        const vNeck = mix(347+11*bell(a/56), 399-.32*a-.0068*a*a,front)
        const isNeck = y < vNeck
        const kind = isNeck ? 0 : y < 771-12*(a/w)**2 ? 1 : 2
        const glute = bell((y - 742) / 48)
        z+=front*(.9*bell((y-760+11*(a/w)**2)/5)-1.3*bell((y-711+a*.26)/7)*bell((a-78)/32))
        z += glute * (1 - front) * (7 * bell(a / 18) - 2 * bell((a - 54) / 38))
        z += front * bell((y - 478) / 38) * (4.5 * bell((a - 56) / 30) - 1.5 * bell(a / 14))
        const tRear = 0.16 + 0.48 * fade((u - 0.28) / 0.35) * (1 - 0.42 * bell((u - 0.76) / 0.18)) + 0.18 * glute * bell(a / 12)
        mark(x, y, z, front, kind, tRear,u,y-vNeck)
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
          mark(x, y, z, front, kind, tRear,u,y-517-35*(x<512?s:1-s),x<512?1-s:s,(inner+outer)/2,leg)
        })
      }
    }
  }
}
