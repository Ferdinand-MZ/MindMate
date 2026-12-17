"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  MessageCircleHeart,
  BookOpen,
  LineChart,
  Compass,
  Lock,
  HeartHandshake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { useSession } from "@/lib/contexts/session-context";
import { TactileIcon, type TactileIconTone } from "@/components/ui/tactile-icon";

const FEELINGS = [
  { value: 15, label: "Berat", message: "Tidak apa-apa kalau hari ini terasa penuh. Kita bisa mulai pelan-pelan bersama." },
  { value: 38, label: "Lelah", message: "Kamu sudah berusaha keras. Mari cari ruang jeda yang lembut untuk mengisi ulang energimu." },
  { value: 58, label: "Biasa saja", message: "Hari yang tenang adalah waktu yang baik untuk merawat kebiasaan kecil bagi pikiranmu." },
  { value: 78, label: "Tenang", message: "Senang mendengar kamu merasa cukup stabil hari ini. Mari catat hal baik yang membantu." },
  { value: 95, label: "Hangat", message: "Momen baik seperti ini berharga untuk disimpan sebagai penguat di hari-hari mendatang." },
];

const PILLARS: {
  icon: React.ElementType;
  tone: TactileIconTone;
  title: string;
  description: string;
}[] = [
  {
    icon: MessageCircleHeart,
    tone: "teal",
    title: "Obrolan yang Benar-Benar Mendengarkan",
    description:
      "MindMate mengenali nuansa emosimu secara real-time, mengingat teknik yang pernah membantumu, dan merespons dengan bahasa yang hangat—bukan seperti robot.",
  },
  {
    icon: Compass,
    tone: "amber",
    title: "Latihan Coping yang Beradaptasi",
    description:
      "Rekomendasi pernapasan, grounding 5-4-3-2-1, dan reframing CBT yang belajar dari latihan mana yang paling menenangkanmu.",
  },
  {
    icon: LineChart,
    tone: "indigo",
    title: "Pola Emosi & Prediksi Lembut",
    description:
      "Lihat ritme suasana hatimu dari waktu ke waktu, kenali pemicu dari jurnalmu, dan dapatkan pengingat dini saat stres mulai naik.",
  },
  {
    icon: ShieldCheck,
    tone: "rose",
    title: "Privasi & Keselamatan Utama",
    description:
      "Catatanmu tetap milikmu. Saat sistem mendeteksi beban emosional berat, akses hotline 24 jam dan panduan tenang langsung tersedia tanpa menghakimi.",
  },
];

export default function Home() {
  const { isAuthenticated } = useSession();
  const [feeling, setFeeling] = useState(58);

  const currentFeeling = FEELINGS.reduce((prev, curr) =>
    Math.abs(curr.value - feeling) < Math.abs(prev.value - feeling) ? curr : prev
  );

  const primaryHref = isAuthenticated ? "/dashboard" : "/signup";

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Calm, Spacious Airbnb-Inspired Hero */}
      <section className="pt-28 pb-16 sm:pt-36 sm:pb-24 px-4 sm:px-6 bg-card border-b border-border/70">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-3xl mx-auto space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium bg-secondary text-primary">
              <HeartHandshake className="w-3.5 h-3.5" />
              Ruang tenang berbasis psikologi CBT & analitik emosi
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.15]">
              Tempat yang tenang untuk{" "}
              <span className="text-primary">memahami perasaanmu</span> setiap hari.
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              Curahkan isi pikiran tanpa takut dihakimi. MindMate membantu kamu meredakan cemas,
              menulis jurnal harian, dan membaca pola emosimu dengan lembut.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild size="lg" className="w-full sm:w-auto rounded-full px-8">
                <Link href={primaryHref}>
                  {isAuthenticated ? "Buka Berandamu" : "Mulai Gratis Sekarang"}
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto rounded-full px-8"
              >
                <Link href="/features">Pelajari Cara Kerjanya</Link>
              </Button>
            </div>
          </motion.div>

          {/* Interactive Calm Check-In Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="mt-14 max-w-2xl mx-auto"
          >
            <Card className="rounded-3xl shadow-sm hover:shadow-md border-border/90 bg-background/60">
              <CardContent className="p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Jeda Sejenak
                    </p>
                    <h2 className="text-lg font-semibold text-foreground mt-0.5">
                      Bagaimana kabarmu detik ini?
                    </h2>
                  </div>
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-secondary text-primary">
                    {currentFeeling.label}
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between gap-1">
                    {FEELINGS.map((item) => {
                      const active = item.label === currentFeeling.label;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setFeeling(item.value)}
                          className={`flex-1 py-2 px-2 rounded-full text-xs font-medium transition-all ${
                            active
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:bg-card hover:text-foreground"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                  <Slider
                    value={[feeling]}
                    onValueChange={(v) => setFeeling(v[0])}
                    min={5}
                    max={100}
                    step={1}
                  />
                </div>

                <div className="rounded-2xl bg-card border border-border/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {currentFeeling.message}
                  </p>
                  <Button
                    asChild
                    size="sm"
                    variant="secondary"
                    className="rounded-full shrink-0"
                  >
                    <Link href={isAuthenticated ? "/therapy" : "/login"}>
                      Ngobrol sekarang
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* How MindMate Supports You (Spacious White Cards on Warm Alabaster) */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Dirancang untuk Rasa Aman
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Lebih dari sekadar chatbot — teman refleksi yang tumbuh bersamamu
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Setiap fitur dibangun agar mudah digunakan bahkan di hari-hari ketika energimu sedang habis.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PILLARS.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06, duration: 0.4 }}
              >
                <Card className="group h-full hover:shadow-md">
                  <CardContent className="p-6 space-y-4">
                    <TactileIcon icon={item.icon} tone={item.tone} size="md" interactive />
                    <h3 className="font-semibold text-base text-foreground leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & Gentle CTA Strip */}
      <section className="py-16 px-4 sm:px-6 bg-card border-t border-border/70">
        <div className="max-w-5xl mx-auto rounded-3xl bg-[#E9F5EC]/75 dark:bg-[#172B22] border border-primary/15 p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Lock className="w-3.5 h-3.5" />
              Rahasia, tanpa stigma, tersedia 24/7
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Ambil satu langkah kecil untuk pikiranmu hari ini.
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Mulai dari check-in suasana hati 10 detik, menulis satu paragraf jurnal, atau berbincang dengan MindMate.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Button asChild size="lg" className="rounded-full px-7">
              <Link href={primaryHref}>
                {isAuthenticated ? "Masuk ke Beranda" : "Buat Ruang Pribadimu"}
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full px-6 bg-card"
            >
              <Link href="/journal">
                <BookOpen className="w-4 h-4 mr-1.5" />
                Jurnal Harian
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
