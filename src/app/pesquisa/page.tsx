"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { apurar, montarDisputas, mudancas } from "@/lib/pesquisa";
import { isColaborador, isSuperOrMaster } from "@/lib/permissions";
import { Bloco, Carregando, Falhou, n, Nome, Votos } from "@/components/painel/pecas";
import { porCidade, simples } from "@/lib/lugares";
import { Eleitor } from "@/types";

export default function PesquisaPage() {
  const { userData } = useAuth();
  const { eleitores, equipe, candidatos, carregando, erro } = useCampanha();
  const router = useRouter();
  const [cargo, setCargo] = useState("");
  const [bairro, setBairro] = useState("");
  const disputas = useMemo(() => montarDisputas(userData, candidatos), [userData, candidatos]);
  const d = disputas.find((x) => x.cargo === cargo) || disputas[0];
  const fora = isColaborador(userData) || isSuperOrMaster(userData);

  useEffect(() => { if (fora) router.replace("/dashboard"); }, [fora, router]);

  const bairros = useMemo(() => {
    const m = new Map<string, Eleitor[]>();
    for (const e of eleitores) {
      const k = (porCidade(userData) ? e.cidade || "Sem cidade" : e.bairro || "Sem bairro");
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(e);
    }
    return [...m.entries()].map(([nome, lista]) => ({ nome, lista, coord: equipe.find((u) => u.role === "coordenador" && simples((porCidade(userData) ? u.cidade : u.bairro) || "") === simples(nome)), ...apurar(lista, d) })).sort((a, b) => b.lista.length - a.lista.length);
  }, [eleitores, equipe, d, userData]);

  if (!userData || fora) return null;
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const lista = bairros.find((b) => b.nome === bairro)?.lista || eleitores;
  const r = apurar(lista, d);
  const m = mudancas(lista, d);

  return (
    <div className="space-y-4 animate-in" data-testid="pagina-pesquisa">
      <header>
        <h1 className="text-2xl font-bold">Pesquisa de votos</h1>
        <p className="text-sm text-white/55 mt-0.5">O que os eleitores cadastrados disseram{bairro ? ` em ${bairro}` : ""}</p>
      </header>
      {disputas.length > 1 && (
        <div role="tablist" className="flex gap-2 overflow-x-auto">
          {disputas.map((x) => <button key={x.cargo} role="tab" aria-selected={x === d} onClick={() => setCargo(x.cargo)} className={`px-4 rounded-xl text-sm font-medium whitespace-nowrap ${x === d ? "bg-emerald-500 text-white" : "bg-white/6 text-white/70"}`}>{x.nome}</button>)}
        </div>
      )}
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          <Bloco titulo={d.nome} acao={bairro && <button onClick={() => setBairro("")} className="text-sm text-emerald-300">Ver todos</button>}>
            {r.respostas ? <Votos linhas={r.linhas} max={20} /> : <p className="text-sm text-white/60">Nenhuma resposta para este cargo ainda.</p>}
            <p className="text-xs text-white/50 mt-5">{n(r.respostas)} responderam de {n(lista.length)} cadastrados.</p>
          </Bloco>
          {d.nossa && m.refeitas > 0 && (
            <Bloco titulo="Quem mudou de lado">
              <div className="grid grid-cols-3 gap-3">
                {[["Ganhamos", m.ganhos, "text-emerald-300"], ["Perdemos", m.perdas, "text-red-300"], ["Visitados de novo", m.refeitas, "text-white"]].map(([k, v, c]) => <div key={k as string}><p className={`text-2xl font-bold tabular-nums ${c}`}>{v}</p><p className="text-xs text-white/55">{k}</p></div>)}
              </div>
            </Bloco>
          )}
          <p className="text-xs text-white/45 px-1">Mostra só quem a equipe cadastrou, não a cidade toda.</p>
        </div>
        <Bloco titulo={porCidade(userData) ? "Por cidade" : "Por bairro"}>
          <ul className="divide-y divide-white/8 -my-2">
            {bairros.map((b) => {
              const lider = b.linhas.find((l) => l.candidato);
              const nosso = b.linhas.find((l) => l.nosso);
              return (
                <li key={b.nome}>
                  <button aria-pressed={bairro === b.nome} onClick={() => { setBairro(bairro === b.nome ? "" : b.nome); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={`w-full py-3 text-left ${bairro === b.nome ? "text-emerald-300" : ""}`}>
                    <span className="flex justify-between gap-3 text-sm"><span className="font-medium">{b.nome}</span><span className="text-white/55 tabular-nums whitespace-nowrap">{n(b.lista.length)}</span></span>
                    {b.coord && <Nome className="block text-xs text-white/70 mt-0.5" nome={b.coord.nome} funcao="Coordenador" />}
                    <span className="block text-xs text-white/55 mt-1">{!lider ? "Sem candidato citado" : d.nossa ? <>{nosso ? <><b className="text-emerald-300">{nosso.pct}%</b> conosco</> : "Ninguém conosco ainda"}{!lider.nosso && <> · <span className="text-amber-300">{lider.nome} na frente, {lider.pct}%</span></>}</> : <>{lider.nome} na frente, {lider.pct}%</>}</span>
                  </button>
                </li>
              );
            })}
            {!bairros.length && <li className="py-3 text-sm text-white/60">Ainda não há cadastros.</li>}
          </ul>
        </Bloco>
      </div>
    </div>
  );
}
