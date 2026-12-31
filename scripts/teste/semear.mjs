// Campanha fictícia de vereador, só no banco simulado.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("Recusado: este script só roda no banco simulado (npm run teste).");
  process.exit(1);
}
initializeApp({ projectId: "demo-eleitores" });
const auth = getAuth();
const db = getFirestore();
const SENHA = "teste123";
const C = "camp1";
let semente = 7;
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const um = (l) => l[Math.floor(sorte() * l.length)];
const diasAtras = (d) => Timestamp.fromMillis(Date.now() - d * 86400000);

const batch = db.batch();
const pessoa = async (uid, nome, role, extra = {}) => {
  await auth.createUser({ uid, email: `${uid}@teste.local`, password: SENHA, displayName: nome }).catch(() => {});
  batch.set(db.doc(`usuarios/${uid}`), {
    nome, email: `${uid}@teste.local`, role, ativo: true, criadoEm: diasAtras(90),
    telefone: "(81) 90000-0000", ...(role.includes("admin") ? {} : { campanhaId: C, gabineteId: C }), ...extra,
  });
};

batch.set(db.doc(`campanhas/${C}`), {
  nome: "Mandato Carlos Teste", slug: "carlos-teste", politicoNome: "Carlos Teste", politicoEmail: "vereador@teste.local",
  politicoPartido: "PSD", cargo: "vereador", nivelPolitico: "municipal", cicloEleitoral: "municipal_2028",
  estado: "PE", cidade: "Caruaru", metaEleitoral: 400, corPrincipal: "#059669", ativo: true, criadoEm: diasAtras(100),
});
batch.set(db.doc("campanhas/camp2"), { nome: "Outra Campanha", politicoNome: "Outra", cargo: "vereador", nivelPolitico: "municipal", ativo: true, criadoEm: diasAtras(100) });
const cands = [
  ["cv1", "Carlos Teste", "PSD", "55123", "Vereador", true], ["cv2", "Beto Exemplo", "PL", "22123", "Vereador"], ["cv3", "Lia Modelo", "PT", "13123", "Vereadora"],
  ["cp1", "Ana Prefeita", "PSD", "55", "Prefeita"], ["cp2", "José Prefeito", "PL", "22", "Prefeito"],
];
for (const [id, nome, partido, numero, cargo, nosso] of cands)
  batch.set(db.doc(`candidatos/${id}`), { nome, partido, numero, cargo, nosso: !!nosso, ativo: true, gabineteId: C, campanhaId: C, criadoEm: diasAtras(90) });

await pessoa("admin", "Super Teste", "super_admin");
await pessoa("master", "Master Teste", "admin_master");
await pessoa("vereador", "Carlos Teste", "politico");
await pessoa("executivo", "Lúcia Executiva", "assessor_executivo");
await pessoa("assessor1", "Rafael Assessor", "assessor", { cidades: ["Caruaru"], cidadePrincipal: "Caruaru" });
await pessoa("assessor2", "Juliana Assessora", "assessor", { cidades: ["Caruaru"], cidadePrincipal: "Caruaru" });
const bairros = { coord1: ["Centro", "assessor1", "Daniela Coordenadora"], coord2: ["Salgado", "assessor1", "Sandro Coordenador"], coord3: ["Indianópolis", "assessor2", "Natália Coordenadora"], coord4: ["Boa Vista", "assessor2", "Fábio Coordenador"] };
for (const [id, [bairro, assessorId, nome]] of Object.entries(bairros))
  await pessoa(id, nome, "coordenador", { assessorId, bairro, cidadePrincipal: "Caruaru", estado: "PE", metaPadraoEquipe: 40 });

const mobs = [
  ["mil1", "Tatiane Militante", "coord1", 34, 0], ["mil2", "Pedro Militante", "coord1", 22, 3], ["mil3", "Rosa Militante", "coord1", 9, 21],
  ["mil4", "João Militante", "coord2", 28, 1], ["mil5", "Célia Militante", "coord2", 12, 11], ["mil6", "Nildo Militante", "coord2", 0, 0],
  ["mil7", "Marta Militante", "coord3", 41, 0], ["mil8", "Igor Militante", "coord3", 18, 6], ["mil9", "Paula Militante", "coord4", 7, 34], ["mil10", "Davi Militante", "coord4", 0, 0],
];
const nomes = ["Maria", "José", "Antônio", "Francisca", "João", "Ana", "Luiz", "Paulo", "Rita", "Carla"], sobren = ["Silva", "Santos", "Lima", "Souza", "Alves", "Melo", "Barros"];
let n = 0;
for (const [uid, nome, coord, total, parado] of mobs) {
  const [bairro, assessorId, coordNome] = bairros[coord];
  await pessoa(uid, nome, "colaborador", { coordenadorId: coord, assessorId, bairro, cidade: "Caruaru", estado: "PE", status: "ativo", documento: "00000000000" });
  for (let i = 0; i < total; i++) {
    n++;
    const grau = um(["forte", "forte", "forte", "medio", "medio", "indeciso", "indeciso", "fraco"]);
    const v = grau === "forte" ? "cv1" : grau === "medio" ? um(["cv1", "indeciso", "nao_disse"]) : grau === "indeciso" ? um(["indeciso", "nao_disse"]) : um(["cv2", "cv3", "branco"]);
    const votos = { vereador: v, prefeito: um(["cp1", "cp1", "cp2", "indeciso"]) };
    const quando = diasAtras(parado + (i === 0 ? 0.02 : sorte() * 55));
    const pesquisas = [{ em: quando, votos, grauApoio: grau, porNome: nome }];
    batch.set(db.collection("eleitores").doc(`e${n}`), {
      campanhaId: C, nomeCompleto: `${um(nomes)} ${um(sobren)} ${n}`, telefone: `(81) 90000-${String(n).padStart(4, "0")}`, telefoneDigitos: `8190000${String(n).padStart(4, "0")}`,
      estado: "PE", cidade: "Caruaru", bairro, grauApoio: grau, votos, pesquisas, observacoes: "", documento: "",
      colaboradorId: uid, colaboradorNome: nome, coordenadorId: coord, coordenadorNome: coordNome, assessorId,
      consentimentoLGPD: true, criadoEm: quando, atualizadoEm: quando,
    });
  }
}
batch.set(db.doc("eleitores/outra1"), { campanhaId: "camp2", nomeCompleto: "De Outra Campanha", colaboradorId: "x", coordenadorId: "y", assessorId: "z", criadoEm: diasAtras(3) });
batch.set(db.doc("usuarios/desligado"), { nome: "Desligado", role: "assessor_executivo", ativo: false, campanhaId: C, gabineteId: C });
await batch.commit();
console.log(`Cenário simulado pronto: ${n} eleitores fictícios.`);
process.exit(0);
