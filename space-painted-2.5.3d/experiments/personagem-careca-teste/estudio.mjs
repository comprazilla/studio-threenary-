import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { contours } from '../maya-identidade/contour.js'
import { bind, vowels } from './expressao.mjs'
import { bindBodyRig } from './rig-corpo.mjs'
import { CX, Y_CROWN, Y_SOLE } from './paleta.mjs'

const $ = id => document.getElementById(id)
const stage = document.querySelector('section')
const unit = 1.68 / (Y_SOLE - Y_CROWN)

const scene = new T.Scene()
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12)
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)))
renderer.setClearColor(0x22222c)
stage.append(renderer.domElement)

const control = new OrbitControls(cam, renderer.domElement)
const draw = contours(renderer, scene, cam)
control.minZoom = 0.55
control.maxZoom = 10

const parts = {}
const model = new T.Group()
scene.add(model)
model.scale.set(unit, -unit, unit)
model.position.set(-CX * unit, Y_SOLE * unit, 0)

let view = location.search.includes('view=body') ? 'body' : 'face'
let mode = 'paint', hairOn = true, rig, bodyRig, action = 0, bodyAction = 0, angle = 0
const layers = ['top', 'shorts']
const density = { value: 1 }, raw = { value: false }

function paint() {
  return new T.ShaderMaterial({
    uniforms: { density, raw, colorScale: { value: new T.Vector3(1, 1, 1) } },
    vertexShader: `uniform float density;uniform bool raw;uniform vec3 colorScale;
      attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
      void main(){
        if(raw&&gl_VertexID%17!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
        rgb=pigment*colorScale;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=raw?max(1.25,diameter*density*.87):max(1.75,diameter*density*1.92+.72);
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
    const xyz = new Float32Array(n * 3), rgb = new Uint8Array(n * 3), size = new Float32Array(n)
    const src = bytes.subarray(offset, offset + 10 * n)
    for (let i = 0; i < n; i++) {
      xyz[3 * i] = (src[i] + 256 * src[n + i]) / 32
      xyz[3 * i + 1] = (src[2 * n + i] + 256 * src[3 * n + i]) / 32
      xyz[3 * i + 2] = ((src[4 * n + i] + 256 * src[5 * n + i]) << 16 >> 16) / 32
      for (let j = 0; j < 3; j++) rgb[3 * i + j] = src[(6 + j) * n + i]
      size[i] = src[9 * n + i] / 64
    }
    offset += 10 * n
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(xyz, 3))
    g.setAttribute('pigment', new T.BufferAttribute(rgb, 3, true))
    g.setAttribute('diameter', new T.BufferAttribute(size, 1))
    const points = new T.Points(g, paint())
    parts[key] = points
    points.name = key
    model.add(points)
  }
  if (offset !== bytes.length) throw Error('Contagem de gotas incompatível')
  rig = bind(parts, window.meta.eyes, paint())
  bodyRig = bindBodyRig(parts, window.meta.ranges)
}

function render() {
  if (!rig) return
  density.value = unit * renderer.domElement.height * cam.zoom / (cam.top - cam.bottom)
  raw.value = mode === 'dots'
  if (raw.value) renderer.render(scene, cam)
  else draw(mode === 'clay')
}

function state() {
  let n = 0
  const layer = $('layer').value
  const applyColor = (p, input) => {
    const rgb = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16))
    const src = rgb(input.defaultValue)
    const dst = rgb(input.value)
    p.material.uniforms.colorScale.value.fromArray(dst.map((v, i) => v / Math.max(1, src[i])))
  }
  for (const [name, p] of Object.entries(parts)) {
    const head = ['rosto', 'olho', 'palpebra'].includes(name)
    const hair = name === 'cabelo'
    const repainted = name.startsWith('nova_')
    const modes = {
      all: head || (hairOn && hair) || name === 'base' || repainted,
      base: head || name === 'base',
      head: head || (hairOn && hair),
      clothes: repainted,
      cut: layers.includes(name),
      original: head || (hairOn && hair) || name === 'pele' || layers.includes(name),
    }
    p.visible = Boolean(modes[layer])
    if (repainted) applyColor(p, $(name.slice(5)))
    if (hair) applyColor(p, $('hair'))
    if (p.visible) n += p.geometry.attributes.position.count
  }
  $('status').textContent = mode === 'dots' ? 'Amostra 1 em 17' : n.toLocaleString('pt-BR') + ' gotas'
  $('hairToggle').setAttribute('aria-pressed', String(hairOn))
  for (const b of document.querySelectorAll('button[data-view],button[data-mode],button[data-angle]')) {
    const [key, v] = Object.entries(b.dataset)[0]
    b.setAttribute('aria-pressed', v === String({ mode, view, angle }[key]))
  }
  render()
}

function frame() {
  const w = stage.clientWidth, h = stage.clientHeight
  renderer.setSize(w, h)
  const size = unit * (view === 'face' ? Math.max(122, 108 * h / w) : Math.max(690, 390 * h / w))
  Object.assign(cam, { top: size, bottom: -size, left: -size * w / h, right: size * w / h })
  cam.updateProjectionMatrix()
  render()
}

function align(deg) {
  angle = deg
  const a = angle * Math.PI / 180
  control.target.set(0, (Y_SOLE - (view === 'face' ? 166 : 690)) * unit, 0)
  cam.position.set(4 * Math.sin(a), 0, 4 * Math.cos(a)).add(control.target)
  cam.zoom = 1
  cam.updateProjectionMatrix()
  control.update()
  frame()
  state()
}

const faceSliders = ['gaze', 'up', 'right', 'left', 'smile', 'open', 'round'].map($)
const bodySliders = ['armRaise', 'elbowBend'].map($)
const motionButtons = ['armsDown', 'armsUp', 'walk'].map($)

function pose() {
  rig(Object.fromEntries(faceSliders.map(el => [el.id, +el.value * 0.01])))
  render()
}
function poseBodyNow(walkPhase = 0, walkAmp = 0) {
  if (!bodyRig) return
  bodyRig({ armRaise: +$('armRaise').value, elbowBend: +$('elbowBend').value, walkPhase, walkAmp })
  render()
}
function vowel(vals) {
  for (const [i, id] of ['open', 'round', 'smile'].entries()) $(id).value = Math.round(vals[i] * 100)
}
function stop() {
  cancelAnimationFrame(action)
  $('speak').setAttribute('aria-pressed', false)
}
function stopBody(clearPressed = true) {
  cancelAnimationFrame(bodyAction)
  bodyAction = 0
  if (clearPressed) motionButtons.forEach(b => b.setAttribute('aria-pressed', false))
}
function ensureBodyView() {
  if (view !== 'body') { view = 'body'; align(angle) }
}
function animateArmsTo(targetRaise, targetElbow, activeBtnId) {
  stopBody()
  ensureBodyView()
  if (activeBtnId) $(activeBtnId).setAttribute('aria-pressed', true)
  const start = performance.now()
  const r0 = +$('armRaise').value, e0 = +$('elbowBend').value
  function tick(now) {
    const t = Math.min(1, (now - start) / 420)
    const k = t * t * (3 - 2 * t)
    $('armRaise').value = Math.round(T.MathUtils.lerp(r0, targetRaise, k))
    $('elbowBend').value = Math.round(T.MathUtils.lerp(e0, targetElbow, k))
    poseBodyNow(0, 0)
    if (t < 1) bodyAction = requestAnimationFrame(tick)
    else bodyAction = 0
  }
  bodyAction = requestAnimationFrame(tick)
}
function toggleWalk() {
  const running = $('walk').getAttribute('aria-pressed') === 'true'
  stopBody()
  if (running) { poseBodyNow(0, 0); return }
  ensureBodyView()
  $('walk').setAttribute('aria-pressed', true)
  const start = performance.now()
  function tick(now) {
    const elapsed = (now - start) * 0.001
    const amp = Math.min(1, elapsed / 0.35)
    poseBodyNow(elapsed * 4.4, amp)
    bodyAction = requestAnimationFrame(tick)
  }
  bodyAction = requestAnimationFrame(tick)
}

function play(blink) {
  stop()
  const start = performance.now(), sequence = 'MAEIOMUAM'
  if (!blink) $('speak').setAttribute('aria-pressed', true)
  function tick(now) {
    const t = (now - start) / (blink ? 410 : 320)
    if (blink) {
      $('left').value = $('right').value = t >= 1 ? 0 : 100 * Math.sin(Math.PI * t) ** 2
    } else {
      const i = Math.min(sequence.length - 2, Math.floor(t))
      const a = vowels[sequence[i]], b = vowels[sequence[i + 1]]
      vowel(a.map((v, k) => T.MathUtils.lerp(v, b[k], T.MathUtils.smoothstep(t - i, 0, 1))))
    }
    pose()
    if (t < (blink ? 1 : sequence.length - 1)) action = requestAnimationFrame(tick)
    else stop()
  }
  action = requestAnimationFrame(tick)
}

function exportPLY() {
  const visible = []
  model.traverseVisible(p => { if (p.isPoints) visible.push(p) })
  const count = visible.reduce((n, p) => n + p.geometry.attributes.position.count, 0)
  const header = 'ply\nformat binary_little_endian 1.0\nelement vertex ' + count + '\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float spacing\nend_header\n'
  const data = new DataView(new ArrayBuffer(count * 19))
  let off = 0
  for (const p of visible) {
    const { position, pigment, diameter } = p.geometry.attributes
    const s = p.material.uniforms.colorScale.value.toArray()
    for (let i = 0; i < position.count; i++) {
      data.setFloat32(off, (position.getX(i) - CX) * unit, true)
      data.setFloat32(off + 4, (Y_SOLE - position.getY(i)) * unit, true)
      data.setFloat32(off + 8, position.getZ(i) * unit, true)
      for (let k = 0; k < 3; k++) data.setUint8(off + 12 + k, Math.min(255, Math.round(pigment.array[i * 3 + k] * s[k])))
      data.setFloat32(off + 15, diameter.getX(i) * unit, true)
      off += 19
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([header, data.buffer]))
  link.download = 'Personagem-' + $('layer').value + '.ply'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
}

unpack().then(() => {
  for (const b of document.querySelectorAll('button[data-view]')) b.onclick = () => { view = b.dataset.view; align(angle) }
  for (const b of document.querySelectorAll('button[data-angle]')) b.onclick = () => align(+b.dataset.angle)
  for (const b of document.querySelectorAll('button[data-mode]')) b.onclick = () => { mode = b.dataset.mode; state() }
  for (const [key, v] of Object.entries(vowels)) {
    const b = document.createElement('button')
    b.textContent = key
    b.onclick = () => { stop(); vowel(v); pose() }
    $('vowels').append(b)
  }
  faceSliders.forEach(el => el.oninput = () => { stop(); pose() })
  bodySliders.forEach(el => el.oninput = () => { stopBody(); ensureBodyView(); poseBodyNow(0, 0) })
  $('armsDown').onclick = () => animateArmsTo(-15, 8, 'armsDown')
  $('armsUp').onclick = () => animateArmsTo(105, 14, 'armsUp')
  $('walk').onclick = toggleWalk
  $('bodyReset').onclick = () => animateArmsTo(0, 0, null)
  $('blink').onclick = () => play(true)
  $('speak').onclick = () => play(false)
  $('reset').onclick = () => { stop(); faceSliders.forEach(el => el.value = 0); pose() }
  $('layer').onchange = () => { view = $('layer').value === 'head' ? 'face' : 'body'; align(angle) }
  for (const id of layers) $(id).oninput = () => {
    if (['base', 'original', 'head', 'cut'].includes($('layer').value)) $('layer').value = 'all'
    state()
  }
  $('hairToggle').onclick = () => { hairOn = !hairOn; state() }
  $('hair').oninput = () => {
    hairOn = true
    if (['base', 'clothes', 'cut'].includes($('layer').value)) $('layer').value = 'all'
    state()
  }
  $('restore').onclick = () => {
    for (const id of layers) {
      $(id).value = $(id).defaultValue
      parts['nova_' + id].material.uniforms.colorScale.value.set(1, 1, 1)
    }
    $('hair').value = $('hair').defaultValue
    if (parts.cabelo) parts.cabelo.material.uniforms.colorScale.value.set(1, 1, 1)
    render()
  }
  $('save').onclick = exportPLY
  new ResizeObserver(frame).observe(stage)
  control.addEventListener('change', render)
  pose()
  poseBodyNow(0, 0)
  align(0)
  window.__POSE_BODY = opts => {
    stopBody()
    if (opts.armRaise !== undefined) $('armRaise').value = opts.armRaise
    if (opts.elbowBend !== undefined) $('elbowBend').value = opts.elbowBend
    bodyRig(opts)
    render()
  }
  window.__SET_CAM = (txPx, tyPx, angleDeg, zoom) => {
    const a = angleDeg * Math.PI / 180
    control.target.set((txPx - CX) * unit, (Y_SOLE - tyPx) * unit, 0)
    cam.position.set(4 * Math.sin(a), 0, 4 * Math.cos(a)).add(control.target)
    cam.zoom = zoom
    cam.updateProjectionMatrix()
    control.update()
    render()
  }
  window.__READY = true
}).catch(e => { console.error(e); $('status').textContent = e.message })
