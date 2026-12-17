"use client";

import React from "react";
import { RefreshCw, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("MindMate UI ErrorBoundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-card border border-border rounded-3xl p-8 text-center shadow-sm space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E9F5EC] dark:bg-[#1D352B] flex items-center justify-center mx-auto">
              <Shield className="w-6 h-6 text-[#2D6A4F] dark:text-[#74C69D]" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                Ada jeda sejenak di halaman ini
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Tenang saja, datamu tetap aman. Coba muat ulang halaman ini untuk melanjutkan dengan nyaman.
              </p>
            </div>
            <Button
              onClick={() => {
                this.setState({ hasError: false });
                if (typeof window !== "undefined") window.location.reload();
              }}
              className="rounded-full px-6"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Muat Ulang
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
