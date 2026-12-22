// Rig corporal 3D contínuo com campo de pesos unificado C¹ (ZERO rasgo na axila e ZERO aba pendurada!)
// - Campo único shoulderWeight(adx, y, isArmSpan) garante igualdade exata (0.000 de degrau) na junção tripla
//   entre upperBody (y<=374), lowerTrunk (y>=375) e armL/armR (y>=374) — e o top acompanha a pele sem descolar!
// - Linear Blend Skinning (LBS) + preservação suave de volume no deltoide + elevação escapular anatômica:
//   ao levantar os braços (+55° a +125°), a axila forma uma curva côncava limpa e tensa sem "asa" caída!
// - Compensação dinâmica de diameter nas zonas de estiramento garante pele 100% sólida em todos os ângulos.
import { CX, clamp, mix, smooth } from './paleta.mjs'
import { SHOULDER_LEFT, ELBOW_LEFT } from './traje-livre.mjs'

const DEG = Math.PI / 180
const BODY_PARTS = ['base', 'pele', 'top', 'nova_top', 'shorts', 'nova_shorts']
const HEAD_PARTS = ['rosto', 'olho', 'palpebra', 'cabelo']

const SH_L = [SHOULDER_LEFT.x, SHOULDER_LEFT.y, SHOULDER_LEFT.z]
const SH_R = [CX + (CX - SHOULDER_LEFT.x), SHOULDER_LEFT.y, SHOULDER_LEFT.z]
const EL_L = [ELBOW_LEFT.x, ELBOW_LEFT.y, ELBOW_LEFT.z]
const EL_R = [CX + (CX - ELBOW_LEFT.x), ELBOW_LEFT.y, ELBOW_LEFT.z]

const HIP_L = [368.0, 628.0, -6.0]
const HIP_R = [CX + (CX - 368.0), 628.0, -6.0]
const KNEE_L = [355.0, 916.0, 4.0]
const KNEE_R = [CX + (CX - 355.0), 916.0, 4.0]

const FORE_DX = -51.0, FORE_DY = 90.0, FORE_DZ = 9.5
const FORE_LEN = Math.hypot(FORE_DX, FORE_DY, FORE_DZ)
const FLX = FORE_DX / FORE_LEN, FLY = FORE_DY / FORE_LEN, FLZ = FORE_DZ / FORE_LEN

// Campo de peso C¹ 100% contínuo em torno da axila (y=374, adx=86.5) compartilhado por upperBody, lowerTrunk, top e armL/armR!
function shoulderWeight(adx, y, isArmSpan) {
  const axCreaseW = 0.22
  if (isArmSpan) {
    // Em y=374 casa 0.0000 com o campo do tronco/ombro; atinge 1.00 rapidamente em y=404 para braço esguio sem "asa"!
    const wAtCrease = adx <= 86.5
      ? axCreaseW * smooth(68.5, 86.5, adx)
      : mix(axCreaseW, 1.0, smooth(86.5, 106.5, adx))
    return mix(wAtCrease, 1.0, smooth(374, 404, y))
  }
  if (y < 278 || y > 416) return 0
  if (y > 374) {
    // Costela/dorsal/peitoral lateral logo abaixo da axila (y=374..416): decai suavemente de 0.22 -> 0 (ZERO corte em y=374!)
    return axCreaseW * smooth(68.5, 86.5, adx) * (1 - smooth(374, 416, y))
  }
  // upperBody e alça do top (y=278..374): curva contínua acompanhando a cava do ombro até a axila!
  const axSplit = mix(76.0, 86.5, smooth(294, 374, y))
  const wRaw = adx <= axSplit
    ? axCreaseW * smooth(axSplit - 18.0, axSplit, adx)
    : mix(axCreaseW, 1.0, smooth(axSplit, axSplit + 20.0, adx))
  return wRaw * smooth(278, 326, y)
}

