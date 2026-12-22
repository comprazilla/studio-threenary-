// Rig esquelético LBS em tempo real do pé direito feminino (zero alocações por frame!):
// Tornozelo (flexão/extensão) + Metatarso (meia-ponta) + 5 dedos articulados + abertura
import * as T from 'three'

const DEG = Math.PI / 180
const _v = new T.Vector3()
const _acc = new T.Vector3()
const _q = new T.Quaternion()
const _qSplay = new T.Quaternion()
const _axis = new T.Vector3()
const _mStep = new T.Matrix4()
const _mRot = new T.Matrix4()
const _tPos = new T.Matrix4()
const _tNeg = new T.Matrix4()
const _mAnkle = new T.Matrix4()
const _mBall = new T.Matrix4()
const _mSplay = new T.Matrix4()

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-6, b - a)))
  return t * t * (3 - 2 * t)
}

export const POSE_PRESETS = {
  repouso:    { ankle:  0, ball:  0, big: 0.0,  toes: 0.0,  spread: 0.0 },
  ponta:      { ankle: 46, ball: 22, big: 0.62, toes: 0.68, spread: -0.15 },
  meiaponta:  { ankle: 36, ball: -42, big: 0.0, toes: 0.0,  spread: 0.25 },
  garra:      { ankle:  6, ball:  0, big: 0.78, toes: 0.92, spread: -0.20 },
  abertos:    { ankle: -4, ball:  0, big: -0.1, toes: -0.05, spread: 1.0 },
  flex:       { ankle: -24, ball: -16, big: -0.18, toes: -0.15, spread: 0.20 },
}

