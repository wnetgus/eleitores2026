import { AppUser, Eleitor } from "@/types";
import { Membro, montarEquipe } from "@/lib/painel";
import { parseDate } from "@/lib/utils";

const DIA = 86400000;
export const simples = (t = "") => t.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Prefeito e vereador olham bairros; deputado para cima olha cidades. */
export const porCidade = (u?: AppUser | null) => ["estadual", "federal"].includes(u?.nivelCampanha || "");
export const nomesLugar = (u?: AppUser | null) => porCidade(u) ? { um: "cidade", varios: "cidades", titulo: "Cidades" } : { um: "bairro", varios: "bairros", titulo: "Bairros" };

export type EstadoLugar = "fraco" | "crescer" | "forte" | "novo";
export const ESTADOS: Record<EstadoLugar, { nome: string; ajuda: string; texto: string; ponto: string; cor: string }> = {
  fraco:   { nome: "Fraco",            ajuda: "menos de 30% com voto forte",      texto: "text-red-300",     ponto: "bg-red-400",     cor: "#dc2626" },
  crescer: { nome: "Dá para crescer",  ajuda: "de 30% a 39% com voto forte",      texto: "text-amber-300",   ponto: "bg-amber-400",   cor: "#d97706" },
  forte:   { nome: "Forte",            ajuda: "40% ou mais com voto forte",       texto: "text-emerald-300", ponto: "bg-emerald-400", cor: "#059669" },
  novo:    { nome: "Começando",        ajuda: "menos de 5 eleitores cadastrados", texto: "text-white/60",    ponto: "bg-white/40",    cor: "#71717a" },
};

export interface Lugar {
  nome: string; lista: Eleitor[]; total: number; forte: number; medio: number; indeciso: number; fraco: number;
  pct: number; semana: number; mes: number; estado: EstadoLugar;
  coordenadores: Membro[]; militantes: Membro[]; assessores: AppUser[];
}

export function montarLugares(eu: AppUser, eleitores: Eleitor[], equipe: AppUser[], time: ReturnType<typeof montarEquipe>): Lugar[] {
  const cidade = porCidade(eu);
  const m = new Map<string, { nome: string; lista: Eleitor[] }>();
  const entrar = (nome: string) => {
    const k = simples(nome);
    if (!m.has(k)) m.set(k, { nome: nome.trim(), lista: [] });
    return m.get(k)!;
  };
  for (const e of eleitores) entrar((cidade ? e.cidade : e.bairro) || (cidade ? "Sem cidade" : "Sem bairro")).lista.push(e);
  const lugarDe = (u: AppUser) => (cidade ? u.cidade || u.cidadePrincipal : u.bairro) || "";
  time.coordenadores.forEach((c) => lugarDe(c.u) && entrar(lugarDe(c.u)));

  const agora = Date.now();
  return [...m.entries()].map(([k, { nome, lista }]) => {
    const conta = { forte: 0, medio: 0, indeciso: 0, fraco: 0 };
    let semana = 0, mes = 0;
    const porCoord = new Map<string, number>(), quem = new Set<string>();
    for (const e of lista) {
      if (e.grauApoio in conta) conta[e.grauApoio]++;
      const t = parseDate(e.criadoEm).getTime();
      if (t >= agora - 7 * DIA) semana++;
      if (t >= agora - 30 * DIA) mes++;
      if (e.coordenadorId) porCoord.set(e.coordenadorId, (porCoord.get(e.coordenadorId) || 0) + 1);
      quem.add(e.colaboradorId);
    }
    let coordenadores = time.coordenadores.filter((c) => simples(lugarDe(c.u)) === k);
    // Sem coordenador com esse bairro na ficha: vale quem mais cadastra ali
    const maior = [...porCoord.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!coordenadores.length && maior) coordenadores = time.coordenadores.filter((c) => c.u.uid === maior);
    const ids = new Set(coordenadores.map((c) => c.u.uid));
    const militantes = time.militantes.filter((x) => quem.has(x.u.uid) || (ids.has(x.u.coordenadorId || "") && (!lugarDe(x.u) || simples(lugarDe(x.u)) === k)));
    const chefes = new Set(coordenadores.map((c) => c.u.assessorId).filter(Boolean));
    const pct = lista.length ? Math.round((conta.forte / lista.length) * 100) : 0;
    const estado: EstadoLugar = lista.length < 5 ? "novo" : pct < 30 ? "fraco" : pct < 40 ? "crescer" : "forte";
    return { nome, lista, total: lista.length, ...conta, pct, semana, mes, estado, coordenadores, militantes, assessores: equipe.filter((u) => chefes.has(u.uid) && u.ativo !== false) };
  }).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

const PESO: Record<EstadoLugar, number> = { fraco: 0, crescer: 1, novo: 2, forte: 3 };
export const atencaoPrimeiro = (l: Lugar[]) => [...l].sort((a, b) => PESO[a.estado] - PESO[b.estado] || a.pct - b.pct);

export const idMetaLugar = (campanhaId: string, nome: string) => `${campanhaId}_lugar_${simples(nome).replace(/[^a-z0-9]+/g, "-")}`;

/** Divide a meta da campanha pelos bairros, conforme o tamanho de cada um. */
export function sugerirMetas(total: number, lugares: Lugar[]): Record<string, number> {
  const soma = lugares.reduce((s, l) => s + Math.max(l.total, 1), 0);
  const r: Record<string, number> = {};
  let resta = total;
  lugares.forEach((l, i) => {
    const v = i === lugares.length - 1 ? resta : Math.round((total * Math.max(l.total, 1)) / soma);
    r[l.nome] = Math.max(0, v); resta -= v;
  });
  return r;
}
