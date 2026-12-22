// Palco interativo Three.js WebGL do Masculino Pipeline (offline, Folha 1 + Folha 2, isolamento, Rig Universal)
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaleRenderer } from './contour.js';
import { bindMaleRig, DEFAULT_POSE } from './rig.mjs';

const $ = id => document.getElementById(id);
const all = sel => [...document.querySelectorAll(sel)];
const main = document.querySelector('main');

const UNIT = 0.001;
const CENTER_Y = 890;

const scene = new T.Scene();
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});

const isSoftwareGl = (() => {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(2, Math.max(1.25, devicePixelRatio)));
renderer.setClearColor(0x1e222c);
main.append(renderer.domElement);

const orbit = new OrbitControls(cam, renderer.domElement);
orbit.enableDamping = !isSoftwareGl;
orbit.dampingFactor = 0.08;
orbit.minZoom = 0.5;
orbit.maxZoom = 12;

const drawPost = createMaleRenderer(renderer, scene, cam);

const model = new T.Group();
scene.add(model);
model.scale.setScalar(UNIT);
model.position.set(0, -CENTER_Y * UNIT, 0);

const parts = {};
const density = { value: 1 };
const raw = { value: false };
const isolateSide = { value: 0 };

let meta = null;
let rig = null;
let sheet = 2;
let showOutfit = true;
let showHair = true;
let hideArms = false;
let surfaceMode = 'paint'; // paint | clay | dots
let focus = 'corpo';
let otherSide = false;
let yawDeg = 0;
let demoActive = false;
let demoStart = 0;
let animFrame = 0;

const curPose = { ...DEFAULT_POSE };

function makeMaterial(isIsolatedLimb) {
  return new T.ShaderMaterial({
    uniforms: {
      density,
      raw,
      isolateSide: isIsolatedLimb ? isolateSide : { value: 0 },
    },
    vertexShader: `
      uniform float density, isolateSide;
      uniform bool raw;
      attribute vec3 pigment;
      attribute float diameter;
      varying vec3 rgb;
      void main() {
        if (raw && gl_VertexID % 13 != 0) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
        if (isolateSide < -0.5 && position.x > 10.0) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
        if (isolateSide > 0.5 && position.x < -10.0) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
        rgb = pigment;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = raw ? 1.42 : max(1.48, diameter * density * 1.84 + 0.52);
      }`,
    fragmentShader: `
      varying vec3 rgb;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        if (dot(p, p) > 0.25) discard;
        gl_FragColor = vec4(rgb, 1.);
      }`,
  });
}

async function init() {
  meta = JSON.parse($('meta').textContent);
  const b64 = $('ink').textContent;
  $('ink').remove();
  const compressed = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());

  let offset = 0;
  for (const [key, n] of Object.entries(meta.counts)) {
    const xyz = new Float32Array(n * 3);
    const rgb = new Uint8Array(n * 3);
    const size = new Float32Array(n);
    const src = bytes.subarray(offset, offset + 10 * n);
    for (let i = 0; i < n; i++) {
      xyz[3 * i]     = ((src[i]         + 256 * src[n + i])     << 16 >> 16) / 16;
      xyz[3 * i + 1] = ((src[2 * n + i] + 256 * src[3 * n + i]) << 16 >> 16) / 16;
      xyz[3 * i + 2] = ((src[4 * n + i] + 256 * src[5 * n + i]) << 16 >> 16) / 16;
      for (let k = 0; k < 3; k++) rgb[3 * i + k] = src[(6 + k) * n + i];
      size[i] = src[9 * n + i] / 48;
    }
    offset += 10 * n;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(xyz, 3));
    g.setAttribute('pigment', new T.BufferAttribute(rgb, 3, true));
    g.setAttribute('diameter', new T.BufferAttribute(size, 1));
    const isCommonBody = ['pele', 'bermuda', 'chino'].includes(key);
    const pts = new T.Points(g, makeMaterial(isCommonBody));
    pts.name = key;
    parts[key] = pts;
    model.add(pts);
  }
  if (offset !== bytes.length) throw new Error('Contagem incompatível');

  rig = bindMaleRig(parts, meta);
  syncVisibility();
  frameCamera(0);
  rig.applyPose(curPose, 0);
  renderOnce();

  const totalGotas = Object.values(meta.counts).reduce((a, b) => a + b, 0);
  $('status').textContent = `${totalGotas.toLocaleString('pt-BR')} gotas 3D · PCHIP + Rig`;
  window.ready = true;
}

