import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createAnimeRenderer } from './contour-completa.js'
import { bindFullRig, BODY_PRESETS, DEFAULT_POSE, FACE_PRESETS, HAND_PRESETS } from './rig-completo.mjs'

const $ = id => document.getElementById(id)
const stage = document.querySelector('section')

const UNIT = 0.001
const CENTER_Y = 820.0

const scene = new T.Scene()
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20)
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
})

const isSoftwareGl = (() => {
  try {
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
  } catch { return false }
})()

renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(2, Math.max(1.25, devicePixelRatio)))
renderer.setClearColor(0x212330)
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  $('status').textContent = 'Contexto WebGL perdido · recarregue'
})
renderer.domElement.addEventListener('webglcontextrestored', () => requestRender())
stage.append(renderer.domElement)

const control = new OrbitControls(cam, renderer.domElement)
control.enableDamping = !isSoftwareGl
control.dampingFactor = 0.08
control.minZoom = 0.55
control.maxZoom = 12.0

const draw = createAnimeRenderer(renderer, scene, cam)

const model = new T.Group()
scene.add(model)
model.scale.setScalar(UNIT)
model.position.set(0, -CENTER_Y * UNIT, 0)

const parts = {}
const density = { value: 1 }
const raw = { value: false }
let mode = 'paint'
let angleKey = 't34'
let rig = null
let animId = 0

const curPose = { ...DEFAULT_POSE }
const targetPose = { ...DEFAULT_POSE }

function makeMat() {
  return new T.ShaderMaterial({
    uniforms: { density, raw, colorScale: { value: new T.Vector3(1, 1, 1) } },
    vertexShader: `uniform float density;uniform bool raw;uniform vec3 colorScale;
      attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
      void main(){
        if(raw&&gl_VertexID%13!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
        rgb=clamp(pigment*colorScale,0.,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=raw?max(1.3,diameter*density*.92):max(1.7,diameter*density*1.95+.75);
      }`,
    fragmentShader: `varying vec3 rgb;
      void main(){vec2 p=gl_PointCoord-.5;if(dot(p,p)>.25)discard;gl_FragColor=vec4(rgb,1.);}`,
  })
}

async function unpack() {
  const compressed = Uint8Array.from(atob($('data').textContent), c => c.charCodeAt(0))
  $('data').remove()
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  let offset = 0
  for (const [key, n] of Object.entries(window.meta.counts)) {
    const xyz = new Float32Array(n * 3)
    const rgb = new Uint8Array(n * 3)
    const size = new Float32Array(n)
    const src = bytes.subarray(offset, offset + 10 * n)
    for (let i = 0; i < n; i++) {
      xyz[3 * i]     = ((src[i]         + 256 * src[n + i])     << 16 >> 16) / 16
      xyz[3 * i + 1] = ((src[2 * n + i] + 256 * src[3 * n + i]) << 16 >> 16) / 16
      xyz[3 * i + 2] = ((src[4 * n + i] + 256 * src[5 * n + i]) << 16 >> 16) / 16
      for (let j = 0; j < 3; j++) rgb[3 * i + j] = src[(6 + j) * n + i]
      size[i] = src[9 * n + i] / 48
    }
    offset += 10 * n
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(xyz, 3))
    g.setAttribute('pigment', new T.BufferAttribute(rgb, 3, true))
    g.setAttribute('diameter', new T.BufferAttribute(size, 1))
    const pts = new T.Points(g, makeMat())
    pts.name = key
    parts[key] = pts
    model.add(pts)
  }
  if (offset !== bytes.length) throw Error('Contagem de gotas incompatível')
  rig = bindFullRig(parts, window.meta)
}

let renderBusy = false, renderDirty = false
function renderNow() {
  if (!rig || renderer.getContext().isContextLost?.()) return
  density.value = UNIT * renderer.domElement.height * cam.zoom / Math.max(1e-4, cam.top - cam.bottom)
  raw.value = mode === 'dots'
  if (raw.value) renderer.render(scene, cam)
  else draw(mode === 'clay')
}
function requestRender() {
  if (renderBusy) { renderDirty = true; return }
  renderBusy = true
  requestAnimationFrame(() => {
    renderDirty = false
    control.update()
    renderNow()
    const done = () => { renderBusy = false; if (renderDirty) requestRender() }
    if (isSoftwareGl) setTimeout(done, 25)
    else done()
  })
}

