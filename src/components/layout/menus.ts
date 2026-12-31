import {
  Activity, BarChart3, Bell, BookOpen, Building2, Crown, FileSpreadsheet, Flag, Home, Map, Settings,
  Shield, Star, Target, UserPlus, UserCheck, Users, Vote, Zap, LucideIcon,
} from "lucide-react";
import { AppUser } from "@/types";
import { isAssessor, isAssessorExecutivo, isCoordenador, isPolitico, isSuperAdmin, isSuperOrMaster } from "@/lib/permissions";

export interface ItemMenu { href: string; nome: string; icone: LucideIcon }
export interface GrupoMenu { titulo?: string; itens: ItemMenu[] }

const I = (href: string, nome: string, icone: LucideIcon): ItemMenu => ({ href, nome, icone });
const PAINEL = I("/dashboard", "Painel", Home);
const PESQUISA = I("/pesquisa", "Pesquisa", Vote);
const EQUIPE = I("/equipe", "Equipe", Users);
const ELEITORES = I("/eleitores", "Eleitores", UserCheck);
const CADASTRAR = I("/cadastro-rapido", "Cadastrar", UserPlus);
const AVISOS = I("/notificacoes", "Avisos", Bell);
const RELATORIOS = I("/relatorios", "Relatórios", BarChart3);
const PLANILHAS = I("/exportacoes", "Baixar planilhas", FileSpreadsheet);
const MAPA = I("/mapa-politico", "Mapa político", Map);
const MISSOES = I("/missoes", "Missões", Zap);
const METAS = I("/metas", "Metas", Flag);
const MEMORIA = I("/memoria-mandato", "Memória do mandato", BookOpen);
const NOVOS = I("/solicitacoes", "Aprovar militantes", UserPlus);
const ASSESSORES = I("/assessores", "Assessores", Shield);
const COORDENADORES = I("/coordenadores", "Coordenadores", Target);
const MILITANTES = I("/colaboradores", "Militantes", Users);
const CANDIDATOS = I("/candidatos", "Candidatos", Star);

/** O primeiro grupo é o do dia a dia: vira a barra de baixo no celular. */
export function menuDe(u: AppUser): GrupoMenu[] {
  if (isSuperOrMaster(u)) return [
    { itens: [PAINEL, I("/campanhas", "Gabinetes", Building2), ELEITORES, RELATORIOS] },
    { titulo: "Pessoas", itens: [ASSESSORES, COORDENADORES, MILITANTES, NOVOS, ...(isSuperAdmin(u) ? [I("/admins", "Administradores", Shield)] : [])] },
    { titulo: "Mais", itens: [MAPA, METAS, PLANILHAS, I("/logs", "Histórico", Activity), I("/configuracoes", "Configurações", Settings)] },
  ];
  if (isPolitico(u)) return [
    { itens: [PAINEL, PESQUISA, EQUIPE, AVISOS] },
    { titulo: "Aprofundar", itens: [ELEITORES, MAPA, I("/sala-situacao", "Sala de situação", Crown), RELATORIOS, PLANILHAS] },
    { titulo: "Mandato", itens: [MISSOES, METAS, MEMORIA] },
  ];
  if (isAssessorExecutivo(u)) return [
    { itens: [PAINEL, EQUIPE, ELEITORES, PESQUISA] },
    { titulo: "Organizar", itens: [NOVOS, ASSESSORES, COORDENADORES, MILITANTES, CANDIDATOS, METAS, MISSOES] },
    { titulo: "Mais", itens: [AVISOS, CADASTRAR, RELATORIOS, PLANILHAS, MAPA, MEMORIA, I("/logs", "Histórico", Activity)] },
  ];
  if (isAssessor(u)) return [
    { itens: [PAINEL, EQUIPE, ELEITORES, PESQUISA] },
    { titulo: "Organizar", itens: [NOVOS, COORDENADORES, MILITANTES, CANDIDATOS, METAS, MISSOES] },
    { titulo: "Mais", itens: [AVISOS, CADASTRAR, RELATORIOS, PLANILHAS] },
  ];
  if (isCoordenador(u)) return [
    { itens: [PAINEL, EQUIPE, ELEITORES, CADASTRAR] },
    { titulo: "Mais", itens: [PESQUISA, MILITANTES, METAS, RELATORIOS, AVISOS] },
  ];
  return [{ itens: [PAINEL, CADASTRAR, I("/eleitores", "Meus eleitores", UserCheck), AVISOS] }];
}
