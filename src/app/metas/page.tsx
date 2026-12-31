"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { isColaborador, isSuperOrMaster } from "@/lib/permissions";
import { MetasCampanha } from "@/components/painel/MetasCampanha";
import MetasAdmin from "./MetasAdmin";

export default function MetasPage() {
  const { userData } = useAuth();
  const router = useRouter();
  const militante = isColaborador(userData); // a meta dele já está no Painel
  useEffect(() => { if (militante) router.replace("/dashboard"); }, [militante, router]);
  if (!userData || militante) return null;
  return isSuperOrMaster(userData) ? <MetasAdmin /> : <MetasCampanha eu={userData} />;
}
