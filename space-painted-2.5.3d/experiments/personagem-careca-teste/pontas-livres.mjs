// Extremidades 3D femininas anatômicas de acabamento final (mãos + pés descalços contínuos):
// - Palma contínua no referencial do antebraço (ARM_WRIST_LEFT), SEM calombo lateral acima do polegar!
// - Polegar nascendo na base do carpo/tenar (perto do punho) em oposição natural (+Z) e pronação anatômica
// - 4 dedos em proporção anatômica real (Médio mais longo > Indicador ≈ Anelar >> Mínimo curto),
//   com arco metacarpiano curvo, flexão suave em +Z, membranas sutis e unhas delicadas
// - Pés descalços longos e esguios fiéis a 02-perfil-careca.jpg (~146px de comprimento: calcanhar esculpido,
//   tendão de Aquiles contínuo sem degrau no tornozelo, peito do pé suave, arco medial e 5 artelhos em cascata)
import { CX, Y_SOLE, clamp, mix, mixRGB, smooth } from './paleta.mjs'
import { bodySkin } from './pele.mjs'
import { ARM_WRIST_LEFT } from './traje-livre.mjs'

const bell = x => Math.exp(-x * x)
const NAIL_TINT = [250, 218, 204]
const NAIL_RIM = [232, 184, 168]
const CREASE_SKIN = [204, 146, 126]

function at(path, i, t) {
  const a = path[Math.max(0, i - 1)]
  const b = path[i]
  const c = path[i + 1]
  const d = path[Math.min(i + 2, path.length - 1)]
  return b.map((x, k) =>
    x + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * x + 4 * c[k] - d[k] + t * (3 * (x - c[k]) + d[k] - a[k])))
  )
}

function sampleSpline(pts, t) {
  const n = pts.length - 1
  const u = clamp(t, 0, 1) * n
  const i = Math.min(n - 1, Math.floor(u))
  return at(pts, i, u - i)
}

