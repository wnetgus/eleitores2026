"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { isColaborador, isSuperOrMaster } from "@/lib/permissions";
import { RelatorioCampanha } from "@/components/painel/RelatorioCampanha";
import RelatoriosAdmin from "./RelatoriosAdmin";

export default function RelatoriosPage() {
  const { userData } = useAuth();
  const router = useRouter();
  const militante = isColaborador(userData);
  useEffect(() => { if (militante) router.replace("/dashboard"); }, [militante, router]);
  if (!userData || militante) return null;
  return isSuperOrMaster(userData) ? <RelatoriosAdmin /> : <RelatorioCampanha eu={userData} />;
}
