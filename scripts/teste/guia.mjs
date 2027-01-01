// Percorre o "Me explique esta tela" em cada cargo, no banco SIMULADO.
// SUSPENSO em 01/2027: o botão "Me explique esta tela" saiu dos painéis. Para religar, recoloque <Guia roteiro="..." /> neles.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const pasta = process.argv[2] || "telas-guia"; mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] }); let falhas = 0;
const caso = (n, ok, x = "") => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n}${x !== "" ? ` → ${x}` : ""}`); };
async function cargo(conta, minimo) {
  const p = await (await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage(); p.setDefaultTimeout(25000);
  const tocados = []; p.on("request", (r) => r.url().includes("/guia/") && tocados.push(r.url().match(/guia\/([^.]+)/)[1]));
  p.on("pageerror", (e) => caso(`${conta}: erro na tela`, false, e.message.slice(0, 150)));
  await p.goto("http://localhost:3000/login"); await p.fill('input[type="email"]', `${conta}@teste.local`); await p.fill('input[type="password"]', "teste123"); await p.click('button[type="submit"]');
  await p.getByRole("button", { name: "Me explique esta tela" }).click();
  const d = p.getByRole("dialog", { name: "Explicação da tela" }); await d.waitFor();
  let passos = 0, cobertos = []; const vistos = new Set();
  while (await d.isVisible() && passos < 15) {
    passos++; const t = await d.locator("p").innerText(); if (vistos.has(t)) caso(`${conta}: fala repetida`, false, t); vistos.add(t);
    await p.waitForTimeout(700);
    const v = await p.evaluate(() => { const e = [...document.querySelectorAll("[data-guia]")].find((x) => x.style.outline); if (!e) return null; const a = e.getBoundingClientRect(), b = document.querySelector('[aria-label="Explicação da tela"]').getBoundingClientRect(); return { quadro: e.dataset.guia, visivel: Math.min(a.bottom, b.top) - Math.max(a.top, 0), alto: a.height }; });
    if (v && v.visivel < Math.min(v.alto, 110)) cobertos.push(`${v.quadro} ${Math.round(v.visivel)}/${Math.round(v.alto)}`);
    if (passos === 2) { await p.screenshot({ path: `${pasta}/${conta}.png` }); await d.getByRole("button", { name: "Pausar" }).click(); await d.getByRole("button", { name: "Continuar" }).click(); }
    await d.getByRole("button", { name: "Próximo" }).click(); await p.waitForTimeout(80);
  }
  caso(`${conta}: explica e termina`, passos >= minimo && !(await d.isVisible()), `${passos} falas`);
  caso(`${conta}: o quadro explicado aparece`, !cobertos.length, cobertos.join(", "));
  caso(`${conta}: nada fica marcado no fim`, await p.evaluate(() => ![...document.querySelectorAll("[data-guia]")].some((x) => x.style.outline)));
  // Sozinho, sem tocar em nada: o áudio acaba e passa para a próxima
  await p.getByRole("button", { name: "Me explique esta tela" }).click(); const t1 = await d.locator("p").innerText();
  const andou = await p.waitForFunction((t) => { const e = document.querySelector('[aria-label="Explicação da tela"] p'); return e && e.innerText !== t; }, t1, { timeout: 12000 }).then(() => true, () => false);
  caso(`${conta}: avança sozinho`, andou, tocados.length ? "com áudio" : "só legenda");
  await d.getByRole("button", { name: "Encerrar" }).click(); caso(`${conta}: encerra`, !(await d.isVisible()));
}
await Promise.all([cargo("vereador", 8), cargo("executivo", 7), cargo("coord1", 6), cargo("mil1", 4)]);
await nav.close(); console.log(falhas ? `${falhas} falha(s).` : "Guia em ordem."); process.exit(falhas ? 1 : 0);