// Dedo / polegar / artelho 3D contínuo ao longo de spline 3D com seção oval natural e ponta hemisférica lisa
function paintCurvedDigit(put, ctrlPts, rBase, rTip, opts, side) {
  const { isToe = false, isThumb = false, rollRad = 0 } = opts
  const mirrorX = lx => (side < 0 ? lx : CX + (CX - lx))
  let len = 0
  for (let i = 0; i < ctrlPts.length - 1; i++) {
    len += Math.hypot(
      ctrlPts[i + 1][0] - ctrlPts[i][0],
      ctrlPts[i + 1][1] - ctrlPts[i][1],
      ctrlPts[i + 1][2] - ctrlPts[i][2]
    )
  }
  const pitch = isToe ? 0.68 : 0.72
  const steps = Math.max(26, Math.ceil(len / (pitch * 0.68)))
  const count = isToe ? 24 : 26
  const cosR = Math.cos(rollRad), sinR = Math.sin(rollRad)

  for (const face of [1, -1]) {
    for (let j = 0; j <= count; j++) {
      const u = (2 * j) / count - 1
      const across = u * (1.42 - 0.42 * u * u)
      const arch = Math.pow(Math.max(0, 1 - u * u), 0.78)

      for (let k = 0; k <= steps; k++) {
        const q = k / steps
        const t = q < 0.72 ? q * (0.82 / 0.72) : 0.82 + 0.18 * Math.sin(((q - 0.72) / 0.28) * Math.PI * 0.5)

        const [cxL, cy, cz] = sampleSpline(ctrlPts, t)
        const [nxL, ny, nz] = sampleSpline(ctrlPts, Math.min(1, t + 0.02))
        const [pxL, py0, pz0] = sampleSpline(ctrlPts, Math.max(0, t - 0.02))
        let ux = nxL - pxL, uy = ny - py0, uz = nz - pz0
        const uLen = Math.hypot(ux, uy, uz) || 1
        ux /= uLen; uy /= uLen; uz /= uLen

        // Eixo dorsal (mão: dorso = -Z; pé: topo = -Y)
        let dx = 0, dy = isToe ? -1 : 0, dz = isToe ? 0 : -1
        const dotUD = ux * dx + uy * dy + uz * dz
        dx -= ux * dotUD; dy -= uy * dotUD; dz -= uz * dotUD
        const dLen = Math.hypot(dx, dy, dz) || 1
        dx /= dLen; dy /= dLen; dz /= dLen

        const sx0 = uy * dz - uz * dy
        const sy0 = uz * dx - ux * dz
        const sz0 = ux * dy - uy * dx

        // Pronação axial (usada para orientar o polegar organicamente)
        const sx = sx0 * cosR + dx * sinR
        const sy = sy0 * cosR + dy * sinR
        const sz = sz0 * cosR + dz * sinR
        const rx = dx * cosR - sx0 * sinR
        const ry = dy * cosR - sy0 * sinR
        const rz = dz * cosR - sz0 * sinR

        const cap = t > 0.85 ? Math.sqrt(Math.max(0.015, 1 - Math.pow((t - 0.85) / 0.15, 2))) : 1.0
        const knuckle = isToe
          ? 1 + 0.06 * bell((t - 0.68) / 0.22)
          : isThumb
            ? 1 + 0.08 * bell((t - 0.42) / 0.14) - 0.05 * bell((t - 0.66) / 0.12)
            : 1 + 0.05 * bell((t - 0.36) / 0.10) + 0.03 * bell((t - 0.68) / 0.09)
        const rLat = mix(rBase, rTip, Math.pow(t, 0.74)) * knuckle * cap
        const rDor = rLat * (isToe ? 0.78 : 0.84)

        const ox = cxL + sx * (across * rLat) + rx * (face * arch * rDor)
        let oy = cy + sy * (across * rLat) + ry * (face * arch * rDor)
        const oz = cz + sz * (across * rLat) + rz * (face * arch * rDor)
        if (isToe && oy > Y_SOLE) oy = Y_SOLE

        const x = mirrorX(ox)
        const sideAbs = Math.abs(across)
        const tRear = isToe
          ? (face > 0 ? 0.14 + 0.10 * (1 - arch) : 0.56)
          : (face < 0 ? 0.13 + 0.12 * (1 - arch) : 0.36 + 0.16 * arch)
        const baseC = bodySkin(tRear, sideAbs, 0, isToe ? 3 * t : 0)
        let col = mixRGB(baseC, [242, 156, 140], t > 0.76 ? 0.06 : 0.02)

        // Unha delicada e natural (tom pêssego-translúcido suave, ZERO retângulo branco!)
        const nailStart = isToe ? 0.58 : 0.76
        const isNail = face > 0 && arch > 0.52 && t > nailStart && t < 0.94 && sideAbs < 0.66
        if (isNail) {
          const nm = smooth(0.52, 0.78, arch) * (1 - smooth(0.46, 0.66, sideAbs)) * smooth(nailStart, nailStart + 0.05, t)
          col = mixRGB(col, mixRGB(NAIL_RIM, NAIL_TINT, 0.68), nm * 0.44)
        } else if (!isToe && face < 0 && arch > 0.38) {
          const crease = isThumb
            ? bell((t - 0.54) / 0.06)
            : bell((t - 0.36) / 0.05) + bell((t - 0.68) / 0.05)
          if (crease > 0.12) col = mixRGB(col, CREASE_SKIN, clamp(crease * 0.16, 0, 0.18))
        }

        put(x, oy, oz, col[0], col[1], col[2], pitch, 'base')
        put(x, oy, oz, col[0], col[1], col[2], pitch, 'pele')
      }
    }
  }
}

