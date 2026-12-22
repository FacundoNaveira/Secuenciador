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
