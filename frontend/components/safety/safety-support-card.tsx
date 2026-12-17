"use client";

import { useState } from "react";
import { Phone, Wind, Eye, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CrisisModal } from "@/components/crisis/crisis-modal";
import type { CrisisAssessment } from "@/lib/api/features";

interface SafetySupportCardProps {
  assessment: CrisisAssessment;
  compact?: boolean;
}

/**
 * Calm, non-alarmist Safety Support Card triggered when MindMate's
 * multi-signal risk triage model detects elevated distress or self-harm risk.
 */
export function SafetySupportCard({
  assessment,
  compact = false,
}: SafetySupportCardProps) {
  const [modalTab, setModalTab] = useState<"hotlines" | "breathing" | "grounding" | null>(
    null
  );

  if (!assessment?.shouldShowSafetyCard) return null;

  return (
    <>
      <div
        role="region"
        aria-label="Dukungan Keselamatan"
        className="rounded-2xl border border-[#C1121F]/20 bg-[#FFF5F5] dark:bg-[#2A1518] p-5 space-y-4 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#C1121F]/10 flex items-center justify-center shrink-0 mt-0.5">
            <Shield className="w-5 h-5 text-[#9F1239] dark:text-rose-300" />
          </div>
          <div className="space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-[#7F1D1D] dark:text-rose-100">
                Kamu tidak harus melewati ini sendirian
              </h4>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/80 dark:bg-black/20 text-[#9F1239] dark:text-rose-200 border border-[#C1121F]/15">
                Dukungan tersedia 24 jam
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6B2127] dark:text-rose-200/90 leading-relaxed">
              Apa yang kamu rasakan saat ini terdengar sangat berat. Ada orang-orang terlatih yang siap mendengarkan dengan tenang dan menjaga kerahasiaanmu sekarang juga.
            </p>
          </div>
        </div>

        {/* Verified Hotline Quick Cards */}
        <div className={`grid gap-2.5 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
          {(assessment.resources.length > 0
            ? assessment.resources.slice(0, 2)
            : [
                {
                  name: "Into The Light / SEJIWA",
                  contact: "119 ext 8",
                  description: "Layanan konseling krisis 24 jam",
                  availability: "24 Jam • Gratis",
                },
                {
                  name: "Darurat Nasional",
                  contact: "112",
                  description: "Jika dalam bahaya fisik langsung",
                  availability: "24 Jam",
                },
              ]
          ).map((res) => (
            <a
              key={res.contact}
              href={`tel:${res.contact.replace(/[^0-9]/g, "")}`}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-card border border-[#C1121F]/15 hover:border-[#9F1239]/40 transition-all group"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">
                  {res.name}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {res.availability}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9F1239] dark:text-rose-300 bg-[#FFF1F2] dark:bg-rose-950/50 px-3 py-1.5 rounded-full shrink-0">
                <Phone className="w-3 h-3" />
                {res.contact}
              </span>
            </a>
          ))}
        </div>

        {/* Calm grounding quick-starts */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setModalTab("grounding")}
            className="rounded-full bg-white dark:bg-card border-border text-xs h-8"
          >
            <Eye className="w-3.5 h-3.5 mr-1 text-primary" />
            Coba Grounding 5-4-3-2-1
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setModalTab("breathing")}
            className="rounded-full bg-white dark:bg-card border-border text-xs h-8"
          >
            <Wind className="w-3.5 h-3.5 mr-1 text-primary" />
            Napas Kotak 4-4-4-4
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setModalTab("hotlines")}
            className="rounded-full text-xs h-8 text-[#9F1239] dark:text-rose-200 hover:bg-white/60"
          >
            Lihat semua hotline
          </Button>
        </div>
      </div>

      <CrisisModal
        open={modalTab !== null}
        initialTab={modalTab ?? "hotlines"}
        onClose={() => setModalTab(null)}
      />
    </>
  );
}
