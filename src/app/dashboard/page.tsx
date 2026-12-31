"use client";

import { useAuth } from "@/contexts/AuthContext";
import { isColaborador, isSuperOrMaster } from "@/lib/permissions";
import { PainelAdmin } from "@/components/painel/PainelAdmin";
import { PainelCampanha } from "@/components/painel/PainelCampanha";
import { PainelMilitante } from "@/components/painel/PainelMilitante";

export default function DashboardPage() {
  const { userData } = useAuth();
  if (!userData) return null;
  if (isSuperOrMaster(userData)) return <PainelAdmin />;
  if (isColaborador(userData)) return <PainelMilitante userData={userData} />;
  return <PainelCampanha userData={userData} />;
}
