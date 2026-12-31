// Militante cadastra SEM internet e o cadastro sobe sozinho quando ela volta (banco SIMULADO, contas de "npm run teste").
import { chromium } from "playwright";
const nav = await chromium.launch(), B = "http://localhost:3000"; let falhas = 0;
const caso = (n, ok) => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}`); };
const entrar = async (c) => { const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.setDefaultTimeout(20000); await p.goto(`${B}/login`); await p.fill("input[type=email]", `${c}@teste.local`); await p.fill("input[type=password]", "teste123"); await p.click("button[type=submit]"); await p.locator("main").waitFor(); return { ctx, p }; };
const { ctx, p } = await entrar("mil1"), nome = `Teste Sem Internet ${Date.now() % 10000}`;
await p.goto(`${B}/cadastro-rapido`); await p.getByRole("button", { name: "Indeciso", exact: false }).first().waitFor(); await p.waitForTimeout(2500);
await ctx.setOffline(true);
await p.locator("input").first().fill(nome);
if (!(await p.getByLabel(/Bairro/).first().inputValue().catch(() => "x"))) await p.getByLabel(/Bairro/).first().fill("Centro");
for (const r of await p.getByRole("button", { name: "Não quis dizer" }).all()) await r.click();
await p.getByRole("button", { name: /^Indeciso/ }).last().click(); await p.locator("input[type=checkbox]").last().check();
await p.getByRole("button", { name: /Salvar/ }).last().click();
caso("sem internet: salva no aparelho", await p.getByText(/Salvo/).first().waitFor({ timeout: 8000 }).then(() => true, () => false));
const co = await entrar("coord1"); await co.p.goto(`${B}/eleitores`); await co.p.waitForTimeout(2500);
caso("ainda não chegou ao coordenador", !(await co.p.getByText(nome).count()));
await ctx.setOffline(false);
caso("voltou a internet: chega sozinho ao coordenador", await co.p.getByText(nome).first().waitFor({ timeout: 25000 }).then(() => true, () => false));
await nav.close(); process.exit(falhas ? 1 : 0);
