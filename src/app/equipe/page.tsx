"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { comFuncao, falaCom, funcaoDe } from "@/lib/cargos";
import { haQuanto, Membro, montarEquipe, Situacao, SITUACOES } from "@/lib/painel";
import { AppUser } from "@/types";
import { isColaborador, isCoordenador, isSuperOrMaster } from "@/lib/permissions";
import { AdicionarPessoa, funcoesQueCria } from "@/components/painel/AdicionarPessoa";
import { MensagemRapida } from "@/components/painel/MensagemRapida";
import { BotaoWhats, Bloco, Carregando, Falhou, n, Nome, Selo } from "@/components/painel/pecas";

const simples = (t = "") => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function Linha({ m, nivel, eu }: { m: Membro; nivel: number; eu: AppUser }) {
  const [aberto, setAberto] = useState(false);
  const militante = m.u.role === "colaborador";
  const trabalhando = m.equipe.filter((e) => e.situacao === "cadastrando").length;
  const sub = m.u.role === "assessor" ? "coordenadores" : "militantes";
  const primeiro = m.u.nome.split(" ")[0];
  const conteudo = (
    <>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-white "><Nome nome={m.u.nome} funcao={funcaoDe(m.u)} extra={m.u.bairro} /></span>
        <span className="block text-xs text-white/50 mt-0.5">{militante ? haQuanto(m.ultimo) : m.equipe.length ? `${trabalhando} de ${m.equipe.length} ${sub} cadastrando` : `ainda sem ${sub}`}</span>
      </span>
      <span className="text-right shrink-0"><span className="block text-sm tabular-nums"><b>{n(m.semana)}</b> <span className="text-white/55">na semana</span></span><span className="block text-xs text-white/50 tabular-nums">{n(m.total)} no total</span><Selo s={m.situacao} /></span>
    </>
  );
  return (
    <li>
      <div className="flex items-center gap-2 py-2.5" style={{ paddingLeft: nivel * 16 }}>
        {militante
          ? <Link href={`/eleitores?militante=${m.u.uid}`} className="flex-1 min-w-0 flex items-center gap-3">{conteudo}</Link>
          : <button aria-expanded={aberto} onClick={() => setAberto(!aberto)} className="flex-1 min-w-0 flex items-center gap-3 text-left"><ChevronDown size={17} className={`text-white/45 shrink-0 transition-transform ${aberto ? "" : "-rotate-90"}`} />{conteudo}</button>}
        {falaCom(eu, m.u) && <BotaoWhats telefone={m.u.telefone} nome={m.u.nome} texto={m.situacao === "parado" || m.situacao === "nunca" ? `Oi, ${primeiro}! Vi que faz um tempo que você não cadastra. Precisa de alguma ajuda?` : `Oi, ${primeiro}!`} />}
      </div>
      {aberto && <ul className="border-t border-white/8 divide-y divide-white/8">{m.equipe.length > 0 && <li className="pt-3 pb-1.5 text-xs font-semibold text-emerald-300/90" style={{ paddingLeft: (nivel + 1) * 16 }}>{sub === "militantes" ? "Militantes" : "Coordenadores"} de {m.u.nome}</li>}{m.equipe.length ? m.equipe.map((e) => <Linha key={e.u.uid} m={e} nivel={nivel + 1} eu={eu} />) : <li className="py-3 text-sm text-white/50" style={{ paddingLeft: (nivel + 2) * 16 }}>Ninguém nesta equipe ainda.</li>}</ul>}
    </li>
  );
}

