"use client";

import React from "react";
import { RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message ?? "Unexpected view error",
    };
  }

  componentDidCatch(error: Error) {
    console.error("Kaamigo ErrorBoundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center bg-[#FAF8F5] px-6 text-center text-[#18181B]">
          <div className="max-w-sm rounded-3xl border border-black/[0.08] bg-white p-6 shadow-lg">
            <h2 className="font-heading text-lg font-extrabold">
              Something went off-track
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
              {this.state.message ||
                "We hit a quick snag rendering this screen. Tap below to reload cleanly."}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: null })}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#09090B] px-4 text-xs font-semibold text-white transition hover:bg-[#27272A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