const hexRgb = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16))
function applyColor(part, hex, refHex) {
  if (!part) return
  const s = hexRgb(refHex), d = hexRgb(hex)
  part.material.uniforms.colorScale.value.fromArray(d.map((v, i) => v / Math.max(1, s[i])))
}

function updateStatus() {
  let n = 0
  for (const p of Object.values(parts)) if (p.visible) n += p.geometry.attributes.position.count
  $('status').textContent = mode === 'dots' ? 'Amostra 1 em 13' : n.toLocaleString('pt-BR') + ' gotas'
}

function syncUI() {
  for (const b of document.querySelectorAll('button[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  for (const b of document.querySelectorAll('button[data-angle]')) b.setAttribute('aria-pressed', String(b.dataset.angle === angleKey))
  const skinHex = $('skin').value, skinRef = $('skin').defaultValue
  for (const k of ['pele', 'maoL', 'maoR', 'peL', 'peR', 'palpebraL', 'palpebraR']) applyColor(parts[k], skinHex, skinRef)
  applyColor(parts.olhos, $('irisColor').value, $('irisColor').defaultValue)
  applyColor(parts.sobrancelhas, $('browColor').value, $('browColor').defaultValue)
  applyColor(parts.top, $('topColor').value, $('topColor').defaultValue)
  applyColor(parts.shorts, $('shortsColor').value, $('shortsColor').defaultValue)
  updateStatus()
  requestRender()
}

function resize() {
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1
  renderer.setSize(w, h)
  const size = Math.max(0.95, 0.88 * h / w)
  Object.assign(cam, { top: size, bottom: -size, left: -size * w / h, right: size * w / h })
  cam.updateProjectionMatrix()
  requestRender()
}

// 11 ângulos precisos em metros relativo ao centro Y = 820mm
const ANGLES = {
  t34:    { pos: [ 1.65,  0.02,  4.8], target: [ 0.0,  -0.24,  0.0], zoom: 0.72 },
  frente: { pos: [ 0.0,   0.02,  5.0], target: [ 0.0,  -0.24,  0.0], zoom: 0.72 },
  perfil: { pos: [ 5.0,   0.02,  0.0], target: [ 0.0,  -0.24,  0.0], zoom: 0.72 },
  costas: { pos: [ 0.0,   0.02, -5.0], target: [ 0.0,  -0.24,  0.0], zoom: 0.72 },
  rosto:  { pos: [ 0.8,   0.72,  4.2], target: [ 0.0,   0.63,  0.02], zoom: 5.0 },
  olhos:  { pos: [ 0.0,   0.66,  4.2], target: [ 0.0,   0.64,  0.05], zoom: 8.4 },
  maoR:   { pos: [ 0.9,  -0.02,  3.8], target: [ 0.34, -0.02,  0.02], zoom: 7.4 },
  maoL:   { pos: [-0.9,  -0.02,  3.8], target: [-0.34, -0.02,  0.02], zoom: 7.4 },
  pes:    { pos: [ 1.5,  -0.58,  3.8], target: [ 0.0,  -0.75,  0.04], zoom: 5.2 },
  topo:   { pos: [ 0.0,   4.8,   1.3], target: [ 0.0,   0.66,  0.0], zoom: 4.5 },
  queixo: { pos: [ 0.35, -1.6,   3.9], target: [ 0.0,   0.60,  0.02], zoom: 4.8 },
}

function setAngle(key) {
  angleKey = key
  const a = ANGLES[key] || ANGLES.t34
  control.target.set(a.target[0], a.target[1], a.target[2])
  cam.position.set(a.pos[0], a.pos[1], a.pos[2])
  cam.zoom = a.zoom
  cam.updateProjectionMatrix()
  control.update()
  syncUI()
}

function writeSliders() {
  $('shoulder').value = Math.round(targetPose.shoulder)
  $('elbow').value = Math.round(targetPose.elbow)
  $('torsoYaw').value = Math.round(targetPose.torsoYaw)
  $('torsoPitch').value = Math.round(targetPose.torsoPitch)
  $('ankle').value = Math.round(targetPose.ankle)
  $('toeBend').value = Math.round(targetPose.toeBend)

  $('yaw').value = Math.round(targetPose.yaw)
  $('pitch').value = Math.round(targetPose.pitch)
  $('jaw').value = Math.round(targetPose.jaw * 100)
  $('smile').value = Math.round(targetPose.smile * 100)
  $('blink').value = Math.round(Math.min(targetPose.blinkL, targetPose.blinkR) * 100)
  $('brow').value = Math.round(targetPose.brow * 100)
  $('lookX').value = Math.round(targetPose.lookX * 100)
  $('lookY').value = Math.round(targetPose.lookY * 100)

  $('thumb').value = Math.round(targetPose.thumb * 100)
  $('index').value = Math.round(targetPose.index * 100)
  $('middle').value = Math.round(targetPose.middle * 100)
  $('ring').value = Math.round(targetPose.ring * 100)
  $('pinky').value = Math.round(targetPose.pinky * 100)
  $('spread').value = Math.round(targetPose.spread * 100)
}

function readSliders() {
  targetPose.shoulder = +$('shoulder').value
  targetPose.elbow = +$('elbow').value
  targetPose.torsoYaw = +$('torsoYaw').value
  targetPose.torsoPitch = +$('torsoPitch').value
  targetPose.ankle = +$('ankle').value
  targetPose.toeBend = +$('toeBend').value

  targetPose.yaw = +$('yaw').value
  targetPose.pitch = +$('pitch').value
  targetPose.jaw = +$('jaw').value * 0.01
  targetPose.smile = +$('smile').value * 0.01
  const b = +$('blink').value * 0.01
  targetPose.blinkL = b; targetPose.blinkR = b
  targetPose.brow = +$('brow').value * 0.01
  targetPose.lookX = +$('lookX').value * 0.01
  targetPose.lookY = +$('lookY').value * 0.01

  targetPose.thumb = +$('thumb').value * 0.01
  targetPose.index = +$('index').value * 0.01
  targetPose.middle = +$('middle').value * 0.01
  targetPose.ring = +$('ring').value * 0.01
  targetPose.pinky = +$('pinky').value * 0.01
  targetPose.spread = +$('spread').value * 0.01
}

function animateTo(patch) {
  Object.assign(targetPose, patch)
  writeSliders()
  cancelAnimationFrame(animId)
  const start = performance.now()
  const from = { ...curPose }
  const keys = Object.keys(DEFAULT_POSE)
  function step(now) {
    const t = Math.min(1, (now - start) / 240)
    const k = t * t * (3 - 2 * t)
    for (const key of keys) curPose[key] = from[key] + (targetPose[key] - from[key]) * k
    rig(curPose)
    renderNow()
    if (t < 1) animId = requestAnimationFrame(step)
    else animId = 0
  }
  animId = requestAnimationFrame(step)
}

function exportPLY() {
  const visible = []
  model.traverseVisible(p => { if (p.isPoints) visible.push(p) })
  const count = visible.reduce((n, p) => n + p.geometry.attributes.position.count, 0)
  const header = `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float spacing\nend_header\n`
  const data = new DataView(new ArrayBuffer(count * 19))
  let off = 0
  for (const p of visible) {
    const { position, pigment, diameter } = p.geometry.attributes
    const s = p.material.uniforms.colorScale.value.toArray()
    for (let i = 0; i < position.count; i++) {
      data.setFloat32(off, position.getX(i) * 0.001, true)
      data.setFloat32(off + 4, position.getY(i) * 0.001, true)
      data.setFloat32(off + 8, position.getZ(i) * 0.001, true)
      for (let k = 0; k < 3; k++) data.setUint8(off + 12 + k, Math.min(255, Math.round(pigment.array[i * 3 + k] * s[k])))
      data.setFloat32(off + 15, diameter.getX(i) * 0.001, true)
      off += 19
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([header, data.buffer]))
  link.download = 'Personagem-Completa-V1.ply'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
}

unpack().then(() => {
  for (const b of document.querySelectorAll('button[data-mode]')) b.onclick = () => { mode = b.dataset.mode; syncUI() }
  for (const b of document.querySelectorAll('button[data-angle]')) b.onclick = () => setAngle(b.dataset.angle)
  for (const t of document.querySelectorAll('button.tab')) {
    t.onclick = () => {
      for (const x of document.querySelectorAll('button.tab')) x.setAttribute('aria-selected', String(x === t))
      for (const p of document.querySelectorAll('.pane')) p.classList.toggle('active', p.id === 'pane-' + t.dataset.tab)
    }
  }
  for (const b of document.querySelectorAll('button[data-body]')) {
    b.onclick = () => {
      for (const x of document.querySelectorAll('button[data-body]')) x.setAttribute('aria-pressed', String(x === b))
      animateTo(BODY_PRESETS[b.dataset.body])
    }
  }
  for (const b of document.querySelectorAll('button[data-face]')) {
    b.onclick = () => {
      for (const x of document.querySelectorAll('button[data-face]')) x.setAttribute('aria-pressed', String(x === b))
      animateTo(FACE_PRESETS[b.dataset.face])
    }
  }
  for (const b of document.querySelectorAll('button[data-hand]')) {
    b.onclick = () => {
      for (const x of document.querySelectorAll('button[data-hand]')) x.setAttribute('aria-pressed', String(x === b))
      animateTo(HAND_PRESETS[b.dataset.hand])
    }
  }
  for (const b of document.querySelectorAll('button[data-iris]')) {
    b.onclick = () => { $('irisColor').value = b.dataset.iris; syncUI() }
  }
  for (const id of ['shoulder','elbow','torsoYaw','torsoPitch','ankle','toeBend','yaw','pitch','jaw','smile','blink','brow','lookX','lookY','thumb','index','middle','ring','pinky','spread']) {
    $(id).oninput = () => {
      cancelAnimationFrame(animId)
      readSliders()
      Object.assign(curPose, targetPose)
      rig(curPose)
      requestRender()
    }
  }
  for (const id of ['skin','irisColor','browColor','topColor','shortsColor']) $(id).oninput = syncUI
  $('restore').onclick = () => {
    for (const id of ['skin','irisColor','browColor','topColor','shortsColor']) $(id).value = $(id).defaultValue
    syncUI()
  }
  $('save').onclick = exportPLY
  $('dockToggle').onclick = () => {
    const collapsed = $('dock').classList.toggle('collapsed')
    $('dockToggle').textContent = collapsed ? '▴ Mostrar controles' : '▾ Ocultar controles'
  }

  new ResizeObserver(resize).observe(stage)
  control.addEventListener('change', requestRender)

  writeSliders()
  rig(curPose)
  resize()
  setAngle('t34')

  window.__SET_ANGLE = k => { setAngle(k); renderNow() }
  window.__SET_MODE = m => { mode = m; syncUI(); renderNow() }
  window.__SET_IRIS = hex => { $('irisColor').value = hex; syncUI() }
  window.__SET_POSE = patch => {
    cancelAnimationFrame(animId)
    Object.assign(curPose, patch)
    Object.assign(targetPose, patch)
    writeSliders()
    rig(curPose)
    renderNow()
  }
  window.__SET_PRESET = (group, name) => {
    const map = group === 'body' ? BODY_PRESETS : group === 'face' ? FACE_PRESETS : HAND_PRESETS
    if (map[name]) window.__SET_POSE(map[name])
  }
  window.__SET_VIEW = (azDeg, elDeg, tx, ty, tz, zoom) => {
    const az = azDeg * Math.PI / 180, el = elDeg * Math.PI / 180, r = 4.6
    control.target.set(tx * UNIT, (ty - CENTER_Y) * UNIT, tz * UNIT)
    cam.position.set(
      control.target.x + r * Math.cos(el) * Math.sin(az),
      control.target.y + r * Math.sin(el),
      control.target.z + r * Math.cos(el) * Math.cos(az),
    )
    cam.zoom = zoom
    cam.updateProjectionMatrix()
    control.update()
    renderNow()
  }
  window.__READY = true
}).catch(e => {
  console.error(e)
  $('status').textContent = e.message
})
