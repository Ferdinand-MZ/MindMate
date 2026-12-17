"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageCircle,
  BookOpen,
  LineChart,
  Users,
} from "lucide-react";
import { useSession } from "@/lib/contexts/session-context";
import { cn } from "@/lib/utils";

const MOBILE_TABS = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/therapy", label: "Obrolan", icon: MessageCircle },
  { href: "/journal", label: "Jurnal", icon: BookOpen },
  { href: "/insights", label: "Wawasan", icon: LineChart },
  { href: "/community", label: "Komunitas", icon: Users },
];

export function MobileBottomNav() {
  const { isAuthenticated } = useSession();
  const pathname = usePathname();

  if (!isAuthenticated) return null;
  if (pathname === "/therapy" || pathname.startsWith("/therapy/")) return null;

  return (
    <nav
      aria-label="Navigasi utama"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t border-border/80 px-2 py-1.5 safe-area-bottom"
    >
      <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
        {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/therapy"
              ? pathname === "/therapy" || pathname.startsWith("/therapy/")
              : pathname === href || pathname.startsWith(href + "/");

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors",
                active
                  ? "text-primary bg-secondary/80"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
