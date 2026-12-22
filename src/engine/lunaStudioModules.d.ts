declare module '../../space-painted-2.5.3d/experiments/pipeline/point-rig.js' {
  import type * as THREE from 'three';
  export function bindPigments(
    geometry: THREE.BufferGeometry,
    ids: Uint8Array,
    rig: { parents: number[]; pivots: THREE.Vector3[]; matrices: THREE.Matrix4[] },
    radius: number
  ): (i: number, out: THREE.Vector3, softness: number) => THREE.Vector3;
  export function pointVertex(count: number): string;
}

declare module '../../space-painted-2.5.3d/experiments/studio/rig.js' {
  export function createRig(profile?: unknown): unknown;
}

declare module '../../space-painted-2.5.3d/experiments/studio/jacket.js' {
  export function createJacket(rig: unknown): unknown;
}

declare module '../../space-painted-2.5.3d/experiments/studio/sleeves.js' {
  export function createSleeves(rig: unknown): unknown;
}

declare module '../../space-painted-2.5.3d/experiments/studio/motion.js' {
  export function loadMotion(rig: unknown): Promise<unknown[]>;
  export function compileUniversalCmuClip(rawClip: unknown, rig: unknown, rootScale?: number): unknown;
}

declare module '../../space-painted-2.5.3d/experiments/studio/export-motion.js' {
  export function motionBVH(rig: unknown, action: unknown, sample: (t: number) => void): string;
}

declare module '../../space-painted-2.5.3d/experiments/luna-impacto/saco.js' {
  export function criarSaco(threeNs: unknown, scene: unknown): unknown;
}
