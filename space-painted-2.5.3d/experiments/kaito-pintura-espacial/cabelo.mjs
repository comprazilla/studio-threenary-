// Cabelo curto azul-marinho/preto estilizado do Kaito (pintura espacial em gotas).
// Coordenadas em pixels da prancha 1024 x 1536 (cx = 512).
// Testa completamente livre acima de y=166; ambas as orelhas (y=220..268) 100% livres!

const locks = [
  // Topo / risca central varrida levemente para tras com volume estilizado
  [[0,164,58],[0,148,68],[0,126,56],[0,108,34],[0,106,0],[0,118,-40],[0,146,-68],[0,188,-82],[0,226,-78],[0,256,-66],[0,276,-48]],
  [[14,164,56],[16,146,68],[22,126,56],[26,110,32],[28,110,-2],[28,124,-40],[26,152,-67],[22,190,-80],[18,228,-76],[12,256,-65],[6,276,-48]],
  [[30,165,52],[34,148,64],[42,130,52],[48,118,28],[50,119,-4],[50,134,-39],[46,162,-63],[40,196,-75],[32,230,-72],[24,258,-62],[16,276,-46]],
  [[46,168,44],[52,154,54],[60,140,42],[66,132,20],[68,136,-8],[66,152,-38],[60,178,-58],[52,206,-68],[42,236,-66],[34,260,-58],[26,276,-44]],
  // Temporas altas acima da orelha contornando suavemente a frente e atras da orelha (z <= -22)
  [[60,178,34],[66,170,40],[71,164,26],[73,166,4],[72,178,-18],[69,198,-38],[63,222,-50],[54,244,-54],[44,262,-50],[36,274,-44],[28,279,-38]],
  [[66,192,24],[69,188,24],[71,188,8],[71,196,-14],[68,210,-30],[63,226,-42],[57,244,-46],[50,259,-45],[42,270,-41],[35,277,-36],[29,281,-33]],
  // Costeleta curta elegante contornando a frente e descendo atras da orelha (sem cobrir o pavilhao!)
  [[65,204,16],[67,204,14],[68,210,0],[67,218,-20],[63,232,-32],[58,246,-36],[52,258,-37],[46,268,-35],[39,275,-33],[34,279,-31],[29,281,-29]],
]

function spline(keys, t) {
  const k = Math.min(keys.length - 2, Math.floor(t)), f = t - k
  const a = keys[Math.max(0, k - 1)], b = keys[k], c = keys[k + 1], d = keys[Math.min(k + 2, keys.length - 1)]
  return b.map((x, i) => x + 0.5 * f * (c[i] - a[i] + f * (2 * a[i] - 5 * x + 4 * c[i] - d[i] + f * (3 * (x - c[i]) + d[i] - a[i]))))
}
const bell = t => Math.exp(-t * t)

export function paintHair(dot) {
  const width = locks.length - 1
  const density = 42
  const across = locks[0].map((_, i) => locks.map(path => path[i]))

  for (const side of [-1, 1]) {
    for (let j = 0; j <= width * density; j++) {
      const v = j / density
      const guide = across.map(path => spline(path, v))
      // Leve assimetria natural no topete varrido para o lado direito
      const strand = v + side * 0.025 * Math.sin(4.5 * v)
      const wave = Math.cos(strand * 7.8) + 0.25 * Math.sin(strand * 19.0)
      const fiber = 4 * Math.sin(strand * 72) + 2.5 * Math.sin(strand * 118)

      for (let m = 0; m < guide.length - 1; m++) {
        const [a, b, c] = guide[m], [d, e, f] = guide[m + 1]
        const step = Math.ceil(Math.hypot(d - a, e - b, f - c) / 0.58) + 6
        for (let k = 0; k < step; k++) {
          const u = m + k / step
          let [x, y, z] = spline(guide, u)
          // Volume frontal discreto do topete (y=104..160)
          const quiff = (u < 3.6 && v < 3.2) ? (4.5 * bell((u - 1.2) / 1.1) * bell(v / 2.2) * (side > 0 ? 1.15 : 0.85)) : 0
          const lift = 0.55 * wave * Math.min(1, v * 1.5) + quiff
          y -= lift * 0.72
          z += lift * (u < 3.2 ? 0.55 : -0.25)
          x = side * (x + 0.28 * wave * Math.min(1, v * 0.35))

          const light = 0.28 + 0.46 * bell((u - 2.6) / 2.2) + 0.16 * bell((u - 6.4) / 1.3) - 0.08 * side
          const gloss = bell((u - 2.0 - 0.18 * v - 0.12 * wave) / 0.55) + 0.35 * bell((u - 5.8 + 0.16 * v) / 0.72)
          const ink = light * (34 + 7 * wave + fiber) + gloss * (30 + 6 * wave)
          // Azul-marinho / carvao frio do cabelo do Kaito ([31, 30, 39] base)
          dot(512 + x, y, z, 20 + 0.88 * ink, 22 + 0.92 * ink, 30 + 1.18 * ink, 0.78)
        }
      }
    }
  }
}
