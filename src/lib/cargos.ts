import { AppUser, UserRole } from "@/types";
import { nomeCargo } from "@/lib/pesquisa";
import { isPolitico } from "@/lib/permissions";

/** Nenhum nome aparece sozinho: a função vai sempre junto. */
const FUNCOES: Partial<Record<UserRole, string>> = {
  assessor_executivo: "Assessor principal", assessor: "Assessor", coordenador: "Coordenador", colaborador: "Militante",
};
type Alguem = Pick<AppUser, "role"> & Partial<Pick<AppUser, "cargoCampanha">>;
export const nomeFuncao = (role?: string) => FUNCOES[role as UserRole] || "";
export function funcaoDe(u?: Alguem | null): string {
  if (!u) return "";
  return FUNCOES[u.role] || (["politico", "prefeito", "vereador"].includes(u.role) ? nomeCargo((u.cargoCampanha || u.role).toLowerCase()) : "Administrador");
}
export const comFuncao = (u: Alguem & { nome: string }) => `${u.nome} · ${funcaoDe(u)}`;

/** O político fala com os assessores; daí para baixo, cada um cuida da sua equipe. */
export const falaCom = (eu: AppUser, u: AppUser) => !isPolitico(eu) || u.role === "assessor_executivo" || u.role === "assessor";

/** Quem recebe os pedidos de quem: sempre o nível logo abaixo. */
export function logoAbaixo(eu: AppUser, equipe: AppUser[]): AppUser[] {
  const ativos = equipe.filter((u) => u.uid !== eu.uid && u.ativo !== false && u.status !== "pendente" && u.status !== "recusado");
  const de = (...r: UserRole[]) => ativos.filter((u) => r.includes(u.role));
  const lista = isPolitico(eu) ? [...de("assessor_executivo"), ...de("assessor")]
    : eu.role === "assessor_executivo" ? [...de("assessor"), ...de("coordenador").filter((c) => !c.assessorId)]
    : eu.role === "assessor" ? de("coordenador") : eu.role === "coordenador" ? de("colaborador") : [];
  return lista;
}
