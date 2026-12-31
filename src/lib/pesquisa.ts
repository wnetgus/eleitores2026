import { AppUser, Candidato, Eleitor } from "@/types";
import { parseDate } from "@/lib/utils";

/*
 * Pesquisa de votos: em quem cada eleitor diz que vai votar, por cargo.
 * O candidato da casa pode ser gravado como "nosso", mesmo sem ficha de candidato.
 */
export const NOSSO = "nosso";
export const SEM_CANDIDATO: Record<string, string> = {
  indeciso: "Indeciso",
  branco: "Branco ou nulo",
  nao_disse: "Não quis dizer",
};

const NOMES: Record<string, string> = {
  vereador: "Vereador", vereadora: "Vereadora", prefeito: "Prefeito", prefeita: "Prefeita", deputado_estadual: "Deputado Estadual",
  deputado_federal: "Deputado Federal", senador: "Senador", governador: "Governador", presidente: "Presidente",
};
export const nomeCargo = (id: string) => NOMES[id] || id.replace(/_/g, " ").replace(/^./, (l) => l.toUpperCase());

export function normalizarCargo(cargo = ""): string {
  const c = cargo.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]+/g, "_");
  return c
    .replace(/^vereadora$/, "vereador").replace(/^prefeita$/, "prefeito").replace(/^deputada_/, "deputado_")
    .replace(/^senadora$/, "senador").replace(/^governadora$/, "governador");
}

export interface Opcao { id: string; nome: string; partido?: string; nosso?: boolean; retirado?: boolean; atual?: boolean }
export interface Disputa { cargo: string; nome: string; nossa: boolean; opcoes: Opcao[] }

export function montarDisputas(u: AppUser | null, candidatos: Candidato[]): Disputa[] {
  const nossoCargo = normalizarCargo(u?.cargoCampanha) || "vereador";
  const porCargo = new Map<string, Opcao[]>([[nossoCargo, []]]);
  for (const c of candidatos) {
    const cargo = normalizarCargo(c.cargo);
    if (!cargo || !c.id) continue;
    if (!porCargo.has(cargo)) porCargo.set(cargo, []);
    const retirado = c.ativo === false;
    const nosso = !retirado && cargo === nossoCargo && (!!c.nosso || c.nome.trim().toLowerCase() === u?.politicoNome?.trim().toLowerCase());
    porCargo.get(cargo)!.push({ id: c.id, nome: c.nome, partido: c.partido, nosso, retirado, atual: !!c.atual });
  }
  const nossa = porCargo.get(nossoCargo)!;
  if (!nossa.some((o) => o.nosso)) nossa.unshift({ id: NOSSO, nome: u?.politicoNome || "Nosso candidato", nosso: true });
  return [...porCargo.entries()].map(([cargo, opcoes]) => ({
    cargo, nome: nomeCargo(cargo), nossa: cargo === nossoCargo,
    opcoes: opcoes.sort((a, b) => Number(!!b.nosso) - Number(!!a.nosso) || a.nome.localeCompare(b.nome)),
  }));
}

export const votoNosso = (d: Disputa, voto?: string) =>
  !!voto && d.nossa && (voto === NOSSO || d.opcoes.some((o) => o.nosso && o.id === voto));

export function nomeVoto(d: Disputa, voto?: string): string {
  if (!voto) return "Sem resposta";
  if (votoNosso(d, voto)) return d.opcoes.find((o) => o.nosso)!.nome;
  return SEM_CANDIDATO[voto] || d.opcoes.find((o) => o.id === voto)?.nome || "Candidato removido";
}

export interface Linha { id: string; nome: string; partido?: string; nosso: boolean; candidato: boolean; atual?: boolean; total: number; pct: number }

export function apurar(eleitores: Eleitor[], d: Disputa) {
  const conta = new Map<string, number>();
  const idNosso = d.opcoes.find((o) => o.nosso)?.id;
  let respostas = 0;
  for (const e of eleitores) {
    const v = e.votos?.[d.cargo];
    if (!v) continue;
    respostas++;
    const chave = votoNosso(d, v) ? idNosso! : v;
    conta.set(chave, (conta.get(chave) || 0) + 1);
  }
  const linhas: Linha[] = [...conta.entries()].map(([id, total]) => {
    const o = d.opcoes.find((x) => x.id === id);
    return { id, nome: nomeVoto(d, id), partido: o?.partido, nosso: id === idNosso, candidato: !SEM_CANDIDATO[id], atual: o?.atual, total, pct: Math.round((total / respostas) * 100) };
  }).sort((a, b) => Number(b.candidato) - Number(a.candidato) || b.total - a.total);
  return { linhas, respostas, semResposta: eleitores.length - respostas };
}

/** Quem mudou de lado entre a primeira e a última visita. */
export function mudancas(eleitores: Eleitor[], d: Disputa) {
  let ganhos = 0, perdas = 0, refeitas = 0;
  for (const e of eleitores) {
    const h = (e.pesquisas || []).filter((p) => p.votos?.[d.cargo]);
    if (h.length < 2) continue;
    refeitas++;
    const antes = votoNosso(d, h[0].votos[d.cargo]), agora = votoNosso(d, h[h.length - 1].votos[d.cargo]);
    if (!antes && agora) ganhos++;
    if (antes && !agora) perdas++;
  }
  return { ganhos, perdas, refeitas };
}

/** Próximo primeiro domingo de outubro do ciclo da campanha. */
export function proximaEleicao(nivel?: string, hoje = new Date()): Date {
  for (let ano = hoje.getFullYear(); ; ano++) {
    if (ano % 4 !== (nivel === "estadual" || nivel === "federal" ? 2 : 0)) continue;
    const dia = new Date(ano, 9, 1);
    dia.setDate(1 + ((7 - dia.getDay()) % 7));
    if (dia >= hoje) return dia;
  }
}
export const diasAte = (d: Date) => Math.ceil((d.getTime() - Date.now()) / 86400000);

export const ultimaPesquisa = (e: Eleitor) => {
  const h = e.pesquisas;
  return parseDate(h?.length ? h[h.length - 1].em : e.criadoEm);
};