// Membrana orgânica fina (purlicue polegar-indicador e membranas interdigitais) usando bodySkin unificado!
function paintSkinWeb(put, edgeA, edgeB, thick0, thick1, pullScale, side) {
  const mirrorX = lx => (side < 0 ? lx : CX + (CX - lx))
  const nu = 22, nv = 24
  const pitch = 0.72
  for (let i = 0; i <= nu; i++) {
    const u = i / nu
    const a = sampleSpline(edgeA, u)
    const b = sampleSpline(edgeB, u)
    const archPull = Math.pow(u, 1.45) * pullScale
    for (let j = 0; j <= nv; j++) {
      const v = j / nv
      const bow = 4 * v * (1 - v)
      const cxL = mix(a[0], b[0], v) + bow * archPull * 0.42
      const cy = mix(a[1], b[1], v) - bow * archPull * 0.85
      const cz = mix(a[2], b[2], v)
      const halfT = mix(thick0, thick1, u) * (0.68 + 0.32 * (1 - bow))

      for (const face of [1, -1]) {
        const pz = cz + face * halfT
        const tRear = face > 0 ? 0.14 + 0.08 * bow : 0.44 + 0.08 * bow
        const c = bodySkin(tRear, 0.25 * bow, 0, -4 * (1 - u) * bow)
        put(mirrorX(cxL), cy, pz, c[0], c[1], c[2], pitch, 'base')
        put(mirrorX(cxL), cy, pz, c[0], c[1], c[2], pitch, 'pele')
      }
      if (i === nu) {
        for (let k = -2; k <= 2; k++) {
          const pz = cz + (k / 2) * halfT
          const c = bodySkin(0.32, 0.45, 0, -4)
          put(mirrorX(cxL), cy, pz, c[0], c[1], c[2], pitch, 'base')
          put(mirrorX(cxL), cy, pz, c[0], c[1], c[2], pitch, 'pele')
        }
      }
    }
  }
}

