// Prova das permissões por cargo contra o banco SIMULADO.
// Uso: com "npm run teste" aberto, rodar "npm run teste:regras".
import { initializeApp } from "firebase/app";
import * as f from "firebase/firestore";

const bancos = {};
const como = (uid) => {
  if (!bancos[uid]) {
    const db = f.getFirestore(initializeApp({ projectId: "demo-eleitores" }, uid));
    f.connectFirestoreEmulator(db, "127.0.0.1", 8080, { mockUserToken: { sub: uid } });
    bancos[uid] = db;
  }
  return bancos[uid];
};
f.setLogLevel("silent");
let falhas = 0, total = 0;
async function caso(nome, esperado, fn) {
  total++;
  let r;
  try { const v = await fn(); r = typeof v === "number" ? v : "permite"; } catch (e) { r = e.code === "permission-denied" ? "bloqueia" : `erro:${e.code || e.message}`; }
  const ok = typeof esperado === "function" ? esperado(r) : r === esperado;
  if (!ok) falhas++;
  console.log(`${ok ? "ok   " : "FALHA"} ${nome} → ${r}`);
}
const ler = (u, c) => f.getDoc(f.doc(como(u), c));
const lista = async (u, col, ...w) => (await f.getDocs(f.query(f.collection(como(u), col), ...w))).size;
const w = f.where;
const novo = (u, d) => { const r = f.doc(f.collection(como(u), "eleitores")); return f.setDoc(r, { campanhaId: "camp1", nomeCompleto: "Teste Regra", consentimentoLGPD: true, criadoEm: f.Timestamp.now(), grauApoio: "medio", bairro: "Centro", cidade: "Caruaru", estado: "PE", colaboradorNome: u, observacoes: "", documento: "", colaboradorId: u, coordenadorId: "", assessorId: "", ...d }); };

