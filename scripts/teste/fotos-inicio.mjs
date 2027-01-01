// Fotografa as telas reais (dados FICTÍCIOS, banco SIMULADO) para a página inicial → src/assets/inicio/*.png
// Uso: com "npm run teste" aberto e o cenário de Garanhuns criado: node scripts/teste/fotos-inicio.mjs
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Só no banco simulado");
initializeApp({ projectId: "demo-eleitores" });
for (const d of (await getFirestore().collection("candidatos").get()).docs) await d.ref.update({ partido: "" }); // página pública: sem partidos
const pasta = "src/assets/inicio"; mkdirSync(pasta, { recursive: true });
const senha = readFileSync("acessos-simulado.txt", "utf8").match(/Senha de todos: (\S+)/)[1], B = "http://localhost:3000";
const so = process.argv[2];
const nav = await chromium.launch();
async function conta(login, telas) {
  if (so && !telas.some((t) => so.split(",").includes(t[1]))) return;
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: "block" }); const p = await ctx.newPage(); p.setDefaultTimeout(40000);
  await p.goto(`${B}/login`); await p.fill("input[type=email]", `${login}@email.com`); await p.fill("input[type=password]", senha); await p.click("button[type=submit]"); await p.waitForURL((u) => !u.pathname.includes("login"));
  for (const [rota, nome, w, h, antes] of telas.filter((t) => !so || so.split(",").includes(t[1]))) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(`${B}/${rota}`); await p.locator("main h1").first().waitFor(); await p.waitForTimeout(2500);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}::-webkit-scrollbar{display:none}" });
    if (nome === "folha") await p.addStyleTag({ content: "nav,.fixed{display:none!important}" });
    await p.mouse.move(w - 1, h - 1); if (antes) await antes(p); await p.waitForTimeout(500);
    await (nome === "folha" ? p.getByTestId("folha").first() : p).screenshot({ path: `${pasta}/${nome}.png` }); console.log(nome);
  }
  await ctx.close();
}
await conta("prefeito", [["dashboard", "painel-pc", 1440, 900], ["bairros", "bairros-pc", 1200, 900], ["dashboard", "painel-cel", 390, 844], ["bairros", "bairros-cel", 390, 844], ["relatorios", "folha", 700, 900]]);
await conta("assessor1.prefeito", [["equipe", "assessor-cel", 390, 844, (p) => p.locator("main button[aria-expanded]").first().click().catch(() => {})]]);
await conta("coord1.prefeito", [["dashboard", "coordenador-cel", 390, 844, (p) => p.evaluate(() => scrollTo(0, 560))]]);
await conta("militante1.prefeito", [["dashboard", "militante-cel", 390, 844], ["cadastro-rapido", "cadastro-cel", 390, 844, async (p) => { await p.locator("input").first().fill("Joana Batista"); await p.getByRole("button", { name: /Helena Prado/ }).first().click(); }]]);
await nav.close(); process.exit(0);
