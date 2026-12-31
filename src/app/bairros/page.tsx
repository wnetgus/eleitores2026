"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Map as Mapa } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { funcaoDe, falaCom, logoAbaixo } from "@/lib/cargos";
import { atencaoPrimeiro, ESTADOS, EstadoLugar, Lugar, montarLugares, nomesLugar } from "@/lib/lugares";
import { montarEquipe } from "@/lib/painel";
import { isColaborador, isPolitico, isSuperOrMaster } from "@/lib/permissions";
import { MensagemRapida } from "@/components/painel/MensagemRapida";
import { NovoPedido } from "@/components/painel/Pedidos";
import { BarraApoio, BotaoWhats, Carregando, Falhou, n, Nome, Selo, SeloLugar, Vazio } from "@/components/painel/pecas";
import { AppUser } from "@/types";

export default function BairrosPage() {
  const { userData } = useAuth();
  const { eleitores, equipe, carregando, erro } = useCampanha();
  const router = useRouter();
  const [aberto, setAberto] = useState("");
  const [filtro, setFiltro] = useState<EstadoLugar | "">("");
  const [falar, setFalar] = useState("");
  const [pedir, setPedir] = useState<{ assunto: string; para: string } | null>(null);
  const fora = isColaborador(userData) || isSuperOrMaster(userData);
  useEffect(() => { if (fora) router.replace("/dashboard"); }, [fora, router]);

  const time = useMemo(() => montarEquipe(eleitores, equipe), [eleitores, equipe]);
  const lugares = useMemo(() => (userData ? atencaoPrimeiro(montarLugares(userData, eleitores, equipe, time)) : []), [userData, eleitores, equipe, time]);

  if (!userData || fora) return null;
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const nomes = nomesLugar(userData);
  const abaixo = logoAbaixo(userData, equipe);
  // Quem cuida do lugar, visto de onde a pessoa está: o prefeito fala com o assessor; o assessor, com o coordenador
  const contato = (l: Lugar): AppUser | undefined => {
    const candidatos = [...l.assessores, ...l.coordenadores.map((c) => c.u), ...l.militantes.map((m) => m.u)];
    return candidatos.find((u) => abaixo.some((a) => a.uid === u.uid)) || (isPolitico(userData) ? abaixo[0] : undefined);
  };
  const conta = (e: EstadoLugar) => lugares.filter((l) => l.estado === e).length;
  const lista = lugares.filter((l) => !filtro || l.estado === filtro);

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in" data-testid="pagina-bairros">
      <header>
        <h1 className="text-2xl font-bold">{nomes.titulo}</h1>
        <p className="text-sm text-white/55 mt-0.5">Quem precisa de atenção vem primeiro. Toque para ver a equipe.</p>
      </header>
      {!lugares.length ? <Vazio icone={<Mapa size={26} />} titulo="Ainda não há cadastros">Os {nomes.varios} aparecem aqui conforme os militantes cadastram.</Vazio> : <>
        <div className="grid grid-cols-4 gap-2">
          {(["fraco", "crescer", "forte", "novo"] as const).map((e) => (
            <button key={e} title={ESTADOS[e].ajuda} aria-pressed={filtro === e} onClick={() => setFiltro(filtro === e ? "" : e)} className={`rounded-xl border border-white/10 bg-white/5 py-2.5 px-1 text-center ${filtro === e ? "ring-2 ring-white/50" : ""}`}>
              <span className={`block text-xl font-bold tabular-nums ${ESTADOS[e].texto}`}>{conta(e)}</span>
              <span className="block text-[11px] leading-tight text-white/65">{ESTADOS[e].nome}</span>
            </button>
          ))}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
          {[["bg-emerald-500", "Voto forte"], ["bg-sky-500", "Médio"], ["bg-amber-500", "Indeciso"], ["bg-red-500", "Fraco"]].map(([c, t]) => <span key={t} className="flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${c}`} />{t}</span>)}
        </p>
        <ul className="space-y-3">
          {lista.map((l) => {
            const ver = aberto === l.nome, quem = contato(l);
            const parados = l.militantes.filter((m) => m.situacao === "parado" || m.situacao === "nunca").length;
            return (
              <li key={l.nome} data-testid="cartao-bairro" className="rounded-2xl bg-white/[0.04] border border-white/8">
                <button aria-expanded={ver} onClick={() => setAberto(ver ? "" : l.nome)} className="w-full p-4 text-left">
                  <span className="flex items-center gap-2"><span className="flex-1 min-w-0 font-semibold text-white">{l.nome}</span><SeloLugar e={l.estado} /><ChevronDown size={18} className={`text-white/45 transition-transform ${ver ? "rotate-180" : ""}`} /></span>
                  <span className="block my-3"><BarraApoio l={l} /></span>
                  <span className="block text-sm text-white/70"><b className="text-white">{n(l.total)}</b> eleitores · <b className="text-emerald-300">{l.pct}%</b> voto forte · <b className="text-amber-300">{n(l.indeciso)}</b> indecisos</span>
                  <span className={`block text-xs mt-1 ${l.semana ? "text-white/55" : "text-red-300"}`}>{l.semana ? `${n(l.semana)} novos em 7 dias` : "Nenhum cadastro em 7 dias"}{parados > 0 && <span className="text-red-300"> · {parados} de {l.militantes.length} militantes parados</span>}</span>
                </button>
                {ver && (
                  <div className="border-t border-white/8 px-4 pb-4">
                    <ul className="divide-y divide-white/8">
                      {l.assessores.map((a) => <li key={a.uid} className="flex items-center gap-3 py-2.5 text-sm"><Nome className="flex-1" nome={a.nome} funcao={funcaoDe(a)} />{falaCom(userData, a) && <BotaoWhats telefone={a.telefone} nome={a.nome} />}</li>)}
                      {l.coordenadores.map((c) => <li key={c.u.uid} className="flex items-center gap-3 py-2.5 text-sm"><Nome className="flex-1" nome={c.u.nome} funcao="Coordenador" />{falaCom(userData, c.u) && c.u.uid !== userData.uid && <BotaoWhats telefone={c.u.telefone} nome={c.u.nome} />}</li>)}
                      {!l.coordenadores.length && <li className="py-2.5 text-sm text-amber-300">Este {nomes.um} ainda não tem coordenador.</li>}
                      {l.militantes.map((m) => <li key={m.u.uid} className="flex items-center gap-3 py-2.5 pl-4 text-sm"><Nome className="flex-1" nome={m.u.nome} funcao="Militante" /><Selo s={m.situacao} /></li>)}
                    </ul>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {quem && <button onClick={() => setPedir({ assunto: l.estado === "fraco" ? `${l.nome} está fraco. Veja o que está acontecendo.` : `${l.nome}: `, para: quem.uid })} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold">Fazer um pedido</button>}
                      {quem && <button onClick={() => setFalar(quem.uid)} className="rounded-xl bg-white/8 border border-white/12 px-4 py-2.5 text-sm font-medium text-left">Falar com {quem.nome}, {funcaoDe(quem).toLowerCase()}</button>}
                      <Link href={`/eleitores?bairro=${encodeURIComponent(l.nome)}`} className="rounded-xl bg-white/8 border border-white/12 px-4 py-2.5 text-sm font-medium">Ver eleitores</Link>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {!lista.length && <p className="text-center text-sm text-white/55 py-6">Nenhum {nomes.um} nesta situação.</p>}
      </>}
      {falar && <MensagemRapida eu={userData} time={time} equipe={equipe} para={falar} onClose={() => setFalar("")} />}
      {pedir && <NovoPedido eu={userData} equipe={equipe} assunto={pedir.assunto} para={pedir.para} onClose={() => setPedir(null)} />}
    </div>
  );
}