// Militante: só o que é dele
await caso("militante lista os próprios eleitores", (n) => n >= 34, () => lista("mil1", "eleitores", w("colaboradorId", "==", "mil1")));
await caso("militante lista a campanha", "bloqueia", () => lista("mil1", "eleitores", w("campanhaId", "==", "camp1")));
await caso("militante abre eleitor de colega", "bloqueia", () => ler("mil2", "eleitores/e1"));
await caso("militante lista a equipe", "bloqueia", () => lista("mil1", "usuarios", w("campanhaId", "==", "camp1")));
await caso("militante abre ficha de colega", "bloqueia", () => ler("mil1", "usuarios/mil2"));
await caso("militante abre ficha do seu coordenador", "permite", () => ler("mil1", "usuarios/coord1"));
await caso("militante abre ficha de outro coordenador", "bloqueia", () => ler("mil1", "usuarios/coord3"));
await caso("militante cadastra eleitor", "permite", () => novo("mil1", { coordenadorId: "coord1", assessorId: "assessor1" }));
await caso("militante cadastra sem autorização LGPD", "bloqueia", () => novo("mil1", { coordenadorId: "coord1", assessorId: "assessor1", consentimentoLGPD: false }));
await caso("militante cadastra em nome de colega", "bloqueia", () => novo("mil1", { colaboradorId: "mil2", coordenadorId: "coord1", assessorId: "assessor1" }));
await caso("militante se liga a outro coordenador", "bloqueia", () => novo("mil1", { coordenadorId: "coord3", assessorId: "assessor2" }));
await caso("militante atualiza pesquisa do seu eleitor", "permite", () => f.updateDoc(f.doc(como("mil1"), "eleitores/e1"), { grauApoio: "forte" }));
await caso("militante troca o próprio cargo", "bloqueia", () => f.updateDoc(f.doc(como("mil1"), "usuarios/mil1"), { role: "politico" }));
await caso("militante lê o histórico da campanha", "bloqueia", () => lista("mil1", "atividades", w("gabineteId", "==", "camp1")));
await caso("militante exclui eleitor", "bloqueia", () => f.deleteDoc(f.doc(como("mil1"), "eleitores/e1")));
// Coordenador: só os seus militantes
await caso("coordenador lista sua equipe, e só ela", "permite", async () => { const d = await f.getDocs(f.query(f.collection(como("coord1"), "usuarios"), w("coordenadorId", "==", "coord1"))); if (d.size < 3 || d.docs.some((x) => x.data().coordenadorId !== "coord1")) throw new Error(`veio ${d.size}`); });
await caso("coordenador lista eleitores da equipe", (n) => n >= 65, () => lista("coord1", "eleitores", w("coordenadorId", "==", "coord1")));
await caso("coordenador lista equipe de outro", "bloqueia", () => lista("coord1", "usuarios", w("coordenadorId", "==", "coord2")));
await caso("coordenador lista eleitores de outro", "bloqueia", () => lista("coord1", "eleitores", w("coordenadorId", "==", "coord2")));
await caso("coordenador cadastra eleitor", "permite", () => novo("coord1", { coordenadorId: "coord1", assessorId: "assessor1" }));
await caso("coordenador pede novo militante", "permite", () => f.setDoc(f.doc(como("coord1"), "usuarios/pendente_1"), { role: "colaborador", status: "pendente", ativo: false, coordenadorId: "coord1", assessorId: "assessor1", campanhaId: "camp1", gabineteId: "camp1", nome: "Novo" }));
await caso("coordenador cria assessor disfarçado", "bloqueia", () => f.setDoc(f.doc(como("coord1"), "usuarios/pendente_2"), { role: "assessor", status: "pendente", ativo: false, coordenadorId: "coord1", assessorId: "assessor1", campanhaId: "camp1" }));
// Assessor: só a sua equipe
await caso("assessor lista sua equipe", (n) => n >= 8, () => lista("assessor1", "usuarios", w("assessorId", "==", "assessor1")));
await caso("assessor lista eleitores da equipe", (n) => n >= 105, () => lista("assessor1", "eleitores", w("assessorId", "==", "assessor1")));
await caso("assessor lista a campanha inteira", "bloqueia", () => lista("assessor1", "eleitores", w("campanhaId", "==", "camp1")));
await caso("assessor lista equipe do outro assessor", "bloqueia", () => lista("assessor1", "usuarios", w("assessorId", "==", "assessor2")));
await caso("assessor muda nome do seu coordenador", "permite", () => f.updateDoc(f.doc(como("assessor1"), "usuarios/coord1"), { nome: "Daniela Coordenadora" }));
await caso("assessor mexe em coordenador de outro", "bloqueia", () => f.updateDoc(f.doc(como("assessor1"), "usuarios/coord3"), { ativo: false }));
await caso("assessor recusa pedido da sua equipe", "permite", () => f.updateDoc(f.doc(como("assessor1"), "usuarios/pendente_1"), { status: "recusado" }));
await caso("coordenador corrige pedido recusado", "permite", () => f.updateDoc(f.doc(como("coord1"), "usuarios/pendente_1"), { status: "pendente", nome: "Novo Corrigido" }));
await caso("assessor remove pedido", "permite", () => f.deleteDoc(f.doc(como("assessor1"), "usuarios/pendente_1")));
// Pedidos: cada um pede ao nível logo abaixo, e só quem pediu e quem recebeu leem
const pedido = (de, para, camp = "camp1") => { const r = f.doc(f.collection(como(de), "determinacoes")); return f.setDoc(r, { campanhaId: camp, criadoPorId: de, destinatarioId: para, assunto: "Teste", status: "pendente", criadoEm: f.Timestamp.now() }).then(() => r.id); };
for (const [de, para, ok] of [["vereador", "executivo", 1], ["vereador", "assessor1", 1], ["executivo", "assessor1", 1], ["executivo", "vereador", 0], ["assessor1", "coord1", 1], ["assessor1", "coord3", 0], ["assessor1", "mil1", 0], ["assessor1", "executivo", 0], ["coord1", "mil1", 1], ["coord1", "mil7", 0], ["coord1", "assessor1", 0], ["mil1", "mil2", 0], ["mil1", "coord1", 0]])
  await caso(`${de} pede a ${para}`, ok ? "permite" : "bloqueia", () => pedido(de, para));
