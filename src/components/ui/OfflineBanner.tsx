"use client";

import { WifiOff } from "lucide-react";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export function OfflineBanner() {
  if (useNetworkStatus()) return null;
  return (
    <div role="status" className="sticky top-0 z-20 bg-amber-400 px-4 py-2 flex items-center justify-center gap-2 text-black text-sm font-semibold">
      <WifiOff size={16} className="shrink-0" />
      Sem internet. Pode continuar: tudo fica salvo e é enviado depois.
    </div>
  );
}
