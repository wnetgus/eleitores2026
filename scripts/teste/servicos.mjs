// Prova dos serviços do servidor por cargo, com banco SIMULADO.
// Uso: com "npm run teste" aberto: node scripts/teste/servicos.mjs
const BASE = process.env.BASE || "http://localhost:3000";
const senha = "teste123";
const entrar = async (email, password = senha) => {
  const r = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
  return (await r.json()).idToken;
};
const contas = ["admin", "master", "vereador", "executivo", "assessor1", "assessor2", "coord1", "mil1"];
const tk = Object.fromEntries(await Promise.all(contas.map(async (c) => [c, await entrar(`${c}@teste.local`)])));
let vez = 0; // cada chamada simula um aparelho diferente, para o limite por minuto não mascarar o resultado
const chamar = async (quem, rota, corpo, method = "POST") => {
  const r = await fetch(BASE + rota, { method, headers: { "Content-Type": "application/json", "x-forwarded-for": `10.${Date.now() % 200}.0.${++vez}`, ...(tk[quem] ? { Authorization: `Bearer ${tk[quem]}` } : {}) }, body: method === "DELETE" ? undefined : JSON.stringify(corpo ?? {}) });
  const tipo = r.headers.get("content-type") || "";
  return { status: r.status, json: tipo.includes("json") ? await r.json().catch(() => null) : null, bytes: r };
};
let falhas = 0, total = 0;
const caso = (nome, ok, extra = "") => { total++; if (!ok) falhas++; console.log(`${ok ? "ok   " : "FALHA"} ${nome}${extra !== "" ? ` → ${extra}` : ""}`); };
const nega = (s) => s === 401 || s === 403;

const s = Date.now();
const pessoa = (role, extra = {}) => ({ email: `t${s}-${Math.random().toString(36).slice(2, 7)}@teste.local`, password: senha, dados: { nome: "Pessoa Teste", role, campanhaId: "camp1", ...extra } });
const criar = async (nome, quem, corpo, permite) => {
  const r = await chamar(quem, "/api/admin/create-user", corpo);
  caso(`criar: ${nome}`, permite ? r.status < 300 : nega(r.status), `${r.status} ${r.json?.error || ""}`);
  return r.json?.uid;
};
await criar("sem login não cria", "ninguem", pessoa("colaborador"), false);
await criar("militante não cria", "mil1", pessoa("colaborador", { coordenadorId: "coord1" }), false);
await criar("vereador não cria administrador", "vereador", pessoa("super_admin"), false);
await criar("assessor não cria administrador", "assessor1", pessoa("admin_master"), false);
await criar("assessor não cria outro assessor", "assessor1", pessoa("assessor"), false);
await criar("assessor não põe gente na equipe de outro", "assessor1", pessoa("colaborador", { coordenadorId: "coord3" }), false);
const novoMil = await criar("assessor cria militante da equipe dele", "assessor1", pessoa("colaborador", { coordenadorId: "coord1" }), true);
const novoCoord = await criar("executivo cria coordenador", "executivo", pessoa("coordenador", { assessorId: "assessor1" }), true);

const apagar = async (nome, quem, uid, permite) => {
  const r = await chamar(quem, `/api/auth/delete?uid=${uid}`, null, "DELETE");
  caso(`apagar: ${nome}`, permite ? r.status < 300 : nega(r.status) || r.status === 409, `${r.status} ${r.json?.error || ""}`);
};
await apagar("militante não apaga ninguém", "mil1", "mil2", false);
await apagar("assessor não apaga militante de outro", "assessor1", "mil7", false);
await apagar("quem tem eleitores não é apagado", "executivo", "mil1", false);
if (novoMil) await apagar("assessor apaga o que criou", "assessor1", novoMil, true);
if (novoCoord) await apagar("executivo apaga coordenador vazio", "executivo", novoCoord, true);

for (const [q, uid, ok] of [["mil1", "mil2", false], ["coord1", "mil7", false], ["assessor1", "executivo", false], ["executivo", "vereador", false], ["ninguem", "mil2", false], ["coord1", "mil2", true]]) {
  const r = await chamar(q, "/api/auth/nova-senha", { uid });
  caso(`nova senha: ${q} para ${uid} ${ok ? "pode" : "não pode"}`, ok ? r.status === 200 && !!(await entrar(`${uid}@teste.local`, r.json.senha)) && !(await entrar(`${uid}@teste.local`)) : nega(r.status), r.status);
}

const fone = "81900" + String(s).slice(-6);
const dup = await chamar("mil1", "/api/eleitores/duplicado", { telefone: fone });
caso("repetido: telefone novo", dup.json?.duplicado === false, JSON.stringify(dup.json));
caso("repetido: sem login nega", nega((await chamar("ninguem", "/api/eleitores/duplicado", { telefone: fone })).status));

const cop = await chamar("admin", "/api/admin/backup");
caso("cópia de segurança: administrador geral", cop.status === 200, cop.status);
for (const q of ["master", "vereador", "executivo", "mil1", "ninguem"]) { const r = await chamar(q, "/api/admin/backup"); caso(`cópia de segurança: ${q} não baixa`, nega(r.status), r.status); }

for (const q of ["mil1", "ninguem"]) { const r = await chamar(q, "/api/exportar-excel", { campanhaId: "camp1", gabineteId: "camp1" }); caso(`planilha: ${q} não baixa`, nega(r.status), r.status); }
const linhas = async (q, corpo = {}) => {
  const r = await chamar(q, "/api/exportar-excel", { campanhaId: "camp1", gabineteId: "camp1", ...corpo });
  if (r.status !== 200) return { status: r.status, erro: r.json?.error };
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await r.bytes.arrayBuffer()));
  const nomes = new Set(); wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((c) => { const m = String(c.value ?? "").match(/^(\S+ Militante)$/); if (m) nomes.add(m[1]); })));
  return { status: 200, militantes: [...nomes] };
};
const DE = { coord1: ["Tatiane", "Pedro", "Rosa"], assessor1: ["Tatiane", "Pedro", "Rosa", "João", "Célia", "Nildo"] };
for (const q of ["coord1", "assessor1"]) for (const [rot, c] of [["", {}], [" pedindo a equipe de outro", { coordenadorId: "coord3" }]]) {
  const r = await linhas(q, c);
  caso(`planilha: ${q} só recebe a própria equipe${rot}`, r.status === 200 ? r.militantes.every((m) => DE[q].includes(m.split(" ")[0])) : nega(r.status), JSON.stringify(r));
}
for (const q of ["vereador", "executivo", "admin"]) { const r = await linhas(q); caso(`planilha: ${q} baixa`, r.status === 200, r.status + " " + (r.militantes?.length ?? "")); }
console.log(`\n${total - falhas} de ${total} corretos.`);
process.exit(falhas ? 1 : 0);
