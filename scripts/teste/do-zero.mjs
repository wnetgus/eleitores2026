// Campanha do zero, com banco SIMULADO e vazio (rode depois do limpeza.mjs):
// administrador cria, assessor monta a equipe, militante cadastra, vereador vê.
import { chromium } from "playwright";
const [pasta = "."] = process.argv.slice(2);
const BASE = "http://localhost:3000", nav = await chromium.launch(), s = String(Date.now()).slice(-6);
let falhas = 0;
const caso = (n, ok, x = "") => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}${x !== "" ? ` → ${x}` : ""}`); };
const abrir = async (usuario, senha) => {
  const p = await (await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => caso(`erro na tela de ${usuario}`, false, e.message.slice(0, 200)));
  p.on("console", (m) => m.type() === "error" && caso(`aviso na tela de ${usuario}`, false, m.text().slice(0, 200)));
  await p.goto(`${BASE}/login`);
  await p.fill('input[type="email"]', usuario); await p.fill('input[type="password"]', senha);
  await p.click('button[type="submit"]'); await p.waitForURL((u) => !u.pathname.includes("login"));
  return p;
};
const acesso = async (p) => {
  const senha = (await p.getByTestId("senha-criada").innerText()).trim(), usuario = (await p.getByTestId("usuario-criado").innerText()).trim();
  await p.getByRole("dialog").or(p.locator(".fixed.inset-0")).locator("button").first().click();
  return { usuario, senha };
};
const adm = await abrir("admin@teste.local", "teste123");
await adm.goto(`${BASE}/campanhas`);
await adm.getByRole("button", { name: /Novo Gabinete/ }).click();
await adm.getByLabel("Cargo *").selectOption("vereador");
await adm.getByLabel("Nome do político *").fill(`Zeca Zero${s}`);
await adm.getByLabel("Estado *").selectOption("PE");
await adm.getByLabel("Cidade *").selectOption("Caruaru");
await adm.getByLabel("Meta de votos").fill("3000");
await adm.getByLabel("Nome do assessor principal *").fill(`Lia Chefe${s}`);
await adm.getByRole("button", { name: "Criar Gabinete" }).click();
const ver = await acesso(adm); await adm.waitForTimeout(300); const ae = await acesso(adm);
caso("administrador cria a campanha com 6 campos", !!ver.senha && ver.usuario !== ae.usuario, `${ver.usuario} / ${ae.usuario}`);

const pv = await abrir(ver.usuario, ver.senha), pa = await abrir(ae.usuario, ae.senha);
await pa.goto(`${BASE}/dashboard`);
await pa.getByText("Comece por aqui").waitFor();
await pa.screenshot({ path: `${pasta}/zero-assessor.png`, fullPage: true });
await pa.getByText("Adicionar o primeiro coordenador").click();
const somar = async (p, funcao, nome, extra = async () => {}) => {
  await p.goto(`${BASE}/equipe?novo=${funcao}`);
  await p.getByLabel("Nome completo *").fill(nome); await extra();
  await p.screenshot({ path: `${pasta}/zero-${funcao}.png` });
  await p.getByRole("button", { name: "Adicionar", exact: true }).click();
  return acesso(p);
};
const co = await somar(pa, "coordenador", `Caio Bairro${s}`, () => pa.getByLabel("Bairro").fill("Salgado"));
caso("assessor adiciona coordenador", !!co.senha);
const mi = await somar(pa, "colaborador", `Mila Rua${s}`);
caso("assessor adiciona militante (coordenador já escolhido)", !!mi.senha);
const reg = await somar(pa, "assessor", `Rui Regional${s}`);
const pr = await abrir(reg.usuario, reg.senha);
const co2 = await somar(pr, "coordenador", `Bia Regional${s}`);
caso("assessor regional monta a própria equipe", !!co2.senha);

const pc = await abrir(co.usuario, co.senha);
await pc.goto(`${BASE}/equipe`);
caso("coordenador vê o militante dele", await pc.getByText(`Mila Rua${s}`).waitFor().then(() => true, () => false));
caso("e não vê a equipe do outro", !(await pc.locator("main").innerText()).includes("Bia"));
const pm = await abrir(mi.usuario, mi.senha);
await pm.goto(`${BASE}/cadastro-rapido`);
await pm.waitForTimeout(1500);
caso("bairro já vem preenchido", (await pm.inputValue("#bairro")) === "Salgado", await pm.inputValue("#bairro"));
await pm.fill("#nome", `Eleitor Um${s}`);
await pm.getByRole("button", { name: new RegExp(`Zeca Zero${s}`) }).click();
await pm.getByRole("button", { name: /Forte/ }).first().click();
await pm.getByTestId("check-lgpd").check();
await pm.getByTestId("btn-salvar-eleitor").click();
await pm.getByTestId("feedback-salvo-eleitor").waitFor();
await pv.goto(`${BASE}/dashboard`);
await pv.getByText("Eleitores cadastrados").waitFor();
const t = await pv.locator("main").innerText();
caso("vereador vê o cadastro e o voto dele", /cadastrados\s+1\b/.test(t) && /Zeca Zero\d+[\s\S]*100%/.test(t));
await pv.screenshot({ path: `${pasta}/zero-vereador.png`, fullPage: true });
await nav.close();
console.log(falhas ? `${falhas} falha(s).` : "Do zero à rua: em ordem.");
