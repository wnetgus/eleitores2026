// Prova da página inicial: menu do celular legível, links, cargos, larguras e entrada. Uso: node scripts/teste/inicio.mjs [endereço]
import { chromium } from "playwright";
const B = process.argv[2] || "http://localhost:3000", nav = await chromium.launch(); let falhas = 0;
const caso = (n, ok, x = "") => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}${x !== "" ? ` → ${x}` : ""}`); };
const abrir = async (w, h) => { const p = await (await nav.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" })).newPage(); p.setDefaultTimeout(15000); p.on("pageerror", (e) => caso("erro na página", false, e.message.slice(0, 150))); p.on("console", (m) => m.type() === "error" && caso("aviso na página", false, m.text().slice(0, 150))); await p.goto(B); return p; };
for (const w of [320, 360, 390, 768, 1024, 1366]) { const p = await abrir(w, 800); const m = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length); caso(`largura ${w}: nada passa da tela`, !m, m || ""); await p.close(); }
const p = await abrir(390, 844);
await p.getByRole("button", { name: "Abrir menu" }).click(); const menu = p.locator("#menu-celular");
const c = await menu.evaluate((e) => { const r = e.getBoundingClientRect(); return { fundo: getComputedStyle(e).backgroundColor, fim: Math.round(r.bottom), topo: document.elementFromPoint(195, 700)?.closest("#menu-celular") !== null }; });
caso("menu cobre a tela com fundo sólido", !/, 0(\.\d+)?\)$/.test(c.fundo) && c.fim >= 843 && c.topo, `${c.fundo}, até ${c.fim}`);
await p.keyboard.press("Escape"); caso("menu fecha com Esc", !(await menu.isVisible()));
for (const [n, id] of [["Bairros", "bairros"], ["Relatórios", "relatorios"], ["Contato", "contato"]]) { await p.getByRole("button", { name: "Abrir menu" }).click(); await menu.getByRole("link", { name: n }).click(); await p.waitForTimeout(1500); const y = await p.locator(`#${id}`).evaluate((e) => Math.round(e.getBoundingClientRect().top)); caso(`menu leva a ${n} e fecha`, !(await menu.isVisible()) && y > -5 && y < 420, `topo em ${y}`); }
for (const n of ["Prefeito ou vereador", "Assessor", "Coordenador", "Militante"]) { await p.getByRole("button", { name: new RegExp(`^${n}`) }).click(); caso(`cargo ${n} mostra a tela`, await p.locator("#equipe img:visible").first().getAttribute("alt").then((a) => a.toLowerCase().includes(n.toLowerCase()))); }
for (let y = 0; y < 7000; y += 400) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y); await p.waitForTimeout(80); } await p.waitForTimeout(800);
caso("todas as fotos carregam", await p.evaluate(() => [...document.images].filter((i) => i.offsetParent).every((i) => i.complete && i.naturalWidth)));
await p.getByRole("button", { name: "Abrir menu" }).click(); await menu.getByRole("link", { name: "Entrar na plataforma" }).click(); await p.waitForURL("**/login"); caso("botão Entrar abre o login", true);
await nav.close(); console.log(falhas ? `${falhas} falha(s).` : "Página inicial em ordem."); process.exit(falhas ? 1 : 0);
