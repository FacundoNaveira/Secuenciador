/**
 * Safely checks whether WebGL (WebGL2 or WebGL1) is available in the current browser/environment.
 * Returns false in SSR, jsdom, or environments without GPU support without throwing.
 */
export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return context !== null;
  } catch {
    return false;
  }
}

const SOFTWARE_RENDERER_PATTERN =
  /swiftshader|llvmpipe|softpipe|software|basic render driver/i;

/**
 * Detects CPU-bound software WebGL rasterizers (e.g., SwiftShader in headless Chromium)
 * so the 3D canvas can scale down pixel fill and MSAA without affecting hardware GPUs.
 */
export function isSoftwareWebGLRenderer(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return false;
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const unmaskedRenderer = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : null;
    const renderer =
      typeof unmaskedRenderer === 'string' && unmaskedRenderer.length > 0
        ? unmaskedRenderer
        : gl.getParameter(gl.RENDERER);

    return (
      typeof renderer === 'string' && SOFTWARE_RENDERER_PATTERN.test(renderer)
    );
  } catch {
    return false;
  }
}
