export type UserRole = "super_admin" | "admin_master" | "politico" | "prefeito" | "vereador" | "assessor_executivo" | "assessor" | "coordenador" | "colaborador";

export type MissaoTipo = "criar_assessoria" | "criar_coordenacao" | "fortalecer_base" | "expandir_territorio" | "reestruturar_regiao";
export type MissaoStatus = "pendente" | "aceita" | "em_execucao" | "concluida" | "cancelada";

export interface Missao {
  id?: string;
  campanhaId: string;
  origem: "deputado";
  tipo: MissaoTipo;
  titulo: string;
  descricao?: string;
  cidade: string;
  prioridade: "P1" | "P2" | "P3";
  status: MissaoStatus;
  responsavelId?: string;
  responsavelNome?: string;
  criadoPorId?: string;
  criadoPorNome?: string;
  criadoEm: any;
  delegadoPor?: string;
  delegadoPorNome?: string;
  delegadoEm?: any;
  concluidoPor?: string;
  concluidoPorNome?: string;
  concluidoEm?: any;
  resultado?: string;
  prazo?: string;
}
export type TipoDocumento = "titulo" | "cpf" | "rg";
export type NivelPolitico = "municipal" | "estadual" | "federal";
export type CicloEleitoral = "municipal_2028" | "estadual_federal_2026" | "estadual_federal_2030";

export type ColaboradorStatus = "ativo" | "pendente" | "aprovado" | "recusado";

export interface AppUser {
  uid: string;
  email: string;
  nome: string;
  role: UserRole;
  gabineteId?: string;
  campanhaId?: string;
  gabineteNome?: string;
  /** Cargo do dono da campanha (vereador, prefeito, deputado_federal...) */
  cargoCampanha?: string;
  nivelCampanha?: NivelPolitico;
  politicoNome?: string;
  metaEleitoral?: number;
  /** Cidade e estado da campanha, para já virem preenchidos no cadastro */
  campanhaCidade?: string;
  campanhaEstado?: string;
  equipe?: string;
  coordenadorId?: string;
  assessorId?: string;
  assessorExecutivoId?: string;
  estado?: string;
  cidadePrincipal?: string;
  cidades?: string[];
  regiao?: string;
  criadoEm: Date;
  ultimaAtividade?: Date;
  metaPadraoEquipe?: number;
  ativo: boolean;
  criadoPor?: string;
  status?: ColaboradorStatus;
  recusaMotivo?: string;
  recusaJustificativa?: string;
  dataRecusa?: Date;
  recusadoPor?: string;
  recusadoPorNome?: string;
  tentativas?: number;
  solicitadoPor?: string;
  solicitadoPorNome?: string;
  telefone?: string;
  tipoDocumento?: string;
  documento?: string;
  cidade?: string;
  bairro?: string;
  observacoes?: string;
}

export interface Gabinete {
  id?: string;
  nome: string;
  slug: string;
  politicoNome: string;
  politicoEmail: string;
  politicoPartido?: string;
  politicoNumero?: string;
  cargo: string;
  nivelPolitico: NivelPolitico;
  cicloEleitoral: CicloEleitoral;
  parentGabineteId?: string;
  parentGabineteNome?: string;
  corPrincipal: string;
  logo?: string;
  slogan?: string;
  ativo: boolean;
  criadoEm: Date;
  criadoPor?: string;
  estado?: string;
  cidade?: string;
  municipios?: string[];
  metaEleitoral?: number;
}

export interface Eleitor {
  id?: string;
  campanhaId: string;
  nomeCompleto: string;
  telefone?: string;
  tipoDocumento: TipoDocumento;
  documento: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  estado: string;
  cidade: string;
  bairro: string;
  grauApoio: "forte" | "medio" | "fraco" | "indeciso";
  candidatoId?: string;
  voto?: string;
  motivoPrincipal?: string;
  observacoes: string;
  colaboradorId: string;
  colaboradorNome: string;
  coordenadorId: string;
  coordenadorNome?: string;
  criadoEm: Date;
  atualizadoEm?: Date;
  editadoPor?: string;
  editadoPorNome?: string;
  consentimentoLGPD?: boolean;
  assessorId?: string;
  /** Pesquisa: cargo → id do candidato, ou "indeciso" | "branco" | "nao_disse" */
  votos?: Record<string, string>;
  pesquisas?: { em: any; votos: Record<string, string>; grauApoio: string; porNome?: string }[];
  telefoneDigitos?: string;
  consentimentoRegistradoEm?: Date;
  grauApoioHistorico?: { grau: string; registradoEm: Date }[];
}

export interface Atividade {
  id?: string;
  gabineteId?: string;
  campanhaId?: string;
  acao: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioRole: UserRole;
  detalhes: string;
  criadoEm: Date;
}

