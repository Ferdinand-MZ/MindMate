"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, Loader2 } from "lucide-react";
import { loginUser } from "@/lib/api/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/contexts/session-context";
import { setAuthCookie } from "@/lib/auth-cookie";
import { MindMateLogo } from "@/components/ui/MindMateLogo";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { checkSession } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await loginUser(email, password);
      localStorage.setItem("token", response.token);
      setAuthCookie(response.token);
      await checkSession();
      const redirect = searchParams.get("redirect") || "/dashboard";
      router.push(redirect);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Email atau kata sandi belum cocok. Silakan coba lagi."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-8 sm:p-10 rounded-3xl shadow-sm border-border/90">
      <div className="mb-8 text-center space-y-3">
        <div className="flex justify-center">
          <MindMateLogo variant="full" size="lg" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Selamat datang kembali
          </h1>
          <p className="text-sm text-muted-foreground">
            Masuk ke ruang amanmu untuk melanjutkan perjalanan bersama MindMate.
          </p>
        </div>
      </div>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-foreground">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="nama@email.com"
                className="pl-10 h-11 rounded-xl bg-background/60"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-foreground">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                placeholder="Masukkan kata sandimu"
                className="pl-10 h-11 rounded-xl bg-background/60"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FFF5F5] border border-destructive/20 px-4 py-3 text-xs text-destructive text-center font-medium">
            {error}
          </div>
        )}

        <Button
          className="w-full h-11 rounded-full font-semibold"
          type="submit"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              Sedang masuk...
            </>
          ) : (
            "Masuk"
          )}
        </Button>
      </form>

      <div className="my-6 border-t border-border/70" />

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
        <span>Belum punya akun?</span>
        <Link href="/signup" className="text-primary font-semibold hover:underline">
          Daftar
        </Link>
        <span>·</span>
        <Link href="/forgot-password" className="text-primary hover:underline">
          Lupa kata sandi?
        </Link>
      </div>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background px-4 pt-20 pb-12">
      <Suspense fallback={<div className="h-96 w-full max-w-md rounded-3xl bg-card border border-border animate-pulse" />}>
        <LoginFormInner />
      </Suspense>
    </div>
  );
}
