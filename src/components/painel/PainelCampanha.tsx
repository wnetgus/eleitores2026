"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { AppUser } from "@/types";
import { useCampanha } from "@/hooks/useCampanha";
import { apurar, diasAte, montarDisputas, proximaEleicao } from "@/lib/pesquisa";
import { haQuanto, Membro, montarEquipe, porDia, Situacao, SITUACOES } from "@/lib/painel";
import { isAssessorExecutivo, isAssessorOuExecutivo, isCoordenador, isPolitico } from "@/lib/permissions";
import { BotaoWhats, Bloco, Carregando, Dias, Falhou, Meta, n, Nome, saudacao, Selo, Votos } from "./pecas";
import { falaCom, funcaoDe } from "@/lib/cargos";
import { montarLugares, nomesLugar } from "@/lib/lugares";
import { Guia } from "./Guia";
import { Pedidos } from "./Pedidos";

const Ver = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="flex items-center text-sm font-medium text-emerald-300 whitespace-nowrap">{children}<ChevronRight size={16} /></Link>
);

/** Uma tela, a mesma leitura para todos os níveis: cada um vê o seu pedaço. */
export function PainelCampanha({ userData }: { userData: AppUser }) {
  const { eleitores, equipe, candidatos, carregando, equipeCompleta, erro } = useCampanha();
  const router = useRouter();
  const coord = isCoordenador(userData);
  const campanhaToda = isPolitico(userData) || isAssessorExecutivo(userData);
  const [filtro, setFiltro] = useState<Situacao | "">("");

  const time = useMemo(() => montarEquipe(eleitores, equipe), [eleitores, equipe]);
  const disputa = useMemo(() => montarDisputas(userData, candidatos).find((d) => d.nossa)!, [userData, candidatos]);
  const resultado = useMemo(() => apurar(eleitores, disputa), [eleitores, disputa]);
  const serie = useMemo(() => porDia(eleitores), [eleitores]);
  const nomes = nomesLugar(userData);
  const bairros = useMemo(() => montarLugares(userData, eleitores, equipe, time).filter((l) => l.total > 0), [userData, eleitores, equipe, time]);

  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const semana = serie.slice(7).reduce((s, d) => s + d.total, 0), anterior = serie.slice(0, 7).reduce((s, d) => s + d.total, 0);
  const fortes = eleitores.filter((e) => e.grauApoio === "forte").length;
  const indecisos = eleitores.filter((e) => e.grauApoio === "indeciso").length;
  const eleicao = proximaEleicao(userData.nivelCampanha);
  const meta = campanhaToda ? userData.metaEleitoral || 0 : coord ? (userData.metaPadraoEquipe || 0) * time.militantes.length : 0;
  const pendentes = equipe.filter((u) => u.status === "pendente").length;

  // Cada um acompanha o nível logo abaixo
  const verAssessores = campanhaToda && time.assessores.length > 0;
  const linhas: Membro[] = coord || filtro ? time.militantes.filter((m) => !filtro || m.situacao === filtro) : verAssessores ? time.assessores : time.coordenadores;
  const semMilitante = time.coordenadores.filter((c) => !c.equipe.length);
  const parados = time.militantes.filter((m) => m.situacao === "parado" || m.situacao === "nunca");
  const bairroFraco = bairros.filter((b) => b.total >= 5).sort((a, b) => a.pct - b.pct)[0];
  const cuida = !coord && bairroFraco?.coordenadores[0]?.u.nome;

  const atencao: { texto: string; href: string }[] = [];
  if (pendentes && isAssessorOuExecutivo(userData)) atencao.push({ texto: `${pendentes} militante${pendentes > 1 ? "s" : ""} esperando sua aprovação`, href: "/solicitacoes" });
  if (parados.length) atencao.push({ texto: parados.length === 1 ? `${parados[0].u.nome}, militante, não está cadastrando` : `${parados.length} de ${time.militantes.length} militantes não estão cadastrando`, href: "/equipe?situacao=parados" });
  if (!coord && semMilitante.length) atencao.push({ texto: semMilitante.length === 1 ? `${semMilitante[0].u.nome}, coordenador, ainda não tem militantes` : `${semMilitante.length} coordenadores ainda não têm militantes`, href: "/equipe" });
  if (anterior >= 5 && semana < anterior * 0.7) atencao.push({ texto: `O ritmo caiu: ${semana} cadastros nesta semana, ${anterior} na anterior`, href: "/equipe" });
  if (bairroFraco && bairroFraco.pct < 35 && bairros.length > 1) atencao.push({ texto: `${bairroFraco.nome} é ${nomes.um === "cidade" ? "a cidade" : "o bairro"} com menos voto forte: ${bairroFraco.pct}%${cuida ? `. Coordenação: ${cuida}` : ""}`, href: coord ? "/pesquisa" : "/bairros" });
  if (indecisos) atencao.push({ texto: `${n(indecisos)} indecisos para conquistar`, href: "/eleitores?grau=indeciso" });

  // Campanha nova: só mostra o que ainda falta para a equipe ir à rua
  const passos: { texto: string; href: string }[] = [];
  if (coord ? !time.militantes.length : isAssessorOuExecutivo(userData)) {
    if (!coord && !time.coordenadores.length) passos.push({ texto: "Adicionar o primeiro coordenador de bairro", href: "/equipe?novo=coordenador" });
    else if (!time.militantes.length) passos.push({ texto: "Adicionar o primeiro militante", href: "/equipe?novo=colaborador" });
    if (!coord && candidatos.length < 2) passos.push({ texto: "Cadastrar os adversários para a pesquisa", href: "/candidatos" });
  }

  return (
    <div className="space-y-4 animate-in" data-testid="painel">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">{saudacao()}, {userData.nome.split(" ")[0]}</h1>
          <p className="text-sm text-white/55 mt-0.5">{coord ? "Sua equipe hoje" : campanhaToda ? userData.gabineteNome : "Sua região hoje"}</p>
        </div>
        <p className="text-sm text-white/55"><b className="text-white">{n(diasAte(eleicao))} dias</b> para a eleição de {eleicao.getFullYear()}</p>
        <Guia roteiro={isPolitico(userData) ? "politico" : coord ? "coordenador" : "assessor"} />
      </header>

      {passos.length > 0 && (
        <Bloco titulo="Comece por aqui" className="border-emerald-500/30!">
          <ol className="divide-y divide-white/8 -my-2">
            {passos.map((p) => <li key={p.href}><Link href={p.href} className="flex items-center gap-2 py-3 text-sm font-medium"><span className="flex-1">{p.texto}</span><ChevronRight size={16} className="text-white/40" /></Link></li>)}
          </ol>
        </Bloco>
      )}

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <section data-guia="numero" className="lg:col-span-2 rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 to-transparent p-5">
          <div className="grid sm:grid-cols-2 gap-5 items-end">
            <div>
              <p className="text-sm text-white/65">Eleitores cadastrados</p>
              <p data-testid="total-eleitores" className="text-5xl font-bold tabular-nums tracking-tight mt-1">{n(eleitores.length)}</p>
              <p className="text-sm text-white/65 mt-2"><b className="text-emerald-300">+{n(semana)}</b> em 7 dias{anterior > 0 && <> · eram {n(anterior)} na semana anterior</>}</p>
            </div>
            <div><Dias serie={serie} /><p className="flex justify-between text-xs text-white/45 mt-1.5"><span>14 dias</span><span>hoje: {serie[13].total}</span></p></div>
          </div>
          {meta > 0 && <div className="mt-5"><Meta feito={campanhaToda ? fortes : eleitores.length} meta={meta} texto={campanhaToda ? "em votos fortes da meta" : "da meta da equipe"} /></div>}
          <dl className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/10">
            {[["Voto forte", fortes, "forte"], ["Indecisos", indecisos, "indeciso"], ["Fracos", eleitores.filter((e) => e.grauApoio === "fraco").length, "fraco"]].map(([nome, v, g]) => (
              <Link key={g} href={`/eleitores?grau=${g}`}><dt className="text-xs text-white/55">{nome}</dt><dd className="text-xl font-bold tabular-nums">{n(v as number)}</dd></Link>
            ))}
          </dl>
        </section>

        <Bloco guia="atencao" titulo="Precisa de atenção">
          {atencao.length ? (
            <ul className="-my-2 divide-y divide-white/8">
              {atencao.slice(0, 5).map((a) => (
                <li key={a.texto}><Link href={a.href} className="flex items-center gap-2 py-3 text-sm text-white/85 hover:text-white"><span className="flex-1">{a.texto}</span><ChevronRight size={16} className="text-white/40 shrink-0" /></Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-white/60">Tudo em dia.</p>}
        </Bloco>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Bloco guia="trabalho" titulo={coord ? "Seus militantes" : "Quem está trabalhando"} acao={<span className="flex gap-4"><Ver href="/equipe?mensagem=1">Mensagem</Ver><Ver href="/equipe">Equipe</Ver></span>}>
          <p className="text-sm text-white/65 mb-2.5">{time.militantes.length === 1 ? "1 militante" : `${time.militantes.length} militantes`} na rua. Toque para ver quem são:</p>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {(Object.keys(SITUACOES) as Situacao[]).map((s) => (
              <button key={s} title={SITUACOES[s].ajuda} aria-pressed={filtro === s} onClick={() => setFiltro(filtro === s ? "" : s)}
                className={`rounded-xl border py-2.5 px-1 text-center ${SITUACOES[s].fundo} ${filtro === s ? "ring-2 ring-white/50" : ""}`}>
                <span className={`block text-xl font-bold tabular-nums ${SITUACOES[s].texto}`}>{time.contagem[s]}</span>
                <span className="block text-[11px] leading-tight text-white/65">{SITUACOES[s].nome}</span>
              </button>
            ))}
          </div>
          <p className="text-sm font-semibold text-white/85 mt-4">{filtro ? `Militantes: ${SITUACOES[filtro].nome.toLowerCase()}` : coord ? "Seus militantes" : verAssessores ? "Seus assessores" : "Seus coordenadores"}</p>
          <ul className="divide-y divide-white/8">
            {linhas.slice(0, coord ? 12 : 6).map((m) => (
              <li key={m.u.uid} className="flex items-center gap-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white"><Nome nome={m.u.nome} funcao={funcaoDe(m.u)} extra={m.u.role === "assessor" ? undefined : m.u.bairro} /></p>
                  <p className="text-xs text-white/55 mt-0.5">{haQuanto(m.ultimo)}</p>
                </div>
                <div className="text-right"><p className="text-sm tabular-nums whitespace-nowrap"><b>{n(m.semana)}</b> <span className="text-white/55">na semana</span></p><Selo s={m.situacao} /></div>
                {falaCom(userData, m.u) && <BotaoWhats telefone={m.u.telefone} nome={m.u.nome} />}
              </li>
            ))}
            {!linhas.length && <li className="py-3 text-sm text-white/55">{filtro ? "Ninguém nesta situação." : coord ? <>Você ainda não tem militantes. <Link href="/colaboradores" className="text-emerald-300">Indicar o primeiro</Link></> : "Nenhum coordenador ainda."}</li>}
          </ul>
        </Bloco>

        <div className="space-y-4">
          <Bloco guia="pesquisa" titulo={`Pesquisa para ${disputa.nome.toLowerCase()}`} acao={<Ver href="/pesquisa">Detalhes</Ver>}>
            {resultado.respostas ? (
              <><Votos linhas={resultado.linhas} max={5} /><p className="text-xs text-white/45 mt-4">{n(resultado.respostas)} responderam{resultado.semResposta ? ` · ${n(resultado.semResposta)} sem resposta` : ""}</p></>
            ) : <p className="text-sm text-white/60">Nenhuma resposta ainda. Os votos aparecem aqui conforme os militantes cadastram.</p>}
          </Bloco>
          <Bloco guia="bairros" titulo={nomes.titulo} acao={<Ver href={coord ? "/pesquisa" : "/bairros"}>Todos</Ver>}>
            <ul className="space-y-3">
              {bairros.slice(0, 5).map((b) => (
                <li key={b.nome}>
                  <div className="flex justify-between gap-3 text-sm mb-1.5"><span className="truncate">{b.nome}</span><span className="tabular-nums text-white/60 whitespace-nowrap"><b className="text-white">{n(b.total)}</b> · {b.pct}% forte</span></div>
                  <div className="h-2 rounded-full bg-white/8 overflow-hidden" style={{ width: `${Math.max(12, (b.total / bairros[0].total) * 100)}%` }}><div className="h-full bg-emerald-400" style={{ width: `${b.pct}%` }} /></div>
                </li>
              ))}
              {!bairros.length && <li className="text-sm text-white/60">Ainda não há cadastros.</li>}
            </ul>
          </Bloco>
        </div>
      </div>
      <Pedidos userData={userData} equipe={equipe} />
    </div>
  );
}
