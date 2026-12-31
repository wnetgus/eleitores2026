// Guarda cópia, apaga tudo (menos administradores) e cria duas campanhas FICTÍCIAS em Garanhuns.
// Simulado: com "npm run teste" aberto e as variáveis de emulador. Verdadeiro: exige --apagar-o-banco-verdadeiro.
import { mkdirSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { conectar } from "./conexao.mjs";

const { auth, db, simulado, onde } = conectar();
if (!simulado && !process.argv.includes("--apagar-o-banco-verdadeiro")) { console.error("Recusado: banco verdadeiro sem confirmação."); process.exit(1); }
if ((process.env.SENHA_TESTE || "").length < 6) { console.error("Informe SENHA_TESTE (6 ou mais caracteres)."); process.exit(1); }
console.log("banco:", onde);
const ADMIN = ["super_admin", "admin_master"];
const SITE = "eleitores2026.vercel.app", DOM = "email.com", UF = "PE", CID = "Garanhuns";

// ── 1. Cópia ────────────────────────────────────────────────────────────────
const colecoes = await db.listCollections();
const copia = {};
for (const c of colecoes) copia[c.id] = Object.fromEntries((await c.get()).docs.map((d) => [d.id, d.data()]));
mkdirSync("backups", { recursive: true });
const arq = `backups/${simulado ? "simulado" : "antes-de-garanhuns"}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(arq, JSON.stringify(copia));
console.log("cópia:", arq);

// ── 2. Limpeza ──────────────────────────────────────────────────────────────
const ficam = new Set(Object.entries(copia.usuarios || {}).filter(([, u]) => ADMIN.includes(u.role)).map(([id]) => id));
if (!ficam.size) { console.error("Parei: nenhum administrador encontrado."); process.exit(1); }
for (const c of colecoes) {
  const w = db.bulkWriter(); let n = 0;
  for (const id of Object.keys(copia[c.id])) if (c.id !== "usuarios" || !ficam.has(id)) { w.delete(c.doc(id)); n++; }
  await w.close(); console.log("apagados", c.id, n);
}
const logins = []; let t;
do { const p = await auth.listUsers(1000, t); logins.push(...p.users.map((u) => u.uid)); t = p.pageToken; } while (t);
const sair = logins.filter((u) => !ficam.has(u));
const res = sair.length ? await auth.deleteUsers(sair) : { successCount: 0, failureCount: 0 };
console.log(`logins apagados ${res.successCount}, falhas ${res.failureCount}, administradores mantidos ${ficam.size}`);
if (res.failureCount) process.exit(1);

// ── 3. Cenários ─────────────────────────────────────────────────────────────
const senha = process.env.SENHA_TESTE; // nunca escrita aqui: o repositório é público

const um = (l) => l[randomInt(l.length)];
const atras = (dias) => Timestamp.fromMillis(Date.now() - dias * 86400000);
const w = db.bulkWriter();
const acessos = [];
let fone = 0;
const telefone = () => { const x = String(++fone).padStart(4, "0"); return [`(87) 90000-${x}`, `8790000${x}`]; };
const PRIMEIRO = ["Maria", "José", "Antônia", "Francisco", "Ana", "João", "Josefa", "Severino", "Rita", "Cícero", "Luzia", "Manoel", "Quitéria", "Edvaldo", "Jaqueline", "Wellington"];
const SEGUNDO = ["Silva", "Santos", "Ferreira", "Barros", "Cavalcante", "Melo", "Vieira", "Tenório", "Lopes", "Moura", "Alves", "Correia"];

async function campanha({ titulo, id, nome, politico, cargo, partido, numero, meta, sufixo, prefeitos, vereadores, chefe, assessores, coords, militantes, vazio, pedido }) {
  w.set(db.doc(`campanhas/${id}`), {
    nome, slug: id, politicoNome: politico.nome, politicoEmail: `${politico.login}@${DOM}`, politicoPartido: partido, cargo: titulo || cargo, nivelPolitico: "municipal",
    cicloEleitoral: "municipal_2028", estado: UF, cidade: CID, metaEleitoral: meta, corPrincipal: "#059669", ativo: true, ficticio: true, criadoEm: atras(35),
  });
  const conta = async (login, nomeP, role, funcao, extra = {}) => {
    const email = `${login}@${DOM}`;
    const { uid } = await auth.createUser({ email, password: senha, displayName: nomeP });
    w.set(db.doc(`usuarios/${uid}`), { uid, nome: nomeP, email, telefone: telefone()[0], role, ativo: true, campanhaId: id, gabineteId: id, estado: UF, cidade: CID, cidadePrincipal: CID, ficticio: true, criadoEm: atras(34), ...extra });
    acessos.push([nome, funcao, login, nomeP]);
    return uid;
  };
  const cand = {};
  for (const [lista, cg] of [[prefeitos, "Prefeito"], [vereadores, "Vereador"]]) for (const [chave, n, p, num] of lista) {
    cand[chave] = `${id}-${chave}`;
    w.set(db.doc(`candidatos/${cand[chave]}`), { nome: n, partido: p, numero: num, cargo: cg, nosso: n === politico.nome, atual: n === "Helena Prado", ativo: true, gabineteId: id, campanhaId: id, criadoEm: atras(34) });
  }
  const dono = await conta(politico.login, politico.nome, "politico", cargo === "prefeito" ? "Prefeito (só acompanha)" : "Vereador (só acompanha)");
  const ae = await conta(`chefe.${sufixo}`, chefe, "assessor_executivo", "Assessor principal");
  const A = [], C = [];
  for (const [i, n] of assessores.entries()) A.push(await conta(`assessor${i + 1}.${sufixo}`, n, "assessor", "Assessor", { cidades: [CID] }));
  for (const [i, [n, bairro, a]] of coords.entries()) C.push({ nome: n, bairro, assessorId: A[a], uid: await conta(`coord${i + 1}.${sufixo}`, n, "coordenador", `Coordenador · ${bairro}`, { bairro, assessorId: A[a], metaPadraoEquipe: 25 }) });
  const nosso = cand[cargo === "prefeito" ? "p1" : "v1"], outra = cargo === "prefeito" ? "vereador" : "prefeito";
  const rivais = (cargo === "prefeito" ? prefeitos : vereadores).slice(1).map(([k]) => cand[k]), outros = (cargo === "prefeito" ? vereadores : prefeitos).map(([k]) => cand[k]);
  let total = 0;
  for (const [i, [n, c, qtd, parado]] of militantes.entries()) {
    const co = C[c];
    const uid = await conta(`militante${i + 1}.${sufixo}`, n, "colaborador", `Militante · ${co.bairro}`, { bairro: co.bairro, coordenadorId: co.uid, assessorId: co.assessorId, status: "ativo" });
    for (let k = 0; k < qtd; k++) {
      total++;
      const grau = um(["forte", "forte", "forte", "medio", "medio", "indeciso", "indeciso", "fraco"]);
      const votoDe = (g) => g === "forte" ? nosso : g === "medio" ? um([nosso, "indeciso", "nao_disse"]) : g === "indeciso" ? um(["indeciso", "nao_disse"]) : um([...rivais, "branco"]);
      const v2 = um([...outros, outros[0], "indeciso"]);
      const idade = parado + (k === 0 ? 0.01 : k === 1 && parado === 0 ? 0.9 : (randomInt(1000) / 1000) * (32 - parado));
      const quando = atras(idade);
      const votos = { [cargo]: votoDe(grau), [outra]: v2 };
      const pesquisas = [{ em: quando, votos, grauApoio: grau, porNome: n }];
      // Parte foi visitada duas vezes: dá para ver quem mudou de lado
      if (idade > 12 && randomInt(4) === 0) pesquisas.unshift({ em: atras(idade + 2), votos: { ...votos, [cargo]: um(["indeciso", ...rivais]) }, grauApoio: "indeciso", porNome: n });
      const [tel, dig] = telefone();
      w.set(db.collection("eleitores").doc(), {
        campanhaId: id, nomeCompleto: `${um(PRIMEIRO)} ${um(SEGUNDO)} ${um(SEGUNDO)}`, telefone: tel, telefoneDigitos: dig, estado: UF, cidade: CID, bairro: co.bairro,
        grauApoio: grau, votos, pesquisas, observacoes: um(["", "", "", "Pediu melhoria na iluminação", "Quer posto de saúde mais perto", "Ofereceu a calçada para reunião"]), documento: "",
        colaboradorId: uid, colaboradorNome: n, coordenadorId: co.uid, coordenadorNome: co.nome, assessorId: co.assessorId,
        consentimentoLGPD: true, ficticio: true, criadoEm: quando, atualizadoEm: quando,
      });
    }
  }
  const c0 = C[0];
  w.set(db.collection("usuarios").doc(), { nome: vazio, email: `novo.${sufixo}@${DOM}`, telefone: telefone()[0], role: "colaborador", status: "pendente", ativo: false, campanhaId: id, gabineteId: id, estado: UF, cidade: CID, cidadePrincipal: CID, bairro: c0.bairro, coordenadorId: c0.uid, assessorId: c0.assessorId, solicitadoPor: c0.uid, solicitadoPorNome: c0.nome, ficticio: true, criadoEm: atras(0.2) });
  w.set(db.collection("determinacoes").doc(), { campanhaId: id, criadoPorId: dono, criadoPorNome: politico.nome, destinatarioId: ae, destinatarioNome: chefe, destinatarioRole: "assessor_executivo", assunto: pedido, descricao: "", prioridade: "Media", municipios: [], status: "pendente", prazo: atras(-5), criadoEm: atras(1), atualizadoEm: atras(1) });
  console.log(`${nome}: ${total} eleitores, ${C.length} coordenadores, ${militantes.length} militantes`);
}

await campanha({
  id: "garanhuns-prefeito", nome: "Campanha Helena Prado", sufixo: "prefeito", cargo: "prefeito", titulo: "prefeita", partido: "PSD", meta: 800, politico: { nome: "Helena Prado", login: "prefeito" },
  prefeitos: [["p1", "Helena Prado", "PSD", "55"], ["p2", "Otávio Brandão", "PL", "22"], ["p3", "Célio Nunes", "PSB", "40"]],
  vereadores: [["v1", "Beto da Serra", "PSD", "55100"], ["v2", "Lúcia do Magano", "PT", "13100"], ["v3", "Professor Anselmo", "PSB", "40100"]],
  chefe: "Renata Guedes", assessores: ["Paulo Tavares", "Sílvia Monteiro", "Caio Bandeira"],
  coords: [["Neide Lins", "Heliópolis", 0], ["Gilson Rocha", "Magano", 0], ["Marta Falcão", "Centro", 0], ["Tereza Bezerra", "São José", 1], ["Ivan Queiroz", "Cohab", 1], ["Sandro Peixoto", "Santo Antônio", 1], ["Vilma Aragão", "Boa Vista", 2], ["Edson Pimentel", "Aloísio Pinto", 2]],
  militantes: [
    ["Aline Torres", 0, 28, 0], ["Bruno Sales", 0, 19, 2], ["Rute Nogueira", 0, 14, 1],
    ["Carla Dantas", 1, 24, 0], ["Diego Farias", 1, 9, 6], ["Otília Campos", 1, 16, 1],
    ["Davi Moreira", 2, 21, 0], ["Eunice Paz", 2, 11, 3],
    ["Elaine Rios", 3, 25, 1], ["Fábio Leite", 3, 7, 15], ["Jorge Brito", 3, 18, 0],
    ["Gina Porto", 4, 12, 5], ["Hugo Matias", 4, 0, 0], ["Ivone Teles", 4, 8, 11],
    ["Kátia Rangel", 5, 22, 0], ["Lauro Pontes", 5, 13, 2],
    ["Mirela Duarte", 6, 26, 0], ["Nelson Couto", 6, 17, 1], ["Odete Viana", 6, 10, 4],
    ["Pedro Aguiar", 7, 15, 2], ["Queila Ramos", 7, 5, 9], ["Rui Sobral", 7, 0, 0],
  ],
  vazio: "Lia Marques", pedido: "Reforçar a equipe da Cohab",
});
await campanha({
  id: "garanhuns-vereador", nome: "Campanha Davi Sampaio", sufixo: "vereador", cargo: "vereador", partido: "MDB", meta: 350, politico: { nome: "Davi Sampaio", login: "vereador" },
  prefeitos: [["p1", "Helena Prado", "PSD", "55"], ["p2", "Otávio Brandão", "PL", "22"], ["p3", "Célio Nunes", "PSB", "40"]],
  vereadores: [["v1", "Davi Sampaio", "MDB", "15123"], ["v2", "Rosa Medeiros", "PT", "13123"], ["v3", "Nando Batista", "PP", "11123"]],
  chefe: "Márcia Freitas", assessores: ["Jonas Pimentel", "Bianca Loureiro"],
  coords: [["Zélia Amorim", "Centro", 0], ["Rogério Pessoa", "Santo Antônio", 0], ["Vera Calado", "Heliópolis", 1], ["Cléber Azevedo", "Magano", 1]],
  militantes: [
    ["Igor Macedo", 0, 24, 0], ["Joana Cabral", 0, 13, 4], ["Selma Prates", 0, 9, 1],
    ["Kleber Assis", 1, 20, 1], ["Laís Siqueira", 1, 6, 12], ["Tomás Reis", 1, 15, 0],
    ["Mateus Arruda", 2, 22, 0], ["Nívea Galvão", 2, 0, 0], ["Úrsula Pina", 2, 12, 2],
    ["Valter Soares", 3, 18, 0], ["Wanda Leal", 3, 7, 7],
  ],
  vazio: "Otto Freire", pedido: "Conquistar os indecisos do Centro",
});
await w.close();
const txt = [`Acessos dos cenários FICTÍCIOS de Garanhuns${simulado ? " (SIMULADO)" : ""}`, `Endereço: https://${SITE}/login`, `Senha de todos: ${senha}`, ""];
for (const c of new Set(acessos.map((a) => a[0]))) { txt.push(c.toUpperCase()); for (const a of acessos.filter((x) => x[0] === c)) txt.push(`  ${`${a[2]}@${DOM}`.padEnd(34)} ${a[1]} — ${a[3]}`); txt.push(""); }
writeFileSync(simulado ? "acessos-simulado.txt" : "acessos-garanhuns.txt", txt.join("\r\n"));
console.log(`${acessos.length} acessos criados.`);
process.exit(0);
