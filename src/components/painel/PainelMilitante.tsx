"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { CloudOff, RotateCw, UserPlus } from "lucide-react";
import { AppUser } from "@/types";
import { db } from "@/lib/firebase";
import { useCampanha } from "@/hooks/useCampanha";
import { porDia } from "@/lib/painel";
import { ultimaPesquisa } from "@/lib/pesquisa";
import { Guia } from "./Guia";
import { Pedidos } from "./Pedidos";
import { BotaoWhats, Bloco, Carregando, Dias, Falhou, Meta, n, saudacao } from "./pecas";

export const DIAS_REVISITA = 30;

export function PainelMilitante({ userData }: { userData: AppUser }) {
  const { eleitores, esperandoEnvio, carregando, erro } = useCampanha();
  const [coordenador, setCoordenador] = useState<{ nome: string; telefone?: string } | null>(null);
  const [meta, setMeta] = useState(0);

  useEffect(() => {
    (async () => {
      const [c, m] = await Promise.all([
        userData.coordenadorId ? getDoc(doc(db, "usuarios", userData.coordenadorId)).catch(() => null) : null,
        getDocs(query(collection(db, "metas"), where("colaboradorId", "==", userData.uid))).catch(() => null),
      ]);
      const d = c?.data();
      if (d) setCoordenador({ nome: d.nome, telefone: d.telefone });
      setMeta(Number(m?.docs[0]?.data().meta) || Number(d?.metaPadraoEquipe) || 0);
    })();
  }, [userData]);

  const serie = useMemo(() => porDia(eleitores), [eleitores]);
  const revisitar = useMemo(() => eleitores
    .filter((e) => (e.grauApoio === "indeciso" || e.grauApoio === "medio") && Date.now() - ultimaPesquisa(e).getTime() > DIAS_REVISITA * 86400000), [eleitores]);

  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;
  const semana = serie.slice(7).reduce((s, d) => s + d.total, 0);
  const hoje = serie[13].total;

  return (
    <div className="max-w-lg mx-auto space-y-4 animate-in" data-testid="painel-militante">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{saudacao()}, {userData.nome.split(" ")[0]}</h1>
        <Guia roteiro="colaborador" />
      </div>
      <Link href="/cadastro-rapido" data-guia="cadastrar" data-testid="btn-cadastrar" className="flex items-center justify-center gap-2.5 h-16 rounded-2xl bg-emerald-600 active:bg-emerald-500 text-white text-lg font-bold">
        <UserPlus size={22} /> Cadastrar eleitor
      </Link>
      {esperandoEnvio.size > 0 && <p className="flex items-center gap-2 text-sm text-amber-300"><CloudOff size={16} /> {esperandoEnvio.size} no aparelho, esperando internet</p>}
      <Bloco guia="numero">
        <div className="flex items-end justify-between gap-5">
          <div>
            <p className="text-sm text-white/60">Você já cadastrou</p>
            <p data-testid="total-eleitores" className="text-5xl font-bold tabular-nums mt-1">{n(eleitores.length)}</p>
            <p className="text-sm text-white/60 mt-2">{hoje ? <><b className="text-emerald-300">{hoje} hoje</b> · </> : "Nenhum hoje · "}{semana} em 7 dias</p>
          </div>
          <div className="w-36"><Dias serie={serie} /></div>
        </div>
        {meta > 0 && <div className="mt-5"><Meta feito={eleitores.length} meta={meta} texto="da sua meta" /></div>}
      </Bloco>
      {revisitar.length > 0 && (
        <Link data-guia="revisitar" href="/eleitores?revisitar=1" className="flex items-center gap-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4">
          <RotateCw size={20} className="text-amber-300 shrink-0" />
          <span className="text-sm text-white/85"><b className="text-white">{revisitar.length} {revisitar.length === 1 ? "pessoa" : "pessoas"} para visitar de novo.</b> Ainda não decidiram e a última conversa tem mais de {DIAS_REVISITA} dias.</span>
        </Link>
      )}
      <Pedidos userData={userData} equipe={[]} />
      {coordenador && (
        <Bloco guia="coordenador"><div className="flex items-center gap-3"><div className="flex-1"><p className="text-xs text-white/50">Seu coordenador</p><p className="font-medium">{coordenador.nome}</p></div><BotaoWhats telefone={coordenador.telefone} nome={coordenador.nome} /></div></Bloco>
      )}
    </div>
  );
}