export interface Candidato {
  id?: string;
  gabineteId: string;
  campanhaId?: string;
  nome: string;
  partido: string;
  numero: string;
  cargo: string;
  /** O candidato desta campanha */
  nosso?: boolean;
  /** Ocupa o cargo hoje */
  atual?: boolean;
  ativo: boolean;
  criadoEm: Date;
}

export interface Meta {
  id?: string;
  gabineteId: string;
  campanhaId?: string;
  colaboradorId: string;
  colaboradorNome: string;
  coordenadorId?: string;
  meta: number;
  periodo: "diario" | "semanal" | "mensal";
  inicio: Date;
  fim: Date;
}

export interface MemoriaMandato {
  id?: string;
  campanhaId: string;
  tipo: "decisao" | "pendencia" | "alerta" | "conquista" | "expansao";
  titulo: string;
  descricao: string;
  cidade?: string;
  classificacao?: "P1" | "P2" | "P3";
  prioridade: "alta" | "media" | "baixa";
  status: "aberto" | "concluido" | "cancelado";
  motivo?: string;
  resultado?: string;
  impacto?: string;
  responsavelId?: string;
  responsavelNome?: string;
  origem?: "dashboard" | "pendencia" | "alerta" | "manual" | "auto";
  tags?: string[];
  criadoEm: any;
  atualizadoEm?: any;
  resolvidoEm?: any;
}

export interface Estado {
  sigla: string;
  nome: string;
}

export interface Cidade {
  nome: string;
  estado: string;
}

export const ROLE_CONFIG: Record<string, { label: string; color: string; border: string; bg: string; text: string; badge: string; icon: string; gradient: string; menuTitle: string }> = {
  super_admin: {
    label: "Super Admin",
    color: "from-rose-600 to-rose-800",
    border: "border-rose-500/30",
    bg: "bg-rose-500/10",
    text: "text-rose-400",
    badge: "bg-rose-500/20 text-rose-400",
    icon: "🔱",
    gradient: "from-rose-500 to-rose-700",
    menuTitle: "Super Admin",
  },
  admin_master: {
    label: "Admin Master",
    color: "from-orange-600 to-orange-800",
    border: "border-orange-500/30",
    bg: "bg-orange-500/10",
    text: "text-orange-400",
    badge: "bg-orange-500/20 text-orange-400",
    icon: "👑",
    gradient: "from-orange-500 to-orange-700",
    menuTitle: "Admin Master",
  },
  politico: {
    label: "Político",
    color: "from-amber-600 to-amber-800",
    border: "border-amber-500/30",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    badge: "bg-amber-500/20 text-amber-400",
    icon: "🎤",
    gradient: "from-amber-500 to-amber-700",
    menuTitle: "Meu Mandato",
  },
  prefeito: {
    label: "Prefeito",
    color: "from-emerald-600 to-emerald-800",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    badge: "bg-emerald-500/20 text-emerald-400",
    icon: "🏛️",
    gradient: "from-emerald-500 to-emerald-700",
    menuTitle: "Meu Município",
  },
  vereador: {
    label: "Vereador",
    color: "from-amber-600 to-amber-800",
    border: "border-amber-500/30",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    badge: "bg-amber-500/20 text-amber-400",
    icon: "🎯",
    gradient: "from-amber-500 to-amber-700",
    menuTitle: "Meu Mandato",
  },
  assessor_executivo: {
    label: "Assessor principal",
    color: "from-violet-600 to-violet-800",
    border: "border-violet-500/30",
    bg: "bg-violet-500/10",
    text: "text-violet-400",
    badge: "bg-violet-500/20 text-violet-400",
    icon: "⚡",
    gradient: "from-violet-500 to-violet-700",
    menuTitle: "Gabinete Executivo",
  },
  assessor: {
    label: "Assessor",
    color: "from-purple-600 to-purple-800",
    border: "border-purple-500/30",
    bg: "bg-purple-500/10",
    text: "text-purple-400",
    badge: "bg-purple-500/20 text-purple-400",
    icon: "🏛️",
    gradient: "from-purple-500 to-purple-700",
    menuTitle: "Assessoria Regional",
  },
  coordenador: {
    label: "Coordenador",
    color: "from-blue-600 to-blue-800",
    border: "border-blue-500/30",
    bg: "bg-blue-500/10",
    text: "text-blue-400",
    badge: "bg-blue-500/20 text-blue-400",
    icon: "🎯",
    gradient: "from-blue-500 to-blue-700",
    menuTitle: "Coordenador",
  },
  colaborador: {
    label: "Militante",
    color: "from-emerald-600 to-emerald-800",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    badge: "bg-emerald-500/20 text-emerald-400",
    icon: "⚡",
    gradient: "from-emerald-500 to-emerald-700",
    menuTitle: "Militante",
  },
};
