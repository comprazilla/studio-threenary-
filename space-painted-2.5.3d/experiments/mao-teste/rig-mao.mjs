// Rig esquelético LBS (Linear Blend Skinning) de 16 articulações reais da mão direita:
// Punho + 5 dedos × 3 juntas (CMC/MCP, PIP/IP, DIP), sem alocações por frame!
import * as T from 'three'

const DEG = Math.PI / 180
const _p = new T.Vector3()
const _v = new T.Vector3()
const _acc = new T.Vector3()
const _q = new T.Quaternion()
const _qSplay = new T.Quaternion()
const _axis = new T.Vector3()
const _splayAxis = new T.Vector3()
const _inv = new T.Matrix4()
const _mStep = new T.Matrix4()
const _rotM = new T.Matrix4()
const _tPos = new T.Matrix4()
const _tNeg = new T.Matrix4()

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-6, b - a)))
  return t * t * (3 - 2 * t)
}

export const POSE_PRESETS = {
  aberta:   { wrist: 0,  spread: 0.45, thumb: 0.0,  index: 0.0,  middle: 0.0,  ring: 0.0,  pinky: 0.0 },
  relaxada: { wrist: 8,  spread: 0.05, thumb: 0.24, index: 0.20, middle: 0.28, ring: 0.36, pinky: 0.44 },
  punho:    { wrist: -8, spread: -0.25, thumb: 0.78, index: 0.96, middle: 0.98, ring: 1.0,  pinky: 1.0 },
  pinca:    { wrist: 6,  spread: 0.15, thumb: 0.56, index: 0.62, middle: 0.18, ring: 0.26, pinky: 0.34 },
  paz:      { wrist: 0,  spread: 0.75, thumb: 0.74, index: 0.02, middle: 0.02, ring: 0.96, pinky: 0.98 },
  apontar:  { wrist: 4,  spread: 0.05, thumb: 0.68, index: 0.0,  middle: 0.96, ring: 0.98, pinky: 0.99 },
  ok:       { wrist: 4,  spread: 0.38, thumb: 0.52, index: 0.68, middle: 0.06, ring: 0.10, pinky: 0.16 },
}

