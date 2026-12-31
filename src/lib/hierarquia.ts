type Perfil = Record<string, unknown>;

const campanha = (d: Perfil) => d.campanhaId || d.gabineteId || "";

/** Quem pode excluir a conta ou trocar a senha de quem: só para baixo e na própria equipe. */
export function podeGerir(uid: string, quem: Perfil, alvoUid: string, alvo: Perfil): boolean {
  if (uid === alvoUid) return false;
  const cargo = String(alvo.role);
  if (quem.role === "super_admin") return true;
  if (quem.role === "admin_master") return !["super_admin", "admin_master"].includes(cargo);
  if (!campanha(quem) || campanha(quem) !== campanha(alvo)) return false;
  if (["politico", "prefeito", "vereador", "assessor_executivo"].includes(String(quem.role))) return ["assessor", "coordenador", "colaborador"].includes(cargo);
  if (quem.role === "assessor") return alvo.assessorId === uid && ["coordenador", "colaborador"].includes(cargo);
  if (quem.role === "coordenador") return alvo.coordenadorId === uid && cargo === "colaborador";
  return false;
}
