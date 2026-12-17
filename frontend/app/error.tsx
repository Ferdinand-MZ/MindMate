"use client";

import { useEffect } from "react";
import { RefreshCw, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App route error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-20">
      <div className="max-w-md w-full bg-card border border-border rounded-3xl p-8 text-center shadow-sm space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#E9F5EC] dark:bg-[#1D352B] flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6 text-[#2D6A4F] dark:text-[#74C69D]" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground">
            Halaman sedang beristirahat sejenak
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Terjadi kendala ringan saat memuat tampilan ini. Jangan khawatir, catatan dan percakapanmu tetap tersimpan dengan aman.
          </p>
        </div>
        <Button onClick={reset} className="rounded-full px-6">
          <RefreshCw className="w-4 h-4 mr-2" />
          Coba Lagi
        </Button>
      </div>
    </div>
  );
}