function syncVisibility() {
  const s1Only = new Set(['regata', 'bermuda', 'chineloL', 'chineloR']);
  const s2Only = new Set(['camiseta', 'blazer', 'blazerMangaL', 'blazerMangaR', 'cinto', 'chino', 'tenisL', 'tenisR']);
  const armParts = new Set(['bracoL', 'bracoR', 'maoL', 'unhasMaoL', 'maoR', 'unhasMaoR', 'blazerMangaL', 'blazerMangaR']);
  const hideToesOnShoe = sheet === 2 && showOutfit;

  for (const [k, obj] of Object.entries(parts)) {
    let vis = true;
    if (s1Only.has(k)) vis = sheet === 1 && showOutfit;
    else if (s2Only.has(k)) vis = sheet === 2 && showOutfit;
    else if (k === 'cabelo') vis = sheet === 2 && showHair;
    else if (['peL', 'unhasPeL', 'peR', 'unhasPeR'].includes(k)) {
      vis = !hideToesOnShoe;
    }

    if (hideArms && armParts.has(k)) vis = false;

    if (focus === 'maos') {
      const targetSide = otherSide ? 'L' : 'R';
      if ((k.startsWith('mao') || k.startsWith('unhasMao') || k.startsWith('braco') || k.startsWith('blazerManga')) && !k.endsWith(targetSide)) vis = false;
      isolateSide.value = otherSide ? -1 : 1;
    } else if (focus === 'pes') {
      const targetSide = otherSide ? 'L' : 'R';
      if (((k === 'peL' || k === 'peR') || k.startsWith('unhasPe') || k.startsWith('chinelo') || k.startsWith('tenis')) && !k.endsWith(targetSide)) vis = false;
      isolateSide.value = otherSide ? -1 : 1;
    } else {
      isolateSide.value = 0;
    }

    obj.visible = vis;
  }

  $('toggleOutfit').setAttribute('aria-pressed', String(showOutfit));
  $('toggleHair').setAttribute('aria-pressed', String(showHair));
  $('other').hidden = focus !== 'maos' && focus !== 'pes';
  for (const el of all('[data-sheet]')) el.classList.toggle('active', Number(el.dataset.sheet) === sheet);
  for (const el of all('[data-f]')) el.classList.toggle('active', el.dataset.f === focus);
  for (const [bid, m] of [['modePaint', 'paint'], ['modeClay', 'clay'], ['modeDots', 'dots']]) {
    $(bid).classList.toggle('active', surfaceMode === m);
  }
}

const VIEWS = {
  corpo: { target: [0, 0.0, 0], halfH: 1.02 },
  face:  { target: [0, 0.72, 0.02], halfH: 0.21 },
  maos:  { target: [0.27, -0.02, 0.02], halfH: 0.20 },
  pes:   { target: [0.123, -0.80, 0.06], halfH: 0.22 },
};

function updateCamProjection() {
  const w = main.clientWidth;
  const h = main.clientHeight;
  renderer.setSize(w, h, false);
  const v = VIEWS[focus];
  const aspect = w / Math.max(1, h);
  const halfH = v.halfH * Math.max(1, (focus === 'corpo' ? 0.56 : 0.78) / aspect);
  cam.top = halfH;
  cam.bottom = -halfH;
  cam.right = halfH * aspect;
  cam.left = -cam.right;
  cam.updateProjectionMatrix();
}

function frameCamera(newYawDeg = yawDeg) {
  yawDeg = newYawDeg;
  updateCamProjection();
  const v = VIEWS[focus];
  const sideMult = (focus === 'maos' || focus === 'pes') && otherSide ? -1 : 1;
  orbit.target.set(v.target[0] * sideMult, v.target[1], v.target[2]);
  const rad = (-yawDeg * Math.PI) / 180;
  const dist = 3.2;
  cam.position.set(
    orbit.target.x + dist * Math.sin(rad),
    orbit.target.y + (focus === 'pes' ? 0.55 : 0.02),
    orbit.target.z + dist * Math.cos(rad)
  );
  cam.zoom = 1;
  cam.updateProjectionMatrix();
  orbit.update();

  for (const b of all('[data-a]')) b.setAttribute('aria-pressed', String(Number(b.dataset.a) === yawDeg));
}

function renderOnce() {
  if (!rig) return;
  density.value = UNIT * renderer.domElement.height * cam.zoom / Math.max(1e-4, cam.top - cam.bottom);
  raw.value = surfaceMode === 'dots';
  if (raw.value) renderer.render(scene, cam);
  else drawPost(surfaceMode === 'clay');
}

function scheduleNext(cb) {
  if (isSoftwareGl) {
    animFrame = window.setTimeout(cb, 80);
  } else {
    animFrame = requestAnimationFrame(cb);
  }
}

function loop() {
  const needsTick = curPose.action !== 'repouso' || demoActive;
  if (!needsTick) {
    animFrame = 0;
    return;
  }
  const tSec = performance.now() * 0.001;
  if (demoActive) {
    const dt = tSec - demoStart;
    if (dt > 4.6) {
      demoActive = false;
      Object.assign(curPose, DEFAULT_POSE);
      $('demoBtn').classList.remove('active');
      rig.applyPose(curPose, 0);
      renderOnce();
      animFrame = 0;
      return;
    } else {
      curPose.lookX = Math.sin(dt * 2.2) * 0.75;
      curPose.mouthOpen = Math.max(0, Math.sin(dt * 5.2)) * 0.72;
      curPose.smile = 0.55 * Math.sin(dt * 1.4);
    }
  }
  rig.applyPose(curPose, tSec);
  renderOnce();
  scheduleNext(loop);
}

