// Fonte única de verdade anatômica da mão direita (em milímetros, sem imagem de referência)
// Convenção:
//   Y = 0 na dobra do punho (antebraço vai até -56, pontas dos dedos até ~192)
//   +Z = face palmar (frente)  |  -Z = dorso da mão (costas)
//   +X = lado radial (polegar) |  -X = lado ulnar (mindinho)
import { vAdd, vSub, vDot, vNorm, vCross, vScale, rotAxis } from './paleta-mao.mjs'

const DEG = Math.PI / 180

// Arco transversal suave do metacarpo (palma levemente em concha)
export function palmArchZ(x) {
  const t = x / 38
  return -3.2 * t * t
}

// Constrói base ortonormal local { o, dir, rad, palm } para um dedo a partir de ângulos naturais
// rad aponta para +X (polegar), palm aponta para +Z (face palmar), dir aponta para a ponta do dedo
function buildFingerFrame(origin, splayDeg, pitchDeg, rollDeg = 0) {
  const splay = splayDeg * DEG
  const pitch = pitchDeg * DEG
  // Splay negativo inclina para +X (indicador); positivo inclina para -X (anelar/mindinho)
  let dir = vNorm([-Math.sin(splay), Math.cos(splay), 0])
  dir = vNorm([dir[0], dir[1] * Math.cos(pitch), Math.sin(pitch)])
  let rad = vNorm(vCross(dir, [0, 0, -1]))
  if (rad[0] < 0) rad = vScale(rad, -1)
  if (Math.abs(rollDeg) > 1e-4) rad = vNorm(rotAxis(rad, dir, rollDeg * DEG))
  let palm = vNorm(vCross(rad, dir))
  // Garante que `palm` aponte em direção a +Z (palma) no repouso
  if (palm[2] < 0) palm = vScale(palm, -1)
  return { origin, dir, rad, palm }
}

// Constrói a cadeia 3D exata de um dedo com leve curvatura de repouso (anatomia relaxada viva)
function makeDigit(id, label, frame, segs, widths, depths, restCurlDeg, nail, opts = {}) {
  const { origin } = frame
  let curDir = frame.dir
  let curPalm = frame.palm
  const rad = frame.rad
  const joints = [origin]
  const dirs = []
  const palms = []
  let cur = origin
  for (let i = 0; i < segs.length; i++) {
    const a = (restCurlDeg[i] || 0) * DEG
    curDir = vNorm(rotAxis(curDir, rad, a))
    curPalm = vNorm(rotAxis(curPalm, rad, a))
    dirs.push(curDir)
    palms.push(curPalm)
    cur = vAdd(cur, vScale(curDir, segs[i]))
    joints.push(cur)
  }
  return {
    id,
    label,
    isThumb: Boolean(opts.isThumb),
    frame,
    rad,
    segs,
    widths, // meias-larguras em cada nó [raiz, PIP/MCP, DIP/IP, ponta]
    depths, // meias-espessuras dorsal/palmar em cada nó
    joints, // [j0, j1, j2, tip]
    dirs,
    palms,
    totalLen: segs.reduce((a, b) => a + b, 0),
    nail,
    splayDeg: opts.splayDeg || 0,
    flexAxis: rad,
    webLeft: opts.webLeft ?? null,
    webRight: opts.webRight ?? null,
  }
}

// Polegar em oposição anatômica real (CMC sai fundo da eminência tenar, inclinado +X e +Z e pronado!)
function buildThumb() {
  const cmc = [21.5, 25.5, 4.0]
  // Direção inicial saindo da tenar para cima-fora-frente
  const dir0 = vNorm([0.62, 0.72, 0.31])
  // Polpa do polegar (+palm) aponta PARA DENTRO e levemente para frente (em oposição aos dedos!)
  // -> a unha (-palm) aponta naturalmente para FORA e para o DORSO, exatamente como uma mão direita real!
  const targetPalm = vNorm([-0.74, -0.10, 0.66])
  const dDot = vDot(targetPalm, dir0)
  const palm = vNorm(vSub(targetPalm, vScale(dir0, dDot)))
  // Identidade universal: cross(dir, palm) garante que rotação +a em torno de `rad` dobre `dir` para `+palm`!
  const rad = vNorm(vCross(dir0, palm))

  return makeDigit(
    'thumb',
    'Polegar',
    { origin: cmc, dir: dir0, rad, palm },
    [34.0, 29.0, 24.5],         // metacarpo, falange proximal, falange distal
    [13.4, 10.6, 9.2, 8.0],     // largura generosa na base tenar -> colher suave na ponta
    [12.0, 9.6, 8.1, 6.7],      // profundidade arredondada
    [0, 6, 8],                  // leve curva orgânica
    { len: 13.8, halfW: 6.5, tipOff: 0.7 },
    { isThumb: true, splayDeg: -38 },
  )
}

// Quatro dedos longos com proporção áurea real, arco MCP natural e leve leque orgânico
export const DIGITS = [
  buildThumb(),
  makeDigit(
    'index',
    'Indicador',
    buildFingerFrame([24.8, 88.5, palmArchZ(24.8) + 0.4], -5.2, 3.0, -3.5),
    [41.5, 24.5, 20.5],
    [9.4, 8.2, 7.2, 6.1],
    [9.2, 7.8, 6.7, 5.4],
    [3, 7, 5],
    { len: 12.6, halfW: 4.85, tipOff: 0.65 },
    { splayDeg: -5.2 },
  ),
  makeDigit(
    'middle',
    'Médio',
    buildFingerFrame([6.0, 93.2, palmArchZ(6.0) + 0.1], -0.4, 2.0, 0.0),
    [46.5, 28.0, 22.0],
    [9.8, 8.6, 7.5, 6.3],
    [9.5, 8.2, 7.0, 5.6],
    [2, 8, 5],
    { len: 13.4, halfW: 5.15, tipOff: 0.65 },
    { splayDeg: -0.4 },
  ),
  makeDigit(
    'ring',
    'Anelar',
    buildFingerFrame([-13.0, 89.2, palmArchZ(-13.0) + 0.3], 4.2, 3.2, 2.8),
    [43.0, 26.0, 21.0],
    [9.1, 8.0, 6.9, 5.8],
    [9.0, 7.7, 6.6, 5.3],
    [4, 9, 6],
    { len: 12.8, halfW: 4.75, tipOff: 0.65 },
    { splayDeg: 4.2 },
  ),
  makeDigit(
    'pinky',
    'Mindinho',
    buildFingerFrame([-30.0, 80.2, palmArchZ(-30.0) + 1.0], 9.0, 5.0, 6.5),
    [32.5, 19.5, 18.0],
    [7.9, 6.9, 6.0, 5.0],
    [7.8, 6.7, 5.8, 4.7],
    [5, 10, 6],
    { len: 10.6, halfW: 3.95, tipOff: 0.6 },
    { splayDeg: 9.0 },
  ),
]

export const WRIST_PIVOT = [0.0, -2.0, -1.0]

// Metadados enxutos enviados para o rig em tempo real no navegador (zero alocação extra)
export const HAND_META = {
  wrist: WRIST_PIVOT,
  digits: DIGITS.map(d => ({
    id: d.id,
    label: d.label,
    isThumb: d.isThumb,
    joints: d.joints,
    rad: d.rad,
    palm: d.frame.palm,
    dir: d.frame.dir,
    splayDeg: d.splayDeg,
    totalLen: d.totalLen,
  })),
}
