import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { contours } from '../maya-identidade/contour.js'
import { bindFootRig, POSE_PRESETS } from './rig-pe.mjs'

const $ = id => document.getElementById(id)
const stage = document.querySelector('section')

// Escala confortável em unidades de mundo (comprimento ~236mm -> ~2.0u)
const UNIT = 0.0085
const CENTER_Y = 54.0
const CENTER_Z = 56.0

const scene = new T.Scene()
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 14)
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
renderer.setClearColor(0x1f2029)
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  $('status').textContent = 'Contexto WebGL perdido · recarregue'
})
renderer.domElement.addEventListener('webglcontextrestored', () => {
  requestRender()
})
stage.append(renderer.domElement)

const control = new OrbitControls(cam, renderer.domElement)
control.enableDamping = !isSoftwareGl
control.dampingFactor = 0.08
control.minZoom = 0.55
control.maxZoom = 7.5

const draw = contours(renderer, scene, cam)

const model = new T.Group()
scene.add(model)
model.scale.setScalar(UNIT)
model.position.set(0, -CENTER_Y * UNIT, -CENTER_Z * UNIT)

const parts = {}
const density = { value: 1 }
const raw = { value: false }
let mode = 'paint'
let angleKey = 't34'
let rig = null
let showNails = true
let animId = 0

// Estado da pose atual (com interpolação suave nos presets!)
const curPose = { ...POSE_PRESETS.repouso }
const targetPose = { ...POSE_PRESETS.repouso }
const POSE_KEYS = ['ankle', 'ball', 'big', 'toes', 'spread']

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
        rgb=pigment*colorScale;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=raw?max(1.3,diameter*density*.92):max(1.8,diameter*density*1.95+.78);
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
      // Codificação assinada em 1/32 mm -> cobre -1024..+1024 mm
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
  rig = bindFootRig(parts, window.meta.foot)
}

// Render coalescido sob demanda (com afterDraw em WebGL por software)
let renderBusy = false
let renderDirty = false
let frameTimer = 0
function afterDraw(cb) {
  const gl = renderer.getContext()
  const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null
  gl.flush()
  const poll = () => {
    const st = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED
    if (st === gl.UNSIGNALED) {
      frameTimer = window.setTimeout(poll, 5)
    } else {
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
  for (const p of Object.values(parts)) {
    if (p.visible) n += p.geometry.attributes.position.count
  }
  $('status').textContent = mode === 'dots' ? 'Amostra 1 em 17' : n.toLocaleString('pt-BR') + ' gotas'
}

function syncUI() {
  for (const b of document.querySelectorAll('button[data-mode]')) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }
  for (const b of document.querySelectorAll('button[data-angle]')) {
    b.setAttribute('aria-pressed', String(b.dataset.angle === angleKey))
  }
  $('nailsToggle').setAttribute('aria-pressed', String(showNails))
  if (parts.unhas) parts.unhas.visible = showNails
  applyColor(parts.pele, $('skin').value, $('skin').defaultValue)
  applyColor(parts.unhas, $('nail').value, $('nail').defaultValue)
  updateStatus()
  requestRender()
}

function resize() {
  const w = stage.clientWidth || 1
  const h = stage.clientHeight || 1
  renderer.setSize(w, h)
  const size = UNIT * Math.max(146, 134 * h / w)
  Object.assign(cam, {
    top: size,
    bottom: -size,
    left: -size * w / h,
    right: size * w / h,
  })
  cam.updateProjectionMatrix()
  requestRender()
}

// Vistas anatômicas (+X = medial/arco interno/dedão, -X = lateral/mindinho, +Z = dedos)
const ANGLES = {
  t34:       { pos: [ 3.2,  1.65,  3.25], target: [0.0, -0.22,  0.08], zoom: 0.84 },
  medial:    { pos: [ 4.5,  0.30,  0.10], target: [0.0, -0.22,  0.06], zoom: 0.86 },
  lateral:   { pos: [-4.5,  0.30,  0.10], target: [0.0, -0.22,  0.06], zoom: 0.86 },
  cima:      { pos: [ 0.0,  4.5,   0.45], target: [0.0, -0.18,  0.22], zoom: 0.88 },
  sola:      { pos: [ 0.0, -4.5,   0.25], target: [0.0, -0.28,  0.18], zoom: 0.88 },
  dedos:     { pos: [ 0.85, 1.55,  3.9 ], target: [0.0, -0.45,  0.74], zoom: 1.72 },
  calcanhar: { pos: [-1.1,  0.9,  -4.2 ], target: [0.0, -0.24, -0.24], zoom: 0.92 },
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
  $('ankle').value = Math.round(p.ankle)
  $('ball').value = Math.round(p.ball)
  $('big').value = Math.round(p.big * 100)
  $('toes').value = Math.round(p.toes * 100)
  $('spread').value = Math.round(p.spread * 100)
}

function readPoseFromSliders() {
  targetPose.ankle = +$('ankle').value
  targetPose.ball = +$('ball').value
  targetPose.big = +$('big').value * 0.01
  targetPose.toes = +$('toes').value * 0.01
  targetPose.spread = +$('spread').value * 0.01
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
  function step(now) {
    const t = Math.min(1, (now - start) / 280)
    const k = t * t * (3 - 2 * t)
    for (const key of POSE_KEYS) curPose[key] = from[key] + (targetPose[key] - from[key]) * k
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
  link.download = 'Pe-Feminino-3D.ply'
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
  for (const id of POSE_KEYS) {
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
  $('nail').oninput = syncUI
  $('nailsToggle').onclick = () => { showNails = !showNails; syncUI() }
  $('restore').onclick = () => {
    $('skin').value = $('skin').defaultValue
    $('nail').value = $('nail').defaultValue
    showNails = true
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
  window.__SET_VIEW = (azDeg, elDeg, tx, ty, tz, zoom) => {
    // Aceita tanto (az, el, tx, ty, zoom) quanto (az, el, tx, ty, tz, zoom)
    const hasTz = zoom !== undefined
    const zVal = hasTz ? zoom : tz
    const targetZ = hasTz ? tz : CENTER_Z
    const az = azDeg * Math.PI / 180
    const el = elDeg * Math.PI / 180
    const r = 4.4
    control.target.set(tx * UNIT, (ty - CENTER_Y) * UNIT, (targetZ - CENTER_Z) * UNIT)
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
