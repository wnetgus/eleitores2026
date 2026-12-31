import { ESTADOS } from "@/lib/lugares";
import { Linha } from "@/lib/pesquisa";
import { Situacao, SITUACOES } from "@/lib/painel";
import { PERIODOS, Relatorio } from "./dados";

/*
 * O relatório é desenhado uma vez só, em milímetros de folha A4.
 * O mesmo desenho vai para a tela (SVG) e para o PDF: o que se vê é o que se imprime.
 */
export type Forma =
  | { t: "ret"; x: number; y: number; w: number; h: number; cor: string; r?: number; borda?: string }
  | { t: "txt"; x: number; y: number; s: string; pt: number; cor: string; b?: boolean; al?: "left" | "center" | "right" };
export type Folha = Forma[];
export const LARG = 210, ALT = 297;
const MX = 14, UTIL = LARG - MX * 2;
const C = { tinta: "#18181b", suave: "#52525b", claro: "#71717a", linha: "#e4e4e7", fundo: "#f6f7f8", verde: "#059669", escuro: "#064e3b", azul: "#3b82f6", ambar: "#e39b0b", verm: "#dc2626", cinza: "#a1a1aa" };
const TOM = { ruim: C.verm, atencao: C.ambar, bom: C.verde };
const SIT: Record<Situacao, string> = { cadastrando: C.verde, devagar: C.ambar, parado: C.verm, nunca: C.cinza };
const num = (v: number) => v.toLocaleString("pt-BR");

let ctx: CanvasRenderingContext2D | null = null;
function medir(s: string, pt: number, b = false): number {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return s.length * pt * 0.18;
  ctx.font = `${b ? "bold " : ""}100px Helvetica, Arial, sans-serif`;
  return (ctx.measureText(s).width / 100) * pt * 0.3528;
}
function cortar(s: string, max: number, pt: number, b = false): string {
  if (medir(s, pt, b) <= max) return s;
  while (s.length > 1 && medir(s + "…", pt, b) > max) s = s.slice(0, -1);
  return s.trimEnd() + "…";
}
function quebrar(s: string, max: number, pt: number, linhas: number): string[] {
  const r: string[] = []; let atual = "";
  for (const p of s.split(" ")) {
    const t = atual ? `${atual} ${p}` : p;
    if (medir(t, pt) <= max) atual = t; else { r.push(atual); atual = p; }
  }
  r.push(atual);
  return r.length <= linhas ? r : [...r.slice(0, linhas - 1), cortar(r.slice(linhas - 1).join(" "), max, pt)];
}

