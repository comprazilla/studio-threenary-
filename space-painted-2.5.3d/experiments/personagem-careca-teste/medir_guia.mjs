import { fileURLToPath } from 'node:url'
import { readFile, writeFile } from 'node:fs/promises'

const { chromium } = await import('/usr/local/share/bun-global/node_modules/playwright/index.mjs')

const imgBytes = await readFile(new URL('01-frente-careca.jpg', import.meta.url))
const imgDataUrl = 'data:image/jpeg;base64,' + imgBytes.toString('base64')

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
})

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } })
  const result = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const W = img.naturalWidth, H = img.naturalHeight
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, W, H)

    const px = (x, y) => {
      const xi = Math.max(0, Math.min(W - 1, Math.round(x)))
      const yi = Math.max(0, Math.min(H - 1, Math.round(y)))
      const i = (yi * W + xi) * 4
      return [data[i], data[i + 1], data[i + 2]]
    }
    const isFg = (x, y) => {
      const [r, g, b] = px(x, y)
      return (255 - r) + (255 - g) + (255 - b) > 28
    }
    const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b

    let yCrown = H, ySole = 0
    const rowSegs = Array.from({ length: H }, () => [])
    for (let y = 0; y < H; y++) {
      let inRun = false, start = 0
      for (let x = 0; x < W; x++) {
        const fg = isFg(x, y)
        if (fg && !inRun) { inRun = true; start = x }
        else if (!fg && inRun) { inRun = false; if (x - start >= 3) rowSegs[y].push([start, x - 1]) }
      }
      if (inRun && W - start >= 3) rowSegs[y].push([start, W - 1])
      if (rowSegs[y].length) {
        if (y < yCrown) yCrown = y
        if (y > ySole) ySole = y
      }
    }

    const headMids = []
    for (let y = yCrown + 15; y < yCrown + 95; y++) {
      if (rowSegs[y].length === 1) headMids.push((rowSegs[y][0][0] + rowSegs[y][0][1]) / 2)
    }
    headMids.sort((a, b) => a - b)
    const cx = headMids[Math.floor(headMids.length / 2)]

    const centerSpan = (y) => {
      for (const [a, b] of rowSegs[y]) if (a <= cx && b >= cx) return [a, b]
      return null
    }

    // Color classifiers tuned to 01-frente-careca.jpg
    const isShortsBlue = (r, g, b) => b > r + 6 && b > 140 && r > 115 && r < 215 && g > 130 && g < 220
    const isTopFabric = (r, g, b) => {
      const sat = Math.max(r, g, b) - Math.min(r, g, b)
      return sat < 26 && lum(r, g, b) > 165 && lum(r, g, b) < 246
    }
    const isSkin = (r, g, b) => r > 165 && r - b > 34 && r > g + 12

    // Neck narrowest span (y in 230..280)
    let neckMinW = 9999, yNeck = 250
    for (let y = yCrown + 155; y < yCrown + 220; y++) {
      const sp = centerSpan(y)
      if (sp && sp[1] - sp[0] < neckMinW) { neckMinW = sp[1] - sp[0]; yNeck = y }
    }

    // Chin: darkest outline line on centerline above neck (search yNeck - 2 down to yCrown + 140)
    let yChin = yNeck - 10, chinMinL = 255
    for (let y = yNeck - 1; y >= yCrown + 150; y--) {
      const L = lum(...px(cx, y))
      if (L < 120) { yChin = y; chinMinL = L; break }
    }
    const headH = yChin - yCrown

    // Inspect centerline luminance profile from crown + 110 to yChin + 4
    const centerScan = []
    for (let y = yCrown + 110; y <= yChin + 4; y++) {
      const [r, g, b] = px(cx, y)
      centerScan.push({ y, L: +lum(r, g, b).toFixed(1), r, g, b })
    }

    // Eyes: locate pupil/iris centroid strictly below brows (y in yCrown+80 .. yCrown+115)
    const findEye = (sign) => {
      const x0 = Math.round(cx + (sign < 0 ? -68 : 16))
      const x1 = Math.round(cx + (sign < 0 ? -16 : 68))
      const y0 = yCrown + 76, y1 = yCrown + 112
      // Pupil + iris: dark warm pixels below upper lash (find white sclera vertical band first)
      let scMinX = W, scMaxX = 0, scMinY = H, scMaxY = 0
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const [r, g, b] = px(x, y)
          if (lum(r, g, b) > 232 && (r - b) < 16) {
            if (x < scMinX) scMinX = x; if (x > scMaxX) scMaxX = x
            if (y < scMinY) scMinY = y; if (y > scMaxY) scMaxY = y
          }
        }
      }
      // Iris: inside vertical band [scMinY - 3, scMaxY + 3], pixels darker than skin with warm hue
      let sx = 0, sy = 0, cnt = 0, ix0 = W, ix1 = 0, iy0 = H, iy1 = 0
      for (let y = Math.max(y0, scMinY - 2); y <= Math.min(y1, scMaxY + 3); y++) {
        for (let x = scMinX; x <= scMaxX; x++) {
          const [r, g, b] = px(x, y)
          const L = lum(r, g, b)
          if (L < 175 && y >= scMinY - 1) {
            sx += x; sy += y; cnt++
            if (x < ix0) ix0 = x; if (x > ix1) ix1 = x
            if (y < iy0) iy0 = y; if (y > iy1) iy1 = y
          }
        }
      }
      // Dark pupil center (darkest pixel inside iris)
      let pxSum = 0, pySum = 0, pCnt = 0
      for (let y = iy0 + 2; y <= iy1 - 1; y++) {
        for (let x = ix0 + 2; x <= ix1 - 2; x++) {
          if (lum(...px(x, y)) < 68) { pxSum += x; pySum += y; pCnt++ }
        }
      }
      // Lash horizontal extent
      let lx0 = W, lx1 = 0, lTop = H
      for (let y = scMinY - 6; y <= scMinY + 5; y++) {
        for (let x = x0 - 6; x <= x1 + 6; x++) {
          if (lum(...px(x, y)) < 90) {
            if (x < lx0) lx0 = x; if (x > lx1) lx1 = x
            if (y < lTop) lTop = y
          }
        }
      }
      return {
        cx: +(pCnt ? pxSum / pCnt : sx / Math.max(1, cnt)).toFixed(1),
        cy: +(pCnt ? pySum / pCnt : sy / Math.max(1, cnt)).toFixed(1),
        irisX0: ix0, irisX1: ix1, irisY0: iy0, irisY1: iy1,
        irisR: +((ix1 - ix0) / 2).toFixed(1),
        scleraX0: scMinX, scleraX1: scMaxX,
        lashX0: lx0, lashX1: lx1,
        lidTopY: lTop, lidBotY: scMaxY,
      }
    }
    const eyeL = findEye(-1)
    const eyeR = findEye(1)

    // Brows strictly above lTop - 4
    const findBrow = (eye) => {
      const pts = []
      for (let x = Math.round(eye.lashX0 - 4); x <= Math.round(eye.lashX1 + 4); x += 2) {
        let sy = 0, c = 0
        for (let y = eye.lidTopY - 22; y <= eye.lidTopY - 6; y++) {
          if (lum(...px(x, y)) < 155) { sy += y; c++ }
        }
        if (c >= 2) pts.push([x, +(sy / c).toFixed(1)])
      }
      return pts
    }
    const browL = findBrow(eyeL)
    const browR = findBrow(eyeR)

    // Nose nostrils: darkest pair around eyeL.cy + 25..42 near cx ± 8
    let yNose = Math.round(eyeL.cy + 32), noseScore = 999
    for (let y = Math.round(eyeL.cy + 22); y <= Math.round(eyeL.cy + 44); y++) {
      let minL = 255
      for (let dx = -7; dx <= 7; dx++) minL = Math.min(minL, lum(...px(cx + dx, y)))
      if (minL < noseScore) { noseScore = minL; yNose = y }
    }

    // Mouth parting line: darkest horizontal dip between yNose + 10 and yChin - 14
    let yMouth = Math.round(yNose + 18), mouthScore = 999
    for (let y = yNose + 10; y <= yChin - 14; y++) {
      const L = lum(...px(cx, y))
      if (L < mouthScore) { mouthScore = L; yMouth = y }
    }
    let mouthX0 = cx, mouthX1 = cx
    for (let x = Math.round(cx); x >= Math.round(cx - 32); x--) {
      let minL = 255
      for (let dy = -2; dy <= 2; dy++) minL = Math.min(minL, lum(...px(x, yMouth + dy)))
      if (minL < 185) mouthX0 = x; else if (cx - x > 6) break
    }
    for (let x = Math.round(cx); x <= Math.round(cx + 32); x++) {
      let minL = 255
      for (let dy = -2; dy <= 2; dy++) minL = Math.min(minL, lum(...px(x, yMouth + dy)))
      if (minL < 185) mouthX1 = x; else if (x - cx > 6) break
    }

    // Top neckline center, top bottom hem, navel, shorts top, crotch, shorts bot
    let yTopNeckCenter = 0, yTopBot = 0, yShortsTop = 0, yCrotch = 0, yShortsBot = 0
    for (let y = yNeck + 30; y < ySole; y++) {
      const [r, g, b] = px(cx, y)
      if (!yTopNeckCenter && isTopFabric(r, g, b)) yTopNeckCenter = y
      if (yTopNeckCenter && !yTopBot && y > yTopNeckCenter + 60 && isSkin(r, g, b)) yTopBot = y - 1
      if (yTopBot && !yShortsTop && isShortsBlue(r, g, b)) yShortsTop = y
    }
    // Navel: darker spot along cx between yTopBot + 10 and yShortsTop - 4
    let yNavel = Math.round((yTopBot + yShortsTop) / 2), navMinL = 255
    for (let y = yTopBot + 12; y <= yShortsTop - 3; y++) {
      const L = lum(...px(cx, y))
      if (L < navMinL) { navMinL = L; yNavel = y }
    }
    for (let y = yShortsTop + 30; y < ySole; y++) {
      if (!isFg(cx, y) && !isFg(cx, y + 4) && !isFg(cx, y + 8)) { yCrotch = y - 1; break }
    }
    for (let y = yShortsTop; y < yCrotch + 80; y++) {
      for (let x = Math.round(cx - 220); x <= Math.round(cx + 220); x++) {
        if (isShortsBlue(...px(x, y))) yShortsBot = Math.max(yShortsBot, y)
      }
    }

    // Top neckline curve & top bottom hem curve & top left/right outline
    const topNeckCurve = [], topBotCurve = [], topWidthByY = []
    for (let x = Math.round(cx - 110); x <= Math.round(cx + 110); x += 4) {
      let minY = 9999, maxY = -1
      for (let y = yNeck + 10; y < yShortsTop - 10; y++) {
        if (isTopFabric(...px(x, y))) {
          if (minY === 9999) minY = y
          maxY = y
        }
      }
      if (minY < 9999) topNeckCurve.push([x, minY])
      if (maxY > 0) topBotCurve.push([x, maxY])
    }
    for (let y = yNeck + 15; y <= yTopBot + 2; y += 3) {
      let minX = W, maxX = 0
      for (let x = Math.round(cx - 130); x <= Math.round(cx + 130); x++) {
        if (isTopFabric(...px(x, y))) { if (x < minX) minX = x; if (x > maxX) maxX = x }
      }
      if (maxX > minX) topWidthByY.push([y, minX, maxX])
    }

    // Shorts hem curve & waistband curve
    const shortsTopCurve = [], shortsHemCurve = []
    for (let x = Math.round(cx - 190); x <= Math.round(cx + 190); x += 4) {
      let minY = 9999, maxY = -1
      for (let y = yTopBot + 10; y < yShortsBot + 15; y++) {
        if (isShortsBlue(...px(x, y))) {
          if (minY === 9999) minY = y
          maxY = y
        }
      }
      if (minY < 9999) shortsTopCurve.push([x, minY])
      if (maxY > 0) shortsHemCurve.push([x, maxY])
    }

    // Armpit
    let yArmpit = 0
    for (let y = yNeck + 30; y < yShortsTop; y++) {
      if (rowSegs[y].length >= 3) { yArmpit = y; break }
    }

    // Head + ears profile
    const headProfile = []
    for (let y = yCrown; y <= yChin + 4; y += 2) {
      const sp = centerSpan(y)
      if (sp) headProfile.push([y, sp[0], sp[1]])
    }
    // Ears: find rows where outer width protrudes past cheek contour (y in 150..205)
    // Measure cheek inner line (dark line separating ear from cheek)
    const earBounds = { y0: 150, y1: 205, outerL: W, outerR: 0 }
    for (const [y, a, b] of headProfile) {
      if (y >= 150 && y <= 205) {
        if (a < earBounds.outerL) earBounds.outerL = a
        if (b > earBounds.outerR) earBounds.outerR = b
      }
    }

    // Full trunk profile from yChin to yCrotch
    const torsoProfile = []
    for (let y = yChin; y <= yCrotch; y += 2) {
      const sp = centerSpan(y)
      if (sp) torsoProfile.push([y, sp[0], sp[1]])
    }

    // Arms (both sides, including shoulder curve above yArmpit!)
    const armL = [], armR = []
    for (let y = yNeck + 24; y < yCrotch + 160; y += 2) {
      const segs = rowSegs[y]
      if (y < yArmpit) {
        const sp = centerSpan(y)
        if (sp) { armL.push([y, sp[0], null]); armR.push([y, null, sp[1]]) }
      } else {
        const leftSegs = segs.filter(([a, b]) => b < cx - 55)
        const rightSegs = segs.filter(([a, b]) => a > cx + 55)
        if (leftSegs.length) armL.push([y, leftSegs[0][0], leftSegs[leftSegs.length - 1][1]])
        if (rightSegs.length) armR.push([y, rightSegs[0][0], rightSegs[rightSegs.length - 1][1]])
      }
    }

    // Legs from yCrotch to ySole
    const legL = [], legR = []
    for (let y = yCrotch; y <= ySole; y += 2) {
      const segs = rowSegs[y]
      const lSeg = segs.find(([a, b]) => b <= cx + 3 && b > cx - 180 && a > cx - 220)
      const rSeg = segs.find(([a, b]) => a >= cx - 3 && a < cx + 180 && b < cx + 220)
      if (lSeg) legL.push([y, lSeg[0], lSeg[1]])
      if (rSeg) legR.push([y, rSeg[0], rSeg[1]])
    }

    // Hands & 5 finger tips
    const analyzeHand = (isLeft) => {
      const xMin = isLeft ? 0 : Math.round(cx + 150)
      const xMax = isLeft ? Math.round(cx - 150) : W - 1
      const yMin = Math.round(yShortsTop + 10)
      const yMax = Math.round(yCrotch + 150)
      let bestWristW = 9999, wristY = yMin, wristX = isLeft ? xMax : xMin
      for (let y = yMin; y < yMin + 130; y += 2) {
        const segs = rowSegs[y].filter(([a, b]) => isLeft ? b < cx - 120 : a > cx + 120)
        if (segs.length === 1) {
          const w = segs[0][1] - segs[0][0]
          if (w < bestWristW) { bestWristW = w; wristY = y; wristX = (segs[0][0] + segs[0][1]) / 2 }
        }
      }
      const palmX = wristX + (isLeft ? -22 : 22)
      const palmY = wristY + 32
      const angDist = []
      for (let deg = 0; deg < 360; deg++) {
        const rad = deg * Math.PI / 180
        let maxD = 0, mx = palmX, my = palmY
        for (let d = 10; d < 160; d += 1) {
          const xx = palmX + Math.cos(rad) * d
          const yy = palmY + Math.sin(rad) * d
          if (xx < xMin || xx > xMax || yy < yMin - 20 || yy > yMax) break
          if (isFg(xx, yy)) { maxD = d; mx = xx; my = yy }
        }
        angDist.push({ deg, d: maxD, x: +mx.toFixed(1), y: +my.toFixed(1) })
      }
      const peaks = []
      for (let i = 0; i < 360; i++) {
        const d = angDist[i].d, ang = angDist[i].deg
        if (d < 42 || d > 135) continue
        if (isLeft && (ang > 250 || ang < 55)) continue
        if (!isLeft && (ang > 125 && ang < 340)) continue
        let isPeak = true
        for (let k = -7; k <= 7; k++) if (angDist[(i + k + 360) % 360].d > d) { isPeak = false; break }
        if (isPeak && (!peaks.length || Math.abs(peaks[peaks.length - 1].deg - ang) > 8)) peaks.push(angDist[i])
      }
      return { wristX: +wristX.toFixed(1), wristY, wristW: bestWristW, palmX: +palmX.toFixed(1), palmY, peaks }
    }
    const handL = analyzeHand(true), handR = analyzeHand(false)

    // Feet & ankle
    const analyzeFoot = (isLeft) => {
      const arr = isLeft ? legL : legR
      let minW = 9999, ankleY = ySole - 100, ankleX = cx + (isLeft ? -70 : 70)
      for (const [y, a, b] of arr) {
        if (y > ySole - 180 && y < ySole - 45 && b - a < minW) { minW = b - a; ankleY = y; ankleX = (a + b) / 2 }
      }
      let footX0 = W, footX1 = 0
      for (const [y, a, b] of arr) {
        if (y > ySole - 65) { footX0 = Math.min(footX0, a); footX1 = Math.max(footX1, b) }
      }
      // Toe valley/tip scan along bottom of foot
      const toeProfile = []
      for (let x = footX0; x <= footX1; x += 2) {
        let maxY = 0
        for (let y = ySole - 55; y <= ySole; y++) if (isFg(x, y)) maxY = y
        toeProfile.push([x, maxY])
      }
      return { ankleX: +ankleX.toFixed(1), ankleY, ankleW: minW, footX0, footX1, footW: footX1 - footX0, toeProfile }
    }
    const footL = analyzeFoot(true), footR = analyzeFoot(false)

    // Sample RGB palette
    const samplePatch = (x0, y0, x1, y1, filter = null) => {
      const rs = [], gs = [], bs = []
      for (let y = Math.round(y0); y <= Math.round(y1); y++) {
        for (let x = Math.round(x0); x <= Math.round(x1); x++) {
          const [r, g, b] = px(x, y)
          if (!filter || filter(r, g, b)) { rs.push(r); gs.push(g); bs.push(b) }
        }
      }
      if (!rs.length) return [0, 0, 0]
      rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b)
      const m = Math.floor(rs.length / 2)
      return [rs[m], gs[m], bs[m]]
    }

    const palette = {
      skinLight: samplePatch(cx - 25, yCrown + 24, cx + 25, yCrown + 62, isSkin),
      skinMid: samplePatch(cx - 95, yCrotch + 90, cx - 55, yCrotch + 160, isSkin),
      skinCheek: samplePatch(eyeL.cx - 8, eyeL.cy + 14, eyeL.cx + 10, eyeL.cy + 28, isSkin),
      skinShadow: samplePatch(cx - 18, yChin + 3, cx + 18, yChin + 18, (r, g, b) => isSkin(r, g, b) && lum(r, g, b) < 200),
      irisLight: samplePatch(eyeL.irisX0 + 2, eyeL.irisY0 + 5, eyeL.irisX1 - 2, eyeL.irisY1 - 1, (r, g, b) => lum(r, g, b) > 100 && lum(r, g, b) < 190 && r > b + 30),
      irisDark: samplePatch(eyeL.irisX0, eyeL.irisY0, eyeL.irisX1, eyeL.irisY1, (r, g, b) => lum(r, g, b) < 80),
      brow: samplePatch(eyeL.lashX0, eyeL.lidTopY - 20, eyeL.lashX1, eyeL.lidTopY - 7, (r, g, b) => lum(r, g, b) < 145),
      lip: samplePatch(cx - 12, yMouth - 3, cx + 12, yMouth + 5, (r, g, b) => lum(r, g, b) < 195 && r > g + 15),
      topLight: samplePatch(cx - 35, yTopNeckCenter + 15, cx + 35, yTopNeckCenter + 55, isTopFabric),
      topShadow: samplePatch(cx - 45, yTopBot - 75, cx + 45, yTopBot - 35, (r, g, b) => isTopFabric(r, g, b) && lum(r, g, b) < 218),
      shortsLight: samplePatch(cx - 60, yShortsTop + 30, cx + 60, yCrotch - 30, (r, g, b) => isShortsBlue(r, g, b) && lum(r, g, b) > 176),
      shortsShadow: samplePatch(cx - 60, yShortsTop + 20, cx + 60, yCrotch - 5, (r, g, b) => isShortsBlue(r, g, b) && lum(r, g, b) <= 176),
    }

    // Draw verification overlay + 3x zoomed face inset in top-left corner!
    const fX0 = Math.round(cx - 95), fY0 = Math.max(0, yCrown - 12), fW = 190, fH = 210
    ctx.drawImage(img, fX0, fY0, fW, fH, 12, 12, fW * 1.45, fH * 1.45)
    ctx.strokeStyle = '#ff3366'; ctx.lineWidth = 2; ctx.strokeRect(12, 12, fW * 1.45, fH * 1.45)
    const mapZoom = (x, y) => [12 + (x - fX0) * 1.45, 12 + (y - fY0) * 1.45]

    const hLine = (y, color, label) => {
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(cx - 210, y); ctx.lineTo(cx + 210, y); ctx.stroke()
      ctx.font = 'bold 13px monospace'; ctx.fillText(label + ' ' + y, cx + 216, y + 4)
    }
    ctx.strokeStyle = 'rgba(0,210,255,0.6)'; ctx.beginPath(); ctx.moveTo(cx, yCrown - 10); ctx.lineTo(cx, ySole + 10); ctx.stroke()
    hLine(yCrown, '#ff3366', 'crown')
    hLine(Math.round(eyeL.cy), '#00ccff', 'eye')
    hLine(yNose, '#ff9900', 'nose')
    hLine(yMouth, '#ff33cc', 'mouth')
    hLine(yChin, '#22bb44', 'chin')
    hLine(yNeck, '#00aa88', 'neck')
    hLine(yTopNeckCenter, '#888888', 'scoop')
    hLine(yArmpit, '#ccaa00', 'armpit')
    hLine(yTopBot, '#ff6600', 'topBot')
    hLine(yNavel, '#aa44ff', 'navel')
    hLine(yShortsTop, '#2277ff', 'shortsTop')
    hLine(yCrotch, '#ff0066', 'crotch')
    hLine(ySole, '#ff3366', 'sole')

    const dot = (x, y, c, r = 3.5) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill() }
    for (const e of [eyeL, eyeR]) {
      dot(...mapZoom(e.cx, e.cy), '#ff0000', 4)
      dot(...mapZoom(e.lashX0, e.cy), '#00ff00', 3); dot(...mapZoom(e.lashX1, e.cy), '#00ff00', 3)
      dot(...mapZoom(e.cx, e.lidTopY), '#00aaff', 3); dot(...mapZoom(e.cx, e.lidBotY), '#00aaff', 3)
    }
    dot(...mapZoom(cx, yNose), '#ff9900', 4)
    dot(...mapZoom(cx, yMouth), '#ff00ff', 4)
    dot(...mapZoom(mouthX0, yMouth), '#ff00ff', 3); dot(...mapZoom(mouthX1, yMouth), '#ff00ff', 3)
    dot(...mapZoom(cx, yChin), '#00cc44', 4)
    for (const b of [browL, browR]) {
      ctx.strokeStyle = '#ff6600'; ctx.lineWidth = 2; ctx.beginPath()
      b.forEach(([x, y], i) => { const [zx, zy] = mapZoom(x, y); i ? ctx.lineTo(zx, zy) : ctx.moveTo(zx, zy) })
      ctx.stroke()
    }
    ctx.strokeStyle = '#0066ff'; ctx.lineWidth = 2.5; ctx.beginPath()
    shortsHemCurve.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.stroke()
    ctx.strokeStyle = '#ff6600'; ctx.lineWidth = 2.5; ctx.beginPath()
    topBotCurve.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
    ctx.stroke()
    for (const h of [handL, handR]) {
      dot(h.wristX, h.wristY, '#00ffff', 5)
      for (const pk of h.peaks) {
        ctx.strokeStyle = '#ff0088'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(h.palmX, h.palmY); ctx.lineTo(pk.x, pk.y); ctx.stroke()
        dot(pk.x, pk.y, '#ff0088', 4)
      }
    }

    return {
      meta: {
        W, H, cx: +cx.toFixed(1),
        yCrown, ySole, height: ySole - yCrown,
        yChin, headH, yNeck, neckMinW, yArmpit,
        yTopNeckCenter, yTopBot, yNavel, yShortsTop, yCrotch, yShortsBot,
        eyeL, eyeR, browL, browR, earBounds,
        yNose, yMouth, mouthX0, mouthX1,
        handL, handR, footL, footR,
        palette,
        headProfile, torsoProfile, topWidthByY,
        topNeckCurve, topBotCurve, shortsTopCurve, shortsHemCurve,
        armL, armR, legL, legR,
      },
      overlayPng: cv.toDataURL('image/png').split(',')[1],
    }
  }, imgDataUrl)

  await writeFile(new URL('marcos.json', import.meta.url), JSON.stringify(result.meta, null, 2))
  await writeFile(new URL('00-marcos-medidos.png', import.meta.url), Buffer.from(result.overlayPng, 'base64'))

  const m = result.meta
  console.log('Measured v2:', {
    W: m.W, H: m.H, cx: m.cx,
    yCrown: m.yCrown, yChin: m.yChin, headH: m.headH,
    yNeck: m.yNeck, neckMinW: m.neckMinW,
    yTopNeckCenter: m.yTopNeckCenter, yArmpit: m.yArmpit, yTopBot: m.yTopBot,
    yNavel: m.yNavel, yShortsTop: m.yShortsTop, yCrotch: m.yCrotch, yShortsBot: m.yShortsBot, ySole: m.ySole,
    eyeL: m.eyeL, eyeR: m.eyeR,
    yNose: m.yNose, yMouth: m.yMouth, mouthX0: m.mouthX0, mouthX1: m.mouthX1,
    palette: m.palette,
  })
} finally {
  await browser.close()
}
