import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb, verifyToken } from "@/lib/firebase-admin";
import { podeGerir } from "@/lib/hierarquia";
import { isRateLimited, getClientIp } from "@/lib/rate-limiter";

export async function DELETE(req: NextRequest) {
  try {
    const callerUid = await verifyToken(req);
    if (!callerUid) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const callerDoc = await adminDb.doc(`usuarios/${callerUid}`).get();
    const caller = callerDoc.data();
    if (!caller || caller.ativo === false) {
      return NextResponse.json({ error: "Permissão insuficiente" }, { status: 403 });
    }
    // O administrador geral apaga em lote ao limpar a plataforma
    if (caller.role !== "super_admin" && (await isRateLimited(getClientIp(req), "auth:delete", 10))) {
      return NextResponse.json({ error: "Muitas exclusões seguidas. Aguarde um minuto." }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const uid = searchParams.get("uid");
    if (!uid) return NextResponse.json({ error: "uid obrigatório" }, { status: 400 });

    // Só se exclui quem está abaixo, e da própria equipe
    const alvo = (await adminDb.doc(`usuarios/${uid}`).get()).data();
    if (!alvo) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    const pode = podeGerir(callerUid, caller, uid, alvo);
    if (!pode) return NextResponse.json({ error: "Permissão insuficiente" }, { status: 403 });

    // Não deixa eleitores nem equipe sem dono
    for (const [colecao, campo] of [["eleitores", "colaboradorId"], ["usuarios", "coordenadorId"], ["usuarios", "assessorId"]] as const) {
      const n = (await adminDb.collection(colecao).where(campo, "==", uid).count().get()).data().count;
      if (n > 0) {
        return NextResponse.json({ error: `Há ${n} registro(s) ligados a esta pessoa. Desative a conta em vez de excluir.` }, { status: 409 });
      }
    }

    await adminDb.doc(`usuarios/${uid}`).delete();

    try {
      await adminAuth.deleteUser(uid);
    } catch {
      // usuário pode não existir no Auth (apenas Firestore)
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erro ao excluir usuário:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
