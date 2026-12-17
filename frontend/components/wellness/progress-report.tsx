"use client";

import { useState, useRef, useEffect } from "react";
import {
  TrendingUp,
  Download,
  Loader2,
  BarChart2,
  BookOpen,
  MessageSquare,
  ClipboardCheck,
  Leaf,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getProgressReport } from "@/lib/api/features";

interface WeeklyMood {
  week: number;
  avg: number;
  count: number;
}

interface ProgressData {
  period: { label: string };
  mood: {
    totalEntries: number;
    average: number | null;
    min: number | null;
    max: number | null;
    weeklyTrend: WeeklyMood[];
  };
  sessions: {
    total: number;
    totalMessages: number;
    topThemes: { theme: string; count: number }[];
  };
  journals: { total: number };
  insights: { total: number };
  aiSummary: string;
}

function MoodBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.max(4, Math.min(100, Math.round((value / max) * 100)));
  const barClass =
    value < 35
      ? "bg-amber-500"
      : value < 65
      ? "bg-[#74C69D]"
      : "bg-[#2D6A4F] dark:bg-[#74C69D]";

  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 bg-muted rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-medium text-muted-foreground w-8 text-right">
        {value}
      </span>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex flex-col items-start gap-2 p-4 rounded-2xl bg-background border border-border/80">
      <div className="w-8 h-8 rounded-xl bg-secondary flex items-center justify-center text-primary">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function ProgressReport() {
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ProgressData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getProgressReport();
        if (!cancelled) setReport(data.data);
      } catch {
        if (!cancelled) setError("Belum dapat memuat laporan bulan ini.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const exportToPDF = async () => {
    if (!report || !reportRef.current) return;
    setExporting(true);

    try {
      const printWindow = window.open("", "_blank");
      if (!printWindow) return;

      const moodLabel =
        report.mood.average === null
          ? "Belum ada data"
          : report.mood.average < 35
          ? "Perlu perhatian ekstra"
          : report.mood.average < 66
          ? "Cukup stabil"
          : "Baik dan tenang";

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>Laporan Kemajuan MindMate — ${report.period.label}</title>
          <style>
            body { font-family: 'Plus Jakarta Sans', 'Segoe UI', sans-serif; max-width: 720px; margin: 40px auto; color: #222222; padding: 0 24px; background: #FFFFFF; }
            h1 { color: #1B4332; font-size: 26px; margin-bottom: 4px; }
            .subtitle { color: #6B7280; font-size: 14px; margin-bottom: 28px; }
            .section { margin-bottom: 28px; }
            h2 { font-size: 15px; color: #1B4332; border-bottom: 1px solid #E5E7EB; padding-bottom: 8px; margin-bottom: 14px; }
            .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
            .stat-box { background: #F7F9F7; border: 1px solid #E5E7EB; border-radius: 14px; padding: 14px; text-align: center; }
            .stat-value { font-size: 26px; font-weight: 700; color: #1B4332; }
            .stat-label { font-size: 12px; color: #6B7280; margin-top: 4px; }
            .summary-box { background: #E9F5EC; border-radius: 16px; padding: 18px; margin-bottom: 24px; border-left: 4px solid #2D6A4F; }
            .summary-text { font-size: 14px; line-height: 1.7; color: #1F2937; }
            .theme-tag { display: inline-block; background: #E9F5EC; color: #1B4332; border-radius: 20px; padding: 4px 12px; font-size: 12px; margin: 3px; }
            .mood-bar-label { font-size: 12px; color: #6B7280; margin-bottom: 4px; }
            .mood-bar-wrap { background: #E5E7EB; border-radius: 99px; height: 8px; margin-bottom: 10px; }
            .mood-bar-fill { height: 8px; border-radius: 99px; background: #2D6A4F; }
            .footer { margin-top: 36px; padding-top: 16px; border-top: 1px solid #E5E7EB; font-size: 11px; color: #6B7280; text-align: center; }
          </style>
        </head>
        <body>
          <h1>Laporan Perjalanan MindMate</h1>
          <p class="subtitle">${report.period.label} · Ringkasan Pribadi</p>
          <div class="stats-grid">
            <div class="stat-box"><div class="stat-value">${report.mood.totalEntries}</div><div class="stat-label">Check-in Mood</div></div>
            <div class="stat-box"><div class="stat-value">${report.sessions.total}</div><div class="stat-label">Sesi Obrolan</div></div>
            <div class="stat-box"><div class="stat-value">${report.journals.total}</div><div class="stat-label">Entri Jurnal</div></div>
            <div class="stat-box"><div class="stat-value">${report.insights.total}</div><div class="stat-label">Refleksi CBT</div></div>
          </div>
          ${
            report.aiSummary
              ? `<div class="section"><h2>Refleksi Bulan Ini</h2><div class="summary-box"><p class="summary-text">${report.aiSummary}</p></div></div>`
              : ""
          }
          <div class="section">
            <h2>Statistik Suasana Hati</h2>
            <p>Rata-rata: <strong>${report.mood.average ?? "N/A"}/100</strong> (${moodLabel})</p>
            ${report.mood.weeklyTrend
              .map(
                (w) => `
              <div class="mood-bar-label">Minggu ${w.week} (${w.count} catatan)</div>
              <div class="mood-bar-wrap"><div class="mood-bar-fill" style="width:${w.avg}%"></div></div>
            `
              )
              .join("")}
          </div>
          ${
            report.sessions.topThemes.length > 0
              ? `<div class="section"><h2>Tema Utama</h2>${report.sessions.topThemes
                  .map((t) => `<span class="theme-tag">${t.theme} (${t.count}x)</span>`)
                  .join("")}</div>`
              : ""
          }
          <div class="footer">Disiapkan oleh MindMate untuk refleksi pribadi atau dibagikan kepada konselor/psikolog terpercaya.</div>
        </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
        setExporting(false);
      }, 400);
    } catch {
      setExporting(false);
    }
  };

  return (
    <Card className="hover:shadow-md">
      <CardContent className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-primary shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-foreground">
                Laporan Perjalanan Bulanan
              </h3>
              <p className="text-xs text-muted-foreground">
                Ringkasan rapi yang bisa kamu simpan atau bagikan ke konselor
              </p>
            </div>
          </div>

          {report && !loading && (
            <Button
              size="sm"
              variant="outline"
              onClick={exportToPDF}
              disabled={exporting}
              className="rounded-full text-xs w-fit"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
              ) : (
                <Download className="w-3.5 h-3.5 mr-1.5" />
              )}
              Ekspor PDF
            </Button>
          )}
        </div>

        <div ref={reportRef}>
          {loading && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-muted/60 animate-pulse" />
              ))}
            </div>
          )}

          {error && (
            <p className="text-sm text-muted-foreground text-center py-6">{error}</p>
          )}

          {report && !loading && (
            <div className="space-y-5">
              <p className="text-xs font-medium text-muted-foreground">
                Periode: <span className="text-foreground">{report.period.label}</span>
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatTile icon={BarChart2} label="Check-in Mood" value={report.mood.totalEntries} />
                <StatTile icon={MessageSquare} label="Sesi Obrolan" value={report.sessions.total} />
                <StatTile icon={BookOpen} label="Entri Jurnal" value={report.journals.total} />
                <StatTile icon={ClipboardCheck} label="Refleksi CBT" value={report.insights.total} />
              </div>

              {report.aiSummary && (
                <div className="rounded-2xl bg-[#E9F5EC]/70 dark:bg-[#172B22] border border-primary/15 p-4 flex items-start gap-3">
                  <Leaf className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <p className="text-sm leading-relaxed text-foreground">
                    {report.aiSummary}
                  </p>
                </div>
              )}

              {report.mood.weeklyTrend.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Rata-Rata Mood Mingguan
                  </h4>
                  <div className="space-y-2.5">
                    {report.mood.weeklyTrend.map((w) => (
                      <div key={w.week} className="space-y-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Minggu {w.week}</span>
                          <span>{w.count} catatan</span>
                        </div>
                        <MoodBar value={Math.round(w.avg)} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {report.sessions.topThemes.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Tema yang Paling Sering Dibahas
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {report.sessions.topThemes.map((t) => (
                      <span
                        key={t.theme}
                        className="text-xs font-medium bg-secondary text-primary px-3 py-1 rounded-full"
                      >
                        {t.theme} ({t.count}x)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
