import { NextRequest, NextResponse } from "next/server";
import { adminDb, verifyToken } from "@/lib/firebase-admin";

const COLECOES = [
  "campanhas", "usuarios", "eleitores", "candidatos", "metas", "missoes", "determinacoes",
  "assessorias", "coordenacoes", "memoriaMandato", "atividades", "_solicitacoes_lgpd",
];

/** Cópia completa do banco em um arquivo, só para o Super Admin. */
export async function POST(req: NextRequest) {
  const uid = await verifyToken(req);
  if (!uid) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const caller = (await adminDb.doc(`usuarios/${uid}`).get()).data();
  if (caller?.role !== "super_admin" || caller.ativo === false) {
    return NextResponse.json({ error: "Apenas o Super Admin pode baixar a cópia de segurança" }, { status: 403 });
  }

  const dados: Record<string, Record<string, unknown>> = {};
  const contagem: Record<string, number> = {};
  for (const nome of COLECOES) {
    const snap = await adminDb.collection(nome).get();
    dados[nome] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
    contagem[nome] = snap.size;
  }
  const dia = new Date().toISOString().slice(0, 10);
  await adminDb.doc(`_backups/${dia}`).set({ criadoEm: new Date(), porId: uid, colecoes: contagem });

  return new NextResponse(JSON.stringify({ geradoEm: new Date().toISOString(), contagem, dados }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-eleitores-${dia}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