function paintHands(put, mark) {
  // Referencial 3D exato da palma esquerda a partir do centro do punho ARM_WRIST_LEFT (211, 594, 12.5)
  const W = ARM_WRIST_LEFT
  // Base exata do antebraço em s=1.0 (casa 0.00px e 0.00° com paintArms -> ZERO sulco no punho em Argila!)
  let twX = -25.5, twY = 42.0, twZ = 4.0
  const twLen = Math.hypot(twX, twY, twZ)
  twX /= twLen; twY /= twLen; twZ /= twLen
  let fwX = -twX * twZ, fwY = -twY * twZ, fwZ = 1 - twZ * twZ
  const fwLen = Math.hypot(fwX, fwY, fwZ)
  fwX /= fwLen; fwY /= fwLen; fwZ /= fwLen
  const lwX = twY * fwZ - twZ * fwY
  const lwY = twZ * fwX - twX * fwZ
  const lwZ = twX * fwY - twY * fwX

  let ux = 182.0 - W.x, uy = 646.0 - W.y, uz = 14.5 - W.z
  const palmLen = Math.hypot(ux, uy, uz)
  ux /= palmLen; uy /= palmLen; uz /= palmLen

  // Normal palmar (+Z com levíssima inclinação relaxada para dentro ~9°, entrando suavemente após o punho!)
  let nzX = 0.14, nzY = 0, nzZ = 0.99
  const dotNU = nzX * ux + nzY * uy + nzZ * uz
  nzX -= ux * dotNU; nzY -= uy * dotNU; nzZ -= uz * dotNU
  const nLen = Math.hypot(nzX, nzY, nzZ) || 1
  nzX /= nLen; nzY /= nLen; nzZ /= nLen

  // Eixo radial-ulnar S da palma (S < 0 = lado do polegar/externo; S > 0 = lado do mínimo/interno)
  const sx = uy * nzZ - uz * nzY
  const sy = uz * nzX - ux * nzZ
  const sz = ux * nzY - uy * nzX

  // Perfil anatômico limpo da palma (tangente C¹ suave em dist=0..7 casa 100% com ARM_WRIST_LEFT!)
  // [dist_px, sOffset, halfW_radial, halfW_ulnar, zFront, zBack]
  const palmProfile = [
    [ 0.0,   0.0, 19.2, 19.2, 12.8, 12.2], // punho exato (casa 100% com ARM_WRIST_LEFT!)
    [ 6.5,  -0.1, 19.3, 19.2, 12.2, 11.4], // continuação tangencial C¹ do antebraço (ZERO degrau!)
    [16.0,  -0.4, 20.9, 19.9, 11.4, 10.2], // carpo esguio (sem calombo!)
    [29.0,  -0.6, 22.8, 21.5, 10.3,  9.2], // palma média feminina
    [43.5,   0.0, 23.4, 22.4,  9.2,  8.4], // metacarpos
    [54.5,   0.6, 22.4, 21.2,  7.8,  7.2], // crista dos nós dos dedos
    [61.5,   0.8, 17.5, 16.5,  4.8,  4.5], // fechamento arredondado sob a base dos 4 dedos
    [64.5,   0.8,  7.5,  7.5,  2.0,  2.0],
  ]

  // Polegar anatômico nascendo na BASE DO CARPO/TENAR (perto do punho, y=602!) em oposição natural (+Z)
  // Ângulo ~45° abrindo suavemente do indicador, fiel a 01-frente-careca.jpg!
  const thumbSpline = [
    [200.5, 602.5, 13.8], // raiz carpometacarpal fundida dentro do punho/tenar!
    [181.5, 615.0, 17.8], // metacarpo do polegar (forma a silhueta radial contínua da mão!)
    [159.5, 626.5, 22.0], // articulação MCP -> falange proximal em oposição (+Z)
    [138.5, 634.5, 24.8], // falange distal delicada e proporcional
  ]

  // 4 dedos com proporções anatômicas reais (Médio 73px > Indicador 64px ≈ Anelar 63px >> Mínimo 47px!)
  // + arco metacarpiano curvo + leve flexão relaxada em +Z
  const fingers4 = [
    // Indicador (~64px)
    { r0: 5.9, r1: 3.8, pts: [[167.5, 638.5, 14.8], [157.5, 658.0, 17.0], [148.0, 677.5, 19.4], [139.0, 695.5, 21.4]] },
    // Médio (~73px — claramente o mais longo!)
    { r0: 6.1, r1: 3.9, pts: [[178.0, 645.5, 14.6], [170.5, 669.5, 16.8], [163.0, 693.0, 19.2], [156.0, 714.5, 21.6]] },
    // Anelar (~63px — mais curto que o médio!)
    { r0: 5.7, r1: 3.6, pts: [[189.0, 647.5, 14.0], [184.5, 668.5, 16.2], [180.0, 689.0, 18.5], [175.5, 707.5, 20.6]] },
    // Mínimo (~47px — claramente o mais curto, terminando na altura da última falange do anelar!)
    { r0: 4.9, r1: 3.1, pts: [[199.0, 643.5, 13.0], [198.2, 660.0, 15.0], [197.2, 676.0, 17.2], [196.0, 690.0, 19.2]] },
  ]

  // Membrana tenar (purlicue) suave e côncava ligando o polegar ao indicador
  const webThumbEdge = [[182.0, 618.0, 16.6], [172.0, 625.0, 18.6], [161.5, 630.0, 20.2]]
  const webIndexEdge = [[175.5, 631.5, 15.2], [169.0, 641.5, 16.2], [162.5, 651.5, 17.4]]

  for (const side of [-1, 1]) {
    mark(side < 0 ? 'armL' : 'armR', () => {
      const mirrorX = lx => (side < 0 ? lx : CX + (CX - lx))

      // 1. Palma esculpida com arco metacarpiano real e eminência tenar suave
      const pitch = 0.74
      const count = 82
      for (const face of [1, -1]) {
        for (let j = 0; j <= count; j++) {
          const sLin = (2 * j) / count - 1
          // Amostragem adensada nas bordas laterais (|u|->1) para fechamento 100% sólido em perfil!
          const u = Math.sign(sLin) * (1 - Math.pow(1 - Math.abs(sLin), 1.45))
          const across = u * (1.42 - 0.42 * u * u)
          const arch = Math.pow(Math.max(0, 1 - u * u), 0.72)

          for (let i = 0; i < palmProfile.length - 1; i++) {
            const steps = Math.max(10, Math.ceil((palmProfile[i + 1][0] - palmProfile[i][0] + 2) / (0.70 * pitch)))
            for (let k = 0; k < steps; k++) {
              const t = k / steps
              const [dist, sOff, hwR, hwU, zf, zb] = at(palmProfile, i, t)
              const vGlobal = clamp(dist / 62.0, 0, 1)

              // Arco distal anatômico: lado do dedo mínimo recua ~6px em relação ao médio!
              const ulnarRecess = smooth(0.25, 1.0, across) * smooth(0.45, 0.95, vGlobal) * 5.8
              const dEff = dist - ulnarRecess

              const qS = sOff + across * (across < 0 ? hwR : hwU)
              const thenar = face > 0 && across < 0.05
                ? bell((across + 0.56) / 0.44) * bell((vGlobal - 0.34) / 0.28) * 4.2 * arch
                : 0
              const hypothenar = face > 0 && across > 0.25
                ? bell((across - 0.68) / 0.34) * bell((vGlobal - 0.46) / 0.28) * 1.8 * arch
                : 0
              const palmCup = face > 0
                ? bell(across / 0.46) * bell((vGlobal - 0.58) / 0.24) * 2.0 * arch
                : 0
              const knuckleBump = face < 0 && vGlobal > 0.68
                ? bell((vGlobal - 0.86) / 0.11) * (0.5 + 0.5 * Math.cos(across * Math.PI * 3.5)) * 1.1 * arch
                : 0

              const qN = face * arch * (face > 0 ? zf : zb) + thenar + hypothenar - palmCup - knuckleBump
              // Transição C¹ da base local do punho (lw, fw) para a base relaxada da palma (s, nz) em dist=0..24
              const fb = smooth(0, 24, dEff)
              const bx = mix(lwX, sx, fb), by = mix(lwY, sy, fb), bz = mix(lwZ, sz, fb)
              const nx = mix(fwX, nzX, fb), ny = mix(fwY, nzY, fb), nz = mix(fwZ, nzZ, fb)
              const ax = mix(twX, ux, fb), ay = mix(twY, uy, fb), az = mix(twZ, uz, fb)
              const ox = W.x + ax * dEff + bx * qS + nx * qN
              const oy = W.y + ay * dEff + by * qS + ny * qN
              const oz = W.z + az * dEff + bz * qS + nz * qN
              const px = mirrorX(ox)

              const sideAbs = Math.abs(across)
              const fNorm = face * arch
              const tRearArm = 0.14 + 0.46 * smooth(0, 1, (-fNorm + 0.15) / 0.72)
              const tRearPalm = 0.14 + 0.44 * (face < 0 ? 0.82 * arch + 0.15 : 0.14 * (1 - arch))
              const wBlend = smooth(0, 20, dEff)
              const tRear = mix(tRearArm, tRearPalm, wBlend)
              const rim = bell((sideAbs - 0.94) / 0.08) * (1 - wBlend)
              const extra = -(palmCup > 0.4 ? 3.5 : 0) * wBlend
              let col = bodySkin(tRear, sideAbs, rim, extra)
              if (face > 0) col = mixRGB(col, [242, 156, 140], 0.04 * wBlend)
              if (face > 0 && arch > 0.45 && vGlobal > 0.16 && vGlobal < 0.82) {
                const heartLine = bell((vGlobal - (0.72 - across * 0.12)) / 0.032) * (1 - smooth(0.48, 0.85, sideAbs))
                const lifeLine = bell((across + 0.22 - (vGlobal - 0.30) * 0.58) / 0.055) * smooth(0.18, 0.62, vGlobal) * (1 - smooth(0.60, 0.78, vGlobal))
                const cr = clamp((heartLine * 0.10 + lifeLine * 0.09), 0, 0.12)
                if (cr > 0.015) col = mixRGB(col, CREASE_SKIN, cr)
              }

              put(px, oy, oz, col[0], col[1], col[2], pitch, 'base')
              put(px, oy, oz, col[0], col[1], col[2], pitch, 'pele')
            }
          }
        }
      }

      // 2. Membrana tenar (purlicue) orgânica e fina
      paintSkinWeb(put, webThumbEdge, webIndexEdge, 4.4, 1.8, 3.8, side)

      // 3. Membranas interdigitais delicadas entre os 4 dedos
      for (let f = 0; f < 3; f++) {
        const a0 = fingers4[f].pts[0], a1 = fingers4[f].pts[1]
        const b0 = fingers4[f + 1].pts[0], b1 = fingers4[f + 1].pts[1]
        const eA = [a0, [mix(a0[0], a1[0], 0.34), mix(a0[1], a1[1], 0.34), mix(a0[2], a1[2], 0.34)]]
        const eB = [b0, [mix(b0[0], b1[0], 0.34), mix(b0[1], b1[1], 0.34), mix(b0[2], b1[2], 0.34)]]
        paintSkinWeb(put, eA, eB, 3.4, 1.4, 2.6, side)
      }

      // 4. Polegar anatômico em oposição e pronação suave (~35°)
      paintCurvedDigit(put, thumbSpline, 8.6, 4.7, { isThumb: true, rollRad: -0.60 }, side)

      // 5. Os 4 dedos em proporção anatômica real
      for (const f of fingers4) {
        paintCurvedDigit(put, f.pts, f.r0, f.r1, {}, side)
      }
    })
  }
}

