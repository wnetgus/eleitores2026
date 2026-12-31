import { AppUser, Candidato, Eleitor } from "@/types";
import { funcaoDe } from "@/lib/cargos";
import { atencaoPrimeiro, Lugar, montarLugares, nomesLugar, porCidade, simples } from "@/lib/lugares";
import { Membro, montarEquipe } from "@/lib/painel";
import { apurar, Disputa, montarDisputas, normalizarCargo } from "@/lib/pesquisa";
import { isAssessor, isAssessorExecutivo, isCoordenador, isPolitico } from "@/lib/permissions";
import { parseDate } from "@/lib/utils";

const DIA = 86400000;
export type Periodo = 7 | 30 | 0;
export const PERIODOS: Record<Periodo, string> = { 7: "Últimos 7 dias", 30: "Últimos 30 dias", 0: "Desde o começo" };
export interface Pedido { eu: AppUser; eleitores: Eleitor[]; equipe: AppUser[]; candidatos: Candidato[]; escopo: string; periodo: Periodo }
export interface Ponto { tom: "ruim" | "atencao" | "bom"; titulo: string; texto: string }

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const lista = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);

/** Recorte: "" = tudo que a pessoa vê; "l:Centro" = um bairro; "p:uid" = a equipe de um assessor ou coordenador. */
export function montarRelatorio({ eu, eleitores: todos, equipe: equipeToda, candidatos, escopo, periodo }: Pedido) {
  const nomes = nomesLugar(eu), cidade = porCidade(eu);
  const lugar = escopo.startsWith("l:") ? escopo.slice(2) : "";
  const pessoa = escopo.startsWith("p:") ? equipeToda.find((u) => u.uid === escopo.slice(2)) : undefined;
  const lugarDe = (e: Eleitor) => (cidade ? e.cidade : e.bairro) || (cidade ? "Sem cidade" : "Sem bairro");
  let eleitores = todos, equipe = equipeToda;
  if (lugar) eleitores = todos.filter((e) => simples(lugarDe(e)) === simples(lugar));
  if (pessoa) {
    const campo = pessoa.role === "assessor" ? "assessorId" : "coordenadorId";
    eleitores = todos.filter((e) => e[campo] === pessoa.uid);
    equipe = equipeToda.filter((u) => u.uid === pessoa.uid || u[campo] === pessoa.uid);
  }
  let time = montarEquipe(eleitores, equipe);
  let lugares = montarLugares(eu, eleitores, equipe, time);
  if (lugar) {
    lugares = lugares.filter((l) => simples(l.nome) === simples(lugar));
    const ids = new Set(lugares.flatMap((l) => [...l.assessores.map((a) => a.uid), ...l.coordenadores.map((c) => c.u.uid), ...l.militantes.map((m) => m.u.uid)]));
    time = montarEquipe(eleitores, equipe.filter((u) => ids.has(u.uid)));
    lugares = montarLugares(eu, eleitores, equipe, time).filter((l) => simples(l.nome) === simples(lugar));
  }

  const agora = Date.now(), quando = (e: Eleitor) => parseDate(e.criadoEm).getTime();
  const entre = (de: number, ate: number) => eleitores.filter((e) => { const t = quando(e); return t >= agora - de * DIA && t < agora - ate * DIA; }).length;
  const novos = periodo ? entre(periodo, 0) + eleitores.filter((e) => quando(e) >= agora).length : eleitores.length;
  const antes = periodo ? entre(periodo * 2, periodo) : 0;
  const grau = (g: string) => eleitores.filter((e) => e.grauApoio === g).length;
  const apoio = { forte: grau("forte"), medio: grau("medio"), indeciso: grau("indeciso"), fraco: grau("fraco") };
  const total = eleitores.length, pct = total ? Math.round((apoio.forte / total) * 100) : 0;
  const semanas = Array.from({ length: 8 }, (_, i) => { const atras = 7 - i; return { nome: atras === 0 ? "Esta" : atras === 1 ? "Passada" : `${atras} atrás`, inicio: new Date(agora - (atras + 1) * 7 * DIA + DIA), total: entre((atras + 1) * 7, atras * 7) }; });

  const disputas = montarDisputas(eu, candidatos), nossa = disputas.find((d) => d.nossa)!;
  const outra: Disputa | undefined = disputas.find((d) => !d.nossa && d.cargo === (normalizarCargo(eu.cargoCampanha) === "prefeito" ? "vereador" : "prefeito"));
  const pesquisa = apurar(eleitores, nossa), pesquisaOutra = outra ? apurar(eleitores, outra) : null;
  const lider = (l: Lugar) => { const r = outra && apurar(l.lista, outra).linhas.find((x) => x.candidato); return r ? `${r.nome} (${r.pct}%)` : "—"; };
  const metaCampanha = !escopo && (isPolitico(eu) || isAssessorExecutivo(eu)) ? eu.metaEleitoral || 0 : 0;

  // ── O que um leigo precisa enxergar primeiro ──
  const pontos: Ponto[] = [];
  const parados = time.militantes.filter((m) => m.situacao === "parado" || m.situacao === "nunca");
  const comBase = lugares.filter((l) => l.total >= 5);
  for (const l of atencaoPrimeiro(comBase).filter((x) => x.estado === "fraco").slice(0, 2)) {
    const c = l.coordenadores[0]?.u, chefe = isPolitico(eu) || isAssessorExecutivo(eu) ? l.assessores[0] : undefined;
    pontos.push({ tom: "ruim", titulo: `${l.nome} está fraco: só ${l.pct}% de voto forte`, texto: chefe && c ? `Pedir a ${chefe.nome}, assessor, uma visita aos ${pl(l.indeciso, "indeciso", "indecisos")}. Coordenação: ${c.nome}.` : c ? `${c.uid === eu.uid ? "Vale" : `Conversar com ${c.nome}, coordenador, e`} visitar os ${pl(l.indeciso, "indeciso", "indecisos")}.` : "Ainda não tem coordenador. Escolher alguém para cuidar daqui." });
  }
  if (parados.length) pontos.push({ tom: parados.length * 4 >= time.militantes.length ? "ruim" : "atencao", titulo: parados.length === 1 ? "1 militante não está cadastrando" : `${parados.length} de ${time.militantes.length} militantes não estão cadastrando`, texto: `${lista([...parados.slice(0, 4).map((m) => `${m.u.nome}${m.u.bairro ? ` (${m.u.bairro})` : ""}`), ...(parados.length > 4 ? [`mais ${parados.length - 4}`] : [])])}.` });
  if (periodo && antes >= 5 && novos < antes * 0.75) pontos.push({ tom: "ruim", titulo: "O ritmo de cadastros caiu", texto: `Foram ${novos} agora, contra ${antes} nos ${periodo} dias anteriores.` });
  if (apoio.indeciso) {
    const mais = [...lugares].sort((a, b) => b.indeciso - a.indeciso)[0];
    pontos.push({ tom: "atencao", titulo: `${pl(apoio.indeciso, "indeciso", "indecisos")} para conquistar`, texto: lugares.length > 1 ? `${mais.nome} é onde há mais: ${mais.indeciso}. É onde uma visita rende mais.` : "Vale voltar a conversar com cada um." });
  }
  const melhor = [...comBase].sort((a, b) => b.pct - a.pct)[0];
  if (melhor && lugares.length > 1 && melhor.estado !== "fraco") pontos.push({ tom: "bom", titulo: `${melhor.nome} é o melhor ${nomes.um}: ${melhor.pct}% de voto forte`.replace("o melhor cidade", "a melhor cidade"), texto: melhor.coordenadores[0] ? `Coordenação de ${melhor.coordenadores[0].u.nome}. Vale repetir o que está dando certo.` : "Vale repetir o que está dando certo." });
  else if (periodo && novos > antes && antes > 0) pontos.push({ tom: "bom", titulo: "O ritmo de cadastros subiu", texto: `Foram ${novos} agora, contra ${antes} nos ${periodo} dias anteriores.` });

  const porVoto = [...lugares].sort((a, b) => b.forte - a.forte || b.total - a.total);
  const top = porVoto.slice(0, 3);
  const frase = lugares.length > 3 && apoio.forte ? `De cada 10 votos fortes, ${Math.round((top.reduce((s, l) => s + l.forte, 0) / apoio.forte) * 10)} estão em ${lista(top.map((l) => l.nome))}.` : "";
  const noPeriodo = (m: Membro, campo: "assessorId" | "coordenadorId" | "colaboradorId") => (periodo ? eleitores.filter((e) => e[campo] === m.u.uid && quando(e) >= agora - periodo * DIA).length : m.total);
  const nivel = (l: Membro[], campo: "assessorId" | "coordenadorId" | "colaboradorId") => l.map((m) => {
    const mil = m.u.role === "assessor" ? m.equipe.flatMap((c) => c.equipe) : m.u.role === "coordenador" ? m.equipe : [];
    return { m, funcao: funcaoDe(m.u), novos: noPeriodo(m, campo), ativos: mil.filter((x) => x.situacao === "cadastrando" || x.situacao === "devagar").length, militantes: mil.length, bairro: m.u.role === "assessor" ? "" : m.u.bairro || "" };
  });
  const mostrarMilitantes = isCoordenador(eu) || pessoa?.role === "coordenador" || !!lugar;
  const pessoas = [...(isCoordenador(eu) || isAssessor(eu) || pessoa?.role === "coordenador" ? [] : nivel(time.assessores, "assessorId")), ...(isCoordenador(eu) ? [] : nivel(time.coordenadores, "coordenadorId")), ...(mostrarMilitantes ? nivel(time.militantes, "colaboradorId") : [])];

  return {
    eu, nomes, titulo: lugar || (pessoa ? `${pessoa.nome}, ${funcaoDe(pessoa).toLowerCase()}` : isPolitico(eu) || isAssessorExecutivo(eu) ? "Toda a campanha" : `Equipe de ${eu.nome}, ${funcaoDe(eu).toLowerCase()}`),
    campanha: eu.gabineteNome || "Campanha", periodo, emitido: new Date(), eleitores, total, novos, antes, apoio, pct, semanas, nossa, outra, pesquisa, pesquisaOutra, lider,
    metaCampanha, pontos: pontos.slice(0, 5), lugares: porVoto, frase, pessoas, militantes: time.militantes, parados,
  };
}
export type Relatorio = ReturnType<typeof montarRelatorio>;
