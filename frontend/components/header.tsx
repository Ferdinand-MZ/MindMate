"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./theme-toggle";
import { SignInButton } from "@/components/auth/sign-in-button";
import { useSession } from "@/lib/contexts/session-context";
import { MindMateLogo } from "@/components/ui/MindMateLogo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
}

const PUBLIC_NAV: NavItem[] = [
  { href: "/features", label: "Fitur" },
  { href: "/about", label: "Tentang" },
];

const AUTH_NAV: NavItem[] = [
  { href: "/dashboard", label: "Beranda" },
  { href: "/therapy", label: "Obrolan" },
  { href: "/journal", label: "Jurnal" },
  { href: "/insights", label: "Wawasan" },
  { href: "/community", label: "Komunitas" },
];

export function Header() {
  const { isAuthenticated, hasStaffAccess, logout } = useSession();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const visibleNav: NavItem[] = isAuthenticated
    ? hasStaffAccess
      ? [...AUTH_NAV, { href: "/admin", label: "Admin" }]
      : AUTH_NAV
    : PUBLIC_NAV;

  const isActive = (href: string) => {
    if (href === "/therapy") {
      return pathname === "/therapy" || pathname.startsWith("/therapy/");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="w-full fixed top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border/80">
      <header className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link
            href={isAuthenticated ? "/dashboard" : "/"}
            className="flex items-center transition-opacity hover:opacity-90"
          >
            <MindMateLogo
              variant="full"
              size="md"
              tagline="Ruang tenang harianmu"
              className="[&_span:last-child>span:last-child]:hidden sm:[&_span:last-child>span:last-child]:inline"
            />
          </Link>

          {/* Clean Airbnb-minimal text-only pill navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-background/80 border border-border/70 rounded-full px-1.5 py-1">
            {visibleNav.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
                    active
                      ? "bg-card text-primary shadow-sm border border-border/70"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/70"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right utility controls (clean flat 2D icons only) */}
          <div className="flex items-center gap-2">
            <ThemeToggle />

            {isAuthenticated ? (
              <>
                <Button
                  asChild
                  size="sm"
                  className="hidden sm:inline-flex rounded-full px-4 h-9"
                >
                  <Link href="/therapy">Mulai Bicara</Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={logout}
                  className="hidden md:inline-flex rounded-full text-muted-foreground hover:text-foreground h-9 px-3"
                >
                  <LogOut className="w-4 h-4 mr-1.5" />
                  Keluar
                </Button>
              </>
            ) : (
              <SignInButton className="rounded-full h-9 px-5" />
            )}

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label="Toggle Menu"
            >
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile dropdown (text-only nav links) */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-border py-3 space-y-1 bg-card">
            {visibleNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMenuOpen(false)}
                className={cn(
                  "block px-4 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-secondary/70 text-primary"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-border/60 flex flex-col gap-2 px-1">
              {isAuthenticated ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsMenuOpen(false);
                    logout();
                  }}
                  className="w-full rounded-full justify-center text-muted-foreground"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Keluar
                </Button>
              ) : (
                <SignInButton className="w-full rounded-full" />
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
