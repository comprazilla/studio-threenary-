import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado na interface do estúdio.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#f3efe9] dark:bg-[#151312] text-[#24191e] dark:text-[#f2ece6] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1e1b19] border border-[#d7cec9] dark:border-[#342e2a] rounded-xl p-6">
            <h1 className="font-display text-2xl font-semibold mb-2">
              Falha ao renderizar o estúdio
            </h1>
            <p className="text-sm text-[#615058] dark:text-[#b5a9a2] mb-5">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#661a2f] text-white hover:bg-[#4d1222] transition-colors cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