// Pé descalço feminino longo e esguio fiel a 02-perfil-careca.jpg (~146px: calcanhar -38 até dedão +108!):
// - Estação 0 (y=1170) e Estação 1 (y=1176) casam C¹ (0.00px + mesma tangente) com legs (xc=357, hw=21.0, f=16.5, back=-26.5, l=-5.0)!
// - Tendão de Aquiles delgado atrás -> calcanhar arredondado -> peito do pé em rampa suave (~34°) -> arco medial -> antepé elegante!
// [lxc, hw, ySide, zSide, yDorsal, zDorsal, yPlantar, zPlantar]
const footLeft = [
  [357.0, 21.0, 1170,  -5.0, 1170,  16.5, 1170, -26.5], // junção C¹ exata com legs em y=1170!
  [356.9, 21.0, 1176,  -5.0, 1176,  16.9, 1176, -26.5], // tangente vertical C¹ idêntica à canela (ZERO anel em Argila!)
  [356.6, 20.7, 1185,  -5.1, 1183,  21.4, 1187, -27.8], // curva suave para o peito do pé e tendão de Aquiles
  [356.1, 20.0, 1196,  -4.2, 1190,  30.8, 1201, -33.2], // região dos maléolos e início do calcanhar
  [355.3, 19.3, 1209,   0.5, 1198,  43.2, 1218, -37.2], // bulbo posterior arredondado do calcanhar
  [354.2, 19.8, 1218,  13.0, 1204,  56.5, 1229, -27.0], // base do calcanhar apoiando no chão
  [352.6, 21.4, 1219,  29.0, 1209,  67.5, 1229,  -4.0], // mediopé (arco medial esculpido por baixo!)
  [350.6, 24.4, 1219,  46.0, 1213,  76.5, 1230,  26.0], // transição para o antepé
  [348.5, 27.2, 1220,  62.0, 1216,  83.5, 1230,  54.0], // cabeça dos metatarsos (bola do pé no chão!)
  [347.2, 26.8, 1221,  73.0, 1218,  87.5, 1230,  71.0], // linha da raiz dos 5 dedos
  [347.2, 11.0, 1223,  80.5, 1221,  85.0, 1229,  79.5], // fechamento interno suave sob a base dos dedos
]