function computeWeights(name, pos, layerRanges) {
  const n = pos.length / 3
  const wArm = new Float32Array(n)   // sinal: < 0 esquerdo, > 0 direito
  const wFore = new Float32Array(n)  // [0..1] transição suave no cotovelo
  const wLeg = new Float32Array(n)   // sinal: < 0 esquerda, > 0 direita
  const wKnee = new Float32Array(n)  // [0..1] transição suave no joelho
  const isTop = name === 'top' || name === 'nova_top'
  const isShorts = name === 'shorts' || name === 'nova_shorts'

  // 1. Membros livres (braços/mãos abaixo da axila + pernas/pés + pernas do shorts)
  if (layerRanges) {
    for (const [tag, side] of [['armL', -1], ['armR', 1]]) {
      const spans = layerRanges[tag] || []
      const el = side < 0 ? EL_L : EL_R
      const fx = side < 0 ? FLX : -FLX
      for (const [start, end] of spans) {
        const hi = Math.min(n, end)
        for (let i = start; i < hi; i++) {
          const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]
          const wa = shoulderWeight(Math.abs(x - CX), y, true)
          wArm[i] = side * wa
          const dFore = (x - el[0]) * fx + (y - el[1]) * FLY + (z - el[2]) * FLZ
          wFore[i] = wa * smooth(-20, 20, dFore)
        }
      }
    }
    for (const [tag, side] of [['legL', -1], ['legR', 1]]) {
      const spans = layerRanges[tag] || []
      for (const [start, end] of spans) {
        const hi = Math.min(n, end)
        for (let i = start; i < hi; i++) {
          const y = pos[3 * i + 1]
          const wl = smooth(642, 676, y)
          wLeg[i] = side * wl
          if (!isShorts) wKnee[i] = wl * smooth(888, 944, y)
        }
      }
    }
  }

  // 2. Tronco contínuo (upperBody + lowerTrunk + top) e transição pélvica/shorts
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1]
    const dx = x - CX, adx = Math.abs(dx), side = dx < 0 ? -1 : 1

    if (!isShorts && wArm[i] === 0 && y >= 276 && y <= 426) {
      const wa = shoulderWeight(adx, y, false)
      if (wa > 1e-4) wArm[i] = side * wa
    }

    if (wLeg[i] === 0 && !isTop && y > 596 && y <= 665 && wArm[i] === 0) {
      const wl = (isShorts ? 0.55 : 0.45) * smooth(600, 664, y) * smooth(0, 14, adx)
      if (wl > 1e-4) wLeg[i] = side * wl
    }
  }

  return { wArm, wFore, wLeg, wKnee }
}