function kickLoop() {
  if (!animFrame) scheduleNext(loop);
}

function resetNeutral() {
  demoActive = false;
  if (animFrame) {
    cancelAnimationFrame(animFrame);
    clearTimeout(animFrame);
    animFrame = 0;
  }
  $('demoBtn').classList.remove('active');
  Object.assign(curPose, DEFAULT_POSE);
  for (const el of all('[data-act]')) el.classList.toggle('active', el.dataset.act === 'repouso');
  $('mouthOpen').value = '0';
  $('smile').value = '0';
  $('lookX').value = '0';
  $('blink').value = '0';
  $('fingerCurl').value = '8';
  rig.applyPose(curPose, 0);
  renderOnce();
}

for (const b of all('[data-a]')) {
  b.onclick = () => {
    frameCamera(Number(b.dataset.a));
    renderOnce();
  };
}
for (const b of all('[data-sheet]')) {
  b.onclick = () => {
    sheet = Number(b.dataset.sheet);
    syncVisibility();
    renderOnce();
  };
}
for (const b of all('[data-f]')) {
  b.onclick = () => {
    focus = b.dataset.f;
    otherSide = false;
    syncVisibility();
    frameCamera(yawDeg);
    renderOnce();
  };
}
$('other').onclick = () => {
  otherSide = !otherSide;
  syncVisibility();
  frameCamera(yawDeg);
  renderOnce();
};
for (const [id, m] of [['modePaint', 'paint'], ['modeClay', 'clay'], ['modeDots', 'dots']]) {
  $(id).onclick = () => {
    surfaceMode = m;
    syncVisibility();
    renderOnce();
  };
}
$('toggleOutfit').onclick = () => { showOutfit = !showOutfit; syncVisibility(); renderOnce(); };
$('toggleHair').onclick = () => { showHair = !showHair; syncVisibility(); renderOnce(); };

for (const b of all('[data-act]')) {
  b.onclick = () => {
    demoActive = false;
    $('demoBtn').classList.remove('active');
    curPose.action = b.dataset.act;
    for (const el of all('[data-act]')) el.classList.toggle('active', el === b);
    if (curPose.action === 'repouso') {
      if (animFrame) {
        cancelAnimationFrame(animFrame);
        clearTimeout(animFrame);
        animFrame = 0;
      }
      rig.applyPose(curPose, 0);
      renderOnce();
    } else {
      kickLoop();
    }
  };
}

$('demoBtn').onclick = () => {
  demoActive = !demoActive;
  $('demoBtn').classList.toggle('active', demoActive);
  if (demoActive) {
    demoStart = performance.now() * 0.001;
    if (focus !== 'face') {
      focus = 'face';
      syncVisibility();
      frameCamera(0);
    }
    kickLoop();
  } else {
    resetNeutral();
  }
};

$('resetBtn').onclick = resetNeutral;

const bindSlider = (id, key, scale = 0.01) => {
  $(id).oninput = e => {
    const val = Number(e.target.value) * scale;
    if (key === 'blink') {
      curPose.blinkL = val;
      curPose.blinkR = val;
    } else {
      curPose[key] = val;
    }
    rig.applyPose(curPose, 0);
    renderOnce();
  };
};
bindSlider('mouthOpen', 'mouthOpen');
bindSlider('smile', 'smile');
bindSlider('lookX', 'lookX');
bindSlider('blink', 'blink');
bindSlider('fingerCurl', 'fingerCurl');

orbit.addEventListener('change', () => renderOnce());
window.addEventListener('resize', () => { updateCamProjection(); renderOnce(); });

// Hook determinístico para auditoria visual do pipeline e testar.mjs
window.qaView = ({
  s = 2,
  f = 'corpo',
  a = 0,
  act = 'repouso',
  t = 0,
  surf = 'paint',
  outfit = true,
  hair = true,
  other = false,
  noArms = false,
  hud = true,
  pose = null,
} = {}) => {
  demoActive = false;
  if (animFrame) {
    cancelAnimationFrame(animFrame);
    clearTimeout(animFrame);
    animFrame = 0;
  }
  const hdr = document.querySelector('header');
  const ftr = document.querySelector('footer');
  if (hdr) hdr.style.display = hud ? '' : 'none';
  if (ftr) ftr.style.display = hud ? '' : 'none';
  sheet = s;
  focus = f;
  surfaceMode = surf;
  showOutfit = outfit;
  showHair = hair;
  otherSide = other;
  hideArms = noArms;
  Object.assign(curPose, DEFAULT_POSE, pose || {}, { action: act });
  for (const el of all('[data-act]')) el.classList.toggle('active', el.dataset.act === act);
  syncVisibility();
  frameCamera(a);
  rig.applyPose(curPose, t);
  renderOnce();
  return Object.values(parts).reduce((acc, o) => acc + (o.visible ? o.geometry.attributes.position.count : 0), 0);
};

window.resetNeutral = resetNeutral;

init().catch(err => {
  console.error(err);
  $('status').textContent = 'Erro ao iniciar: ' + err.message;
});
