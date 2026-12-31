// Só leitura: confirma se o banco tem apenas o cenário antigo de teste. Não exibe dados pessoais.
import { conectar } from "./conexao.mjs";
const { auth, db, onde } = conectar(); console.log("banco:", onde);
const us = (await db.collection("usuarios").get()).docs, es = (await db.collection("eleitores").get()).docs, cs = (await db.collection("campanhas").get()).docs;
console.log("campanhas:", cs.map((c) => c.id));
const teste = /@(mail\.com|teste\.com|teste\.local|eleitores2026\.vercel\.app)$/i;
const fora = us.filter((d) => !teste.test(d.get("email") || ""));
console.log("contas com e-mail que não é de teste:", fora.map((d) => d.get("role")));
const dia = (d) => { const v = d.get("criadoEm"); return (v?.toDate?.() || new Date(v || 0)).toISOString().slice(0, 10); };
const conta = (l, f) => l.reduce((m, d) => { const k = f(d); m[k] = (m[k] || 0) + 1; return m; }, {});
console.log("eleitores por campanha:", conta(es, (d) => d.get("campanhaId") || d.get("gabineteId") || "sem"));
console.log("eleitores pelos dias mais recentes:", Object.entries(conta(es, dia)).sort().slice(-6));
console.log("contas pelos dias mais recentes:", Object.entries(conta(us, dia)).sort().slice(-5));
console.log("eleitores fora do script de teste:", conta(es, (d) => String(d.get("_seed") ?? d.get("seed") ?? d.get("seedId") ?? d.get("cenario") ?? "sem marca")));
let subs = 0; for (const d of [...cs, ...us.slice(0, 40)]) subs += (await d.ref.listCollections()).length; console.log("subcoleções:", subs);
const ids = new Set(us.map((d) => d.id)); let sem = 0, t; do { const p = await auth.listUsers(1000, t); sem += p.users.filter((u) => !ids.has(u.uid)).length; t = p.pageToken; } while (t);
console.log("logins sem perfil:", sem); process.exit(0);
