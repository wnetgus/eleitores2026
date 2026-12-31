// Fotografa todas as telas de cada cargo nos cenários de Garanhuns (banco SIMULADO) e baixa os relatórios.
// Uso: node scripts/teste/telas-garanhuns.mjs <pasta> [cargo...]
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
const [pasta = "telas-garanhuns", ...so] = process.argv.slice(2); mkdirSync(pasta, { recursive: true });
const BASE = "http://localhost:3000", senha = readFileSync("acessos-simulado.txt", "utf8").match(/Senha de todos: (\S+)/)[1];
const POL = ["dashboard", "pesquisa", "equipe", "notificacoes", "eleitores", "bairros", "metas", "pedidos", "relatorios"];
const ROTAS = {
  prefeito: POL, vereador: POL,
  "chefe.prefeito": [...POL, "solicitacoes", "assessores", "coordenadores", "colaboradores", "candidatos", "logs"],
  "assessor1.prefeito": [...POL, "solicitacoes", "coordenadores", "colaboradores", "candidatos"],
  "coord1.prefeito": ["dashboard", "equipe", "eleitores", "cadastro-rapido", "notificacoes", "pedidos", "pesquisa", "metas", "relatorios", "colaboradores"],
  "militante1.prefeito": ["dashboard", "cadastro-rapido", "eleitores", "notificacoes"],
};
const VELHAS = { "mapa-politico": "bairros", "sala-situacao": "bairros", missoes: "pedidos", "memoria-mandato": "pedidos", exportacoes: "relatorios" };
const nav = await chromium.launch(); let falhas = 0;
await Promise.all(Object.entries(ROTAS).filter(([c]) => !so.length || so.includes(c)).map(async ([conta, rotas]) => {
  const p = await (await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", acceptDownloads: true })).newPage(); p.setDefaultTimeout(40000);
  let erros = []; p.on("pageerror", (e) => erros.push(e.message.slice(0, 200))); p.on("console", (m) => m.type() === "error" && erros.push(m.text().slice(0, 200)));
  await p.goto(`${BASE}/login`); await p.fill('input[type="email"]', `${conta}@email.com`); await p.fill('input[type="password"]', senha); await p.click('button[type="submit"]'); await p.waitForURL((u) => !u.pathname.includes("login"));
  for (const r of rotas) {
    erros = []; await p.goto(`${BASE}/${r}`); await p.locator("main").getByRole("heading").first().waitFor({ timeout: 9000 }).catch(() => {}); await p.waitForTimeout(1500);
    if (!(await p.locator("main").count())) erros.push("SEM MENU");
    const m = await p.evaluate(() => ({ onde: location.pathname, vaza: [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest(".overflow-x-auto")).length, t: document.querySelector("main")?.innerText || "" }));
    await p.screenshot({ path: `${pasta}/${conta}-${r}.png`, fullPage: true });
    const palavras = [...new Set(m.t.match(/undefined|\bNaN\b|munic[ií]pio\w*|determina[çc]\w+|coaliz\w+/g) || [])];
    const ok = !erros.length && m.onde === `/${r}` && !m.vaza && !palavras.length; if (!ok) falhas++;
    console.log(`${ok ? "ok   " : "VER  "} ${conta} /${r}${m.onde !== `/${r}` ? ` foi para ${m.onde}` : ""}${m.vaza ? ` · ${m.vaza} passam da largura` : ""}${palavras.length ? ` · texto: ${palavras}` : ""}${erros.length ? ` · ${[...new Set(erros)].join(" | ")}` : ""}`);
  }
  if (rotas.includes("relatorios")) {
    await p.setViewportSize({ width: 1366, height: 850 }); await p.goto(`${BASE}/relatorios`); await p.getByTestId("folha").first().waitFor();
    for (const b of ["btn-exportar-pdf", "btn-exportar-xlsx"]) { const [d] = await Promise.all([p.waitForEvent("download"), p.getByTestId(b).click()]); await d.saveAs(`${pasta}/${conta}-${d.suggestedFilename()}`); await p.waitForTimeout(400); }
    for (const r of ["dashboard", "relatorios"]) { await p.goto(`${BASE}/${r}`); await p.waitForTimeout(2000); await p.screenshot({ path: `${pasta}/${conta}-${r}-computador.png` }); }
  }
  if (conta === "prefeito") for (const [v, n] of Object.entries(VELHAS)) { await p.goto(`${BASE}/${v}`); const ok = await p.waitForURL(`**/${n}`, { timeout: 15000 }).then(() => true, () => false); if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} endereço antigo /${v} → /${n}`); }
}));
await nav.close(); console.log(falhas ? `${falhas} para olhar.` : "Todas as telas em ordem."); process.exit(falhas ? 1 : 0);
