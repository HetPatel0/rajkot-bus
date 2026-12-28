"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

interface MapErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  retryLabel?: string;
}

interface MapErrorBoundaryState {
  hasError: boolean;
}

export class MapErrorBoundary extends Component<
  MapErrorBoundaryProps,
  MapErrorBoundaryState
> {
  state: MapErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Map rendering error:", error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="map-loading-grid flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="max-w-xs rounded-md border border-line bg-surface/95 px-3 py-2 text-[12.5px] font-medium text-ink">
            {this.props.fallbackTitle ?? "Unable to display the map right now."}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {this.props.retryLabel ?? "Retry map"}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
