"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs } from "firebase/firestore";
import { ChevronRight, Plus } from "lucide-react";
import { db } from "@/lib/firebase";
import { useCampanha } from "@/hooks/useCampanha";
import { montarEquipe, porDia } from "@/lib/painel";
import { nomeCargo, normalizarCargo } from "@/lib/pesquisa";
import { Gabinete } from "@/types";
import { Bloco, Carregando, Falhou, n } from "./pecas";

export function PainelAdmin() {
  const { eleitores, equipe, carregando, erro } = useCampanha();
  const [gabinetes, setGabinetes] = useState<Gabinete[] | null>(null);
  useEffect(() => {
    getDocs(collection(db, "campanhas")).then((s) => setGabinetes(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Gabinete))).catch(() => setGabinetes([]));
  }, []);
  if (erro) return <Falhou />;
  if (carregando || !gabinetes) return <Carregando />;

  return (
    <div className="space-y-4 animate-in" data-testid="painel-admin">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Gabinetes</h1>
        <Link href="/campanhas" className="flex items-center gap-1.5 px-4 h-11 rounded-xl bg-emerald-600 text-sm font-semibold"><Plus size={17} /> Novo gabinete</Link>
      </header>
      <dl className="grid grid-cols-3 gap-3">
        {[["Gabinetes", gabinetes.length], ["Pessoas na equipe", equipe.filter((u) => u.campanhaId || u.gabineteId).length], ["Eleitores", eleitores.length]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/[0.04] border border-white/8 p-4"><dd className="text-2xl font-bold tabular-nums">{n(v as number)}</dd><dt className="text-xs text-white/55 mt-0.5">{k}</dt></div>
        ))}
      </dl>
      {gabinetes.map((g) => {
        const lista = eleitores.filter((e) => e.campanhaId === g.id);
        const time = montarEquipe(lista, equipe.filter((u) => (u.campanhaId || u.gabineteId) === g.id));
        const semana = porDia(lista, 7).reduce((s, d) => s + d.total, 0);
        return (
          <Link key={g.id} href={`/gabinete/${g.id}`} className="block">
            <Bloco className="hover:border-white/20">
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{g.nome}{!g.ativo && <span className="text-red-300 text-sm font-normal"> · desativado</span>}</p>
                  <p className="text-sm text-white/55">{g.politicoNome} · {nomeCargo(normalizarCargo(g.cargo))}</p>
                  <p className="text-sm text-white/70 mt-2"><b className="text-white">{n(lista.length)}</b> eleitores · +{semana} em 7 dias · {time.contagem.cadastrando} de {time.militantes.length} militantes cadastrando</p>
                </div>
                <ChevronRight className="text-white/40" />
              </div>
            </Bloco>
          </Link>
        );
      })}
      {!gabinetes.length && <Bloco><p className="text-sm text-white/65">Nenhum gabinete ainda. Crie o primeiro para começar.</p></Bloco>}
    </div>
  );
}
