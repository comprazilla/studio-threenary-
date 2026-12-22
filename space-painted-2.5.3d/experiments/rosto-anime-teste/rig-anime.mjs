// Rig facial anime LBS em tempo real (zero alocações por frame!):
// Cabeça + Mandíbula limpa sem rasgar bochecha + Sorriso fofo + Piscar E Wink independente + Sobrancelhas + Olhar 3D
import * as T from 'three'

const DEG = Math.PI / 180
const _v = new T.Vector3()
const _qHead = new T.Quaternion()
const _qJaw = new T.Quaternion()
const _qEye = new T.Quaternion()
const _e = new T.Euler(0, 0, 0, 'YXZ')
const _mHead = new T.Matrix4()
const _mJaw = new T.Matrix4()
const _mEyeL = new T.Matrix4()
const _mEyeR = new T.Matrix4()
const _tPos = new T.Matrix4()
const _tNeg = new T.Matrix4()
const _mRot = new T.Matrix4()

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const bell = t => Math.exp(-t * t)

export const POSE_PRESETS = {
  neutra:   { yaw:   0, pitch:  0, jaw: 0.00, smile: 0.00, blinkL: 0.00, blinkR: 0.00, brow:  0.00, lookX:  0.00, lookY:  0.00 },
  sorriso:  { yaw:  -7, pitch:  2, jaw: 0.16, smile: 0.96, blinkL: 0.10, blinkR: 0.10, brow:  0.22, lookX:  0.06, lookY:  0.00 },
  wink:     { yaw: -10, pitch:  3, jaw: 0.22, smile: 0.95, blinkL: 0.00, blinkR: 1.00, brow:  0.30, lookX: -0.05, lookY:  0.00 },
  falar:    { yaw:   5, pitch: -2, jaw: 0.72, smile: 0.22, blinkL: 0.00, blinkR: 0.00, brow:  0.14, lookX:  0.00, lookY:  0.04 },
  surpresa: { yaw:   0, pitch: -4, jaw: 0.68, smile: 0.00, blinkL: 0.00, blinkR: 0.00, brow:  0.95, lookX:  0.00, lookY:  0.06 },
  seria:    { yaw:  10, pitch:  4, jaw: 0.00, smile: -0.24, blinkL: 0.30, blinkR: 0.30, brow: -0.92, lookX: -0.14, lookY: -0.04 },
  piscar:   { yaw:  -4, pitch:  2, jaw: 0.00, smile: 0.50, blinkL: 1.00, blinkR: 1.00, brow:  0.12, lookX:  0.00, lookY:  0.00 },
}