function paintBareFeet(put, mark) {
  // 5 artelhos anatômicos em cascata diagonal (lado medial/dedão em x≈368 -> lado lateral/mindinho em x≈324)
  // Estendem-se de z=74 até z=108 (comprimento real fiel a 02-perfil-careca.jpg!)
  const leftToes = [
    // 1º dedo (Hálux / dedão — medial, mais longo e cheio, z até 108.5!)
    { r0: 7.4, r1: 5.9, pts: [[367.5, 1221.2, 73.0], [368.0, 1222.2, 85.0], [368.4, 1223.2, 97.5], [368.6, 1224.2, 108.5]] },
    // 2º dedo (esguio, quase no comprimento do dedão, z até 106.0)
    { r0: 4.9, r1: 3.9, pts: [[355.0, 1221.8, 75.0], [355.0, 1222.8, 86.0], [355.0, 1223.8, 96.5], [355.0, 1224.6, 106.0]] },
    // 3º dedo (z até 100.5)
    { r0: 4.5, r1: 3.5, pts: [[344.8, 1221.8, 72.5], [344.6, 1222.8, 82.5], [344.4, 1223.8, 92.0], [344.2, 1224.6, 100.5]] },
    // 4º dedo (z até 93.5)
    { r0: 4.1, r1: 3.2, pts: [[335.2, 1221.4, 68.5], [334.8, 1222.4, 77.5], [334.4, 1223.4, 86.0], [334.0, 1224.4, 93.5]] },
    // 5º dedo (mindinho — lateral, mais curto e delicadamente curvado para dentro, z até 84.5)
    { r0: 3.7, r1: 2.9, pts: [[325.8, 1221.0, 63.0], [325.4, 1222.0, 70.5], [325.2, 1223.0, 78.0], [325.6, 1224.0, 84.5]] },
  ]

  for (const side of [-1, 1]) {
    mark(side < 0 ? 'legL' : 'legR', () => {
      const mirrorX = lx => (side < 0 ? lx : CX + (CX - lx))

      for (const dorsal of [true, false]) {
        // Amostragem fortemente adensada junto às bordas laterais (|u|->1) para ELIMINAR 100% qualquer fresta no perfil do tornozelo!
        const count = 176
        for (let j = 0; j <= count; j++) {
          const sLin = (2 * j) / count - 1
          const u = Math.sign(sLin) * (1 - Math.pow(1 - Math.abs(sLin), 1.85))
          const across = u * (1.42 - 0.42 * u * u)
          // Oval cheio (expoente 0.72) com d(arch)/dj suave graças ao adensamento em |u|->1!
          const arch = Math.pow(Math.max(0, 1 - u * u), 0.72)

          for (let i = 0; i < footLeft.length - 1; i++) {
            const steps = [16, 22, 24, 26, 28, 30, 32, 32, 28, 22][i]
            for (let k = 0; k < steps; k++) {
              const [lxc, hw, yS, zS, yD, zD, yP, zP] = at(footLeft, i, k / steps)
              let depth = mix(zS, dorsal ? zD : zP, arch)

              // Assimetria anatômica do antepé: lado do dedão (across > 0) avança mais que o lado do mindinho (across < 0)!
              const toeSlope = smooth(42, 78, depth) * across * 7.5
              depth += toeSlope

              // Arco plantar medial suave sob o mediopé (across > 0 = lado interno do pé esquerdo!)
              const medialArch = !dorsal && across > -0.1
                ? smooth(-0.1, 0.85, across) * bell((depth - 14) / 22) * 5.2 * arch
                : 0
              let py = mix(yS, dorsal ? yD : yP, arch) - medialArch
              if (py > Y_SOLE) py = Y_SOLE

              // Maléolos sutis do tornozelo (interno um pouco mais alto em y=1182, externo em y=1188)
              const ankleBlend = smooth(1170, 1196, py)
              const malleolusIn = across > 0.55 ? bell((py - 1182) / 5.5) * bell((depth + 6) / 6.5) * 1.3 * ankleBlend : 0
              const malleolusOut = across < -0.55 ? bell((py - 1188) / 5.5) * bell((depth + 9) / 6.5) * 1.1 * ankleBlend : 0

              const lx = lxc + across * (hw + malleolusIn + malleolusOut)
              const px = mirrorX(lx)

              const sideAbs = Math.abs(across)
              // Sombreamento 100% idêntico ao de legs em y=1170 (ZERO linha de cor no tornozelo em Costas/Perfil/¾!)
              const uEq = dorsal ? 0.25 * (1 - across) : 0.75 + 0.25 * across
              const tRearLeg = 0.14 + 0.46 * smooth(0, 1, (uEq - 0.28) / 0.36) * (1 - 0.34 * bell((uEq - 0.74) / 0.18))
              const tRearFoot = dorsal ? 0.14 + 0.10 * (1 - arch) : 0.54 + 0.16 * arch
              const tRear = mix(tRearLeg, tRearFoot, ankleBlend)
              const heelSh = 1 - smooth(-39, -12, depth)
              const soleSh = smooth(1224, 1230, py)
              const archSh = !dorsal ? clamp(medialArch / 5.2, 0, 1) : 0
              const extraFoot = -8 * heelSh - 10 * soleSh - 8 * archSh + 4 * smooth(-8, 74, depth) * smooth(1176, 1210, py)
              const extra = extraFoot * ankleBlend
              const c = bodySkin(tRear, sideAbs, bell((sideAbs - 0.94) / 0.075), extra)

              put(px, py, depth, c[0], c[1], c[2], 0.88, 'base')
              put(px, py, depth, c[0], c[1], c[2], 0.88, 'pele')
            }
          }
        }
      }

      for (const toe of leftToes) {
        paintCurvedDigit(put, toe.pts, toe.r0, toe.r1, { isToe: true }, side)
      }
    })
  }
}

export function extremos(put, mark = (_, fn) => fn()) {
  paintHands(put, mark)
  paintBareFeet(put, mark)
}
