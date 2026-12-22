// Rig facial LBS em tempo real (zero alocações por frame!):
// Cabeça (giro/inclinação) + Mandíbula/Boca limpa + Sorriso + Piscar completo + Sobrancelhas + Olhar 3D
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
  neutra:   { yaw:   0, pitch:  0, jaw: 0.00, smile: 0.00, blink: 0.00, brow:  0.00, lookX:  0.00, lookY:  0.00 },
  sorriso:  { yaw:  -8, pitch:  3, jaw: 0.14, smile: 0.92, blink: 0.12, brow:  0.20, lookX:  0.08, lookY:  0.00 },
  falar:    { yaw:   6, pitch: -2, jaw: 0.72, smile: 0.18, blink: 0.00, brow:  0.16, lookX:  0.00, lookY:  0.04 },
  surpresa: { yaw:   0, pitch: -4, jaw: 0.62, smile: 0.00, blink: 0.00, brow:  0.90, lookX:  0.00, lookY:  0.08 },
  seria:    { yaw:  10, pitch:  4, jaw: 0.00, smile: -0.22, blink: 0.16, brow: -0.82, lookX: -0.16, lookY:  0.00 },
  piscar:   { yaw:  -5, pitch:  2, jaw: 0.00, smile: 0.42, blink: 1.00, brow:  0.10, lookX:  0.00, lookY:  0.00 },
}

