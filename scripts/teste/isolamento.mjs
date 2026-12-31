// Prova que uma campanha não lê nada da outra e que cada cargo só lê o seu, nos cenários de Garanhuns (banco SIMULADO).
import { readFileSync } from "node:fs";
const senha = readFileSync("acessos-simulado.txt", "utf8").match(/Senha de todos: (\S+)/)[1];
const REST = "http://127.0.0.1:8080/v1/projects/demo-eleitores/databases/(default)/documents";
const entrar = async (l) => (await (await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: `${l}@email.com`, password: senha, returnSecureToken: true }) })).json());
const ler = async (tok, col, campo, valor) => {
  const r = await fetch(`${REST}:runQuery`, { method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: "EQUAL", value: { stringValue: valor } } } } }) });
  return r.ok ? (await r.json()).filter((x) => x.document).length : "bloqueado";
};
let falhas = 0; const caso = (n, ok, x) => { if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${n} → ${x}`); };
for (const [s, o] of [["prefeito", "vereador"], ["vereador", "prefeito"]]) for (const l of [s, `chefe.${s}`, `assessor1.${s}`, `coord1.${s}`, `militante1.${s}`]) {
  const { idToken: t, localId } = await entrar(l);
  for (const c of ["eleitores", "usuarios", "determinacoes"]) { const r = await ler(t, c, "campanhaId", `garanhuns-${o}`); caso(`${l} não lê ${c} da outra campanha`, r === "bloqueado", r); }
  const tudo = await ler(t, "eleitores", "campanhaId", `garanhuns-${s}`);
  const chefia = l === s || l.startsWith("chefe");
  caso(`${l} ${chefia ? "lê a campanha toda" : "não lê a campanha toda"}`, chefia ? tudo > 0 : tudo === "bloqueado", tudo);
  if (l.startsWith("militante")) caso(`${l} lê os próprios`, (await ler(t, "eleitores", "colaboradorId", localId)) > 0, "sim");
}
console.log(falhas ? `${falhas} falha(s).` : "Isolamento em ordem."); process.exit(falhas ? 1 : 0);
