import { AppUser, Eleitor } from "@/types";
import { parseDate } from "@/lib/utils";

const DIA = 86400000;
export const DIAS_CADASTRANDO = 3;
export const DIAS_PARADO = 7;

export type Situacao = "cadastrando" | "devagar" | "parado" | "nunca";
export const SITUACOES: Record<Situacao, { nome: string; texto: string; fundo: string; ponto: string; ajuda: string }> = {
  cadastrando: { nome: "Cadastrando", texto: "text-emerald-300", fundo: "bg-emerald-500/10 border-emerald-500/25", ponto: "bg-emerald-400", ajuda: "Cadastrou nos últimos 3 dias" },
  devagar:     { nome: "Devagar",     texto: "text-amber-300",   fundo: "bg-amber-500/10 border-amber-500/25",     ponto: "bg-amber-400",   ajuda: "De 4 a 7 dias sem cadastrar" },
  parado:      { nome: "Parado",      texto: "text-red-300",     fundo: "bg-red-500/10 border-red-500/25",         ponto: "bg-red-400",     ajuda: "Mais de 7 dias sem cadastrar" },
  nunca:       { nome: "Não começou", texto: "text-white/60",    fundo: "bg-white/5 border-white/15",              ponto: "bg-white/40",    ajuda: "Ainda não cadastrou ninguém" },
};

/** Dias corridos no calendário: 0 = hoje, 1 = ontem. */
const diasDesde = (t: number) => Math.max(0, Math.ceil((new Date().setHours(0, 0, 0, 0) - t) / DIA));

export function situacao(ultimo: number | null): Situacao {
  if (!ultimo) return "nunca";
  const dias = diasDesde(ultimo);
  return dias <= DIAS_CADASTRANDO ? "cadastrando" : dias <= DIAS_PARADO ? "devagar" : "parado";
}

export function haQuanto(ultimo: number | null): string {
  if (!ultimo) return "nenhum cadastro ainda";
  const dias = diasDesde(ultimo);
  return dias === 0 ? "último cadastro hoje" : dias === 1 ? "último cadastro ontem" : `último cadastro há ${dias} dias`;
}

export interface Membro {
  u: AppUser; total: number; hoje: number; semana: number; fortes: number; ultimo: number | null; situacao: Situacao; equipe: Membro[];
}

const emAtividade = (u: AppUser) => u.ativo !== false && u.status !== "pendente" && u.status !== "recusado";

function medir(u: AppUser, lista: Eleitor[], equipe: Membro[] = []): Membro {
  const inicioHoje = new Date().setHours(0, 0, 0, 0), semanaAtras = Date.now() - 7 * DIA;
  let hoje = 0, semana = 0, fortes = 0, ultimo: number | null = null;
  for (const e of lista) {
    const t = parseDate(e.criadoEm).getTime();
    if (t >= inicioHoje) hoje++;
    if (t >= semanaAtras) semana++;
    if (e.grauApoio === "forte") fortes++;
    if (!ultimo || t > ultimo) ultimo = t;
  }
  return { u, total: lista.length, hoje, semana, fortes, ultimo, situacao: situacao(ultimo), equipe };
}

export function montarEquipe(eleitores: Eleitor[], usuarios: AppUser[]) {
  const agrupar = (campo: "colaboradorId" | "coordenadorId" | "assessorId") => {
    const m = new Map<string, Eleitor[]>();
    for (const e of eleitores) {
      const k = e[campo];
      if (!k) continue;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(e);
    }
    return m;
  };
  const porMilitante = agrupar("colaboradorId"), porCoord = agrupar("coordenadorId"), porAssessor = agrupar("assessorId");
  const ordem = (a: Membro, b: Membro) => b.semana - a.semana || b.total - a.total || a.u.nome.localeCompare(b.u.nome);
  const ativos = usuarios.filter(emAtividade);
  const militantes = ativos.filter((u) => u.role === "colaborador").map((u) => medir(u, porMilitante.get(u.uid) || [])).sort(ordem);
  const coordenadores = ativos.filter((u) => u.role === "coordenador")
    .map((u) => medir(u, porCoord.get(u.uid) || [], militantes.filter((m) => m.u.coordenadorId === u.uid))).sort(ordem);
  const assessores = ativos.filter((u) => u.role === "assessor")
    .map((u) => medir(u, porAssessor.get(u.uid) || [], coordenadores.filter((c) => c.u.assessorId === u.uid))).sort(ordem);
  const contagem: Record<Situacao, number> = { cadastrando: 0, devagar: 0, parado: 0, nunca: 0 };
  militantes.forEach((m) => contagem[m.situacao]++);
  return { militantes, coordenadores, assessores, contagem };
}

/** Cadastros por dia, do mais antigo para hoje. */
export function porDia(eleitores: Eleitor[], dias = 14) {
  const hoje = new Date().setHours(0, 0, 0, 0);
  const serie = Array.from({ length: dias }, (_, i) => ({ dia: new Date(hoje - (dias - 1 - i) * DIA), total: 0 }));
  for (const e of eleitores) {
    const atras = Math.round((hoje - new Date(parseDate(e.criadoEm)).setHours(0, 0, 0, 0)) / DIA);
    if (atras >= 0 && atras < dias) serie[dias - 1 - atras].total++;
  }
  return serie;
}

export function linkWhatsApp(telefone?: string, texto = ""): string | null {
  const n = (telefone || "").replace(/\D/g, "");
  if (n.length < 10) return null;
  return `https://wa.me/${n.length <= 11 ? "55" + n : n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
