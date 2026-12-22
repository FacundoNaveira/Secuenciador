import { env } from '@/lib/env';
import { isWebGLAvailable } from '@/utils/webglSupport';

export function App() {
  const webglSupported = isWebGLAvailable();

  return (
    <div
      data-testid="app-root"
      className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100"
    >
      <header
        data-testid="app-header"
        className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-4 backdrop-blur-md"
      >
        <h1 className="truncate text-sm font-semibold tracking-wide text-slate-100 sm:text-base">
          {env.VITE_APP_TITLE}
        </h1>
        <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-300">
          Fase 1 MVP
        </span>
      </header>

      <main
        data-testid="simulator-viewport"
        className="relative flex flex-1 items-center justify-center overflow-hidden bg-slate-950"
      >
        {webglSupported ? (
          <div className="text-center text-sm text-slate-400">
            Viewport 3D listo para montar escena del Club Fortín Barracas.
          </div>
        ) : (
          <div
            role="status"
            className="mx-4 max-w-md rounded-xl border border-slate-800 bg-slate-900/80 p-6 text-center shadow-xl"
          >
            <p className="text-sm font-medium text-slate-200">
              WebGL no disponible en este entorno
            </p>
            <p className="mt-1 text-xs text-slate-400">
              El simulador 3D requiere aceleración gráfica WebGL habilitada.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
