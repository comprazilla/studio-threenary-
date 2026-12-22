// Rig unificado zero-alocação (Corpo + Rosto + 2 Mãos com 5 dedos/3 falanges + 2 Pés descalços com dedos)
// 100% independente, composto na ordem exata: dedos -> punho/cotovelo -> ombro -> tronco | olhos/boca/cílios -> cabeça.
import * as T from 'three'
import { RIG_META, mix } from './math-core.mjs'

const DEG = Math.PI / 180
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const bell = t => Math.exp(-t * t)

const _v = new T.Vector3()
const _v2 = new T.Vector3()
const _axis = new T.Vector3()
const _q = new T.Quaternion()
const _e = new T.Euler(0, 0, 0, 'YXZ')
const _tPos = new T.Matrix4()
const _tNeg = new T.Matrix4()
const _mRot = new T.Matrix4()

const _mHead = new T.Matrix4()
const _mJaw = new T.Matrix4()
const _mTorso = new T.Matrix4()
const _mShL = new T.Matrix4(), _mShR = new T.Matrix4()
const _mElL = new T.Matrix4(), _mElR = new T.Matrix4()
const _mHipL = new T.Matrix4(), _mHipR = new T.Matrix4()
const _mKnL = new T.Matrix4(), _mKnR = new T.Matrix4()
const _mAnkL = new T.Matrix4(), _mAnkR = new T.Matrix4()
const _mToeL = new T.Matrix4(), _mToeR = new T.Matrix4()

function makePivotMat(out, px, py, pz, q) {
  _tPos.makeTranslation(px, py, pz)
  _tNeg.makeTranslation(-px, -py, -pz)
  _mRot.makeRotationFromQuaternion(q)
  out.copy(_tPos).multiply(_mRot).multiply(_tNeg)
}

function makeAxisPivotMat(out, pivot, axis, angleRad) {
  _axis.set(axis[0], axis[1], axis[2]).normalize()
  _q.setFromAxisAngle(_axis, angleRad)
  makePivotMat(out, pivot[0], pivot[1], pivot[2], _q)
}

export const DEFAULT_POSE = {
  // Corpo & Pés
  torsoYaw: 0, torsoPitch: 0,
  shoulder: 0, elbow: 0, walk: 0,
  ankle: 0, toeBend: 0,
  // Rosto
  yaw: 0, pitch: 0, jaw: 0, smile: 0,
  blinkL: 0, blinkR: 0, brow: 0, lookX: 0, lookY: 0,
  // Mãos (0..1 flexão; spread -0.4..1)
  spread: 0.15, thumb: 0.12, index: 0.14, middle: 0.18, ring: 0.24, pinky: 0.28,
}

export const BODY_PRESETS = {
  apose:      { torsoYaw: 0, torsoPitch: 0, shoulder: 0,   elbow: 0,   walk: 0,    ankle: 0,   toeBend: 0 },
  andar:      { torsoYaw: 8, torsoPitch: 4, shoulder: -14, elbow: 22,  walk: 1.0,  ankle: -8,  toeBend: 18 },
  acenar:     { torsoYaw: -8, torsoPitch: 0, shoulder: 52, elbow: 58,  walk: 0,    ankle: 0,   toeBend: 0 },
  cima:       { torsoYaw: 0, torsoPitch: -4, shoulder: 82, elbow: 8,   walk: 0,    ankle: 0,   toeBend: 0 },
  baixo:      { torsoYaw: 0, torsoPitch: 2,  shoulder: -28, elbow: 12, walk: 0,    ankle: 0,   toeBend: 0 },
  meiaponta:  { torsoYaw: 0, torsoPitch: -2, shoulder: 12, elbow: 10,  walk: 0,    ankle: 26,  toeBend: -26 },
}

export const FACE_PRESETS = {
  neutra:   { yaw:   0, pitch:  0, jaw: 0.00, smile: 0.00, blinkL: 0.00, blinkR: 0.00, brow:  0.00, lookX:  0.00, lookY:  0.00 },
  sorriso:  { yaw:  -6, pitch:  2, jaw: 0.16, smile: 0.96, blinkL: 0.10, blinkR: 0.10, brow:  0.22, lookX:  0.06, lookY:  0.00 },
  wink:     { yaw:  -9, pitch:  3, jaw: 0.22, smile: 0.95, blinkL: 0.00, blinkR: 1.00, brow:  0.28, lookX: -0.04, lookY:  0.00 },
  falar:    { yaw:   5, pitch: -2, jaw: 0.72, smile: 0.22, blinkL: 0.00, blinkR: 0.00, brow:  0.14, lookX:  0.00, lookY:  0.04 },
  surpresa: { yaw:   0, pitch: -4, jaw: 0.68, smile: 0.00, blinkL: 0.00, blinkR: 0.00, brow:  0.95, lookX:  0.00, lookY:  0.06 },
  seria:    { yaw:   8, pitch:  4, jaw: 0.00, smile: -0.22, blinkL: 0.30, blinkR: 0.30, brow: -0.92, lookX: -0.14, lookY: -0.04 },
  piscar:   { yaw:  -4, pitch:  2, jaw: 0.00, smile: 0.50, blinkL: 1.00, blinkR: 1.00, brow:  0.12, lookX:  0.00, lookY:  0.00 },
}

