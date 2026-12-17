"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ClipboardCheck, Lightbulb, Compass } from "lucide-react";

interface InsightCardProps {
  insights: {
    name: string;
    description: string;
    symptoms: string[];
    solution: string[];
    timestamp: string | Date;
  }[];
}

export function InsightCard({ insights }: InsightCardProps) {
  const latestInsight = insights.length > 0 ? insights[0] : null;

  return (
    <Card className="hover:shadow-md">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-primary">
            <ClipboardCheck className="w-4 h-4" />
          </div>
          <div>
            <CardTitle className="text-base">Refleksi CBT Terakhir</CardTitle>
            <CardDescription className="text-xs">
              Rangkuman lembut dari kuesioner refleksi pikiranmu
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {latestInsight ? (
          <div className="rounded-2xl bg-background border border-border/80 p-5 space-y-4">
            <div className="space-y-1">
              <span className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-primary">
                Fokus Perhatian
              </span>
              <h3 className="text-base font-semibold text-foreground">
                {latestInsight.name}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {latestInsight.description}
              </p>
            </div>

            {(latestInsight.symptoms || []).length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tanda yang Teridentifikasi
                </h4>
                <ul className="space-y-1 text-sm text-foreground/85 list-disc list-inside">
                  {latestInsight.symptoms.map((symptom, i) => (
                    <li key={i}>{symptom}</li>
                  ))}
                </ul>
              </div>
            )}

            {(latestInsight.solution || []).length > 0 && (
              <div className="rounded-xl bg-[#E9F5EC]/70 dark:bg-[#172B22] border border-primary/15 p-4 space-y-1.5">
                <h4 className="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Langkah Kecil yang Disarankan
                </h4>
                <ul className="space-y-1 text-sm text-foreground/85 list-disc list-inside">
                  {latestInsight.solution.map((sol, i) => (
                    <li key={i}>{sol}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground text-right">
              Diperbarui{" "}
              {new Date(latestInsight.timestamp).toLocaleString("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-background border border-dashed border-border py-8 px-4 text-center space-y-2">
            <Compass className="w-7 h-7 mx-auto text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              Belum ada refleksi CBT
            </p>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
              Isi kuis refleksi CBT di menu aksi cepat untuk mengenal pola pikiranmu dengan lebih jernih.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
