import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb, verifyToken } from "@/lib/firebase-admin";
import { isRateLimited, getClientIp } from "@/lib/rate-limiter";
import { FieldValue } from "firebase-admin/firestore";

const ROLE_CAN_CREATE: Record<string, string[]> = {
  super_admin:        ["super_admin", "admin_master", "politico", "prefeito", "vereador", "assessor_executivo", "assessor", "coordenador", "colaborador"],
  admin_master:       ["politico", "prefeito", "vereador", "assessor_executivo", "assessor", "coordenador", "colaborador"],
  politico:           ["assessor_executivo", "assessor", "coordenador", "colaborador"],
  prefeito:           ["assessor_executivo", "assessor", "coordenador", "colaborador"],
  vereador:           ["assessor_executivo", "assessor", "coordenador", "colaborador"],
  assessor_executivo: ["assessor", "coordenador", "colaborador"],
  assessor:           ["coordenador", "colaborador"],
};

export async function POST(req: NextRequest) {
  try {
    if (await isRateLimited(getClientIp(req), "admin:create-user", 20)) {
      return NextResponse.json({ error: "Muitas requisições. Aguarde um minuto." }, { status: 429 });
    }

    const callerUid = await verifyToken(req);
    if (!callerUid) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const callerDoc = await adminDb.doc(`usuarios/${callerUid}`).get();
    if (!callerDoc.exists) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 403 });
    const callerData = callerDoc.data()!;
    if (callerData.ativo === false) return NextResponse.json({ error: "Conta desativada" }, { status: 403 });
    const callerRole: string = callerData.role ?? "";
    const callerCampanha: string = callerData.campanhaId ?? callerData.gabineteId ?? "";

    const body = await req.json();
    const { email, password, dados } = body as {
      email: string;
      password: string;
      dados: Record<string, any>;
    };

    if (!email || !password || !dados) {
      return NextResponse.json({ error: "email, password e dados são obrigatórios" }, { status: 400 });
    }

    const targetRole: string = dados.role ?? "";
    const isAdmin = ["super_admin", "admin_master"].includes(callerRole);
    const allowed = ROLE_CAN_CREATE[callerRole] ?? [];

    if (!allowed.includes(targetRole)) {
      return NextResponse.json({ error: `Sem permissão para criar role '${targetRole}'` }, { status: 403 });
    }

    if (!isAdmin) {
      const targetCampanha: string = dados.campanhaId ?? dados.gabineteId ?? "";
      if (!targetCampanha || targetCampanha !== callerCampanha) {
        return NextResponse.json({ error: "Campanha inválida" }, { status: 403 });
      }
    }

    if (String(password).length < 6) {
      return NextResponse.json({ error: "A senha precisa ter pelo menos 6 caracteres" }, { status: 400 });
    }

    // Vínculos vêm do servidor, não do que a tela mandou
    const campanha: string = dados.campanhaId ?? dados.gabineteId ?? "";
    const vinculos: Record<string, string> = campanha ? { campanhaId: campanha, gabineteId: campanha } : {};
    if (targetRole === "coordenador" && callerRole === "assessor") vinculos.assessorId = callerUid;
    if (targetRole === "coordenador" && dados.assessorId && callerRole !== "assessor") {
      const a = (await adminDb.doc(`usuarios/${dados.assessorId}`).get()).data();
      if (a?.role !== "assessor" || (a.campanhaId ?? a.gabineteId) !== campanha) {
        return NextResponse.json({ error: "Assessor inválido para esta campanha" }, { status: 400 });
      }
      vinculos.assessorId = dados.assessorId;
    }
    if (targetRole === "colaborador" && dados.coordenadorId) {
      const c = (await adminDb.doc(`usuarios/${dados.coordenadorId}`).get()).data();
      if (c?.role !== "coordenador" || (c.campanhaId ?? c.gabineteId) !== campanha) {
        return NextResponse.json({ error: "Coordenador inválido para esta campanha" }, { status: 400 });
      }
      if (callerRole === "assessor" && c.assessorId !== callerUid) {
        return NextResponse.json({ error: "Este coordenador não é da sua equipe" }, { status: 403 });
      }
      vinculos.coordenadorId = dados.coordenadorId;
      vinculos.assessorId = c.assessorId ?? "";
    } else if (targetRole === "colaborador" && callerRole === "assessor") {
      vinculos.assessorId = callerUid;
    }

    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: dados.nome ?? "",
    });
    const uid = userRecord.uid;

    // Descarta sentinels do cliente (serverTimestamp vira {} em JSON) — servidor define criadoEm
    const { criadoEm: _, ...dadosSanitized } = dados;

    await adminDb.doc(`usuarios/${uid}`).set({
      ...dadosSanitized,
      ...vinculos,
      email,
      uid,
      criadoEm: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ uid });
  } catch (error: any) {
    if (error.code === "auth/email-already-exists") {
      return NextResponse.json({ error: "E-mail já está em uso" }, { status: 409 });
    }
    console.error("create-user error:", error);
    return NextResponse.json({ error: error.message ?? "Erro interno" }, { status: 500 });
  }
}