export function bindAnimeRig(parts, meta) {
  const headPivot = new T.Vector3(...meta.headPivot)
  const jawPivot = new T.Vector3(...meta.jawPivot)
  const eyeL = new T.Vector3(...meta.eyeLeft)
  const eyeR = new T.Vector3(...meta.eyeRight)
  const mouthY = meta.mouthY
  const lipHalfW = meta.lipHalfW

  const partNames = [
    'pele', 'sclera', 'olhos', 'pupila', 'brilho',
    'palpebraL', 'palpebraR', 'ciliosL', 'ciliosR',
    'labios', 'sobrancelhas', 'boca',
  ]

  const entries = []
  for (const name of partNames) {
    const obj = parts[name]
    if (!obj) continue
    const pos = obj.geometry.attributes.position
    const count = pos.count
    const rest = new Float32Array(pos.array)
    const wHead = new Float32Array(count)
    const wJaw = new Float32Array(count)
    const wCorner = new Float32Array(count)
    const cornerSign = new Float32Array(count)
    const wUpperLid = new Float32Array(count)
    const wBrow = new Float32Array(count)
    const sideArr = new Int8Array(count)
    const isEyeBall = name === 'olhos' || name === 'pupila' || name === 'brilho'
    const isFlap = name === 'palpebraL' || name === 'palpebraR'
    const flapAnchorY = isFlap ? new Float32Array(count) : null

    for (let i = 0; i < count; i++) {
      const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]

      wHead[i] = smoothstep(-32.0, 2.0, py)

      if (isEyeBall) {
        sideArr[i] = px < 0 ? -1 : 1
        continue
      }

      if (name === 'sclera') {
        sideArr[i] = px < 0 ? -1 : 1
        continue
      }

      if (isFlap) {
        const ax = Math.abs(px)
        const uOut = clamp((ax - 15.6) / 30.0, 0, 1)
        const topPts = [68.2, 73.2, 77.2, 79.4, 79.6, 77.6, 72.6]
        const seg = uOut * (topPts.length - 1)
        const i0 = Math.min(topPts.length - 2, Math.floor(seg))
        const f = seg - i0
        flapAnchorY[i] = topPts[i0] + (topPts[i0 + 1] - topPts[i0]) * f + 1.0
        sideArr[i] = name === 'palpebraL' ? -1 : 1
        continue
      }

      const isFrontFace = smoothstep(14.0, 46.0, pz)

      if (name === 'labios') {
        const ax = Math.abs(px)
        const u = clamp(ax / lipHalfW, 0, 1)
        const seamAtX = mouthY + 1.15 * Math.pow(u, 1.8)
        if (py < seamAtX - 0.02) {
          const cornerHold = smoothstep(8.5, lipHalfW - 0.3, ax) * smoothstep(seamAtX - 4.0, seamAtX, py)
          wJaw[i] = clamp(1.0 - cornerHold, 0, 1)
        }
      } else if (name === 'boca') {
        wJaw[i] = 0
      } else if (name === 'pele') {
        const ax = Math.abs(px)
        // Transição suave de 30mm nas bochechas -> ZERO rasgo ao falar!
        const inMouthCol = 1 - smoothstep(10.0, 19.0, ax)
        const yLo = mouthY - 19.0 + 15.0 * inMouthCol
        const yHi = mouthY + 11.0 - 10.0 * inMouthCol
        const yJawMask = 1 - smoothstep(yLo, yHi, py)
        const zJawMask = smoothstep(-6.0, 34.0, pz)
        const neckFade = smoothstep(-22.0, 0.0, py)
        const xMask = 1 - smoothstep(26.0, 58.0, ax)
        wJaw[i] = yJawMask * zJawMask * neckFade * xMask
      }

      const dxCorner = (Math.abs(px) - (lipHalfW - 1.2)) / 10.5
      const dyCorner = (py - mouthY) / 9.5
      wCorner[i] = (name === 'labios' ? 1.0 : isFrontFace) * bell(Math.hypot(dxCorner, dyCorner))
      cornerSign[i] = clamp(px / 5.0, -1, 1)

      // Cílios (incluindo delineado gatinho e cílios externos!) acompanham em curva contínua sem degrau ao piscar ou wink!
      if (name === 'ciliosL' || name === 'ciliosR') {
        const ax = Math.abs(px)
        const uOut = clamp((ax - 15.6) / 30.0, 0, 1)
        const dropPts = [2.6, 8.8, 13.6, 16.2, 16.0, 12.6, 7.8]
        const seg = uOut * (dropPts.length - 1)
        const i0 = Math.min(dropPts.length - 2, Math.floor(seg))
        const f = seg - i0
        const baseDrop = dropPts[i0] + (dropPts[i0 + 1] - dropPts[i0]) * f
        const wingBlend = smoothstep(42.0, 50.2, ax)
        const drop = baseDrop * (1 - wingBlend) + 8.6 * wingBlend
        wUpperLid[i] = drop / 16.2
        sideArr[i] = name === 'ciliosL' ? -1 : 1
      }

      if (name === 'sobrancelhas') {
        wBrow[i] = 1.0
      }
    }

    entries.push({
      name, pos, rest, count, wHead, wJaw, wCorner, cornerSign,
      wUpperLid, wBrow, sideArr, isEyeBall, isFlap, flapAnchorY,
    })
  }

  function makePivotMat(outMat, pivot, q) {
    _tPos.makeTranslation(pivot.x, pivot.y, pivot.z)
    _tNeg.makeTranslation(-pivot.x, -pivot.y, -pivot.z)
    _mRot.makeRotationFromQuaternion(q)
    outMat.copy(_tPos).multiply(_mRot).multiply(_tNeg)
  }

  return function applyPose(pose) {
    const yawRad = (pose.yaw || 0) * DEG
    const pitchRad = (pose.pitch || 0) * DEG
    const jaw = clamp(pose.jaw || 0, 0, 1)
    const smile = clamp(pose.smile || 0, -0.5, 1)
    const blinkL = clamp(pose.blinkL ?? pose.blink ?? 0, 0, 1)
    const blinkR = clamp(pose.blinkR ?? pose.blink ?? 0, 0, 1)
    const brow = clamp(pose.brow || 0, -1, 1)
    const lookX = clamp(pose.lookX || 0, -1, 1)
    const lookY = clamp(pose.lookY || 0, -1, 1)

    _e.set(pitchRad, yawRad, 0, 'YXZ')
    _qHead.setFromEuler(_e)
    makePivotMat(_mHead, headPivot, _qHead)

    _e.set(jaw * 9.5 * DEG, 0, 0, 'YXZ')
    _qJaw.setFromEuler(_e)
    makePivotMat(_mJaw, jawPivot, _qJaw)

    // Rotação suave do globo + deslocamento contido dentro da abertura ocular (ZERO vazamento em Olhar X/Y!)
    const gazeDx = lookX * 3.0
    const gazeDy = lookY * 2.0
    _e.set(-lookY * 4.5 * DEG, lookX * 6.0 * DEG, 0, 'YXZ')
    _qEye.setFromEuler(_e)
    makePivotMat(_mEyeL, eyeL, _qEye)
    makePivotMat(_mEyeR, eyeR, _qEye)

    const flapScaleL = 0.03 + 1.00 * blinkL
    const flapScaleR = 0.03 + 1.00 * blinkR
    const flapPullZL = -3.2 * (1 - blinkL)
    const flapPullZR = -3.2 * (1 - blinkR)

    for (const e of entries) {
      const arr = e.pos.array
      const rest = e.rest
      const isEye = e.isEyeBall
      const isFlap = e.isFlap
      const isLeft = e.name === 'palpebraL' || e.name === 'ciliosL'
      const myBlink = isLeft ? blinkL : blinkR

      for (let i = 0; i < e.count; i++) {
        const idx = 3 * i
        let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]

        if (isEye) {
          const gazeAmt = Math.hypot(lookX, lookY)
          if (gazeAmt > 1e-4) {
            const isL = e.sideArr[i] < 0
            const cx = isL ? eyeL.x : eyeR.x
            const cy = isL ? eyeL.y : eyeR.y
            const tx = x + gazeDx * 0.75
            const ty = y + gazeDy * 0.55
            const rxLim = 12.6
            const ryLim = 9.0
            const er = Math.hypot((tx - cx) / rxLim, (ty - cy) / ryLim)
            if (er > 1.0) {
              const s = 1.0 / (1.0 + (er - 1.0) * 1.15)
              x = cx + (tx - cx) * s
              y = cy + (ty - cy) * s
            } else {
              x = tx
              y = ty
            }
            z -= 0.45 * Math.min(1, gazeAmt)
          }
        } else if (isFlap) {
          const anchorY = e.flapAnchorY[i]
          y = anchorY + (y - anchorY) * (isLeft ? flapScaleL : flapScaleR)
          z += isLeft ? flapPullZL : flapPullZR
        } else if (e.name !== 'sclera') {
          const wj = e.wJaw[i]
          if (wj > 1e-4 && jaw > 1e-4) {
            _v.set(x, y, z).applyMatrix4(_mJaw)
            x += (_v.x - x) * wj
            y += (_v.y - y) * wj
            z += (_v.z - z) * wj
          }
          const wc = e.wCorner[i]
          if (wc > 1e-4 && Math.abs(smile) > 1e-4) {
            const sg = e.cornerSign[i]
            x += sg * 3.5 * smile * wc
            y += 4.5 * smile * wc
            z -= 1.2 * Math.max(0, smile) * wc
          }
          const wu = e.wUpperLid[i]
          if (wu > 1e-4 && myBlink > 1e-4) {
            y -= 16.2 * myBlink * wu
            z += 0.9 * Math.sin(myBlink * Math.PI * 0.5) * wu
          }
          const wb = e.wBrow[i]
          if (wb > 1e-4 && Math.abs(brow) > 1e-4) {
            const innerPinch = brow < 0 ? 1 - smoothstep(14.0, 40.0, Math.abs(x)) : 0
            y += brow * 5.8 * wb
            x += (brow < 0 ? (x >= 0 ? -1 : 1) * 2.0 * innerPinch * (-brow) : 0) * wb
          }
        }

        const wh = e.wHead[i]
        if (wh > 1e-4 && (Math.abs(yawRad) > 1e-4 || Math.abs(pitchRad) > 1e-4)) {
          _v.set(x, y, z).applyMatrix4(_mHead)
          x += (_v.x - x) * wh
          y += (_v.y - y) * wh
          z += (_v.z - z) * wh
        }

        arr[idx] = x
        arr[idx + 1] = y
        arr[idx + 2] = z
      }
      e.pos.needsUpdate = true
    }
  }
}
