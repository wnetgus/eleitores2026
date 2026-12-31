// Percorre os dois cenários de Garanhuns no banco SIMULADO: hierarquia, mensagens rápidas, respostas, pedidos e aprovação.
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
const [pasta = "telas-garanhuns"] = process.argv.slice(2); mkdirSync(pasta, { recursive: true });
const BASE = "http://localhost:3000", senha = readFileSync("acessos-simulado.txt", "utf8").match(/Senha de todos: (\S+)/)[1];
const nav = await chromium.launch(); let falhas = 0;
const caso = (n, ok, x = "") => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}${x !== "" ? ` → ${x}` : ""}`); };
const ha = (l, ms = 10000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);
const abrir = async (login) => {
  const p = await (await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => caso(`erro na tela de ${login}`, false, e.message.slice(0, 180)));
  p.on("console", (m) => m.type() === "error" && caso(`aviso na tela de ${login}`, false, m.text().slice(0, 180)));
  await p.goto(`${BASE}/login`); await p.fill('input[type="email"]', `${login}@email.com`); await p.fill('input[type="password"]', senha);
  await p.click('button[type="submit"]'); await p.waitForURL((u) => !u.pathname.includes("login"));
  await p.locator("main").waitFor(); await p.locator("main").getByText(/cadastr(ados|ou)/).first().waitFor(); await p.waitForTimeout(1500);
  return p;
};
const mandar = async (p, para, texto) => {
  await p.goto(`${BASE}/equipe?mensagem=1`);
  const d = p.getByRole("dialog"); await d.waitFor();
  const v = await d.getByLabel("Para quem").locator("option").filter({ hasText: para }).first().getAttribute("value");
  await d.getByLabel("Para quem").selectOption(v);
  await d.getByRole("button", { name: texto }).click();
  await p.screenshot({ path: `${pasta}/mensagem.png` });
  await d.getByRole("button", { name: /^Enviar/ }).click();
  return ha(p.getByText(/Enviada para|Mensagem enviada/));
};
async function campanha(s, cabecaNome, outroNome, c1, mil1, mil1Nome, pendente) {
  const [cab, chefe, ass, co, mi] = await Promise.all([s, `chefe.${s}`, `assessor1.${s}`, `coord1.${s}`, `militante1.${s}`].map(abrir));
  const t = async (p) => p.locator("main").innerText();
  await cab.screenshot({ path: `${pasta}/${s}.png`, fullPage: true });
  const tc = await t(cab);
  caso(`${s}: painel da própria campanha`, tc.includes(cabecaNome.split(" ")[0]) && tc.includes(`Campanha ${cabecaNome}`) && !tc.includes(`Campanha ${outroNome}`), tc.match(/cadastrados\s+(\d+)/)?.[1] + " eleitores");
  const num = async (p) => Number((await t(p)).match(/cadastr(?:ados|ou)\s+([\d.]+)/)?.[1]);
  const v = [await num(cab), await num(chefe), await num(ass), await num(co), await num(mi)];
  caso(`${s}: cada nível vê menos que o de cima`, v[0] === v[1] && v[1] >= v[2] && v[2] > v[3] && v[3] > v[4], v.join(" > "));

  caso(`${s}: coordenador manda mensagem rápida ao militante`, await mandar(co, mil1Nome, "Parabéns pelo trabalho"));
  caso(`${s}: aparece na tela do militante na hora`, await ha(mi.getByText(/Parabéns pelo trabalho/)));
  await mi.goto(`${BASE}/notificacoes`); await mi.getByRole("button", { name: "Recebido, pode deixar" }).first().waitFor();
  await mi.screenshot({ path: `${pasta}/avisos.png` });
  await mi.getByRole("button", { name: "Recebido, pode deixar" }).first().click();
  caso(`${s}: coordenador recebe a resposta na hora`, await ha(co.getByText(/Recebido, pode deixar/)));
  caso(`${s}: assessor principal fala com todos os parados`, await mandar(chefe, "Militantes parados", "Precisa de ajuda"));
  caso(`${s}: ${cabecaNome.split(" ")[0]} fala com os assessores`, await mandar(cab, "Meus assessores", "Me ligue quando puder"));
  caso(`${s}: assessor recebe`, await ha(ass.getByText(/Me ligue quando puder/)));

  await cab.goto(`${BASE}/dashboard`); await cab.getByTestId("btn-abrir-determinacao").click();
  await cab.getByRole("button", { name: "Me mandar um resumo" }).click(); await cab.getByTestId("btn-enviar-determinacao").click();
  await chefe.goto(`${BASE}/dashboard`);
  const card = chefe.getByTestId("card-determinacao").filter({ hasText: "Me mandar um resumo" });
  caso(`${s}: pedido chega ao assessor principal`, await ha(card));
  await card.getByRole("button", { name: "Está feito" }).click();
  await chefe.getByPlaceholder("Conte em uma frase").fill("Resumo enviado"); await chefe.getByRole("button", { name: "Concluir" }).click();
  caso(`${s}: quem pediu vê o resultado`, await ha(cab.getByText("Resumo enviado")));

  await ass.goto(`${BASE}/solicitacoes`); await ass.getByText(pendente).first().waitFor();
  await ass.getByRole("button", { name: /Aprovar/ }).last().click();
  caso(`${s}: militante novo aprovado com senha`, await ha(ass.getByTestId("senha-criada"), 25000));
}
// Uma campanha por vez (cinco janelas): as duas juntas pesam demais. Uso: ... garanhuns.mjs <pasta> [prefeito|vereador]
const so = process.argv[3];
for (const c of [
  ["prefeito", "Helena Prado", "Davi Sampaio", 0, 0, "Aline Torres", "Lia Marques"],
  ["vereador", "Davi Sampaio", "Helena Prado", 0, 0, "Igor Macedo", "Otto Freire"],
]) if (!so || so === c[0]) await campanha(...c);
await nav.close(); console.log(falhas ? `${falhas} falha(s).` : "Garanhuns em ordem."); process.exit(falhas ? 1 : 0);
