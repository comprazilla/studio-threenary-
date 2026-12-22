import * as THREE from 'three';

export interface SafeWebGLOptions {
  alpha?: boolean;
  antialias?: boolean;
  preserveDrawingBuffer?: boolean;
  powerPreference?: WebGLPowerPreference;
}

/**
 * Creates a Three.js WebGLRenderer without opening a throwaway probe context
 * and without throwing an uncaught error that unmounts the React tree when
 * WebGL is unavailable, restricted, or out of context slots.
 */
export function createSafeWebGLRenderer(
  options: SafeWebGLOptions = {}
): THREE.WebGLRenderer | null {
  const {
    alpha = false,
    antialias = true,
    preserveDrawingBuffer = false,
    powerPreference = 'high-performance',
  } = options;

  const attempts: THREE.WebGLRendererParameters[] = [
    {
      alpha,
      antialias,
      preserveDrawingBuffer,
      powerPreference,
      failIfMajorPerformanceCaveat: false,
    },
    {
      alpha,
      antialias: false,
      preserveDrawingBuffer,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    },
  ];

  for (const params of attempts) {
    try {
      const renderer = new THREE.WebGLRenderer(params);
      if (renderer.getContext()) {
        return renderer;
      }
      renderer.dispose();
    } catch {
      // Try next fallback configuration
    }
  }
  return null;
}

/**
 * Checks whether an already-created renderer uses a software rasterizer
 * (SwiftShader, llvmpipe, etc.) without allocating a second WebGL context.
 */
export function isRendererSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}