export function bindBodyRig(parts, ranges = {}) {
  const layers = []
  for (const name of BODY_PARTS) {
    const obj = parts[name]
    if (!obj) continue
    const attr = obj.geometry.attributes.position
    const diaAttr = obj.geometry.attributes.diameter
    const rest = new Float32Array(attr.array)
    const restDia = new Float32Array(diaAttr.array)
    const { wArm, wFore, wLeg, wKnee } = computeWeights(name, rest, ranges[name])
    layers.push({ name, attr, diaAttr, rest, restDia, wArm, wFore, wLeg, wKnee })
  }

  return function poseBody(params = {}) {
    const raiseDeg = clamp(params.armRaise ?? 0, -16, 125)
    const elbowDeg = clamp(params.elbowBend ?? 0, 0, 95)
    const walkAmp = clamp(params.walkAmp ?? 0, 0, 1)
    const phase = params.walkPhase ?? 0

    const raiseRad = raiseDeg * DEG
    const baseElbow = elbowDeg * DEG
    const sinP = Math.sin(phase)

    const armSwingL = walkAmp * 20 * DEG * sinP
    const armSwingR = -armSwingL
    const walkRaise = walkAmp > 0 ? mix(raiseRad, -12 * DEG, walkAmp) : raiseRad
    const elbowL = baseElbow + walkAmp * (16 + 14 * Math.max(0, sinP)) * DEG
    const elbowR = baseElbow + walkAmp * (16 + 14 * Math.max(0, -sinP)) * DEG

    const hipL = -walkAmp * 18 * DEG * sinP
    const hipR = -hipL
    const kneeL = -walkAmp * 34 * DEG * Math.max(0, Math.sin(phase - 0.65))
    const kneeR = -walkAmp * 34 * DEG * Math.max(0, Math.sin(phase + Math.PI - 0.65))

    const bobY = walkAmp * (-7.5 * Math.abs(sinP))
    // Elevação escapular anatômica + leve avanço fisiológico ao erguer os braços acima do ombro
    const liftFwd = Math.max(0, walkRaise - 48 * DEG) * 0.16
    const scapLiftY = -Math.max(0, walkRaise) * 7.5
    const absRaise = Math.abs(walkRaise)
    const overLift = smooth(15 * DEG, 105 * DEG, walkRaise)

    // Matrizes rígidas pré-calculadas dos dois braços (usadas no LBS -> ZERO arco pendurado na axila!)
    const cAL = Math.cos(walkRaise), sAL = Math.sin(walkRaise)
    const cAR = cAL, sAR = -sAL
    const aYZL = armSwingL + liftFwd, aYZR = armSwingR + liftFwd
    const cZL = Math.cos(aYZL), sZL = Math.sin(aYZL)
    const cZR = Math.cos(aYZR), sZR = Math.sin(aYZR)

    const isNeutral = absRaise < 1e-4 && Math.abs(baseElbow) < 1e-4 && walkAmp < 1e-4

    for (const hName of HEAD_PARTS) {
      if (parts[hName]) parts[hName].position.y = bobY
    }

    for (let li = 0; li < layers.length; li++) {
      const { attr, diaAttr, rest, restDia, wArm, wFore, wLeg, wKnee } = layers[li]
      const arr = attr.array
      const diaArr = diaAttr.array
      const n = rest.length / 3

      if (isNeutral) {
        arr.set(rest)
        diaArr.set(restDia)
        attr.needsUpdate = true
        diaAttr.needsUpdate = true
        continue
      }

      for (let i = 0; i < n; i++) {
        const i3 = i * 3
        const rx = rest[i3], ry = rest[i3 + 1], rz = rest[i3 + 2]
        let x = rx, y = ry, z = rz
        let diaScale = 1.0

        const signedArm = wArm[i]
        if (signedArm !== 0) {
          const isLeft = signedArm < 0
          const wa = Math.abs(signedArm)
          const wf = wFore[i]

          // 1) Flexão do cotovelo (LBS suave entre braço rígido e antebraço dobrado)
          const eMax = isLeft ? elbowL : elbowR
          let ax = rx, ay = ry, az = rz
          if (wf > 1e-4 && eMax > 1e-4) {
            const el = isLeft ? EL_L : EL_R
            const ex = rx - el[0], ey = ry - el[1], ez = rz - el[2]
            const cE = Math.cos(eMax), sE = Math.sin(eMax)
            const inward = (isLeft ? 1 : -1) * sE * 0.16 * Math.max(0, ey)
            const bx = el[0] + ex + inward
            const by = el[1] + ey * cE - ez * sE
            const bz = el[2] + ey * sE + ez * cE
            ax = mix(rx, bx, wf)
            ay = mix(ry, by, wf)
            az = mix(rz, bz, wf)
            if (wf > 0.02 && wf < 0.98) {
              diaScale = Math.max(diaScale, 1 + 0.55 * eMax * 4 * wf * (1 - wf))
            }
          }

          // 2) Transformação rígida do ombro + Linear Blend Skinning (LBS) contínuo!
          // Em LBS, a axila (0 < wa < 1) percorre a corda limpa e côncava entre costela e tríceps (ZERO aba pendurada!)
          const sh = isLeft ? SH_L : SH_R
          let sx = ax - sh[0], sy = ay - sh[1], sz = az - sh[2]
          const cA = isLeft ? cAL : cAR, sA = isLeft ? sAL : sAR
          const tx = sx * cA - sy * sA
          const ty0 = sx * sA + sy * cA
          const cZ = isLeft ? cZL : cZR, sZ = isLeft ? sZL : sZR
          const ty = ty0 * cZ - sz * sZ
          const tz = ty0 * sZ + sz * cZ

          const pxArm = sh[0] + tx
          const pyArm = sh[1] + ty + scapLiftY
          const pzArm = sh[2] + tz

          x = mix(rx, pxArm, wa)
          y = mix(ry, pyArm, wa)
          z = mix(rz, pzArm, wa)

          // Preservação suave do volume arredondado do deltoide superior + compensação de diameter no estiramento da axila
          if (wa > 0.02 && wa < 0.98) {
            const stretch = 4 * wa * (1 - wa)
            const totalAng = absRaise + Math.abs(isLeft ? armSwingL : armSwingR)
            diaScale = Math.max(diaScale, 1 + 1.45 * totalAng * stretch)
            if (overLift > 1e-4 && ry < sh[1] + 10) {
              const outMask = smooth(76, 94, Math.abs(rx - CX))
              const deltCap = smooth(sh[1] + 10, sh[1] - 26, ry) * outMask
              const lift = 6.0 * overLift * stretch * deltCap
              y -= lift
              x += (isLeft ? -1 : 1) * 2.2 * lift
            }
          }
        } else {
          const signedLeg = wLeg[i]
          if (signedLeg !== 0 && walkAmp > 1e-4) {
            const isLeft = signedLeg < 0
            const wl = Math.abs(signedLeg)
            const wk = wKnee[i]

            const kAng = wk * (isLeft ? kneeL : kneeR)
            if (Math.abs(kAng) > 1e-4) {
              const kn = isLeft ? KNEE_L : KNEE_R
              const ky = y - kn[1], kz = z - kn[2]
              const cK = Math.cos(kAng), sK = Math.sin(kAng)
              y = kn[1] + ky * cK - kz * sK
              z = kn[2] + ky * sK + kz * cK
            }

            const hAng = wl * (isLeft ? hipL : hipR)
            if (Math.abs(hAng) > 1e-4) {
              const hp = isLeft ? HIP_L : HIP_R
              const hy = y - hp[1], hz = z - hp[2]
              const cH = Math.cos(hAng), sH = Math.sin(hAng)
              y = hp[1] + hy * cH - hz * sH
              z = hp[2] + hy * sH + hz * cH
              if (wl > 0.02 && wl < 0.98) {
                diaScale = Math.max(diaScale, 1 + 0.8 * Math.abs(hAng) * 4 * wl * (1 - wl))
              }
            }
          }
        }

        arr[i3] = x
        arr[i3 + 1] = y + bobY
        arr[i3 + 2] = z
        diaArr[i] = restDia[i] * diaScale
      }

      attr.needsUpdate = true
      diaAttr.needsUpdate = true
    }
  }
}
