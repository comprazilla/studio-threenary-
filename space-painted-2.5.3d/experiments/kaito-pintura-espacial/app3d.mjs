import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {paintHead} from './cabeca.mjs'
import {paintHair} from './cabelo.mjs'
import {paintBody} from './silhueta.mjs'
import {extremos} from './extremos.mjs'
import {contours} from '../maya-identidade/contour.js'

const fig = document.querySelector('figure')
const note = document.querySelector('#note')
const unit = 1.78 / 1354

const model = new T.Group()
model.scale.set(unit, -unit, unit)
model.position.set(-512 * unit, 1458 * unit, 0)
const field = new T.Group()
model.add(field)
const scene = new T.Scene()
scene.add(model)

const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true})
renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)))
renderer.setClearColor(0x1f3040)
fig.append(renderer.domElement)

const control = new OrbitControls(cam, renderer.domElement)
control.enablePan = true
control.minZoom = 0.65
control.maxZoom = 8
const draw = contours(renderer, scene, cam)

const ink = new T.ShaderMaterial({
  uniforms: {density: {value: 1}, raw: {value: false}},
  vertexShader: `attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
  uniform float density;uniform bool raw;
  void main(){
    rgb=pigment;
    if(raw && gl_VertexID%17!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_PointSize=raw?max(1.2,diameter*density*.98):max(1.7,diameter*density*1.93+.68);
  }`,
  fragmentShader: `varying vec3 rgb;
  void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;gl_FragColor=vec4(rgb,1.);}`
})

let total = 0, ready = false
function strokes(painter) {
  let n = 0
  const xyz = new Float32Array(3 * 65536)
  const rgb = new Uint8ClampedArray(xyz.length)
  const width = new Float32Array(65536)
  function flush() {
    if (!n) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(xyz.slice(0, 3 * n), 3))
    g.setAttribute('pigment', new T.BufferAttribute(new Uint8Array(rgb.slice(0, 3 * n).buffer), 3, true))
    g.setAttribute('diameter', new T.BufferAttribute(width.slice(0, n), 1))
    field.add(new T.Points(g, ink))
    total += n; n = 0
  }
  painter((x, y, z, r, g, b, size) => {
    if (!Number.isFinite(x + y + z + r + g + b + size) || size <= 0) throw Error('Deposito invalido')
    const j = n * 3
    xyz[j] = x; xyz[j + 1] = y; xyz[j + 2] = z
    rgb[j] = r; rgb[j + 1] = g; rgb[j + 2] = b
    width[n++] = size
    if (n === width.length) flush()
  })
  flush()
}

// Guias 3D Loomis / articulacoes no espaco (metodo original landmarker-bruto)
function buildGuides3D() {
  const g = new T.Group()
  const addLine = (pts, color, opacity = 0.85) => {
    const verts = []
    for (let i = 1; i < pts.length; i++) verts.push(...pts[i - 1], ...pts[i])
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.add(new T.LineSegments(geo, new T.LineBasicMaterial({color, transparent: true, opacity, depthTest: false})))
  }
  addLine([[512, 104, 0], [512, 1458, 0]], 0xffbc6a, 0.75)
  for (let i = 0; i <= 7; i++) {
    const y = 128 + i * 196
    addLine([[160, y, 0], [864, y, 0]], 0xb0e9ff, 0.35)
  }
  addLine([[336, 412, -12], [512, 402, 54], [688, 412, -12]], 0x68f1dc, 0.9)
  addLine([[336, 412, -12], [258, 650, -6], [194, 768, 12]], 0xffbc6a, 0.9)
  addLine([[688, 412, -12], [766, 650, -6], [830, 768, 12]], 0xffbc6a, 0.9)
  addLine([[430, 770, -4], [418, 1040, 8], [386, 1342, -12]], 0xffbc6a, 0.9)
  addLine([[594, 770, -4], [606, 1040, 8], [637, 1342, -12]], 0xffbc6a, 0.9)
  g.visible = false
  return g
}

const guide = buildGuides3D()
model.add(guide)

async function paint() {
  const source = new Image()
  source.src = fig.querySelector('image').getAttribute('href')
  await source.decode()
  const ctx = new OffscreenCanvas(source.width, source.height).getContext('2d')
  ctx.drawImage(source, 0, 0)
  const pixels = ctx.getImageData(0, 0, source.width, source.height).data

  strokes(dot => paintHead(dot, pixels))
  strokes(paintHair)
  strokes(dot => paintBody(dot, pixels))
  strokes(extremos)

  ready = true
  fig.classList.add('ready')
  window.__READY = true
  window.__TOTAL_DOTS = total
  select('mode', fig.dataset.mode)
}

