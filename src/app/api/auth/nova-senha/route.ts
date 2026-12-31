import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { adminAuth, adminDb, verifyToken } from "@/lib/firebase-admin";
import { podeGerir } from "@/lib/hierarquia";
import { isRateLimited, getClientIp } from "@/lib/rate-limiter";

// O superior gera uma senha nova para quem esqueceu a dele. A anterior deixa de valer.
export async function POST(req: NextRequest) {
  try {
    const callerUid = await verifyToken(req);
    if (!callerUid) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    const caller = (await adminDb.doc(`usuarios/${callerUid}`).get()).data();
    if (!caller || caller.ativo === false) return NextResponse.json({ error: "Permissão insuficiente" }, { status: 403 });
    if (await isRateLimited(getClientIp(req), "auth:nova-senha", 10)) {
      return NextResponse.json({ error: "Muitas trocas seguidas. Aguarde um minuto." }, { status: 429 });
    }

    const { uid } = (await req.json()) as { uid?: string };
    if (!uid || typeof uid !== "string" || uid.includes("/")) return NextResponse.json({ error: "Pessoa não informada" }, { status: 400 });
    const alvo = (await adminDb.doc(`usuarios/${uid}`).get()).data();
    if (!alvo) return NextResponse.json({ error: "Pessoa não encontrada" }, { status: 404 });
    if (!podeGerir(callerUid, caller, uid, alvo)) return NextResponse.json({ error: "Permissão insuficiente" }, { status: 403 });

    const senha = `${randomInt(100000, 1000000)}ab`;
    await adminAuth.updateUser(uid, { password: senha });
    await adminAuth.revokeRefreshTokens(uid);
    return NextResponse.json({ senha });
  } catch {
    return NextResponse.json({ error: "Não foi possível trocar a senha" }, { status: 500 });
  }
}
