"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Flower2, Wind, TreePine, Waves, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BreathingGame } from "./breathing-game";
import { ZenGarden } from "./zen-garden";
import { ForestGame } from "./forest-game";
import { OceanWaves } from "./ocean-waves";

const exercises = [
  {
    id: "breathing",
    title: "Pola Pernapasan",
    description: "Panduan visual ritmis untuk menenangkan detak jantung dan napasmu.",
    icon: Wind,
    duration: "5 menit",
  },
  {
    id: "garden",
    title: "Taman Zen",
    description: "Tata ruang tenang digital dengan ritme lambat yang menenangkan pikiran.",
    icon: Flower2,
    duration: "10 menit",
  },
  {
    id: "forest",
    title: "Hutan Meditasi",
    description: "Suara alam hutan yang teduh untuk melepas penat sejenak.",
    icon: TreePine,
    duration: "15 menit",
  },
  {
    id: "waves",
    title: "Ombak Lautan",
    description: "Selaraskan napasmu dengan irama ombak yang lembut dan konstan.",
    icon: Waves,
    duration: "8 menit",
  },
];

interface AnxietyGamesProps {
  onGamePlayed?: (gameName: string, description: string) => Promise<void>;
}

export const AnxietyGames = ({ onGamePlayed }: AnxietyGamesProps) => {
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [showGame, setShowGame] = useState(false);

  const handleGameStart = async (gameId: string) => {
    setSelectedGame(gameId);
    setShowGame(true);

    if (onGamePlayed) {
      try {
        await onGamePlayed(
          gameId,
          exercises.find((g) => g.id === gameId)?.description || ""
        );
      } catch (error) {
        console.error("Error logging activity:", error);
      }
    }
  };

  const renderGame = () => {
    switch (selectedGame) {
      case "breathing":
        return <BreathingGame />;
      case "garden":
        return <ZenGarden />;
      case "forest":
        return <ForestGame />;
      case "waves":
        return <OceanWaves />;
      default:
        return null;
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Ruang Relaksasi Interaktif</CardTitle>
          <CardDescription>
            Ambil jeda beberapa menit dengan latihan pernapasan dan suara alam yang menenangkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {exercises.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => handleGameStart(item.id)}
                className="text-left rounded-2xl border border-border/80 bg-background/60 p-5 hover:bg-card hover:border-primary/30 hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-primary">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-foreground">
                      {item.title}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{item.duration}</span>
                </div>
              </motion.button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showGame} onOpenChange={setShowGame}>
        <DialogContent className="sm:max-w-[600px] rounded-3xl">
          <DialogHeader>
            <DialogTitle>
              {exercises.find((g) => g.id === selectedGame)?.title}
            </DialogTitle>
          </DialogHeader>
          {renderGame()}
        </DialogContent>
      </Dialog>
    </>
  );
};
