import type { Worksheet } from "exceljs";
import { ESTADOS } from "@/lib/lugares";
import { SITUACOES } from "@/lib/painel";
import { nomeVoto } from "@/lib/pesquisa";
import { parseDate } from "@/lib/utils";
import { PERIODOS, Relatorio } from "./dados";
import { nomeArquivo } from "./folhas";

const cor = (hex: string) => ({ argb: "FF" + hex.replace("#", "").toUpperCase() });
const GRAU: Record<string, string> = { forte: "Forte", medio: "Médio", indeciso: "Indeciso", fraco: "Fraco" };
const COR_GRAU: Record<string, string> = { Forte: "#059669", "Médio": "#2563eb", Indeciso: "#a86a00", Fraco: "#dc2626" };

/** Planilha com abas prontas para ler: título, cores, filtros e barras dentro das células. */
export async function baixarPlanilha(d: Relatorio) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Eleitores"; wb.created = d.emitido;

  function aba(nome: string, titulo: string, colunas: [string, number][], linhas: (string | number | Date | null)[][]): Worksheet {
    const ws = wb.addWorksheet(nome, { views: [{ showGridLines: false, state: "frozen", ySplit: 4 }], pageSetup: { paperSize: 9, orientation: colunas.length > 7 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "4:4" } });
    ws.columns = colunas.map(([, width]) => ({ width }));
    ws.mergeCells(1, 1, 1, colunas.length); ws.mergeCells(2, 1, 2, colunas.length);
    Object.assign(ws.getCell("A1"), { value: titulo, font: { bold: true, size: 18, color: cor("#ffffff") }, alignment: { vertical: "middle", indent: 1 } });
    Object.assign(ws.getCell("A2"), { value: `${d.campanha} · ${d.titulo} · ${PERIODOS[d.periodo]} · ${d.emitido.toLocaleDateString("pt-BR")}`, font: { size: 10, color: cor("#d1fae5") }, alignment: { vertical: "middle", indent: 1 } });
    [1, 2].forEach((r) => { ws.getCell(r, 1).fill = { type: "pattern", pattern: "solid", fgColor: cor("#064e3b") }; });
    ws.getRow(1).height = 32; ws.getRow(2).height = 20; ws.getRow(3).height = 8;
    colunas.forEach(([t], i) => Object.assign(ws.getCell(4, i + 1), { value: t, font: { bold: true, size: 11, color: cor("#064e3b") }, fill: { type: "pattern", pattern: "solid", fgColor: cor("#d1fae5") }, alignment: { vertical: "middle", horizontal: typeof linhas[0]?.[i] === "number" ? "right" : "left", wrapText: true }, border: { bottom: { style: "medium", color: cor("#059669") } } }));
    ws.getRow(4).height = 26;
    linhas.forEach((l) => { const r = ws.addRow(l); r.height = 20; r.eachCell({ includeEmpty: true }, (c) => { c.border = { bottom: { style: "hair", color: cor("#d4d4d8") } }; c.alignment = { vertical: "middle" }; if (c.value instanceof Date) c.numFmt = "dd/mm/yyyy"; }); r.getCell(1).font = { bold: true }; });
    if (linhas.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: colunas.length } };
    return ws;
  }
  const fim = (ws: Worksheet) => ws.rowCount;
  const pintar = (ws: Worksheet, coluna: number, cores: Record<string, string>) => { for (let r = 5; r <= fim(ws); r++) { const c = ws.getCell(r, coluna), k = cores[String(c.value)]; if (k) c.font = { bold: true, color: cor(k) }; } };
  const barra = (ws: Worksheet, coluna: string, hex: string) => fim(ws) > 4 && ws.addConditionalFormatting({ ref: `${coluna}5:${coluna}${fim(ws)}`, rules: [{ type: "dataBar", priority: 1, gradient: false, cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: cor(hex) } as never] });
  const porcento = (ws: Worksheet, coluna: number) => { for (let r = 5; r <= fim(ws); r++) ws.getCell(r, coluna).numFmt = "0%"; };

  const resumo = aba("Resumo", "Resumo da campanha", [["O quê", 34], ["Quantos", 14], ["O que quer dizer", 70]], [
    ["Eleitores cadastrados", d.total, "Todos até hoje"],
    ["Novos no período", d.novos, d.periodo ? `Nos ${d.periodo} dias anteriores foram ${d.antes}` : "Desde o começo"],
    ["Voto forte", d.apoio.forte, `${d.pct}% dos cadastrados`],
    ["Apoio médio", d.apoio.medio, "Simpatizam, mas ainda não é certo"],
    ["Indecisos", d.apoio.indeciso, "Ainda dá para ganhar"],
    ["Fracos", d.apoio.fraco, "Tendem a votar em outro"],
    ...(d.metaCampanha ? [["Meta de votos", d.metaCampanha, `Faltam ${Math.max(0, d.metaCampanha - d.apoio.forte)} votos fortes`]] : []),
    ...d.pontos.map((p) => [p.tom === "bom" ? "Está indo bem" : "Precisa de atenção", null, `${p.titulo}. ${p.texto}`]),
  ]);
  for (let r = 5; r <= fim(resumo); r++) { const c = resumo.getCell(r, 1), longo = resumo.getCell(r, 3); longo.alignment = { vertical: "middle", wrapText: true }; if (String(longo.value).length > 75) resumo.getRow(r).height = 34; if (c.value === "Precisa de atenção") c.font = { bold: true, color: cor("#dc2626") }; if (c.value === "Está indo bem") c.font = { bold: true, color: cor("#059669") }; }

  const b = aba(d.nomes.titulo, `${d.nomes.titulo}, um por um`, [[d.nomes.um === "cidade" ? "Cidade" : "Bairro", 24], ["Situação", 18], ["Eleitores", 13], ["Voto forte", 13], ["% forte", 11], ["Médio", 10], ["Indecisos", 12], ["Fracos", 10], ["Novos no período", 13], ["Coordenador", 26], ...(d.outra ? [[`${d.outra.nome} mais citado`, 32] as [string, number]] : [])],
    d.lugares.map((l) => [l.nome, ESTADOS[l.estado].nome, l.total, l.forte, l.total ? l.forte / l.total : 0, l.medio, l.indeciso, l.fraco, d.periodo === 7 ? l.semana : d.periodo === 30 ? l.mes : l.total, l.coordenadores.map((c) => c.u.nome).join(", ") || "Sem coordenador", ...(d.outra ? [d.lider(l)] : [])]));
  pintar(b, 2, Object.fromEntries(Object.values(ESTADOS).map((e) => [e.nome, e.cor]))); barra(b, "C", "#a7f3d0"); barra(b, "G", "#fde68a"); porcento(b, 5);

  const e = aba("Equipe", "Quem está trabalhando", [["Nome", 26], ["Função", 18], [d.nomes.um === "cidade" ? "Cidade" : "Bairro", 20], ["Situação", 16], ["Militantes ativos", 13], ["Militantes", 13], ["Novos no período", 13], ["Total", 11]], [
    ...d.pessoas.filter((p) => p.m.u.role !== "colaborador").map((p) => [p.m.u.nome, p.funcao, p.bairro, SITUACOES[p.m.situacao].nome, p.ativos, p.militantes, p.novos, p.m.total]),
    ...d.militantes.map((m) => [m.u.nome, "Militante", m.u.bairro || "", SITUACOES[m.situacao].nome, null, null, d.eleitores.filter((x) => x.colaboradorId === m.u.uid && (!d.periodo || parseDate(x.criadoEm).getTime() >= d.emitido.getTime() - d.periodo * 86400000)).length, m.total]),
  ]);
  pintar(e, 4, { Cadastrando: "#059669", Devagar: "#a86a00", Parado: "#dc2626", "Não começou": "#71717a" }); barra(e, "G", "#a7f3d0");

  const p = aba("Pesquisa", "Se a eleição fosse hoje", [["Resposta", 30], ["Cargo", 18], ["Partido", 14], ["Eleitores", 13], ["% das respostas", 16]],
    [[d.nossa, d.pesquisa] as const, ...(d.outra && d.pesquisaOutra ? [[d.outra, d.pesquisaOutra] as const] : [])].flatMap(([dis, r]) => r.linhas.map((l) => [l.nome + (l.atual ? " (atual)" : ""), dis.nome, l.partido || "", l.total, l.total / r.respostas])));
  porcento(p, 5); barra(p, "D", "#bfdbfe");

  const v = aba("Eleitores", "Eleitores cadastrados", [["Nome", 32], ["Telefone", 18], ["Bairro", 20], ["Cidade", 18], ["Apoio", 12], [`Voto para ${d.nossa.nome.toLowerCase()}`, 24], ...(d.outra ? [[`Voto para ${d.outra.nome.toLowerCase()}`, 24] as [string, number]] : []), ["Cadastrado por", 24], ["Coordenador", 24], ["Cadastro", 13]],
    d.eleitores.map((x) => [x.nomeCompleto, x.telefone || "", x.bairro || "", x.cidade || "", GRAU[x.grauApoio] || "", nomeVoto(d.nossa, x.votos?.[d.nossa.cargo]), ...(d.outra ? [nomeVoto(d.outra, x.votos?.[d.outra.cargo])] : []), x.colaboradorNome || "", x.coordenadorNome || "", parseDate(x.criadoEm)]));
  pintar(v, 5, COR_GRAU);

  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${nomeArquivo(d)}.xlsx` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
