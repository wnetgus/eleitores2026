"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { isSuperOrMaster } from "@/lib/permissions";
import { Carregando, Falhou } from "@/components/painel/pecas";
import { TelaPedidos } from "@/components/painel/Pedidos";

export default function PedidosPage() {
  const { userData } = useAuth();
  const { equipe, carregando, erro } = useCampanha();
  const router = useRouter();
  const admin = isSuperOrMaster(userData);
  useEffect(() => { if (admin) router.replace("/dashboard"); }, [admin, router]);
  if (!userData || admin) return null;
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;
  return <TelaPedidos eu={userData} equipe={equipe} />;
}