export function bindFaceRig(parts, meta) {
  const headPivot = new T.Vector3(...meta.headPivot)
  const jawPivot = new T.Vector3(...meta.jawPivot)
  const eyeL = new T.Vector3(...meta.eyeLeft)
  const eyeR = new T.Vector3(...meta.eyeRight)
  const mouthY = meta.mouthY
  const lipHalfW = meta.lipHalfW

  const entries = []
  for (const name of ['pele', 'palpebra', 'labios', 'sobrancelhas', 'cilios', 'olhos', 'boca']) {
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
    const wCheek = new Float32Array(count)
    const sideArr = new Int8Array(count)
    const isBlinkFlap = name === 'palpebra'
    const flapAnchorY = isBlinkFlap ? new Float32Array(count) : null

    for (let i = 0; i < count; i++) {
      const px = rest[3 * i], py = rest[3 * i + 1], pz = rest[3 * i + 2]

      // Base do busto e clavículas ficam firmes; cabeça gira suavemente acima do pescoço
      wHead[i] = smoothstep(-38.0, 2.0, py)

      if (name === 'olhos') {
        sideArr[i] = px < 0 ? -1 : 1
        continue
      }

      if (isBlinkFlap) {
        const ax = Math.abs(px)
        const u = clamp((ax - 12.5) / 33.0, 0, 1)
        const env = 4 * u * (1 - u)
        flapAnchorY[i] = 88.5 + 5.8 * env + 1.0
        sideArr[i] = px < 0 ? -1 : 1
        continue
      }

      const isFrontFace = smoothstep(14.0, 48.0, pz)

      // Mandíbula: corte limpo na linha exata dos lábios (zero sanfona e cantos bem unidos!)
      if (name === 'labios') {
        const ax = Math.abs(px)
        const u = clamp(ax / lipHalfW, 0, 1)
        const seamAtX = mouthY + 1.4 * Math.pow(u, 1.9) - 0.65 * bell(ax / 5.5)
        if (py < seamAtX - 0.02) {
          const cornerHold = smoothstep(10.5, lipHalfW - 0.4, ax) * smoothstep(seamAtX - 5.2, seamAtX, py)
          wJaw[i] = clamp(1.0 - cornerHold, 0, 1)
        }
      } else if (name === 'boca') {
        wJaw[i] = 0
      } else if (name === 'pele') {
        const ax = Math.abs(px)
        // Na coluna da boca (|x|<16) existe abertura real; nas bochechas (|x|>=18) a transição se espalha por 32mm -> ZERO rasgo!
        const inMouthCol = 1 - smoothstep(12.0, 22.0, ax)
        const yLo = mouthY - 20.0 + 15.5 * inMouthCol
        const yHi = mouthY + 12.0 - 11.0 * inMouthCol
        const yJawMask = 1 - smoothstep(yLo, yHi, py)
        const zJawMask = smoothstep(-8.0, 36.0, pz)
        const neckFade = smoothstep(-28.0, 0.0, py)
        const xMask = 1 - smoothstep(28.0, 60.0, ax)
        wJaw[i] = yJawMask * zJawMask * neckFade * xMask
      }

      // Cantos dos lábios para sorriso
      const dxCorner = (Math.abs(px) - (lipHalfW - 1.5)) / 12.5
      const dyCorner = (py - mouthY) / 10.5
      wCorner[i] = isFrontFace * bell(Math.hypot(dxCorner, dyCorner))
      if (name === 'labios') {
        wCorner[i] = bell(Math.hypot(dxCorner * 0.85, dyCorner * 1.15))
      }
      cornerSign[i] = px >= 0 ? 1 : -1

      wCheek[i] = name === 'pele'
        ? isFrontFace * bell(Math.hypot((Math.abs(px) - 34.0) / 18.0, (py - 68.0) / 14.0))
        : 0

      // Cílios acompanham suavemente a aba da pálpebra ao piscar
      const eyeCx = px < 0 ? eyeL.x : eyeR.x
      const dxEye = (px - eyeCx) / 16.5
      if (name === 'cilios' && Math.abs(dxEye) < 1.25 && py > 86.0) {
        const u = clamp(dxEye, -1, 1)
        wUpperLid[i] = Math.pow(Math.max(0, 1 - u * u), 0.72)
      }

      // Sobrancelhas + região supraorbital
      if (name === 'sobrancelhas') {
        wBrow[i] = 1.0
      } else if (name === 'pele' && pz > 40.0) {
        wBrow[i] = bell(Math.hypot((Math.abs(px) - 30.0) / 22.0, (py - 111.0) / 10.0)) * 0.55
      }
    }

    entries.push({
      name, pos, rest, count, wHead, wJaw, wCorner, cornerSign,
      wUpperLid, wBrow, wCheek, sideArr, isBlinkFlap, flapAnchorY,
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
    const blink = clamp(pose.blink || 0, 0, 1)
    const brow = clamp(pose.brow || 0, -1, 1)
    const lookX = clamp(pose.lookX || 0, -1, 1)
    const lookY = clamp(pose.lookY || 0, -1, 1)

    _e.set(pitchRad, yawRad, 0, 'YXZ')
    _qHead.setFromEuler(_e)
    makePivotMat(_mHead, headPivot, _qHead)

    // Abertura harmoniosa da mandíbula (~9.2°) sem esticar as bochechas
    _e.set(jaw * 9.2 * DEG, 0, 0, 'YXZ')
    _qJaw.setFromEuler(_e)
    makePivotMat(_mJaw, jawPivot, _qJaw)

    _e.set(-lookY * 14 * DEG, lookX * 18 * DEG, 0, 'YXZ')
    _qEye.setFromEuler(_e)
    makePivotMat(_mEyeL, eyeL, _qEye)
    makePivotMat(_mEyeR, eyeR, _qEye)

    const flapScale = 0.04 + 1.00 * blink
    const flapPullZ = -2.8 * (1 - blink)

    for (const e of entries) {
      const arr = e.pos.array
      const rest = e.rest
      const isEye = e.name === 'olhos'
      const isFlap = e.isBlinkFlap
      for (let i = 0; i < e.count; i++) {
        const idx = 3 * i
        let x = rest[idx], y = rest[idx + 1], z = rest[idx + 2]

        if (isEye) {
          _v.set(x, y, z).applyMatrix4(e.sideArr[i] < 0 ? _mEyeL : _mEyeR)
          x = _v.x; y = _v.y; z = _v.z
        } else if (isFlap) {
          const anchorY = e.flapAnchorY[i]
          y = anchorY + (y - anchorY) * flapScale
          z += flapPullZ
        } else {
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
            x += sg * 3.4 * smile * wc
            y += 4.2 * smile * wc
            z -= 1.8 * Math.max(0, smile) * wc
          }
          const wch = e.wCheek[i]
          if (wch > 1e-4 && smile > 1e-4) {
            y += 2.2 * smile * wch
            z += 1.0 * smile * wch
          }
          const wu = e.wUpperLid[i]
          if (wu > 1e-4 && blink > 1e-4) {
            y -= 9.4 * blink * wu
            z += 0.6 * Math.sin(blink * Math.PI * 0.5) * wu
          }
          const wb = e.wBrow[i]
          if (wb > 1e-4 && Math.abs(brow) > 1e-4) {
            const innerPinch = brow < 0 ? 1 - smoothstep(14.0, 42.0, Math.abs(x)) : 0
            y += brow * (e.name === 'sobrancelhas' ? 5.6 : 3.6) * wb
            x += (brow < 0 ? (x >= 0 ? -1 : 1) * 2.2 * innerPinch * (-brow) : 0) * wb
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