export const HAND_PRESETS = {
  relaxada: { spread:  0.15, thumb: 0.12, index: 0.14, middle: 0.18, ring: 0.24, pinky: 0.28 },
  aberta:   { spread:  0.85, thumb: 0.00, index: 0.00, middle: 0.00, ring: 0.00, pinky: 0.00 },
  punho:    { spread: -0.25, thumb: 0.85, index: 1.00, middle: 1.00, ring: 1.00, pinky: 1.00 },
  paz:      { spread:  0.65, thumb: 0.82, index: 0.00, middle: 0.00, ring: 0.96, pinky: 0.96 },
  pinca:    { spread:  0.05, thumb: 0.68, index: 0.72, middle: 0.18, ring: 0.20, pinky: 0.22 },
  apontar:  { spread:  0.05, thumb: 0.80, index: 0.00, middle: 0.98, ring: 0.98, pinky: 0.98 },
}

const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky']
const FINGER_ID = { thumb: 0, index: 1, middle: 2, ring: 3, pinky: 4 }
const FINGER_SPREAD_DIR = { thumb: 1.0, index: 0.55, middle: 0.0, ring: -0.45, pinky: -0.95 }

// Curva real do topo da pálpebra anime para acoplar flap e cílios sem linha dupla nem asa solta!
const EYE_TOP_L = [1458.5, 1464.0, 1466.5, 1466.2, 1463.8, 1459.4, 1453.6]
const EYE_DROP_PTS = [3.2, 10.2, 15.8, 18.8, 18.4, 14.5, 9.2]

