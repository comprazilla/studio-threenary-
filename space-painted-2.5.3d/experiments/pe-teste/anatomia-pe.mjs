// Fonte única de verdade anatômica do pé direito feminino (~EU 37, 236 mm, zero imagem de referência)
// Convenção:
//   Y = 0 na sola apoiada no chão (calcanhar e antepé tocam Y = 0; canela sobe até Y = 142)
//   +Z = frente / dedos (calcanhar em Z = -52, eixo do tornozelo em Z = 0, ponta do dedão em Z ≈ +184)
//   +X = lado medial (dedão / arco interno elevado) | -X = lado lateral (mindinho)
import { vAdd, vNorm, vCross, vScale, rotAxis } from './paleta-pe.mjs'

const DEG = Math.PI / 180

// Constrói base ortonormal local { origin, dir, med, up } para cada dedo do pé:
//   dir -> aponta para frente (+Z) seguindo o leque e a leve curvatura de repouso
//   med -> aponta para o lado medial (+X)
//   up  -> aponta para cima / dorso (+Y) — unhas ficam em +up, polpas em -up!
function buildToeFrame(origin, yawDeg, pitchDeg, rollDeg = 0) {
  const yaw = yawDeg * DEG
  const pitch = pitchDeg * DEG
  // Yaw negativo abre para -X (dedos laterais), positivo inclina para +X
  let dir = vNorm([Math.sin(yaw), 0, Math.cos(yaw)])
  dir = vNorm([dir[0] * Math.cos(pitch), Math.sin(pitch), dir[2] * Math.cos(pitch)])
  let med = vNorm(vCross([0, 1, 0], dir))
  if (med[0] < 0) med = vScale(med, -1)
  if (Math.abs(rollDeg) > 1e-4) med = vNorm(rotAxis(med, dir, rollDeg * DEG))
  let up = vNorm(vCross(dir, med))
  if (up[1] < 0) up = vScale(up, -1)
  return { origin, dir, med, up }
}

function makeToe(id, label, frame, segs, widths, depths, restCurlDeg, nail, opts = {}) {
  const { origin } = frame
  let curDir = frame.dir
  let curUp = frame.up
  const med = frame.med
  const joints = [origin]
  const dirs = []
  const ups = []
  let cur = origin
  for (let i = 0; i < segs.length; i++) {
    // Curl positivo dobra a ponta PARA BAIXO (-up, em direção à sola)
    const a = (restCurlDeg[i] || 0) * DEG
    curDir = vNorm(rotAxis(curDir, med, a))
    curUp = vNorm(rotAxis(curUp, med, a))
    dirs.push(curDir)
    ups.push(curUp)
    cur = vAdd(cur, vScale(curDir, segs[i]))
    joints.push(cur)
  }
  return {
    id,
    label,
    isBig: Boolean(opts.isBig),
    frame,
    med,
    segs,
    widths, // meias-larguras [raiz, PIP, DIP, ponta]
    depths, // meias-alturas dorsal/plantar
    joints, // [j0, j1, j2, tip]
    dirs,
    ups,
    totalLen: segs.reduce((a, b) => a + b, 0),
    nail,
    yawDeg: opts.yawDeg || 0,
  }
}

// 5 dedos femininos em curva egípcia suave (encaixe profundo e contínuo no antepé)
export const TOES = [
  makeToe(
    'big',
    'Dedão',
    buildToeFrame([22.4, 10.4, 131.5], -1.2, -4.5, 0.8),
    [23.5, 22.0], // hálux tem 2 falanges (ponta em Z ≈ 177)
    [10.4, 9.6, 8.8], // ~20.8mm na base -> ~17.6mm na ponta (elegante e proporcional!)
    [9.6, 8.2, 7.0],
    [-3.2, 2.5], // nivela suavemente a polpa após acompanhar a descida do dorso
    { len: 9.4, halfW: 5.0, tipOff: 0.65 },
    { isBig: true, yawDeg: -1.2 },
  ),
  makeToe(
    'second',
    '2º dedo',
    buildToeFrame([5.2, 10.0, 134.5], -1.4, -4.8, 0.0),
    [20.0, 11.2, 9.8],
    [7.2, 6.3, 5.5, 4.9],
    [7.8, 6.4, 5.5, 4.7],
    [3.6, 10.5, 5.5],
    { len: 6.4, halfW: 3.3, tipOff: 0.55 },
    { yawDeg: -1.4 },
  ),
  makeToe(
    'third',
    '3º dedo',
    buildToeFrame([-8.6, 9.4, 131.5], -3.2, -5.6, -1.6),
    [18.2, 10.0, 8.8],
    [6.7, 5.9, 5.1, 4.5],
    [7.3, 6.0, 5.1, 4.3],
    [4.4, 11.5, 6.0],
    { len: 5.8, halfW: 3.0, tipOff: 0.55 },
    { yawDeg: -3.2 },
  ),
  makeToe(
    'fourth',
    '4º dedo',
    buildToeFrame([-20.6, 8.8, 125.0], -5.6, -6.2, -3.6),
    [16.2, 8.8, 7.6],
    [6.2, 5.4, 4.7, 4.1],
    [6.6, 5.4, 4.7, 4.0],
    [5.0, 12.5, 6.5],
    { len: 5.2, halfW: 2.7, tipOff: 0.5 },
    { yawDeg: -5.6 },
  ),
  makeToe(
    'fifth',
    'Mindinho',
    buildToeFrame([-31.2, 8.0, 116.5], -8.8, -6.8, -6.8),
    [13.8, 7.6, 6.4],
    [5.6, 4.8, 4.2, 3.6],
    [6.0, 4.9, 4.1, 3.5],
    [5.6, 13.5, 7.0],
    { len: 4.3, halfW: 2.3, tipOff: 0.48 },
    { yawDeg: -8.8 },
  ),
]

export const ANKLE_PIVOT = [0.0, 58.0, 0.0]
export const BALL_PIVOT = [0.0, 10.2, 124.0]

// Metadados enxutos enviados para o rig LBS em tempo real
export const FOOT_META = {
  ankle: ANKLE_PIVOT,
  ball: BALL_PIVOT,
  toes: TOES.map(t => ({
    id: t.id,
    label: t.label,
    isBig: t.isBig,
    joints: t.joints,
    med: t.med,
    up: t.frame.up,
    dir: t.frame.dir,
    yawDeg: t.yawDeg,
    totalLen: t.totalLen,
  })),
}
