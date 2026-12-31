import { NextRequest, NextResponse } from "next/server";
import { adminDb, verifyToken } from "@/lib/firebase-admin";

/*
 * Avisa se a pessoa já está cadastrada na campanha. Responde apenas sim ou não:
 * o militante não fica sabendo quem cadastrou nem vê dado algum.
 */
export async function POST(req: NextRequest) {
  try {
    const uid = await verifyToken(req);
    if (!uid) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    const u = (await adminDb.doc(`usuarios/${uid}`).get()).data();
    const campanhaId = u?.campanhaId || u?.gabineteId;
    if (!u || u.ativo === false || !campanhaId) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

    const { telefone, documento } = (await req.json()) as { telefone?: string; documento?: string };
    const eleitores = adminDb.collection("eleitores").where("campanhaId", "==", campanhaId);
    const buscas = [];
    if (telefone && telefone.length >= 10) buscas.push(eleitores.where("telefoneDigitos", "==", telefone).limit(1).get());
    if (documento) buscas.push(eleitores.where("documento", "==", documento).limit(1).get());
    const achados = await Promise.all(buscas);
    return NextResponse.json({ duplicado: achados.some((s) => !s.empty) });
  } catch {
    return NextResponse.json({ error: "Erro ao verificar" }, { status: 500 });
  }
}
