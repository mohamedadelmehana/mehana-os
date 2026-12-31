import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Panel, PanelBody } from '@/components/ui/panel';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('[MEHANA OS ErrorBoundary]', error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <Panel className="w-full max-w-md">
            <PanelBody className="flex flex-col items-center p-6 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-foreground">
                Something went wrong
              </h2>
              <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                {this.state.message}
              </p>
              <div className="mt-5 flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={this.handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry view
                </Button>
                <Button
                  size="sm"
                  onClick={() => window.location.assign('/dashboard')}
                >
                  Return home
                </Button>
              </div>
            </PanelBody>
          </Panel>
        </div>
      );
    }

    return this.props.children;
  }
}
