import Link from "next/link";
import { MindMateLogo } from "@/components/ui/MindMateLogo";

export function Footer() {
  return (
    <footer className="w-full border-t border-border/80 bg-card py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <MindMateLogo variant="full" size="sm" />
          <span className="text-xs text-muted-foreground">
            · Ruang tenang dan aman untuk kesehatan mentalmu
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
          <Link href="/features" className="hover:text-foreground transition-colors">
            Fitur
          </Link>
          <Link href="/about" className="hover:text-foreground transition-colors">
            Tentang
          </Link>
          <span className="text-border">|</span>
          <span>
            Darurat Indonesia:{" "}
            <a
              href="tel:119"
              className="font-medium text-primary hover:underline"
            >
              119 ext 8
            </a>
          </span>
          <span>© {new Date().getFullYear()} MindMate</span>
        </div>
      </div>
    </footer>
  );
}
