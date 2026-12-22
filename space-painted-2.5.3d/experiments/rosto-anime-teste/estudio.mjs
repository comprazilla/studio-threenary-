import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { contoursAnime } from './contour-anime.js'
import { bindAnimeRig, POSE_PRESETS } from './rig-anime.mjs'

const $ = id => document.getElementById(id)
const stage = document.querySelector('section')

const UNIT = 0.0074
const CENTER_Y = 56.0

const scene = new T.Scene()
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 16)
let renderer
try {
  renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
} catch (err) {
  console.error(err)
  $('status').textContent = 'WebGL indisponível neste navegador'
  throw err
}

const isSoftwareGl = (() => {
  try {
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER
    const gpu = String(gl.getParameter(param) || '')
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
  } catch {
    return false
  }
})()

renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(2, Math.max(1.25, devicePixelRatio)))
renderer.setClearColor(0x252633)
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
control.maxZoom = 7.5

const draw = contoursAnime(renderer, scene, cam)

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

const curPose = { ...POSE_PRESETS.neutra }
const targetPose = { ...POSE_PRESETS.neutra }
const SLIDER_KEYS = ['yaw', 'pitch', 'jaw', 'smile', 'blink', 'brow', 'lookX', 'lookY']

function makePaintMat() {
  return new T.ShaderMaterial({
    uniforms: {
      density,
      raw,
      colorScale: { value: new T.Vector3(1, 1, 1) },
    },
    vertexShader: `uniform float density;uniform bool raw;uniform vec3 colorScale;
      attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
      void main(){
        if(raw&&gl_VertexID%17!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
        rgb=clamp(pigment*colorScale,0.,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=raw?max(1.3,diameter*density*.92):max(1.8,diameter*density*1.98+.80);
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
      xyz[3 * i]     = ((src[i]         + 256 * src[n + i])     << 16 >> 16) / 32
      xyz[3 * i + 1] = ((src[2 * n + i] + 256 * src[3 * n + i]) << 16 >> 16) / 32
      xyz[3 * i + 2] = ((src[4 * n + i] + 256 * src[5 * n + i]) << 16 >> 16) / 32
      for (let j = 0; j < 3; j++) rgb[3 * i + j] = src[(6 + j) * n + i]
      size[i] = src[9 * n + i] / 64
    }
    offset += 10 * n
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(xyz, 3))
    g.setAttribute('pigment', new T.BufferAttribute(rgb, 3, true))
    g.setAttribute('diameter', new T.BufferAttribute(size, 1))
    const pts = new T.Points(g, makePaintMat())
    pts.name = key
    parts[key] = pts
    model.add(pts)
  }
  if (offset !== bytes.length) throw Error('Contagem de gotas incompatível')
  rig = bindAnimeRig(parts, window.meta.face)
}

let renderBusy = false
let renderDirty = false
let frameTimer = 0
function afterDraw(cb) {
  const gl = renderer.getContext()
  const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null
  gl.flush()
  const poll = () => {
    const st = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED
    if (st === gl.UNSIGNALED) frameTimer = window.setTimeout(poll, 5)
    else {
      if (sync && gl.deleteSync) gl.deleteSync(sync)
      frameTimer = window.setTimeout(cb, 25)
    }
  }
  frameTimer = window.setTimeout(poll, 5)
}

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
    const done = () => {
      renderBusy = false
      if (renderDirty) requestRender()
    }
    if (isSoftwareGl) afterDraw(done)
    else done()
  })
}

function hexToRgb(v) {
  return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16))
}
function applyColor(part, hex, refHex) {
  if (!part) return
  const src = hexToRgb(refHex)
  const dst = hexToRgb(hex)
  part.material.uniforms.colorScale.value.fromArray(dst.map((v, i) => v / Math.max(1, src[i])))
}

function updateStatus() {
  let n = 0
  for (const p of Object.values(parts)) if (p.visible) n += p.geometry.attributes.position.count
  $('status').textContent = mode === 'dots' ? 'Amostra 1 em 17' : n.toLocaleString('pt-BR') + ' gotas'
}

function syncUI() {
  for (const b of document.querySelectorAll('button[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }
  for (const b of document.querySelectorAll('button[data-angle]')) {
    b.setAttribute('aria-pressed', String(b.dataset.angle === angleKey))
  }
  applyColor(parts.pele, $('skin').value, $('skin').defaultValue)
  applyColor(parts.palpebraL, $('skin').value, $('skin').defaultValue)
  applyColor(parts.palpebraR, $('skin').value, $('skin').defaultValue)
  applyColor(parts.olhos, $('irisColor').value, $('irisColor').defaultValue)
  applyColor(parts.sobrancelhas, $('browColor').value, $('browColor').defaultValue)
  updateStatus()
  requestRender()
}

function resize() {
  const w = stage.clientWidth || 1
  const h = stage.clientHeight || 1
  renderer.setSize(w, h)
  const size = UNIT * Math.max(190, 172 * h / w)
  Object.assign(cam, {
    top: size,
    bottom: -size,
    left: -size * w / h,
    right: size * w / h,
  })
  cam.updateProjectionMatrix()
  requestRender()
}

const ANGLES = {
  t34:    { pos: [ 1.85,  0.26,  4.2], target: [0.0, -0.32,  0.0], zoom: 0.80 },
  frente: { pos: [ 0.0,   0.14,  4.6], target: [0.0, -0.32,  0.0], zoom: 0.80 },
  perfil: { pos: [ 4.6,   0.14,  0.0], target: [0.0, -0.32,  0.0], zoom: 0.80 },
  esq34:  { pos: [-1.95,  0.26,  4.1], target: [0.0, -0.32,  0.0], zoom: 0.80 },
  olhos:  { pos: [ 0.0,   0.12,  4.2], target: [0.0,  0.06,  0.30], zoom: 2.05 },
  cima:   { pos: [ 0.0,   4.4,   1.6], target: [0.0, -0.08,  0.0], zoom: 0.84 },
  queixo: { pos: [ 0.4,  -2.6,   3.6], target: [0.0, -0.24,  0.0], zoom: 0.82 },
  costas: { pos: [ 0.0,   0.20, -4.6], target: [0.0, -0.32,  0.0], zoom: 0.80 },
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

function writeSlidersFromPose(p) {
  $('yaw').value = Math.round(p.yaw)
  $('pitch').value = Math.round(p.pitch)
  $('jaw').value = Math.round(p.jaw * 100)
  $('smile').value = Math.round(p.smile * 100)
  $('blink').value = Math.round(Math.min(p.blinkL, p.blinkR) * 100)
  $('brow').value = Math.round(p.brow * 100)
  $('lookX').value = Math.round(p.lookX * 100)
  $('lookY').value = Math.round(p.lookY * 100)
}

function readPoseFromSliders() {
  targetPose.yaw = +$('yaw').value
  targetPose.pitch = +$('pitch').value
  targetPose.jaw = +$('jaw').value * 0.01
  targetPose.smile = +$('smile').value * 0.01
  const b = +$('blink').value * 0.01
  targetPose.blinkL = b
  targetPose.blinkR = b
  targetPose.brow = +$('brow').value * 0.01
  targetPose.lookX = +$('lookX').value * 0.01
  targetPose.lookY = +$('lookY').value * 0.01
}

function applyPreset(name) {
  const p = POSE_PRESETS[name]
  if (!p) return
  for (const b of document.querySelectorAll('button[data-pose]')) {
    b.setAttribute('aria-pressed', String(b.dataset.pose === name))
  }
  Object.assign(targetPose, p)
  writeSlidersFromPose(targetPose)
  cancelAnimationFrame(animId)
  const start = performance.now()
  const from = { ...curPose }
  const keys = Object.keys(POSE_PRESETS.neutra)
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
  link.download = 'Rosto-Anime-3D.ply'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
}

unpack().then(() => {
  for (const b of document.querySelectorAll('button[data-mode]')) {
    b.onclick = () => { mode = b.dataset.mode; syncUI() }
  }
  for (const b of document.querySelectorAll('button[data-angle]')) {
    b.onclick = () => setAngle(b.dataset.angle)
  }
  for (const b of document.querySelectorAll('button[data-pose]')) {
    b.onclick = () => applyPreset(b.dataset.pose)
  }
  for (const b of document.querySelectorAll('button[data-iris]')) {
    b.onclick = () => {
      $('irisColor').value = b.dataset.iris
      syncUI()
    }
  }
  for (const id of SLIDER_KEYS) {
    $(id).oninput = () => {
      cancelAnimationFrame(animId)
      readPoseFromSliders()
      Object.assign(curPose, targetPose)
      for (const b of document.querySelectorAll('button[data-pose]')) b.setAttribute('aria-pressed', 'false')
      rig(curPose)
      requestRender()
    }
  }
  $('skin').oninput = syncUI
  $('irisColor').oninput = syncUI
  $('browColor').oninput = syncUI
  $('restore').onclick = () => {
    $('skin').value = $('skin').defaultValue
    $('irisColor').value = $('irisColor').defaultValue
    $('browColor').value = $('browColor').defaultValue
    syncUI()
  }
  $('save').onclick = exportPLY
  $('dockToggle').onclick = () => {
    const collapsed = $('dock').classList.toggle('collapsed')
    $('dockToggle').textContent = collapsed ? '▴ Mostrar controles' : '▾ Ocultar controles'
  }

  new ResizeObserver(resize).observe(stage)
  control.addEventListener('change', requestRender)

  writeSlidersFromPose(curPose)
  rig(curPose)
  resize()
  setAngle('t34')

  window.__SET_POSE = name => {
    const p = POSE_PRESETS[name] || name
    cancelAnimationFrame(animId)
    Object.assign(curPose, p)
    Object.assign(targetPose, p)
    writeSlidersFromPose(curPose)
    rig(curPose)
    renderNow()
  }
  window.__SET_IRIS = hex => {
    $('irisColor').value = hex
    syncUI()
  }
  window.__SET_VIEW = (azDeg, elDeg, tx, ty, tz, zoom) => {
    const hasTz = zoom !== undefined
    const zVal = hasTz ? zoom : tz
    const targetZ = hasTz ? tz : 0
    const az = azDeg * Math.PI / 180
    const el = elDeg * Math.PI / 180
    const r = 4.6
    control.target.set(tx * UNIT, (ty - CENTER_Y) * UNIT, targetZ * UNIT)
    cam.position.set(
      control.target.x + r * Math.cos(el) * Math.sin(az),
      control.target.y + r * Math.sin(el),
      control.target.z + r * Math.cos(el) * Math.cos(az),
    )
    cam.zoom = zVal
    cam.updateProjectionMatrix()
    control.update()
    renderNow()
  }
  window.__SET_ANGLE = k => { setAngle(k); renderNow() }
  window.__SET_MODE = m => { mode = m; syncUI(); renderNow() }
  window.__READY = true
}).catch(e => {
  console.error(e)
  $('status').textContent = e.message
})