const idPedido = await pedido("coord1", "mil1");
await caso("militante conclui o pedido que recebeu", "permite", () => f.updateDoc(f.doc(como("mil1"), `determinacoes/${idPedido}`), { status: "concluida", resultado: "Feito" }));
await caso("militante muda o texto do pedido", "bloqueia", () => f.updateDoc(f.doc(como("mil1"), `determinacoes/${idPedido}`), { assunto: "Outro" }));
await caso("colega lê pedido que não é dele", "bloqueia", () => ler("mil2", `determinacoes/${idPedido}`));
await caso("assessor lista pedidos dos outros", "bloqueia", () => lista("assessor1", "determinacoes", w("campanhaId", "==", "camp1")));
// Meta de votos: a direção muda só esse número, só na própria campanha
await caso("vereador muda a meta da campanha", "permite", () => f.updateDoc(f.doc(como("vereador"), "campanhas/camp1"), { metaEleitoral: 450 }));
await caso("executivo muda a meta da campanha", "permite", () => f.updateDoc(f.doc(como("executivo"), "campanhas/camp1"), { metaEleitoral: 400 }));
await caso("vereador muda outro dado da campanha", "bloqueia", () => f.updateDoc(f.doc(como("vereador"), "campanhas/camp1"), { metaEleitoral: 400, nome: "Outra" }));
await caso("vereador põe meta inválida", "bloqueia", () => f.updateDoc(f.doc(como("vereador"), "campanhas/camp1"), { metaEleitoral: "muito" }));
await caso("vereador muda a meta de outra campanha", "bloqueia", () => f.updateDoc(f.doc(como("vereador"), "campanhas/camp2"), { metaEleitoral: 10 }));
await caso("assessor muda a meta da campanha", "bloqueia", () => f.updateDoc(f.doc(como("assessor1"), "campanhas/camp1"), { metaEleitoral: 10 }));
await caso("coordenador muda a meta da campanha", "bloqueia", () => f.updateDoc(f.doc(como("coord1"), "campanhas/camp1"), { metaEleitoral: 10 }));
// Vereador e executivo: campanha inteira, e só ela
await caso("vereador vê todos os eleitores", (n) => n >= 171, () => lista("vereador", "eleitores", w("campanhaId", "==", "camp1")));
await caso("vereador vê toda a equipe", (n) => n >= 18, () => lista("vereador", "usuarios", w("campanhaId", "==", "camp1")));
await caso("vereador vê outra campanha", "bloqueia", () => lista("vereador", "eleitores", w("campanhaId", "==", "camp2")));
await caso("vereador cria missão", "permite", () => f.addDoc(f.collection(como("vereador"), "missoes"), { campanhaId: "camp1", responsavelId: "assessor1", tipo: "fortalecer_base", titulo: "Reforçar o Salgado", cidade: "Caruaru", prioridade: "P2", status: "pendente", origem: "deputado", criadoEm: f.Timestamp.now() }));
await caso("vereador lê o histórico", "permite", () => f.getDocs(f.query(f.collection(como("vereador"), "atividades"), w("gabineteId", "==", "camp1"))));
await caso("executivo cadastra eleitor", "permite", () => novo("executivo", {}));
await f.setDoc(f.doc(como("admin"), "eleitores/para-excluir"), { campanhaId: "camp1", nomeCompleto: "Teste Exclusao", colaboradorId: "mil1", criadoEm: f.Timestamp.now(), consentimentoLGPD: true });
await caso("executivo exclui eleitor (LGPD)", "permite", () => f.deleteDoc(f.doc(como("executivo"), "eleitores/para-excluir")));
await caso("assessor vê a missão dele", 1, () => lista("assessor1", "missoes", w("campanhaId", "==", "camp1"), w("responsavelId", "==", "assessor1")).then((n) => Math.min(n, 1)));
await caso("militante lê missões", "bloqueia", () => lista("mil1", "missoes", w("campanhaId", "==", "camp1")));
// Conta desativada e visitante
await caso("desativado lê eleitores", "bloqueia", () => lista("desligado", "eleitores", w("campanhaId", "==", "camp1")));
await caso("desativado cadastra", "bloqueia", () => novo("desligado", {}));
await caso("login sem perfil lê eleitores", "bloqueia", () => lista("ninguem", "eleitores", w("campanhaId", "==", "camp1")));
await caso("histórico assinado por outro", "bloqueia", () => f.addDoc(f.collection(como("mil1"), "atividades"), { usuarioId: "mil2", campanhaId: "camp1" }));
await caso("histórico próprio", "permite", () => f.addDoc(f.collection(como("mil1"), "atividades"), { usuarioId: "mil1", campanhaId: "camp1", gabineteId: "camp1" }));

console.log(`\n${total - falhas} de ${total} permissões corretas.`);
process.exit(falhas ? 1 : 0);
