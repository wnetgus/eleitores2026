// Mostra só quantidades do que existe no banco. Não altera nada nem exibe dados pessoais.
// Uso: node --env-file=.env.local scripts/cenario/ver.mjs
import { conectar } from "./conexao.mjs";
const { auth, db, onde } = conectar();
console.log("banco:", onde);
for (const c of await db.listCollections()) console.log(c.id.padEnd(22), (await c.count().get()).data().count);
const cargos = {};
(await db.collection("usuarios").select("role").get()).forEach((d) => { const r = d.get("role") || "sem cargo"; cargos[r] = (cargos[r] || 0) + 1; });
console.log("contas por cargo:", cargos);
let n = 0, t; do { const p = await auth.listUsers(1000, t); n += p.users.length; t = p.pageToken; } while (t);
console.log("logins:", n);
process.exit(0);
