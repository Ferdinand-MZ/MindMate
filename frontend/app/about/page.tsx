"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, Compass, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const VALUES = [
  {
    icon: Heart,
    title: "Misi Kami",
    description:
      "Menyediakan ruang refleksi harian yang ramah dan bebas stigma, menerapkan pendekatan CBT untuk membantu mengenali pola pikir yang memberatkan, serta menjaga privasi sebagai prioritas utama.",
  },
  {
    icon: Compass,
    title: "Visi Kami",
    description:
      "Menjadi pendamping digital yang tenang dan dapat dipercaya bagi pelajar, mahasiswa, dan dewasa muda dalam memahami emosi serta membangun kebiasaan mental yang sehat.",
  },
  {
    icon: ShieldCheck,
    title: "Prinsip Keselamatan",
    description:
      "MindMate bukan pengganti psikolog atau psikiater. Kami hadir sebagai dukungan pendamping harian sekaligus jembatan cepat menuju bantuan profesional saat dibutuhkan.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background pt-28 pb-20 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto space-y-4"
        >
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary bg-secondary px-3.5 py-1 rounded-full">
            Tentang MindMate
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Ruang jeda yang hangat di tengah hari yang ramai
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            MindMate memadukan percakapan empatik, analitik pola emosi berbasis Machine Learning, dan metode Cognitive Behavioral Therapy (CBT) agar kamu lebih mudah memahami hubungan antara pikiran, perasaan, dan keseharianmu.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VALUES.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
            >
              <Card className="h-full hover:shadow-md">
                <CardContent className="p-6 space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-secondary flex items-center justify-center text-primary">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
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

        <div className="text-center">
          <Button asChild size="lg" className="rounded-full px-8">
            <Link href="/dashboard">Buka MindMate</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
