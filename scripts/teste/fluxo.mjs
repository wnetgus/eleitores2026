// Fluxo real entre cargos, com banco SIMULADO: coordenador pede, assessor aprova,
// militante entra e cadastra, vereador vê na hora.
// Uso: node scripts/teste/fluxo.mjs [--sem-internet]   (BASE=http://... para outro endereço)
import { chromium } from "playwright";
const BASE = process.env.BASE || "http://localhost:3000";
const semInternet = process.argv.includes("--sem-internet");
const nav = await chromium.launch();
let falhas = 0;
const caso = (n, ok, x = "") => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}${x !== "" ? ` → ${x}` : ""}`); };
const abrir = async (email, senha = "teste123", sw = "block") => {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: sw });
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => caso(`erro na tela de ${email}`, false, e.message.slice(0, 160)));
  await p.goto(`${BASE}/login`);
  await p.fill('input[type="email"]', email); await p.fill('input[type="password"]', senha);
  await p.click('button[type="submit"]');
  await p.waitForURL((u) => !u.pathname.includes("login"));
  return p;
};
const total = async (p) => Number((await p.locator("main").innerText()).match(/Eleitores cadastrados\s+([\d.]+)/)?.[1].replace(".", "") ?? NaN);
const esperar = async (fn, ms = 12000) => { const f = Date.now() + ms; let v; while (Date.now() < f) { v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 250)); } return v; };
const preencher = async (p, nome, fone) => {
  await p.fill("#nome", nome); await p.fill("#fone", fone); await p.fill("#bairro", "Centro");
  const sab = p.getByRole("button", { name: /Forte/ }).first(); await sab.click();
  await p.getByTestId("check-lgpd").check();
  await p.getByTestId("btn-salvar-eleitor").click();
};
const s = String(Date.now()).slice(-8);

const ver = await abrir("vereador@teste.local");
await ver.goto(`${BASE}/dashboard`);
await esperar(async () => (await total(ver)) > 0);
const antes = await total(ver);

if (!semInternet) {
  const nome = `Novato ${s}`, email = `novato${s}@teste.local`;
  const [co, as] = await Promise.all([abrir("coord1@teste.local"), abrir("assessor1@teste.local")]);
  await co.goto(`${BASE}/equipe?novo=colaborador`);
  await co.getByLabel("Nome completo *").fill(nome);
  await co.getByLabel("E-mail de acesso").fill(email);
  await co.getByRole("button", { name: "Pedir aprovação" }).click();
  await co.waitForTimeout(2500);
  await as.goto(`${BASE}/solicitacoes`);
  const cartao = as.getByText(nome).first(); await cartao.waitFor();
  caso("assessor recebe o pedido do coordenador", true);
  await as.getByRole("button", { name: /Aprovar/ }).last().click();
  const senha = (await as.getByTestId("senha-criada").innerText()).trim();
  caso("aprovação mostra a senha para enviar", senha.length >= 6);
  const mi = await abrir(email, senha);
  await mi.goto(`${BASE}/cadastro-rapido`);
  await preencher(mi, `Eleitor Fluxo ${s}`, `(81) 9${s.slice(0, 4)}-${s.slice(4)}`);
  await mi.getByTestId("feedback-salvo-eleitor").waitFor();
  caso("militante novo entra e cadastra", true, await mi.getByTestId("feedback-salvo-eleitor").innerText().catch(() => ""));
  caso("vereador vê na hora, sem recarregar", await esperar(async () => (await total(ver)) === antes + 1), `${antes} → ${await total(ver)}`);
  await mi.waitForTimeout(2600);
  await preencher(mi, `Repetido ${s}`, `(81) 9${s.slice(0, 4)}-${s.slice(4)}`);
  caso("avisa pessoa repetida", await mi.getByText("já está cadastrada").waitFor().then(() => true, () => false));
  await mi.goto(`${BASE}/eleitores`);
  await mi.getByText(`Eleitor Fluxo ${s}`).first().waitFor();
  const lista = await mi.locator("main").innerText();
  caso("militante só vê o próprio cadastro", !/Antônio Santos 1\b/.test(lista));
  await co.goto(`${BASE}/equipe`);
  caso("coordenador vê o militante novo na equipe", await co.getByText(nome).first().waitFor().then(() => true, () => false));
} else {
  const p = await abrir("mil1@teste.local", "teste123", "allow");
  await p.goto(`${BASE}/dashboard`);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForTimeout(5000);
  await p.context().setOffline(true);
  await p.goto(`${BASE}/cadastro-rapido`).catch(() => {});
  const abriu = await p.locator("#nome").waitFor({ timeout: 15000 }).then(() => true, () => false);
  caso("sem internet, a tela de cadastro abre (nunca visitada)", abriu, abriu ? "" : (await p.locator("body").innerText()).slice(0, 150));
  if (abriu) {
    for (let i = 1; i <= 3; i++) {
      await preencher(p, `Sem Internet ${s}-${i}`, `(81) 9${s.slice(0, 4)}-${s.slice(5)}${i}`);
      await p.getByTestId("feedback-salvo-eleitor").waitFor();
      if (i === 1) caso("sem internet, salva no aparelho", /aparelho/.test(await p.getByTestId("feedback-salvo-eleitor").innerText()));
      await p.waitForTimeout(2700);
    }
    await p.reload().catch(() => {});
    await p.locator("#nome").waitFor();
    caso("fechou e abriu de novo: os 3 continuam guardados", await p.getByText("3 salvos no aparelho").waitFor().then(() => true, () => false));
    caso("vereador ainda não recebeu", (await total(ver)) === antes);
    await p.context().setOffline(false);
    caso("voltou a internet: os 3 chegam sozinhos ao vereador", await esperar(async () => (await total(ver)) === antes + 3, 40000), `${antes} → ${await total(ver)}`);
    await p.waitForTimeout(3000);
    caso("nenhum chegou duplicado", (await total(ver)) === antes + 3);
  }
}
await nav.close();
console.log(falhas ? `${falhas} falha(s).` : "Fluxo em ordem.");
process.exit(falhas ? 1 : 0);
