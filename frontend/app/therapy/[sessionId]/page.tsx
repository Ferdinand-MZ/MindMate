"use client";

import { useParams } from "next/navigation";
import { TherapyWorkspace } from "@/components/therapy/therapy-workspace";

export default function TherapySessionPage() {
  const params = useParams();
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : null;
  return <TherapyWorkspace initialSessionId={sessionId} />;
}
