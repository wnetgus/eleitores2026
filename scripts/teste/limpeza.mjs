// Prova do "Apagar tudo" no banco SIMULADO. Depois rode o semear.mjs para repor os dados.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const nav = await chromium.launch();
const p = await (await nav.newContext({ serviceWorkers: "block", acceptDownloads: true })).newPage();
p.setDefaultTimeout(20000);
await p.goto("http://localhost:3000/login");
await p.fill('input[type="email"]', "admin@teste.local"); await p.fill('input[type="password"]', "teste123");
await p.click('button[type="submit"]'); await p.waitForURL((u) => !u.pathname.includes("login"));
await p.goto("http://localhost:3000/configuracoes");
const [arq] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Baixar agora" }).click()]);
const copia = readFileSync(await arq.path(), "utf8");
console.log("cópia baixada:", arq.suggestedFilename(), Math.round(copia.length / 1024) + " KB, colecoes:", Object.keys(JSON.parse(copia)).join(", "));
await p.getByRole("button", { name: /^Apagar tudo/ }).click();
await p.getByRole("button", { name: "Continuar" }).click();
const fim = p.getByRole("button", { name: "Apagar tudo para sempre" });
console.log("travado antes de digitar APAGAR:", await fim.isDisabled());
await p.getByLabel("Digite APAGAR para confirmar").fill("APAGAR");
await fim.click();
const ok = await p.getByText("Dados apagados").waitFor({ timeout: 60000 }).then(() => true, () => false);
console.log("terminou:", ok, ok ? "" : (await p.locator("body").innerText()).slice(-300));
await nav.close();
const dono = { headers: { Authorization: "Bearer owner" } };
const base = "http://127.0.0.1:8080/v1/projects/demo-eleitores/databases/(default)/documents";
for (const c of ["eleitores", "candidatos", "atividades", "metas", "missoes", "determinacoes", "campanhas", "usuarios", "notificacoes"]) {
  const r = await (await fetch(`${base}/${c}?pageSize=300`, dono)).json();
  console.log(c.padEnd(14), (r.documents || []).length);
}
const contas = await (await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-eleitores/accounts:query", { method: "POST", headers: { ...dono.headers, "Content-Type": "application/json" }, body: "{}" })).json();
console.log("logins que sobraram:", (contas.userInfo || []).map((u) => u.email).join(", "));