function Equipe() {
  const { userData } = useAuth();
  const { eleitores, equipe, carregando, erro } = useCampanha();
  const router = useRouter();
  const params = useSearchParams();
  const inicial = params.get("situacao");
  const [adicionando, setAdicionando] = useState(!!params.get("novo"));
  const [filtro, setFiltro] = useState<Situacao[]>(inicial === "parados" ? ["parado", "nunca"] : []);
  const [mensagem, setMensagem] = useState(!!params.get("mensagem"));
  const [busca, setBusca] = useState("");
  const time = useMemo(() => montarEquipe(eleitores, equipe), [eleitores, equipe]);

  useEffect(() => { if (isColaborador(userData)) router.replace("/dashboard"); }, [userData, router]);
  if (!userData || isColaborador(userData)) return null;
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const chefe = equipe.find((u) => u.role === "assessor_executivo" && u.ativo !== false && u.uid !== userData.uid);
  const q = simples(busca.trim());
  const todos = [...time.assessores, ...time.coordenadores, ...time.militantes];
  const lista = q ? todos.filter((m) => simples(`${m.u.nome} ${m.u.bairro || ""}`).includes(q))
    : filtro.length || isCoordenador(userData) ? time.militantes.filter((m) => !filtro.length || filtro.includes(m.situacao))
    : [...time.assessores,
       ...time.coordenadores.filter((c) => !time.assessores.some((a) => a.u.uid === c.u.assessorId)),
       ...time.militantes.filter((x) => !time.coordenadores.some((c) => c.u.uid === x.u.coordenadorId))];
  const alternar = (s: Situacao) => setFiltro(filtro.includes(s) ? filtro.filter((x) => x !== s) : [...filtro, s]);

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Equipe</h1>
          <p className="text-sm text-white/55 mt-0.5">{[!isCoordenador(userData) && time.assessores.length && `${time.assessores.length} assessores`, !isCoordenador(userData) && `${time.coordenadores.length} coordenadores`, `${time.militantes.length} militantes`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex gap-2">
        {!isSuperOrMaster(userData) && <button onClick={() => setMensagem(true)} className="h-11 px-4 rounded-xl bg-white/8 border border-white/12 text-sm font-semibold">Mensagem</button>}
        {funcoesQueCria(userData).length > 0 && <button onClick={() => setAdicionando(true)} className="h-11 px-4 rounded-xl bg-emerald-600 text-sm font-semibold whitespace-nowrap">+ {isCoordenador(userData) ? "Militante" : "Pessoa"}</button>}
        </div>
      </header>
      <input type="search" aria-label="Buscar na equipe" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou bairro" className="w-full h-12 rounded-2xl bg-white/5 border border-white/10 px-4 placeholder:text-white/40 focus:outline-none focus:border-emerald-400" />
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(SITUACOES) as Situacao[]).map((s) => (
          <button key={s} aria-pressed={filtro.includes(s)} onClick={() => alternar(s)} className={`rounded-xl border py-2.5 px-1 text-center ${SITUACOES[s].fundo} ${filtro.includes(s) ? "ring-2 ring-white/50" : ""}`}>
            <span className={`block text-xl font-bold tabular-nums ${SITUACOES[s].texto}`}>{time.contagem[s]}</span>
            <span className="block text-[11px] leading-tight text-white/65">{SITUACOES[s].nome}</span>
          </button>
        ))}
      </div>
      {chefe && !q && !filtro.length && (
        <Bloco className="py-3! border-emerald-500/25!">
          <div className="flex items-center gap-3"><span className="flex-1 min-w-0 text-sm font-medium"><Nome nome={chefe.nome} funcao={funcaoDe(chefe)} /><span className="block text-xs text-white/50 mt-0.5 font-normal">Comanda os assessores e recebe os pedidos</span></span><BotaoWhats telefone={chefe.telefone} nome={comFuncao(chefe)} /></div>
        </Bloco>
      )}
      <Bloco className="py-2!">
        <ul className="divide-y divide-white/8">
          {lista.map((m) => <Linha key={m.u.uid} m={m} nivel={0} eu={userData} />)}
          {!lista.length && <li className="py-4 text-sm text-white/55">Ninguém aqui.</li>}
        </ul>
      </Bloco>
      {mensagem && <MensagemRapida eu={userData} time={time} equipe={equipe} onClose={() => setMensagem(false)} />}
      {adicionando && <AdicionarPessoa eu={userData} equipe={equipe} inicial={params.get("novo")} onClose={() => setAdicionando(false)} />}
      <p className="text-xs text-white/55">Os quatro números contam militantes. Cadastrando: até 3 dias. Devagar: 4 a 7 dias. Parado: mais de 7 dias.</p>
    </div>
  );
}

export default function EquipePage() { return <Suspense><Equipe /></Suspense>; }