export function bindFullRig(parts, meta) {
  const handMeta = meta.hands
  const headPivot = RIG_META.headPivot
  const jawPivot = RIG_META.jawPivot
  const eyeL = RIG_META.eyeLeft
  const eyeR = RIG_META.eyeRight
  const mouthY = RIG_META.mouthY
  const lipHalfW = RIG_META.lipHalfW

  // Matrizes pré-alocadas de falanges (2 mãos × 5 dedos × 3 articulações)
  const fMats = {
    L: FINGER_NAMES.map(() => [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()]),
    R: FINGER_NAMES.map(() => [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()]),
  }

  const partNames = [
    'pele', 'top', 'shorts',
    'maoL', 'unhasMaoL', 'maoR', 'unhasMaoR',
    'peL', 'unhasPeL', 'peR', 'unhasPeR',
    'sobrancelhas', 'sclera', 'olhos', 'pupila', 'brilho',
    'palpebraL', 'palpebraR', 'ciliosL', 'ciliosR',
    'boca', 'labios',
  ]

  const entries = []
  for (const name of partNames) {
    const obj = parts[name]
    if (!obj) continue
    const pos = obj.geometry.attributes.position
    const count = pos.count
    const rest = new Float32Array(pos.array)

    const isHand = name === 'maoL' || name === 'unhasMaoL' || name === 'maoR' || name === 'unhasMaoR'
    const isFoot = name === 'peL' || name === 'unhasPeL' || name === 'peR' || name === 'unhasPeR'
    const isEyeBall = name === 'olhos' || name === 'pupila' || name === 'brilho'
    const isFlap = name === 'palpebraL' || name === 'palpebraR'
    const isLash = name === 'ciliosL' || name === 'ciliosR'
    const isFacePart = isEyeBall || isFlap || isLash || name === 'sclera' || name === 'sobrancelhas' || name === 'boca' || name === 'labios'

    const data = {
      name, pos, rest, count, isHand, isFoot, isEyeBall, isFlap, isLash, isFacePart,
      side: (name.endsWith('L')) ? 'L' : (name.endsWith('R')) ? 'R' : '',
    }

    if (isHand) {
      const hInfo = handMeta[data.side]
      const fIdx = new Int8Array(count).fill(-1)
      const wMcp = new Float32Array(count)
      const wPip = new Float32Array(count)
      const wDip = new Float32Array(count)
      const pax = hInfo.palmAxisX, pay = hInfo.palmAxisY, paz = hInfo.palmAxisZ
      const wr = hInfo.wrist

      for (let i = 0; i < count; i++) {
        const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]
        const dx = px - wr[0], dy = py - wr[1], dz = pz - wr[2]
        const lx = dx * pax[0] + dy * pax[1] + dz * pax[2]
        const ly = dx * pay[0] + dy * pay[1] + dz * pay[2]

        // Classifica dedo por faixas locais exatas (zero distorção de palma ao fechar punho/paz/pinça!)
        if (lx > 18.0 && ly > 18.0 && ly < 82.0) {
          const f = hInfo.fingers.thumb
          const ex = px - f.mcp[0], ey = py - f.mcp[1], ez = pz - f.mcp[2]
          const fx = f.dip[0] - f.mcp[0], fy = f.dip[1] - f.mcp[1], fz = f.dip[2] - f.mcp[2]
          const fl = Math.hypot(fx, fy, fz) || 1
          const sM = (ex * fx + ey * fy + ez * fz) / fl
          const sP = ((px - f.pip[0]) * fx + (py - f.pip[1]) * fy + (pz - f.pip[2]) * fz) / fl
          const sD = ((px - f.dip[0]) * fx + (py - f.dip[1]) * fy + (pz - f.dip[2]) * fz) / fl
          if (sM > -6.0) {
            fIdx[i] = 0
            wMcp[i] = smooth(-6.0, 5.0, sM)
            wPip[i] = smooth(-5.0, 4.0, sP)
            wDip[i] = smooth(-4.0, 4.0, sD)
          }
        } else if (ly > 70.0) {
          const best = lx > 12.5 ? 1 : lx > -4.2 ? 2 : lx > -21.0 ? 3 : 4
          const f = hInfo.fingers[FINGER_NAMES[best]]
          const fx = f.dip[0] - f.mcp[0], fy = f.dip[1] - f.mcp[1], fz = f.dip[2] - f.mcp[2]
          const fl = Math.hypot(fx, fy, fz) || 1
          const sM = ((px - f.mcp[0]) * fx + (py - f.mcp[1]) * fy + (pz - f.mcp[2]) * fz) / fl
          const sP = ((px - f.pip[0]) * fx + (py - f.pip[1]) * fy + (pz - f.pip[2]) * fz) / fl
          const sD = ((px - f.dip[0]) * fx + (py - f.dip[1]) * fy + (pz - f.dip[2]) * fz) / fl
          fIdx[i] = best
          wMcp[i] = smooth(-6.0, 5.0, sM)
          wPip[i] = smooth(-5.0, 4.0, sP)
          wDip[i] = smooth(-4.0, 4.0, sD)
        }
      }
      data.fIdx = fIdx; data.wMcp = wMcp; data.wPip = wPip; data.wDip = wDip
    } else if (isFoot) {
      const wToe = new Float32Array(count)
      const wAnk = new Float32Array(count)
      for (let i = 0; i < count; i++) {
        const py = rest[3 * i + 1], pz = rest[3 * i + 2]
        wToe[i] = smooth(84.0, 108.0, pz)
        wAnk[i] = 1 - smooth(56.0, 132.0, py)
      }
      data.wToe = wToe
      data.wAnk = wAnk
    } else if (isFacePart) {
      const wJaw = new Float32Array(count)
      const wCorner = new Float32Array(count)
      const cornerSign = new Float32Array(count)
      const wUpperLid = new Float32Array(count)
      const flapAnchorY = isFlap ? new Float32Array(count) : null
      const eyeSide = new Int8Array(count)

      for (let i = 0; i < count; i++) {
        const px = rest[3 * i], py = rest[3 * i + 1]
        eyeSide[i] = name.endsWith('L') ? -1 : name.endsWith('R') ? 1 : (px < 0 ? -1 : 1)
        if (isFlap) {
          const ax = Math.abs(px)
          const uOut = clamp((ax - 17.2) / 34.0, 0, 1)
          const seg = uOut * (EYE_TOP_L.length - 1)
          const i0 = Math.min(EYE_TOP_L.length - 2, Math.floor(seg))
          const f = seg - i0
          const rev = EYE_TOP_L[EYE_TOP_L.length - 1 - i0] + (EYE_TOP_L[EYE_TOP_L.length - 2 - i0] - EYE_TOP_L[EYE_TOP_L.length - 1 - i0]) * f
          flapAnchorY[i] = rev + 1.2
          continue
        }
        if (isLash) {
          const ax = Math.abs(px)
          const uOut = clamp((ax - 17.2) / 34.0, 0, 1)
          const seg = uOut * (EYE_DROP_PTS.length - 1)
          const i0 = Math.min(EYE_DROP_PTS.length - 2, Math.floor(seg))
          const f = seg - i0
          const baseDrop = EYE_DROP_PTS[i0] + (EYE_DROP_PTS[i0 + 1] - EYE_DROP_PTS[i0]) * f
          const wingBlend = smooth(47.2, 56.5, ax)
          wUpperLid[i] = (baseDrop * (1 - wingBlend) + 9.8 * wingBlend) / 18.8
          continue
        }
        if (name === 'labios') {
          const ax = Math.abs(px)
          const u = clamp(ax / lipHalfW, 0, 1)
          const seam = mouthY + 1.35 * Math.pow(u, 1.8)
          if (py < seam - 0.02) {
            const cornerHold = smooth(10.0, lipHalfW - 0.3, ax) * smooth(seam - 4.5, seam, py)
            wJaw[i] = clamp(1.0 - cornerHold, 0, 1)
          }
          const dxC = (ax - (lipHalfW - 1.4)) / 12.0
          const dyC = (py - mouthY) / 10.5
          wCorner[i] = bell(Math.hypot(dxC, dyC))
          cornerSign[i] = clamp(px / 5.5, -1, 1)
        }
      }
      data.wJaw = wJaw; data.wCorner = wCorner; data.cornerSign = cornerSign
      data.wUpperLid = wUpperLid; data.flapAnchorY = flapAnchorY; data.eyeSide = eyeSide
    } else {
      // Malha corporal ('pele', 'top', 'shorts'): pesos suaves de cabeça, mandíbula, tronco, braços e pernas!
      const wHead = new Float32Array(count)
      const wJaw = new Float32Array(count)
      const wCorner = new Float32Array(count)
      const cornerSign = new Float32Array(count)
      const wTorso = new Float32Array(count)
      const wShL = new Float32Array(count), wShR = new Float32Array(count)
      const wElL = new Float32Array(count), wElR = new Float32Array(count)
      const wHipL = new Float32Array(count), wHipR = new Float32Array(count)
      const wKnL = new Float32Array(count), wKnR = new Float32Array(count)
      const wAnkL = new Float32Array(count), wAnkR = new Float32Array(count)

      for (let i = 0; i < count; i++) {
        const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]
        const ax = Math.abs(px)
        wTorso[i] = smooth(920.0, 1100.0, py)

        if (name === 'pele' && py > 1335.0 && ax < 94.0) {
          wHead[i] = smooth(1335.0, 1378.0, py)
          if (py > 1365.0 && pz > 8.0) {
            const inCol = 1 - smooth(12.0, 22.0, ax)
            const yLo = mouthY - 22.0 + 17.5 * inCol
            const yHi = mouthY + 12.5 - 11.5 * inCol
            const yM = 1 - smooth(yLo, yHi, py)
            const zM = smooth(2.0, 42.0, pz)
            const xM = 1 - smooth(30.0, 66.0, ax)
            wJaw[i] = yM * zM * xM * smooth(1355.0, 1376.0, py)
            const dxC = (ax - (lipHalfW - 1.4)) / 12.0
            const dyC = (py - mouthY) / 10.5
            wCorner[i] = smooth(22.0, 56.0, pz) * bell(Math.hypot(dxC, dyC))
            cornerSign[i] = clamp(px / 5.5, -1, 1)
          }
        }

        // Braços esquerdo e direito — usa distância exata aos segmentos do braço + exclusão rigorosa do tronco/quadril!
        // Isso garante peso ZERO nas costelas, cintura e quadril em Braços Cima e Acenar.
        if (name === 'pele' && py > 855.0 && py < 1320.0 && ax > 112.0) {
          const distSeg = (x0, y0, x1, y1) => {
            const dx = x1 - x0, dy = y1 - y0
            const l2 = dx * dx + dy * dy
            const t = clamp(((ax - x0) * dx + (py - y0) * dy) / l2, 0, 1)
            return Math.hypot(ax - (x0 + dx * t), py - (y0 + dy * t))
          }
          // Segmentos do ombro->cotovelo->punho alinhados com corpo-anatomico.mjs
          const dUpper = distSeg(144.0, 1236.0, 232.0, 1084.0)
          const dLower = distSeg(232.0, 1084.0, 320.0, 880.0)
          const dArm = Math.min(dUpper, dLower)

          // Largura aproximada do tronco (alinhada ao TORSO_TABLE!)
          const tHalfW =
            py >= 1240.0 ? mix(134.0, 114.0, smooth(1240.0, 1296.0, py))
            : py >= 1136.0 ? mix(127.0, 134.0, smooth(1136.0, 1240.0, py))
            : py >= 1018.0 ? mix(105.0, 127.0, smooth(1018.0, 1136.0, py))
            : 158.0

          // Classificação sólida do conjunto braço+deltoide (limpeza total sob a axila em Braços Cima!)
          const insideArm = dArm < 52.0 && ax > tHalfW + (py < 1230.0 ? 3.5 : 1.0)
          const insideDeltoid = py > 1238.0 && ax > tHalfW + 1.5 && Math.hypot(ax - 138.0, py - 1244.0) < 46.0
          const isArm = (insideArm || insideDeltoid) ? 1.0 : 0.0

          if (isArm > 0.5) {
            const isForearm = py < 1106.0 && ax > 192.0 ? smooth(1106.0, 1058.0, py) : 0
            if (px < 0) { wShL[i] = 1.0; wElL[i] = isForearm }
            else        { wShR[i] = 1.0; wElR[i] = isForearm }
          }
        }

        // Pernas esquerda e direita + dobra contínua idêntica ao colarinho do tornozelo!
        if (py < 825.0) {
          const legW = 1 - smooth(720.0, 825.0, py)
          const kneeW = 1 - smooth(415.0, 480.0, py)
          const ankW = name === 'pele' ? (1 - smooth(56.0, 132.0, py)) : 0
          if (px < 0) { wHipL[i] = legW; wKnL[i] = kneeW; wAnkL[i] = ankW }
          else        { wHipR[i] = legW; wKnR[i] = kneeW; wAnkR[i] = ankW }
        }
      }
      data.wHead = wHead; data.wJaw = wJaw; data.wCorner = wCorner; data.cornerSign = cornerSign
      data.wTorso = wTorso
      data.wShL = wShL; data.wShR = wShR; data.wElL = wElL; data.wElR = wElR
      data.wHipL = wHipL; data.wHipR = wHipR; data.wKnL = wKnL; data.wKnR = wKnR
      data.wAnkL = wAnkL; data.wAnkR = wAnkR
    }

    entries.push(data)
  }

  return function applyPose(pose) {
    const tYaw = (pose.torsoYaw || 0) * DEG
    const tPitch = (pose.torsoPitch || 0) * DEG
    const shDeg = pose.shoulder || 0
    const elDeg = pose.elbow || 0
    const walk = pose.walk || 0
    const ankDeg = pose.ankle || 0
    const toeDeg = pose.toeBend || 0

    const yawRad = (pose.yaw || 0) * DEG
    const pitchRad = (pose.pitch || 0) * DEG
    const jaw = clamp(pose.jaw || 0, 0, 1)
    const smile = clamp(pose.smile || 0, -0.5, 1)
    const blinkL = clamp(pose.blinkL || 0, 0, 1)
    const blinkR = clamp(pose.blinkR || 0, 0, 1)
    const brow = clamp(pose.brow || 0, -1, 1)
    const lookX = clamp(pose.lookX || 0, -1, 1)
    const lookY = clamp(pose.lookY || 0, -1, 1)
    const spread = pose.spread ?? 0.15

    // Matrizes principais
    _e.set(tPitch, tYaw, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mTorso, RIG_META.waistPivot[0], RIG_META.waistPivot[1], RIG_META.waistPivot[2], _q)

    _e.set(pitchRad, yawRad, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mHead, headPivot[0], headPivot[1], headPivot[2], _q)

    _e.set(jaw * 9.5 * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mJaw, jawPivot[0], jawPivot[1], jawPivot[2], _q)

    // Braços (ombro: positivo sobe lateralmente ao redor do centro exato da articulação do deltoide!)
    _e.set(walk * -22 * DEG, 0, -shDeg * DEG, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mShL, -136.0, 1232.0, -16.0, _q)
    _e.set(walk * 22 * DEG, 0, shDeg * DEG, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mShR,  136.0, 1232.0, -16.0, _q)

    _e.set(-elDeg * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mElL, RIG_META.elbowL[0], RIG_META.elbowL[1], RIG_META.elbowL[2], _q)
    makePivotMat(_mElR, RIG_META.elbowR[0], RIG_META.elbowR[1], RIG_META.elbowR[2], _q)

    // Pernas e pés alinhados ao novo centro esbelto cx = ±74
    _e.set(walk * -26 * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mHipL, RIG_META.hipL[0], RIG_META.hipL[1], RIG_META.hipL[2], _q)
    _e.set(walk * 22 * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mHipR, RIG_META.hipR[0], RIG_META.hipR[1], RIG_META.hipR[2], _q)

    _e.set(Math.max(0, walk) * 28 * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mKnL, -74.0, 446.0, 5.0, _q)
    _e.set(Math.max(0, -walk) * 22 * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mKnR,  74.0, 446.0, 5.0, _q)

    _e.set(ankDeg * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mAnkL, -74.0, 66.0, -22.0, _q)
    makePivotMat(_mAnkR,  74.0, 66.0, -22.0, _q)

    _e.set(toeDeg * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e)
    makePivotMat(_mToeL, -76.0, 14.0, 100.0, _q)
    makePivotMat(_mToeR,  76.0, 14.0, 100.0, _q)

    // Atualiza matrizes das 3 falanges × 5 dedos × 2 mãos (polegar dobra PARA DENTRO sobre a palma!)
    for (const sk of ['L', 'R']) {
      const hInfo = handMeta[sk]
      for (let fi = 0; fi < 5; fi++) {
        const fn = FINGER_NAMES[fi]
        const f = hInfo.fingers[fn]
        const curl = clamp(pose[fn] ?? 0, 0, 1)
        const sAng = FINGER_SPREAD_DIR[fn] * spread * 12 * DEG * (sk === 'L' ? -1 : 1)
        if (fn === 'thumb') {
          // Polegar dobra transversalmente para dentro em direção à base do anelar/palma
          const tAxis = [
            hInfo.palmAxisY[0] * 0.85 - hInfo.palmAxisX[0] * 0.25,
            hInfo.palmAxisY[1] * 0.85 - hInfo.palmAxisX[1] * 0.25,
            hInfo.palmAxisY[2] * 0.85 - hInfo.palmAxisX[2] * 0.25,
          ]
          makeAxisPivotMat(fMats[sk][fi][0], f.mcp, tAxis, curl * 48 * DEG * (sk === 'L' ? -1 : 1))
          makeAxisPivotMat(fMats[sk][fi][1], f.pip, hInfo.palmAxisX, -curl * 38 * DEG)
          makeAxisPivotMat(fMats[sk][fi][2], f.dip, hInfo.palmAxisX, -curl * 32 * DEG)
        } else {
          makeAxisPivotMat(fMats[sk][fi][0], f.mcp, hInfo.palmAxisX, -curl * 78 * DEG)
          makeAxisPivotMat(fMats[sk][fi][1], f.pip, hInfo.palmAxisX, -curl * 84 * DEG)
          makeAxisPivotMat(fMats[sk][fi][2], f.dip, hInfo.palmAxisX, -curl * 54 * DEG)
          if (Math.abs(sAng) > 1e-4) {
            _axis.set(hInfo.palmAxisZ[0], hInfo.palmAxisZ[1], hInfo.palmAxisZ[2]).normalize()
            _q.setFromAxisAngle(_axis, sAng)
            _mRot.makeRotationFromQuaternion(_q)
            _tPos.makeTranslation(f.mcp[0], f.mcp[1], f.mcp[2])
            _tNeg.makeTranslation(-f.mcp[0], -f.mcp[1], -f.mcp[2])
            fMats[sk][fi][0].multiply(_tPos).multiply(_mRot).multiply(_tNeg)
          }
        }
      }
    }

    const gazeDx = lookX * 3.2
    const gazeDy = lookY * 2.2
    const flapScaleL = 0.03 + 1.00 * blinkL
    const flapScaleR = 0.03 + 1.00 * blinkR
    const flapPullZL = -3.4 * (1 - blinkL)
    const flapPullZR = -3.4 * (1 - blinkR)
    const doTorso = Math.abs(tYaw) > 1e-4 || Math.abs(tPitch) > 1e-4
    const doHead = Math.abs(yawRad) > 1e-4 || Math.abs(pitchRad) > 1e-4

    for (const e of entries) {
      const arr = e.pos.array
      const rest = e.rest

      if (e.isHand) {
        const sk = e.side
        const mEl = sk === 'L' ? _mElL : _mElR
        const mSh = sk === 'L' ? _mShL : _mShR
        const mats = fMats[sk]
        for (let i = 0; i < e.count; i++) {
          const idx = 3 * i
          let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]
          const fi = e.fIdx[i]
          if (fi >= 0) {
            const wd = e.wDip[i], wp = e.wPip[i], wm = e.wMcp[i]
            if (wd > 1e-4) {
              _v.set(x, y, z).applyMatrix4(mats[fi][2])
              x += (_v.x - x) * wd; y += (_v.y - y) * wd; z += (_v.z - z) * wd
            }
            if (wp > 1e-4) {
              _v.set(x, y, z).applyMatrix4(mats[fi][1])
              x += (_v.x - x) * wp; y += (_v.y - y) * wp; z += (_v.z - z) * wp
            }
            if (wm > 1e-4) {
              _v.set(x, y, z).applyMatrix4(mats[fi][0])
              x += (_v.x - x) * wm; y += (_v.y - y) * wm; z += (_v.z - z) * wm
            }
          }
          _v.set(x, y, z).applyMatrix4(mEl).applyMatrix4(mSh)
          if (doTorso) _v.applyMatrix4(_mTorso)
          arr[idx] = _v.x; arr[idx + 1] = _v.y; arr[idx + 2] = _v.z
        }
      } else if (e.isFoot) {
        const isL = e.side === 'L'
        const mToe = isL ? _mToeL : _mToeR
        const mAnk = isL ? _mAnkL : _mAnkR
        const mKn = isL ? _mKnL : _mKnR
        const mHip = isL ? _mHipL : _mHipR
        for (let i = 0; i < e.count; i++) {
          const idx = 3 * i
          let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]
          const wt = e.wToe[i]
          if (wt > 1e-4 && Math.abs(toeDeg) > 1e-3) {
            _v.set(x, y, z).applyMatrix4(mToe)
            x += (_v.x - x) * wt; y += (_v.y - y) * wt; z += (_v.z - z) * wt
          }
          const wa = e.wAnk[i]
          if (wa > 1e-4 && Math.abs(ankDeg) > 1e-3) {
            _v.set(x, y, z).applyMatrix4(mAnk)
            x += (_v.x - x) * wa; y += (_v.y - y) * wa; z += (_v.z - z) * wa
          }
          _v.set(x, y, z).applyMatrix4(mKn).applyMatrix4(mHip)
          arr[idx] = _v.x; arr[idx + 1] = _v.y; arr[idx + 2] = _v.z
        }
      } else if (e.isFacePart) {
        const isLeftPart = e.name === 'palpebraL' || e.name === 'ciliosL'
        const myBlink = isLeftPart ? blinkL : blinkR
        for (let i = 0; i < e.count; i++) {
          const idx = 3 * i
          let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]
          if (e.isEyeBall) {
            const gazeAmt = Math.hypot(lookX, lookY)
            if (gazeAmt > 1e-4) {
              const isL = e.eyeSide[i] < 0
              const cx = isL ? eyeL[0] : eyeR[0]
              const cy = isL ? eyeL[1] : eyeR[1]
              const tx = x + gazeDx * 0.72
              const ty = y + gazeDy * 0.54
              const er = Math.hypot((tx - cx) / 14.0, (ty - cy) / 10.2)
              if (er > 1.0) {
                const s = 1.0 / (1.0 + (er - 1.0) * 1.15)
                x = cx + (tx - cx) * s; y = cy + (ty - cy) * s
              } else { x = tx; y = ty }
              z -= 0.45 * Math.min(1, gazeAmt)
            }
          } else if (e.isFlap) {
            const anc = e.flapAnchorY[i]
            y = anc + (y - anc) * (isLeftPart ? flapScaleL : flapScaleR)
            z += isLeftPart ? flapPullZL : flapPullZR
          } else if (e.isLash) {
            const wu = e.wUpperLid[i]
            if (wu > 1e-4 && myBlink > 1e-4) {
              y -= 18.8 * myBlink * wu
              z += 1.0 * Math.sin(myBlink * Math.PI * 0.5) * wu
            }
          } else if (e.name === 'sobrancelhas' && Math.abs(brow) > 1e-4) {
            const innerPinch = brow < 0 ? 1 - smooth(16.0, 44.0, Math.abs(x)) : 0
            y += brow * 6.5 * 1.0
            x += (brow < 0 ? (x >= 0 ? -1 : 1) * 2.2 * innerPinch * (-brow) : 0)
          } else if (e.name === 'labios') {
            const wj = e.wJaw[i]
            if (wj > 1e-4 && jaw > 1e-4) {
              _v.set(x, y, z).applyMatrix4(_mJaw)
              x += (_v.x - x) * wj; y += (_v.y - y) * wj; z += (_v.z - z) * wj
            }
            const wc = e.wCorner[i]
            if (wc > 1e-4 && Math.abs(smile) > 1e-4) {
              x += e.cornerSign[i] * 3.8 * smile * wc
              y += 5.0 * smile * wc
              z -= 1.4 * Math.max(0, smile) * wc
            }
          }

          if (doHead) {
            _v.set(x, y, z).applyMatrix4(_mHead)
            x = _v.x; y = _v.y; z = _v.z
          }
          if (doTorso) {
            _v.set(x, y, z).applyMatrix4(_mTorso)
            x = _v.x; y = _v.y; z = _v.z
          }
          arr[idx] = x; arr[idx + 1] = y; arr[idx + 2] = z
        }
      } else {
        // Corpo ('pele', 'top', 'shorts')
        for (let i = 0; i < e.count; i++) {
          const idx = 3 * i
          let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]

          // Mandíbula + sorriso na pele do rosto
          const wj = e.wJaw[i]
          if (wj > 1e-4 && jaw > 1e-4) {
            _v.set(x, y, z).applyMatrix4(_mJaw)
            x += (_v.x - x) * wj; y += (_v.y - y) * wj; z += (_v.z - z) * wj
          }
          const wc = e.wCorner[i]
          if (wc > 1e-4 && Math.abs(smile) > 1e-4) {
            x += e.cornerSign[i] * 3.8 * smile * wc
            y += 5.0 * smile * wc
            z -= 1.4 * Math.max(0, smile) * wc
          }

          // Cabeça
          const wh = e.wHead[i]
          if (wh > 1e-4 && doHead) {
            _v.set(x, y, z).applyMatrix4(_mHead)
            x += (_v.x - x) * wh; y += (_v.y - y) * wh; z += (_v.z - z) * wh
          }

          // Braços (cotovelo -> ombro)
          const elL = e.wElL[i], elR = e.wElR[i]
          const shL = e.wShL[i], shR = e.wShR[i]
          if (shL > 1e-4 && (Math.abs(shDeg) > 1e-3 || Math.abs(elDeg) > 1e-3 || Math.abs(walk) > 1e-3)) {
            _v2.set(x, y, z)
            if (elL > 1e-4) {
              _v.copy(_v2).applyMatrix4(_mElL)
              _v2.lerp(_v, elL)
            }
            _v.copy(_v2).applyMatrix4(_mShL)
            x += (_v.x - x) * shL; y += (_v.y - y) * shL; z += (_v.z - z) * shL
          } else if (shR > 1e-4 && (Math.abs(shDeg) > 1e-3 || Math.abs(elDeg) > 1e-3 || Math.abs(walk) > 1e-3)) {
            _v2.set(x, y, z)
            if (elR > 1e-4) {
              _v.copy(_v2).applyMatrix4(_mElR)
              _v2.lerp(_v, elR)
            }
            _v.copy(_v2).applyMatrix4(_mShR)
            x += (_v.x - x) * shR; y += (_v.y - y) * shR; z += (_v.z - z) * shR
          }

          // Pernas + tornozelo contínuo na pele da canela (ZERO rachadura em Meia-Ponta e Andar!)
          const hpL = e.wHipL[i], hpR = e.wHipR[i]
          const akL = e.wAnkL[i], akR = e.wAnkR[i]
          const doLegPose = Math.abs(walk) > 1e-3 || Math.abs(ankDeg) > 1e-3
          if (doLegPose && (hpL > 1e-4 || akL > 1e-4)) {
            _v2.set(x, y, z)
            if (akL > 1e-4 && Math.abs(ankDeg) > 1e-3) {
              _v.copy(_v2).applyMatrix4(_mAnkL)
              _v2.lerp(_v, akL)
            }
            if (Math.abs(walk) > 1e-3) {
              if (e.wKnL[i] > 1e-4) {
                _v.copy(_v2).applyMatrix4(_mKnL)
                _v2.lerp(_v, e.wKnL[i])
              }
              if (hpL > 1e-4) {
                _v.copy(_v2).applyMatrix4(_mHipL)
                _v2.lerp(_v, hpL)
              }
            }
            x = _v2.x; y = _v2.y; z = _v2.z
          } else if (doLegPose && (hpR > 1e-4 || akR > 1e-4)) {
            _v2.set(x, y, z)
            if (akR > 1e-4 && Math.abs(ankDeg) > 1e-3) {
              _v.copy(_v2).applyMatrix4(_mAnkR)
              _v2.lerp(_v, akR)
            }
            if (Math.abs(walk) > 1e-3) {
              if (e.wKnR[i] > 1e-4) {
                _v.copy(_v2).applyMatrix4(_mKnR)
                _v2.lerp(_v, e.wKnR[i])
              }
              if (hpR > 1e-4) {
                _v.copy(_v2).applyMatrix4(_mHipR)
                _v2.lerp(_v, hpR)
              }
            }
            x = _v2.x; y = _v2.y; z = _v2.z
          }

          // Tronco
          const wt = e.wTorso[i]
          if (wt > 1e-4 && doTorso) {
            _v.set(x, y, z).applyMatrix4(_mTorso)
            x += (_v.x - x) * wt; y += (_v.y - y) * wt; z += (_v.z - z) * wt
          }

          arr[idx] = x; arr[idx + 1] = y; arr[idx + 2] = z
        }
      }
      e.pos.needsUpdate = true
    }
  }
}