export function bindHandRig(parts, meta) {
  const wrist = new T.Vector3(...meta.wrist)
  const digits = meta.digits.map(d => ({
    ...d,
    jVec: d.joints.map(j => new T.Vector3(...j)),
    radVec: new T.Vector3(...d.rad).normalize(),
    palmVec: new T.Vector3(...d.palm).normalize(),
    dirVec: new T.Vector3(...d.dir).normalize(),
    // Eixo de abdução/splay perpendicular à palma e ao dedo
    splayVec: new T.Vector3(...d.palm).normalize(),
    // 3 matrizes delta (MCP/CMC, PIP/IP, DIP) pré-alocadas
    mats: [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()],
  }))
  const mWrist = new T.Matrix4()

  // Calcula pesos suaves anatômicos UMA ÚNICA VEZ por gota ('pele' e 'unhas')
  const entries = []
  for (const name of ['pele', 'unhas']) {
    const obj = parts[name]
    if (!obj) continue
    const pos = obj.geometry.attributes.position
    const count = pos.count
    const rest = new Float32Array(pos.array)
    // Para cada gota: armazena qual dedo (0..4 ou -1 se palma/antebraço), e 3 pesos (MCP, PIP, DIP) + peso punho
    const dIdx = new Int8Array(count)
    const w0 = new Float32Array(count)
    const w1 = new Float32Array(count)
    const w2 = new Float32Array(count)
    const wWrist = new Float32Array(count)
    dIdx.fill(-1)

    const isNail = name === 'unhas'
    for (let i = 0; i < count; i++) {
      const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]
      _p.set(px, py, pz)

      // Peso contínuo do punho (antebraço fica 100% parado abaixo de y=-14, mão dobra acima de y=14)
      wWrist[i] = smoothstep(-14.0, 14.0, py)

      let bestD = -1
      let bestScore = Infinity
      let bestT = 0
      let bestSeg = [0, 0, 0]

      for (let di = 0; di < digits.length; di++) {
        const d = digits[di]
        const j0 = d.jVec[0], j1 = d.jVec[1], j2 = d.jVec[2], j3 = d.jVec[3]
        // Projeta no eixo médio de cada uma das 3 falanges para atribuir dedo mais próximo sem erro nas comissuras
        let dMin = Infinity
        let sTotal = 0
        let run = 0
        for (let seg = 0; seg < 3; seg++) {
          const a = d.jVec[seg], b = d.jVec[seg + 1]
          _v.subVectors(b, a)
          const lenSq = _v.lengthSq()
          const len = Math.sqrt(lenSq)
          const t = Math.max(0, Math.min(1, _p.clone().sub(a).dot(_v) / Math.max(1e-6, lenSq)))
          const cx = a.x + _v.x * t, cy = a.y + _v.y * t, cz = a.z + _v.z * t
          const dist = Math.hypot(px - cx, py - cy, pz - cz)
          if (dist < dMin) {
            dMin = dist
            sTotal = run + t * len
          }
          run += len
        }
        // Limite de influência lateral com queda suave na 1ª comissura (sem corte duro que rasga a malha!)
        const maxR = d.isThumb ? 25.0 : 14.5
        if (dMin < maxR && dMin < bestScore) {
          // Para dedos longos, não agarra vértices muito abaixo da dobra metacarpal
          if (!d.isThumb && py < j0.y - 10.0) continue
          if (d.isThumb && py < 12.0) continue
          bestScore = dMin
          bestD = di
          bestT = sTotal
          bestSeg = [
            j0.distanceTo(j1),
            j1.distanceTo(j2),
            j2.distanceTo(j3),
          ]
        }
      }

      if (bestD >= 0) {
        const d = digits[bestD]
        const s0 = bestSeg[0]
        const s1 = s0 + bestSeg[1]
        if (isNail) {
          dIdx[i] = bestD
          w0[i] = 1
          w1[i] = 1
          w2[i] = 1
        } else {
          // Fade contínuo longitudinal + radial na base da mão (elimina rasgo na 1ª comissura e nos nós!)
          const thumbRadFade = d.isThumb ? (1 - smoothstep(12.5, 25.0, bestScore)) : 1.0
          const rootBlend = d.isThumb
            ? smoothstep(2.0, 28.0, bestT) * thumbRadFade
            : smoothstep(-4.0, 11.0, bestT) * smoothstep(d.jVec[0].y - 11.0, d.jVec[0].y + 7.5, py)
          const b1 = smoothstep(s0 - 6.5, s0 + 6.5, bestT)
          const b2 = smoothstep(s1 - 5.5, s1 + 5.5, bestT)
          dIdx[i] = bestD
          w0[i] = rootBlend
          w1[i] = rootBlend * b1
          w2[i] = rootBlend * b2
        }
      }
    }
    entries.push({ pos, rest, count, dIdx, w0, w1, w2, wWrist })
  }

  function applyRot(outMat, pivot, axis, rad) {
    _q.setFromAxisAngle(axis, rad)
    _tPos.makeTranslation(pivot.x, pivot.y, pivot.z)
    _tNeg.makeTranslation(-pivot.x, -pivot.y, -pivot.z)
    _rotM.makeRotationFromQuaternion(_q)
    outMat.copy(_tPos).multiply(_rotM).multiply(_tNeg)
  }

  function blendRigid(outVec, srcX, srcY, srcZ, mat, weight) {
    _v.set(srcX, srcY, srcZ).applyMatrix4(mat)
    outVec.x += (_v.x - srcX) * weight
    outVec.y += (_v.y - srcY) * weight
    outVec.z += (_v.z - srcZ) * weight
  }

  return function applyPose(pose) {
    const wristRad = (pose.wrist || 0) * DEG
    const spread = pose.spread || 0

    // Rotação suave do punho em torno do eixo X (+X radial)
    _axis.set(1, 0, 0)
    applyRot(mWrist, wrist, _axis, wristRad)

    // Atualiza as 3 matrizes em cadeia hierárquica para cada dedo (MCP -> PIP -> DIP)
    for (let di = 0; di < digits.length; di++) {
      const d = digits[di]
      const curl = Math.max(0, Math.min(1, pose[d.id] || 0))
      if (d.isThumb) {
        // Polegar faz oposição diagonal natural sobre a palma (CMC + MCP + IP)
        const a0 = curl * 42 * DEG
        const a1 = curl * 38 * DEG
        const a2 = curl * 58 * DEG
        // Leve adução ao dobrar + abertura suave no spread (evita estiramento artificial da 1ª comissura)
        _axis.copy(d.radVec)
        applyRot(_mStep, d.jVec[0], _axis, a0)
        _qSplay.setFromAxisAngle(d.palmVec, -spread * 10 * DEG)
        _tPos.makeTranslation(d.jVec[0].x, d.jVec[0].y, d.jVec[0].z)
        _tNeg.makeTranslation(-d.jVec[0].x, -d.jVec[0].y, -d.jVec[0].z)
        d.mats[0].copy(_mStep).multiply(_tPos).multiply(_inv.makeRotationFromQuaternion(_qSplay)).multiply(_tNeg)

        applyRot(_mStep, d.jVec[1], d.radVec, a1)
        d.mats[1].copy(d.mats[0]).multiply(_mStep)

        applyRot(_mStep, d.jVec[2], d.radVec, a2)
        d.mats[2].copy(d.mats[1]).multiply(_mStep)
      } else {
        // Curva fisiológica natural de fechamento dos dedos (MCP 82°, PIP 98°, DIP 68°)
        const a0 = curl * 82 * DEG
        const a1 = curl * 98 * DEG
        const a2 = curl * 68 * DEG
        // Splay (leque) atenua automaticamente quando o dedo fecha em punho para não interpenetrar!
        const splayFactor = (1 - curl * 0.85) * spread
        const splayDir = d.id === 'index' ? -13 : d.id === 'middle' ? -1.5 : d.id === 'ring' ? 9.5 : 17.5
        _splayAxis.copy(d.splayVec)
        _qSplay.setFromAxisAngle(_splayAxis, splayDir * splayFactor * DEG)
        _tPos.makeTranslation(d.jVec[0].x, d.jVec[0].y, d.jVec[0].z)
        _tNeg.makeTranslation(-d.jVec[0].x, -d.jVec[0].y, -d.jVec[0].z)

        applyRot(_mStep, d.jVec[0], d.radVec, a0)
        d.mats[0].copy(_mStep).multiply(_tPos).multiply(_inv.makeRotationFromQuaternion(_qSplay)).multiply(_tNeg)

        applyRot(_mStep, d.jVec[1], d.radVec, a1)
        d.mats[1].copy(d.mats[0]).multiply(_mStep)

        applyRot(_mStep, d.jVec[2], d.radVec, a2)
        d.mats[2].copy(d.mats[1]).multiply(_mStep)
      }
    }

    // Aplica LBS suave (zero alocações por frame!)
    for (const e of entries) {
      const arr = e.pos.array
      const rest = e.rest
      for (let i = 0; i < e.count; i++) {
        const idx = 3 * i
        const sx = rest[idx], sy = rest[idx + 1], sz = rest[idx + 2]
        const di = e.dIdx[i]
        let rx = sx, ry = sy, rz = sz

        if (di >= 0) {
          const d = digits[di]
          const k0 = e.w0[i], k1 = e.w1[i], k2 = e.w2[i]
          const f0 = Math.max(0, k0 - k1)
          const f1 = Math.max(0, k1 - k2)
          const f2 = k2
          _acc.set(sx, sy, sz)
          if (f0 > 1e-4) blendRigid(_acc, sx, sy, sz, d.mats[0], f0)
          if (f1 > 1e-4) blendRigid(_acc, sx, sy, sz, d.mats[1], f1)
          if (f2 > 1e-4) blendRigid(_acc, sx, sy, sz, d.mats[2], f2)
          rx = _acc.x; ry = _acc.y; rz = _acc.z
        }

        const ww = e.wWrist[i]
        if (ww > 1e-4) {
          _v.set(rx, ry, rz).applyMatrix4(mWrist)
          rx = rx + (_v.x - rx) * ww
          ry = ry + (_v.y - ry) * ww
          rz = rz + (_v.z - rz) * ww
        }

        arr[idx] = rx
        arr[idx + 1] = ry
        arr[idx + 2] = rz
      }
      e.pos.needsUpdate = true
    }
  }
}
