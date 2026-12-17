"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  MessageCircleHeart,
  ShieldCheck,
  Compass,
  LineChart,
  BookOpen,
  HeartHandshake,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: MessageCircleHeart,
    title: "Klasifikasi Emosi Real-Time",
    description:
      "Setiap pesan dan jurnal dibaca ke dalam spektrum 7 emosi dan polaritas sentimen sehingga MindMate selalu menyesuaikan nada bicaranya secara empatik.",
  },
  {
    icon: ShieldCheck,
    title: "Deteksi Risiko & Kartu Keselamatan",
    description:
      "Model triase multi-sinyal mendeteksi beban krisis secara dini dan langsung menampilkan hotline terverifikasi (119 ext 8) serta latihan grounding tanpa membuat panik.",
  },
  {
    icon: Compass,
    title: "Rekomendasi Coping Adaptif",
    description:
      "Sistem rekomendasi berbasis kemiripan vektor dan umpan balik pribadimu memilih latihan napas, CBT, atau relaksasi yang paling terbukti menenangkanmu.",
  },
  {
    icon: LineChart,
    title: "Prediksi Mood & Ekstraksi Pemicu",
    description:
      "Rata-rata bergerak 7 hari, deteksi penurunan mendadak, prediksi 3 hari, dan ekstraksi topik jurnal (TF-IDF) membantu mengenali pola stres lebih awal.",
  },
  {
    icon: BookOpen,
    title: "Memori Pendampingan Berkelanjutan",
    description:
      "MindMate menyimpan ringkasan teknik yang pernah berhasil untukmu melalui semantic retrieval (RAG), bukan sekadar melupakan obrolan sebelumnya.",
  },
  {
    icon: HeartHandshake,
    title: "Komunitas Anonim yang Aman",
    description:
      "Berbagi perasaan tanpa nama dan saling menguatkan lewat reaksi hangat tanpa kolom komentar yang memicu kecemasan.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background pt-28 pb-20 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto space-y-4"
        >
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary bg-secondary px-3.5 py-1 rounded-full">
            Teknologi yang Peduli
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Fitur yang dirancang untuk ketenangan, bukan keramaian
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Menggabungkan pendekatan psikologi Cognitive Behavioral Therapy (CBT), Machine Learning yang dapat dijelaskan, dan desain yang ramah di mata.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="h-full hover:shadow-md">
                <CardContent className="p-6 space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-secondary flex items-center justify-center text-primary">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="rounded-3xl bg-card border border-border p-8 sm:p-12 text-center space-y-4 shadow-sm">
          <h2 className="text-2xl font-bold text-foreground">
            Siap mencoba ruang yang lebih tenang?
          </h2>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto">
            Mulai dari satu check-in singkat atau ceritakan apa pun yang sedang kamu rasakan hari ini.
          </p>
          <Button asChild size="lg" className="rounded-full px-8">
            <Link href="/signup">
              Mulai Sekarang
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