export function bindFootRig(parts, meta) {
  const ankle = new T.Vector3(...meta.ankle)
  const ball = new T.Vector3(...meta.ball)
  const toes = meta.toes.map(t => ({
    ...t,
    jVec: t.joints.map(j => new T.Vector3(...j)),
    medVec: new T.Vector3(...t.med).normalize(),
    upVec: new T.Vector3(...t.up).normalize(),
    dirVec: new T.Vector3(...t.dir).normalize(),
    mats: t.isBig
      ? [new T.Matrix4(), new T.Matrix4()]
      : [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()],
  }))

  const entries = []
  for (const name of ['pele', 'unhas']) {
    const obj = parts[name]
    if (!obj) continue
    const pos = obj.geometry.attributes.position
    const count = pos.count
    const rest = new Float32Array(pos.array)
    const tIdx = new Int8Array(count)
    const w0 = new Float32Array(count)
    const w1 = new Float32Array(count)
    const w2 = new Float32Array(count)
    const wAnkle = new Float32Array(count)
    const wBall = new Float32Array(count)
    tIdx.fill(-1)

    const isNail = name === 'unhas'
    for (let i = 0; i < count; i++) {
      const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]

      // Peso contínuo do tornozelo: canela acima de Y = 82 fica fixa; pé abaixo de Y = 42 acompanha 100%
      wAnkle[i] = 1 - smoothstep(42.0, 82.0, py)

      // Peso contínuo da articulação metatarsofalângica (meia-ponta)
      const ballZ = 124.0 + (px < 0 ? px * 0.42 : px * 0.14)
      wBall[i] = smoothstep(ballZ - 16.0, ballZ + 12.0, pz) * (1 - smoothstep(32.0, 52.0, py))

      let bestT = -1
      let bestDist = Infinity
      let bestS = 0
      let segLens = [1, 1, 1]

      for (let ti = 0; ti < toes.length; ti++) {
        const t = toes[ti]
        const nSeg = t.jVec.length - 1
        let dMin = Infinity
        let sTotal = 0
        let run = 0
        for (let seg = 0; seg < nSeg; seg++) {
          const a = t.jVec[seg], b = t.jVec[seg + 1]
          const vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z
          const lenSq = vx * vx + vy * vy + vz * vz
          const len = Math.sqrt(lenSq)
          const u = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy + (pz - a.z) * vz) / Math.max(1e-6, lenSq)))
          const dist = Math.hypot(px - (a.x + vx * u), py - (a.y + vy * u), pz - (a.z + vz * u))
          if (dist < dMin) {
            dMin = dist
            sTotal = run + u * len
          }
          run += len
        }
        const maxR = t.isBig ? 14.2 : 9.8
        if (dMin < maxR && dMin < bestDist && pz > t.jVec[0].z - 12.0) {
          bestDist = dMin
          bestT = ti
          bestS = sTotal
          segLens = []
          for (let seg = 0; seg < nSeg; seg++) segLens.push(t.jVec[seg].distanceTo(t.jVec[seg + 1]))
        }
      }

      if (bestT >= 0) {
        const t = toes[bestT]
        const s0 = segLens[0]
        if (isNail) {
          tIdx[i] = bestT
          w0[i] = 1; w1[i] = 1; w2[i] = 1
        } else {
          // Fade contínuo longitudinal + radial (evita rasgo nas comissuras dos dedos!)
          const maxR = t.isBig ? 14.2 : 9.8
          const radFade = 1 - smoothstep(maxR * 0.56, maxR, bestDist)
          const rootFade = smoothstep(-6.0, 8.0, bestS) * smoothstep(t.jVec[0].z - 10.0, t.jVec[0].z + 6.0, pz) * radFade
          tIdx[i] = bestT
          w0[i] = rootFade
          w1[i] = rootFade * smoothstep(s0 - 5.0, s0 + 5.0, bestS)
          w2[i] = t.isBig ? 0 : rootFade * smoothstep(s0 + segLens[1] - 4.5, s0 + segLens[1] + 4.5, bestS)
        }
      }
    }
    entries.push({ pos, rest, count, tIdx, w0, w1, w2, wAnkle, wBall })
  }

  function applyRot(outMat, pivot, axis, rad) {
    _q.setFromAxisAngle(axis, rad)
    _tPos.makeTranslation(pivot.x, pivot.y, pivot.z)
    _tNeg.makeTranslation(-pivot.x, -pivot.y, -pivot.z)
    _mRot.makeRotationFromQuaternion(_q)
    outMat.copy(_tPos).multiply(_mRot).multiply(_tNeg)
  }

  function blendRigid(outVec, sx, sy, sz, mat, w) {
    _v.set(sx, sy, sz).applyMatrix4(mat)
    outVec.x += (_v.x - sx) * w
    outVec.y += (_v.y - sy) * w
    outVec.z += (_v.z - sz) * w
  }

  return function applyPose(pose) {
    const ankleRad = (pose.ankle || 0) * DEG // + = apontar para baixo (plantarflexão)
    const ballRad = (pose.ball || 0) * DEG   // - = levantar o calcanhar apoiando nos dedos (meia-ponta)
    const spread = pose.spread || 0

    _axis.set(1, 0, 0)
    applyRot(_mAnkle, ankle, _axis, ankleRad)
    applyRot(_mBall, ball, _axis, ballRad)

    for (let ti = 0; ti < toes.length; ti++) {
      const t = toes[ti]
      const curl = t.isBig ? (pose.big || 0) : (pose.toes || 0)
      const splayDir = ti === 0 ? 7.5 : ti === 1 ? 1.5 : ti === 2 ? -3.0 : ti === 3 ? -7.5 : -12.0
      const splayRad = splayDir * spread * (1 - Math.max(0, curl) * 0.7) * DEG

      _qSplay.setFromAxisAngle(t.upVec, splayRad)
      _tPos.makeTranslation(t.jVec[0].x, t.jVec[0].y, t.jVec[0].z)
      _tNeg.makeTranslation(-t.jVec[0].x, -t.jVec[0].y, -t.jVec[0].z)
      _mSplay.copy(_tPos).multiply(_mRot.makeRotationFromQuaternion(_qSplay)).multiply(_tNeg)

      const a0 = curl * (t.isBig ? 28 : 34) * DEG
      const a1 = curl * (t.isBig ? 36 : 42) * DEG
      applyRot(_mStep, t.jVec[0], t.medVec, a0)
      t.mats[0].copy(_mStep).multiply(_mSplay)

      applyRot(_mStep, t.jVec[1], t.medVec, a1)
      t.mats[1].copy(t.mats[0]).multiply(_mStep)

      if (!t.isBig) {
        const a2 = curl * 28 * DEG
        applyRot(_mStep, t.jVec[2], t.medVec, a2)
        t.mats[2].copy(t.mats[1]).multiply(_mStep)
      }
    }

    for (const e of entries) {
      const arr = e.pos.array
      const rest = e.rest
      for (let i = 0; i < e.count; i++) {
        const idx = 3 * i
        const sx = rest[idx], sy = rest[idx + 1], sz = rest[idx + 2]
        let rx = sx, ry = sy, rz = sz

        const ti = e.tIdx[i]
        if (ti >= 0) {
          const t = toes[ti]
          const k0 = e.w0[i], k1 = e.w1[i], k2 = e.w2[i]
          _acc.set(sx, sy, sz)
          if (t.isBig) {
            const f0 = Math.max(0, k0 - k1)
            const f1 = k1
            if (f0 > 1e-4) blendRigid(_acc, sx, sy, sz, t.mats[0], f0)
            if (f1 > 1e-4) blendRigid(_acc, sx, sy, sz, t.mats[1], f1)
          } else {
            const f0 = Math.max(0, k0 - k1)
            const f1 = Math.max(0, k1 - k2)
            const f2 = k2
            if (f0 > 1e-4) blendRigid(_acc, sx, sy, sz, t.mats[0], f0)
            if (f1 > 1e-4) blendRigid(_acc, sx, sy, sz, t.mats[1], f1)
            if (f2 > 1e-4) blendRigid(_acc, sx, sy, sz, t.mats[2], f2)
          }
          rx = _acc.x; ry = _acc.y; rz = _acc.z
        }

        const wb = e.wBall[i]
        if (wb > 1e-4 && Math.abs(ballRad) > 1e-4) {
          _v.set(rx, ry, rz).applyMatrix4(_mBall)
          rx += (_v.x - rx) * wb
          ry += (_v.y - ry) * wb
          rz += (_v.z - rz) * wb
        }

        const wa = e.wAnkle[i]
        if (wa > 1e-4 && Math.abs(ankleRad) > 1e-4) {
          _v.set(rx, ry, rz).applyMatrix4(_mAnkle)
          rx += (_v.x - rx) * wa
          ry += (_v.y - ry) * wa
          rz += (_v.z - rz) * wa
        }

        arr[idx] = rx
        arr[idx + 1] = ry
        arr[idx + 2] = rz
      }
      e.pos.needsUpdate = true
    }
  }
}
