const BENIGN_TFLITE_INFO_RE = /^INFO:\s*(Created TensorFlow Lite XNNPACK delegate|Initialized TensorFlow Lite)/;

let activeSuppressors = 0;
let originalConsoleError: typeof console.error | null = null;

/**
 * MediaPipe's Emscripten WASM runtime writes benign `INFO:` lines (such as
 * "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.") to stderr,
 * which browsers surface as `console.error`. This wrapper temporarily
 * redirects only those informational TFLite lines to `console.info` during
 * model initialization while leaving all real errors untouched.
 */
export async function withQuietMediaPipeInit<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof console === 'undefined' || typeof console.error !== 'function') {
    return fn();
  }

  if (activeSuppressors === 0) {
    originalConsoleError = console.error;
    const orig = originalConsoleError;
    console.error = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && BENIGN_TFLITE_INFO_RE.test(args[0].trim())) {
        console.info(...args);
        return;
      }
      orig.apply(console, args);
    };
  }
  activeSuppressors += 1;

  try {
    return await fn();
  } finally {
    activeSuppressors -= 1;
    if (activeSuppressors === 0 && originalConsoleError) {
      console.error = originalConsoleError;
      originalConsoleError = null;
    }
  }
}
