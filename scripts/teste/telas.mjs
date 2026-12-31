// Entra como cada cargo (dados fictícios) e confere as telas no celular e no computador.
// Uso: com "npm run teste" aberto: node scripts/teste/telas.mjs <pasta-das-imagens> [cargo...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [pasta = "telas-teste", ...so] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const BASE = "http://localhost:3000";
const ROTAS = {
  vereador: ["dashboard", "pesquisa", "equipe", "notificacoes", "eleitores", "mapa-politico", "sala-situacao", "relatorios", "exportacoes", "missoes", "metas", "memoria-mandato"],
  executivo: ["dashboard", "equipe", "eleitores", "pesquisa", "solicitacoes", "assessores", "coordenadores", "colaboradores", "candidatos", "metas", "missoes", "relatorios", "exportacoes", "mapa-politico", "logs", "gabinete/camp1"],
  assessor1: ["dashboard", "equipe", "eleitores", "pesquisa", "solicitacoes", "coordenadores", "colaboradores", "candidatos", "metas", "missoes", "relatorios", "exportacoes"],
  coord1: ["dashboard", "equipe", "eleitores", "cadastro-rapido", "pesquisa", "colaboradores", "metas", "relatorios"],
  mil1: ["dashboard", "cadastro-rapido", "eleitores", "notificacoes", "metas"],
  admin: ["dashboard", "campanhas", "admins", "eleitores", "assessores", "coordenadores", "colaboradores", "relatorios", "metas", "logs", "configuracoes", "gabinete/camp1"],
};
const navegador = await chromium.launch();
let problemas = 0;
await Promise.all(Object.entries(ROTAS).filter(([c]) => !so.length || so.includes(c)).map(async ([conta, rotas]) => {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  const p = await ctx.newPage();
  let erros = [];
  p.on("console", (m) => m.type() === "error" && erros.push(m.text().slice(0, 220)));
  p.on("pageerror", (e) => erros.push("QUEBROU: " + e.message.slice(0, 220)));
  await p.goto(`${BASE}/login`, { timeout: 60000 });
  await p.fill('input[type="email"]', `${conta}@teste.local`);
  await p.fill('input[type="password"]', "teste123");
  await p.click('button[type="submit"]');
  await p.waitForURL((u) => !u.pathname.includes("login"), { timeout: 60000 });
  for (const r of rotas) {
    erros = [];
    await p.goto(`${BASE}/${r}`, { timeout: 60000 });
    await p.waitForTimeout(3500);
    const m = await p.evaluate(() => ({ alt: document.documentElement.scrollHeight, larg: document.documentElement.scrollWidth, onde: location.pathname,
      vaza: [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest(".overflow-x-auto")).length }));
    await p.screenshot({ path: `${pasta}/${conta}-${r.replace("/", "-")}.png`, fullPage: true });
    const ok = !erros.length && m.onde === `/${r}` && !m.vaza;
    if (!ok) problemas++;
    console.log(`${ok ? "ok   " : "VER  "} ${conta} /${r} · ${(m.alt / 844).toFixed(1)} telas${m.onde !== `/${r}` ? ` · foi para ${m.onde}` : ""}${m.vaza ? ` · ${m.vaza} itens passam da largura` : ""}${erros.length ? "\n        " + [...new Set(erros)].join("\n        ") : ""}`);
  }
  await p.setViewportSize({ width: 1366, height: 800 });
  await p.goto(`${BASE}/dashboard`); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${pasta}/${conta}-computador.png` });
  await ctx.close();
}));
await navegador.close();
console.log(problemas ? `${problemas} tela(s) para olhar.` : "Todas as telas em ordem.");
