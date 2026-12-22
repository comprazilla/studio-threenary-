import fs from 'node:fs';
import path from 'node:path';
import wabtFactory from 'wabt';

const WAT_PATH = path.resolve('wasm-core/scan3d_kernel.wat');
const OUT_WASM = path.resolve('public/assets/wasm/scan3d_kernel.wasm');

async function buildWasm() {
  const wabt = await wabtFactory();
  const watSrc = fs.readFileSync(WAT_PATH, 'utf8');
  const mod = wabt.parseWat(WAT_PATH, watSrc);
  mod.validate();
  const { buffer } = mod.toBinary({ write_debug_names: false });
  mod.destroy();

  fs.mkdirSync(path.dirname(OUT_WASM), { recursive: true });
  fs.writeFileSync(OUT_WASM, Buffer.from(buffer));

  // Self-test instantiation and kernel verification in Node WebAssembly engine
  const { instance } = await WebAssembly.instantiate(buffer);
  const exp = instance.exports;
  const mem = new Uint8Array(exp.memory.buffer);
  const i32 = new Int32Array(exp.memory.buffer);
  const f32 = new Float32Array(exp.memory.buffer);

  // Synthetic 16x16 white bg with 6x10 colored subject in center
  const w = 16, h = 16;
  const rgbaPtr = 0;
  const maskPtr = 4096;
  const bboxPtr = 8192;
  const edgePtr = 12288;
  const slicePtr = 16384;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = rgbaPtr + (y * w + x) * 4;
      const inside = x >= 5 && x <= 10 && y >= 3 && y <= 12;
      mem[p] = inside ? 235 : 255;
      mem[p + 1] = inside ? 175 : 255;
      mem[p + 2] = inside ? 130 : 255;
      mem[p + 3] = 255;
    }
  }
  const fg = exp.segment_foreground(rgbaPtr, maskPtr, bboxPtr, w, h, 24 * 24, 0);
  exp.extract_dog_edges(rgbaPtr, maskPtr, edgePtr, w, h);
  exp.extract_scan_slices(maskPtr, slicePtr, w, h, i32[(bboxPtr >> 2) + 1], i32[(bboxPtr >> 2) + 3], 4);
  const iou = exp.compute_mask_iou(maskPtr, maskPtr, w * h);

  // Test fairing
  const railPtr = 20480;
  const scratchPtr = 24576;
  f32[railPtr >> 2] = 10;
  f32[(railPtr >> 2) + 1] = 20;
  f32[(railPtr >> 2) + 2] = 10;
  exp.fair_rail_pchip(railPtr, scratchPtr, 3, 2, 0.35);

  if (fg !== 60 || iou !== 10000) {
    throw new Error(`WASM self-test failed: fg=${fg}, iou=${iou}`);
  }
  console.log(
    `[WASM BUILD OK] ${path.relative(process.cwd(), OUT_WASM)} (${buffer.byteLength} bytes) | self-test fg=${fg}, iou=${iou / 100}%`
  );
}

buildWasm().catch((err) => {
  console.error('[WASM BUILD FAILED]', err);
  process.exit(1);
});