function render() {
  if (!ready || fig.dataset.space === '2d') return
  const mode = fig.dataset.mode
  ink.uniforms.density.value = unit * renderer.domElement.height * cam.zoom / (cam.top - cam.bottom)
  ink.uniforms.raw.value = mode === 'dots'
  field.visible = mode !== 'lines'
  guide.visible = mode === 'lines' || mode === 'overlay'
  if (mode === 'paint') draw(false)
  else renderer.render(scene, cam)
}

function frame() {
  const w = fig.clientWidth, h = fig.clientHeight
  if (!w || !h) return
  renderer.setSize(w, h)
  const face = fig.dataset.view === 'face'
  const target = new T.Vector3(0, (1458 - (face ? 222 : 782)) * unit, 0)
  cam.position.add(target).sub(control.target)
  control.target.copy(target)
  const height = unit * Math.max(face ? 152 : 840, (face ? 156 : 500) * h / w)
  cam.top = height; cam.bottom = -height; cam.right = height * w / h; cam.left = -cam.right
  cam.updateProjectionMatrix()
  control.update()
  render()
}

function turn(angle) {
  const y = fig.dataset.view === 'face' ? 222 : 782
  control.target.set(0, (1458 - y) * unit, 0)
  cam.position.set(4 * Math.sin(angle), 0, 4 * Math.cos(angle)).add(control.target)
  cam.zoom = 1; cam.updateProjectionMatrix(); control.update(); render()
}

function select(key, value) {
  fig.dataset[key] = value
  if (fig.dataset.space === '2d' && fig.dataset.mode === 'dots') fig.dataset.mode = 'paint'
  const flat = fig.dataset.space === '2d', face = fig.dataset.view === 'face'
  for (const b of document.querySelectorAll('button')) {
    const k = Object.keys(b.dataset)[0]
    if (k !== 'angle') b.setAttribute('aria-pressed', b.dataset[k] === fig.dataset[k])
    b.disabled = flat && (k === 'angle' || b.dataset.mode === 'dots')
  }
  fig.querySelector('svg').setAttribute('viewBox', face ? (fig.dataset.mode === 'lines' ? '345 76 540 290' : '330 84 364 282') : '0 0 1024 1536')
  note.textContent = flat
    ? 'Prancha frontal 2D do Kaito (1024 x 1536, ~7.5 cabecas).'
    : ready
      ? total.toLocaleString('pt-BR') + ' gotas · ' + (fig.dataset.mode === 'dots' ? 'Amostra 1 em 17. ' : '') + 'Processo completo original: referencia -> marcos -> pintura espacial 3D.'
      : 'Preparando os pigmentos...'
  if (key === 'view' || key === 'space') cam.zoom = 1
  frame()
}

window.__renderShot = ({view = 'body', mode = 'paint', angleDeg = 0, zoom = 1} = {}) => {
  fig.dataset.space = '3d'
  fig.dataset.view = view
  fig.dataset.mode = mode
  const w = fig.clientWidth, h = fig.clientHeight
  renderer.setSize(w, h)
  const face = view === 'face'
  const y = face ? 222 : 782
  control.target.set(0, (1458 - y) * unit, 0)
  const a = angleDeg * Math.PI / 180
  cam.position.set(4 * Math.sin(a), 0, 4 * Math.cos(a)).add(control.target)
  const height = unit * Math.max(face ? 152 : 840, (face ? 156 : 500) * h / w)
  cam.top = height; cam.bottom = -height; cam.right = height * w / h; cam.left = -cam.right
  cam.zoom = zoom
  cam.updateProjectionMatrix()
  control.update()
  render()
  return renderer.domElement.toDataURL('image/png').split(',')[1]
}

for (const b of document.querySelectorAll('button')) {
  b.onclick = () => b.dataset.angle !== undefined ? turn(Number(b.dataset.angle) * Math.PI / 180) : select(...Object.entries(b.dataset)[0])
}
control.addEventListener('change', render)
new ResizeObserver(frame).observe(fig)
turn(0)
select('space', '3d')
paint().catch(error => { console.error(error); note.textContent = error.message })