export function desenhar(d: Relatorio): Folha[] {
  const folhas: Folha[] = [];
  let f: Folha = [], y = 0;
  const ret = (x: number, yy: number, w: number, h: number, cor: string, r = 0, borda?: string) => w > 0 && f.push({ t: "ret", x, y: yy, w, h, cor, r: Math.min(r, w / 2, h / 2), borda });
  const txt = (s: string, x: number, yy: number, pt: number, cor = C.tinta, b = false, al: "left" | "center" | "right" = "left") => f.push({ t: "txt", s, x, y: yy, pt, cor, b, al });
  const periodo = PERIODOS[d.periodo];
  const novaFolha = (primeira = false) => {
    f = []; folhas.push(f);
    ret(0, 0, LARG, primeira ? 38 : 20, C.escuro);
    ret(0, primeira ? 38 : 20, LARG, 1.4, C.verde);
    if (primeira) {
      txt(d.campanha, MX, 13, 10, "#a7f3d0", true);
      txt(cortar(d.titulo, 125, 21, true), MX, 24, 21, "#ffffff", true);
      txt("Relatório da campanha", MX, 31.5, 10, "#d1fae5");
      txt(periodo, LARG - MX, 24, 11, "#ffffff", true, "right");
      txt(`Gerado em ${d.emitido.toLocaleDateString("pt-BR")}`, LARG - MX, 31.5, 9, "#d1fae5", false, "right");
      y = 48;
    } else {
      txt(cortar(`${d.campanha} · ${d.titulo}`, 125, 11, true), MX, 12.5, 11, "#ffffff", true);
      txt(periodo, LARG - MX, 12.5, 9, "#d1fae5", false, "right");
      y = 32;
    }
  };
  const titulo = (s: string, x = MX, yy = y) => txt(s, x, yy, 13, C.tinta, true);
  const cabe = (h: number) => { if (y + h > ALT - 18) { novaFolha(); return true; } return false; };

  // ═══ Folha 1: a campanha num olhar ═══
  novaFolha(true);
  const cx = (UTIL - 9) / 4;
  const variou = d.periodo && d.antes ? (d.novos >= d.antes ? `eram ${num(d.antes)} no período anterior` : `caiu: eram ${num(d.antes)} antes`) : d.periodo ? "no período" : "no total";
  ([["Eleitores", num(d.total), "cadastrados até hoje", C.tinta], ["Novos", num(d.novos), variou, d.periodo && d.novos < d.antes ? C.verm : C.verde], ["Voto forte", `${d.pct}%`, `${num(d.apoio.forte)} eleitores`, C.verde], ["Indecisos", num(d.apoio.indeciso), "ainda dá para ganhar", "#a86a00"]] as const).forEach(([t, v, s, cor], i) => {
    const x = MX + i * (cx + 3);
    ret(x, y, cx, 28, C.fundo, 2.5);
    txt(t, x + 4, y + 7, 9, C.suave, true); txt(v, x + 4, y + 18.5, 25, cor, true); txt(cortar(s, cx - 7, 8), x + 4, y + 24.5, 8, C.suave);
  });
  y += 38;
  if (d.metaCampanha) {
    const p = Math.min(1, d.apoio.forte / d.metaCampanha);
    txt(`Meta: ${num(d.apoio.forte)} de ${num(d.metaCampanha)} votos fortes`, MX, y, 11, C.tinta, true);
    txt(p >= 1 ? "Meta batida!" : `${Math.round(p * 100)}% · faltam ${num(d.metaCampanha - d.apoio.forte)}`, LARG - MX, y, 10, C.suave, false, "right");
    ret(MX, y + 3, UTIL, 4.5, C.linha, 2.2); ret(MX, y + 3, Math.max(UTIL * p, 4.5), 4.5, C.verde, 2.2);
    y += 18;
  }

  titulo("O que precisa da sua atenção"); y += 4;
  if (!d.pontos.length) { txt("Ainda há poucos cadastros para apontar problemas.", MX, y + 5, 10, C.suave); y += 10; }
  for (const p of d.pontos) {
    const linhas = quebrar(p.texto, UTIL - 14, 9.5, 2), h = 10.5 + linhas.length * 4.4;
    ret(MX, y, UTIL, h, C.fundo, 2); ret(MX, y, 1.8, h, TOM[p.tom], 0.9);
    ret(MX + 5, y + 3.4, 3.2, 3.2, TOM[p.tom], 1.6);
    txt(cortar(`${p.tom === "bom" ? "Bom: " : ""}${p.titulo}`, UTIL - 14, 11, true), MX + 10.5, y + 6.3, 11, C.tinta, true);
    linhas.forEach((l, i) => txt(l, MX + 10.5, y + 11.3 + i * 4.4, 9.5, C.suave));
    y += h + 2.2;
  }
  y += 9;

  const meia = (UTIL - 10) / 2;
  const barras = (linhas: Linha[], x: number, yy: number, w: number, max: number) => {
    linhas.slice(0, max).forEach((l, i) => {
      const by = yy + i * 9.6;
      txt(cortar(l.nome + (l.atual ? " (atual)" : ""), w - 14, 9.5, l.nosso), x, by, 9.5, C.tinta, l.nosso);
      txt(`${l.pct}%`, x + w, by, 10, C.tinta, true, "right");
      ret(x, by + 1.6, w, 2.8, C.linha, 1.4); ret(x, by + 1.6, Math.max((w * l.pct) / 100, 1.5), 2.8, l.nosso ? C.verde : l.candidato ? C.azul : C.cinza, 1.4);
    });
  };
  const topo = y, altPesq = 12 + Math.max(1, Math.min(6, d.pesquisa.linhas.length)) * 9.6;
  titulo(`Se a eleição fosse hoje: ${d.nossa.nome.toLowerCase()}`, MX, topo);
  if (d.pesquisa.respostas) { barras(d.pesquisa.linhas, MX, topo + 9, meia, 6); txt(`${num(d.pesquisa.respostas)} responderam`, MX, topo + altPesq + 1, 8, C.claro); }
  else txt("Nenhuma resposta ainda.", MX, topo + 9, 10, C.suave);
  const gx = MX + meia + 10, gh = Math.max(34, altPesq - 20), base = topo + 13 + gh, maior = Math.max(1, ...d.semanas.map((s) => s.total)), bw = meia / 8;
  titulo("Cadastros por semana", gx, topo);
  ret(gx, base, meia, 0.3, C.cinza);
  d.semanas.forEach((s, i) => {
    const h = (s.total / maior) * gh, x = gx + i * bw;
    ret(x + 1.4, base - h, bw - 2.8, h, i === 7 ? C.verde : "#86c5ae", Math.min(1, h / 2));
    if (s.total) txt(num(s.total), x + bw / 2, base - h - 1.5, 8.5, C.tinta, i === 7, "center");
    txt(s.inicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), x + bw / 2, base + 4.5, 6.8, C.claro, false, "center");
  });
  txt("Data em que cada semana começou. A última é a atual.", gx, base + 9.5, 7.5, C.claro);
  y = topo + Math.max(altPesq, gh + 23) + 10;

  // ═══ Folha 2: onde agir ═══
  novaFolha();
  if (d.lugares.length) {
    titulo(`${d.nomes.titulo}, de onde há mais votos para onde há menos`); y += 5.5;
    if (d.frase) { txt(cortar(d.frase, UTIL, 10), MX, y, 10, C.suave); y += 5.5; }
    const legenda = () => {
      let lx = MX;
      ([["Voto forte", C.verde], ["Médio", C.azul], ["Indeciso", C.ambar], ["Fraco", C.verm]] as const).forEach(([n, c]) => { ret(lx, y - 2.3, 2.6, 2.6, c, 1.3); txt(n, lx + 4, y, 8.5, C.suave); lx += medir(n, 8.5) + 10; });
      txt("Eleitores", 131, y, 8, C.claro, false, "right"); txt("Forte", 146, y, 8, C.claro, false, "right"); txt("Novos", 160, y, 8, C.claro, false, "right"); txt("Situação", 165, y, 8, C.claro);
      y += 3;
    };
    y += 1; legenda();
    for (const l of d.lugares) {
      const h = d.pesquisaOutra ? 15.4 : 12.4;
      if (cabe(h)) legenda();
      ret(MX, y, UTIL, 0.25, C.linha);
      const c = l.coordenadores[0]?.u;
      txt(cortar(l.nome, 46, 10.5, true), MX, y + 5.5, 10.5, C.tinta, true);
      txt(cortar(c ? `${c.nome} · Coordenador` : "Sem coordenador", 48, 8), MX, y + 9.8, 8, c ? C.suave : C.verm);
      if (d.pesquisaOutra) txt(cortar(`${d.outra!.nome} mais citado: ${d.lider(l)}`, 105, 8), MX, y + 14, 8, C.claro);
      let bx = 64; const bwid = 52, partes = ([[l.forte, C.verde], [l.medio, C.azul], [l.indeciso, C.ambar], [l.fraco, C.verm]] as const).filter(([v]) => v > 0);
      const livre = bwid - (partes.length - 1) * 0.5;
      if (!l.total) ret(bx, y + 3, bwid, 4.6, C.linha, 1);
      partes.forEach(([v, cor]) => { const w = (v / l.total) * livre; ret(bx, y + 3, w, 4.6, cor, 0.8); bx += w + 0.5; });
      txt(num(l.total), 131, y + 6.6, 10, C.tinta, true, "right"); txt(`${l.pct}%`, 146, y + 6.6, 10, C.tinta, true, "right");
      const nv = d.periodo === 7 ? l.semana : d.periodo === 30 ? l.mes : l.total;
      txt(num(nv), 160, y + 6.6, 10, nv ? C.tinta : C.verm, !nv, "right");
      ret(165, y + 4.1, 2.8, 2.8, ESTADOS[l.estado].cor, 1.4); txt(ESTADOS[l.estado].nome, 169.3, y + 6.6, 8.5, C.tinta, true);
      y += h;
    }
    ret(MX, y, UTIL, 0.25, C.linha); y += 4.5;
    txt("Fraco: menos de 30% de voto forte. Dá para crescer: de 30% a 39%. Forte: 40% ou mais.", MX, y, 7.8, C.claro);
    y += 11;
  }

  if (d.pessoas.length) {
    cabe(30);
    titulo("Quem está trabalhando"); y += 6;
    const cab = () => { txt("Nome e função", MX, y, 8, C.claro); txt("Militantes ativos", 126, y, 8, C.claro, false, "right"); txt("Novos", 144, y, 8, C.claro, false, "right"); txt("Total", 160, y, 8, C.claro, false, "right"); txt("Situação", 165, y, 8, C.claro); y += 3; };
    cab();
    for (const p of d.pessoas) {
      if (cabe(7.4)) cab();
      ret(MX, y, UTIL, 0.25, C.linha);
      const nome = cortar(p.m.u.nome, 55, 9.5, true), x2 = MX + medir(nome, 9.5, true) + 1.5;
      txt(nome, MX, y + 5.3, 9.5, C.tinta, true); txt(cortar(`· ${[p.funcao, p.bairro].filter(Boolean).join(" · ")}`, 100 - x2, 8.5), x2, y + 5.3, 8.5, C.suave);
      if (p.militantes) txt(`${p.ativos} de ${p.militantes}`, 126, y + 5.3, 9.5, p.ativos < p.militantes ? "#a86a00" : C.tinta, p.ativos < p.militantes, "right");
      else if (p.m.u.role !== "colaborador") txt("nenhum", 126, y + 5.3, 9, C.verm, false, "right");
      txt(num(p.novos), 144, y + 5.3, 9.5, p.novos ? C.tinta : C.verm, true, "right"); txt(num(p.m.total), 160, y + 5.3, 9.5, C.tinta, false, "right");
      ret(165, y + 2.8, 2.8, 2.8, SIT[p.m.situacao], 1.4); txt(SITUACOES[p.m.situacao].nome, 169.3, y + 5.3, 8.5, C.tinta);
      y += 7.4;
    }
    y += 6;
  }

  folhas.forEach((folha, i) => {
    f = folha;
    ret(MX, ALT - 12.5, UTIL, 0.25, C.linha);
    txt("Uso interno da equipe. Mostra só quem foi cadastrado, não a cidade toda.", MX, ALT - 8, 7.5, C.claro);
    txt(`${i + 1} de ${folhas.length}`, LARG - MX, ALT - 8, 8, C.claro, false, "right");
  });
  return folhas;
}

export const nomeArquivo = (d: Relatorio) => `relatorio-${`${d.campanha} ${d.titulo}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}-${d.emitido.toLocaleDateString("sv-SE")}`;

export async function baixarPDF(d: Relatorio) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: `${d.campanha} · ${d.titulo}` });
  desenhar(d).forEach((folha, i) => {
    if (i) doc.addPage();
    for (const s of folha) {
      if (s.t === "ret") {
        doc.setFillColor(s.cor);
        if (s.r) doc.roundedRect(s.x, s.y, s.w, s.h, s.r, s.r, "F"); else doc.rect(s.x, s.y, s.w, s.h, "F");
      } else {
        doc.setFont("helvetica", s.b ? "bold" : "normal"); doc.setFontSize(s.pt); doc.setTextColor(s.cor);
        doc.text(s.s, s.x, s.y, { align: s.al || "left" });
      }
    }
  });
  doc.save(`${nomeArquivo(d)}.pdf`);
}
