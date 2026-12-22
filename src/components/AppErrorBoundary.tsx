import React from 'react';

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error): void {
    console.error('[StudioErrorBoundary]', error);
  }

  public render(): React.ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="flex w-screen h-screen items-center justify-center bg-[#22222c] p-6 text-[#242420]">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3">
          <h1 className="text-[17px] font-semibold text-[#bf401e]">
            Falha ao exibir o estúdio 3D
          </h1>
          <p className="text-[13px] text-[#5c5952] leading-relaxed">
            O navegador encontrou um erro ao iniciar a interface ou o contexto gráfico WebGL.
          </p>
          <p className="rounded-lg bg-[#f4f3ee] px-3 py-2 font-mono text-[11px] text-[#45433e] break-words">
            {this.state.error.message || 'Erro desconhecido'}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#f45831] text-white hover:opacity-90 cursor-pointer"
            >
              Recarregar estúdio
            </button>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#f4f3ee] text-[#242420] hover:bg-[#e8e6de] cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }
}
