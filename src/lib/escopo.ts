import { collection, getDocs, query, where, QueryConstraint } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { AppUser, Eleitor } from "@/types";
import { isAssessor, isColaborador, isCoordenador, isSuperOrMaster } from "@/lib/permissions";
import { parseDate } from "@/lib/utils";

/*
 * Quem enxerga o quê. As regras do banco exigem exatamente estes filtros:
 *   político / executivo  → campanha inteira
 *   assessor              → a própria equipe
 *   coordenador           → os próprios militantes
 *   militante             → só o que ele mesmo cadastrou
 */
export function escopoEleitores(u: AppUser): QueryConstraint[] {
  if (isSuperOrMaster(u)) return [];
  if (isColaborador(u)) return [where("colaboradorId", "==", u.uid)];
  if (isCoordenador(u)) return [where("coordenadorId", "==", u.uid)];
  if (isAssessor(u)) return [where("assessorId", "==", u.uid)];
  return [where("campanhaId", "==", u.campanhaId || u.gabineteId || "-")];
}

export function escopoEquipe(u: AppUser): QueryConstraint[] {
  if (isSuperOrMaster(u)) return [];
  if (isCoordenador(u)) return [where("coordenadorId", "==", u.uid)];
  if (isAssessor(u)) return [where("assessorId", "==", u.uid)];
  return [where("campanhaId", "==", u.campanhaId || u.gabineteId || "-")];
}

export async function carregarEleitores(u: AppUser): Promise<Eleitor[]> {
  const snap = await getDocs(query(collection(db, "eleitores"), ...escopoEleitores(u)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Eleitor)
    .sort((a, b) => parseDate(b.criadoEm).getTime() - parseDate(a.criadoEm).getTime());
}

export async function carregarEquipe(u: AppUser): Promise<AppUser[]> {
  if (isColaborador(u)) return [];
  const snap = await getDocs(query(collection(db, "usuarios"), ...escopoEquipe(u)));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as AppUser);
}
